"""The Moon arena, after Mockup-References/Arena_3dEnvironment/Environment_Moon_1_4SideView.png.

A shallow bowl 120 m across with a neon fence on its rim. In the middle a ring of rock with a giant fridge in it; around it
a rusty toaster, a washing machine, three plungers, a truss ramp, bridges, pipes, blocks and tyres. Outside: rocks,
floodlights, and the Earth in the sky.

The lie of the land and the place of everything a car can hit are in data/arenas.json: the rules of the game read them from
there, and so does this. What is here is how it all looks, and what no car can reach.

Places are written the way the game counts them: x to the east, y to the north (the game's z), turns and bearings in
degrees clockwise from north. Blender's z is up.
"""

import json
import os
import random
from concurrent.futures import ThreadPoolExecutor
from math import cos, hypot, pi, radians, sin, tan

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, geometry, noise

import earth
import kit
import props
import relics
from kit import GLOW, SHEER, Part

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'arenas.json'), encoding='utf-8') as file:
    RULES = json.load(file)['moon']

# --- the lie of the land ---

BOWLS, BANK = RULES['bowls'], RULES['bank']
LIP = 2.0           # half the width of the raised rim around a bowl, as in src/game/arena.ts
RIDGES = RULES['ridges'] + [dict(x=b['x'], z=b['z'], radius=b['radius'], height=b['lip'], inside=LIP, outside=LIP) for b in BOWLS if b.get('lip')]
RING = RULES['ridges'][0]       # the ring of rock in the middle
FENCE = 61.1        # the neon fence stands on this circle: the foot of its concrete is where the rules have their wall
WILD = 62.0         # no car comes out here: the ground may do what it likes
EDGE = 66.0         # the ground with a picture on it ends here; beyond it is plain rock
SPAN = 2 * EDGE     # so the picture covers this many metres
PLANET = 900.0      # this Moon is small: the plain falls away from the arena, and the horizon comes near
AROUND = 128        # corners of the circle where that ground meets the plain

DUST = 12.0         # metres that the picture of the dust covers. It is laid over the ground again and again
TRUE = 0.03         # the ground the player sees may be this many metres off the one the cars drive on

PICTURES = {'ground': 88, 'dust': 88, 'worn': 88, 'earth': 88}     # what the game gets, and how well they are kept

REGOLITH = '#b3b6bc'
NEON = ['#5fd9ff', '#ff9a5c']
LASER = '#ff4d6a'
SLOTS = 20          # places for a fence panel around the rim
GATES = {2, 12}     # here beams close the way instead of a panel


def layout():
    """The part of the rules that shows. When it changes, the arena has to be built again."""
    return {name: RULES[name] for name in ('radius', 'bowls', 'ridges', 'bank', 'shapes', 'things')}


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def height(x, y):
    """How high the ground is, in metres above the floor of the arena: at one place, or at many when x and y are arrays.
    Inside the fence these are the sums of `terrainAt` in src/game/arena.ts, and must stay so: that is the ground the
    cars drive on."""
    x, y = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float))
    h = np.zeros(x.shape)
    for b in BOWLS:
        d = np.hypot(x - b['x'], y - b['z'])
        h -= np.where(d < b['radius'], (b['depth'] / 2) * (1 + np.cos(pi * d / b['radius'])), 0)
    for r in RIDGES:
        d = np.hypot(x - r['x'], y - r['z'])
        t = np.clip((d - r['radius']) / np.where(d < r['radius'], r['inside'], r['outside']), -1, 1)
        h += r['height'] * (1 - t * t) ** 2
    far = np.hypot(x, y)
    h += BANK['height'] * smooth((far - BANK['from']) / (BANK['to'] - BANK['from']))
    for i in np.flatnonzero(far > WILD):
        px, py, out = x[i], y[i], far[i] - WILD
        h[i] -= out * out / (2 * PLANET)
        h[i] += smooth(out / 40) * (1.2 * noise.noise(Vector((px * 0.03, py * 0.03, 1.3))) + 0.4 * noise.noise(Vector((px * 0.09, py * 0.09, 5.2))))
        h[i] += smooth((far[i] - 110) / 60) * 2.6 * noise.noise(Vector((px * 0.018, py * 0.018, 9.4)))     # low swells where the horizon is
    return h


def upright(x, y):
    """Which way the ground looks, at many places."""
    e = 0.05
    way = np.stack([height(x - e, y) - height(x + e, y), height(x, y - e) - height(x, y + e), np.full(len(x), 2 * e)], axis=1)
    return way / np.linalg.norm(way, axis=1, keepdims=True)


def on_ground(x, y, lift=0.0):
    return (x, y, float(height(x, y)[0]) + lift)


def polar(far, bearing, around=(0.0, 0.0)):
    """A place `far` metres from the middle (or from `around`), at a bearing."""
    return around[0] + far * sin(radians(bearing)), around[1] + far * cos(radians(bearing))


