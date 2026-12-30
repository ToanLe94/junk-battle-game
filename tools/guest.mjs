// Takes a part of one car, like its driver, and gets it ready to sit in another car (design/systems/car-models.md, section 3.2).
//
//   node tools/guest.mjs <host> <donor> <part>     assets/models/source/guests/<host>.glb, then: npm run bake <host>
//
// A car is drawn with one picture. So the guest brings its patches of the picture of the donor along: they go where the
// picture of the host is not used by anything, as large as they fit. What nobody can see of the guest in the place that
// `guest` in tools/rigs/<host>.json gives it stays behind, and the rest is thinned out until it fits the budget (`triangles`). Pieces with their middle in
// the box `whole`, in the coordinates of the donor, are not thinned: a face is looked at, a sleeve is not.
// With a box `of`, only the pieces with their middle in it come along: a head without its body. `dye` gives the pieces in a
// box other colours, because every driver wears those of his own car: what is light and has no colour of its own becomes
// `plain`, what has one becomes `bright`, both with the light and shade they had, and what is dark stays as it is. Pieces in
// the box `sharp` keep their patches as large as they were, however small the rest has to get: eyes are a few pixels wide.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { chromium } from '@playwright/test';
import { THIN_WEIGHTS, cutOut, detailsOf, findPieces, guestOf, inside, readSource, repair, sortPieces, writeGlb } from './bake-car.mjs';

await MeshoptSimplifier.ready;

const SIDE = 1024;
/** Pixels of its surroundings that a patch brings along, and that nothing of the host may use. Smaller copies of the picture blend neighbours. */
const RIM = 4;

const [host, donor, name] = process.argv.slice(2);
if (!name) throw new Error('node tools/guest.mjs <host> <donor> <part>');
const path = (file) => new URL(`../${file}`, import.meta.url);
const rigOf = (id) => JSON.parse(readFileSync(path(`tools/rigs/${id}.json`), 'utf8'));

/** A car after its repairs, with its pieces sorted into parts. */
async function open(id) {
  const rig = rigOf(id);
  const source = await readSource(readFileSync(path(`assets/models/source/${id}.glb`)));
  return { rig, source, parts: sortPieces(repair(source, findPieces(source), rig.fix).pieces, rig) };
}

const [to, from] = [await open(host), await open(donor)];
if (!to.rig.guest) throw new Error(`tools/rigs/${host}.json has no "guest" that says where it sits`);
if (to.rig.front !== from.rig.front) throw new Error('the two cars look along different axes of their files');
const { triangles: budget, whole: untouched, of, dye, sharp } = to.rig.guest;
const all = from.parts.find((p) => p.name === name);
const part = { ...all, pieces: all.pieces.filter((piece) => !of || inside(piece.centre, of)) };
if (part.pieces.length === 0) throw new Error(`no piece of "${name}" has its centre in the box "of"`);
const whole = cutOut(from.source, part, (p) => p, (n) => n);

// --- what can be seen of it from outside, where it sits ---

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const corner = ({ positions }, i) => positions.slice(3 * i, 3 * i + 3);
const trianglesOf = (mesh) => Array.from({ length: mesh.indices.length / 3 }, (_, t) => [0, 1, 2].map((k) => corner(mesh, mesh.indices[3 * t + k])));

const seated = trianglesOf(guestOf(whole, to.rig.guest));
const walls = to.parts.filter((p) => p.name !== 'glass' && p.pieces.length).flatMap((p) => trianglesOf(cutOut(to.source, p, (v) => v, (n) => n)));
const inTheWay = [...seated, ...walls].map(([a, b, c]) => ({ a, e: minus(b, a), f: minus(c, a) }));

/** Does a line from here in this direction get out of the car? */
function free(at, way, last) {
  const blocks = ({ a, e, f }) => {
    const p = cross(way, f);
    const det = dot(e, p);
    if (Math.abs(det) < 1e-12) return false;
    const s = minus(at, a);
    const u = dot(s, p) / det;
    if (u < 0 || u > 1) return false;
    const q = cross(s, e);
    const v = dot(way, q) / det;
    return v >= 0 && u + v <= 1 && dot(f, q) / det > 1e-5;
  };
  // What was in the way of the line before this one often is in the way of this one too.
  if (last.wall && blocks(last.wall)) return false;
  last.wall = inTheWay.find(blocks);
  return !last.wall;
}

const WAYS = Array.from({ length: 240 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 240;
  const turn = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(turn) * Math.sqrt(1 - y * y), y, Math.sin(turn) * Math.sqrt(1 - y * y)];
}).filter(([, y]) => y > -0.35); // nobody lies on the ground beside a car
const SPOTS = [[1 / 3, 1 / 3], [0.08, 0.08], [0.84, 0.08], [0.08, 0.84]];

