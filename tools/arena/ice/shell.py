"""The ground as a mesh: the plain with its craters, the floors of the pits and the slopes that lead out of them, their walls, the ice
cliffs outside, and the snow as far as one sees. The pictures and the game take all of it from here; the game gets fewer faces (`light`).
"""

import random
from math import cos, hypot, pi, radians, sin

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

import cliffs
import layout
import nature
import relief

LEVEL = layout.LEVEL
CLOSE = 0.022                   # the faces of the ground stay this close to the ground of the rules, in metres
EDGE = 67.0                     # so far out the ground has a picture of its own; beyond lies the snowfield
cliffs.TONES.update({           # colours of walls from the top (0) to the foot (1)
    'pit': [(0, '#e6f4fa'), (0.05, '#7fbade'), (0.35, '#669fce'), (0.75, '#4a86bb'), (1.0, '#3f79ad')],
    'cliff': [(0, '#bfe4f3'), (0.10, '#a2d6ea'), (0.45, '#84c4e0'), (0.80, '#6eb1d4'), (1.0, '#93cae2')],
})


def slope_of(x, y, h=0.02):
    """Which way the land looks."""
    gx, gy = (relief.height(x + h, y) - relief.height(x - h, y)) / (2 * h), (relief.height(x, y + h) - relief.height(x, y - h)) / (2 * h)
    long = np.sqrt(gx * gx + gy * gy + 1)
    return np.stack([-gx / long, -gy / long, 1 / long], -1)


def lines():
    """Lines that no face may cross: the edge, the pits, and the slopes where they begin. (corners, their edges as pairs of numbers)."""
    spots, edges = [], []

    def add(corners, closed):
        first = len(spots)
        spots.extend(corners)
        edges.extend((first + i, first + (i + 1) % len(corners)) for i in range(len(corners) - (not closed)))

    add([layout.polar(a * 5, EDGE) for a in range(72)], True)
    for pit in layout.PITS:
        add(pit, True)
    for s in layout.SLOPES:
        a, half, long = radians(s['yaw']), s['width'] / 2 - 0.02, s['length'] / 2
        at = lambda across, up: (s['x'] + across * cos(a) + up * sin(a), s['z'] - across * sin(a) + up * cos(a))
        add([at(-half, long), at(-half, -long), at(half, -long), at(half, long)], False)
    return spots, edges


