"""What stands on the ice. Every builder adds its shapes to a Part around the origin: x to the right, y to the back, z up, the ground at
z = 0. Boxes, barrels and lattices come from the lava island (tools/arena/mix/gear.py). How much room a thing takes is in data/arenas.json,
and up to the height of a car it may not look bigger or smaller than that."""

from math import atan2, cos, hypot, pi, radians, sin

import gear
from kit import mix
from look import DECK, ENAMEL as WHITE, FLAT, GLOW, IRON, SOLID

STEEL, STEEL_DARK, STEEL_PALE = '#6d7c8a', '#4a5765', '#93a3b0'
ROAD, ROAD_DARK = '#7b7f80', '#595e62'
AMBER, BRASS, SHOE = '#ffb937', '#c2923d', '#8a5f41'
CYAN, PALE_CYAN = '#5ff0ff', '#a5f6ff'
CONCRETE = '#a7acb1'
GOLD = '#d9a93f'
TEAL = dict(frame='#7796a3', panel='#4a6470')
RUSTY = dict(frame='#cf7a45', panel='#96532f')
WOOD = dict(frame='#ab7a49', panel='#7b5637')
OLIVE = dict(frame='#8a9a7c', panel='#5b6b58')
GREEN = dict(frame='#6fa08c', panel='#44695c')
VIOLET = dict(frame='#8d7fc0', panel='#5e5591')
SLATE = dict(frame='#7d8b98', panel='#525f6c')


# --- boxes ---

def crossed(p, wide, tall, face, z, turn, color=GOLD, thick=0.13, plaque=True, x=0.0):
    """A cross of brass bands over one side of a box, with a plaque in the middle; `x` is how far that is from the middle of the side."""
    p.push(at=(0, 0, z), rot=(0, 0, turn)).push(at=(x, 0, 0))
    for way in (-1, 1):
        p.bar((-wide * way, -face, -tall), (wide * way, -face, tall), thick, color, ends=not p.light)
    if plaque:
        k = 0.24 * min(wide, tall) + 0.12
        p.box((2 * k, 0.12, 2 * k), at=(0, -face - 0.05, 0), color=color, bevel=0.06, hide=('back',))
        p.box((1.25 * k, 0.12, 1.25 * k), at=(0, -face - 0.08, 0), color='#c3d3da', bevel=0.04, hide=('back',))
    p.pop().pop()


def strongbox(p, long, wide, tall, colors=TEAL, bands=(), crosses=True, caps=GOLD, lid=True):
    """A box of steel with brass corners. The bands go around it, across x."""
    p.push(at=(0, 0, tall / 2))
    k = min(long, wide, tall)
    p.framed((long, wide, tall), (colors['frame'], colors['panel']), frame=0.12 * k, cut=0.05 * k, deep=0.028 * k)
    p.pop()
    if lid:
        p.box((long * 0.62, wide * 0.62, 0.10), at=(0, 0, tall - 0.03), color=mix(colors['frame'], colors['panel'], 0.5), bevel=0.05, hide=('bottom',))
        p.box((long * 0.30, wide * 0.30, 0.12), at=(0, 0, tall + 0.01), color=colors['frame'], bevel=0.05, hide=('bottom',))
    for x in bands:
        p.box((0.20, wide + 0.10, 0.10), at=(x * long / 2, 0, tall + 0.01), color=mix(caps or GOLD, colors['frame'], 0.25), bevel=0.03, hide=('bottom',))
        for side in (-1, 1):
            p.box((0.20, 0.10, tall), at=(x * long / 2, side * (wide / 2 + 0.01), tall / 2), color=mix(caps or GOLD, colors['frame'], 0.25), bevel=0.03, hide=('front' if side > 0 else 'back',))
    if crosses:
        up, rim = tall * 0.5 - 0.13 * k, 0.12 * k + 0.05
        for turn in (pi / 2, -pi / 2):
            crossed(p, wide / 2 - rim, up, long / 2 - 0.05, tall / 2, turn, caps or GOLD, 0.04 * k)
        ends = [-1.0, *bands, 1.0]
        for a, b in zip(ends, ends[1:]):                                          # along the sides one between every two bands, if there is room
            half = (b - a) * long / 4 - rim
            if half > 0.42 * up:
                for turn in (0, pi):
                    crossed(p, half, up, wide / 2 - 0.05, tall / 2, turn, caps or GOLD, 0.04 * k, x=(a + b) * long / 4 * (1 if turn == 0 else -1))
    if caps:
        gear.bolts(p, (long, wide, tall), 0.075 * k, caps)


