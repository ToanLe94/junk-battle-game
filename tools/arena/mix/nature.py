"""Crystals, tall rocks, boulders and heaps of snow: skins of flat facets, as the cliffs are (see cliffs.Skin)."""

import random
from math import cos, pi, radians, sin

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import kit
import relief
from cliffs import Skin

STONE = {'mars': '#a86a4a', 'moon': '#a4a5a9', 'snow': '#e6f1f6', 'dark': '#77747a', 'burnt': '#8a4f38', 'red': '#9c4a2e', 'slab': '#9a6e58', 'dome': '#9f6447'}


def rgb(color):
    return np.array(kit.lin(color)[:3])


# --- rocks ---

def hull(skin, points, color, dice, angle=22, foot=0.72, line=0.45, flat=9, wild=0.13, lit=0.0):
    """The skin around these points, in facets that differ by `wild`. It is darker towards its foot by `foot`. Of the edges that bend
    more than `angle` degrees, `line` is the part that gets a line; with `lit` light catches in some, as in ice."""
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    done = bmesh.ops.convex_hull(bm, input=bm.verts)
    lost = {e for name in ('geom_interior', 'geom_unused') for e in done[name] if isinstance(e, bmesh.types.BMVert)}
    bmesh.ops.delete(bm, geom=list(lost), context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=radians(flat), verts=bm.verts, edges=bm.edges)
    bm.normal_update()
    low, high = min(v.co.z for v in bm.verts), max(v.co.z for v in bm.verts)
    base = rgb(color)
    at = {v: skin.vert(v.co) for v in bm.verts}
    for f in bm.faces:
        k = 1 + dice.uniform(-wild, wild)
        shade = lambda v: base * k * (foot + (1.06 - foot) * min(1.0, 1.35 * (v.co.z - low) / max(high - low, 0.01)))
        ring = list(f.verts)
        if lit:
            skin.facet([at[v] for v in ring], [shade(v) for v in ring], f.normal, lit=[dice.random() < lit for _ in ring])
        elif len(ring) == 3:
            skin.tri(*(at[v] for v in ring), tuple(shade(v) for v in ring), f.normal)
        else:
            skin.facet([at[v] for v in ring], [shade(v) for v in ring], f.normal)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > radians(angle) and dice.random() < line:
            skin.mark(at[e.verts[0]], at[e.verts[1]])
    bm.free()


def boulder(skin, at, size, dice, color, squash=0.72, points=13, sink=0.22, **more):
    """A rock of flat sides: `size` is its radius."""
    x, y = at
    z = relief.ground_at(x, y) - size * squash * sink
    turn = dice.uniform(0, 2 * pi)
    found = []
    for i in range(points):                                        # spread evenly over a ball, then shaken
        up = 1 - 1.55 * (i + 0.5) / points
        r = (1 - up * up) ** 0.5
        a = i * 2.39996 + turn
        k = dice.uniform(0.82, 1.12)
        found.append((x + size * r * cos(a) * k, y + size * r * sin(a) * k * 0.92, z + size * squash * (up + 0.45) * k))
    hull(skin, found, color, dice, **more)


def block(skin, at, tall, wide, top, dice, color, sides=7, slant=0.12, rough=0.10, levels=3, sink=0.6, waist=0.0, line=0.9):
    """A squat rock of broad planes: `wide` and `top` are its radii below and above, `waist` how much it swells between them. It ends in
    a slanted cut."""
    x, y = at
    z, h = relief.ground_at(x, y) - sink, tall + sink
    away, turn = dice.uniform(0, 2 * pi), dice.uniform(0, 2 * pi)
    points = []
    for n in range(levels):
        t = n / (levels - 1)
        last = n == levels - 1
        r = top + (wide - top) * (1 - t) + waist * wide * sin(pi * t)
        count = sides if not last else max(4, sides - 2)
        for i in range(count):
            a = 2 * pi * (i + 0.5 * (n % 2) + dice.uniform(-0.22, 0.22)) / count + turn
            q = r * (1 + dice.uniform(-rough, rough))
            up = h * (t + (dice.uniform(-0.30, 0.30) / levels if 0 < n < levels - 1 else 0))
            if last:
                up = h * (1 - slant * (0.5 + 0.5 * cos(a - away)))
            points.append((x + q * cos(a), y + q * 0.92 * sin(a), z + min(up, h)))
    hull(skin, points, color, dice, angle=14, foot=0.66, line=line, flat=5, wild=0.20)


