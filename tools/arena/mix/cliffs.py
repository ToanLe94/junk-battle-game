"""Everything below the ground: the cliffs of the rock in space, the banks of the lava, the lava itself and its falls.

Cliffs are made of columns that stand side by side along an edge and grow thinner downwards, so that dark gaps open between them.
Behind the first row stands a second, deeper one, and a third. Every column is a skin of flat facets.
"""

import random
from math import cos, hypot, pi, sin

import bpy
import numpy as np
from mathutils import Vector

import kit
import layout
import paint
import relief

# Colours from the top of a wall (0) to its foot (1).
TONES = {
    'ice': [(0, '#f1f8fb'), (0.03, '#bfe2ee'), (0.10, '#93cbe0'), (0.32, '#70b3d1'), (0.62, '#5092b8'), (1.0, '#3b6d97')],
    'deep ice': [(0, '#74aecb'), (0.3, '#5690b5'), (1.0, '#3b6d97')],
    'mars': [(0, '#c67c52'), (0.05, '#b46b44'), (0.30, '#9c5839'), (0.65, '#7b4532'), (1.0, '#5b3631')],
    'moon': [(0, '#a4a5a5'), (0.05, '#8a8d95'), (0.30, '#70757f'), (0.65, '#585d6a'), (1.0, '#424755')],
    'under ice': [(0, '#6f7f8f'), (0.15, '#74605c'), (0.5, '#5f4a4b'), (1.0, '#453b45')],
    'under mars': [(0, '#80483a'), (0.5, '#5f382f'), (1.0, '#432b30')],
    'under moon': [(0, '#60646f'), (0.5, '#4a4e5a'), (1.0, '#363a47')],
    'bank ice': [(0, '#f1f8fb'), (0.14, '#d3e9f2'), (0.30, '#b4dbea'), (0.65, '#8fc4dc'), (1.0, '#6fa6c6')],
    'bank mars': [(0, '#b56c45'), (0.16, '#9d5a3a'), (0.5, '#824832'), (1.0, '#5f362b')],
    'bank moon': [(0, '#a3a29f'), (0.16, '#8f8781'), (0.42, '#85604f'), (1.0, '#60392d')],
}


def tone(kind, t):
    """The colour of a wall so far down, as numbers."""
    stops = TONES[kind]
    t = min(max(t, 0.0), 1.0)
    for (a, one), (b, other) in zip(stops, stops[1:]):
        if t <= b:
            return np.array(kit.lin(kit.mix(one, other, (t - a) / (b - a)))[:3])
    return np.array(kit.lin(stops[-1][1])[:3])


