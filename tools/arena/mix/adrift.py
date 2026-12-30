"""Rocks and satellites that drift in the sky. They are real things with ink around them, and hang on the sky frame (stage.py), so that
every camera sees them in the same place. Places and sizes are dots of the picture (space.py)."""

import random
from math import cos, pi, radians, sin

import bmesh
from mathutils import Matrix, Vector

import look
import stage
from cliffs import Skin
from kit import mix
from nature import rgb
from shapes import Part

AWAY = 700.0
# x, y, radius, how long it is drawn out and along which bearing on the picture, how red the lava lights it
ROCKS = [(124, 397, 52, 1.00, 0, 0.0), (206, 445, 14, 1.12, 20, 0.0), (82, 494, 14, 1.05, 60, 0.0), (407, 503, 9, 1.1, 10, 0.0), (155, 1306, 72, 1.10, 20, 1.0), (195, 1222, 12, 1.3, 30, 0.35), (2600, 481, 40, 1.16, -40, 0.0),
         (2505, 450, 10, 1.2, 0, 0.0), (2474, 1346, 49, 1.12, -20, 0.0), (2266, 1403, 18, 1.15, 10, 0.0)]


def frame(right, up):
    """A thing's own axes as the camera sees them: its x and y, each as (right, up, towards us). The second is set square to the first."""
    x = Vector(right).normalized()
    y = (Vector(up) - x * Vector(up).dot(x)).normalized()
    z = x.cross(y)
    return Matrix((x, y, z)).transposed().to_4x4()


def hang(obj, rig, px, py, turned=None, size=1.0):
    """Put a thing built in dots into the sky frame."""
    at, dot = stage.spot(px, py, AWAY)
    obj.parent = rig
    obj.matrix_local = Matrix.Translation(at) @ (turned or Matrix.Identity(4)) @ Matrix.Diagonal((dot * size, dot * size, dot * size, 1))
    for n, view in enumerate(stage.VIEWS):                         # from above one sees nothing but stars below the map
        obj.hide_render = view == 'top'
        obj.keyframe_insert('hide_render', frame=n + 1)


# --- rocks ---

def rock(rig, where, material, px, py, r, long, along, red, seed):
    """A lump cut by many planes, with dents in it."""
    dice = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4 if r > 30 else 3, radius=1.0)
    way = lambda: Vector((dice.gauss(0, 1), dice.gauss(0, 1), dice.gauss(0, 1))).normalized()
    cuts = [(way(), dice.uniform(0.80, 0.97)) for _ in range(46 if r > 30 else 16)]
    dents = [(way(), dice.uniform(0.35, 0.60), dice.uniform(0.10, 0.22)) for _ in range(6 if r > 30 else 2)]
    for v in bm.verts:
        n = v.co.normalized()
        for d, wide, deep in dents:
            near = max(0.0, 1 - (n - d).length / wide)
            v.co *= 1 - deep * near ** 0.6
        for d, far in cuts:
            over = v.co.dot(d)
            if over > far:
                v.co *= far / over
    turn = Matrix.Rotation(radians(along), 3, 'Z')
    for v in bm.verts:
        v.co = turn @ (Vector((long, 1 / long ** 0.5, 1)) * (turn.transposed() @ v.co))
    bmesh.ops.dissolve_limit(bm, angle_limit=radians(15), verts=bm.verts, edges=bm.edges)
    tone = bm.faces.layers.float.new('tone')
    for f in bm.faces:
        f[tone] = dice.choice((0.55, 0.75, 0.9, 1.0, 1.0, 1.1, 1.2))
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.normal_update()
    skin = Skin('rock adrift')
    base = rgb('#8d8b88')
    lit = lambda p: red * max(0.0, min(1.0, (p.x * 0.95 - p.y * 0.28 - 0.30) * 1.5)) * 0.50
    at = {v: skin.vert(v.co, lit(v.co)) for v in bm.verts}
    for f in bm.faces:
        shade = base * f[tone]
        skin.tri(*(at[v] for v in f.verts), (shade, shade, shade * 0.94), f.normal)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > radians(24) and dice.random() < 0.5:
            skin.mark(at[e.verts[0]], at[e.verts[1]])
    bm.free()
    obj = skin.finish(material, where)
    hang(obj, rig, px, py, size=r)
    return obj


# --- satellites: x along the wings, y along the body, z out of the wings towards us ---

STEEL, GOLD, GOLD_DARK, BLUE, PANE = '#c3ced9', '#c0924c', '#8a6636', '#4a6891', '#b4c2d2'


def wing(p, x0, x1, wide, columns, rows, blue=BLUE, pane=PANE):
    """A panel of glass from x0 to x1 in a pale frame, with a strut to the body."""
    middle, long = (x0 + x1) / 2, abs(x1 - x0)
    p.box((long, wide, 1.0), at=(middle, 0, 0), color=pane, bevel=0.2)
    dx, dy = long / columns, wide / rows
    for i in range(columns):
        for j in range(rows):
            x, y = min(x0, x1) + dx * (i + 0.5), -wide / 2 + dy * (j + 0.5)
            p.box((dx - 1.8, dy - 1.8, 1.2), at=(x, y, 0.05), color=mix(blue, '#6f8fb8', 0.25 * ((i + j) % 2)))
            for k in range(1, 5) if dx > 14 else ():               # hair lines
                u, v = x - dx / 2 + dx * k / 5, dy / 2 - 0.9
                p.plate([(u - 0.2, y - v, 0.72), (u + 0.2, y - v, 0.72), (u + 0.2, y + v, 0.72), (u - 0.2, y + v, 0.72)], mix(blue, '#9fb6d2', 0.45), quiet=True)
    p.bar((0, 0, -0.5), (x0, 0, 0), 1.8, '#8c939c')