const seen = seated.map(([a, b, c]) => {
  const [e, f] = [minus(b, a), minus(c, a)];
  const out = cross(e, f);
  const last = {};
  return SPOTS.some(([u, v]) => {
    const spot = a.map((p, k) => p + e[k] * u + f[k] * v);
    return WAYS.some((way) => dot(way, out) > 0 && free(spot, way, last));
  });
});
const kept = whole.indices.filter((_, i) => seen[Math.floor(i / 3)]);

// --- thinner, over the same corners ---

const count = whole.positions.length / 3;
const locked = new Uint8Array(count);
const dyed = new Uint8Array(count);
const fine = new Uint8Array(count);
part.pieces.reduce((first, piece) => {
  const next = first + 3 * piece.triangles.length;
  for (const i of whole.indices.slice(first, next)) {
    if (untouched && inside(piece.centre, untouched)) locked[i] = 1;
    if (dye && inside(piece.centre, dye.box)) dyed[i] = 1;
    if (sharp && inside(piece.centre, sharp)) fine[i] = 1;
  }
  return next;
}, 0);
const details = detailsOf(whole);
const [left, off] = MeshoptSimplifier.simplifyWithAttributes(
  Uint32Array.from(kept), Float32Array.from(whole.positions), 3, details, 5, THIN_WEIGHTS, locked, Math.min(kept.length, 3 * budget), 0.02, ['ErrorAbsolute'],
);
const mesh = { positions: [], normals: [], uvs: [], indices: [] };
const [toDye, toKeep] = [[], []];
const renumber = new Map();
for (const i of left) {
  if (!renumber.has(i)) {
    renumber.set(i, renumber.size);
    mesh.positions.push(...corner(whole, i));
    mesh.normals.push(...whole.normals.slice(3 * i, 3 * i + 3));
    mesh.uvs.push(...whole.uvs.slice(2 * i, 2 * i + 2));
    toDye.push(dyed[i]);
    toKeep.push(fine[i]);
  }
  mesh.indices.push(renumber.get(i));
}

// --- its patches of the picture ---

/** Every pixel of the picture that these triangles use, and `rim` pixels around them. */
function used(meshes, rim) {
  const map = new Uint8Array(SIDE * SIDE);
  for (const { uvs, indices } of meshes) for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1].map((n) => uvs[2 * indices[t + k] + n] * SIDE - 0.5));
    const sign = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) || 1;
    const sides = [[a, b], [b, c], [c, a]].map(([p, q]) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return { p, x: (-(q[1] - p[1]) * sign) / long, y: ((q[0] - p[0]) * sign) / long };
    });
    const [x0, x1, y0, y1] = [[0, Math.min, -1], [0, Math.max, 1], [1, Math.min, -1], [1, Math.max, 1]].map(([k, pick, way]) => Math.min(SIDE - 1, Math.max(0, Math.round(pick(a[k], b[k], c[k]) + way * rim))));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (sides.every((s) => (x - s.p[0]) * s.x + (y - s.p[1]) * s.y >= -rim)) map[y * SIDE + x] = 1;
  }
  return map;
}

/** The triangles that lie next to each other in the picture. */
function patchesOf({ uvs, indices }) {
  const group = Array.from({ length: uvs.length / 2 }, (_, i) => i);
  const find = (a) => {
    while (group[a] !== a) a = group[a] = group[group[a]];
    return a;
  };
  const places = new Map();
  group.forEach((_, i) => {
    const key = `${Math.round(uvs[2 * i] * 1e5)},${Math.round(uvs[2 * i + 1] * 1e5)}`;
    if (places.has(key)) group[i] = places.get(key);
    else places.set(key, i);
  });
  for (let t = 0; t < indices.length; t += 3) for (const k of [1, 2]) group[find(indices[t + k])] = find(indices[t]);
  const patches = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    const key = find(indices[t]);
    if (!patches.has(key)) patches.set(key, []);
    patches.get(key).push(...indices.slice(t, t + 3));
  }
  return [...patches.values()].map((list) => {
    const map = used([{ uvs, indices: list }], RIM);
    const pixels = [];
    map.forEach((on, i) => on && pixels.push([i % SIDE, Math.floor(i / SIDE)]));
    return { corners: new Set(list), pixels };
  }).sort((a, b) => b.pixels.length - a.pixels.length);
}

const inUse = used(to.parts.filter((p) => p.pieces.length).map((p) => cutOut(to.source, p, (v) => v, (n) => n)), RIM);

/** Which triangles have corners in this list. All of a patch have to be, or none. */
const picked = (list, wanted) => mesh.indices.filter((_, i) => list[mesh.indices[3 * Math.floor(i / 3)]] === wanted);