class Skin:
    """Facets in the making. `marked` edges get a line of the pen; `quiet` faces, which run on under the ground, get none between them.
    A `light` one is for the game: it does with fewer facets, and says in its texture what the shader wants to know of every corner:
    how far it is from an edge that catches light (in REACH metres), and how much the lava below heats it."""

    REACH = 2.0

    def __init__(self, name, light=False):
        self.name, self.light = name, light
        self.verts, self.heat, self.faces, self.paint, self.marked, self.rim, self.quiet = [], [], [], [], [], [], []

    def vert(self, at, heat=0.0):
        self.verts.append(tuple(at))
        self.heat.append(heat)
        return len(self.verts) - 1

    def tri(self, a, b, c, colors, out, rim=(9.0, 9.0, 9.0), quiet=False):
        """A facet that looks along `out`, roughly. `rim`: how far each corner is from an edge that catches light."""
        pa, pb, pc = (Vector(self.verts[i]) for i in (a, b, c))
        if (pb - pa).cross(pc - pa).dot(out) < 0:
            b, c, colors, rim = c, b, (colors[0], colors[2], colors[1]), (rim[0], rim[2], rim[1])
        self.faces.append((a, b, c))
        self.quiet.append(quiet)
        self.paint.extend(colors)
        self.rim.extend(rim)

    def facet(self, ring, colors, out, heart=None, lit=None):
        """A flat piece with any number of corners, as a fan around its middle. `heart` is its colour there; `lit` says which of its
        edges, each from one corner to the next, catch light."""
        if self.light and not (lit and any(lit)):
            for n in range(1, len(ring) - 1):
                self.tri(ring[0], ring[n], ring[n + 1], (colors[0], colors[n], colors[n + 1]), out)
            return
        places = [Vector(self.verts[i]) for i in ring]
        m = sum(places, Vector()) / len(places)
        middle = self.vert(m, sum(self.heat[i] for i in ring) / len(ring))
        heart = sum(colors) / len(colors) if heart is None else heart
        for n, a in enumerate(ring):
            k = (n + 1) % len(ring)
            way = places[k] - places[n]
            far = way.cross(m - places[n]).length / max(way.length, 1e-6)
            self.tri(a, ring[k], middle, (colors[n], colors[k], heart), out, (0.0, 0.0, far) if lit and lit[n] else (9.0, 9.0, 9.0))

    def quad(self, ring, colors, out, dice, luck=0.09, quiet=False):
        """Four corners as two facets. `luck` is how much they differ."""
        k = dice.randrange(2)
        for part in ((0, 1, 2), (0, 2, 3)):
            i, j, l = (ring[(n + k) % 4] for n in part)
            shade = 1 + dice.uniform(-luck, luck)
            self.tri(i, j, l, tuple(colors[(n + k) % 4] * shade for n in part), out, quiet=quiet)

    def mark(self, a, b):
        self.marked.append((min(a, b), max(a, b)))

    def finish(self, material, where):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        col = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        rgba = np.ones((len(self.paint), 4), np.float32)
        rgba[:, :3] = np.minimum(np.array(self.paint, np.float32), 1 if self.light else 9)
        col.data.foreach_set('color', rgba.ravel())
        if self.light:
            uv, heat = mesh.uv_layers.new(name='UVMap'), np.array(self.heat, np.float32)
            loops = np.array(self.faces, np.int32).ravel()
            uv.data.foreach_set('uv', np.stack([np.clip(np.array(self.rim, np.float32) / self.REACH, 0, 1), 1 - np.clip(heat[loops], 0, 1)], 1).ravel())
            quiet = mesh.attributes.new('quiet', 'INT', 'FACE')
            quiet.data.foreach_set('value', np.array(self.quiet, np.int32))
        rim = mesh.attributes.new('rim', 'FLOAT', 'CORNER')
        rim.data.foreach_set('value', np.array(self.rim, np.float32))
        heat = mesh.attributes.new('heat', 'FLOAT', 'POINT')
        heat.data.foreach_set('value', np.array(self.heat, np.float32))
        wanted = set(self.marked)
        faces = mesh.attributes.new('freestyle_face', 'BOOLEAN', 'FACE')
        faces.data.foreach_set('value', self.quiet)
        lines = mesh.attributes.new('freestyle_edge', 'BOOLEAN', 'EDGE')
        lines.data.foreach_set('value', [tuple(sorted(e.vertices)) in wanted for e in mesh.edges])
        mesh.materials.append(material)
        obj = bpy.data.objects.new(self.name, mesh)
        where.objects.link(obj)
        return obj