# --- the ground ---

def ring(x, y, r, count, turn=0.0):
    return [(x + r * sin(2 * pi * (i + turn) / count), y + r * cos(2 * pi * (i + turn) / count)) for i in range(count)]


def ground_points():
    """Where the ground needs corners: in circles around everything round, closer together where it bends more. The flat
    floor between them needs none."""
    points = ring(0, 0, EDGE, AROUND)
    wide = BANK['to'] - BANK['from']
    for i in range(10):
        points += ring(0, 0, BANK['from'] + wide * i / 9, 112, i % 2 / 2)
    points += ring(0, 0, WILD, 112, 0.5)
    for r in RIDGES[:len(RULES['ridges'])]:
        points.append((r['x'], r['z']))
        for i in range(-8, 9):
            points += ring(r['x'], r['z'], r['radius'] + (r['inside'] if i < 0 else r['outside']) * i / 8, 60 if i >= 0 else 44, i % 2 / 2)
    for b in BOWLS:
        points.append((b['x'], b['z']))
        rim = b['radius'] - LIP                                      # from the middle to the lip, and then the lip itself
        steps = max(2, round(rim / 1.1))
        far = [rim * (i + 1) / steps for i in range(steps)] + [rim + 2 * LIP * i / 7 for i in range(1, 8)]
        for i, r in enumerate(far):
            points += ring(b['x'], b['z'], r, max(10, min(44, round(2 * pi * r / 1.15))), i % 2 / 2)
    kept = []
    seen = set()
    for x, y in points:                                              # where circles cross, one corner is enough
        inside = hypot(x, y) < EDGE - 0.01
        cell = (round(x / 0.45), round(y / 0.45))
        if inside and any((cell[0] + i, cell[1] + j) in seen for i in (-1, 0, 1) for j in (-1, 0, 1)):
            continue
        if hypot(x, y) > EDGE + 0.01:
            continue
        seen.add(cell)
        kept.append((x, y))
    return kept


def lay_ground():
    """The corners and triangles of the ground. Wherever a triangle would leave the true ground by more than TRUE, it gets
    another corner there."""
    spots = ground_points()
    for _ in range(12):
        corners, _, faces, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in spots], [], [], 0, 1e-4)
        xy = np.array([(p.x, p.y) for p in corners])
        a, b, c = (xy[column] for column in np.array([tuple(f) for f in faces]).T)
        ha, hb, hc = (height(*p.T) for p in (a, b, c))
        worst, where = np.zeros(len(a)), np.zeros((len(a), 2))
        for i in range(7):
            for j in range(7 - i):
                u, v = i / 6, j / 6
                w = 1 - u - v
                p = a * u + b * v + c * w
                gap = np.abs(height(*p.T) - (ha * u + hb * v + hc * w))
                more = gap > worst
                worst[more], where[more] = gap[more], p[more]
        off = (worst > TRUE) & (np.hypot(*where.T) < FENCE)
        if not off.any():
            break
        spots += [tuple(p) for p in where[off]]
    print(f'[arena] ground: {len(corners):,} corners, at most {worst[np.hypot(*where.T) < FENCE].max() * 100:.1f} cm off')
    return xy, faces


def build_ground(land, materials, ground):
    """The floor of the arena with its picture, and the plain around it out to the hills."""
    corners, faces = lay_ground()
    floor = bpy.data.meshes.new('ground')
    floor.from_pydata(np.column_stack([corners, height(*corners.T)]).tolist(), [], [tuple(f) for f in faces])

    outer = [EDGE, 71, 78, 88, 102, 120, 142, 170, 204, 246, 300, 400]
    rings = [[on_ground(x, y) for x, y in ring(0, 0, r, AROUND)] for r in outer]
    plain = bpy.data.meshes.new('plain')
    plain.from_pydata([p for line in rings for p in line], [], [
        (k * AROUND + i, k * AROUND + (i + 1) % AROUND, (k + 1) * AROUND + (i + 1) % AROUND, (k + 1) * AROUND + i)
        for k in range(len(outer) - 1) for i in range(AROUND)])

    made = []
    for mesh, material in ((floor, ground), (plain, materials)):
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update()
        bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f.normal.z < 0])
        if mesh is floor:
            uv = bm.loops.layers.uv.new('UVMap')
            for f in bm.faces:
                for corner in f.loops:
                    corner[uv].uv = (corner.vert.co.x / SPAN + 0.5, corner.vert.co.y / SPAN + 0.5)
        else:
            col = bm.loops.layers.float_color.new('Col')             # the floor has its picture and needs no colours
            rock = kit.lin(REGOLITH)
            for f in bm.faces:
                centre = f.calc_center_median()
                far = smooth((hypot(centre.x, centre.y) - EDGE) / 30)
                shade = 1 + far * (0.05 * noise.noise(Vector((centre.x * 0.04, centre.y * 0.04, 0.4))) - 0.03)
                for corner in f.loops:
                    corner[col] = (rock[0] * shade, rock[1] * shade, rock[2] * shade, 1)
        for f in bm.faces:
            f.smooth = True
        kit.steady(bm)
        bm.to_mesh(mesh)
        bm.free()
        mesh.normals_split_custom_set_from_vertices(upright(*np.array([v.co.xy for v in mesh.vertices]).T).tolist())
        mesh.materials.append(material)
        obj = bpy.data.objects.new(mesh.name, mesh)
        land.objects.link(obj)
        made.append(obj)
    plain.color_attributes.active_color = plain.color_attributes['Col']
    return made