def crate(p, size, colors=WOOD, tall=None, caps=None, cross=True, lid=None):
    gear.crate(p, size, **colors, caps=caps, tall=tall, cross=cross, lid=lid)


def boxes(*parts):
    """Several crates: (how it is built, x, y, z, turn in degrees)."""
    def build(p):
        for make, x, y, z, turn in parts:
            p.push(at=(x, y, z), rot=(0, 0, radians(turn)))
            make(p)
            p.pop()
    return build


def flight(p, size, tall, colors=TEAL):
    """A flat case with ribs, as they lie in the corners of the ring."""
    strongbox(p, size, size, tall, colors, crosses=False)
    for side in range(4):
        p.push(rot=(0, 0, side * pi / 2))
        p.box((size * 0.52, 0.10, tall * 0.42), at=(0, -size / 2 + 0.0, tall * 0.5), color=mix(colors['panel'], GOLD, 0.45), bevel=0.05, hide=('back',))
        p.pop()


def barrel(p):
    gear.barrel(p, '#8a7c52', 1.35, 0.62)
    p.cyl(0.20, 0.10, at=(0.2, 0.1, 1.36), color=GOLD, seg=8)


def device(p):
    """A little machine with a handle and screens on its sides."""
    p.box((1.62, 1.42, 0.20), at=(0, 0, 0.10), color='#5a646c', bevel=0.05)
    p.box((1.50, 1.30, 1.10), at=(0, 0, 0.72), color='#8d989f', bevel=0.12)
    p.box((0.95, 0.85, 0.30), at=(0, 0, 1.40), color='#6b767e', bevel=0.10)
    p.cyl(0.32, 0.26, at=(0, 0, 1.62), color='#a9b3b9', seg=12)
    for side in range(4):
        p.push(rot=(0, 0, side * pi / 2))
        p.lamp((0.62, 0.08, 0.56), '#8fd8ee', at=(0, -0.66 if side % 2 == 0 else -0.76, 0.72))
        p.pop()
    p.torus(0.52, 0.06, at=(0, 0, 1.35), rot=(pi / 2, 0, 0), color='#4a545c')


# --- barriers ---

FACE = atan2(0.10, 1.03)                          # how far the side of a barrier leans, above its foot
PROFILE = [(-0.60, 0), (0.60, 0), (0.60, 0.28), (0.34, 0.60), (0.24, 1.58), (0.18, 1.65), (-0.18, 1.65), (-0.24, 1.58), (-0.34, 0.60), (-0.60, 0.28)]


def barrier(p, wide, dice, kind=''):
    """Road barriers side by side, together `wide`: bare concrete, or with a screen on both sides that shows arrows, bars or a warning."""
    count = max(1, round(wide / 4.0))
    long = wide / count
    for i in range(count):
        color = mix(CONCRETE, '#8c8780', dice.uniform(0, 0.5))
        p.push(at=((i - (count - 1) / 2) * long, 0, 0), rot=(0, 0, radians(dice.uniform(-0.8, 0.8))))
        outline = PROFILE if not p.light else [PROFILE[k] for k in (0, 1, 2, 3, 4, 7, 8, 9)]
        p.prism(outline, long - 0.08, rot=(0, 0, pi / 2), color=color)
        for x in (-0.34, 0.34):
            p.box((0.30, 0.42, 0.12), at=(x * long, 0, 1.63), color=mix(color, '#3d444b', 0.55), bevel=0.03, hide=('bottom',))
        for side in (-1, 1):
            p.push(rot=(0, 0, 0 if side < 0 else pi))
            for x in () if p.light else (-0.30, 0.30):                          # rust where forks have lifted it
                p.box((0.50, 0.06, 0.16), at=(x * long + dice.uniform(-0.2, 0.2), -0.60, 0.10), color='#3b4046')
                p.plate([(x * long - 0.12, -0.606, 0.05), (x * long + 0.16, -0.606, 0.05), (x * long + 0.12, -0.606, 0.16), (x * long - 0.10, -0.606, 0.18)], color='#a8683c', quiet=True)
            if kind:
                p.push(at=(0, -0.29, 1.09), rot=(-FACE, 0, 0))
                screen(p, long - 0.55, 0.84, kind)
                p.pop()
            p.pop()
        p.pop()