def pillar(skin, at, tall, wide, top, off, dice, color, sides=6, levels=5, sink=1.0, belly=0.12, slant=0.12, line=0.6):
    """A standing rock as a chisel leaves it: broken planes in three corners each, narrower towards a top that is cut at a slant.
    `wide` and `top` are its radii below and above, `off` is how far the top stands from over the middle of the foot."""
    x, y = at
    z, h = relief.ground_at(x, y) - sink, tall + sink
    turn, away = dice.uniform(0, 2 * pi), dice.uniform(0, 2 * pi)
    rings = []
    for n in range(levels):
        t = n / (levels - 1)
        last = n == levels - 1
        r = top + (wide - top) * (1 - t) ** 0.85 + belly * wide * sin(pi * t ** 0.8)
        ring = []
        for i in range(sides):
            a = 2 * pi * (i + 0.5 * n + dice.uniform(-0.17, 0.17)) / sides + turn
            q = r * dice.uniform(0.86, 1.13) if not last else r * dice.uniform(0.94, 1.06)
            up = 1 - slant * (0.5 + 0.5 * cos(a - away)) if last else t * 0.97 + (dice.uniform(-0.26, 0.26) / (levels - 1) if n else 0)
            ring.append(skin.vert((x + off[0] * t + q * cos(a), y + off[1] * t + q * 0.94 * sin(a), z + h * up)))
        rings.append(ring)
    base, red = rgb(color), np.array((1.0, 0.92, 0.86))
    seen = {}

    def shade(i, k):
        t = min(1.0, max(0.0, (skin.verts[i][2] - z - sink) / tall))
        return base * k * (0.70 + 0.36 * min(1.0, 1.5 * t)) * (red + (1 - red) * min(1.0, 2.2 * t))

    def plane(corners, k):
        a, b, c = (Vector(skin.verts[i]) for i in corners)
        normal = (b - a).cross(c - a).normalized()
        middle = (a + b + c) / 3
        t = (middle.z - z) / h
        out = middle - Vector((x + off[0] * t, y + off[1] * t, middle.z))
        normal = -normal if normal.dot(out) < 0 else normal
        far = (c - a).cross(b - a).length / max((b - a).length, 1e-6)
        skin.tri(*corners, tuple(shade(i, k) for i in corners), out, (0.0, 0.0, far) if dice.random() < 0.3 and not skin.light else (9.0, 9.0, 9.0))
        for one, other in zip(corners, corners[1:] + corners[:1]):
            seen.setdefault((min(one, other), max(one, other)), []).append(normal)

    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            k = dice.choice((0.82, 0.92, 1.0, 1.0, 1.08, 1.18))
            plane([low[i], low[j], high[i]], k)
            plane([high[i], high[j], low[j]], k if dice.random() < 0.35 else k * dice.uniform(0.84, 1.18))
    crown = [Vector(skin.verts[i]) for i in rings[-1]]
    skin.facet(rings[-1], [shade(i, 1.16) for i in rings[-1]], Vector((0, 0, 1)), lit=[not skin.light] * sides)
    flat = (crown[2] - crown[0]).cross(crown[4 % sides] - crown[2]).normalized()
    for one, other in zip(rings[-1], rings[-1][1:] + rings[-1][:1]):
        seen[(min(one, other), max(one, other))].append(flat)
    for (one, other), normals in seen.items():
        if len(normals) == 2 and normals[0].angle(normals[1], 0) > radians(17) and dice.random() < line:
            skin.mark(one, other)


def crag(skin, at, tall, wide, top, off, parts, reach, dice, color='#bd7850', boulders=9):
    """A tall rock with lower ones that lean on it, and boulders around: see layout.ROCKS."""
    x, y = at
    few = 2 if skin.light else 0
    pillar(skin, at, tall, wide, top, off, dice, color, sides=7, levels=7 - few, sink=1.2)
    for dx, dy, h, below, above, lean in parts:
        pillar(skin, (x + dx, y + dy), h, below, above, lean, dice, color, sides=6 if few == 0 else 5, levels=max(3, (5 if h > 6 else 4) - few), belly=0.16, slant=0.16)
    for i in range(boulders * 2):
        a = 2 * pi * (i + dice.uniform(-0.4, 0.4)) / (boulders * 2)
        far = reach * dice.uniform(0.80, 1.25)
        boulder(skin, (x + far * cos(a), y + far * sin(a) * 0.9), dice.choice((0.35, 0.5, 0.7, 1.0, 1.3)) * dice.uniform(0.85, 1.15), dice, color, squash=dice.uniform(0.70, 0.95), foot=0.66)