def ground():
    """The corners of its triangles, three rows each, with the way the ground looks there. The land starts with wide triangles, and gets
    a corner more wherever one is off, until none is; the floors of the pits are flat."""
    fixed, edges = lines()
    x, y = (v.ravel() for v in np.meshgrid(np.arange(-66, 67, 5.5), np.arange(-66, 67, 5.5)))
    x = x + np.repeat(np.arange(25) % 2, 25) * 2.75
    keep = (np.hypot(x, y) < EDGE - 2) & (np.abs(relief.to_pits(x, y)) > 1.2)
    inner = [np.stack([x[keep], y[keep]], 1)]
    for s in layout.SLOPES:                                                # where a slope begins and ends it bends softly
        a = radians(s['yaw'])
        across, up = (v.ravel() for v in np.meshgrid(np.linspace(-0.47, 0.47, 4) * s['width'], (np.array([0.05, 0.13, 0.22, 0.78, 0.87, 0.95]) - 0.5) * s['length']))
        inner.append(np.stack([s['x'] + across * cos(a) + up * sin(a), s['z'] - across * sin(a) + up * cos(a)], 1))
    for _ in range(14):
        points = np.concatenate([np.array(fixed), *inner])
        verts, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in points], edges, [], 0, 1e-5, False)
        at = np.array([tuple(v) for v in verts])
        corners = np.array([f[:] for f in faces])
        a, b, c = (at[corners[:, k]] for k in range(3))
        wrong = (b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0] < 0
        corners[wrong] = corners[wrong][:, ::-1]
        a, b, c = (at[corners[:, k]] for k in range(3))
        size = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0])
        middle = (a + b + c) / 3
        good = (size > 1e-6) & (np.hypot(middle[:, 0], middle[:, 1]) < EDGE)
        corners, a, b, c, middle = corners[good], a[good], b[good], c[good], middle[good]
        deep = relief.to_pits(middle[:, 0], middle[:, 1]) > 0
        za, zb, zc = (relief.height(p[:, 0], p[:, 1]) for p in (a, b, c))
        worst, where = np.zeros(len(a)), np.zeros((len(a), 2))
        n = 6
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, v = i / n, j / n
                p = a * (1 - u - v) + b * u + c * v
                off = np.where(deep, 0, np.abs(relief.height(p[:, 0], p[:, 1]) - (za * (1 - u - v) + zb * u + zc * v)))
                better = off > worst
                worst, where = np.where(better, off, worst), np.where(better[:, None], p, where)
        close = np.where(np.hypot(middle[:, 0], middle[:, 1]) > layout.RADIUS + 1, 0.15, CLOSE)
        bad = where[worst > close]
        if not len(bad):
            break
        order, taken = np.argsort(-worst[worst > close]), []       # not two at once in the same place
        for i in order:
            if all(hypot(bad[i][0] - q[0], bad[i][1] - q[1]) > 0.35 for q in taken[-400:]):
                taken.append(bad[i])
        inner.append(np.array(taken))
    flat = at[corners.ravel()]
    spots, ways = np.column_stack([flat, relief.height(flat[:, 0], flat[:, 1])]), slope_of(flat[:, 0], flat[:, 1])
    in_pit = deep.repeat(3)
    spots[in_pit, 2], ways[in_pit] = LEVEL, (0, 0, 1)
    for s in layout.SLOPES:
        _, on = relief.climb(s, middle[:, 0], middle[:, 1])
        on = (on & deep).repeat(3)
        up, _ = relief.climb(s, spots[on, 0], spots[on, 1])
        spots[on, 2] = LEVEL * (1 - up - 0.014 * relief.smooth(0.85, 0.97, up) * (up < 0.999))            # it meets the land, not a hand below it
        a, lean = radians(s['yaw']), np.arctan2(-LEVEL, s['length']) * relief.smooth(0.0, 0.20, up) * relief.smooth(1.0, 0.80, up)
        ways[on] = np.stack([-sin(a) * np.sin(lean), -cos(a) * np.sin(lean), np.cos(lean)], 1)
    print(f'[arena] ground: {len(corners):,} triangles, off by at most {worst[~deep].max() * 100:.1f} cm')
    return spots, ways


# --- walls ---

def luck(dice, much):
    return 1 + dice.uniform(-much, much)


def cut_up(corners, wide, dice):
    """A closed line in pieces of about this width: (corners, whether one is a corner of the line itself)."""
    made = []
    for a, b in zip(corners, corners[1:] + corners[:1]):
        count = max(1, round(layout.reach(a, b) / wide))
        made.append((a, True))
        for i in range(1, count):
            t = (i + dice.uniform(-0.18, 0.18)) / count
            made.append(((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), False))
    return made