def screen(p, wide, tall, kind):
    """A dark board that lies on a wall and looks along -y, and what shines on it."""
    back, edge = {'arrows': ('#33444f', '#59666f'), 'screen': ('#35525f', '#59666f'), 'mark': ('#5a3f63', '#56506b')}[kind]
    p.box((wide, 0.07, tall), at=(0, 0, 0), color=edge, bevel=0.03, hide=('back',))
    p.box((wide - 0.16, 0.05, tall - 0.14), at=(0, -0.03, 0), color=back, hide=('back',))
    y = -0.062
    if kind == 'arrows':
        count = max(3, round(wide / 1.15))
        for i in range(count):
            x, a, b, h = (i - (count - 1) / 2) * wide * 0.86 / count, 0.15, 0.20, tall * 0.33
            for s in (-1, 1):
                ring = [(x + a, y, 0), (x + a - b, y, 0), (x - a - b, y, s * h), (x - a, y, s * h)]
                p.plate(ring if s < 0 else ring[::-1], color=CYAN, mat=GLOW, quiet=True)
    elif kind == 'screen':
        for x, w, h, z in ((-0.33, 0.16, 0.60, 0.05), (-0.12, 0.10, 0.74, 0.0), (0.06, 0.12, 0.52, 0.10), (0.28, 0.24, 0.68, -0.02)):
            p.plate([((x - w / 2) * wide, y, (z - h / 2) * tall), ((x + w / 2) * wide, y, (z - h / 2) * tall), ((x + w / 2) * wide, y, (z + h / 2) * tall), ((x - w / 2) * wide, y, (z + h / 2) * tall)],
                    color=CYAN if h > 0.6 else PALE_CYAN, mat=GLOW, quiet=True)
    else:
        for way in (-1, 1):
            a, b = (-0.42 * way, -0.28), (0.42 * way, 0.28)
            dx, dz = b[0] - a[0], b[1] - a[1]
            n = 0.06 / hypot(dx, dz)
            ring = [(a[0] + dz * n, y, a[1] - dx * n), (b[0] + dz * n, y, b[1] - dx * n), (b[0] - dz * n, y, b[1] + dx * n), (a[0] - dz * n, y, a[1] + dx * n)]
            p.plate(ring if way > 0 else ring, color='#ff8fd0' if way > 0 else '#ffd3ec', mat=GLOW, quiet=True)


# --- ways up ---

def road(p, long, wide, dice, marks=(), curb=True, size=1.0):
    """One stretch of road along x around the origin, its top at z = 0: worn plates between beams of steel, and what is left of the rails, too low to
    hold a car. `marks` are chevrons of light: (x, which way)."""
    half, side = long / 2, wide / 2
    count = max(1, round(long / 3.4))
    for i in range(count):
        w = long / count
        p.box((w - 0.03, wide - 0.62, 0.18), at=(-half + w * (i + 0.5), 0, -0.09), color=mix(mix(ROAD, ROAD_DARK, dice.uniform(0, 1.0)), '#8a7763', dice.uniform(0, 0.30)), mat=DECK, hide=('left', 'right', 'front', 'back'))
    for y in (-1, 1):
        p.box((long, 0.32, 0.34), at=(0, y * (side - 0.16), -0.15), color=STEEL, bevel=0.05, mat=IRON)
        p.box((long, 0.22, 0.34), at=(0, y * (side - 0.17), -0.45), color=STEEL_DARK, bevel=0.03, mat=IRON)
        if curb:
            pieces = max(1, round(long / 2.6))
            for i in range(pieces):
                w = long / pieces
                p.box((w * 0.76, 0.20, 0.24), at=(-half + w * (i + 0.5), y * (side - 0.15), 0.12), color=BRASS, bevel=0.07, hide=('bottom',))
    for x, way in marks:
        gear.chevron(p, x, 0, 0.022, way, size, 0.34, CYAN)


def cheeks(p, run, wide, top, thick=0.6):
    """What closes a slope below: a plate on each side and one in front, so that nobody drives in. The slope falls along +x from x = 0."""
    for y in (-1, 1):
        ring = [(0, 0), (run * (1 - 0.35 / top), 0), (0, top - thick + 0.05)]
        p.prism(ring, 0.14, at=(0, y * (wide / 2 - 0.24), 0), color=mix(STEEL_DARK, '#2c343d', 0.35), mat=IRON)
        for t in () if p.light else (0.22, 0.46):
            p.bar((run * t, y * (wide / 2 - 0.12), 0.05), (run * t, y * (wide / 2 - 0.12), (top - thick) * (1 - t)), 0.16, STEEL_DARK, mat=IRON)
    p.box((0.16, wide - 0.5, top - thick + 0.1), at=(0.08, 0, (top - thick) / 2), color=mix(STEEL_DARK, '#2c343d', 0.35), mat=IRON)


