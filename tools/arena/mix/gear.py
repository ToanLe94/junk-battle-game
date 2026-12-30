"""What people left on the map. Every builder adds its shapes to a Part around the origin: x to the right, y to the back, z up, the
ground at z = 0. (nature.py has the crystals and the rocks.)"""

import random
from math import atan2, cos, hypot, pi, radians, sin

from mathutils import Vector

from kit import mix
from look import DECK, ENAMEL as WHITE, FLAT, GLOW, IRON, PIPE as CAST, SOLID

STEEL, STEEL_DARK, STEEL_PALE, RAIL = '#7b7d87', '#62646f', '#a3a5ad', '#989ba5'
RUST, CONCRETE, ROAD, LINE = '#b07748', '#aaa296', '#7d7a77', '#d9a04e'
CYAN, LAMP, ALARM = '#6fe6ff', '#f6fdff', '#ff3a28'
WOOD, WOOD_DARK, PLANK = '#a8743f', '#7a5230', '#d6b87c'
CAP = '#c6d5e0'


# --- boxes ---

def bolts(p, size, r, color, z0=0.0):
    """A cap over each corner of a box that stands on the ground."""
    x, y, h = size[0] / 2, size[1] / 2, size[2]
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (z0 + r * 0.92, z0 + h - r * 0.92):
                p.box((2 * r, 2 * r, 2 * r), at=(sx * (x - r + 0.03), sy * (y - r + 0.03), z), color=color, bevel=0.35 * r, hide=('left' if sx > 0 else 'right', 'front' if sy > 0 else 'back', 'bottom' if z > h / 2 else 'top'))


def crossed(p, wide, tall, face, thick, color, turn, z):
    """Two boards crossed over one side of a box: `face` is how far out it lies, `turn` which side."""
    p.push(at=(0, 0, z), rot=(0, 0, turn))
    for way in (-1, 1):
        p.bar((-wide * way, -face, -tall), (wide * way, -face, tall), thick, color, ends=not p.light)
    p.pop()


def crate(p, size=2.0, frame=WOOD, panel=WOOD_DARK, caps=None, tall=None, cross=True, lid=None):
    """A box with a frame around every side."""
    h = tall or size
    k = min(size, h)
    p.push(at=(0, 0, h / 2))
    p.framed((size, size, h), (frame, panel), frame=0.13 * k, cut=0.02 * k, deep=0.05 * k)
    p.pop()
    inner, up = size / 2 - 0.13 * k, h / 2 - 0.13 * k
    if cross:
        for turn in range(4):
            crossed(p, inner * 0.94, up * 0.94, size / 2 - 0.035 * k, 0.075 * k, mix(frame, '#2a2626', 0.12), turn * pi / 2, h / 2)
    if lid:
        p.box((inner * 1.72, inner * 1.72, 0.05 * k), at=(0, 0, h - 0.035 * k), color=lid, bevel=0.012 * k)
    if caps:
        bolts(p, (size, size, h), 0.115 * k, caps)


def container(p, long, wide, tall, frame, panel, caps=CAP, straps=None, ridges=None, cross=False):
    """A big box along x: with `straps` around it, or ridges on its roof and sides."""
    p.push(at=(0, 0, tall / 2))
    p.framed((long, wide, tall), (frame, panel), frame=0.30, cut=0.06, deep=0.10)
    p.pop()
    if ridges:
        apart = 0.70 if p.light else 0.42
        count = int((long - 0.9) / apart)
        for i in range(count):
            x = (i - (count - 1) / 2) * apart
            p.box((0.48 * apart, wide - 0.66, 0.16), at=(x, 0, tall - 0.05), color=ridges, hide=('bottom', 'front', 'back'))
            for side in (-1, 1):
                p.box((0.48 * apart, 0.16, tall - 0.66), at=(x, side * (wide / 2 - 0.05), tall / 2), color=ridges, hide=('top', 'bottom', 'front' if side > 0 else 'back'))
        for x in (-1, 1):                                          # the doors at its ends
            for y in (-1, 1):
                p.box((0.14, wide * 0.36, tall - 0.75), at=(x * (long / 2 - 0.05), y * wide * 0.20, tall / 2), color=mix(panel, '#8a6a4a', 0.45), bevel=0.03)
                p.box((0.12, 0.09, tall - 0.9), at=(x * (long / 2 + 0.05), y * wide * 0.07, tall / 2), color=frame)
    else:
        for side in (-1, 1):
            p.box((long * 0.44, 0.10, tall * 0.55), at=(0, side * (wide / 2 - 0.07), tall * 0.48), color=mix(panel, '#ffffff', 0.10), bevel=0.04)
        p.box((long * 0.46, wide * 0.62, 0.10), at=(0, 0, tall - 0.06), color=mix(frame, panel, 0.35), bevel=0.04)
        if cross:
            for turn in (pi / 2, -pi / 2):
                crossed(p, wide / 2 - 0.36, tall / 2 - 0.36, long / 2 - 0.06, 0.13, mix(frame, '#b99a4a', 0.35), turn, tall / 2)
    for x in straps or ():
        at = x * long / 2
        p.box((0.24, wide + 0.16, 0.12), at=(at, 0, tall + 0.03), color=mix(frame, '#20262c', 0.30), bevel=0.03)
        for side in (-1, 1):
            p.box((0.24, 0.12, tall + 0.05), at=(at, side * (wide / 2 + 0.03), tall / 2), color=mix(frame, '#20262c', 0.30), bevel=0.03)
    if caps:
        bolts(p, (long, wide, tall), 0.27, caps)


def chest(p, long=3.4, wide=1.4, tall=1.3, color='#8f6d3f'):
    """A low wooden case with two bands around it."""
    p.box((long, wide, tall), at=(0, 0, tall / 2), color=color, bevel=0.05)
    p.box((long + 0.08, wide + 0.10, tall * 0.20), at=(0, 0, tall * 0.92), color=mix(color, '#ffe2a8', 0.22), bevel=0.04)
    for x in (-0.36, 0.36):
        p.box((0.20, wide + 0.14, tall + 0.10), at=(x * long, 0, tall / 2 + 0.02), color=mix(color, '#2c241c', 0.42), bevel=0.03)
    p.box((0.42, wide + 0.18, 0.32), at=(0, 0, tall * 0.66), color=mix(color, '#2c241c', 0.55), bevel=0.03)


