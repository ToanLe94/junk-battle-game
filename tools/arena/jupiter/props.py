"""What stands on the decks and around them. Every builder adds its shapes to a Part around the origin: x to the right, y to
the back, z up, the floor at z = 0."""

import random
from math import cos, pi, radians, sin

from mathutils import Vector

from kit import mix
from shapes import FLAT, GLOW, HEX, SOLID, STONE, turn_to

ORANGE, TEAL, GREEN, GREY = '#dd8c46', '#5f8a88', '#7f9786', '#b6a287'
CONCRETE, STEEL, STEEL_DARK, IRON = '#aea292', '#857a6c', '#5a5148', '#6f655a'
RAIL = '#d9903f'
CYAN, CYAN_SOFT, AMBER, CREAM = '#c4f1ff', '#8adcf0', '#ffad50', '#fff0c4'


# --- cover ---

def crate(p, color, kind='x', size=2.5, dice=None, tall=None):
    """A cargo box: a frame with caps on its corners and a sunk panel in every side. 'x' ones have four spokes and a disc in each
    panel, 'plate' ones a cushion with a brass clasp, 'panel' ones a hatch; the last two have a strap around each end."""
    dice = dice or random.Random(1)
    h, s, k = tall or size, size / 2, size / 2.5
    light, shade = mix(color, '#fff1d8', 0.20), lambda t: mix(color, '#2c241f', t)
    frame = 0.30 * k
    p.push(at=(0, 0, h / 2))
    p.framed((size, size, h), (color, mix('#4a4744', color, 0.12) if kind == 'x' else shade(0.20)), frame=frame, cut=(0.24 if kind == 'x' else 0.02) * k, deep=0.09 * k)
    c = 0.21 * k
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1):
                p.box((2 * c, 2 * c, 2 * c), at=(x * (s - c + 0.035), y * (s - c + 0.035), z * (h / 2 - c + 0.035)), color=light, bevel=0.10 * k)
    brass = '#e0a052' if color != ORANGE else '#f0b168'
    for n, turn in enumerate([(0, 0, a) for a in (0, pi / 2, pi, -pi / 2)] + [(-pi / 2, 0, 0)]):
        half = (h / 2 if n < 4 else s) - frame                     # of the panel
        wide = s - frame
        face = -(s if n < 4 else h / 2) + 0.09 * k                  # where the panel lies: -y is out of it
        p.push(rot=turn)
        if kind == 'x':
            for x in (-1, 1):
                for z in (-1, 1):
                    p.bar((x * 0.20 * k, face, z * 0.20 * k), (x * (wide - 0.10 * k), face, z * (half - 0.10 * k)), 0.12 * k, shade(0.10))
            p.cyl(0.36 * k, 0.14 * k, at=(0, face, 0), rot=(pi / 2, 0, 0), color=color, seg=12, smooth=False)
        elif kind == 'panel':
            p.box((wide * 0.92, 0.10, half * 1.15), at=(0, face, 0), color=shade(0.32))
            p.box((wide * 0.50, 0.16, half * 0.62), at=(0, face, 0), color=shade(0.44))
        else:                                                      # a cushion: four slopes that meet in a small plate
            q, r, out = (wide * 0.94, half * 0.90), (wide * 0.40, half * 0.34), 0.07 * k
            ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            tones = [shade(0.36), shade(0.24), shade(0.14), shade(0.28)]
            if color == GREY and n == 1:                           # the grey ones show orange between their braces
                tones[1] = tones[3] = brass
            for i in range(4):
                (x1, z1), (x2, z2) = ring[i], ring[(i + 1) % 4]
                p.plate([(x1 * q[0], face - 0.005, z1 * q[1]), (x2 * q[0], face - 0.005, z2 * q[1]), (x2 * r[0], face - out, z2 * r[1]), (x1 * r[0], face - out, z1 * r[1])], color=tones[i])
            p.plate([(x * r[0], face - out, z * r[1]) for x, z in ring], color=shade(0.30))
            if n < 4 and color != GREY:                            # a clasp like a smile
                y = face - out - 0.02
                p.box((wide * 0.30, 0.08, half * 0.26), at=(0, y, -half * 0.16), color=brass)
                for x in (-1, 1):
                    p.bar((x * wide * 0.20, y, -half * 0.12), (x * wide * 0.52, y, half * 0.30), 0.11 * k, brass)
        p.pop()
    if kind != 'x':
        for x in (-s * 0.58, s * 0.58):
            for z in (-1, 1):
                p.box((0.17 * k, size + 0.05, 0.08), at=(x, 0, z * (h / 2 - 0.012)), color=light)
            for y in (-1, 1):
                p.box((0.17 * k, 0.08, h + 0.05), at=(x, y * (s - 0.012), 0), color=mix(color, '#fff1d8', 0.09))
    p.pop()