def dish(p, r, color='#dfe5ea'):
    """A bowl that looks along -y."""
    p.push(rot=(pi / 2, 0, 0))
    p.lathe([(0.0, 0.0), (r * 0.45, r * 0.07), (r * 0.80, r * 0.24), (r, r * 0.46), (r * 1.05, r * 0.42), (r * 0.82, r * 0.14), (r * 0.45, -r * 0.05), (0, -r * 0.12)], color=color, seg=28,
            colors=['#b9c3cd', '#c9d2da', '#dde4ea', '#f0f4f6', GOLD_DARK, '#8f98a3', '#7f8893'])
    p.bar((0, 0, 0), (0, 0, r * 1.15), r * 0.09, '#6d6a66')
    p.pop()


def big_one(p):
    wing(p, 30, 106, 43, 3, 2)
    wing(p, -30, -106, 43, 3, 2)
    p.box((32, 40, 30), color=STEEL, bevel=3.0, seg=2)
    p.box((24, 30, 2), at=(0, 0, 15), color=mix(STEEL, '#7f93a8', 0.25), bevel=0.4)
    p.box((3, 24, 1.4), at=(-7, 1, 16.4), color='#3a4048')
    p.cyl(3.6, 3, at=(5, 4, 17), color='#e8edf1', seg=14)
    for y, wide in ((20, 34), (-20, 34)):
        p.box((wide, 5, 32), at=(0, y, 0), color=GOLD_DARK, bevel=1.5)
    p.cyl(18, 16, at=(0, 30, 0), rot=(-pi / 2, 0, 0), r2=13, color=GOLD, seg=20)
    p.cyl(18.6, 3, at=(0, 24, 0), rot=(-pi / 2, 0, 0), color=mix(GOLD, '#ffe2a8', 0.35), seg=20)
    p.cyl(5, 6, at=(0, 41, 0), rot=(-pi / 2, 0, 0), color=GOLD_DARK, seg=12)
    p.bar((0, 42, 0), (3, 60, 4), 1.3, '#6f5a3c')
    p.cyl(14, 18, at=(0, -30, 0), rot=(pi / 2, 0, 0), color='#93a7b8', seg=20)
    p.cyl(15, 2.4, at=(0, -26, 0), rot=(pi / 2, 0, 0), color=GOLD_DARK, seg=20)
    p.push(at=(0, -41, 0))
    dish(p, 21)
    p.pop()


def crossed_one(p):
    wing(p, 16, 62, 19, 3, 2)
    wing(p, -16, -62, 19, 3, 2)
    p.push(rot=(0, 0, pi / 2))
    wing(p, 15, 50, 18, 3, 1, '#6d747d', '#98a0a8')
    wing(p, -15, -50, 18, 3, 1, '#6d747d', '#98a0a8')
    p.pop()
    p.box((26, 24, 18), at=(0, 0, -2), color='#d0a052', bevel=3.0)
    p.box((18, 26, 10), at=(0, 1, 2), color='#e0b566', bevel=2.0)
    p.cyl(10, 6, at=(0, 0, 9), color='#7f8a95', seg=16)
    p.cyl(7, 1.6, at=(0, 0, 12.6), color='#aab6c2', seg=16)
    for a in (3.6, 4.4, 5.2):
        p.bar((9 * cos(a), 9 * sin(a), 8), (20 * cos(a), 20 * sin(a), 13), 1.3, '#8c8f96')


def small_one(p):
    wing(p, 8, 30, 9, 3, 1, '#4c5f7a', '#8894a3')
    wing(p, -8, -30, 9, 3, 1, '#4c5f7a', '#8894a3')
    p.cyl(8, 12, color='#8d9198', seg=8)
    p.cyl(5, 3, at=(0, 0, 7), color='#a9a08e', seg=10)


# name, x, y, builder, its own right, up and size
SHIPS = [('satellite', 313, 176, big_one, (0.80, 0.46, -0.36), (-0.70, 0.60, -0.36), 1.0), ('satellite', 976, 143, crossed_one, (0.86, -0.50, 0.10), (0.50, 0.84, 0.25), 1.0), ('satellite', 1375, 211, small_one, (0.88, -0.47, 0.0), (0.40, 0.75, 0.5), 1.0)]


def drift(rig, where, materials):
    """Hang all of it into the sky. `materials` are those of look.all_materials()."""
    metal = [materials[look.METAL_AFAR]] + materials[1:]
    for n, (px, py, r, long, along, red) in enumerate(ROCKS):
        rock(rig, where, materials[look.STONE_AFAR], px, py, r, long, along, red, 900 + n)
    for name, px, py, build, right, up, size in SHIPS:
        p = Part(name)
        build(p)
        hang(p.finish(where, metal), rig, px, py, frame(right, up), size)
