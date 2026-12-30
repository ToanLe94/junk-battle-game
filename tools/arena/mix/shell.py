"""The rock itself for the game: the ground, the banks of the lava and the cliffs around the edge, the lava with its falls, and what
drifts in space around it. The pictures have the same ground, and the rest with a hundred times as many faces (cliffs.py, adrift.py).

Everything meets in the corners of layout.LINES. Where the ground bends between two of them there are more (`refined`), so that no
gap opens between the ground and the wall below it.
"""

import random
from math import cos, hypot, pi, radians, sin

import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

import cliffs
import layout
import nature
import paint
import relief

LEVEL = layout.LEVEL
CLOSE = 0.022                   # the faces of the ground stay this close to the ground of the rules, in metres


# --- the ground ---

def refined(corners, closed=False, close=0.012):
    """These corners, and more between them where the ground is not straight."""
    def between(a, b, depth=0):
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        z = [relief.ground_at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (0, 0.25, 0.5, 0.75, 1)]
        if depth > 5 or max(abs(z[i] - (z[0] + (z[4] - z[0]) * i / 4)) for i in (1, 2, 3)) < close:
            return []
        return [*between(a, m, depth + 1), m, *between(m, b, depth + 1)]

    made = []
    for a, b in zip(corners, corners[1:] + corners[:1] if closed else corners[1:]):
        made += [a, *between(a, b)]
    return made if closed else [*made, corners[-1]]


def slope(x, y, h=0.02):
    """Which way the ground looks."""
    gx, gy = (relief.height(x + h, y) - relief.height(x - h, y)) / (2 * h), (relief.height(x, y + h) - relief.height(x, y - h)) / (2 * h)
    long = np.sqrt(gx * gx + gy * gy + 1)
    return np.stack([-gx / long, -gy / long, 1 / long], -1)


def ground():
    """The corners of its triangles, three rows each, with the way the ground looks there. It starts with wide triangles, and gets a
    corner more wherever one is off, until none is."""
    edge = refined(layout.LAND, closed=True)
    x, y = (v.ravel() for v in np.meshgrid(np.arange(-76, 80, 5.5), np.arange(-70, 80, 5.5)))
    x = x + np.repeat(np.arange(len(np.arange(-70, 80, 5.5))) % 2, len(np.arange(-76, 80, 5.5))) * 2.75
    keep = relief.within(x, y, [layout.LAND]) > 1.8
    inner = [np.stack([x[keep], y[keep]], 1)]
    for _ in range(14):
        points = np.concatenate([np.array(edge), *inner])
        verts, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in points], [], [list(range(len(edge)))], 1, 1e-5, False)
        at = np.array([tuple(v) for v in verts])
        corners = np.array([f[:] for f in faces])
        a, b, c = (at[corners[:, k]] for k in range(3))
        turned = (b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0] < 0
        corners[turned] = corners[turned][:, ::-1]
        za, zb, zc = (relief.height(p[:, 0], p[:, 1]) for p in (a, b, c))
        worst, where = np.zeros(len(a)), np.zeros((len(a), 2))
        n = 6
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, v = i / n, j / n
                p = a * (1 - u - v) + b * u + c * v
                off = np.abs(relief.height(p[:, 0], p[:, 1]) - (za * (1 - u - v) + zb * u + zc * v))
                better = off > worst
                worst, where = np.where(better, off, worst), np.where(better[:, None], p, where)
        bad = where[worst > CLOSE]
        if not len(bad):
            break
        # Not two at once in the same place, and none on the edge: that is close enough already.
        order, taken = np.argsort(-worst[worst > CLOSE]), []
        far = relief.within(bad[:, 0], bad[:, 1], [layout.LAND])
        for i in order:
            if far[i] > 0.05 and all(hypot(bad[i][0] - q[0], bad[i][1] - q[1]) > 0.35 for q in taken[-400:]):
                taken.append(bad[i])
        if not taken:
            break
        inner.append(np.array(taken))
    flat = at[corners.ravel()]
    print(f'[arena] ground: {len(corners):,} triangles, off by at most {worst.max() * 100:.1f} cm')
    return np.column_stack([flat, relief.height(flat[:, 0], flat[:, 1])]), slope(flat[:, 0], flat[:, 1])


# --- walls ---

