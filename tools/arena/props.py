"""Things that stand in an arena: the fence, ramps and bridges, pipes, rocks and lights. (relics.py has the giant household
things.)

Every builder adds its shapes to a Part, around the origin: x to the right, y to the back, z up, the ground at z = 0.
Where the thing stands and how it is turned is decided by whoever calls.
"""

import random
from math import atan2, cos, hypot, pi, radians, sin

import bmesh

from kit import GLOW, PAINT, SHEER, lin, mix, place

STEEL = '#464b58'
STEEL_DARK = '#2e323c'
CONCRETE = '#a7abb1'
CONCRETE_DARK = '#858a92'
WOOD = '#a8754a'
WOOD_DARK = '#7a5333'
RUBBER = '#2b2d35'
INK = '#1c1e27'
PIPE = '#8f949c'
FLANGE = '#747982'
RUST = '#8a5136'


# --- old age ---

def board(dice):
    """The colour of one board among others: bleached, dark or new."""
    return mix(WOOD, *dice.choice((('#ffffff', 0.12), ('#ffffff', 0.0), ('#4d3a2b', 0.28), ('#4d3a2b', 0.5), ('#8d8a86', 0.45))))


def stain(p, dice, x, y, z, rx, ry, color, points=13):
    """A ragged patch on something level at height `z`, with a darker one inside."""
    for size, shade, lift in ((1.0, color, 0.008), (0.55, mix(color, '#32201a', 0.4), 0.016)):
        edge = [size * dice.uniform(0.6, 1.15) for _ in range(points)]
        p.plate([(x + rx * k * cos(2 * pi * i / points), y + ry * k * sin(2 * pi * i / points), z + lift) for i, k in enumerate(edge)], color=shade, quiet=True)


def creep(p, dice, r, reach, at, rot=(0, 0, 0)):
    """Rust that creeps out of a joint and along a pipe of twelve sides toward +z: a narrow band, and a few long runs."""
    count = 48
    tips = [reach * dice.uniform(0.1, 0.16) for _ in range(count)]
    for _ in range(6):
        middle, wide, long, blunt = dice.uniform(0, count), dice.uniform(1.5, 5.5), reach * dice.uniform(0.3, 1.0), dice.uniform(0.5, 1.6)
        for i in range(count):
            off = abs((i - middle + count / 2) % count - count / 2) / wide
            if off < 1:
                tips[i] = max(tips[i], long * (1 - off ** blunt))
    corners = [(cos(2 * pi * k / 12), sin(2 * pi * k / 12)) for k in range(13)]
    for color, part, lift in (('#a8714b', 1.0, 0.015), (RUST, 0.62, 0.03)):
        tmp = p._fresh()
        low, high = [], []
        for i, tip in enumerate(tips):
            k, t = divmod(i, 4)                         # which side of the pipe, and how far along it
            x, y = ((r + lift) * (corners[k][axis] * (1 - t / 4) + corners[k + 1][axis] * t / 4) for axis in (0, 1))
            low.append(tmp.verts.new((x, y, 0)))
            high.append(tmp.verts.new((x, y, tip * part)))
        for i in range(count):
            j = (i + 1) % count
            tmp.faces.new((low[i], low[j], high[j], high[i]))
        p._take(tmp, color, PAINT, True, place(at, rot), quiet=True)


# --- concrete and the fence ---

def crack(p, dice, x, k, side):
    """A crack down one flank of a barrier, from its top edge: a dark zigzag that gets thinner."""
    def flank(z):
        out = 0.48 + (1.9 - z) / 0.95 * 0.12 if z >= 0.95 else 0.6 + (0.95 - z) / 0.65 * 0.6
        return side * (out + 0.015) * k

    z, deep = 1.9, dice.uniform(0.35, 1.45)
    points = [(x, z)]
    while z > 1.9 - deep:
        low = z - dice.uniform(0.2, 0.42)
        z = 0.95 if low < 0.95 < z else low              # it bends where the flank does
        x += dice.uniform(-0.3, 0.3)
        points.append((x, max(z, 0.32)))
    wide = dice.uniform(0.05, 0.1)
    for i, ((x1, z1), (x2, z2)) in enumerate(zip(points, points[1:])):
        a, b = wide * (1 - i / len(points)), wide * (1 - (i + 1) / len(points))
        corners = [(x2 - b, flank(z2), z2 * k), (x2 + b, flank(z2), z2 * k), (x1 + a, flank(z1), z1 * k), (x1 - a, flank(z1), z1 * k)]
        p.plate(corners if side < 0 else corners[::-1], color='#4a4e57')