PROFILE = [(-0.70, 0), (0.70, 0), (0.70, 0.22), (0.40, 0.62), (0.25, 1.78), (-0.25, 1.78), (-0.40, 0.62), (-0.70, 0.22)]


def barrier(p, length=3.4, kind='plain', color=CONCRETE, dice=None):
    """A concrete road barrier along x. 'striped' ones have painted bands around them, 'plain' ones clips and rust at the foot."""
    dice = dice or random.Random(1)
    turn = (0, 0, pi / 2)
    p.prism(PROFILE, length, rot=turn, color=color)

    def band(at, wide, thick, shade, low=0.0):
        """A band around it, from `low` up."""
        cut = [(x, z) for x, z in PROFILE if z >= low]
        if low:
            cut = [(-0.29, low), (0.29, low), (0.25, 1.78), (-0.25, 1.78)]
        p.prism([(x + (thick if x > 0 else -thick), z + (thick if z > 1.7 else 0)) for x, z in cut], wide, at=(at, 0, 0), rot=turn, color=shade)

    if kind == 'striped':
        for x in (-0.27, 0.27):
            band(x * length, 0.40, 0.035, ORANGE if dice.random() < 0.75 else mix(ORANGE, '#8a5a36', 0.4))
            for side in (-1, 1):                                   # a darker one on each side of it, painted: no lines of its own
                p.hush()
                band(x * length + side * 0.36, 0.30, 0.012, mix(color, '#4c443c', dice.uniform(0.35, 0.65)))
                p.hush(False)
    else:
        for x in (-0.34, 0.34):
            band(x * length, 0.13, 0.03, mix(color, '#6a5a48', 0.30), low=1.42)
        for side in (-1, 1):
            for x in (-0.36, -0.12, 0.10, 0.35):
                p.box((dice.uniform(0.26, 0.5), 0.07, 0.17), at=(x * length + dice.uniform(-0.1, 0.1), side * 0.69, 0.10), color=mix(ORANGE, '#7a5a3c', dice.uniform(0.3, 0.8)))


def barrel(p, color=ORANGE, lamp=True):
    """A steel drum with a painted band and a lamp in its lid."""
    p.lathe([(0, 0), (0.52, 0), (0.58, 0.07), (0.58, 0.40), (0.62, 0.43), (0.62, 0.50), (0.58, 0.53), (0.58, 1.0), (0.62, 1.03), (0.62, 1.10), (0.58, 1.13), (0.58, 1.42), (0.50, 1.5),
             (0.44, 1.5), (0.42, 1.46), (0, 1.46)], seg=14, colors=[STEEL_DARK] * 4 + [STEEL] * 2 + [color] * 2 + [STEEL] * 2 + [STEEL_DARK] * 2 + [STEEL] * 3)
    if lamp:
        p.cyl(0.24, 0.06, at=(0, 0, 1.49), color=CYAN, seg=10, mat=GLOW)