def luck(dice, much):
    return 1 + dice.uniform(-much, much)


def heat_at(z):
    """How much the lava heats a wall above it."""
    return max(0.0, min(1.0, (LEVEL + 1.40 - z) / 1.55)) ** 1.2


def banks(skin):
    """The walls down to the lava: a lip that catches the light, and two rows of planes. The pen leaves the lip alone: its line would
    lie in the ground, and come out here and there."""
    dice = random.Random(31)
    up = Vector((0, 0, 1))
    ways = {}
    for _, line, side in cliffs.shores():
        ends = cliffs.outward(line, side)
        for i in (0, -1):
            ways.setdefault(line[i], []).append(ends[i])
    meeting = {end: sum(found, Vector()).normalized() for end, found in ways.items() if len(found) > 1}
    for name, line, side in cliffs.shores():
        corners = refined(line)
        outs = cliffs.outward(corners, side)
        for i, end in ((0, line[0]), (-1, line[-1])):                           # where two lines meet they look the same way out
            outs[i] = meeting.get(end, outs[i])
        rows = []
        for (x, y), out in zip(corners, outs):
            top = relief.ground_at(x, y)
            tall = max(0.12, top - LEVEL)
            soft = min(1.0, tall / 1.2)                                         # on a beach there is hardly a wall
            place = lambda o, z: skin.vert((x + out.x * o, y + out.y * o, z), heat_at(z))
            rows.append((top, [skin.vert((x, y, top - 0.01)), place(0.11 * soft, top - 0.17 * soft), place((0.10 + dice.uniform(0.0, 0.26)) * soft, top - tall * dice.uniform(0.42, 0.62)),
                               place((0.24 + dice.uniform(0.0, 0.30)) * soft + 0.05, LEVEL - 0.35)]))
        for i in range(len(corners) - 1):
            (za, a), (zb, b) = rows[i], rows[i + 1]
            mx, my = layout.middle(corners[i], corners[i + 1])
            kind = cliffs.bank_of(name, mx - outs[i].x * 0.9, my - outs[i].y * 0.9)
            icy, out = kind == 'ice', outs[i] + outs[i + 1]
            shade = lambda t, k=1.0: cliffs.tone(f'bank {kind}', t) * k
            edge = (0.0,) * 3 if icy else (9.0,) * 3
            white = shade(0.0, luck(dice, 0.05))
            skin.tri(a[0], b[0], b[1], (white,) * 3, out + up, edge, quiet=True)
            skin.tri(a[0], b[1], a[1], (white,) * 3, out + up, edge, quiet=True)
            for n, (high, low) in enumerate(((0.12, 0.55), (0.55, 1.0))):
                for ring, t in (((a[n + 1], b[n + 1], b[n + 2]), (high, high, low)), ((a[n + 1], b[n + 2], a[n + 2]), (high, low, low))) if dice.random() < 0.5 else \
                        (((a[n + 1], b[n + 1], a[n + 2]), (high, high, low)), ((b[n + 1], b[n + 2], a[n + 2]), (high, low, low))):
                    k = luck(dice, 0.17)
                    skin.tri(*ring, tuple(shade(v, k) for v in t), out)