def dome(skin, at, wide, tall, dice, color):
    """A big worn block with a flat top that leans on a lower one."""
    x, y = at
    block(skin, at, tall, wide, wide * 0.80, dice, color, sides=8, slant=0.18, rough=0.06, waist=0.04)
    block(skin, (x + wide * 0.66, y - wide * 0.50), tall * 0.56, wide * 0.50, wide * 0.40, dice, color, slant=0.20, rough=0.08, sink=0.5, waist=0.04)


def mesa(skin, at, wide, tall, dice, color):
    """A low rock with a flat top and steep sides."""
    block(skin, at, tall, wide * 1.10, wide * 0.86, dice, color, sides=9, slant=0.10, rough=0.09, sink=0.8, waist=0.02, line=0.40)


def fin(skin, at, yaw, parts, dice):
    """Broken ice that stands up along the edge, higher at one end: a slab of blue planes for each of `parts` (the boxes of the rules),
    with snow on its back."""
    turn = radians(yaw)
    out = lambda x, y, z: (at[0] + x * cos(turn) + y * sin(turn), at[1] - x * sin(turn) + y * cos(turn), z)
    for n, part in enumerate(parts):
        wide, deep, tall = part['width'] / 2 + 0.15, part['length'] / 2, part['height']
        fall = 0.62 if n < len(parts) - 1 else 0.75                        # how high its far end is
        points = [(sx * wide, sy * deep, -1.2) for sx in (-1, 1) for sy in (-1, 1)] + [(0, -deep * 1.12, tall * 0.30), (0, deep * 1.12, tall * 0.35)]
        points += [(-wide * 0.96, -deep * 0.62, tall * 0.93), (-wide * 0.90, deep * 0.45, tall * 0.99), (wide * 0.30, -deep * 0.70, tall * 0.80), (wide * 0.92, deep * 0.35, tall * fall), (wide * 0.95, -deep * 0.66, tall * fall * 0.88)]
        low = relief.ground_at(*out(part.get('x', 0), 0, 0)[:2])
        places = [out(part.get('x', 0) + x * dice.uniform(0.95, 1.0), y * dice.uniform(0.92, 1.0), low + z) for x, y, z in points]
        hull(skin, places, '#8fcbe2', dice, foot=0.78, flat=4, wild=0.17, lit=0.7)


# --- ice ---

PALE, CLEAR, DEEP = '#cdf2f8', '#8fd5e6', '#5fb4d0'


def shard(skin, foot, tip, r, dice, sides=6, blunt=0.0, tone=1.0, small=False):
    """One crystal from `foot` to `tip`: broad planes that light runs around, deeper below and paler towards the tip."""
    foot, tip = Vector(foot), Vector(tip)
    way = tip - foot
    across = way.orthogonal().normalized()
    other = way.normalized().cross(across)
    if small:
        levels = ((-0.04, 1.06), (0.40, 0.90), (0.72, 0.52)) if not skin.light else ((-0.04, 1.06), (0.62, 0.72))
    elif blunt:
        levels = ((-0.04, 0.96), (0.32, 0.98), (0.64, 0.92), (0.88, 0.80))
    else:
        levels = ((-0.04, 1.14), (0.17, 1.03), (0.38, 0.95), (0.59, 0.83), (0.78, 0.61)) if not skin.light else ((-0.04, 1.14), (0.23, 1.02), (0.50, 0.90), (0.76, 0.64))
    begin = dice.uniform(0, 1)
    rings = []
    for n, (t, k) in enumerate(levels):
        ring = []
        for i in range(sides):
            a = 2 * pi * (i + begin + 0.10 * n + dice.uniform(-0.17, 0.17)) / sides
            q = r * k * dice.uniform(0.90, 1.08)
            up = t + (dice.uniform(-0.085, 0.085) if n and not blunt else dice.uniform(-0.02, 0.02) if n else 0)
            ring.append(skin.vert(foot + way * up + across * q * cos(a) + other * q * sin(a)))
        rings.append(ring)
    point = skin.vert(tip)
    pale, clear, deep = (rgb(c) * tone for c in (PALE, CLEAR, DEEP))

    def facet(ring):
        places = [Vector(skin.verts[i]) for i in ring]
        middle = sum(places, Vector()) / len(places)
        part = lambda p: min(1.0, max(0.0, (p - foot).dot(way) / way.length_squared))
        out = middle - (foot + way * ((middle - foot).dot(way) / way.length_squared))
        luck = dice.choice((0.66, 0.84, 0.95, 1.0, 1.06, 1.22)) * dice.uniform(0.94, 1.06)

        def shade(p):
            t = part(p)
            return (deep * (1 - t / 0.45) + clear * (t / 0.45) if t < 0.45 else clear * (1 - (t - 0.45) / 0.55) + pale * ((t - 0.45) / 0.55)) * luck

        colors = [shade(p) for p in places]
        skin.facet(ring, colors, out, sum(colors) / len(colors) * np.array((0.80, 0.93, 0.96)), [dice.random() < (0.50 if small else 0.62) for _ in ring])

    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            if dice.random() < 0.34 and not small:                 # some planes are broken in two
                k = dice.random() < 0.5
                facet([low[i], low[j], high[j]] if k else [low[i], low[j], high[i]])
                facet([low[i], high[j], high[i]] if k else [low[j], high[j], high[i]])
            else:
                facet([low[i], low[j], high[j], high[i]])
    for i in range(sides):
        facet([rings[-1][i], rings[-1][(i + 1) % sides], point])