def wreck(p, dice):
    """What is left of a crate."""
    for i in range(7):
        s = dice.uniform(0.35, 1.0)
        p.box((s * 1.2, s, s * 0.55), at=(dice.uniform(-0.8, 0.8), dice.uniform(-0.6, 0.6), 0.22 + 0.05 * i), rot=(dice.uniform(-0.5, 0.5), dice.uniform(-0.5, 0.5), dice.uniform(0, 3)),
              color=mix(ORANGE, '#5a4636', dice.uniform(0.1, 0.6)), bevel=0.05)
    for x, y, turn, s in ((0.55, -0.50, 0.5, 0.95), (0.25, 0.70, 1.3, 0.60)):      # so that it is as round as what the cars bump into
        p.box((s * 1.2, s, 0.55), at=(x, y, 0.27), rot=(0.12, -0.10, turn), color=mix(ORANGE, '#5a4636', 0.45), bevel=0.05)


# --- rails and fences ---

def rail(p, path, tall=1.05, color=RAIL, gap=2.0, ends=(True, True)):
    """A tube on posts along a line of points on the floor, with a second one half way up. At its ends it bends down."""
    path = [Vector(a) for a in path]
    up = Vector((0, 0, tall))
    top = []
    for i, a in enumerate(path):
        if i == 0 and ends[0]:
            way = (path[1] - a).normalized()
            top += [a, a + up * 0.72 + way * 0.05, a + up + way * 0.32]
        elif i == len(path) - 1 and ends[1]:
            way = (path[-2] - a).normalized()
            top += [a + up + way * 0.32, a + up * 0.72 + way * 0.05, a]
        else:
            top.append(a + up)
    p.tube(top, 0.095, color=color, seg=8)                         # eight sides: with six, the pen would draw along each of them
    p.tube([a + up * 0.52 + (way if i == 0 else -way) * 0.06 for i, a in enumerate(path) for way in [(path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()]], 0.065,
           color=mix(color, '#8a5c30', 0.25), seg=8, caps=False)
    for a, b in zip(path, path[1:]):
        count = max(1, round((b - a).length / gap))
        for i in range(1 if a is path[0] and ends[0] else 0, count):
            q = a + (b - a) * i / count
            p.cyl(0.075, tall, at=(q.x, q.y, q.z + tall / 2), color=mix(color, '#8a5c30', 0.15), seg=8, caps=False)


POST = 0.74                                                        # so wide is a post


def post(p, tall=4.7):
    """What holds a sheet of energy: a square post on a foot."""
    p.box((1.30, 1.30, 0.26), at=(0, 0, 0.13), color=STEEL_DARK, bevel=0.07, hide=('bottom',))
    p.box((1.05, 1.05, 0.30), at=(0, 0, 0.38), color=IRON, bevel=0.07, hide=('bottom',))
    p.box((POST, POST, tall - 0.5), at=(0, 0, tall / 2 + 0.25), color=STEEL_DARK, bevel=0.09, hide=('bottom',))
    p.box((0.60, 0.60, 0.14), at=(0, 0, tall + 0.05), color=STEEL, bevel=0.05, hide=('bottom',))


def sheet(p, length, low=0.45, high=4.35, closed=False):
    """The energy between two posts, along x. The one that keeps the gate `closed` has the colour of the arrows before it."""
    half, light = length / 2, AMBER if closed else CYAN
    p.plate([(-half, 0, low), (half, 0, low), (half, 0, high), (-half, 0, high)], color='#f0b468' if closed else '#8fd8ea', mat=HEX)
    for z in (low, high):
        p.cyl(0.055, length, at=(0, 0, z), rot=(0, pi / 2, 0), color=light, seg=6, mat=GLOW, caps=False)
    for x in (-half, half):
        p.cyl(0.055, high - low, at=(x, 0, (low + high) / 2), color=light, seg=6, mat=GLOW, caps=False)


# --- the towers ---

def tower(p):
    """A mast with a tube of light between its foot and its head: 18 metres, as high as six crates."""
    def ring(rows, colors, seg=8):
        p.lathe(rows, seg=seg, colors=colors, smooth=False)

    ring([(0, 0), (2.35, 0), (2.35, 0.55), (2.0, 0.85), (1.95, 1.42)], [STEEL_DARK, IRON, STEEL, IRON])
    for i in range(4):                                             # feet that hold it up
        p.push(rot=(0, 0, pi / 4 * (2 * i + 1) + pi / 8))
        p.prism([(1.4, 0), (3.05, 0), (3.05, 0.55), (2.1, 1.7), (1.4, 1.7)], 0.85, color=STEEL)
        p.box((0.35, 0.95, 0.5), at=(2.98, 0, 0.27), color=STEEL_DARK, bevel=0.06)
        p.pop()
    p.torus(1.86, 0.075, at=(0, 0, 1.52), color=CYAN, seg=(8, 6), mat=GLOW)
    ring([(1.80, 1.42), (1.80, 1.62), (1.55, 2.0), (1.30, 3.0), (1.30, 3.35), (1.12, 3.5)], [STEEL_DARK, STEEL, IRON, STEEL_DARK, STEEL])
    for i in range(8):                                             # plates and small lamps on the shaft
        a = pi / 8 + i * pi / 4
        p.push(rot=(0, 0, a))
        if i % 2:
            p.box((0.55, 0.16, 0.85), at=(0, -1.42, 2.45), rot=(radians(-13), 0, 0), color=STEEL_DARK, bevel=0.04)
        else:
            p.box((0.26, 0.14, 0.6), at=(0, -1.42, 2.5), rot=(radians(-13), 0, 0), color=AMBER if i == 0 else STEEL, bevel=0.03, mat=GLOW if i == 0 else SOLID)
        p.pop()
    ring([(1.12, 3.5), (1.12, 5.35), (1.45, 5.55), (1.45, 6.0), (1.25, 6.15)], [STEEL_DARK, STEEL, IRON, STEEL])
    for i in range(4):                                             # windows, with the light behind them
        p.push(rot=(0, 0, i * pi / 2 + pi / 8))
        p.box((0.62, 0.10, 1.55), at=(0, -1.05, 4.45), color=CYAN, mat=GLOW)
        for x in (-0.42, 0.42):
            p.box((0.16, 0.24, 1.8), at=(x, -1.03, 4.45), color=IRON, bevel=0.03)
        p.pop()
    for i in range(4):                                             # claws around the lower end of the tube
        p.push(rot=(0, 0, i * pi / 2 + pi / 4 + pi / 8))
        p.box((0.52, 0.34, 1.15), at=(0, -1.02, 6.55), rot=(radians(9), 0, 0), color=IRON, bevel=0.06)
        p.pop()
    p.cyl(0.40, 6.5, at=(0, 0, 9.3), color='#c4eeff', seg=10, mat=GLOW, caps=False)
    p.cyl(0.30, 6.5, at=(0, 0, 9.3), color=STEEL, seg=8, caps=False)             # inside it, for its shadow: light throws none
    ring([(0.55, 12.2), (0.95, 12.3), (1.0, 12.55), (1.0, 13.75), (0.75, 14.05), (0.45, 14.2), (0, 14.2)], [STEEL_DARK, STEEL, IRON, STEEL, IRON, STEEL_DARK])
    for i in range(4):
        p.push(rot=(0, 0, i * pi / 2 + pi / 8))
        p.box((0.62, 0.12, 0.62), at=(0, -0.95, 13.0), color=CYAN, mat=GLOW)
        p.box((0.85, 0.2, 0.16), at=(0, -0.95, 13.5), color=STEEL, bevel=0.03)
        p.box((0.30, 0.55, 0.75), at=(0.86, -0.62, 13.2), rot=(0, 0, radians(45)), color=STEEL_DARK, bevel=0.06)
        p.pop()
    p.ball(0.42, at=(1.05, 0, 13.25), color=ORANGE, seg=(10, 6))
    p.cyl(0.15, 1.6, at=(0.0, 0, 14.9), color=STEEL_DARK, seg=6)
    p.cyl(0.10, 2.4, at=(0.0, 0, 16.6), r2=0.05, color=STEEL_DARK, seg=6)
    for x, y, h in ((-0.55, 0.1, 2.1), (0.45, 0.35, 1.5), (0.2, -0.5, 1.1)):
        p.cyl(0.075, h, at=(x, y, 14.0 + h / 2), r2=0.05, color=STEEL_DARK, seg=5)
    p.ball(0.20, at=(0, 0, 17.95), color='#e6fcff', seg=(8, 6), mat=GLOW)


# --- signs of light on the floor ---

def arrows(p, length, wide=1.45, count=7):
    """A strip of light arrows along x that point to +y, in a frame: the way onto a bridge."""
    h, w = length / 2, wide / 2
    z = 0.03
    p.plate([(-h, -w, z), (h, -w, z), (h, w, z), (-h, w, z)], color='#d98f3c', quiet=True, mat=FLAT)
    t = 0.09
    for a, b in (((-h, -w), (h, -w + t)), ((-h, w - t), (h, w)), ((-h, -w), (-h + t, w)), ((h - t, -w), (h, w))):
        p.plate([(a[0], a[1], z + 0.02), (b[0], a[1], z + 0.02), (b[0], b[1], z + 0.02), (a[0], b[1], z + 0.02)], color='#ffb14a', mat=GLOW)
    step = (length - 0.5) / count
    d = w - 0.22
    for i in range(count):                                         # each a chevron lying on its side
        x = -h + 0.25 + step * (i + 0.12)
        a, k = step * 0.50, step * 0.40
        for s in (1, -1):
            q = [(x, 0, z + 0.03), (x + a, 0, z + 0.03), (x + a + k, s * d, z + 0.03), (x + k, s * d, z + 0.03)]
            p.plate(q if s > 0 else q[::-1], color=CREAM, mat=GLOW)


def chevron(p, y, wide, color, thick=0.62, z=0.04):
    """One big arrow on a ramp that points to +y."""
    w, rise = wide / 2, wide * 0.42
    for s in (1, -1):
        q = [(0, y, z), (s * w, y - rise, z), (s * w, y - rise + thick, z), (0, y + thick, z)]
        p.plate(q if s > 0 else q[::-1], color=color, mat=GLOW)


def floor_ring(p, radius, corners=8, thick=0.24, color='#e08f36', turn=0.0, gaps=()):
    """A painted ring with corners, around whatever stands in the middle of a deck."""
    pts = [(cos(2 * pi * (i + turn) / corners), sin(2 * pi * (i + turn) / corners)) for i in range(corners)]
    for i in range(corners):
        if i in gaps:
            continue
        a, b = pts[i], pts[(i + 1) % corners]
        r, q = radius, radius - thick
        p.plate([(a[0] * q, a[1] * q, 0.025), (a[0] * r, a[1] * r, 0.025), (b[0] * r, b[1] * r, 0.025), (b[0] * q, b[1] * q, 0.025)], color=color, mat=FLAT, quiet=True)


# --- things that float ---

def disc(p, r=3.35):
    """A small round platform that floats between the decks, a ring of light on it."""
    flat = dict(seg=8, smooth=False)
    p.lathe([(0, -1.15), (r * 0.34, -1.1), (r * 0.62, -0.72), (r * 0.97, -0.46), (r, -0.38), (r, -0.06), (r * 0.94, 0.04), (r * 0.80, 0.04), (r * 0.80, -0.02), (0, -0.02)],
            colors=['#3b3a38', '#46443f', '#514d46', STEEL, STEEL_DARK, STEEL, '#7d8a84', '#3f4a4a', '#4c5a5a'], **flat)
    for q, thick in ((r * 0.76, 0.17), (r * 0.36, 0.12)):
        pts = [(cos(2 * pi * i / 8), sin(2 * pi * i / 8)) for i in range(8)]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            p.plate([(a[0] * (q - thick), a[1] * (q - thick), 0.0), (a[0] * q, a[1] * q, 0.0), (b[0] * q, b[1] * q, 0.0), (b[0] * (q - thick), b[1] * (q - thick), 0.0)], color=CYAN_SOFT, mat=GLOW)
    p.cyl(r * 0.17, 0.10, at=(0, 0, 0.02), color=CYAN, seg=6, mat=GLOW)
    for i in range(8):                                             # slots of light in its rim
        p.push(rot=(0, 0, 2 * pi * (i + 0.5) / 8))
        edge = r * cos(pi / 8)
        p.box((0.10, r * 0.42, 0.13), at=(edge + 0.01, 0, -0.22), color=CYAN_SOFT if i % 2 else AMBER, mat=GLOW)
        p.pop()


def saucer(p, r=9.6):
    """The big floating platform far behind the decks."""
    p.lathe([(0, -4.3), (r * 0.30, -4.2), (r * 0.46, -3.4), (r * 0.72, -2.3), (r * 0.98, -0.95), (r, -0.85), (r, -0.1), (r * 0.95, 0.12), (r * 0.70, 0.42), (r * 0.66, 0.34), (0, 0.38)],
            seg=12, smooth=False, colors=['#3b3733', '#4a443d', '#403a35', '#574f45', STEEL, STEEL_DARK, STEEL, '#6d736c', IRON, '#646b66'])
    p.cyl(r * 0.22, 0.14, at=(0, 0, 0.44), color=CYAN, seg=12, mat=GLOW)
    for i in range(12):
        p.push(rot=(0, 0, 2 * pi * (i + 0.5) / 12))
        edge = r * cos(pi / 12)
        p.box((0.16, r * 0.36, 0.34), at=(edge + 0.02, 0, -0.46), color=AMBER, mat=GLOW)
        p.box((1.0, 0.7, 1.05), at=(edge * 0.985, r * 0.26, -0.46), rot=(0, 0, pi / 12), color=STEEL_DARK, bevel=0.08)
        if i % 3 == 0:
            p.box((0.3, r * 0.17, 0.26), at=(r * 0.60, 0, -2.86), rot=(0, radians(-26), 0), color=CYAN_SOFT, mat=GLOW)
        p.box((r * 0.20, r * 0.20, 0.12), at=(r * 0.52, 0, 0.42), color='#7c8078', bevel=0.04)
        p.pop()


# --- the old monoliths ---

def groove(p, lines, wide, color, dark='#2a1a12'):
    """Lines of neon let into a stone: first all the dark grooves, then the light in them, so that no groove covers a light.
    `lines` are lists of points that already lie on the face, `wide` how broad the light is."""
    sides = ('back', 'top', 'bottom', 'left', 'right')
    for thick, shade, mat, out in ((wide * 2.1, dark, SOLID, 0.0), (wide, color, GLOW, 0.05)):
        for line, size in lines:
            for a, b in zip(line, line[1:]):
                a, b = Vector(a), Vector(b)
                way = b - a
                t = thick * size
                turn = way.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                frame = turn_to(Vector((0, 1, 0)).cross(way.normalized()).normalized() * -1, Vector((0, 1, 0)), way.normalized(), (a + b) / 2)
                p.lean(frame)
                p.hush(p.light).box((t, 0.16 + out * 2, way.length + t * 0.92), color=shade, mat=mat, hide=sides).hush(False)
                p.pop()


def monolith(p, wide, tall, deep, color, dice, sign=True, branch=1, base='#a8957a', root=26.0):
    """A column of old rock, narrower above, its head cut in two steps, blocks at its foot, and lines of light in its front (the
    side to -y). `branch` is the side to which a line runs around the corner. It rises out of the clouds at z = 0, and goes on
    for `root` metres below."""
    w, d = wide / 2, deep / 2
    dark = mix(base, '#6b5746', 0.45)

    def corners(t):                                                # the column at a part of its height: it narrows by a third
        k = 1 - 0.36 * min(1, max(t, -0.15))
        lean = 0.05 * wide * t
        return [(-w * k + lean, -d * k), (w * k + lean, -d * k), (w * k + lean, d * k), (-w * k + lean, d * k)]

    def ring(t, notch):
        a, b, c, e = corners(t)
        n = notch * wide                                           # a corner is cut off here and there
        return [(a[0], a[1]), (b[0] - n, b[1]), (b[0], b[1] + n), (c[0], c[1]), (e[0], e[1])]

    heights = [(-root / tall, 0.02), (0.26, 0.02), (0.27, 0.06), (0.585, 0.055), (0.595, 0.02), (0.945, 0.02)]
    rows = [(ring(t, notch), t * tall) for t, notch in heights]
    p.walls(list(reversed(rows)), [mix(base, dark, t) for t in (0.0, 0.25, 0.06, 0.3, 0.1)], mat=STONE)
    # The head: one half stands higher than the other, and both are cut off towards the front.
    top, z = rows[-1]
    mid = [(top[0][0] * 0.35 + top[1][0] * 0.65), (top[4][0] * 0.35 + top[3][0] * 0.65)]
    high, k = tall, 0.88
    p.face([(top[0][0], top[0][1], z), (mid[0], top[0][1], z), (mid[0] * k, top[0][1] * k, high), (top[0][0] * k, top[0][1] * k, high)], base, mat=STONE)
    p.face([(top[4][0], top[4][1], z), (top[0][0], top[0][1], z), (top[0][0] * k, top[0][1] * k, high), (top[4][0] * k, top[4][1] * k, high)], base, mat=STONE)
    p.face([(mid[1], top[4][1], z), (top[4][0], top[4][1], z), (top[4][0] * k, top[4][1] * k, high), (mid[1] * k, top[4][1] * k, high)], base, mat=STONE)
    p.face([(top[0][0] * k, top[0][1] * k, high), (mid[0] * k, top[0][1] * k, high), (mid[1] * k, top[4][1] * k, high), (top[4][0] * k, top[4][1] * k, high)], mix(base, '#fff0d0', 0.12), mat=STONE)
    p.face([(mid[0] * k, top[0][1] * k, high), (mid[0], top[0][1], z), (mid[1], top[4][1], z), (mid[1] * k, top[4][1] * k, high)], base, mat=STONE)
    p.floor([(mid[0], top[0][1]), top[1], top[2], top[3], (mid[1], top[4][1])], z, mix(base, '#fff0d0', 0.06), mat=STONE)
    # Blocks that lean against its foot.
    for side, high, out, y in ((-1, 0.20, 0.09, -0.28), (1, 0.33, 0.05, 0.12), (1, 0.16, 0.15, -0.2), (-1, 0.34, 0.01, 0.34)):
        h = tall * high * dice.uniform(0.94, 1.06) + root
        x = side * (w * (1 - 0.18 * high) + wide * (out - 0.08))
        p.box((wide * 0.24, deep * 0.62, h), at=(x, y * deep, h / 2 - root), rot=(0, -side * radians(2.2), 0), color=mix(base, dark, dice.uniform(0.2, 0.6)), bevel=wide * 0.018, mat=STONE)
    line = wide * 0.042

    def on_front(x, t):                                            # a point of the front, x from -1 to 1 across it
        a, b = corners(t)[:2]
        return ((a[0] + b[0]) / 2 + x * (b[0] - a[0]) / 2, a[1] - 0.02, t * tall)

    # Down the front: from the head to a diamond, along both its sides, and on to the foot; a smaller diamond inside.
    middle, q = 0.625, 0.40
    r = q * w * 0.78 * 1.28 / tall
    x0 = -0.04
    lines = [([on_front(x0, 0.94), on_front(x0, middle + r)], 1.0), ([on_front(x0, middle - r)] + [on_front(x0, t) for t in (0.35, 0.12, -0.12)], 1.0)]
    if sign:
        for k, size in ((1.0, 0.62), (0.40, 0.5)):
            lines.append(([on_front(x0, middle + r * k), on_front(x0 + q * k, middle), on_front(x0, middle - r * k), on_front(x0 - q * k, middle), on_front(x0, middle + r * k)], size))
    s = branch
    turn = 0.475                                                   # where the line that runs around the corner leaves the front
    lines.append(([on_front(x0, 0.40), on_front(s * 0.55, turn), on_front(s * 0.98, turn)], 0.6))
    lines.append(([on_front(-s * 0.08, 0.27), on_front(-s * 0.44, 0.21), on_front(-s * 0.44, 0.05)], 0.42))
    lines.append(([on_front(s * 0.60, 0.43), on_front(s * 0.60, 0.30), on_front(s * 0.47, 0.26), on_front(s * 0.47, 0.12)], 0.36))
    lines.append(([on_front(-s * 0.72, 0.36), on_front(-s * 0.72, 0.20)], 0.26))
    lines.append(([on_front(s * 0.78, 0.18), on_front(s * 0.78, 0.0)], 0.26))
    groove(p, lines, line, color)
    # And on the side around that corner.
    p.push(rot=(0, 0, s * pi / 2))

    def on_side(x, t):
        edge = max(s * v[0] for v in corners(t))
        return (x * d * (1 - 0.36 * t), -edge - 0.02, t * tall)

    f = -s                                                         # the corner to the front lies on this side of it
    groove(p, [([on_side(f * 0.98, turn), on_side(f * 0.40, turn), on_side(f * 0.05, turn + 0.16), on_side(-f * 0.92, turn + 0.17)], 0.6),
               ([on_side(f * 0.40, turn), on_side(f * 0.40, 0.33), on_side(f * 0.24, 0.29), on_side(f * 0.24, 0.10)], 0.38),
               ([on_side(-f * 0.16, 0.34), on_side(-f * 0.16, 0.12)], 0.28)], line, color)
    p.pop()


def pillar(p, top=-0.9, foot=-46.0, r=0.95):
    """A pipe that holds the bridges up. It comes out of the clouds."""
    p.cyl(r, top - foot, at=(0, 0, (top + foot) / 2), color='#7a6c5c', seg=12, caps=False)
    collars = [(top - 0.5, 1.0, 0.42), (top - 6.2, 0.9, 0.26), (top - 14.5, 1.2, 0.3)] + ([] if p.light else [(top - 7.6, 0.45, 0.2), (top - 23, 1.0, 0.28)])
    for z, tall, grow in collars:
        p.lathe([(r, z - tall / 2 - 0.2), (r + grow, z - tall / 2), (r + grow, z + tall / 2), (r, z + tall / 2 + 0.2)], color='#8d7d69', seg=12)
    for z in (top - 6.95, top - 15.6):
        p.cyl(r + 0.08, 0.28, at=(0, 0, z), color=CYAN_SOFT, seg=12, mat=GLOW, caps=False)


def cable(p, a, b, sag, r, bands=()):
    """A cable that hangs between two sockets; `bands` are (place from 0 to 1, colour)."""
    a, b = Vector(a), Vector(b)
    count = 13 if p.light else 26
    path = [a + (b - a) * t - Vector((0, 0, sag * 4 * t * (1 - t))) for t in [i / count for i in range(count + 1)]]
    p.tube(path, r, color='#3d3a38', seg=8)
    for at, color in bands:
        i = int(at * (count - 1))
        for k in range(3):
            q = path[i] + (path[i + 1] - path[i]) * (0.1 + 0.34 * k) * count / 26
            w = path[i] + (path[i + 1] - path[i]) * (0.1 + 0.34 * k + 0.22) * count / 26
            p.tube([q, w], r * 1.12, color=color, seg=8, mat=GLOW, caps=False)
    for end, way in ((a, path[1] - a), (b, path[-2] - b)):
        q = end + way.normalized() * 0.9
        p.tube([end - way.normalized() * 0.3, q], r * 1.75, color=STEEL, seg=8)
        p.tube([q - way.normalized() * 0.25, q + way.normalized() * 0.12], r * 2.1, color=IRON, seg=8)