def outward(corners, side):
    """Which way is out at every corner of an edge: away from the ground."""
    made = []
    for i in range(len(corners)):
        a, b = corners[max(i - 1, 0)], corners[min(i + 1, len(corners) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        size = hypot(dx, dy) or 1
        made.append(Vector((-dy / size * side, dx / size * side, 0)))
    return made


def groups(corners, name, least=0.5):
    """An edge cut into columns: at every place where it bends inwards."""
    cuts = [0] + [i for i, _ in paint.notches(corners, name, 20)] + [len(corners) - 1]
    made, begin = [], 0
    for i in cuts[1:]:
        if i == begin:
            continue
        if layout.reach(corners[begin], corners[i]) > least or i == len(corners) - 1:
            made.append((begin, i))
            begin = i
    return made


def under(a, b, clear=0.35):
    """`b`, lowered until a straight line from `a` to it stays below the ground by `clear`, for the mesh of the ground cuts its corners."""
    for t in (0.04, 0.08, 0.12, 0.16, 0.20, 0.25, 0.30, 0.36, 0.43, 0.5, 0.6, 0.75, 1.0):
        b.z = min(b.z, a.z + (relief.ground_at(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t) - clear * min(1, 4 * t) - a.z) / t)
    return b


def column(skin, tops, outs, depth, tones, dice, rows, taper, shrink, rough, back, heat, lip=0.14, glassy=False, tip=True, lined=0.6, bulge=0.0, wild=0.20, buried=True, lips=True):
    """One column under the corners `tops` (places with their heights). `rows` are how far down its facets end, as parts of `depth`;
    `taper(t)` is how far it has gone back there and `shrink(t)` how much narrower it is; `rough` how far corners stick out, `bulge` how
    far its middle does. Two or three upright ridges cut it into broad facets that differ by `wild`. With `glassy` light catches in
    their edges."""
    count = len(tops)
    middle = sum((Vector(p) for p in tops), Vector()) / count
    out = sum(outs, Vector()).normalized()
    side = Vector((-out.y, out.x, 0))
    if (Vector(tops[-1]) - Vector(tops[0])).dot(side) < 0:
        side = -side
    at = [(Vector(p) - middle).dot(side) for p in tops]
    half = max(0.4, (at[-1] - at[0]) / 2)
    place = [min(1.0, max(-1.0, (s - (at[0] + at[-1]) / 2) / half)) for s in at]
    inner = list(range(1, count - 1))
    wide = 2 * half
    keep = sorted(dice.sample(inner, min(len(inner), 1 if wide < 3.2 else dice.choice((1, 2)) if wide < 5.5 else 2))) if inner else []
    ridges = [0, *keep, count - 1]
    skew = [dice.uniform(-0.10, 0.10) for _ in ridges]                    # facets do not end on one level
    grid = []
    for n, t in enumerate(rows):
        spots = {}
        for k, i in enumerate(ridges):
            top = Vector(tops[i])
            p = top - out * taper(t) - side * (top - middle).dot(side) * shrink(t)
            p += out * bulge * ((1 - place[i] ** 2) - 0.35 * place[i] ** 2) * min(1.0, 0.35 + t * 3.5) * (1 - 0.35 * t)
            last = n == len(rows) - 1
            if n:
                p += out * dice.uniform(-rough, rough) * (0.6 + 0.5 * t) + side * dice.uniform(-rough, rough) * 0.55
                p.z = top.z - depth * (t + skew[k] * (0.6 if last else 1.0) * min(1.0, t * 4) + (0 if last else dice.uniform(-0.06, 0.06) * min(1.0, t * 5)))
            spots[i] = p
        row = []
        for i in range(count):
            if n == 0 or i in spots:
                p = Vector(tops[i]) + outs[i] * lip - Vector((0, 0, lip * 2.2)) if n == 0 else spots[i]
            else:                                                          # what lies between two ridges is flat
                l, r = max(k for k in ridges if k < i), min(k for k in ridges if k > i)
                f = (at[i] - at[l]) / max(at[r] - at[l], 1e-6)
                p = spots[l].lerp(spots[r], min(1.0, max(0.0, f)))
            row.append(skin.vert(p, heat(p)))
        ends = []
        for i in (0, count - 1):                                           # its flanks run back into the rock
            a = Vector(skin.verts[row[i]])
            p = a - out * back + side * dice.uniform(-0.3, 0.3)
            p.z = min(p.z, relief.ground_at(p.x, p.y) - 0.6)
            if buried:
                p = under(a, p)
            ends.append(skin.vert(p, heat(p) * 0.4))
        grid.append((ends[0], row, ends[1]))
    tint = 1 + dice.uniform(-0.08, 0.08)
    shade = lambda t: tone(tones, t) * tint
    # The edge above: a strip that goes in under the ground, so that no line is drawn twice, and a lip that catches the light.
    rim = [skin.vert(Vector(p) - Vector((0, 0, 0.03))) for p in tops]
    deep = []
    for p, o in zip(tops, outs):
        q = Vector(p) - o * 1.1
        q.z -= 0.35
        deep.append(skin.vert(under(Vector(p) - Vector((0, 0, 0.03)), q, 0.30) if buried else q))
    for i in range(count - 1):
        skin.quad([deep[i], deep[i + 1], rim[i + 1], rim[i]], [shade(0)] * 4, Vector((0, 0, 1)), dice, quiet=True)
        a, b = grid[0][1][i], grid[0][1][i + 1]
        light = shade(0)
        edge = (-9.0,) * 3 if glassy and lips else (9.0,) * 3
        skin.tri(rim[i], rim[i + 1], b, (light, light, light), outs[i] + Vector((0, 0, 1)), edge)
        skin.tri(rim[i], b, a, (light, light, light), outs[i] + Vector((0, 0, 1)), edge)
    def plane(ring, down, first, cut=None):
        """One flat piece of the front: its corners, and how far down each of them lies. Its first edges are the rim of the ground,
        edge number `cut` is one where a plane was broken in two: no light catches in those."""
        luck = 1 + dice.uniform(-wild, wild)
        colors = [shade(max(t, 0.02)) * luck for t in down]
        lit = None
        if glassy:
            lit = [dice.random() < 0.20 for _ in ring]
            lit[:first] = [False] * first
            if cut is not None:
                lit[cut] = lit[cut] and dice.random() < 0.3
            heart = sum(colors) / len(colors) * np.array((0.80, 0.90, 0.95)) * dice.uniform(0.80, 1.05)
        else:
            heart = sum(colors) / len(colors) * dice.uniform(0.90, 1.05)
        skin.facet(ring, colors, out, heart, lit)

    for n in range(len(grid) - 1):
        upper, lower = grid[n][1], grid[n + 1][1]
        for l, r in zip(ridges, ridges[1:]):
            above, below = upper[l:r + 1], ([lower[r], lower[l]] if n else lower[l:r + 1][::-1])
            high, low = [rows[n]] * len(above), [rows[n + 1]] * len(below)
            if n and dice.random() < (0.34 if glassy else 0.55):               # many are broken in two, from corner to corner
                if dice.random() < 0.5:
                    plane(above + [below[0]], high + low[:1], 0, len(above))
                    plane([above[0], below[0], below[1]], [high[0], *low], 0, 0)
                    broken = (above[0], below[0])
                else:
                    plane(above + [below[1]], high + low[:1], 0, len(above) - 1)
                    plane([above[-1], below[0], below[1]], [high[0], *low], 0, 2)
                    broken = (above[-1], below[1])
                if not glassy and dice.random() < lined:
                    skin.mark(*broken)
            else:
                plane(above + below, high + low, 0 if n else r - l)
            if not glassy and n and dice.random() < lined * 0.7:
                skin.mark(lower[l], lower[r])
        for i in ridges[1:-1]:
            if not glassy and dice.random() < lined:
                skin.mark(upper[i], lower[i])
        for (flank, i, way) in ((0, 0, -side), (2, count - 1, side)):
            ring = [upper[i], lower[i], grid[n + 1][flank], grid[n][flank]]
            dark = [shade(rows[n]) * 0.72, shade(rows[n + 1]) * 0.72, shade(rows[n + 1]) * 0.45, shade(rows[n]) * 0.45]
            skin.quad(ring, dark, way + out * 0.01, dice, quiet=True)
            if not glassy and n:
                skin.mark(upper[i], lower[i])
    if tip:                                                                # below it comes to a point
        ends = [grid[-1][0], *[grid[-1][1][i] for i in ridges], grid[-1][2]]
        last = [skin.verts[i] for i in ends]
        low = Vector([sum(p[k] for p in last) / len(last) for k in range(3)]) - out * back * 0.25
        low.z = min(p[2] for p in last) - depth * dice.uniform(0.05, 0.16)
        point = skin.vert(low, 0)
        for a, b in zip(ends, ends[1:]):
            dark = shade(1.0) * dice.uniform(0.65, 0.95)
            skin.tri(a, b, point, (dark, dark, dark), Vector((0, 0, -1)))


def ledge(skin, tops, outs, drop, wide, depth, dice, rows, heat):
    """A block of ice before a cliff and lower than it, with snow on top."""
    z, last = min(p[2] for p in tops) - drop, len(tops) - 1
    inner = [Vector((x, y, z + 0.5)) - o * 0.8 for (x, y, _), o in zip(tops, outs)]
    outer = [Vector((x, y, z + dice.uniform(-0.3, 0.3))) + o * wide * (0.50 + 0.50 * sin(pi * i / last)) * dice.uniform(0.88, 1.12) for i, ((x, y, _), o) in enumerate(zip(tops, outs))]
    white, up = tone('ice', 0), Vector((0, 0, 1))
    a, b = [skin.vert(p) for p in inner], [skin.vert(p - o * 0.3 - Vector((0, 0, 0.20))) for p, o in zip(outer, outs)]     # its edge lies under the lip of the column
    for i in range(last):
        skin.tri(a[i], a[i + 1], b[i + 1], (white,) * 3, up, (-6.0,) * 3, quiet=True)
        skin.tri(a[i], b[i + 1], b[i], (white,) * 3, up, (-6.0,) * 3, quiet=True)
    column(skin, [tuple(p) for p in outer], outs, depth, 'ice', dice, rows, lambda t: depth * (0.03 * t + 0.20 * t * t), lambda t: 0.02 + 0.36 * t ** 1.3, 0.55, 5.0, heat, lip=0.10, glassy=True,
           bulge=0.16 * layout.reach(outer[0], outer[-1]), wild=0.26, buried=False)


# --- the outside ---

MOUTHS = [(layout.LINES[one][-1], layout.LINES[other][0]) for one, other in (('RIM_SW', 'RIM_NW'), ('RIM_NW', 'RIM_NE'), ('RIM_NE', 'RIM_SE')) if one in layout.LINES]      # where rivers reach the edge


def near_falls(p):
    """How much the light of falling lava reaches a place."""
    best = 0.0
    for a, b in MOUTHS:
        x, y = layout.middle(a, b)
        far = max(0.0, hypot(p[0] - x, p[1] - y) - layout.reach(a, b) * 0.5)
        best = max(best, max(0.0, 1 - far / 6.5) * min(1.0, max(0.0, 1.15 + p[2] / 42)))
    return best * 0.72


def cliffs(icy, rocky, materials):
    """The columns along the edge. Returns nothing; the ice goes to one collection, for its lines are pale, the rock to another."""
    dice = random.Random(12)
    ice, rock = Skin('cliffs of ice'), Skin('cliffs of rock')
    rows = [0, 0.13, 0.36, 0.66, 1.0]
    for name in layout.RIMS:
        corners = layout.LINES[name]
        outs = outward(corners, paint.GROUND[name])
        for a, b in groups(corners, name):
            tops = [(x, y, relief.ground_at(x, y)) for x, y in corners[a:b + 1]]
            mx, my = corners[(a + b) // 2]
            on = outs[(a + b) // 2]
            kind = relief.made_of(mx - on.x * 1.2, my - on.y * 1.2)
            wide = layout.reach(corners[a], corners[b])
            depth = (dice.uniform(13, 24) + max(0, tops[len(tops) // 2][2])) * min(1.0, 0.55 + wide / 9)
            slim = 0.45 if name == 'RIM_S' else 0.62 if name == 'RIM_NE' else 1.0
            taper = lambda t: depth * (0.02 * t + 0.19 * t * t) * slim
            if kind == 'ice':
                column(ice, tops, outs[a:b + 1], depth, 'ice', dice, rows, taper, lambda t: (0.02 + 0.34 * t ** 1.4) * slim, 0.60, 4.5, near_falls, lip=0.10, glassy=True, bulge=0.20 * wide, wild=0.26)
                if name == 'RIM_NE' and wide > 2.5 and dice.random() < 0.75:           # there blocks have slid down before it
                    ledge(ice, tops, outs[a:b + 1], dice.uniform(2.6, 6.5), dice.uniform(2.6, 5.0), depth * dice.uniform(0.55, 0.85), dice, rows, near_falls)
            else:
                column(rock, tops, outs[a:b + 1], depth * 1.1, kind, dice, rows, taper, lambda t: 0.02 + 0.36 * t ** 1.3, 0.60, 4.5, near_falls, lip=0.08, lined=0.55, bulge=0.20 * wide, wild=0.24)
    # Behind them the deeper rows, all of rock but for a little ice where ice lies above.
    whole = layout.ROCK
    for inset, top, low, high, least, most, seed in ((5.0, -7.0, 20, 32, 6.0, 12.0, 21), (12.5, -17.0, 20, 34, 8.0, 15.0, 22), (23.0, -30.0, 16, 30, 10.0, 18.0, 23)):
        dice = random.Random(seed)
        ring, gone = [], 99.0
        for one, other in zip(whole, whole[1:] + whole[:1]):
            gone += layout.reach(one, other)
            if gone > least * 0.5:
                far = hypot(one[0] - 2, one[1] - 4)
                k = 1 - (inset + dice.uniform(-1.3, 1.3)) / far
                ring.append((2 + (one[0] - 2) * k, 4 + (one[1] - 4) * k))
                gone = 0.0
        ring.append(ring[0])
        outs, i = outward(ring, 1), 0
        while i < len(ring) - 1:
            j = min(i + dice.choice((2, 2, 3)), len(ring) - 1)
            mx, my = ring[(i + j) // 2]
            kind = relief.made_of(mx, my)
            deep = kind == 'ice' and inset < 6                             # behind ice stands ice, up to the ground
            z = -3.0 + dice.uniform(-0.6, 0.4) if deep else top + dice.uniform(-2.5, 1.5)
            depth = dice.uniform(low, high)
            if deep:
                column(ice, [(x, y, z) for x, y in ring[i:j + 1]], outs[i:j + 1], depth * 0.8, 'deep ice', dice, [0, 0.12, 0.38, 0.68, 1.0], lambda t: depth * (0.10 * t + 0.16 * t * t),
                       lambda t: 0.05 + 0.4 * t ** 1.4, 0.8, 6, near_falls, glassy=True, bulge=1.6, wild=0.22, lips=False)
            else:
                column(rock, [(x, y, z) for x, y in ring[i:j + 1]], outs[i:j + 1], depth, f'under {kind}', dice, [0, 0.12, 0.38, 0.68, 1.0], lambda t: depth * (0.10 * t + 0.18 * t * t),
                       lambda t: 0.05 + 0.4 * t ** 1.4, 1.0, 6, near_falls, lined=0.45, bulge=1.8, wild=0.22)
            i = j
    # The walls under the mouths of the rivers, and one dark body inside everything.
    for a, b in MOUTHS:
        steps = 4
        edge = [(a[0] + (b[0] - a[0]) * i / steps + dice.uniform(-0.3, 0.3), a[1] + (b[1] - a[1]) * i / steps) for i in range(steps + 1)]
        outs = outward(edge, 1)
        column(rock, [(x, y, layout.LEVEL - 1.0) for x, y in edge], outs, 15, 'under mars', dice, [0, 0.03, 0.2, 0.45, 0.7, 1.0], lambda t: 5.0 * t * t, lambda t: 0.2 * t, 0.6, 4, lambda p: 0.75, lined=0.5)
    body(rock, whole)
    ice.finish(materials['ice'], icy)
    rock.finish(materials['rock'], rocky)


def body(skin, whole):
    """What closes the gaps between the columns from behind."""
    dice = random.Random(3)
    rocky, icy = tone('under moon', 1.0) * 0.5, tone('ice', 0.55) * 1.5
    ring = [p for i, p in enumerate(whole) if i % 4 == 0]
    rows = []
    for inset, z in ((3.2, -3.9), (5.0, -14.0), (13.0, -26.0), (26.0, -40.0), (48.0, -52.0)):
        row = []
        for x, y in ring:
            far = hypot(x - 2, y - 4)
            k = max(0.02, 1 - inset / far)
            row.append(skin.vert((2 + (x - 2) * k, 4 + (y - 4) * k, z + dice.uniform(-0.5, 0.2)), 0))
        rows.append(row)
    count = len(ring)
    for upper, lower in zip(rows, rows[1:]):
        for i in range(count):
            j = (i + 1) % count
            p = Vector(skin.verts[upper[i]])
            dark = icy if upper is rows[0] and relief.made_of(p.x, p.y) == 'ice' else rocky
            skin.quad([upper[i], upper[j], lower[j], lower[i]], [dark] * 4, Vector((p.x - 2, p.y - 4, 0)), dice)
    top = skin.vert((2, 4, -4.0), 0)
    for i in range(count):
        p = skin.verts[rows[0][i]]
        dark = icy if relief.made_of(p[0], p[1]) == 'ice' else rocky
        skin.tri(rows[0][i], rows[0][(i + 1) % count], top, (dark, dark, rocky), Vector((0, 0, 1)))


# --- the banks of the lava ---

ICY = ('CANYON_WEST', 'CANYON_EAST', 'RIVER_WEST')


def bank_of(name, x, y):
    """What the bank is made of. Ice stands only along the canyon; elsewhere snow lies on burnt rock."""
    kind = relief.made_of(x, y)
    if kind == 'ice' and (name not in ICY or y > 44):
        return 'mars'
    return kind


def shores():
    """All banks of the lava: (name, corners, on which side the ground lies)."""
    return [(name, layout.LINES[name], paint.GROUND[name]) for name in layout.BANKS] + [(name, corners, 1) for name, corners in layout.joints()]


def banks(icy, rocky, materials):
    dice = random.Random(31)
    ice, rock = Skin('banks of ice'), Skin('banks of rock')
    level = layout.LEVEL
    for name, corners, side in shores():
        outs = outward(corners, side)
        for a, b in groups(corners, name):
            tops = [(x, y, relief.ground_at(x, y)) for x, y in corners[a:b + 1]]
            mx, my = corners[(a + b) // 2]
            on = outs[(a + b) // 2]
            kind = bank_of(name, mx - on.x * 0.9, my - on.y * 0.9)
            glow = lambda p: max(0.0, min(1.0, (level + 0.62 * abs(level) + 0.25 - p[2]) / (0.55 * abs(level) + 0.55))) ** 1.15
            skin = ice if kind == 'ice' else rock
            wide = layout.reach(corners[a], corners[b])
            column(skin, tops, outs[a:b + 1], 0.5 - level + max(0, tops[0][2]), f'bank {kind}', dice, [0, 0.24, 0.62, 1.0], lambda t: -(0.10 * t if kind == 'ice' else 0.25 * t),
                   lambda t: 0.02 + (0.08 if kind == 'ice' else 0.12) * t, 0.13 if kind == 'ice' else 0.18, 1.2, glow, lip=0.10, glassy=kind == 'ice', tip=False, lined=0.45, bulge=0.16 * wide, wild=0.20)
        # A plain wall behind the columns, for the gaps between them.
        skin = ice if name in ICY else rock
        high = [skin.vert((x - o.x * 0.45, y - o.y * 0.45, relief.ground_at(x, y) - 0.12), 0) for (x, y), o in zip(corners, outs)]
        low = [skin.vert((x - o.x * 0.45, y - o.y * 0.45, -4.2), 0.8) for (x, y), o in zip(corners, outs)]
        dark = tone('bank ice', 1.0) * 0.45 if skin is ice else tone('bank mars', 1.0) * 0.35
        for i in range(len(corners) - 1):
            skin.quad([high[i], high[i + 1], low[i + 1], low[i]], [dark] * 4, outs[i], dice)
    ice.finish(materials['ice'], icy)
    rock.finish(materials['rock'], rocky)


# --- the lava ---

def lava(material, where):
    """The surface in the canyon and its rivers. It reaches under the banks."""
    from mathutils.geometry import delaunay_2d_cdt
    wide = lambda name, by=1.0: [(x - o.x * by, y - o.y * by) for (x, y), o in zip(layout.LINES[name], outward(layout.LINES[name], paint.GROUND[name]))]
    canyon = wide('CANYON_WEST') + wide('BRANCH_SOUTH') + wide('BRANCH_NORTH') + wide('RIVER_WEST') + [(-4.4, 73.9), (1.7, 73.9)] + wide('CANYON_EAST')
    west = [(-64.4, -16.5), *wide('WEST_NORTH'), *wide('WEST_SOUTH'), (-61.2, -24.5)]
    east = [(70.9, -4.7), *wide('EAST_NORTH'), *wide('EAST_SOUTH'), (74.4, -7.2)]
    verts, faces = [], []
    for outline in (canyon, west, east):
        begin = len(verts)
        verts += [Vector(p) for p in outline]
        faces.append(list(range(begin, len(verts))))
    x, y = (v.ravel() for v in np.meshgrid(np.arange(-68, 78, 1.6, np.float32), np.arange(-64, 78, 1.6, np.float32)))
    keep = np.logical_or.reduce([relief.within(x, y, [outline]) > 0.6 for outline in (canyon, west, east)])
    verts += [Vector((float(a), float(b))) for a, b in zip(x[keep], y[keep])]
    placed, _, tris, *_ = delaunay_2d_cdt(verts, [], faces, 1, 1e-4, False)
    x, y = np.array([p.x for p in placed], np.float32), np.array([p.y for p in placed], np.float32)
    mesh = bpy.data.meshes.new('lava')
    corners = [tuple(t) if (placed[t[1]] - placed[t[0]]).cross(placed[t[2]] - placed[t[0]]) > 0 else (t[0], t[2], t[1]) for t in tris]
    level = np.full(len(x), layout.LEVEL, np.float32)
    for a, b in MOUTHS:                                                    # it goes down before the falls, which begin on top of it
        a, b = np.array(a), np.array(b)
        way = (b - a) / np.hypot(*(b - a))
        u, o = (x - a[0]) * way[0] + (y - a[1]) * way[1], -(x - a[0]) * way[1] + (y - a[1]) * way[0]
        level = level - np.where((u > -3) & (u < np.hypot(*(b - a)) + 3), np.clip(o + 1.2, 0, 4) * 1.4, 0)
    mesh.from_pydata(np.stack([x, y, level], 1).tolist(), [], corners)
    mesh.polygons.foreach_set('use_smooth', np.ones(len(corners), bool))
    shore = mesh.attributes.new('shore', 'FLOAT', 'POINT')                 # how far it is to the bank
    shore.data.foreach_set('value', relief.to_banks(x, y) * np.where(relief.inside(x, y, layout.LAND), -1, 1))
    mesh.materials.append(material)
    obj = bpy.data.objects.new('lava', mesh)
    where.objects.link(obj)
    return obj


def falls(material, where):
    """Lava that pours over the edge in three places: in the west, in the north, and a little in the east."""
    for n, ((a, b), long, narrow, back) in enumerate(zip(MOUTHS, (62, 58, 16), (0.36, 0.42, 0.5), (4.0, 3.5, 2.0))):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        across = (b - a)
        wide = across.length * 0.94
        across.normalize()
        out = Vector((-across.y, across.x, 0))
        middle = (a + b) / 2
        dice = random.Random(40 + n)
        verts, uvs, edge, way, faces = [], [], [], [], []
        level = layout.LEVEL
        down = [(-3.4, -0.02), (-2.2, 0.0), (-1.0, 0.03), (-0.1, 0.16), (0.55, 0.52), (1.05, 1.2), (1.40, 2.4), (1.65, 4.2)]        # out over the lip: (out, down)
        z = 4.2
        while z < long:
            z += 2.6
            t = z / long
            down.append((1.65 - back * t ** 1.3, z))                     # then it hangs, and drifts back with the cliff
        gone, before, count = 0.0, None, 14
        early = [dice.uniform(-1.4, 1.2) for _ in range(count + 1)]            # it begins on the lava in tongues
        for k, (o, d) in enumerate(down):
            t = max(0.0, d) / long
            if before:
                gone += hypot(o - before[0], d - before[1])
            before = (o, d)
            w = wide * (1 - (1 - narrow) * min(1, t * 2.2) ** 0.7) * (1 - 0.35 * t) * (1 + 0.05 * sin(k * 1.7 + n))
            shift = 0.5 * sin(t * 5 + n) + 1.4 * t
            for i in range(count + 1):
                u = i / count - 0.5
                p = middle + across * (u * w + shift) + out * (o + 0.5 * cos(pi * u) * min(1, d / 3) + 0.12 * sin(i * 2.1 + d * 0.3))
                p.z = level + 0.06 - d
                verts.append(p)
                uvs.append((u * w + shift * 0.5 + n * 20, gone + n * 31))
                way.append(gone)
                edge.append((min(1.0, (0.5 - abs(u)) * 5.0) if d > 0.3 else 1.0) * min(1.0, max(0.0, (o + 3.0 + early[i]) / 2.4)) * (1.0 if k else 0.0))
        for k in range(len(down) - 1):
            for i in range(count):
                q = k * (count + 1) + i
                faces.append((q, q + 1, q + count + 2, q + count + 1))
        for _ in range(34 if n < 2 else 9):                             # drops that fly beside it
            u, d = dice.choice((-1, 1)) * dice.uniform(0.50, 0.95), long * dice.uniform(0.06, 0.62)
            t, r = d / long, dice.choice((0.07, 0.09, 0.12, 0.17)) * dice.uniform(0.8, 1.2)
            p = middle + across * (u * wide * (1 - 0.55 * t) + 1.4 * t) + out * (1.9 - back * t ** 1.3 + dice.uniform(-0.6, 1.2))
            p.z = level - d
            first = len(verts)
            for q in ((0, 0, 4.5), (1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, -1.8)):
                verts.append(p + Vector(q) * r)
                uvs.append((u * 9 + n * 20, d + n * 31))
                edge.append(1.0)
                way.append(30.0)
            faces += [(first + a, first + 1 + i, first + 1 + (i + 1) % 4) for a in (0, 5) for i in range(4)]
        mesh = bpy.data.meshes.new('fall')
        mesh.from_pydata(verts, [], faces)
        layer = mesh.uv_layers.new(name='UVMap')
        for loop in mesh.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
        value = mesh.attributes.new('edge', 'FLOAT', 'POINT')
        value.data.foreach_set('value', edge)
        value = mesh.attributes.new('gone', 'FLOAT', 'POINT')
        value.data.foreach_set('value', way)
        for f in mesh.polygons:
            f.use_smooth = True
        mesh.materials.append(material)
        obj = bpy.data.objects.new('fall', mesh)
        where.objects.link(obj)