def columns(skin):
    """The cliffs around the edge: columns side by side that grow thinner downwards and end in a point, and something dark between them."""
    dice = random.Random(12)
    up = Vector((0, 0, 1))
    for name in layout.RIMS:
        line = layout.LINES[name]
        corners = refined(line)
        outs = cliffs.outward(corners, paint.GROUND[name])
        ends = {line[i] for pair in cliffs.groups(line, name) for i in pair}
        cuts = [i for i, p in enumerate(corners) if p in ends]
        for a, b in zip(cuts, cuts[1:]):
            part, ways = corners[a:b + 1], outs[a:b + 1]
            tops = [Vector((x, y, relief.ground_at(x, y))) for x, y in part]
            out = sum(ways, Vector()).normalized()
            mx, my = part[len(part) // 2]
            kind = relief.made_of(mx - out.x * 1.2, my - out.y * 1.2)
            wide, icy = layout.reach(part[0], part[-1]), kind == 'ice'
            depth = dice.uniform(13, 24) * min(1.0, 0.5 + wide / 9)
            shade = lambda t, k=1.0: cliffs.tone(kind, t) * k * (0.92 if icy else 0.86)
            glow = lambda p: min(1.0, cliffs.near_falls(p) * 1.1)
            put = lambda p: skin.vert(p, glow(p))
            rim, lip = [put(p) for p in tops], [put(p + o * 0.09 - up * 0.20) for p, o in zip(tops, ways)]
            white = shade(0.0)
            for i in range(len(part) - 1):
                edge = (0.0,) * 3 if icy else (9.0,) * 3
                skin.tri(rim[i], rim[i + 1], lip[i + 1], (white,) * 3, ways[i] + up, edge, quiet=True)
                skin.tri(rim[i], lip[i + 1], lip[i], (white,) * 3, ways[i] + up, edge, quiet=True)
            left, right = tops[0], tops[-1]
            middle = (left + right) / 2
            belly = max((p - middle).dot(out) for p in tops)
            rows = []
            for t in (0.34, 1.0):
                row = []
                for s in (-1, 0, 1):
                    p = middle.lerp(right if s > 0 else left, abs(s) * (1 - 0.30 * t) * luck(dice, 0.07)) + out * ((belly + 0.10 * wide) * (s == 0) - depth * (0.03 * t + 0.17 * t * t) + dice.uniform(-0.4, 0.4))
                    p.z = middle.z - depth * t * luck(dice, 0.10)
                    row.append(put(p))
                rows.append(row)
            half = len(part) // 2
            row = rows[0]
            for s, begin, end in ((0, 0, half), (1, half, len(part) - 1)):             # from the lip down to three corners
                k = luck(dice, 0.15)
                for i in range(begin, end):
                    skin.tri(lip[i], lip[i + 1], row[1], (shade(0.05, k), shade(0.05, k), shade(0.34, k)), out)
                k *= luck(dice, 0.10)
                skin.tri(lip[end if s else 0], row[s], row[s + 1], (shade(0.05, k), shade(0.34, k), shade(0.34, k)), out)
            for s in (0, 1):
                k = luck(dice, 0.17)
                (a1, b1), (a2, b2) = rows[0][s:s + 2], rows[1][s:s + 2]
                skin.facet([a1, b1, b2, a2], [shade(0.34, k), shade(0.34, k), shade(1.0, k), shade(1.0, k)], out, lit=[False, dice.random() < 0.5, False, dice.random() < 0.5] if icy else None)
            foot = sum((Vector(skin.verts[i]) for i in rows[1]), Vector()) / 3 - out * 1.2
            tip = put((foot.x, foot.y, min(skin.verts[i][2] for i in rows[1]) - depth * 0.14))
            for s in (0, 1):
                skin.tri(rows[1][s], rows[1][s + 1], tip, (shade(1.0, 0.8),) * 3, out - up)
    body(skin, dice)


def body(skin, dice):
    """What one sees between the columns and below them: one dark lump."""
    ring = [p for i, p in enumerate(layout.ROCK) if i % 5 == 0]
    rows = []
    for inset, z in ((2.2, -1.6), (4.5, -13.0), (16.0, -27.0), (40.0, -42.0)):
        row = []
        for x, y in ring:
            k = max(0.04, 1 - (inset + dice.uniform(-0.6, 0.6)) / hypot(x - 2, y - 4))
            row.append(skin.vert((2 + (x - 2) * k, 4 + (y - 4) * k, z + dice.uniform(-1.0, 1.0) * (z < -5))))
        rows.append(row)
    dark = {'ice': cliffs.tone('ice', 0.9) * 0.55, 'mars': cliffs.tone('under mars', 0.7) * 0.8, 'moon': cliffs.tone('under moon', 0.7) * 0.8}
    colors = [dark[relief.made_of(x, y)] for x, y in ring]
    tip = skin.vert((2, 4, -50))
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        out = Vector((ring[i][0] - 2, ring[i][1] - 4, 0)).normalized()
        for n, (upper, lower) in enumerate(zip(rows, rows[1:])):
            color = (colors[i] * (1 - n / 3) + dark['moon'] * (n / 3)) * luck(dice, 0.15)
            skin.tri(upper[i], upper[j], lower[j], (color,) * 3, out)
            skin.tri(upper[i], lower[j], lower[i], (color * luck(dice, 0.08),) * 3, out)
        skin.tri(rows[-1][i], rows[-1][j], tip, (dark['moon'],) * 3, out - Vector((0, 0, 1)))


def mouths(skin):
    """The hot walls behind the falls."""
    dice = random.Random(17)
    for a, b in cliffs.MOUTHS:
        out = Vector((-(b[1] - a[1]), b[0] - a[0], 0)).normalized()
        rows = []
        for z, back in ((LEVEL - 0.9, 0.25), (-7.0, 0.8), (-16.0, 3.0)):
            rows.append([skin.vert(Vector((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z)) - out * (back + dice.uniform(0, 0.6)), 0.85 if z > -10 else 0.35) for t in (0, 0.33, 0.67, 1)])
        for n, (upper, lower) in enumerate(zip(rows, rows[1:])):
            for i in range(3):
                color = cliffs.tone('under mars', 0.3 * n) * luck(dice, 0.15)
                skin.quad([upper[i], upper[i + 1], lower[i + 1], lower[i]], [color] * 4, out, dice, quiet=n == 0)


# --- the lava ---

def rivers():
    """The outlines of the three pieces of lava."""
    line = layout.LINES
    return [line['CANYON_WEST'] + line['BRANCH_SOUTH'] + line['BRANCH_NORTH'] + line['RIVER_WEST'] + [line['RIM_NW'][-1], line['RIM_NE'][0]] + line['CANYON_EAST'][:-1],
            [line['RIM_NW'][0], *line['WEST_NORTH'], *line['WEST_SOUTH'], line['RIM_SW'][-1]], [line['RIM_NE'][-1], *line['EAST_NORTH'], *line['EAST_SOUTH'], line['RIM_SE'][0]]]


# Down the middle of every river, the way it flows: to the edge of the rock.
STREAMS = [[(-5, -58), (-5, -45), (-2, -25), (-1, -5), (0, 4), (1, 14), (1.5, 30), (1.5, 41), (0, 48), (-1.5, 60), (-0.8, 80)], [(-31, 8), (-24, 5.4), (-16, 4.6), (-8, 4.8), (0, 4)],
           [(-32, -9), (-40, -10.2), (-45, -17), (-52, -19.8), (-60, -19.5), (-70, -21)], [(35, -18.5), (44, -17.2), (49.5, -12), (54, -6), (62, -6.5), (80, -6)]]
SHORE = 2.5                     # so far from the bank the last byte still counts


def flow(x, y):
    """Which way the lava runs at these places."""
    way = np.zeros((len(x), 2))
    for stream in STREAMS:
        far, at = relief.along(x, y, stream)
        p = np.array(stream, float)
        n = np.clip(at.astype(int), 0, len(p) - 2)
        d = p[n + 1] - p[n]
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        w = 1 / np.maximum(far, 0.2) ** 4                                       # where two streams meet they mix
        way += d * w[:, None]
    return way / np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)