def outward(corners):
    """The way into the pit at every corner of its outline."""
    made = []
    for i in range(len(corners)):
        a, b = corners[i - 1], corners[(i + 1) % len(corners)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        size = hypot(dx, dy) or 1
        made.append(Vector((dy / size, -dx / size, 0)))
    return made


def mouth(a, b):
    """Whether this piece of the edge of a pit is where a slope reaches the land."""
    x, y = np.array([a[0], b[0], (a[0] + b[0]) / 2]), np.array([a[1], b[1], (a[1] + b[1]) / 2])
    return any((relief.climb(dict(s, width=s['width'] + 0.8, length=s['length'] + 0.5), x, y)[1] & (relief.climb(s, x, y)[0] > 0.9)).all() for s in layout.SLOPES)


def pits(skin):
    """The walls of the pits: a lip of snow, and under it broad broken planes of blue ice. The way they lean is not in the rules, so they
    never stand out by more than a hand or two."""
    dice, up = random.Random(5), Vector((0, 0, 1))
    shade = lambda t, k=1.0: cliffs.tone('pit', t) * k
    for pit in layout.PITS:
        corners = [p for p, _ in cut_up(pit, 2.7 if skin.light else 2.0, dice)]
        count, outs, rows = len(corners), outward(corners), []
        for i, ((x, y), out) in enumerate(zip(corners, outs)):
            top, side = relief.ground_at(x, y), Vector((-out.y, out.x, 0))
            place = lambda o, s, z: skin.vert((x + out.x * o + side.x * s, y + out.y * o + side.y * s, z))
            lip = dice.uniform(0.06, 0.24)
            rows.append([place(-0.05, 0, top + 0.004), place(lip, 0, top - 0.10 - dice.uniform(0, 0.12)), place(dice.uniform(0.0, 0.36), dice.uniform(-0.5, 0.5), top + LEVEL * dice.uniform(0.30, 0.72)), place(dice.uniform(0.16, 0.46), dice.uniform(-0.2, 0.2), LEVEL - 0.3)])
        for i in range(count):
            j = (i + 1) % count
            a, b, out = rows[i], rows[j], outs[i] + outs[j]
            if mouth(corners[i], corners[j]):                                   # no wall: snow that goes down with the slope
                foot = [skin.vert((x, y, relief.ground_at(x, y) - 0.4)) for x, y in (corners[i], corners[j])]
                for ring in ((a[0], b[0], foot[1]), (a[0], foot[1], foot[0])):
                    skin.tri(*ring, (shade(0.0),) * 3, out, (9.0,) * 3, quiet=True)
                continue
            for ring in ((a[0], b[0], b[1]), (a[0], b[1], a[1])):
                skin.tri(*ring, (shade(0.0),) * 3, out + up * 1.4, (9.0,) * 3, quiet=True)

            def plane(ring, lit=(False, False, False)):
                k = dice.choice((0.60, 0.74, 0.88, 1.0, 1.12, 1.42)) * dice.uniform(0.95, 1.05)
                skin.facet(ring, [shade(min(1.0, max(0.05, -skin.verts[n][2] / -LEVEL)), k) for n in ring], out, lit=lit)

            edge = dice.random() < 0.25
            if dice.random() < 0.45:                                            # planes from top to bottom
                if dice.random() < 0.5:
                    plane([a[1], b[1], b[3]], (True, False, edge))
                    plane([a[1], b[3], a[3]])
                else:
                    plane([a[1], b[1], a[3]], (True, edge, False))
                    plane([b[1], b[3], a[3]])
                continue
            if dice.random() < 0.5:                                             # two planes above, two below, cut the one way or the other
                plane([a[1], b[1], a[2]], (True, edge, False))
                plane([b[1], b[2], a[2]])
            else:
                plane([a[1], b[1], b[2]], (True, False, edge))
                plane([a[1], b[2], a[2]])
            if dice.random() < 0.5:
                plane([a[2], b[2], a[3]])
                plane([b[2], b[3], a[3]])
            else:
                plane([a[2], b[2], b[3]])
                plane([a[2], b[3], a[3]])


def crumbs(skin):
    """Lumps of snow: at the foot of the walls, along the rims, and on the lips of the craters. Too low to stop a car."""
    dice = random.Random(8)
    points = 8 if skin.light else 11
    snow = lambda: dice.choice(('#d9edf7', '#c6e2f0', '#b3d6e9'))

    def lump(x, y, size, z=None, squash=0.55):
        before = len(skin.verts)
        nature.boulder(skin, (x, y), size, dice, snow(), squash=squash, points=points, sink=0.35, foot=0.80, line=0.5)
        if z is not None:
            down = z - relief.ground_at(x, y)
            for i in range(before, len(skin.verts)):
                a, b, c = skin.verts[i]
                skin.verts[i] = (a, b, c + down)

    for pit in layout.PITS:
        corners = [p for p, _ in cut_up(pit, 3.0, dice)]
        for (x, y), out in zip(corners, outward(corners)):
            if dice.random() < 0.40:                                             # below
                o = dice.uniform(0.45, 0.75)
                px, py = np.array([x + out.x * o]), np.array([y + out.y * o])
                if not any(relief.climb(s, px, py)[1][0] for s in layout.SLOPES):
                    lump(float(px[0]), float(py[0]), dice.uniform(0.28, 0.62), LEVEL)
            if dice.random() < 0.22:                                             # and above, just behind the lip
                lump(x - out.x * dice.uniform(0.15, 0.5), y - out.y * dice.uniform(0.15, 0.5), dice.uniform(0.35, 0.8), squash=0.42)
    for cx, cy, r, depth, lip in layout.CRATERS:
        count = int(3 + r * 0.9)
        for i in range(count):
            a, far = 2 * pi * (i + dice.uniform(-0.4, 0.4)) / count, r * dice.uniform(0.98, 1.13)
            lump(cx + far * sin(a), cy + far * cos(a), dice.uniform(0.35, 0.95) * min(1.1, 0.5 + r / 14), squash=0.42)


def blocks(light):
    """The ice cliffs outside are upright blocks, one beside the other: for every cliff the edges of its blocks from left to right, each as
    (x, y, the way out, how far it stands out, how high its top is)."""
    dice, made = random.Random(21), []
    for foot in layout.CLIFFS:
        far = np.cumsum([0.0] + [layout.reach(a, b) for a, b in zip(foot, foot[1:])])
        at = lambda s: [float(np.interp(s, far, [p[k] for p in foot])) for k in range(3)]
        s, stands, edges = 0.0, 1, []
        while s < far[-1] - 1:
            wide, step, high = dice.uniform(3.6, 6.8) * (1.2 if light else 1.0), dice.uniform(0.5, 1.9) * stands, dice.uniform(0.86, 1.08)
            for k in (s, min(float(far[-1]), s + wide)):
                (x, y, tall), (ax, ay, _), (bx, by, _) = at(k), at(k - 4), at(k + 4)
                size = hypot(bx - ax, by - ay)
                edges.append((x, y, Vector(((by - ay) / size, -(bx - ax) / size, 0)), step + dice.uniform(-0.5, 0.5), tall * high * dice.uniform(0.95, 1.05)))
            s, stands = s + wide + dice.uniform(0.6, 1.5), -stands
        made.append(edges)
    return made


def cliff(skin):
    """The walls of the ice cliffs, in broad broken planes, and what fell off them."""
    dice, up = random.Random(22), Vector((0, 0, 1))
    shade = lambda t, k=1.0: cliffs.tone('cliff', t) * k
    for edges in blocks(skin.light):
        rows = []
        for x, y, out, step, tall in edges:
            low = relief.ground_at(x, y) - 0.8
            at = lambda o, z: skin.vert((x + out.x * o, y + out.y * o, low + 0.8 + z))
            rows.append((out, tall, [at(step - 0.35, tall), at(step + dice.uniform(-0.5, 0.6), tall * dice.uniform(0.40, 0.70)), at(step + dice.uniform(0.8, 2.2), -0.8)]))
        for n, ((oa, ta, a), (ob, tb, b)) in enumerate(zip(rows, rows[1:])):
            out, tall = oa + ob, (ta + tb) / 2
            if n % 2:                                                            # the side of a block, between two fronts
                across = Vector(skin.verts[b[0]]) - Vector(skin.verts[a[0]])
                out = Vector((across.y, -across.x, 0)) if across.length > 0.1 else out
            foot = relief.ground_at(*skin.verts[a[2]][:2])

            def plane(ring, k, lit=None):
                skin.facet(ring, [shade(min(1.0, max(0.0, 1 - (skin.verts[i][2] - foot) / tall)), k) for i in ring], out, lit=lit)

            k = [dice.choice((0.72, 0.84, 0.94, 1.0, 1.08, 1.20)) * dice.uniform(0.96, 1.04) for _ in range(4)]
            crest = dice.random() < 0.7
            if dice.random() < 0.35:                                             # planes from top to bottom
                if dice.random() < 0.5:
                    plane([a[0], b[0], b[2]], k[0], [crest, False, dice.random() < 0.2])
                    plane([a[0], b[2], a[2]], k[1])
                else:
                    plane([a[0], b[0], a[2]], k[0], [crest, dice.random() < 0.2, False])
                    plane([b[0], b[2], a[2]], k[1])
            else:
                if dice.random() < 0.5:
                    plane([a[0], b[0], a[1]], k[0], [crest, False, False])
                    plane([b[0], b[1], a[1]], k[1])
                else:
                    plane([a[0], b[0], b[1]], k[0], [crest, False, False])
                    plane([a[0], b[1], a[1]], k[1])
                if dice.random() < 0.5:
                    plane([a[1], b[1], a[2]], k[2])
                    plane([b[1], b[2], a[2]], k[3])
                else:
                    plane([a[1], b[1], b[2]], k[2])
                    plane([a[1], b[2], a[2]], k[3])
            skin.mark(a[0], b[0])
            for low, high in ((a[0], a[1]), (a[1], a[2])):
                skin.mark(low, high)
        for n in range(1, len(edges) - 1, 2 if skin.light else 1):               # blocks that fell off lie in the snow at its foot
            x, y, out, step, tall = edges[n]
            far, size = step + dice.uniform(2.0, 5.0), dice.uniform(0.9, 2.6)
            if hypot(x + out.x * far, y + out.y * far) > layout.RING + 4 + size:
                nature.boulder(skin, (x + out.x * far, y + out.y * far), size, dice, dice.choice(('#a5d6ea', '#8cc6e0', '#c3e4f1')), squash=0.72, points=8 if skin.light else 10, sink=0.34, foot=0.85, lit=0.15, wild=0.20)


def caps(skin):
    """The snow on the ice cliffs: it hangs a little over their edge, and slopes back down to the plain."""
    dice, up = random.Random(23), Vector((0, 0, 1))
    pale, blue = nature.rgb('#d8eef7'), nature.rgb('#a9d2e6')
    for edges in blocks(skin.light):
        rows = []
        for x, y, out, step, tall in edges:
            low = relief.ground_at(x, y)
            row = [skin.vert((x + out.x * o, y + out.y * o, low + tall + z)) for o, z in ((step - 0.15, -0.38 - dice.uniform(0, 0.35)), (step - 0.05, 0.02), (step - dice.uniform(1.4, 3.0), dice.uniform(0.35, 0.75)))]
            for far, high in ((11, 1.02), (26, 0.84), (50, 0.36), (76, 0.0)):
                px, py = x - out.x * far * dice.uniform(0.9, 1.1), y - out.y * far * dice.uniform(0.9, 1.1)
                row.append(skin.vert((px, py, max(low + tall * high * dice.uniform(0.94, 1.06), relief.ground_at(px, py)) - (0.6 if high == 0 else 0))))
            rows.append((out, row))
        for (oa, a), (ob, b) in zip(rows, rows[1:]):
            for n in range(len(a) - 1):
                out = oa + ob if n == 0 else up
                for ring in (((a[n], b[n], b[n + 1]), (a[n], b[n + 1], a[n + 1])) if dice.random() < 0.5 else ((a[n], b[n], a[n + 1]), (b[n], b[n + 1], a[n + 1]))):
                    t = dice.uniform(0.0, 0.25) if n < 2 else dice.choice((0.0, 0.1, 0.35, 0.8))
                    skin.tri(*ring, ((pale * (1 - t) + blue * t),) * 3, out)
            skin.mark(a[0], b[0])


def heap(skin, x, y, yaw, wide, deep, dice, high=(0.9, 1.9), far=(1.4, 2.8)):
    """Snow thrown up around a machine that fell from the sky, in steep broken lumps: high at its walls, and low where a car can reach."""
    turn, count = radians(yaw), 14 if skin.light else 20
    rows, begin = [], dice.uniform(0, 1)
    for i in range(count):
        a = 2 * pi * (i + begin + dice.uniform(-0.25, 0.25)) / count
        c, s = cos(a), sin(a)
        wall = min(wide / 2 / max(abs(c), 1e-6), deep / 2 / max(abs(s), 1e-6))                  # how far its wall is in this direction
        up, out = dice.uniform(*high) * (0.72 if i % 2 else 1.0), dice.uniform(*far) * (1.15 if i % 2 else 0.90)
        row = []
        for o, z in ((-1.1, up), (0.05, up * 0.84), (0.32, min(0.33, up * 0.30)), (out, -0.12)):
            u, v = c * (wall + o), s * (wall + o)
            px, py = x + u * cos(turn) + v * sin(turn), y - u * sin(turn) + v * cos(turn)
            row.append(skin.vert((px, py, relief.ground_at(px, py) + z)))
        rows.append((Vector((c * cos(turn) + s * sin(turn), -c * sin(turn) + s * cos(turn), 0)), row))
    tones = [nature.rgb(c) for c in ('#e2f2f9', '#cfe8f3', '#b9dcec', '#9acce3')]
    for i in range(count):
        (oa, a), (ob, b) = rows[i], rows[(i + 1) % count]
        for n in range(3):
            out = oa + ob + Vector((0, 0, (3.0, 1.2, 1.6)[n]))
            for ring in (((a[n], b[n], b[n + 1]), (a[n], b[n + 1], a[n + 1])) if (i + n) % 2 else ((a[n], b[n], a[n + 1]), (b[n], b[n + 1], a[n + 1]))):
                skin.tri(*ring, (dice.choice(tones),) * 3, out)
        skin.mark(a[1], b[1])


def snowfield(skin):
    """The snow beyond the picture of the ground, as far as one sees: rings that grow wider. For the pictures it is part of the ground."""
    dice, up = random.Random(3), Vector((0, 0, 1))
    rings = [EDGE - 0.4, 72, 78, 85, 93, 102, 112, 124, 138, 154, 172, 194, 220, 250, 290, 340, 420, 560]
    around = 60
    rows = []
    for n, far in enumerate(rings):
        row = []
        for i in range(around):
            x, y = layout.polar(360 * (i + 0.5 * (n % 2)) / around, far * (dice.uniform(0.985, 1.015) if n else 1.0))
            row.append(skin.vert((x, y, relief.ground_at(x, y) - (0.03 if n == 0 else 0.0) - (far - 200) * 0.02 * (far > 200))))
        rows.append(row)
    pale, blue = nature.rgb('#cbe7f3'), nature.rgb('#8cc1dd')
    for n, (one, two) in enumerate(zip(rows, rows[1:])):
        for i in range(around):
            j = (i + 1) % around
            for ring in (((one[i], one[j], two[i]), (one[j], two[j], two[i])) if n % 2 == 0 else ((one[i], one[j], two[j]), (one[i], two[j], two[i]))):
                x, y, _ = np.mean([skin.verts[k] for k in ring], axis=0)
                t = 0.62 + 1.5 * float(relief.noise(np.float32(x), np.float32(y * 1.8), 34, 9)) + dice.uniform(-0.10, 0.10)
                t = 0.50 if n < 2 else min(1.0, max(0.0, round(t * 3) / 3))                      # in broad patches, as a brush leaves them
                skin.tri(*ring, (blue * (1 - t) + pale * t,) * 3, up)