def planks(p, count=4, dice=None, wide=1.28, deep=1.15, layers=4):
    """Bundles of boards side by side along x, tied with a strap each."""
    dice = dice or random.Random(1)
    layer = 0.31
    for i in range(count):
        x = (i - (count - 1) / 2) * (wide + 0.05)
        rise = layers - (1 if dice.random() < 0.2 else 0)
        if p.light:                                                # two layers lie as one
            low, high = layer * (rise // 2), layer * rise
            p.box((wide - 0.02, deep, low - 0.03), at=(x, 0, low / 2), color=mix(PLANK, '#8a6a40', dice.uniform(0.0, 0.4)), mat=IRON)
            p.box((wide - 0.08, deep - 0.05, high - low - 0.02), at=(x + dice.uniform(-0.03, 0.03), 0, (low + high) / 2), color=mix(PLANK, '#8a6a40', dice.uniform(0.1, 0.5)), mat=IRON, hide=('bottom',))
            p.box((0.16, deep + 0.05, high + 0.03), at=(x + 0.18 * wide, 0, high / 2), color='#7a5f40', mat=IRON)
            continue
        for n in range(rise):
            p.box((wide - 0.04 + dice.uniform(-0.05, 0.05), deep - 0.05 * (n % 2), layer - 0.035), at=(x + dice.uniform(-0.04, 0.04), dice.uniform(-0.04, 0.04), layer * (n + 0.5)),
                  rot=(0, 0, radians(dice.uniform(-2.5, 2.5))), color=mix(PLANK, '#8a6a40', dice.uniform(0.0, 0.45)), bevel=0.03, mat=IRON)
        p.box((0.16, deep + 0.05, rise * layer + 0.03), at=(x + 0.18 * wide, 0, rise * layer / 2), color='#7a5f40', mat=IRON)


def barrel(p, color='#8c6a3c', tall=1.35, r=0.55):
    p.lathe([(0, 0), (r * 0.92, 0), (r, tall * 0.3), (r, tall * 0.7), (r * 0.92, tall), (r * 0.80, tall), (r * 0.80, tall - 0.08), (0, tall - 0.08)], seg=16, color=color)
    for z in (0.22, 0.78):
        p.cyl(r + 0.035, 0.10, at=(0, 0, tall * z), color=mix(color, '#26221f', 0.55), seg=16)


def gadget(p, size=1.4, color='#3f4b56', screen='#8fdcf0'):
    """A little box with a screen on top and one in front."""
    p.box((size, size, size), at=(0, 0, size / 2), color=color, bevel=0.07)
    p.box((size * 0.72, size * 0.72, 0.06), at=(0, 0, size + 0.005), color=screen, bevel=0.02, mat=GLOW)
    p.box((size * 0.55, 0.06, size * 0.30), at=(0, -size / 2 - 0.005, size * 0.36), color='#4fb4d6', bevel=0.02, mat=GLOW)
    p.box((size * 0.80, 0.05, size * 0.14), at=(0, -size / 2, size * 0.76), color=mix(color, '#ffffff', 0.25))


# --- barriers ---

PROFILE = [(-0.60, 0), (0.60, 0), (0.60, 0.24), (0.33, 0.58), (0.23, 1.62), (-0.23, 1.62), (-0.33, 0.58), (-0.60, 0.24)]


def barrier(p, count=1, dice=None, color=CONCRETE, long=2.9):
    """Concrete road barriers in a row along x, each with two rusty clips over its top and room for a fork at its foot."""
    dice = dice or random.Random(1)
    for i in range(count):
        x0 = (i - (count - 1) / 2) * long
        shade = mix(mix(color, '#8b6f58', dice.uniform(0, 0.28)), '#cfcac2', dice.uniform(0, 0.20))
        p.push(at=(x0, dice.uniform(-0.04, 0.04), 0), rot=(0, 0, radians(dice.uniform(-1.2, 1.2))))
        p.prism(PROFILE, long - 0.06, rot=(0, 0, pi / 2), color=shade)
        for x in (-0.36, 0.36):
            at = x * long + dice.uniform(-0.1, 0.1)
            clip = mix('#8f6f58', '#5b5450', dice.uniform(0.2, 0.9))
            if p.light:
                p.box((0.24, 0.56, 0.36), at=(at, 0, 1.49), color=clip, hide=('bottom',))
                continue
            p.box((0.24, 0.54, 0.07), at=(at, 0, 1.64), color=clip)
            for side in (-1, 1):
                p.box((0.24, 0.06, 0.30), at=(at, side * 0.262, 1.48), rot=(side * 0.096, 0, 0), color=clip)
        for side in () if p.light else (-1, 1):                    # its foot is broken out in the middle
            p.box((0.85, 0.10, 0.13), at=(dice.uniform(-0.2, 0.2), side * 0.57, 0.065), color='#2b2c33')
        p.pop()


def fence(p, count=3, color='#666873', long=3.3):
    """Dark panels between posts, with crossed bars in them."""
    whole = count * long
    for i in range(count):
        x = (i - (count - 1) / 2) * long
        for side in (-1, 1):
            p.box((0.42, 0.66, 1.95), at=(x + side * (long / 2 - 0.24), 0, 0.98), color=color, bevel=0.06)
            if p.light:
                continue
            p.box((0.50, 0.80, 0.24), at=(x + side * (long / 2 - 0.24), 0, 0.12), color=mix(color, '#23242c', 0.3), bevel=0.05)
        p.box((long - 0.86, 0.46, 0.22), at=(x, 0, 1.70), color=mix(color, '#ffffff', 0.14), bevel=0.04)
        if not p.light:
            p.box((long - 0.86, 0.70, 0.20), at=(x, 0, 0.13), color=mix(color, '#23242c', 0.25), bevel=0.04)
        p.box((long - 0.86, 0.16, 1.40), at=(x, 0, 0.92), color=mix(color, '#23242c', 0.52))
        for side in (-1, 1):
            a, b = x - (long / 2 - 0.52), x + (long / 2 - 0.52)
            p.bar((a, side * 0.12, 0.34), (b, side * 0.12, 1.52), 0.12, mix(color, '#8d7355', 0.35), ends=False)
            p.bar((a, side * 0.12, 1.52), (b, side * 0.12, 0.34), 0.12, mix(color, '#8d7355', 0.35), ends=False)
            if not p.light:
                p.bar((a, side * 0.12, 0.93), (b, side * 0.12, 0.93), 0.12, mix(color, '#23242c', 0.20))


# --- ways over the lava ---

def chevron(p, x, y, z, way=1, size=1.0, thick=0.42, color=CYAN, mat=GLOW):
    """An arrow head of light on a road along x: `way` = 1 points to +x."""
    a, b, h = 0.62 * size * way, thick * size * way * 1.25, 0.95 * size
    for side in (-1, 1):
        ring = [(x + a, y, z), (x + a - b, y, z), (x - a - b, y + side * h, z), (x - a, y + side * h, z)]
        p.plate(ring if side * way < 0 else ring[::-1], color=color, mat=mat, quiet=True)


def span(p, long, wide, marks, dice, frame=STEEL):
    """One stretch of road along x around the origin, its top at z = 0: the road, a stripe along each edge, beams under it, and signs of
    light. It has no rails: a car can be pushed off."""
    half, side = long / 2, wide / 2
    p.box((long, wide - 0.5, 0.16), at=(0, 0, -0.08), color=mix(ROAD, '#5f5b58', dice.uniform(0, 0.5)), mat=DECK)
    for y in (-1, 1):
        p.box((long, 0.24, 0.30), at=(0, y * (side - 0.13), -0.09), color=frame, bevel=0.04, mat=IRON)
        p.box((long, 0.34, 0.50), at=(0, y * (side - 0.19), -0.54), color=STEEL_DARK, bevel=0.04, mat=IRON)
        p.plate([(-half, y * (side - 0.52) - 0.07, 0.012), (half, y * (side - 0.52) - 0.07, 0.012), (half, y * (side - 0.52) + 0.07, 0.012), (-half, y * (side - 0.52) + 0.07, 0.012)], color=LINE, mat=FLAT, quiet=True)
    for x in (-half + 0.10, half - 0.10):                          # the joints
        p.box((0.20, wide - 0.5, 0.04), at=(x, 0, 0.0), color=mix(ROAD, '#c2beb8', 0.35))
    count = 0 if p.light else max(2, round(long / 2.4))            # from a car nobody sees what carries the road
    for i in range(count + 1 if count else 0):
        p.box((0.22, wide - 0.6, 0.34), at=(-half + 0.15 + (long - 0.3) * i / count, 0, -0.36), color=mix(STEEL_DARK, '#20222b', 0.3))
    for x, way in marks:
        chevron(p, x, 0, 0.022, way, wide / 6.6)


def trestle(p, x, wide, tall, way, frame=STEEL_DARK):
    """A pair of posts under a road, braced along it to the side `way`."""
    side = wide / 2 - 0.35
    for y in (-side, side):
        p.box((0.40, 0.40, tall), at=(x, y, tall / 2), color=frame, bevel=0.04, mat=IRON)
        if p.light:
            continue
        p.box((0.62, 0.62, 0.20), at=(x, y, 0.10), color=mix(frame, '#20222b', 0.3), bevel=0.04, mat=IRON)
        if way:
            p.bar((x, y, tall * 0.30), (x + way * tall * 0.62, y, tall - 0.12), 0.24, frame, mat=IRON)
    p.bar((x, -side, tall * 0.25), (x, side, tall * 0.92), 0.20, frame, mat=IRON, ends=not p.light)
    p.bar((x, side, tall * 0.25), (x, -side, tall * 0.92), 0.20, frame, mat=IRON, ends=not p.light)
    if not p.light:
        p.bar((x, -side, tall - 0.2), (x, side, tall - 0.2), 0.26, frame, mat=IRON)


def bridge(p, long, wide, top, run, marks, dice, thick=0.8):
    """Up, over and down along x: a slope, two level stretches and a slope."""
    half, flat = long / 2, long / 2 - run
    slope, lean = hypot(run, top), atan2(top, run)
    up, level, other = marks
    for side, signs in ((-1, up), (1, [])):
        x = side * (flat + run / 2)
        p.push(at=(x, 0, top / 2 + 0.02), rot=(0, lean * side, 0))
        span(p, slope + 0.1, wide, signs, dice)
        p.pop()
        # Beams that carry the slope: posts getting shorter, and braces between them.
        for y in (-wide / 2 + 0.4, wide / 2 - 0.4):
            posts = [flat + run * t for t in (0.30, 0.58)]
            for t, at in zip((0.30, 0.58), posts):
                h = top * (1 - t) - 0.7
                if h > 0.35:
                    p.box((0.30, 0.30, h), at=(side * at, y, h / 2), color=STEEL_DARK, mat=IRON)
            if p.light:
                continue
            p.bar((side * (flat + 0.2), y, 0.15), (side * posts[0], y, top * 0.70 - 0.75), 0.20, STEEL_DARK, mat=IRON)
            p.bar((side * posts[0], y, 0.15), (side * posts[1], y, max(0.25, top * 0.42 - 0.7)), 0.18, STEEL_DARK, mat=IRON)
    for side, signs in ((-1, level), (1, other)):
        p.push(at=(side * flat / 2, 0, top))
        span(p, flat - 0.02, wide, signs, dice)
        p.pop()
        trestle(p, side * (flat - 0.25), wide, top - thick, -side)
        trestle(p, side * (flat + 0.35), wide, top - thick - 0.35, 0)


def ramp(p, long, wide, top, dice):
    """A slope that leads to nothing: it rises along x, on open beams."""
    lean, slope = atan2(top, long), hypot(long, top)
    p.push(at=(0, 0, top / 2 + 0.02), rot=(0, -lean, 0))
    span(p, slope, wide, [(x * slope, -1) for x in (-0.30, -0.10, 0.10, 0.30)], dice)
    p.pop()
    side = wide / 2 - 0.3
    posts = [long / 2 - 0.25, long / 2 - long * 0.27, long / 2 - long * 0.52]
    height = lambda x: top * (x + long / 2) / long - 0.72
    for y in (-side, side):
        for x in posts:
            p.box((0.36, 0.36, height(x)), at=(x, y, height(x) / 2), color=STEEL_DARK, bevel=0.04, mat=IRON)
        for a, b in zip(posts, posts[1:]):
            p.bar((a, y, 0.2), (b, y, height(b) - 0.1), 0.20, STEEL_DARK, mat=IRON)
            if not p.light:
                p.bar((b, y, 0.2), (a, y, height(a) - 0.1), 0.20, STEEL_DARK, mat=IRON)
        p.bar((posts[0], y, 0.16), (posts[-1], y, 0.16), 0.24, STEEL_DARK, mat=IRON)
    x = posts[0]
    p.bar((x, -side, 0.2), (x, 0, height(x) - 0.1), 0.20, STEEL_DARK, mat=IRON)
    p.bar((x, 0, 0.2), (x, -side, height(x) - 0.1), 0.20, STEEL_DARK, mat=IRON)
    p.bar((x, side, 0.2), (x, 0, height(x) - 0.1), 0.20, STEEL_DARK, mat=IRON)
    p.bar((x, 0, 0.2), (x, side, height(x) - 0.1), 0.20, STEEL_DARK, mat=IRON)
    p.box((0.30, 0.30, height(x)), at=(x, 0, height(x) / 2), color=STEEL_DARK, mat=IRON)
    p.bar((x, -side, height(x)), (x, side, height(x)), 0.30, STEEL_DARK, mat=IRON)


def arch(p, long, wide, top, run, dice, closed=True):
    """The small bridge that has seen better days: closed sides under its slopes, snow on its worn signs, no rails to speak of."""
    flat = long / 2 - run
    slope, lean = hypot(run, top), atan2(top, run)
    for side in (-1, 1):
        p.push(at=(side * (flat + run / 2), 0, top / 2 + 0.02), rot=(0, lean * side, 0))
        road = '#9a8a76' if side > 0 else ROAD
        p.box((slope + 0.1, wide - 0.5, 0.18), at=(0, 0, -0.09), color=road, mat=DECK)
        for y in (-1, 1):
            p.box((slope + 0.1, 0.26, 0.34), at=(0, y * (wide / 2 - 0.13), -0.05), color=STEEL, bevel=0.05)
            p.box((slope + 0.1, 0.20, 0.30), at=(0, y * (wide / 2 - 0.16), -0.36), color=STEEL_DARK)
        for _ in range(5):                                         # what is left of its signs, and snow
            x, y, w = dice.uniform(-0.38, 0.38) * slope, dice.uniform(-0.3, 0.3) * wide, dice.uniform(0.25, 0.7)
            p.plate([(x - w, y - 0.10, 0.012), (x + w * 0.8, y - 0.14, 0.012), (x + w, y + 0.10, 0.012), (x - w * 0.7, y + 0.13, 0.012)], color=dice.choice(('#dcecf4', '#9fdcec', '#cfe2ec')), quiet=True)
        p.pop()
        if closed:
            for y in (-wide / 2 + 0.22, wide / 2 - 0.22):
                a, b = side * flat, side * (flat + run * 0.90)
                p.prism([(a, 0), (b, 0), (a, top - 0.45)] if side > 0 else [(b, 0), (a, 0), (a, top - 0.45)], 0.16, at=(0, y, 0), color=mix(STEEL_DARK, '#6a5d58', 0.4))
        trestle(p, side * (flat - 0.05), wide, top - 0.4, 0)
    p.push(at=(0, 0, top))
    p.box((2 * flat, wide - 0.5, 0.18), at=(0, 0, -0.09), color=ROAD, mat=DECK)
    for y in (-1, 1):
        p.box((2 * flat, 0.26, 0.34), at=(0, y * (wide / 2 - 0.13), -0.05), color=STEEL, bevel=0.05)
        p.box((2 * flat, 0.24, 0.42), at=(0, y * (wide / 2 - 0.16), -0.42), color=STEEL_DARK)
    for x, y, w in ((-0.4, 0.3, 0.8), (0.5, 0.0, 0.5)):
        p.plate([(x - w, y - 0.12, 0.012), (x + w, y - 0.10, 0.012), (x + w * 0.9, y + 0.12, 0.012), (x - w, y + 0.10, 0.012)], color='#bfe3ee', quiet=True)
    p.box((0.12, wide - 0.5, 0.03), at=(0.1, 0, 0.0), color='#4c4b4e')
    p.pop()


def sunken(p, dice):
    """A piece of road that broke over a heap of sand and sank into the snow: three slabs, each lying lower."""
    for x, z, lean, long, wide in ((-3.05, 0.95, -0.46, 3.4, 4.2), (0.1, 1.79, 0.12, 3.4, 4.4), (3.1, 0.98, 0.46, 3.6, 4.2)):
        p.push(at=(x, 0, z), rot=(0, lean, radians(dice.uniform(-3, 3))))
        p.box((long, wide, 0.30), color='#a39a90', bevel=0.05, mat=DECK)
        for y in (-1, 1):
            p.box((long + 0.1, 0.30, 0.44), at=(0, y * (wide / 2 - 0.1), 0.06), color=STEEL, bevel=0.06)
        p.pop()
    p.box((2.6, 1.5, 0.22), at=(4.9, 1.7, 0.42), rot=(0.1, 0.22, 0.5), color='#8f867e', bevel=0.04)


# --- pipes ---

PIPE = '#94918e'


def collar(p, r, at, rot, wide=0.62, color='#7c7e87'):
    if p.light:
        p.lathe([(r * 0.98, -wide / 2), (r + 0.30, -wide / 2), (r + 0.30, wide / 2), (r * 0.98, wide / 2)], at=at, rot=rot, color=color, seg=28, mat=CAST)
        return
    p.lathe([(r * 0.98, -wide / 2), (r + 0.22, -wide / 2), (r + 0.30, -wide / 2 + 0.08), (r + 0.30, wide / 2 - 0.08), (r + 0.22, wide / 2), (r * 0.98, wide / 2)], at=at, rot=rot, color=color, seg=28, mat=CAST)


def big_pipe(p, long, r, open_end=True, joints=(0.30, 0.68, 0.96)):
    """A pipe wide enough to drive through. It rises out of the ground at the origin, bends, and lies along x."""
    lift, bend = r * 0.86, r * 1.35
    path = [(0, 0, -1.2)]
    path += [(bend - bend * cos(a), 0, lift - bend + bend * sin(a)) for a in ((pi / 2 * i / 3 for i in range(4)) if p.light else (pi / 2 * i / 7 for i in range(8)))]
    path.append((long, 0, lift))
    p.tube(path, r, color=PIPE, seg=28, caps=False, mat=CAST)
    if open_end:
        p.push(at=(long, 0, lift), rot=(0, pi / 2, 0))
        p.lathe([(r, 0), (r * 0.88, 0), (r * 0.86, -1.0), (0, -1.1)], color='#4a4d57', seg=28)
        p.pop()
    for t in joints:
        collar(p, r, (bend + (long - bend) * t, 0, lift), (0, pi / 2, 0))
    collar(p, r, (bend * 1.02, 0, lift), (0, pi / 2, 0), 0.5)
    p.lathe([(r * 0.9, -0.3), (r + 0.55, -0.3), (r + 0.50, 0.16), (r + 0.10, 0.24)], color='#85868e', seg=28, mat=CAST)


def elbow(p, r, tall, out):
    """A thin pipe that comes out of the ground and ends in the air, level along x."""
    bend = r * 1.7
    path = [(0, 0, -0.4), (0, 0, tall - bend)] + [(bend - bend * cos(a), 0, tall - bend + bend * sin(a)) for a in ((pi / 2 * i / 3 for i in range(1, 4)) if p.light else (pi / 2 * i / 6 for i in range(1, 7)))] + [(out, 0, tall)]
    p.tube(path, r, color=PIPE, seg=18, caps=False, mat=CAST)
    p.cyl(r * 0.86, 0.06, at=(out - 0.06, 0, tall), rot=(0, pi / 2, 0), color='#24262e', seg=18)
    collar(p, r, (out - 0.18, 0, tall), (0, pi / 2, 0), 0.34)
    collar(p, r, (0, 0, 0.14), (0, 0, 0), 0.30)
    collar(p, r, (0, 0, tall - bend - 0.1), (0, 0, 0), 0.24)


def hoop(p, r, reach):
    """A pipe that comes out of the ground and goes back in, along x."""
    n = 7 if p.light else 14
    path = [(-reach, 0, -0.4)] + [(-reach * cos(pi * i / n), 0, 0.5 + reach * 1.05 * sin(pi * i / n)) for i in range(n + 1)] + [(reach, 0, -0.4)]
    p.tube(path, r, color=PIPE, seg=20, mat=CAST)
    collar(p, r, (0.35, 0, 0.5 + reach * 1.03), (0, pi / 2 + 0.16, 0), 0.42)
    for x in (-reach, reach):
        p.lathe([(r * 0.9, -0.2), (r + 0.34, -0.2), (r + 0.30, 0.20), (r, 0.26)], at=(x, 0, 0), color='#85868e', seg=20, mat=CAST)


# --- towers ---

TOWER, TOWER_DARK, TOWER_PALE = '#9da1a9', '#797d88', '#c1c6ce'


def stand(p, tall=6.0, k=1.0, braces=False):
    """The lower half of all towers: four upright legs on a plinth with heavy shoes, and a slab with a rusty top. `k` makes it sturdier."""
    foot, head = 1.26 * k, 1.10 * k                                 # how far the legs stand out, below and above
    square = lambda r, cut: [(-r, -r + cut), (-r + cut, -r), (r - cut, -r), (r, -r + cut), (r, r - cut), (r - cut, r), (-r + cut, r), (-r, r - cut)]
    if p.light:
        p.walls([(square(foot + 0.30 * k, 0.14 * k), 0.86 * k), (square(foot + 0.50 * k, 0.20 * k), 0.0)], [TOWER_DARK], lid=mix(TOWER_DARK, RUST, 0.18), mat=IRON)
    else:
        p.walls([(square(foot + 0.20 * k, 0.12 * k), 0.92 * k), (square(foot + 0.36 * k, 0.16 * k), 0.70 * k), (square(foot + 0.52 * k, 0.20 * k), 0.0)], [TOWER, TOWER_DARK], lid=mix(TOWER_DARK, RUST, 0.18), bottom=TOWER_DARK, mat=IRON)
    for i in range(4):
        p.push(rot=(0, 0, i * pi / 2))
        p.bar((-foot, -foot, 0.7 * k), (-head, -head, tall - 0.4 * k), 0.44 * k, TOWER, mat=IRON, ends=not p.light)
        if p.light:
            p.pop()
            continue
        p.bar((-foot - 0.10 * k, -foot - 0.10 * k, 0.7 * k), (-head - 0.10 * k, -head - 0.10 * k, tall - 0.4 * k), 0.30 * k, TOWER_PALE, mat=IRON)
        p.push(at=(-foot - 0.10 * k, -foot - 0.10 * k, 0), rot=(0, 0, pi / 4))           # a shoe
        p.prism([(-0.66 * k, 0), (0.40 * k, 0), (0.34 * k, 1.16 * k), (-0.16 * k, 1.16 * k), (-0.50 * k, 0.66 * k)], 0.70 * k, color=TOWER, mat=IRON)
        p.pop()
        if braces:                                                  # thin ones, crossed
            p.bar((-foot, -foot, 1.1 * k), (head, -head, tall - 0.7 * k), 0.10 * k, TOWER_DARK, mat=IRON)
            p.bar((foot, -foot, 1.1 * k), (-head, -head, tall - 0.7 * k), 0.10 * k, TOWER_DARK, mat=IRON)
        p.pop()
    rust = mix(RUST, '#7a5a40', 0.25)
    h = head + 0.44 * k
    if p.light:
        p.walls([(square(h, 0.26 * k), tall + 0.06 * k), (square(h, 0.26 * k), tall - 0.42 * k), (square(h - 0.20 * k, 0.24 * k), tall - 0.62 * k)], [TOWER, TOWER_DARK], lid=mix(rust, TOWER, 0.20), bottom=TOWER_DARK, mat=IRON)
    else:
        p.walls([(square(h - 0.10 * k, 0.24 * k), tall + 0.10 * k), (square(h, 0.26 * k), tall), (square(h, 0.26 * k), tall - 0.42 * k), (square(h - 0.20 * k, 0.24 * k), tall - 0.62 * k)], [mix(rust, TOWER, 0.35), TOWER, TOWER_DARK],
                lid=mix(rust, TOWER, 0.20), bottom=TOWER_DARK, mat=IRON)
    p.box((1.3 * k, 1.3 * k, 0.16 * k), at=(0, 0, tall + 0.14 * k), color=TOWER_DARK, bevel=0.04 * k, mat=IRON)
    return tall + 0.20 * k


def lattice(p, foot, head, low, high, levels, thick=0.15, color=STEEL):
    """Four bars with crosses between them; in the game half as many, and zigzags."""
    levels = max(2, round(levels / 2)) if p.light else levels
    corner = lambda t, i: Vector((((-1, 1, 1, -1)[i % 4]) * (foot + (head - foot) * t), ((-1, -1, 1, 1)[i % 4]) * (foot + (head - foot) * t), low + (high - low) * t))
    for i in range(4):
        p.bar(corner(0, i), corner(1, i), thick * 1.5, color, ends=False, mat=IRON)
        for n in range(levels):
            a, b = n / levels, (n + 1) / levels
            if p.light:
                p.bar(corner(a, i + n % 2), corner(b, i + 1 - n % 2), max(0.10, thick * 0.8), color, ends=False, mat=IRON)
                continue
            p.bar(corner(a, i), corner(b, i + 1), thick * 0.72, color, ends=False, mat=IRON)
            p.bar(corner(a, i + 1), corner(b, i), thick * 0.72, color, ends=False, mat=IRON)
            p.bar(corner(b, i), corner(b, i + 1), thick * 0.72, color, ends=False, mat=IRON)


def lamps(p, wide=5.3, tall=3.0, across=6, up=3, both=False):
    """A board full of lamps that looks along -y."""
    p.box((wide, 0.62, tall), color='#6d7681', bevel=0.10, mat=IRON)
    p.box((wide + 0.18, 0.40, tall + 0.18), color='#59616c', bevel=0.08, mat=IRON)
    dx, dz = (wide - 0.30) / across, (tall - 0.26) / up
    corners = 8 if p.light else 12
    for side in ((-1, 1) if both else (-1,)):
        for i in range(across):
            for j in range(up):
                x, z = (i - (across - 1) / 2) * dx, (j - (up - 1) / 2) * dz
                soft = lambda v: (1 if v > 0 else -1) * abs(v) ** 0.55              # a circle on its way to a square
                ring = [(x + dx * 0.38 * soft(cos(a)), side * 0.325, z + dz * 0.40 * soft(sin(a))) for a in (2 * pi / corners * (n + 0.5) for n in range(corners))]
                p.plate(ring if side < 0 else ring[::-1], color=LAMP, mat=GLOW)
    if not both:                                                   # from behind one sees fifteen boxes of steel
        for i in range(5):
            for j in range(0 if p.light else 3):
                p.box((wide / 5 - 0.12, 0.34, tall / 3 - 0.12), at=((i - 2) * wide / 5, 0.40, (j - 1) * tall / 3), color='#66707e', bevel=0.09, mat=IRON)
            if p.light:
                p.box((wide / 5 - 0.16, 0.34, tall - 0.2), at=((i - 2) * wide / 5, 0.40, 0), color='#66707e', mat=IRON, hide=('front', 'bottom'))


def floodlight(p, tall, tilt=-12.0, both=False, k=1.0):
    """A stand and, high above it, a board of lamps; `tall` is where the board ends. Returns the mast between them: from which height to
    which."""
    top = stand(p, tall=tall * (0.39 if k < 1.2 else 0.43), k=k, braces=True)
    board = 3.0 * (1 + (k - 1) * 0.35)
    neck = tall - board + 0.4
    p.box((1.4 * k, 0.5, 0.5), at=(0, 0, neck - 0.1), color=TOWER_DARK, bevel=0.05, mat=IRON)
    p.push(at=(0, -0.15, tall - board / 2), rot=(radians(-tilt), 0, 0))
    lamps(p, 5.3 * board / 3.0, board, both=both)
    p.pop()
    return top - 0.1, neck


def light_mast(p, low, high, k=1.0):
    lattice(p, 0.66 * k, 0.48 * k, low, high, max(4, round((high - low) / 1.35)), 0.12 * k, color=TOWER_PALE)


def bowl(p, r):
    """A dish that looks along +z: with a rod on three thin legs and a red light. Its joint is at the origin."""
    p.push(at=(0, 0, 0.62))
    if p.light:
        p.lathe([(0.0, 0.0), (r * 0.50, r * 0.08), (r, r * 0.38), (r * 0.98, r * 0.30), (r * 0.42, -r * 0.07), (0, -r * 0.13)], seg=36, colors=['#bcc2c9', '#d6dbdf', '#f3f5f6', '#858a94', '#747984'], mat=IRON)
        for a in (0.4, 2.5, 4.6):
            p.bar((r * 0.62 * cos(a), r * 0.62 * sin(a), r * 0.13), (0, 0, r * 0.90), 0.09, '#8d929b', mat=IRON, ends=False)
    else:
        p.lathe([(0.0, 0.0), (r * 0.42, r * 0.055), (r * 0.76, r * 0.19), (r, r * 0.38), (r + 0.07, r * 0.36), (r * 0.80, r * 0.10), (r * 0.42, -r * 0.07), (0, -r * 0.13)], color='#dfe2e6', seg=36,
                colors=['#b4bac2', '#c3c9cf', '#d6dbdf', '#f3f5f6', '#8f949e', '#7d828c', '#747984'], mat=IRON)
    p.hush()
    for i in range(8):                                             # ribs in it, as faint as seams
        a = 2 * pi * i / 8
        at = lambda q, z: (r * q * cos(a), r * q * sin(a), r * z + 0.012)
        p.bar(at(0.14, 0.02), at(0.44, 0.065), 0.035, '#c3c8ce', mat=IRON)
        p.bar(at(0.44, 0.065), at(0.96, 0.36), 0.035, '#c3c8ce', mat=IRON)
    for a in (0.4, 2.5, 4.6):
        p.bar((r * 0.50 * cos(a), r * 0.50 * sin(a), r * 0.09), (0, 0, r * 0.90), 0.045, '#8d929b', mat=IRON)
    p.hush(False)
    p.bar((0, 0, r * 0.02), (0, 0, r * 1.10), 0.10, STEEL_DARK, mat=IRON)
    p.cyl(0.14, 0.36, at=(0, 0, r * 0.98), color=STEEL_PALE, seg=10, mat=IRON)
    p.ball(0.17, at=(0, 0, r * 1.16), color=ALARM, seg=(10, 6), mat=GLOW)
    p.cyl(0.42, 0.7, at=(0, 0, -r * 0.10 - 0.25), color=STEEL_DARK, seg=12, mat=IRON)
    p.pop()


def dish_tower(p, tall, r=2.05, k=1.0):
    """What a dish stands on; `tall` is where the dish ends. Returns how high its joint is."""
    top = stand(p, tall=min(6.2, tall * 0.54), k=k)
    joint = tall - r * 0.95
    p.cyl(0.74, 0.30, at=(0, 0, top + 0.12), color=TOWER_DARK, seg=16, mat=IRON)
    p.cyl(0.46, joint - top, at=(0, 0, (joint + top) / 2), r2=0.40, color=TOWER, seg=14, mat=IRON)
    p.cyl(0.62, 0.24, at=(0, 0, (joint + top) / 2), color=TOWER_PALE, seg=14, mat=IRON)
    p.ball(0.52, at=(0, 0, joint), color=TOWER_DARK, seg=(12, 8), mat=IRON)
    return joint


def twin_tower(p, tall):
    """A pole with a red light on top, for two small dishes."""
    top = stand(p, tall=min(6.2, tall * 0.46), k=1.0)
    p.cyl(0.40, 1.9, at=(0, 0, top + 0.95), r2=0.34, color=TOWER, seg=12, mat=IRON)
    p.cyl(0.55, 0.3, at=(0, 0, top + 0.1), color=TOWER_DARK, seg=12, mat=IRON)
    p.cyl(0.17, tall - top - 2.4, at=(0, 0, top + 1.9 + (tall - top - 2.4) / 2), color=TOWER_DARK, seg=10, mat=IRON)
    for a in (0.0, 2.1, 4.2):
        p.bar((0.45 * cos(a), 0.45 * sin(a), tall - 2.6), (0, 0, tall - 0.4), 0.08, TOWER, mat=IRON)
    p.cyl(0.05, 1.0, at=(0, 0, tall - 0.5), color=STEEL, seg=6, mat=IRON)
    p.ball(0.17, at=(0, 0, tall), color=ALARM, seg=(10, 6), mat=GLOW)
    return top


def twin_heads(p):
    """Two small dishes at the sides of a pole, looking along -y."""
    for x, z, r, turn in ((-0.88, 3.0, 0.85, 1), (0.95, 4.7, 0.92, -1)):
        p.push(at=(x, -0.30, z), rot=(0, 0, radians(20 * turn)))
        p.bar((0, 0.25, 0), (-x, 0.35, 0), 0.16, STEEL_DARK, mat=IRON)
        p.push(rot=(pi / 2, 0, 0))
        p.lathe([(0.0, 0.10), (r * 0.6, 0.12), (r * 0.94, 0.22), (r, 0.16), (r * 0.8, -0.04), (0, -0.12)], seg=20, colors=['#c0c6ce', '#d3d8dd', '#eef1f3', '#9aa0a9', '#7f858f'], mat=IRON)
        p.pop()
        p.pop()


def pole_tower(p, tall):
    """A slim pole with a red light."""
    top = stand(p, tall=min(6.0, tall * 0.56), k=0.9)
    p.cyl(0.40, 1.5, at=(0, 0, top + 0.75), r2=0.30, color=STEEL, seg=12, mat=IRON)
    p.cyl(0.52, 0.3, at=(0, 0, top + 1.5), color=STEEL_DARK, seg=12, mat=IRON)
    p.cyl(0.22, 1.4, at=(0, 0, top + 2.3), r2=0.16, color=STEEL_PALE, seg=10, mat=IRON)
    p.cyl(0.06, tall - top - 3.0, at=(0, 0, (tall + top + 3.0) / 2), color=STEEL, seg=6, mat=IRON)
    p.ball(0.17, at=(0, 0, tall), color=ALARM, seg=(10, 6), mat=GLOW)


def chimney_tower(p, tall):
    """It smokes."""
    top = stand(p, tall=tall - 1.9, k=0.95)
    for x, y in ((-0.45, -0.3), (0.4, -0.35), (0.0, 0.45)):
        p.cyl(0.26, 1.7, at=(x, y, top + 0.75), color=STEEL, seg=10, mat=IRON)
        p.cyl(0.32, 0.22, at=(x, y, top + 1.55), color=STEEL_DARK, seg=10, mat=IRON)
    p.box((0.9, 0.9, 0.5), at=(0, 0, top + 0.2), color=TOWER_DARK, bevel=0.08, mat=IRON)


def radio_mast(p, tall):
    """A tall lattice with flat antennas at two heights."""
    lattice(p, 1.35, 0.42, 0.0, tall * 0.80, 9, 0.12, color='#9398a2')
    for i in range(4):
        x, y = (-1.35, 1.35, 1.35, -1.35)[i], (-1.35, -1.35, 1.35, 1.35)[i]
        p.box((0.7, 0.7, 0.3), at=(x, y, 0.15), color=CONCRETE, bevel=0.05, mat=IRON)
    p.cyl(0.13, tall * 0.18, at=(0, 0, tall * 0.88), color=STEEL, seg=8, mat=IRON)
    p.cyl(0.05, tall * 0.10, at=(0, 0, tall * 0.96), color=STEEL, seg=6, mat=IRON)
    p.box((0.34, 0.34, 0.55), at=(0, 0, tall * 0.925), color='#e06a4a', bevel=0.05, mat=IRON)
    for z, turn, size in ((0.52, 0.3, 1.0), (0.54, 0.5, 1.0), (0.70, 0.2, 0.85), (0.72, 0.75, 0.85), (0.57, 0.0, 1.0), (0.73, 0.5, 0.8)):
        a = turn * 2 * pi
        p.push(at=(0, 0, tall * z), rot=(0, 0, a))
        p.bar((0, -0.4, 0), (0, -1.05, 0), 0.10, STEEL_DARK, mat=IRON)
        p.box((0.62 * size, 0.30, 1.75 * size), at=(0, -1.15, 0), color='#d3d8de', bevel=0.12, seg=2, mat=IRON)
        p.pop()


# --- things from a kitchen ---

ENAMEL = '#e4ebef'


def fridge(p, wide=4.1, deep=3.3, tall=5.2):
    """Two doors, looking along -y, with handles at their left."""
    front = -deep / 2
    p.box((wide, deep - 0.35, tall), at=(0, 0.17, tall / 2), color=mix(ENAMEL, '#a9bccb', 0.35), bevel=0.22, seg=3, mat=WHITE)
    split = tall * 0.60
    for low, high in ((0.12, split - 0.05), (split + 0.05, tall - 0.02)):
        p.box((wide + 0.02, 0.50, high - low), at=(0, front + 0.20, (low + high) / 2), color=ENAMEL, bevel=0.16, seg=3, mat=WHITE)
    p.box((wide - 0.2, 0.3, 0.16), at=(0, front + 0.30, split), color='#3a4450')
    for low, high in ((split - 1.75, split - 0.45), (split + 0.40, split + 1.25)):
        x = -wide / 2 + 0.55
        p.box((0.20, 0.16, high - low), at=(x, front - 0.26, (low + high) / 2), color='#9fb0be', bevel=0.05, seg=2)
        for z in (low + 0.12, high - 0.12):
            p.box((0.24, 0.30, 0.20), at=(x, front - 0.12, z), color='#6d7c8a', bevel=0.04)
    for z in (split + 0.12, split - 0.14, 0.30):
        p.box((0.26, 0.22, 0.20), at=(-wide / 2 + 0.16, front - 0.04, z), color='#6d7c8a', bevel=0.04)
    p.box((0.42, 0.06, 0.40), at=(wide / 2 - 0.75, front - 0.06, split - 0.55), color='#c9a45e', bevel=0.03)
    p.box((0.22, 0.06, 0.22), at=(wide / 2 - 0.70, front - 0.09, split - 0.58), color='#7b8b98')
    back = deep / 2                                                # behind: a grid of thin pipes over a dark hollow, and the motor below
    p.box((wide * 0.80, 0.06, tall * 0.62), at=(0, back + 0.0, tall * 0.60), color='#8ea0b0', bevel=0.02)
    for i in range(5 if p.light else 9):
        p.box((wide * 0.74, 0.13 if p.light else 0.10, 0.13 if p.light else 0.09), at=(0, back + 0.05, tall * (0.33 + (0.13 if p.light else 0.068) * i)), color='#4c5866', hide=('front', 'left', 'right'))
    for x in (-0.3, 0.0, 0.3):
        p.box((0.08, 0.14, tall * 0.60), at=(x * wide, back + 0.06, tall * 0.60), color='#5d6a78')
    p.box((wide * 0.72, 0.12, tall * 0.17), at=(0, back + 0.0, tall * 0.13), color='#3a444f', bevel=0.03)
    p.cyl(0.36, 0.5, at=(-wide * 0.15, back + 0.05, tall * 0.12), color='#59636e', seg=14)
    for x, z, w, h in ((-0.5, 0.35, 0.8, 0.10), (0.9, 0.55, 0.5, 0.07), (1.4, 2.6, 0.12, 0.5)):       # scuffs
        p.plate([(x - w / 2, front - 0.056, z), (x + w / 2, front - 0.056, z), (x + w / 2, front - 0.056, z + h), (x - w / 2, front - 0.056, z + h * 1.4)], color='#b7c4cd', quiet=True)


def washer(p, wide=3.7, deep=3.7, tall=4.7, second=False):
    """A washing machine: its round door looks along -y. `second`: another door in its left side, as the picture has it."""
    front, z = -deep / 2, tall * 0.40
    p.box((wide, deep, tall), at=(0, 0, tall / 2), color=ENAMEL, bevel=0.20, seg=3, mat=WHITE)
    p.box((wide - 0.35, 0.10, tall * 0.17), at=(0, front - 0.02, tall * 0.875), color=mix(ENAMEL, '#aebfcc', 0.5), bevel=0.04)
    p.box((0.62, 0.12, 0.44), at=(-wide * 0.36, front - 0.05, tall * 0.875), color='#f3f6f8', bevel=0.04)
    p.box((0.28, 0.14, 0.18), at=(-wide * 0.36, front - 0.06, tall * 0.875), color='#8797a5')
    for x, lit in ((0.02, '#5cc6e6'), (0.30, '#4e6a86')):
        p.box((0.92, 0.12, 0.42), at=(x * wide, front - 0.05, tall * 0.875), color='#33404e', bevel=0.08)
        p.box((0.60, 0.14, 0.20), at=(x * wide, front - 0.06, tall * 0.875), color=lit, bevel=0.03, mat=GLOW if lit == '#5cc6e6' else SOLID)

    def door(r):
        p.torus(r, 0.20, color='#f0f4f6', seg=(36, 10), mat=WHITE)
        if not p.light:
            p.torus(r * 0.82, 0.13, at=(0, 0, 0.06), color='#8d9ba8', seg=(36, 8))
        p.lathe([(r * 0.80, 0.02), (r * 0.62, -0.05), (0, -0.09)], at=(0, 0, 0.05), color='#33455c', seg=36)
        p.plate([(-r * 0.45, r * 0.10, 0.02), (-r * 0.05, r * 0.52, 0.02), (-r * 0.18, r * 0.62, 0.02), (-r * 0.58, r * 0.28, 0.02)][::-1], color='#a9c4d8', quiet=True)

    p.push(at=(0, front - 0.06, z), rot=(pi / 2, 0, 0))
    door(wide * 0.31)
    p.pop()
    if second:
        p.push(at=(-wide / 2 - 0.06, 0, z), rot=(pi / 2, 0, -pi / 2))
        door(wide * 0.30)
        p.pop()
    p.box((0.36, 0.08, 0.30), at=(wide * 0.36, front - 0.03, tall * 0.08), color='#8fa0ae', bevel=0.03)
    back = deep / 2                                                # behind: a plate with screws, slits for air, and two hoses
    p.box((wide * 0.78, 0.06, tall * 0.62), at=(0, back + 0.01, tall * 0.44), color='#b4c1cc', bevel=0.02)
    for i in range(0 if p.light else 6):
        p.box((wide * 0.34, 0.08, 0.10), at=(-wide * 0.14, back + 0.03, tall * (0.56 + 0.03 * i)), color='#5a6876')
    for x in () if p.light else (-0.35, 0.35):
        for z in (0.17, 0.44, 0.71):
            p.cyl(0.07, 0.08, at=(x * wide, back + 0.04, tall * z), rot=(pi / 2, 0, 0), color='#7b8895', seg=8)
    for x, r in ((0.16, 0.11), (0.27, 0.15)):
        p.cyl(r * 1.5, 0.16, at=(x * wide, back + 0.06, tall * 0.84), rot=(pi / 2, 0, 0), color='#7b8895', seg=12)
        p.tube([(x * wide, back + 0.05, tall * 0.84), (x * wide, back + 0.36, tall * 0.80), (x * wide + 0.1, back + 0.40, tall * 0.55), (x * wide - 0.05, back + 0.30, tall * 0.22), (x * wide, back + 0.05, tall * 0.12)], r, color='#4d5864', seg=8)
    for y in (-0.30, 0.02, 0.30):                                  # grooves in the other side
        p.box((0.06, 0.10, tall * 0.66), at=(wide / 2 + 0.005, y * deep, tall * 0.47), color=mix(ENAMEL, '#8fa0ae', 0.45))
    for x, h, w in ((-0.6, 0.42, 0.9), (0.5, 0.30, 0.7)):
        p.plate([(x - w / 2, front - 0.012, h), (x + w / 2, front - 0.012, h - 0.05), (x + w / 3, front - 0.012, h + 0.16), (x - w / 3, front - 0.012, h + 0.13)], color='#b49a84', quiet=True)


# --- odds and ends ---

def tyre(p, at=(0, 0, 0), rot=(0, 0, 0), r=0.95):
    p.push(at=at, rot=rot)
    p.lathe([(r * 0.52, -0.30), (r * 0.90, -0.34), (r, -0.22), (r, 0.22), (r * 0.90, 0.34), (r * 0.52, 0.30), (r * 0.48, 0.0), (r * 0.52, -0.30)], color='#4b4d57', seg=24,
            colors=['#54565f', '#4a4c55', '#43454e', '#4a4c55', '#5d5f69', '#30323a', '#2a2c34'])
    p.pop()


def car_wreck(p):
    """Something that drove once."""
    body, dark = '#a39489', '#6d625e'
    p.box((4.3, 1.5, 0.45), at=(0, 0, 0.62), color=dark, bevel=0.12)
    p.box((1.9, 1.7, 0.85), at=(-1.25, 0, 1.02), color=body, bevel=0.28, seg=3)
    p.box((1.5, 1.6, 0.75), at=(0.45, 0, 1.00), color=mix(body, '#c9beb4', 0.4), bevel=0.24, seg=3)
    p.box((1.2, 1.3, 0.8), at=(-1.45, 0, 1.55), rot=(0, 0.12, 0), color=mix(body, dark, 0.3), bevel=0.26, seg=3)
    p.box((1.3, 1.4, 0.9), at=(1.55, 0, 1.18), rot=(0, 0.30, 0), color=body, bevel=0.30, seg=3)
    p.box((0.9, 1.5, 0.35), at=(2.25, 0, 0.72), rot=(0, 0.5, 0), color=dark, bevel=0.12, seg=2)
    p.box((0.22, 1.64, 1.05), at=(0.95, 0, 1.25), rot=(0, 0.22, 0), color='#3b3a40', bevel=0.05)
    for y in (-0.72, 0.72):
        tyre(p, (1.35, y, 0.52), (pi / 2, 0, 0), 0.55)
        tyre(p, (-1.45, y, 0.50), (pi / 2, 0, 0), 0.52)


def booth(p, tall=2.5):
    """A post with a light in it."""
    p.box((1.05, 0.90, tall), at=(0, 0, tall / 2), color='#64748a', bevel=0.10, seg=2)
    p.box((0.34, 0.06, tall * 0.52), at=(0, -0.46, tall * 0.46), color='#dff6ff', mat=GLOW)
    p.box((0.75, 0.10, 0.22), at=(0, -0.45, tall * 0.86), color='#454f60')


def low_wall(p, dice, pieces=2, long=3.2, color='#6f717c'):
    """Broken concrete with teeth."""
    for i in range(pieces):
        x = (i - (pieces - 1) / 2) * long
        p.prism([(-long / 2 + 0.05, 0), (long / 2 - 0.05, 0), (long / 2 - 0.05, dice.uniform(1.0, 1.9)), (long * 0.2, dice.uniform(1.1, 1.8)), (0, dice.uniform(1.0, 1.4)), (-long * 0.25, dice.uniform(1.3, 1.9)), (-long / 2 + 0.05, dice.uniform(1.0, 1.7))],
                0.62, at=(x, 0, 0), color=mix(color, '#b4b2b4', dice.uniform(0, 0.35)))


def table(p):
    """A slab on thin legs beside a box."""
    p.box((1.9, 1.7, 2.5), at=(-0.7, 0.2, 1.25), color='#59636b', bevel=0.06)
    p.box((1.0, 1.1, 1.3), at=(0.55, -0.3, 0.65), color='#4a5058', bevel=0.05)
    p.cyl(0.85, 0.12, at=(1.35, -0.6, 1.35), color='#a59d93', seg=14)
    for a in (0.3, 2.2, 4.0):
        p.bar((1.35 + 0.5 * cos(a), -0.6 + 0.5 * sin(a), 0), (1.35 + 0.25 * cos(a), -0.6 + 0.25 * sin(a), 1.3), 0.08, '#4d4640')


def brazier(p):
    """A trough of old iron around the fire."""
    for i in range(12):
        a = 2 * pi * i / 12
        p.box((0.75, 0.28, 0.55), at=(1.5 * cos(a), 1.0 * sin(a), 0.22), rot=(0, 0, a + pi / 2), color='#6f6660', bevel=0.05)
