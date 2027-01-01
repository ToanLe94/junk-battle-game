"""The ring around the arena: posts with sheets of energy between them on a wall of steel, lattice masts, towers beside the gates in the
north, and two boards of lamps behind it all. No rule of the game knows them, only the wall that no car gets through at 60 metres: so
nothing here stands farther in than that. Every builder adds its shapes to a Part around the origin: x along the ring, clockwise; y out of
it; z up."""

from math import cos, pi, radians, sin

import gear
import layout
from kit import mix
from look import BEAM, GLOW, IRON
from things import AMBER, BRASS, STEEL, STEEL_DARK, STEEL_PALE, antenna

COLORS = {layout.CYAN: '#35c3de', layout.LILAC: '#8263e0'}              # of the sheets
TALL = 5.75                                                          # how high the rail runs
LOW, HIGH = 1.30, 5.42                                               # where a sheet begins and ends
POST = 0.80                                                          # so wide is a post between two sheets
FRAME = 1.3                                                          # so far from its rim a sheet still knows how far it is

COAL = '#333e49'


def square(x, y, cut):
    return [(-x, -y + cut), (-x + cut, -y), (x - cut, -y), (x, -y + cut), (x, y - cut), (x - cut, y), (-x + cut, y), (-x, y - cut)] if cut else [(-x, -y), (x, -y), (x, y), (-x, y)]


# --- where everything stands ---

def posts():
    """The bearings of all posts."""
    found = {}
    for begin, end, colors in layout.FENCE:
        for i in range(len(colors) + 1):
            bearing = (begin + (end - begin) * i / len(colors)) % 360
            found.setdefault(round(bearing, 1) % 360, bearing)
    return list(found.values())


def panels():
    """Every piece of the fence: (bearing of its middle, how far out that is, how long it is from post to post, the letter of its colour)."""
    made = []
    for begin, end, colors in layout.FENCE:
        step = (end - begin) / len(colors)
        for i, letter in enumerate(colors):
            made.append(((begin + step * (i + 0.5)) % 360, layout.RING * cos(radians(step / 2)), 2 * layout.RING * sin(radians(step / 2)), letter))
    return made


def panes():
    """The sheets of energy: (x, y, yaw, how wide, from where up to where, the letter). Those of the fence first, then those that close the gates."""
    made = []
    for bearing, far, long, letter in panels():
        x, y = layout.polar(bearing, far)
        made.append((x, y, bearing, long - POST - 0.14, LOW, HIGH, letter))
    for thing in layout.THINGS:
        if thing['look'] == 'gate-side':
            a = radians(thing['yaw'])
            x, y = thing['x'] + 20.3 * cos(a), thing['z'] - 20.3 * sin(a)
            made += [(x, y, thing['yaw'] + 90, 6.9, 4.72, 8.55, layout.CYAN), (x, y, thing['yaw'] + 90, 6.9, LOW, 3.92, layout.LILAC)]
    return made


def sheet(wide, low, high):
    """A sheet in five pieces, a frame around a middle, so that every place on it knows how far its rim is: corners as (along, up), the first
    four of them on the rim, and pieces with four of them each."""
    w, k = wide / 2, FRAME
    corners = [(-w, low), (w, low), (w, high), (-w, high), (-w + k, low + k), (w - k, low + k), (w - k, high - k), (-w + k, high - k)]
    return corners, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]


# --- the fence ---

def post(p):
    """A square post on a broad foot, with a head that carries a slit of amber light on both faces."""
    cut = 0 if p.light else 0.12
    p.walls([(square(0.46, 0.40, 0), 2.10), (square(0.82, 0.62, cut), 1.66), (square(0.88, 0.70, cut), 0.0)], [STEEL, STEEL_DARK], lid=STEEL, mat=IRON)
    p.box((POST, 0.66, TALL - 2.2), at=(0, 0, (TALL + 1.6) / 2), color=STEEL_DARK, bevel=0.07, mat=IRON, hide=('top', 'bottom'))
    if not p.light:
        for side in (-1, 1):
            p.box((0.40, 0.10, TALL - 3.0), at=(0, side * 0.33, (TALL + 1.4) / 2), color=COAL, bevel=0.03, mat=IRON)
    p.box((1.32, 1.02, 1.12), at=(0, 0, TALL), color=STEEL, bevel=0.15, mat=IRON)
    for side, name in ((-1, 'front'), (1, 'back')):
        if p.light and side > 0:                                     # nobody in the game ever sees it from outside
            continue
        p.box((0.46, 0.08, 0.80), at=(0, side * 0.51, TALL), color=COAL, bevel=0.03, mat=IRON)
        p.lamp((0.28, 0.08, 0.62), AMBER, at=(0, side * 0.55, TALL), side=name)