def leg(p, x, y, tall, thick=0.62):
    """A post with a shoe that has seen salt."""
    p.box((thick, thick, tall), at=(x, y, tall / 2), color=STEEL_DARK, bevel=0.06, mat=IRON)
    p.box((thick + 0.22, thick + 0.22, 0.46), at=(x, y, 0.23), color=SHOE, bevel=0.06, mat=IRON)
    p.box((thick + 0.20, thick + 0.20, 0.34), at=(x, y, tall - 0.17), color=STEEL, bevel=0.05, mat=IRON)


def bridge(p, shape, run, dice, marks=3):
    """Up, over and down along x, with arrows on the far slope."""
    flat, wide, top = shape['length'] / 2, shape['width'], shape['height']
    slope, lean = hypot(run, top), atan2(top, run)
    for side in (-1, 1):
        p.push(at=(side * (flat + run / 2), 0, top / 2), rot=(0, lean * side, 0))
        signs = [((i - (marks - 1) / 2) * slope * 0.80 / marks, -1) for i in range(marks)] if side > 0 else []
        road(p, slope + 0.06, wide, dice, signs, size=wide / 5.4)
        p.pop()
        p.push(at=(side * flat, 0, 0), rot=(0, 0, 0 if side > 0 else pi))
        cheeks(p, run, wide, top, shape['thick'] + 0.1)
        p.pop()
        for y in (-1, 1):
            leg(p, side * (flat + 0.25), y * (wide / 2 - 0.42), top - 0.55, 0.62)
        if not p.light:
            p.bar((side * (flat + 0.25), -wide / 2 + 0.5, top - 1.0), (side * (flat + 0.25), wide / 2 - 0.5, top - 1.0), 0.30, STEEL_DARK, mat=IRON)
    p.push(at=(0, 0, top))
    road(p, 2 * flat, wide, dice)
    p.pop()


def plate(p, long, wide, top, dice):
    """A slab that leads up to a jump along +x."""
    slope, lean = hypot(long, top), atan2(top, long)
    p.push(at=(0, 0, top / 2), rot=(0, -lean, 0))
    count = 3
    for i in range(count):
        w = slope / count
        p.box((w - 0.05, wide - 0.6, 0.16), at=(-slope / 2 + w * (i + 0.5), 0, -0.08), color=mix(ROAD, ROAD_DARK, 0.25 + 0.5 * dice.random()), mat=DECK, hide=('left', 'right', 'front', 'back'))
    for y in (-1, 1):
        p.box((slope, 0.34, 0.30), at=(0, y * (wide / 2 - 0.17), -0.10), color=STEEL_PALE, bevel=0.06, mat=IRON)
    for x0, y0, x1, y1 in ((-3.35, -0.75, -2.75, 0.55), (-2.35, -0.60, -2.05, 0.95)):
        p.plate([(x0, y0, 0.02), (x0 + 0.20, y0, 0.02), (x1 + 0.20, y1, 0.02), (x1, y1, 0.02)], color=CYAN, mat=GLOW, quiet=True)
    p.pop()
    p.push(at=(long / 2, 0, 0), rot=(0, 0, pi))
    cheeks(p, long, wide, top, 0.22)
    p.pop()