def jersey(p, length, at=(0, 0, 0), yaw=0.0, tall=1.9, color=CONCRETE, dice=None):
    """A concrete road barrier along x: wide at the foot, narrow on top. With `dice` it has seen better days: a dirty
    foot and a crack or two."""
    k = tall / 1.9
    if dice:
        p.push(at=at, rot=(0, 0, yaw))
        for side in (-1, 1):
            p.plate([(x * length / 2, side * 1.212 * k, z * k) for x, z in ((-1, 0), (1, 0), (1, 0.3), (-1, 0.3))][::-side], color=mix(color, '#5f5a55', 0.42))
            for _ in range(dice.choice((0, 1, 1, 2))):
                crack(p, dice, dice.uniform(-0.42, 0.42) * length, k, side)
        p.pop()
    outline = [(-1.2 * k, 0), (1.2 * k, 0), (1.2 * k, 0.3 * k), (0.6 * k, 0.95 * k), (0.48 * k, tall), (-0.48 * k, tall), (-0.6 * k, 0.95 * k), (-1.2 * k, 0.3 * k)]
    p.prism(outline, length, at=at, rot=(0, 0, yaw + pi / 2), color=color)


PANEL = 18.4        # how long one stretch of fence is


def post(p, x, lit):
    """What stands at either end of a stretch of fence, with a strip of light in it."""
    jersey(p, 1.5, at=(x, 0, 0), tall=2.3, color=CONCRETE_DARK)
    p.box((0.95, 1.0, 3.3), at=(x, 0, 3.95), color=STEEL)
    p.box((1.15, 1.2, 0.28), at=(x, 0, 5.74), color=STEEL_DARK)
    p.box((0.5, 1.06, 2.5), at=(x, 0, 3.9), color=lit, mat=GLOW)


def fence_panel(p, color, dice, length=PANEL):
    """One stretch of neon fence along x: concrete below, a post at each end, four tubes of light between them."""
    half = length / 2
    inner = half - 1.5
    pieces, gap = 4, 0.16
    piece = (2 * inner - gap * (pieces - 1)) / pieces
    jersey(p, 2 * inner - 0.1, tall=1.78, color=INK)  # shows in the joints between the pieces
    for i in range(pieces):
        shade = mix(mix(CONCRETE, '#ffffff', 0.12 if i % 2 else 0.0), '#8c8a86', dice.uniform(0, 0.4))
        jersey(p, piece, at=(-inner + piece / 2 + i * (piece + gap), 0, 0), color=shade, dice=dice)
    for side in (-1, 1):
        post(p, side * (half - 0.75), mix(color, '#ffffff', 0.25))
    reach = half - 1.2
    bright = mix(color, '#ffffff', 0.45)
    for z in (2.6, 3.35, 4.1, 4.85):
        p.cyl(0.13, 2 * reach, at=(0, 0, z), rot=(0, pi / 2, 0), color=bright, seg=6, mat=GLOW, caps=False)
    p.plate([(-reach, 0, 2.35), (reach, 0, 2.35), (reach, 0, 5.1), (-reach, 0, 5.1)], color=color, mat=SHEER, both=True)


def laser_gate(p, color, length=PANEL):
    """A way out of the arena, shut: beams from post to post, from the ground up."""
    half = length / 2
    for side in (-1, 1):
        post(p, side * (half - 0.75), mix(color, '#ffffff', 0.25))
    reach = half - 1.2
    for i in range(6):
        p.cyl(0.09, 2 * reach, at=(0, 0, 0.75 + i * 0.86), rot=(0, pi / 2, 0), color=mix(color, '#ffffff', 0.4), seg=6, mat=GLOW, caps=False)
    p.plate([(-reach, 0, 0.3), (reach, 0, 0.3), (reach, 0, 5.4), (-reach, 0, 5.4)], color=color, mat=SHEER, both=True)


# --- ramps and bridges ---