def value_noise(size, cells, dice):
    """Soft blotches: random numbers on a coarse grid, blown up smoothly to `size` x `size`. From -1 to 1."""
    coarse = dice.random((cells + 3, cells + 3)).astype(np.float32) * 2 - 1
    at = np.linspace(1, cells + 1, size, dtype=np.float32)
    i = np.minimum(np.floor(at).astype(int), cells + 1)
    t = at - i
    t = t * t * (3 - 2 * t)
    rows = coarse[i] * (1 - t)[:, None] + coarse[i + 1] * t[:, None]
    return rows[:, i] * (1 - t)[None, :] + rows[:, i + 1] * t[None, :]


def rock_cells(size, pitch, dice):
    """Cracked rock: for every dot of a picture, a number from 0 to 1 for the stone it lies on, and how near it is to
    a crack between two stones (1 on the crack). `pitch` is the size of a stone in metres."""
    count = int(SPAN / pitch)
    at = (np.arange(size, dtype=np.float32) + 0.5) / size * count
    CX, CY = np.meshgrid(at, at)
    ci, cj = np.floor(CX).astype(np.int32), np.floor(CY).astype(np.int32)
    where = dice.random((count + 2, count + 2, 2)).astype(np.float32)
    tones = dice.random((count + 2, count + 2)).astype(np.float32)
    first = np.full((size, size), 9.0, np.float32)
    second = first.copy()
    tone = np.zeros_like(first)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            si, sj = ci + di + 1, cj + dj + 1
            d = np.hypot(CX - (ci + di + where[sj, si, 0]), CY - (cj + dj + where[sj, si, 1]))
            closer = d < first
            second = np.where(closer, first, np.minimum(second, d))
            tone = np.where(closer, tones[sj, si], tone)
            first = np.where(closer, d, first)
    return tone, np.clip(1 - (second - first) / 0.1, 0, 1)