def gate_side(p, shapes, dice):
    """A road on legs out to the fence, between two towers, and down on the other side."""
    deck, slope = shapes[0], shapes[1]
    top, wide, run = deck['height'], deck['width'], slope['length']
    lean, long = atan2(top, run), hypot(run, top)
    p.push(at=(-run / 2, 0, top / 2), rot=(0, -lean, 0))
    road(p, long + 0.06, wide, dice)
    p.pop()
    p.push(rot=(0, 0, pi))
    cheeks(p, run, wide, top, 0.7)
    p.pop()
    p.push(at=(12.6, 0, top))
    road(p, 25.2, wide, dice)
    p.pop()
    for y in (-2.7, 2.7):
        leg(p, 0.5, y, 4.0, 0.80)
        p.bar((0.5, y, 1.6), (3.2, y, 4.05), 0.30, STEEL_DARK, mat=IRON, ends=not p.light)
        p.bar((19.3, y * 1.15, 2.5), (17.0, y * 1.15, 4.05), 0.34, STEEL_DARK, mat=IRON, ends=not p.light)
    for y in (-4.5, 4.5):
        p.push(at=(20.3, y, 0))
        tower(p, 2.2, 2.0, 10.4, top)
        p.pop()
    p.box((1.9, 7.2, 1.7), at=(20.3, 0, 9.5), color=STEEL_DARK, bevel=0.10, mat=IRON)       # the beam over the road
    for x in (-1, 1):
        p.box((0.12, 5.6, 0.62), at=(20.3 + x * 0.96, 0, 9.5), color='#38434e', hide=('left' if x > 0 else 'right',))
        p.lamp((0.10, 3.4, 0.22), AMBER, at=(20.3 + x * 1.03, 0, 9.5), side='right' if x > 0 else 'left')
    p.push(at=(25.1 + run / 2, 0, top / 2), rot=(0, lean, 0))                                # outside it goes down again
    road(p, long, wide, dice)
    p.pop()
    p.push(at=(25.1, 0, 0))
    cheeks(p, run, wide, top, 0.7)
    p.pop()


def tower(p, w, d, tall, deck):
    """A pylon: a frame with braces, an amber panel at the height of the road, and an antenna with a light."""
    p.box((w * 0.80, d * 0.80, tall - 0.5), at=(0, 0, (tall - 0.5) / 2), color='#3d4956', mat=IRON)
    for x in (-1, 1):
        for y in (-1, 1):
            p.box((0.42, 0.42, tall - 0.4), at=(x * (w / 2 - 0.21), y * (d / 2 - 0.21), (tall - 0.4) / 2), color=STEEL, bevel=0.06, mat=IRON)
    for z in (0.45, deck - 0.1, deck + 2.2):
        p.box((w + 0.06, d + 0.06, 0.34), at=(0, 0, z), color=STEEL, bevel=0.05, mat=IRON)
    p.box((w + 0.26, d + 0.26, 0.90), at=(0, 0, tall - 0.55), color=STEEL, bevel=0.14, mat=IRON)
    for side in range(4):
        across, face = (w, d) if side % 2 == 0 else (d, w)
        p.push(rot=(0, 0, side * pi / 2))
        half = across / 2 - 0.45
        for low, high, lit in ((0.7, deck - 0.35, False), (deck + 0.12, deck + 1.98, True), (deck + 2.42, tall - 1.05, False)):
            if lit:
                p.lamp((2 * half, 0.06, high - low), '#f0a63c', at=(0, -face / 2 + 0.16, (low + high) / 2))
            if lit or not p.light:
                for way in (-1, 1):
                    p.bar((-half * way, -face / 2 + 0.09, low), (half * way, -face / 2 + 0.09, high), 0.12, '#3a332c' if lit else STEEL_DARK, mat=IRON, ends=False)
        p.pop()
    antenna(p, 0, 0, tall - 0.1, 2.9)


def antenna(p, x, y, z, tall, r=0.13, base=True):
    """A rod with a flame of orange light on its tip."""
    if base:
        p.box((0.85, 0.85, 0.55), at=(x, y, z + 0.27), color=STEEL_DARK, bevel=0.08, mat=IRON)
    p.cyl(r * 1.55, tall * 0.42, at=(x, y, z + tall * 0.21), r2=r * 1.2, color='#46525e', seg=8, mat=IRON)
    p.cyl(r, tall * 0.60, at=(x, y, z + tall * 0.66), r2=r * 0.8, color='#39434e', seg=8, mat=IRON)
    p.cyl(r * 0.95, 0.42, at=(x, y, z + tall + 0.12), r2=0.03, color='#ff9b4a', seg=6, mat=GLOW)


def gate_north(p, shapes, dice):
    """A road along the fence, as high as its rail, with a slope at one end and arrows on it."""
    deck, slope = shapes[0], shapes[1]
    top, wide, run = deck['height'], deck['width'], slope['length']
    begin = deck['x'] - deck['length'] / 2
    lean, long = atan2(top, run), hypot(run, top)
    p.push(at=(slope['x'], 0, top / 2), rot=(0, -lean, 0))
    road(p, long + 0.06, wide, dice, [(-3.0, -1), (-0.6, -1), (1.8, -1)], size=0.72)
    p.pop()
    p.push(at=(begin, 0, 0), rot=(0, 0, pi))
    cheeks(p, run, wide, top, 0.7)
    p.pop()
    p.push(at=(deck['x'], 0, top))
    road(p, deck['length'] + 0.1, wide, dice)
    p.pop()
    for y in (-1, 1):
        leg(p, begin - 0.36, y * (wide / 2 - 0.40), top - 0.6, 0.62)
        p.bar((begin - 0.1, y * (wide / 2 - 0.4), 2.5), (begin + 1.7, y * (wide / 2 - 0.4), top - 0.55), 0.26, STEEL_DARK, mat=IRON, ends=not p.light)