def planking(p, dice, corners, count):
    """Upright boards that close a side. `corners` are its four corners, anticlockwise from the outside, foot first."""
    a, b, c, d = corners
    along = lambda u, v, t: tuple(m + (n - m) * t for m, n in zip(u, v))
    for i in range(count):
        left, right = (i + 0.02) / count, (i + 0.98) / count
        p.plate([along(a, b, left), along(a, b, right), along(d, c, right), along(d, c, left)], color=mix(board(dice), '#3a2c22', 0.25))


def truss(p, length, width, top, run, deck='grate', rails=0.0, legs=0):
    """A way up and over, along x: a slope of `run` metres at each end and a level stretch `top` metres up between
    them. 'grate' decks are steel with crossed bars, 'wood' ones are planks. `rails` is how high its rails are. With
    `legs`, that many pairs, there is room to drive below; without, it is closed."""
    half, side = length / 2, width / 2
    edge = side - 0.18                                   # the outermost beams end where the rules end the bridge
    line = [(-half, 0.0), (-half + run, top), (half - run, top), (half, 0.0)]
    dice = random.Random(int(length * 7))
    steel = lambda: mix(STEEL, RUST, dice.choice((0, 0, 0, 0.18, 0.35, 0.6)))        # some beams rust more than others
    old = random.Random(int(length * 11))
    flat = half - run

    def high(x):
        return top * min(1.0, (half - abs(x)) / run)

    p.push(at=(0, 0, -0.13))                             # wheels roll on the top of the planks, not through their middle
    for (x1, z1), (x2, z2) in zip(line, line[1:]):
        span, slope = hypot(x2 - x1, z2 - z1), atan2(z2 - z1, x2 - x1)
        p.push(at=((x1 + x2) / 2, 0, (z1 + z2) / 2), rot=(0, -slope, 0))
        if deck == 'wood':
            count = max(1, round(span / 0.95))
            for i in range(count):
                x = -span / 2 + (i + 0.5) * span / count
                p.box((span / count - 0.1, width - 0.3 - dice.choice((0, 0, 0.25, 0.5)), 0.24), at=(x, 0, 0), color=board(dice))
            p.box((span, width - 1.6, 0.2), at=(0, 0, -0.2), color=STEEL_DARK)
        else:
            count = max(1, round(span / (width * 0.6)))
            y = side - 0.4
            for i in range(count):
                a, b = -span / 2 + i * span / count, -span / 2 + (i + 1) * span / count
                p.box((span / count, width - 0.3, 0.2), at=((a + b) / 2, 0, 0), color=mix('#626774', RUST, dice.choice((0, 0.12, 0.3))))
                for _ in range(3):
                    stain(p, old, old.uniform(a + 0.9, b - 0.9), old.uniform(1 - y, y - 1), 0.1, old.uniform(0.5, 1.4), old.uniform(0.35, 0.85), mix(RUST, '#c4753f', old.uniform(0, 0.6)))
                for _ in range(9):                      # where wheels went over it the steel is bare
                    u, v, long, bend = old.uniform(a + 0.2, b - 1.8), old.choice((-1, 1)) * old.uniform(0.9, 2.3), old.uniform(0.6, 1.6), old.uniform(-0.12, 0.12)
                    p.plate([(u, v, 0.125), (u + long / 2, v + bend / 2 - 0.035, 0.125), (u + long, v + bend, 0.125), (u + long / 2, v + bend / 2 + 0.035, 0.125)], color='#a3a8b2', quiet=True)
                for start, end in (((a, -y), (b, y)), ((a, y), (b, -y)), ((a + 0.07, -y), (a + 0.07, y)), ((b - 0.07, -y), (b - 0.07, y))):
                    p.bar((start[0], start[1], 0.1), (end[0], end[1], 0.1), 0.14, STEEL_DARK)
        p.pop()

    count = max(4, round(length / 3.0))
    stations = [-half + i * length / count for i in range(count + 1)]
    for y in (-edge, edge):
        for (x1, z1), (x2, z2) in zip(line, line[1:]):
            p.bar((x1, y, z1), (x2, y, z2), 0.36, steel())
        if legs:
            for x in [flat * (2 * i / (legs - 1) - 1) for i in range(legs)]:
                foot = y * (side - 0.3) / edge
                p.bar((x, foot, 0), (x, foot, top), 0.5, steel())
                for way in (-1, 1):
                    if abs(x + way * 1.5) <= flat + 0.01:
                        p.bar((x, foot, top - 1.5), (x + way * 1.5, foot, top), 0.22, steel())
        else:
            p.bar((-half, y, 0.18), (half, y, 0.18), 0.3, steel())
            for i, x in enumerate(stations):
                if high(x) > 0.6:
                    p.bar((x, y, 0.18), (x, y, high(x)), 0.26, steel())
                if i < count:
                    after = stations[i + 1]
                    a, b = ((x, 0.18), (after, high(after))) if i % 2 == 0 else ((x, high(x)), (after, 0.18))
                    if hypot(b[0] - a[0], b[1] - a[1]) > 1.2:
                        p.bar((a[0], y, a[1]), (b[0], y, b[1]), 0.2, steel())
        if rails:
            for (x1, z1), (x2, z2) in zip(line, line[1:]):
                p.bar((x1, y, z1 + rails), (x2, y, z2 + rails), 0.26, steel())
            for i, x in enumerate(stations):
                p.bar((x, y, high(x)), (x, y, high(x) + rails), 0.22, steel())
                if i < count:
                    after = stations[i + 1]
                    a, b = ((x, high(x)), (after, high(after) + rails)) if i % 2 == 0 else ((x, high(x) + rails), (after, high(after)))
                    p.bar((a[0], y, a[1]), (b[0], y, b[1]), 0.15, steel())
    if legs:
        for x in [flat * (2 * i / (legs - 1) - 1) for i in range(legs)]:
            p.bar((x, -side, top - 0.32), (x, side, top - 0.32), 0.3, steel())
        # Nobody drives through the slopes: boards close their sides and their inner ends.
        wall = side - 0.4
        for way in (-1, 1):
            foot, head = way * (half - 0.4), way * flat
            for y in (-wall, wall):
                corners = [(foot, y, 0), (head, y, 0), (head, y, top - 0.2), (foot, y, high(foot) - 0.1)]
                planking(p, old, corners if way * y > 0 else [corners[1], corners[0], corners[3], corners[2]], 9)
            corners = [(head, -wall, 0), (head, wall, 0), (head, wall, top - 0.2), (head, -wall, top - 0.2)]
            planking(p, old, corners if way < 0 else [corners[1], corners[0], corners[3], corners[2]], 6)
    else:
        inner = half - 0.9                               # and dark metal fills this one behind its beams
        p.prism([(-inner, 0), (inner, 0), (flat - 0.1, high(flat) - 0.35), (0.1 - flat, high(flat) - 0.35)], width - 1.2, color='#262a34')
    p.pop()