def paint_ground(panels, shadows, tracks, size=2048, seed=7):
    """The picture that lies on the floor: dust, pebbles, tyre tracks, the dark of the bowls, the light of the fence.

    `panels` are the fence panels as (x, y, colour); `shadows` are (x, y, radius) of what stands on the ground;
    `tracks` are (x, y, radius, from, to): arcs of tyre tracks, in degrees."""
    dice = np.random.default_rng(seed)
    xs = (np.arange(size, dtype=np.float32) + 0.5) / size * SPAN - EDGE
    X, Y = np.meshgrid(xs, xs)
    R = np.hypot(X, Y)
    rgb = lambda color: np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)
    light = 0.045 * value_noise(size, 14, dice) + 0.03 * value_noise(size, 60, dice) + 0.02 * value_noise(size, 240, dice)

    def near(cx, cy, reach):
        """The part of the picture within `reach` of a place, as slices."""
        low = lambda v: min(size, max(0, int((v - reach + EDGE) / SPAN * size)))
        top = lambda v: min(size, max(0, int((v + reach + EDGE) / SPAN * size) + 1))
        return slice(low(cy), top(cy)), slice(low(cx), top(cx))

    # Where the ground is steep it is bare rock: darker, in stones with cracks between them. `rocky` says how much.
    low, high = BANK['from'], BANK['to']
    rocky = np.clip((R - low + 0.5) / 1.5, 0, 1) * np.clip((high + 2.5 - R) / 2.5, 0, 1)
    light -= 0.12 * np.exp(-(((R - low + 0.2) / 0.2) ** 2))            # a pen line where the floor meets the bank

    # Bowls: a little darker towards the middle, a bright lip, and a pen line inside the lip.
    for b in BOWLS:
        r = b['radius']
        part = near(b['x'], b['z'], r + 3)
        d = np.hypot(X[part] - b['x'], Y[part] - b['z'])
        light[part] -= 0.07 * np.clip(1 - d / r, 0, 1) ** 0.7
        light[part] += 0.06 * np.exp(-(((d - r - 0.3) / 0.7) ** 2))
        light[part] -= 0.14 * np.exp(-(((d - r + 0.55) / 0.2) ** 2))
        rocky[part] = np.maximum(rocky[part], 0.55 * np.clip((d - r * 0.45) / 1.5, 0, 1) * np.clip((r + 1.2 - d) / 1.2, 0, 1))
    inner, outer = RING['radius'] - RING['inside'], RING['radius'] + RING['outside']
    part = near(RING['x'], RING['z'], outer + 2)
    d = np.hypot(X[part] - RING['x'], Y[part] - RING['z'])
    rocky[part] = np.maximum(rocky[part], np.clip((d - inner - 0.6) / 1.4, 0, 1) * np.clip((outer - 0.8 - d) / 1.8, 0, 1))
    light[part] -= 0.12 * np.exp(-(((d - outer + 0.7) / 0.2) ** 2))
    light[part] -= 0.12 * np.exp(-(((d - inner - 0.5) / 0.2) ** 2))
    tone, crack = rock_cells(size, 2.7, dice)
    light += rocky * (0.16 * (tone - 0.5) - 0.2 * crack - 0.09)

    # Tyre tracks: two rails, each with the dashes of a tread.
    for cx, cy, radius, start, end in tracks:
        part = near(cx, cy, radius + 3)
        dx, dy = X[part] - cx, Y[part] - cy
        d = np.hypot(dx, dy)
        span = (end - start) % 360 or 360
        along = (np.degrees(np.arctan2(dx, dy)) - start) % 360
        on = (along <= span) * np.clip(np.minimum(along, span - along) / 6, 0, 1) if span < 360 else 1.0
        tread = 0.7 + 0.3 * (np.sin(np.radians(along) * radius * 5.0) > -0.2)
        for rail in (-0.95, 0.95):
            light[part] -= 0.13 * on * tread * np.exp(-(((d - radius - rail) / 0.3) ** 2))

    # What stands on the ground darkens it a little all around.
    for cx, cy, radius in shadows:
        part = near(cx, cy, radius * 1.8)
        d = np.hypot(X[part] - cx, Y[part] - cy)
        light[part] -= 0.14 * np.clip(1 - d / (radius * 1.7), 0, 1) ** 1.5

    # Pebbles and tiny pits, a few thousand of them.
    spots = dice.uniform(-EDGE, EDGE, (5200, 2))
    for (cx, cy), radius in zip(spots, dice.uniform(0.07, 0.3, len(spots))):
        part = near(cx, cy, radius * 2.5)
        light[part] -= 0.2 * np.clip(1 - np.hypot(X[part] - cx, Y[part] - cy) / radius, 0, 1) ** 0.6
        light[part] += 0.08 * np.clip(1 - np.hypot(X[part] - cx + radius * 0.7, Y[part] - cy - radius * 0.7) / radius, 0, 1)
    for cx, cy in dice.uniform(-EDGE, EDGE, (120, 2)):
        radius = dice.uniform(0.5, 1.7)
        part = near(cx, cy, radius * 1.6)
        d = np.hypot(X[part] - cx, Y[part] - cy)
        light[part] -= 0.09 * np.exp(-(((d - radius * 0.82) / 0.13) ** 2)) + 0.05 * np.clip(1 - d / radius, 0, 1)
        light[part] += 0.06 * np.exp(-(((d - radius * 1.05) / 0.2) ** 2))

    # Towards its edge the picture turns into the plain colour of the land outside, so no seam shows.
    light *= 1 - np.clip((R - 61) / 4.5, 0, 1)
    picture = rgb(REGOLITH)[None, None, :] * np.clip(1 + light, 0.3, 1.2)[..., None]
    # The neon of the fence lies on the ground around every panel.
    for cx, cy, color in panels:
        part = near(cx, cy, 12)
        glow = 0.22 * np.clip(1 - np.hypot(X[part] - cx, Y[part] - cy) / 11, 0, 1) ** 2
        picture[part] = picture[part] * (1 - glow[..., None]) + rgb(color)[None, None, :] * glow[..., None]
    return kit.new_image('ground', picture)