# --- machines ---

def oven(p, wide=5.8, deep=5.2, tall=7.4):
    """An old dishwasher: a door that hangs open below, a flap above, vents in its left side."""
    front, body, dark = -deep / 2, '#dfe8ed', '#8fa3b2'
    p.box((wide, deep, tall), at=(0, 0, tall / 2), color=body, bevel=0.16, seg=2, mat=WHITE)
    p.box((wide + 0.04, 0.20, tall * 0.17), at=(0, front - 0.04, tall * 0.88), color='#e9f0f4', bevel=0.06, mat=WHITE)
    p.box((wide * 0.20, 0.12, tall * 0.13), at=(-wide * 0.37, front - 0.16, tall * 0.88), color='#c3d2dc', bevel=0.05)
    p.box((wide * 0.98, 0.30, 0.16), at=(0, front - 0.10, tall * 0.785), color=dark, bevel=0.04)
    p.box((wide * 0.72, 0.06, tall * 0.60), at=(wide * 0.02, front - 0.02, tall * 0.44), color='#59636b')          # its inside
    for x, w, c in ((-0.22, 0.17, '#8a8278'), (-0.02, 0.20, '#9b9184'), (0.17, 0.12, '#6f6a64')):
        p.box((w * wide, 0.12, tall * 0.57), at=(x * wide, front - 0.03, tall * 0.44), color=c, bevel=0.03)
    p.box((wide * 0.17, 0.26, tall * 0.34), at=(wide * 0.29, front - 0.08, tall * 0.34), color='#3f4a54', bevel=0.05)
    p.box((wide * 0.05, 0.34, tall * 0.26), at=(wide * 0.31, front - 0.20, tall * 0.33), color='#a9b8c3', bevel=0.04)
    for side in (-1, 1):                                                                                          # both sides, as nobody sees them at once
        p.push(rot=(0, 0, side * pi / 2))
        face, across = -wide / 2, deep
        p.box((across * 0.98, 0.10, tall * 0.16), at=(0, face - 0.02, tall * 0.88), color='#c9d8e2', bevel=0.05, mat=WHITE)
        p.box((across * 0.26, 0.12, tall * 0.085), at=(-across * 0.20, face - 0.06, tall * 0.885), color='#4a5966', bevel=0.05)
        p.box((across * 0.10, 0.14, tall * 0.040), at=(-across * 0.20, face - 0.08, tall * 0.885), color='#74c6e2', mat=GLOW)
        p.box((across * 0.08, 0.12, tall * 0.05), at=(across * 0.18, face - 0.06, tall * 0.875), color='#5b6b78', bevel=0.03)
        p.box((across * 0.48, 0.10, tall * 0.07), at=(-across * 0.08, face - 0.03, tall * 0.70), color='#566572', bevel=0.05)
        p.box((across * 0.66, 0.08, tall * 0.36), at=(-across * 0.04, face - 0.01, tall * 0.26), color='#4d5b67', bevel=0.04)
        for i in range(3 if p.light else 5):
            p.box((across * 0.045, 0.10, tall * 0.33), at=((-0.30 + 0.52 * i / (2 if p.light else 4)) * across, face - 0.04, tall * 0.26), color='#8095a4')
        p.pop()
    p.box((wide * 0.80, 0.08, tall * 0.70), at=(0, deep / 2 + 0.01, tall * 0.46), color='#aebfca', bevel=0.03)