BASE = [(-0.55, 0), (0.55, 0), (0.55, 0.66), (0.30, 0.98), (0.30, 1.16), (-0.30, 1.16), (-0.30, 0.98), (-0.55, 0.66)]


def panel(p, long, dice):
    """What lies between two posts: a wall as high as a wheel with stripes of warning on its shoulders, and a rail above."""
    inner = long - 1.55
    blocks = 1 if p.light else 3
    for i in range(blocks):
        w = inner / blocks
        p.prism(BASE, w - (0.0 if p.light else 0.05), at=((i - (blocks - 1) / 2) * w, 0, 0), rot=(0, 0, pi / 2), color=mix(STEEL_DARK, STEEL, dice.uniform(0.15, 0.55)), mat=IRON)
    if not p.light:
        p.box((inner, 0.90, 0.60), at=(0, 0, 0.32), color=COAL, mat=IRON)                      # what one sees in the gaps
    p.bar((-long / 2 + 0.5, 0, TALL + 0.06), (long / 2 - 0.5, 0, TALL + 0.06), 0.34, STEEL_DARK, mat=IRON, ends=False)
    p.box((inner + 0.7, 0.26, 0.20), at=(0, 0, 1.24), color=COAL, mat=IRON, hide=('left', 'right', 'bottom'))
    for side in ((-1,) if p.light else (-1, 1)):
        p.push(rot=(0, 0, 0 if side < 0 else pi))
        shoulder = lambda x, t: (x, -0.55 + 0.25 * t - 0.012, 0.66 + 0.32 * t + 0.010)
        for x0 in (-inner * 0.47, inner * 0.11):
            w = inner * 0.36
            if not p.light:
                p.plate([shoulder(x0 - 0.06, 0.10), shoulder(x0 + w + 0.06, 0.10), shoulder(x0 + w + 0.06, 0.92), shoulder(x0 - 0.06, 0.92)], color='#262d35', quiet=True)
            count = 4 if p.light else 6
            for i in range(count):
                x = x0 + w * i / count
                t = w / count * 0.52
                lift = lambda v: (v[0], v[1] - 0.008, v[2] + 0.006)
                p.plate([lift(shoulder(x, 0.14)), lift(shoulder(x + t, 0.14)), lift(shoulder(x + t * 1.75, 0.88)), lift(shoulder(x + t * 0.75, 0.88))], color='#d39f35', quiet=True)
        p.pop()


# --- masts, towers and lamps ---

def mast(p, tall):
    """A lattice on a block of steel, a box on top of it, and two rods with a light each."""
    cut = 0 if p.light else 0.16
    p.walls([(square(0.80, 0.80, 0), 2.35), (square(1.12, 1.02, cut), 1.95), (square(1.22, 1.10, cut), 0.0)], [STEEL, STEEL_DARK], lid=STEEL_DARK, mat=IRON)
    for side in ((-1,) if p.light else (-1, 1)):
        p.push(rot=(0, 0, 0 if side < 0 else pi))
        p.box((1.10, 0.10, 1.05), at=(0, -1.08, 1.02), rot=(-0.05, 0, 0), color='#8f6237', bevel=0.05, hide=('back',))
        p.pop()
    neck = tall * 0.66
    gear.lattice(p, 0.62, 0.50, 2.2, neck, 6, 0.17, STEEL)
    p.box((0.52, 0.52, neck - 2.2), at=(0, 0, (neck + 2.2) / 2), color=COAL, mat=IRON, hide=('top', 'bottom'))
    p.box((1.50, 1.36, 1.55), at=(0, 0, neck + 0.65), color=STEEL_DARK, bevel=0.12, mat=IRON)
    for x in (-1, 1):
        p.box((0.36, 1.10, 1.85), at=(x * 0.80, 0, neck + 0.78), color=STEEL_PALE, bevel=0.10, mat=IRON)
    if not p.light:
        p.box((1.62, 1.46, 0.16), at=(0, 0, neck + 0.45), color=BRASS, bevel=0.04, mat=IRON)
    antenna(p, -0.25, 0.1, neck + 1.35, tall - neck - 1.75, base=False)
    antenna(p, 0.34, -0.2, neck + 1.35, (tall - neck - 1.75) * 0.66, base=False)