# --- pipes ---

def pipe_arch(p, reach=2.3, tall=2.8, r=1.15):
    """A pipe that comes out of the ground, bends over and goes back in. Along x."""
    path = [(-reach, 0, -0.4), (-reach, 0, tall)]
    path += [(reach * cos(pi - pi * i / 8), 0, tall + reach * sin(pi * i / 8)) for i in range(1, 8)]
    path += [(reach, 0, tall), (reach, 0, -0.4)]
    p.tube(path, r, color=PIPE, seg=12)
    dice = random.Random(3)
    for x in (-reach, reach):
        for z in (0.35, tall - 0.15):
            p.cyl(r + 0.28, 0.5, at=(x, 0, z), color=FLANGE, seg=12)
        creep(p, dice, r, 0.8, at=(x, 0, 0.55))
        creep(p, dice, r, 1.3, at=(x, 0, tall - 0.35), rot=(pi, 0, 0))


def pipe_elbow(p, tall=2.4, reach=2.2, out=2.8, r=1.15):
    """A pipe that comes out of the ground and bends to lie level, its mouth open toward +x."""
    path = [(0, 0, -0.4), (0, 0, tall)]
    path += [(reach - reach * cos(pi / 2 * i / 6), 0, tall + reach * sin(pi / 2 * i / 6)) for i in range(1, 7)]
    end = (reach + out, 0, tall + reach)
    path.append(end)
    p.tube(path, r, color=PIPE, seg=12)
    p.cyl(r * 0.86, 0.1, at=(end[0], 0, end[2]), rot=(0, pi / 2, 0), color=INK, seg=12)
    p.cyl(r + 0.28, 0.5, at=(end[0] - 0.7, 0, end[2]), rot=(0, pi / 2, 0), color=FLANGE, seg=12)
    p.cyl(r + 0.28, 0.5, at=(0, 0, 0.35), color=FLANGE, seg=12)
    dice = random.Random(5)
    creep(p, dice, r, 1.1, at=(0, 0, 0.55))
    creep(p, dice, r, 1.2, at=(end[0] - 0.9, 0, end[2]), rot=(0, -pi / 2, 0))