def washer(p, wide=6.3, deep=6.0, tall=7.8):
    """A washing machine with a door in two of its sides: one dark, one full of light."""
    body = '#e3ebf0'
    p.box((wide, deep, tall), at=(0, 0, tall / 2), color=body, bevel=0.18, seg=2, mat=WHITE)
    for turn, across, face, inner, glass in ((0, wide, deep / 2, '#8cc4dc', '#dff3f9'), (-pi / 2, deep, wide / 2, '#24384a', '#3b566c')):
        p.push(rot=(0, 0, turn))
        p.box((across + 0.02, 0.12, tall * 0.155), at=(0, -face - 0.02, tall * 0.90), color='#d3dfe7', bevel=0.05, mat=WHITE)
        for x, w, c in ((-0.32, 0.20, '#5d6f7f'), (-0.06, 0.14, '#465868'), (0.24, 0.12, '#465868')):
            p.box((across * w, 0.14, tall * 0.085), at=(across * x, -face - 0.05, tall * 0.90), color=c, bevel=0.05)
            p.box((across * w * 0.6, 0.16, tall * 0.035), at=(across * x, -face - 0.06, tall * 0.90), color='#b9ccd8' if x < -0.2 else '#6fc4de', mat=SOLID if x < -0.2 else GLOW)
        p.push(at=(0, -face - 0.05, tall * 0.42), rot=(pi / 2, 0, 0))
        r = across * 0.345
        p.torus(r, 0.22, color='#dfe8ee', seg=(36, 10), mat=WHITE)
        p.torus(r * 0.84, 0.13, at=(0, 0, 0.05), color='#8fa3b1', seg=(36, 8))
        p.lathe([(r * 0.82, 0.03), (r * 0.60, -0.05), (0, -0.08)], at=(0, 0, 0.05), color=inner, seg=36)
        p.plate([(r * 0.05, -r * 0.45, 0.03), (r * 0.42, -r * 0.35, 0.03), (r * 0.46, r * 0.10, 0.03), (r * 0.18, r * 0.30, 0.03), (-r * 0.05, -r * 0.05, 0.03)], color=glass, quiet=True)
        p.pop()
        p.pop()
    p.push(rot=(0, 0, pi))
    p.box((wide * 0.80, 0.08, tall * 0.70), at=(0, -deep / 2 - 0.01, tall * 0.46), color='#b3c3cd', bevel=0.03)
    p.pop()


def fridge(p, wide=8.6, deep=7.4, tall=15.0):
    """The big one outside: two doors, and a window that shines cold."""
    front = -deep / 2
    p.box((wide, deep, tall), at=(0, 0, tall / 2), color='#dde8ee', bevel=0.5, seg=3, mat=WHITE)
    p.box((wide - 0.3, 0.3, 0.26), at=(0, front - 0.02, tall * 0.66), color='#4b5d6c')
    for low, high in ((0.36, 0.62), (0.70, 0.90)):
        p.box((0.5, 0.5, tall * (high - low)), at=(-wide * 0.36, front - 0.35, tall * (low + high) / 2), color='#5f7384', bevel=0.10)
    p.box((wide * 0.10, 0.3, tall * 0.12), at=(wide * 0.34, front - 0.05, tall * 0.88), color='#5f7384', bevel=0.10)
    p.plate([(-wide * 0.10, front - 0.03, tall * 0.34), (wide * 0.36, front - 0.03, tall * 0.30), (wide * 0.36, front - 0.03, tall * 0.60), (-wide * 0.10, front - 0.03, tall * 0.60)], color='#9fe4f6', mat=GLOW, quiet=True)


def hose(p, path, r):
    """A ribbed hose, rusty bands on rubber."""
    p.tube(path, r, color='#7a4a45', seg=10)
    points = path[1:-1] if p.light else [tuple((a + b) / 2 for a, b in zip(one, two)) for one, two in zip(path, path[1:])] + path[1:-1]
    for x, y, z in points:
        p.ball(r * 1.16, at=(x, y, z), color='#c06a4e', seg=(10, 6))


def burst(p):
    """A bundle of something purple that did not survive its landing."""
    for x, y, r, turn, color in ((-0.55, 0.10, 0.34, 0.4, '#8f7bc4'), (0.05, -0.22, 0.40, 1.1, '#7a68b4'), (0.55, 0.18, 0.32, -0.5, '#a48fd2'), (1.05, -0.12, 0.36, 0.9, '#7d4a4a'), (-1.0, -0.20, 0.26, 0.2, '#6d5ca6')):
        p.box((2.1 * r, 1.4 * r, 0.9 * r), at=(x, y, 0.42 * r), rot=(0.12, 0.10, turn), color=color, bevel=0.3 * r)


# --- the list ---

def low(p, size, colors, tall, **more):
    strongbox(p, size, size, tall, colors, **more)