def crystal(skin, at, tall, seed, blunt=0.0, thick=0.145, small=8):
    """A tall crystal with smaller ones around its foot."""
    dice = random.Random(seed)
    x, y = at
    z = relief.ground_at(x, y)
    r = tall * thick
    shard(skin, (x, y, z - 0.6), (x + dice.uniform(-0.02, 0.07) * tall, y + dice.uniform(-0.05, 0.05) * tall, z + tall), r, dice, sides=7, blunt=blunt)
    turn = dice.uniform(0, 1)
    for i in range(small):
        a = 2 * pi * (i + turn + dice.uniform(-0.2, 0.2)) / small
        far = r * dice.uniform(0.92, 1.26)
        h = tall * dice.choice((0.13, 0.17, 0.22, 0.28, 0.36)) * dice.uniform(0.9, 1.1)
        lean = dice.uniform(0.0, 0.30)
        foot = (x + far * cos(a), y + far * sin(a), z - 0.5)
        shard(skin, foot, (foot[0] + h * lean * cos(a), foot[1] + h * lean * sin(a), z + h), max(h * 0.29, r * dice.uniform(0.42, 0.60)), dice, sides=5, tone=dice.uniform(0.92, 1.06), small=True)


def heap(at, wide, high, seed, material, where, stretch=1.0):
    """Snow blown together: a low mound with a ragged edge."""
    dice = random.Random(seed)
    x, y = at
    around, rings = 84, 6
    p, q, r = (dice.uniform(0, 6) for _ in range(3))
    edge = [1 + 0.13 * sin(3 * a + p) + 0.12 * sin(8 * a + q) + 0.10 * sin(17 * a + r) + dice.uniform(-0.07, 0.07) for a in (2 * pi * i / around for i in range(around))]
    verts, faces = [(x, y, relief.ground_at(x, y) + high)], []
    for n in range(1, rings + 1):
        t = n / rings
        for i in range(around):
            a = 2 * pi * i / around
            far = wide * t * (1 + (edge[i] - 1) * t)
            px, py = x + far * cos(a) * stretch, y + far * sin(a)
            verts.append((px, py, relief.ground_at(px, py) + high * (1 - t ** 0.75) * dice.uniform(0.88, 1.12) - (0.06 if n == rings else 0)))
    faces += [(0, 1 + i, 1 + (i + 1) % around) for i in range(around)]
    for n in range(rings - 1):
        for i in range(around):
            a, b = 1 + n * around + i, 1 + n * around + (i + 1) % around
            faces.append((a, a + around, b + around, b))
    mesh = bpy.data.meshes.new('heap')
    mesh.from_pydata(verts, [], faces)
    col = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    col.data.foreach_set('color', np.tile(np.append(rgb('#eaf3f7'), 1), len(mesh.loops)).astype(np.float32))
    for f in mesh.polygons:
        f.use_smooth = True
    mesh.materials.append(material)
    obj = bpy.data.objects.new('heap', mesh)
    where.objects.link(obj)
    return obj