def lantern(p):
    """The tower at the outer end of a gate in the north: panels one over the other, and an open top."""
    w, tall = 2.5, 6.6
    p.walls([(square(w / 2 - 0.06, w / 2 - 0.06, 0), tall), (square(w / 2 - 0.02, w / 2 - 0.02, 0), 1.3), (square(w / 2 + 0.28, w / 2 + 0.28, 0), 0.0)], ['#3d4956', STEEL_DARK], lid=STEEL_DARK, mat=IRON)
    for x in (-1, 1):
        for y in (-1, 1):
            p.bar((x * (w / 2 + 0.02), y * (w / 2 + 0.02), 0.0), (x * (w / 2 - 0.06), y * (w / 2 - 0.06), tall), 0.40, STEEL, mat=IRON, ends=not p.light)
    for z in (0.35, 2.35, 4.30, tall - 0.1):
        p.box((w + 0.10, w + 0.10, 0.30), at=(0, 0, z), color=STEEL, bevel=0.05, mat=IRON)
    for side in range(4):
        p.push(rot=(0, 0, side * pi / 2))
        face = -w / 2 + 0.02
        half = w / 2 - 0.45
        for low, high, color in ((0.62, 2.10, '#7c5a33'), (2.60, 4.05, '#46525e'), (4.55, 6.15, '#8a6334')):
            p.box((2 * half, 0.08, high - low), at=(0, face, (low + high) / 2), color=color, bevel=0.05, hide=('back',))
        if not p.light:
            p.bar((-half * 0.7, face - 0.06, 6.0), (half * 0.7, face - 0.06, 6.0), 0.14, BRASS, ends=False)
            p.bar((half * 0.6, face - 0.06, 5.95), (-half * 0.5, face - 0.06, 4.75), 0.14, BRASS, ends=False)
            p.bar((-half * 0.6, face - 0.06, 4.75), (half * 0.3, face - 0.06, 4.75), 0.14, BRASS, ends=False)
        p.plate([(-half * 0.62, face - 0.07, 3.15), (half * 0.66, face - 0.07, 3.30), (half * 0.15, face - 0.07, 3.62), (-half * 0.34, face - 0.07, 3.55)], color='#c9f3ff', mat=GLOW, quiet=True)
        p.pop()
    for x in (-1, 1):
        for y in (-1, 1):
            p.box((0.34, 0.34, 1.9), at=(x * (w / 2 - 0.28), y * (w / 2 - 0.28), tall + 0.85), color=STEEL_DARK, bevel=0.04, mat=IRON)
    p.box((w, w, 0.36), at=(0, 0, tall + 1.98), color=STEEL, bevel=0.08, mat=IRON)
    antenna(p, 0.4, 0.4, tall + 2.1, 2.0)


BOARD = (15.9, 9.0)                                                  # how high the lamps hang, and how many degrees they look down


def lamps(p):
    """A lattice as high as six crates with fifteen lamps on top. It looks along -y."""
    cut = 0 if p.light else 0.25
    p.walls([(square(1.25, 1.25, 0), 1.25), (square(1.55, 1.55, cut), 1.0), (square(2.0, 2.0, cut), 0.0)], [STEEL, STEEL_DARK], lid=STEEL_DARK, mat=IRON)
    high, down = BOARD
    gear.lattice(p, 0.92, 0.66, 1.1, high - 1.3, 9, 0.20, STEEL)
    p.push(at=(0, -0.45, high), rot=(radians(down), 0, 0))
    gear.lamps(p, 6.6, 4.0, across=5, up=3)
    p.pop()


def shine(p):
    """The light of such a board in the air: it runs along z, and is gone at z = 1. A cone of four sides, flat as the board."""
    ring = lambda k, z: [(x * k, y * (0.6 * k + 0.4), z) for x, y in ((-3.1, -1.8), (3.1, -1.8), (3.1, 1.8), (-3.1, 1.8))]
    near, far = ring(1.0, 0.0), ring(2.1, 1.0)
    for i in range(4):
        j = (i + 1) % 4
        p.plate([near[i], near[j], far[j], far[i]], color='#a9e6fb', mat=BEAM, quiet=True)