def pipe_run(p, length=22.0, r=1.2):
    """A pipeline lying on blocks along x, with a joint every few metres, turning down into the ground at one end."""
    half = length / 2
    path = [(-half, 0, r + 0.5), (half - 2.4, 0, r + 0.5)]
    path += [(half - 2.4 + 2.4 * sin(pi / 2 * i / 5), 0, r + 0.5 - 2.4 + 2.4 * cos(pi / 2 * i / 5)) for i in range(1, 6)]
    path.append((half, 0, -0.5))
    p.tube(path, r, color=PIPE, seg=12)
    p.cyl(r * 0.86, 0.1, at=(-half, 0, r + 0.5), rot=(0, pi / 2, 0), color=INK, seg=12)
    x = -half + 0.8
    while x < half - 3:
        p.cyl(r + 0.26, 0.45, at=(x, 0, r + 0.5), rot=(0, pi / 2, 0), color=FLANGE, seg=12)
        p.box((1.2, 2.2, 0.6), at=(x + 2.6, 0, 0.3), color=CONCRETE_DARK)
        x += 5.2


# --- small things ---

def cinder_block(p, at, yaw=0.0, color='#a9adb3'):
    p.push(at=at, rot=(0, 0, yaw))
    p.box((2.0, 1.0, 1.0), at=(0, 0, 0.5), color=color)
    for x in (-0.5, 0.5):
        p.plate([(x - 0.3, -0.27, 1.012), (x + 0.3, -0.27, 1.012), (x + 0.3, 0.27, 1.012), (x - 0.3, 0.27, 1.012)], color='#565a63')
    p.pop()


def block_pile(p, dice, rows=(4, 3, 2), deep=2):
    """Cinder blocks stacked in steps, a little out of line as if thrown down."""
    for level, count in enumerate(rows):
        for row in range(deep if level < 2 else 1):
            for i in range(count):
                x = (i - (count - 1) / 2) * 2.08 + dice.uniform(-0.07, 0.07)
                y = (row - (deep - 1) / 2) * 1.08 + dice.uniform(-0.07, 0.07)
                shade = mix('#a9adb3', '#8d9199', dice.uniform(0, 1))
                cinder_block(p, (x, y, level * 1.0), radians(dice.uniform(-3, 3)), shade)


def tyre(p, at, rot=(0, 0, 0), size=1.0):
    p.torus(0.85 * size, 0.42 * size, at=at, rot=rot, color=RUBBER, seg=(14, 8))


def tyre_stack(p, dice, count=3):
    for i in range(count):
        tyre(p, (dice.uniform(-0.12, 0.12), dice.uniform(-0.12, 0.12), 0.42 + i * 0.84))