/** Room for every patch of the picture when it is drawn this much smaller, or null. */
function fit(scale) {
  const taken = inUse.slice();
  const patches = [[1, 1], [0, scale]].flatMap(([wanted, scale]) =>
    patchesOf({ uvs: mesh.uvs.map((v) => v * scale), indices: picked(toKeep, wanted) }).map((patch) => ({ ...patch, scale })));
  for (const patch of patches) {
    const range = (k) => patch.pixels.reduce(([low, high], p) => [Math.min(low, p[k]), Math.max(high, p[k])], [SIDE, 0]);
    const [[x0, x1], [y0, y1]] = [range(0), range(1)];
    // Its edge first: that is what does not fit, if something does not.
    const own = new Set(patch.pixels.map(([x, y]) => y * SIDE + x));
    const order = [...patch.pixels.filter(([x, y]) => [1, -1, SIDE, -SIDE].some((d) => !own.has(y * SIDE + x + d))), ...patch.pixels];
    for (let dy = -y0; dy + y1 < SIDE && !patch.place; dy++) for (let dx = -x0; dx + x1 < SIDE && !patch.place; dx++) {
      if (order.every(([x, y]) => !taken[(y + dy) * SIDE + x + dx])) patch.place = [dx, dy];
    }
    if (!patch.place) return null;
    for (const [x, y] of patch.pixels) taken[(y + patch.place[1]) * SIDE + x + patch.place[0]] = 1;
  }
  return patches;
}

let scale = 1;
let patches = fit(scale);
while (!patches) {
  scale = Math.round((scale - 0.02) * 100) / 100;
  if (scale < 0.4) throw new Error(`the picture of ${host} has no room for this guest`);
  patches = fit(scale);
}
for (const patch of patches) {
  const corners = [...patch.corners];
  for (const i of corners) for (const k of [0, 1]) mesh.uvs[2 * i + k] = mesh.uvs[2 * i + k] * patch.scale + patch.place[k] / SIDE;
  patch.dyed = corners.some((i) => toDye[i]);
  if (patch.dyed && !corners.every((i) => toDye[i])) throw new Error('something in the box of "dye" shares its patch of the picture with something that is not');
}

// --- both pictures in one: a browser reads and writes JPEG ---

const browser = await chromium.launch();
const page = await browser.newPage();
const bytes = await page.evaluate(async ({ images, moves, side, dye }) => {
  const [into, ...sizes] = await Promise.all(images.map(async ({ data, scale }) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
    const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, 0, 0, side * scale, side * scale);
    return { canvas, pen, scale, data: pen.getImageData(0, 0, side, side) };
  }));
  /** From 0 to 1 while a value goes from one number to another, without a corner at either end. */
  const ramp = (from, to, v) => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const lightOf = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
  const inks = dye && [dye.plain, dye.bright].map((hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)));
  const inNewColours = (colour) => {
    const light = lightOf(colour);
    const [low, high] = [Math.min(...colour), Math.max(...colour)];
    const bright = ramp(0.25, 0.42, (high - low) / (high || 1));
    const strong = Math.max(ramp(...dye.dark, light), bright);
    return colour.map((v, k) => {
      const [plain, other] = [(inks[0][k] * light) / dye.light[0], (inks[1][k] * light) / dye.light[1]];
      return v + strong * (plain + bright * (other - plain) - v);
    });
  };
  for (const { pixels, place: [dx, dy], scale, dyed } of moves) {
    const out = sizes.find((picture) => picture.scale === scale);
    for (const [x, y] of pixels) {
      const [a, b] = [4 * (y * side + x), 4 * ((y + dy) * side + x + dx)];
      const colour = [...out.data.data.slice(a, a + 3)];
      (dyed ? inNewColours(colour) : colour).forEach((v, k) => (into.data.data[b + k] = v));
    }
  }
  into.pen.putImageData(into.data, 0, 0);
  const blob = await new Promise((done) => into.canvas.toBlob(done, 'image/jpeg', 0.95));
  return [...new Uint8Array(await blob.arrayBuffer())];
}, {
  images: [[to, 1], ...[...new Set(patches.map((patch) => patch.scale))].map((scale) => [from, scale])].map(([car, scale]) => ({ data: Buffer.from(car.source.image.bytes).toString('base64'), scale })),
  moves: patches.map(({ pixels, place, scale, dyed }) => ({ pixels, place, scale, dyed })), side: SIDE, dye,
});
await browser.close();

const file = writeGlb(
  { nodes: [{ name, mesh: 0 }], roots: [0], meshes: [mesh] },
  { image: { type: 'image/jpeg', bytes: Uint8Array.from(bytes) }, about: from.source.about },
  `Junk Battle tools/guest.mjs, "${name}" of ${donor} for ${host}`,
);
mkdirSync(path('assets/models/source/guests/'), { recursive: true });
writeFileSync(path(`assets/models/source/guests/${host}.glb`), file);
console.log(`${name} of ${donor}: ${seen.length} triangles, ${kept.length / 3} of them can be seen in ${host}, ${mesh.indices.length / 3} are left (off by ${off.toFixed(4)})`);
console.log(`${patches.length} patches of the picture, ${scale} times as large, ${(patches.reduce((sum, p) => sum + p.pixels.length, 0) / SIDE / SIDE * 100).toFixed(1)}% of it. ${(file.length / 1024).toFixed(0)} kB. Now: npm run bake ${host}`);