def lava():
    """Its corners, three rows a triangle: places, the way it flows, and four numbers for the shader: how far the bank is (in SHORE),
    whether it falls, how far from the sides of a fall, and how far it has fallen (in 64 metres). A fall has metres across and down
    in its texture."""
    spots, ways, marks, uvs = [], [], [], []

    def take(corners, at, way, mark, uv):
        spots.append(at[corners])
        ways.append(way[corners])
        marks.append(mark[corners])
        uvs.append(uv[corners])

    for outline in rivers():
        x, y = (v.ravel() for v in np.meshgrid(np.arange(-72, 78, 2.4), np.arange(-66, 78, 2.4)))
        keep = relief.within(x, y, [outline]) > 0.9
        points = [Vector(p) for p in outline] + [Vector(p) for p in zip(x[keep], y[keep])]
        verts, _, faces, *_ = delaunay_2d_cdt(points, [], [list(range(len(outline)))], 1, 1e-4, False)
        at = np.array([tuple(v) for v in verts])
        corners = np.array([f[:] for f in faces])
        a, b, c = (at[corners[:, k]] for k in range(3))
        turned = (b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0] < 0
        corners[turned] = corners[turned][:, ::-1]
        way = flow(at[:, 0], at[:, 1])
        shore = np.clip(relief.to_banks(at[:, 0], at[:, 1]) / SHORE, 0, 1)
        take(corners.ravel(), np.column_stack([at, np.full(len(at), LEVEL)]), np.column_stack([way, np.zeros(len(at))]), np.column_stack([shore, np.zeros((len(at), 3))]), at)
    for n, ((a, b), long, narrow, back) in enumerate(zip(cliffs.MOUTHS, (60, 58, 26), (0.40, 0.45, 0.6), (4.0, 3.5, 2.0))):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        across = b - a
        wide = across.length * 0.97
        across.normalize()
        out, middle, dice = Vector((-across.y, across.x, 0)), (a + b) / 2, random.Random(40 + n)
        down = [(-2.6, 0.0), (-1.0, 0.03), (-0.1, 0.16), (0.60, 0.60), (1.15, 1.5), (1.60, 3.6)]                # out over the lip, and down
        z = 3.6
        while z < long:
            z += 5.6
            down.append((1.60 - back * (z / long) ** 1.3, z))
        at, uv, mark, gone, before, count = [], [], [], 0.0, None, 6
        early = [dice.uniform(-1.0, 0.8) for _ in range(count + 1)]                                           # on the lava it begins in tongues
        for k, (o, d) in enumerate(down):
            t = d / long
            gone += hypot(o - before[0], d - before[1]) if before else 0
            before = (o, d)
            w = wide * (1 - (1 - narrow) * min(1, t * 2.2) ** 0.7) * (1 - 0.35 * t) * (1 + 0.05 * sin(k * 1.7 + n))
            shift = 0.5 * sin(t * 5 + n) + 1.4 * t
            for i in range(count + 1):
                u = i / count - 0.5
                p = middle + across * (u * w + shift) + out * (o + 0.5 * cos(pi * u) * min(1, d / 3) + 0.10 * sin(i * 2.1 + d * 0.3))
                at.append((p.x, p.y, LEVEL + 0.05 - d))
                uv.append((u * w + shift * 0.5 + n * 20, gone))
                side = min(1.0, (0.5 - abs(u)) * 3.0) if d > 0.3 else 1.0
                mark.append((0, 1, side * min(1.0, max(0.0, (o + 2.4 + early[i]) / 2.0)) * (k > 0), min(1.0, gone / 64)))
        faces = [q for k in range(len(down) - 1) for i in range(count) for c in [k * (count + 1) + i] for q in (c, c + 1, c + count + 2, c, c + count + 2, c + count + 1)]
        at = np.array(at)
        first = np.cross(at[faces[1]] - at[faces[0]], at[faces[2]] - at[faces[0]])
        if first[2] < 0:                                                       # it looks up where it begins
            faces = [faces[i + j] for i in range(0, len(faces), 3) for j in (0, 2, 1)]
        take(np.array(faces), at, np.tile((out.x, out.y, 0.0), (len(at), 1)), np.array(mark), np.array(uv))
    return tuple(np.concatenate(v) for v in (spots, ways, marks, uvs))