def crate(p, dice, at=(0, 0, 0), yaw=0.0, size=2.2):
    """A wooden box of old boards with a dirty foot, a frame around every side and a brace across four of them."""
    half, rim = size / 2, 0.22
    p.push(at=at, rot=(0, 0, yaw))
    p.box((size - 0.14, size - 0.14, size - 0.14), at=(0, 0, half), color='#54392a')          # shows between the boards
    flat, wide = half - 0.07, (size - 0.14) / 4
    for turn in [(0, 0, quarter * pi / 2) for quarter in range(4)] + [(-pi / 2, 0, 0)]:
        p.push(at=(0, 0, half), rot=turn)
        for i in range(4):
            x = -flat + i * wide
            p.plate([(x + 0.02, -flat - 0.01, -flat), (x + wide - 0.02, -flat - 0.01, -flat), (x + wide - 0.02, -flat - 0.01, flat), (x + 0.02, -flat - 0.01, flat)], color=board(dice), quiet=True)
        if not turn[0]:
            damp = [(flat - i * flat / 3, -flat - 0.02, -flat + dice.uniform(0.3, 0.85)) for i in range(7)]
            p.plate([(-flat, -flat - 0.02, -flat), (flat, -flat - 0.02, -flat), *damp], color='#6b4b35', quiet=True)
        p.pop()
    edge = half - rim / 2
    for a in (-1, 1):
        for b in (-1, 1):
            p.box((size, rim, rim), at=(0, a * edge, half + b * edge), color=WOOD_DARK)
            p.box((rim, size, rim), at=(a * edge, 0, half + b * edge), color=WOOD_DARK)
            p.box((rim, rim, size), at=(a * edge, b * edge, half), color=WOOD_DARK)
    for quarter in range(4):
        p.push(rot=(0, 0, quarter * pi / 2))
        p.bar((-edge, -half + 0.04, rim), (edge, -half + 0.04, size - rim), 0.17, WOOD_DARK)
        p.pop()
    p.pop()


def sparks(p, dice, count=6, color='#ffd76a'):
    """Little four-pointed stars of light, as where a wire shorts."""
    for _ in range(count):
        x, y, z = dice.uniform(-1.2, 1.2), dice.uniform(-1.2, 1.2), dice.uniform(0.3, 2.4)
        long = dice.uniform(0.35, 0.9)
        for a, b in (((long, 0, 0), (0, 0, long * 0.16)), ((0, 0, long), (long * 0.16, 0, 0)), ((0, long, 0), (0, 0, long * 0.16))):
            corners = [(x + a[0], y + a[1], z + a[2]), (x + b[0], y + b[1], z + b[2]), (x - a[0], y - a[1], z - a[2]), (x - b[0], y - b[1], z - b[2])]
            p.plate(corners, color=color, mat=GLOW, both=True)


# --- rocks ---

def spire(p, at, tall, wide, seed, color='#a3a7ae'):
    """A standing rock: a column of flat faces that narrows and leans a little."""
    dice = random.Random(seed)
    tmp = p._fresh()
    col = tmp.loops.layers.float_color['Col']
    sides = 6
    lean = (dice.uniform(-0.1, 0.1) * tall, dice.uniform(-0.1, 0.1) * tall)
    rings = []
    for level, (r, up) in enumerate([(1.0, 0.0), (0.93, 0.24), (0.74, 0.56), (0.5, 0.84), (0.24, 1.0)]):
        ring = []
        for i in range(sides):
            a = 2 * pi * (i + dice.uniform(-0.22, 0.22)) / sides
            far = wide * r * dice.uniform(0.78, 1.14)
            z = -0.8 if level == 0 else tall * up * dice.uniform(0.94, 1.05)
            ring.append(tmp.verts.new((far * cos(a) + lean[0] * up, far * sin(a) + lean[1] * up, z)))
        rings.append(ring)
    tip = tmp.verts.new((lean[0] + dice.uniform(-0.2, 0.2) * wide, lean[1] + dice.uniform(-0.2, 0.2) * wide, tall * 1.07))
    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            tmp.faces.new((low[i], low[j], high[j]))
            tmp.faces.new((low[i], high[j], high[i]))
    for i in range(sides):
        tmp.faces.new((rings[-1][i], rings[-1][(i + 1) % sides], tip))
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
    base = lin(color)
    for f in tmp.faces:
        k = 1 + dice.uniform(-0.06, 0.06)
        for corner in f.loops:
            corner[col] = (base[0] * k, base[1] * k, base[2] * k, 1)
    p._take(tmp, None, PAINT, False, place(at))


# --- lights and masts ---