PLAIN = {
    'crate-gate': boxes((lambda p: crate(p, 1.65, SLATE, tall=2.0, caps='#c3d0d8', lid='#8ea1af'), 0, -0.1, 0, 0)),
    'crate-wood': lambda p: crate(p, 2.7, WOOD, lid='#c08d57'),
    'crate-dark': lambda p: low(p, 3.9, TEAL, 3.9),
    'crate-large': lambda p: strongbox(p, 5.4, 4.6, 4.6, TEAL, bands=(0.34, 0.78)),
    'crate-orange': lambda p: low(p, 3.4, RUSTY, 3.4, crosses=False, caps='#e0a067', bands=(0.0,)),
    'crate-green': lambda p: crate(p, 2.4, GREEN, tall=2.2, caps=GOLD),
    'crates-orange': boxes((lambda p: crate(p, 3.0, RUSTY, tall=2.8, caps='#e0a067'), 0, 0, 0, 0), (lambda p: crate(p, 2.95, dict(frame='#d9824c', panel='#a45c36'), tall=2.8, caps='#e8ad74', cross=False, lid='#cf7f4d'), 0, 0, 2.8, 5)),
    'container-green': lambda p: strongbox(p, 6.8, 3.4, 3.9, dict(frame='#8ba48f', panel='#58705f'), bands=(-0.52, 0.0, 0.52), caps='#c7a552'),
    'container-orange': lambda p: gear.container(p, 8.8, 4.0, 4.4, frame='#e0943f', panel='#b06a2f', caps='#5a5148', straps=(-0.62, -0.20, 0.20, 0.62)),
    'crates-dark': boxes((lambda p: flight(p, 4.2, 3.9), -2.1, 0, 0, 0), (lambda p: flight(p, 4.2, 3.7, dict(frame='#6d8b98', panel='#435c68')), 2.1, 0, 0, 0)),
    'stack-dark': boxes((lambda p: flight(p, 4.8, 3.1), 0, 0, 0, 0), (lambda p: flight(p, 4.6, 2.9, dict(frame='#7f9dac', panel='#4e6875')), 0, 0, 3.1, 4)),
    'stack': boxes((lambda p: crate(p, 2.4, SLATE, cross=False), -1.2, -0.4, 0, 0), (lambda p: crate(p, 2.4, dict(frame='#76878b', panel='#5a6246'), caps=GOLD, cross=False), 1.2, 0.4, 0, 0), (lambda p: crate(p, 2.4, dict(frame='#a48b4f', panel='#6d6038'), lid='#c5a24d', cross=False), 0.1, 0.1, 2.4, 6)),
    'crates-north': boxes((lambda p: strongbox(p, 4.2, 2.6, 2.8, OLIVE, bands=(-0.4, 0.4), caps='#a9915c'), -1.7, 0, 0, 0), (lambda p: crate(p, 2.4, dict(frame='#8f9a92', panel='#5b665f'), tall=2.6), 1.6, 0.6, 0, 0)),
    'crates-long': boxes((lambda p: strongbox(p, 1.7, 2.6, 2.6, VIOLET, crosses=False, caps='#b3a8dc'), -2.5, 0, 0, 0), (lambda p: strongbox(p, 3.6, 2.6, 2.9, dict(frame='#b87d50', panel='#7d5136'), bands=(-0.45, 0.45), caps='#d7a56a'), 0.15, 0, 0, 0)),
    'crates-small': boxes((lambda p: crate(p, 1.5, SLATE, caps='#b5c3cd', cross=False), -1.3, -0.3, 0, 0), (lambda p: crate(p, 1.9, GREEN, caps=GOLD), 0.4, 0, 0, 0)),
    'crates-tiny': boxes((lambda p: crate(p, 1.6, GREEN), -0.9, -0.4, 0, 0), (lambda p: crate(p, 1.7, GREEN, cross=False), 0.75, -0.35, 0, 0), (lambda p: crate(p, 1.7, dict(frame='#7dab93', panel='#4f7763')), 0.0, 0.95, 0, 0)),
    'crates-wall': boxes((lambda p: crate(p, 2.2, VIOLET, caps='#b3a8dc'), -1.1, 0, 0, 0), (lambda p: crate(p, 2.2, dict(frame='#9c9455', panel='#676138'), tall=2.1), 1.1, 0, 0, 0), (lambda p: crate(p, 2.15, dict(frame='#8f9a5b', panel='#5c6641'), tall=2.1), 1.1, 0, 2.1, 5)),
    'barrel': barrel, 'device': device, 'gadget': lambda p: strongbox(p, 1.2, 1.0, 1.1, GREEN, crosses=False),
}