# --- rocks adrift ---

def drifting():
    """Where rocks hang in space: (place, size). None of them throws a shadow on the arena."""
    dice, found = random.Random(77), []
    sun = Vector((0.55, -0.45, 1.0)).normalized()                             # as in pack.py
    while len(found) < 15:
        bearing, far = radians(len(found) * 24 + dice.uniform(-9, 9)), dice.uniform(104, 165)
        at = Vector((2 + far * sin(bearing), 4 + far * cos(bearing), dice.uniform(-30, 26)))
        shadow = at - sun * (at.z / sun.z)
        if hypot(shadow.x - 2, shadow.y - 4) > 96:
            found.append((at, dice.choice((1.4, 2.2, 3.0, 4.4, 6.0)) * dice.uniform(0.85, 1.2)))
    return found


def adrift(skin):
    dice = random.Random(5)
    for at, size in drifting():
        points = []
        count = 16 if size > 2.5 else 10
        turn = dice.uniform(0, 6)
        for i in range(count):
            z = 1 - 2 * (i + 0.5) / count
            a, r = i * 2.39996 + turn, (1 - z * z) ** 0.5
            points.append(at + Vector((r * cos(a), r * sin(a) * 0.86, z * 0.80)) * size * dice.uniform(0.80, 1.12))
        nature.hull(skin, points, '#8d8b88', dice, foot=0.80, wild=0.16, flat=6)