def floodlight(p, tall=21.0):
    """A lattice mast with a board of twelve lamps that looks along +y and a little down."""
    foot, head, levels = 2.0, 1.0, 6

    def corner(level, sx, sy):
        t = level / levels
        half = foot + (head - foot) * t
        return (sx * half, sy * half, tall * t)

    around = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for sx, sy in around:
        p.bar(corner(0, sx, sy), corner(levels, sx, sy), 0.36, STEEL, ends=False)
    for level in range(levels):
        for a, b in zip(around, around[1:] + around[:1]):
            p.bar(corner(level, *a), corner(level + 1, *b), 0.2, STEEL, ends=False)
            if level % 2:
                p.bar(corner(level + 1, *a), corner(level + 1, *b), 0.2, STEEL, ends=False)
    p.push(at=(0, 0.3, tall + 2.5), rot=(radians(-16), 0, 0))
    p.box((7.4, 0.7, 5.2), color=STEEL_DARK)
    for i in range(4):
        for j in range(3):
            x, z = -2.55 + i * 1.7, -1.6 + j * 1.6
            p.plate([(x - 0.74 * cos(2 * pi * k / 10), 0.42, z + 0.74 * sin(2 * pi * k / 10)) for k in range(10)], color='#ffffff', mat=GLOW)
    p.pop()


def antenna(p, tall=17.0):
    """A thin radio mast with crossbars and a red light on top."""
    levels = 7
    corners = [(cos(2 * pi * i / 3), sin(2 * pi * i / 3)) for i in range(3)]

    def at(level, i):
        t = level / levels
        half = 0.95 + (0.28 - 0.95) * t
        return (corners[i][0] * half, corners[i][1] * half, tall * t)

    for i in range(3):
        p.bar(at(0, i), at(levels, i), 0.17, STEEL, ends=False)
        for level in range(levels):
            p.bar(at(level, i), at(level + 1, (i + 1) % 3), 0.1, STEEL, ends=False)
            p.bar(at(level + 1, i), at(level + 1, (i + 1) % 3), 0.1, STEEL, ends=False)
    p.cyl(0.08, 4.4, at=(0, 0, tall + 2.2), color=STEEL_DARK, seg=5)
    for z, long in ((tall - 1.0, 3.2), (tall - 2.4, 2.4), (tall - 3.8, 1.6)):
        p.bar((-long / 2, 0, z), (long / 2, 0, z), 0.1, STEEL_DARK)
    p.cyl(0.55, 0.4, at=(0.7, 0, tall - 5.6), rot=(0, pi / 2, 0), color='#c9ced5', seg=10)
    p.ball(0.3, at=(0, 0, tall + 4.5), color='#ff5346', seg=(8, 5), mat=GLOW)


def dish(p):
    """A dish on a post, listening to the sky toward +y."""
    p.box((2.6, 2.6, 0.5), at=(0, 0, 0.25), color=CONCRETE_DARK)
    p.cyl(0.45, 3.4, at=(0, 0, 2.1), color=STEEL, seg=8)
    p.push(at=(0, 0, 4.0), rot=(radians(-52), 0, 0))
    bowl = [(0.0, 0.0), (1.4, 0.18), (2.6, 0.62), (3.5, 1.3), (3.5, 1.42), (2.55, 0.78), (1.35, 0.34), (0.0, 0.16)]
    p.lathe(bowl, at=(0, 0, 0.2), color='#d9dde2', seg=16, colors=['#b9bec6'] * 4 + ['#d9dde2'] * 3)
    for i in range(3):
        a = 2 * pi * i / 3
        p.bar((3.2 * cos(a), 3.2 * sin(a), 1.4), (0, 0, 3.4), 0.1, STEEL_DARK)
    p.box((0.5, 0.5, 0.5), at=(0, 0, 3.4), color=STEEL)
    p.pop()


def satellite(p):
    """A little satellite: a box with two blue wings and a dish."""
    p.box((2.2, 1.5, 1.5), color='#d6dae0', bevel=0.12, seg=1)
    for side in (-1, 1):
        p.box((0.9, 0.2, 0.2), at=(side * 1.5, 0, 0), color=STEEL)
        for i in range(3):
            p.box((1.45, 0.08, 1.9), at=(side * (2.7 + i * 1.55), 0, 0), color='#3a72d6' if i % 2 else '#2f61bf')
    p.lathe([(0.0, 0.0), (0.5, 0.1), (0.85, 0.32), (0.85, 0.4), (0.45, 0.2), (0.0, 0.1)], at=(0, 0, 0.75), color='#eef1f4', seg=10)
    p.bar((0, 0, 0.8), (0, 0, 1.5), 0.07, STEEL_DARK)
    p.box((0.6, 1.0, 0.6), at=(0, -1.0, 0), color='#c0a23d')