def paint_dust(size=1024, seed=11):
    """A square of pebbles, little pits and strokes of a pen, for the ground close to the camera: there the big picture is
    too coarse. It fits onto itself on all sides. Grey leaves the ground as it is."""
    dice = np.random.default_rng(seed)
    dot = DUST / size
    light = np.zeros((size, size), np.float32)
    sun = np.array((0.55, -0.45)) / hypot(0.55, 0.45)                # towards it, along the ground

    def stamp(cx, cy, reach, paint):
        """`paint` says how much lighter it gets, by the distance from the middle to the east and to the north."""
        columns, rows = (np.arange(int((c - reach) // dot), int((c + reach) // dot) + 2) for c in (cx, cy))
        light[np.ix_(rows % size, columns % size)] += paint(*np.meshgrid((columns + 0.5) * dot - cx, (rows + 0.5) * dot - cy))

    def inside(gap):
        """1 where a distance is below 0 and 0 where it is above, with an edge as wide as a dot."""
        return np.clip(0.5 - gap / dot, 0, 1)

    def pebble(radius, turns):
        def outline(x, y):
            a = np.arctan2(y, x)
            return np.hypot(x, y) - radius * (1 + 0.16 * np.sin(3 * a + turns[0]) + 0.09 * np.sin(5 * a + turns[1]))

        def paint(x, y):
            gap = outline(x, y)
            lit = inside(-(x * sun[0] + y * sun[1]) - 0.12 * radius)
            stone = 0.16 * lit - 0.12 * (1 - lit) - 0.34 * inside(np.abs(gap + 0.012) - 0.011)
            shade = -0.17 * inside(outline(x + sun[0] * radius * 0.7, y + sun[1] * radius * 0.7))
            body = inside(gap)
            return body * stone + (1 - body) * shade
        return paint

    def pit(radius):
        def paint(x, y):
            far = np.hypot(x, y)
            # The sun stands low enough that the near side of the hole lies in the shadow of its own rim.
            dark = inside(far - radius) * inside(radius * 0.92 - np.hypot(x + sun[0] * radius * 0.5, y + sun[1] * radius * 0.5))
            rim = inside(np.abs(far - radius * 1.06) - radius * 0.07) * np.clip(-(x * sun[0] + y * sun[1]) / radius, 0, 1)
            return -0.05 * inside(far - radius) - 0.15 * dark + 0.13 * rim
        return paint

    def stroke(length, turn, bend, wide):
        def paint(x, y):
            along, across = x * cos(turn) + y * sin(turn), y * cos(turn) - x * sin(turn)
            t = np.clip(along / length, -1, 1)
            return -0.15 * inside(np.hypot(along - t * length, across - bend * (1 - t * t)) - wide * (1 - 0.7 * t * t))
        return paint

    for cx, cy in dice.uniform(0, DUST, (46, 2)):
        radius = dice.uniform(0.05, 0.2)
        stamp(cx, cy, radius * 1.4, pit(radius))
    for cx, cy in dice.uniform(0, DUST, (70, 2)):
        radius = 0.025 + 0.075 * dice.random() ** 2
        stamp(cx, cy, radius * 2.6, pebble(radius, dice.uniform(0, 6, 2)))
    for cx, cy in dice.uniform(0, DUST, (26, 2)):                    # a few strokes side by side, as a pen shades a slope
        turn, length = dice.uniform(0, pi), dice.uniform(0.12, 0.3)
        for k in range(int(dice.integers(2, 5))):
            side = 0.07 * k
            stamp(cx - side * sin(turn), cy + side * cos(turn), length + 0.1,
                  stroke(length * dice.uniform(0.6, 1), turn, dice.uniform(-0.02, 0.05), 0.011))
    for cx, cy in dice.uniform(0, DUST, (260, 2)):
        radius = dice.uniform(0.008, 0.02)
        stamp(cx, cy, radius * 2, lambda x, y: -0.2 * inside(np.hypot(x, y) - radius))
    return kit.new_image('dust', np.repeat((0.5 + 0.5 * light)[..., None], 3, axis=2), 'Non-Color')


# --- the sky ---

FOCAL = 2.0   # of the camera the backdrop is laid out for: a 36 mm lens, in halves of the picture's width


def build_backdrop(sky, materials, globe):
    """What hangs in the sky: the Earth with its blue halo, a satellite, a few bright stars. It is laid out the way a
    camera sees it (looking along -z, y up), so one turn of the whole backdrop puts it in front of any camera. `globe`
    is the painted Earth."""
    root = bpy.data.objects.new('backdrop', None)
    sky.objects.link(root)

    def spot(sx, sy, far):
        """A place in the sky by where it shows in the picture: sx and sy from -1 to 1 of half the picture's width."""
        return Vector((sx / FOCAL, sy / FOCAL, -1.0)) * far

    centre = spot(-0.36, 0.362, 1500)
    size = centre.length * tan(radians(4.7))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=18, radius=size)
    ball = bpy.context.object
    ball.name = ball.data.name = 'earth'
    bm = bmesh.new()
    bm.from_mesh(ball.data)
    kit.steady(bm)
    bm.to_mesh(ball.data)
    bm.free()
    for f in ball.data.polygons:
        f.use_smooth = True
    for old in list(ball.users_collection):
        old.objects.unlink(ball)
    sky.objects.link(ball)
    ball.data.materials.append(kit.picture_material('earth', kit.new_image('earth', globe)))
    # Turn it so that North America looks at the camera, the pole leaning a little to the left.
    want = ((-98 + 180) / 360, (30 + 90) / 180)
    uvs = ball.data.uv_layers.active.data
    best = min(ball.data.loops, key=lambda corner: (uvs[corner.index].uv[0] - want[0]) ** 2 + (uvs[corner.index].uv[1] - want[1]) ** 2)
    face = ball.data.vertices[best.vertex_index].co.normalized()

    def frame(forward, up):
        side = (up - forward * up.dot(forward)).normalized()
        return Matrix((forward, side, forward.cross(side))).transposed()

    toward = (-centre).normalized()
    lean = Vector((sin(radians(-16)), cos(radians(-16)), 0))
    turn = frame(toward, lean) @ frame(face, Vector((0, 0, 1))).transposed()
    ball.parent = root
    ball.matrix_local = Matrix.Translation(centre) @ turn.to_4x4()

    halo = Part('earth-halo')
    around = [(cos(2 * pi * i / 48), sin(2 * pi * i / 48)) for i in range(49)]
    for grow, color in ((1.022, '#8ec4ff'), (1.05, '#5a9cf5'), (1.085, '#3d76dc')):
        for (x1, y1), (x2, y2) in zip(around, around[1:]):               # a ring: the middle lies behind the globe
            low, high = size * 0.985, size * grow
            halo.plate([(x1 * low, y1 * low, 0), (x1 * high, y1 * high, 0), (x2 * high, y2 * high, 0), (x2 * low, y2 * low, 0)], color=color, mat=SHEER)
    made = halo.finish(sky, materials, at=centre, rot=toward.to_track_quat('Z', 'Y').to_euler())
    made.parent = root

    stars = Part('stars')
    for sx, sy, long in ((-0.855, 0.405, 26), (0.686, 0.485, 22), (0.16, 0.5, 13), (-0.6, 0.52, 11), (0.9, 0.2, 12), (-0.1, 0.33, 9), (0.43, 0.3, 10)):
        at = spot(sx, sy, 2400)
        for a, b in (((long, 0, 0), (0, long * 0.1, 0)), ((0, long, 0), (long * 0.1, 0, 0))):
            stars.plate([at + Vector(a), at + Vector(b), at - Vector(a), at - Vector(b)], color='#ffffff', mat=GLOW)
    # And small ones all around, except in front of the Earth. Up is not where the backdrop has it, so they go everywhere.
    dice = random.Random(12)
    for _ in range(900):
        rise, turn = dice.uniform(-1, 1), dice.uniform(0, 2 * pi)
        way = Vector((cos(turn) * (1 - rise * rise) ** 0.5, sin(turn) * (1 - rise * rise) ** 0.5, rise))
        if way.angle(centre) < radians(5.6):
            continue
        side = way.orthogonal().normalized()
        over = way.cross(side)
        long = 1.1 + 2.3 * dice.random() ** 3
        shade = kit.mix('#5a6788', '#f4f8ff', dice.random() ** 1.5)
        stars.plate([way * 2400 + v * long for v in (over, side, -over, -side)], color=shade, mat=GLOW)
    made = stars.finish(sky, materials)
    made.parent = root

    craft = Part('satellite')
    props.satellite(craft)
    made = craft.finish(sky, materials, at=spot(0.6, 0.4, 800), rot=(radians(62), radians(-24), radians(28)), scale=(3.1, 3.1, 3.1))
    made.parent = root
    return root


def aim_backdrop(root, bearing=5.0, rise=7.0):
    """Hang the sky for the game: the middle of the backdrop at this bearing and this far above the horizon."""
    a, e = radians(bearing), radians(rise)
    root.rotation_euler = Vector((sin(a) * cos(e), cos(a) * cos(e), sin(e))).to_track_quat('-Z', 'Y').to_euler()
    root.location = (0, 0, 0)


def build_world():
    """Black space. It gives no light: all the light is the sun's, so the steps of shade fall where the game's own shader
    puts them."""
    world = bpy.data.worlds.new('space')
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.003, 0.004, 0.010, 1)


# --- what stands where ---

def fence_panels():
    """Where the panels of the fence stand: (x, y, bearing, colour), and whether that is a gate."""
    made = []
    for slot in range(SLOTS):
        bearing = (slot + 0.5) * 360 / SLOTS
        gate = slot in GATES
        made.append((*polar(FENCE, bearing), bearing, LASER if gate else NEON[slot % 2], gate))
    return made


def bridge(p, look, **more):
    """A truss as long, wide and high as the rules have it. The rules run it along the bearing it is turned to, a truss
    runs along its x."""
    rule = RULES['shapes'][look][0]
    run = rule['height'] / tan(radians(rule['rampAngle']))
    p.push(rot=(0, 0, pi / 2))
    props.truss(p, rule['length'] + 2 * run, rule['width'], rule['height'], run, rails=rule.get('rails', 0), legs=rule.get('legs', 0), **more)
    p.pop()


# How the things of the rules look: what builds them, how they lean (degrees) and how deep they sink into the ground, and
# how far around them the ground is darker.
LOOKS = {
    'fridge': dict(build=relics.fridge, tilt=(-5, 12), sink=1.0, shadow=5.5),
    'toaster': dict(build=relics.toaster, tilt=(-3, 4), sink=0.5, shadow=7.5),
    'washer': dict(build=relics.washer, tilt=(1.5, -2), sink=0.4, shadow=6.5),
    'plunger': dict(build=relics.plunger, tilt=(0, 20), sink=0.15, shadow=3.2),
    'ramp': dict(build=lambda p, dice: bridge(p, 'ramp')),
    'bridge': dict(build=lambda p, dice: bridge(p, 'bridge', deck='wood')),
    'pipe-elbow': dict(build=lambda p, dice: props.pipe_elbow(p, tall=2.9), shadow=2.5),
    'pipe-arch': dict(build=lambda p, dice: props.pipe_arch(p), shadow=3.5),
    'barrier': dict(build=lambda p, dice: props.jersey(p, length=5.2, tall=1.6, dice=dice), sink=0.3),
    'crate': dict(build=lambda p, dice: props.crate(p, dice), shadow=1.8),
    'blocks-432': dict(build=lambda p, dice: props.block_pile(p, dice), shadow=3.5),
    'blocks-32': dict(build=lambda p, dice: props.block_pile(p, dice, rows=(3, 2)), shadow=3.0),
    'blocks-321': dict(build=lambda p, dice: props.block_pile(p, dice, rows=(3, 2, 1)), shadow=3.0),
    'wall-321': dict(build=lambda p, dice: props.block_pile(p, dice, rows=(3, 2, 1), deep=1), shadow=3.0),
    'tyres-3': dict(build=lambda p, dice: props.tyre_stack(p, dice), shadow=1.6),
    'tyres-2': dict(build=lambda p, dice: props.tyre_stack(p, dice, count=2), shadow=1.6),
    'tyre': dict(build=lambda p, dice: props.tyre(p, (0, 0, 0.42)), shadow=1.4),
    'rock': dict(build=lambda p, dice: p.rock(1.0, at=(0, 0, 0.3), seed=dice.randrange(10 ** 6), scale=(1, 0.95, 0.7), color='#a8acb3'), shadow=1.2),
}


def place_props(scenery, materials, stands, sides):
    """Everything inside the fence. `stands` collects (x, y, radius) of what should darken the ground around it;
    `sides` are the paintings for the big old machines."""
    made = []
    for number, thing in enumerate(RULES['things']):
        look, x, y, size = thing['look'], thing['x'], thing['z'], thing.get('size', 1)
        as_built = LOOKS[look]
        p = Part(look, painted=look in sides)
        as_built['build'](p, sides[look] if look in sides else random.Random(number))
        tilt = as_built.get('tilt', (0, 0))
        obj = p.finish(scenery, materials, at=on_ground(x, y, -as_built.get('sink', 0.0) * size),
                       rot=(radians(tilt[0]), radians(tilt[1]), -radians(thing.get('yaw', 0))), scale=(size, size, size))
        obj['thing'] = number + 1           # the game fades a thing that hides the player's car, and finds it by this
        made.append(obj)
        if as_built.get('shadow'):
            stands.append((x, y, as_built['shadow'] * size))

    # What no rule knows of, because it is in nobody's way.
    dice = random.Random(4)
    loose = Part('loose')
    fridge = next(thing for thing in RULES['things'] if thing['look'] == 'fridge')
    loose.push(at=on_ground(fridge['x'] + 4.0, fridge['z'] - 3.1))
    props.sparks(loose, dice)
    loose.pop()
    for _ in range(120):                                            # pebbles
        far, bearing = 58 * dice.random() ** 0.5, dice.uniform(0, 360)
        x, y = polar(far, bearing)
        size = dice.uniform(0.18, 0.5)
        loose.rock(size, at=on_ground(x, y, size * 0.25), seed=dice.randrange(10 ** 6), scale=(1, 0.8, 0.6), rot=(0, 0, dice.uniform(0, 6)), sub=1, color='#a4a8af')
    made.append(loose.finish(scenery, materials))
    return made


def place_fence(scenery, materials):
    made = []
    dice = random.Random(6)
    for x, y, bearing, color, gate in fence_panels():
        p = Part('gate' if gate else 'fence')
        if gate:
            props.laser_gate(p, color)
        else:
            props.fence_panel(p, color, dice)
        made.append(p.finish(scenery, materials, at=on_ground(x, y, -0.15), rot=(0, 0, -radians(bearing))))
    return made


def place_outside(scenery, materials):
    """Rocks, masts and lights on the plain around the arena. Nothing tall stands on the four lines from which the
    arena is looked at, so no mast hides it."""
    dice = random.Random(9)
    made = []

    def stand(name, builder, far, bearing, turn=0.0, **more):
        p = Part('outside-' + name)
        builder(p, **more)
        x, y = polar(far, bearing)
        made.append(p.finish(scenery, materials, at=on_ground(x, y, -0.3), rot=(0, 0, -radians(turn))))

    for bearing in (45, 135, 225, 315):
        stand('floodlight', props.floodlight, 105, bearing, turn=bearing + 180)
    for bearing in (0, 90, 180, 270):
        stand('floodlight', props.floodlight, 150, bearing, turn=bearing + 180, tall=24)
    for far, bearing in ((80, 322), (84, 142), (83, 52)):
        stand('antenna', props.antenna, far, bearing, turn=bearing)
    stand('dish', props.dish, 104, 36, turn=250)
    stand('pipeline', props.pipe_run, 75, 325, turn=325 + 180)
    stand('pipe-outside', props.pipe_arch, 71, 252, turn=252)

    rocks = Part('outside-rocks')
    for far, bearing, tall, wide in ((86, 28, 21, 5.5), (106, 64, 14, 4.5), (92, 118, 16, 5), (102, 152, 12, 4), (94, 207, 18, 5.5),
                                     (100, 242, 13, 4.5), (92, 303, 22, 6), (104, 338, 15, 4.5)):
        x, y = polar(far, bearing)
        props.spire(rocks, on_ground(x, y), tall, wide, seed=int(far * bearing))
        for _ in range(3):                                          # and what broke off it
            bx, by = polar(wide * dice.uniform(1.0, 1.7), dice.uniform(0, 360), (x, y))
            size = dice.uniform(1.0, 2.2)
            rocks.rock(size, at=on_ground(bx, by, size * 0.3), seed=dice.randrange(10 ** 6), scale=(1, 0.85, 0.75), rot=(0, 0, dice.uniform(0, 6)))
    for axis in (0, 90, 180, 270):                                  # big boulders in the corners of every view
        for way in (-23, 23):
            x, y = polar(dice.uniform(75, 78), axis + way)
            size = dice.uniform(2.8, 3.6)
            rocks.rock(size, at=on_ground(x, y, size * 0.35), seed=dice.randrange(10 ** 6), scale=(1.15, 0.9, 0.75), rot=(0, 0, dice.uniform(0, 6)), color='#b3b7bd')
    for _ in range(46):
        x, y = polar(dice.uniform(64, 175), dice.uniform(0, 360))
        size = dice.uniform(0.7, 2.6)
        rocks.rock(size, at=on_ground(x, y, size * 0.3), seed=dice.randrange(10 ** 6), scale=(1, 0.85, 0.7), rot=(0, 0, dice.uniform(0, 6)), sub=2 if size > 1.4 else 1)
    for _ in range(70):
        x, y = polar(dice.uniform(62, 130), dice.uniform(0, 360))
        size = dice.uniform(0.2, 0.55)
        rocks.rock(size, at=on_ground(x, y, size * 0.25), seed=dice.randrange(10 ** 6), scale=(1, 0.8, 0.6), sub=1, color='#a4a8af')
    made.append(rocks.finish(scenery, materials))
    return made


TRACKS = [(RING['x'], RING['z'], 22.0, 0, 360), (-9.0, -26.5, 15.5, 215, 120), (6, -4, 35, 100, 250), (22, 10, 15, 300, 150),
          (-26, 8, 13, 20, 200), (32, -22, 11, 180, 60), (0, 31, 11, 100, 290), (-2, -2, 43.5, 325, 55), (-58, -58, 34, 20, 70), (58, 58, 34, 200, 250)]


def build(parts=None):
    """Put the arena together. `parts` picks some of it ('ground', 'fence', 'props', 'outside', 'sky') for a quick look.
    Returns the collections and the backdrop, for whoever renders or exports."""
    wanted = lambda name: parts is None or name in parts
    kit.reset()
    materials = [kit.paint_material(0.12, 0.72), kit.glow_material(), kit.sheer_material()]
    plain = kit.paint_material(0.12, 0.6, name='land')      # the far plain curves away from the sun: it must not go dark for that
    scenery, land, sky = kit.collection('scenery'), kit.collection('land'), kit.collection('sky')
    stands = []
    # The paintings take the longest, and need nothing of Blender: they are made side by side.
    painter = ThreadPoolExecutor(2)
    old_things, globe = (painter.submit(work) if wanted(name) else None for work, name in ((relics.paint_all, 'props'), (earth.paint, 'sky')))
    if wanted('props'):
        sides, picture = old_things.result()
        materials.append(kit.painted_material('worn', kit.new_image('worn', picture), 0.12, 0.72))
        place_props(scenery, materials, stands, sides)
    if wanted('fence'):
        place_fence(scenery, materials)
    if wanted('outside'):
        place_outside(scenery, materials)
    if wanted('ground'):
        picture = paint_ground([(x, y, color) for x, y, _, color, _ in fence_panels()], stands, TRACKS)
        paint_dust()        # only for the game: these pictures are taken from too far away to show it
        build_ground(land, plain, kit.painted_material('ground', picture, 0.12, 0.78))
    backdrop = build_backdrop(sky, materials, globe.result()) if wanted('sky') else None
    build_world()
    # The same sun as in the game, and strong enough that a face looking straight at it counts as 1.
    kit.sun((-0.55, 0.45, -1.0), strength=pi)
    return dict(scenery=scenery, land=land, sky=sky, backdrop=backdrop)
