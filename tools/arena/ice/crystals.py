"""The crystals: prisms of six broad planes with a point on top, blue ones and violet ones, in clusters. The rules of the game know a pillar for
each big one (data/arenas.json), and up to the height of a car a crystal is as wide as its pillar and hardly leans."""

from math import cos, pi, radians, sin

from mathutils import Vector

import layout
import nature
import relief

# The colours of a crystal: its point, its body, its foot.
PAINTS = {
    'cyan': ('#b9f6f6', '#4fd3e4', '#2b9fcb'), 'dawn': ('#c2f8f6', '#4fd6e2', '#7b6fd9'), 'pale': ('#dff6fc', '#93d9ee', '#5cb0d8'),
    'blue': ('#bfe6fa', '#58b2e8', '#3f7cc6'), 'violet': ('#ecc6fc', '#ad74ea', '#7350c6'), 'indigo': ('#cfc8fd', '#8783f0', '#5a57cc'),
}
# What stands on the pillars of a shape, one by one: how high, which colours, and how far its point leans for each metre of its height, to the
# right and to the back. Then the small ones around: where, how high, how thick, which colours.
CLUSTERS = {
    'crystal-middle': ([(12.0, 'cyan', 0.01, 0.0), (6.6, 'cyan', -0.21, 0.0), (7.6, 'cyan', 0.17, 0.02), (4.0, 'violet', -0.12, -0.12), (5.0, 'cyan', 0.09, -0.10), (5.6, 'cyan', 0.0, 0.16)],
                       [(3.10, -0.60, 3.4, 0.60, 'violet'), (-3.05, -0.55, 2.3, 0.50, 'cyan'), (0.10, -2.50, 1.5, 0.42, 'violet'), (2.00, -2.45, 1.3, 0.36, 'cyan'), (-1.75, 1.3, 1.8, 0.45, 'cyan')]),
    'crystal-southwest': ([(12.4, 'dawn', -0.02, 0.0), (5.6, 'cyan', -0.27, 0.0), (4.6, 'violet', 0.28, 0.0), (2.6, 'indigo', 0.05, -0.12)], [(-1.45, -1.05, 1.0, 0.45, 'cyan'), (1.75, 1.15, 1.5, 0.40, 'violet')]),
    'crystal-south': ([(9.6, 'cyan', -0.06, 0.0), (7.8, 'violet', 0.16, 0.0), (2.6, 'cyan', 0.05, -0.15)], [(2.45, -0.45, 1.8, 0.45, 'cyan'), (-2.15, -0.45, 1.6, 0.42, 'violet')]),
    'crystal-southeast': ([(10.4, 'indigo', 0.10, 0.0), (7.4, 'cyan', -0.12, 0.0), (4.9, 'violet', 0.30, 0.0), (2.4, 'cyan', 0.0, -0.15)], [(-2.45, -0.55, 2.4, 0.50, 'cyan'), (1.45, -1.25, 1.4, 0.40, 'violet')]),
    'crystal-east': ([(8.6, 'cyan', 0.12, 0.0), (5.8, 'cyan', -0.17, 0.0), (3.3, 'cyan', 0.28, 0.0)], [(0.75, -1.15, 1.7, 0.42, 'violet'), (-0.75, -1.05, 1.2, 0.36, 'cyan')]),
    'crystal-west': ([(9.0, 'cyan', -0.06, 0.0), (5.4, 'cyan', 0.18, 0.0), (4.8, 'violet', -0.34, 0.0)], [(-0.55, -1.25, 1.4, 0.40, 'violet'), (0.95, -1.0, 1.2, 0.36, 'cyan')]),
    'crystal-tall': ([(6.6, 'cyan', 0.02, 0.0), (3.6, 'blue', 0.28, 0.0), (3.3, 'violet', -0.30, 0.0)], [(0.35, -0.90, 1.1, 0.32, 'violet')]),
    'crystal-crater': ([(9.0, 'violet', 0.02, 0.0), (5.4, 'violet', -0.20, 0.0), (3.6, 'pale', 0.28, -0.05)], [(-0.05, -0.95, 2.0, 0.42, 'pale'), (-1.65, -0.35, 1.7, 0.38, 'violet')]),
    'crystal-small': ([(5.0, 'cyan', 0.0, 0.0), (3.1, 'cyan', 0.26, 0.0), (2.5, 'violet', -0.30, 0.0)], []),
    'crystal-gate': ([(6.6, 'cyan', -0.13, 0.0), (5.4, 'cyan', 0.18, 0.0)], [(2.45, -0.55, 1.5, 0.38, 'violet'), (-2.45, -0.5, 1.9, 0.42, 'cyan')]),
}
CAR = 1.3                                      # a crystal leans around a place so high above its foot
CLEAR = 1.0                                    # in the game: how much light it has in it, where a rock has the heat of the lava


def gem(skin, x, y, tall, r, lean, dice, paint, sunk=0.7):
    """One crystal over this place: `r` is how thick it is as far up as a car reaches, `lean` how far it goes sideways for each metre up."""
    z = relief.ground_at(x, y)
    big = tall > 3.2
    at = lambda up, ax=0.0, ay=0.0: skin.vert((x + lean[0] * (up - CAR) + ax, y + lean[1] * (up - CAR) + ay, z + up), CLEAR)
    shoulder = tall * (dice.uniform(0.62, 0.68) if big else dice.uniform(0.54, 0.62))
    wide = 1.04 if tall > 5 else 0.98 if big else 0.94
    begin = dice.uniform(0, 1)
    angles = [2 * pi * (i + begin + dice.uniform(-0.13, 0.13)) / 6 for i in range(6)]
    reach = [dice.uniform(0.93, 1.07) for _ in range(6)]
    levels = [(-sunk, 0.97), (min(2.6, 0.36 * tall), 1.0)] if big else [(-sunk, 1.0)]
    rings = [[at(up, r * k * q * cos(a), r * k * q * sin(a) * 0.94) for a, q in zip(angles, reach)] for up, k in levels]
    rings.append([at(shoulder + dice.uniform(-0.055, 0.055) * tall, r * wide * q * cos(a), r * wide * q * sin(a) * 0.94) for a, q in zip(angles, reach)])
    point = at(tall, dice.uniform(-0.14, 0.14) * r, dice.uniform(-0.14, 0.14) * r)
    pale, clear, deep = (nature.rgb(c) for c in PAINTS[paint])

    def color(i, k):
        t = (skin.verts[i][2] - z) / tall
        if t < 0.42:
            s = min(1.0, max(0.0, t) / 0.42)
            return (deep * (1 - s) + clear * s) * k
        s = min(1.0, (t - 0.42) / 0.58)
        return (clear * (1 - s) + (clear * 0.45 + pale * 0.55) * s) * k

    def plane(ring, k, lit, out):
        skin.facet(ring, [color(i, k) for i in ring], out, lit=lit)

    for i in range(6):
        j = (i + 1) % 6
        a = (angles[i] + (angles[j] + (2 * pi if j == 0 else 0))) / 2
        out = Vector((cos(a), sin(a), 0.1))
        k = dice.choice((0.70, 0.84, 0.96, 1.0, 1.10, 1.24))
        bright = [dice.random() < 0.20 for _ in range(2)]                     # which of its long edges catch light
        for n, (low, high) in enumerate(zip(rings, rings[1:])):
            last = n == len(rings) - 2
            if big and last and dice.random() < 0.40 and not skin.light:      # broken in two along a line of light
                other = k * dice.choice((0.82, 0.90, 1.14, 1.24))
                if dice.random() < 0.5:
                    plane([low[i], low[j], high[j]], k, [False, bright[1], False], out)
                    plane([low[i], high[j], high[i]], other, [True, False, bright[0]], out)
                else:
                    plane([low[i], low[j], high[i]], k, [False, False, bright[0]], out)
                    plane([low[j], high[j], high[i]], other, [bright[1], False, True], out)
            else:
                plane([low[i], low[j], high[j], high[i]], k, [False, bright[1], last and dice.random() < 0.3, bright[0]], out)
        tip = pale * dice.choice((0.62, 0.80, 0.95, 1.08)) + clear * 0.10
        top = rings[-1]
        skin.facet([top[i], top[j], point], [tip * 0.90, tip * 0.90, tip], out + Vector((0, 0, 0.6)), lit=[dice.random() < 0.3, dice.random() < 0.4, dice.random() < 0.4])
        for one, other in ((top[i], point), (top[i], top[j])):
            skin.mark(one, other)


def cluster(skin, thing, dice):
    """All crystals of a thing of the list."""
    big, small = CLUSTERS[thing['look']]
    size, a = thing.get('size', 1), radians(thing.get('yaw', 0))
    turned = lambda u, v: (u * cos(a) + v * sin(a), -u * sin(a) + v * cos(a))
    pillars = [s for s in layout.SHAPES[thing['look']] if s['kind'] == 'pillar']
    for pillar, (tall, paint, right, back) in zip(pillars, big):
        dx, dy = turned(pillar.get('x', 0) * size, pillar.get('z', 0) * size)
        gem(skin, thing['x'] + dx, thing['z'] + dy, tall * size, pillar['radius'] * size, turned(right, back), dice, paint)
    for u, v, tall, r, paint in small:
        dx, dy = turned(u * size, v * size)
        lean = turned(0.10 if u > 0 else -0.10, 0.06 if v > 0 else -0.06)
        gem(skin, thing['x'] + dx, thing['z'] + dy, tall * size, r * size, lean, dice, paint, sunk=0.4)


LOW = 0.30                                     # a car drives over what is lower than 0.35 metres


def stump(skin, thing, dice):
    """What is left of a cluster when it breaks: a jagged ring of splinters on the foot of each of its pillars, low enough to drive over. Until then
    the crystals hide it."""
    size, a = thing.get('size', 1), radians(thing.get('yaw', 0))
    pillars = [s for s in layout.SHAPES[thing['look']] if s['kind'] == 'pillar']
    for pillar, (_, paint, _, _) in zip(pillars, CLUSTERS[thing['look']][0]):
        u, v, r = pillar.get('x', 0) * size, pillar.get('z', 0) * size, pillar['radius'] * size * 0.86
        x, y = thing['x'] + u * cos(a) + v * sin(a), thing['z'] - u * sin(a) + v * cos(a)
        pale, clear, deep = (nature.rgb(c) for c in PAINTS[paint])
        low = lambda bearing, far, up: skin.vert((x + far * cos(bearing), y + far * sin(bearing), relief.ground_at(x + far * cos(bearing), y + far * sin(bearing)) + up), CLEAR)
        middle = low(0, 0, 0.05)
        count = 6
        feet = [low(2 * pi * i / count, r, -0.05) for i in range(count)]
        tips = [low(2 * pi * (i + 0.5 + dice.uniform(-0.2, 0.2)) / count, r * dice.uniform(0.66, 0.86), LOW * dice.uniform(0.45, 1.0)) for i in range(count)]
        for i in range(count):
            j, out = (i + 1) % count, 2 * pi * (i + 0.5) / count
            k = dice.uniform(0.85, 1.15)
            skin.facet([feet[i], feet[j], tips[i]], [deep * k, deep * k, clear * k], Vector((cos(out), sin(out), 0.5)), lit=[False, True, True])
            skin.facet([tips[i], feet[j], tips[j]], [clear * k, deep * k, clear * k], Vector((cos(out + 0.5), sin(out + 0.5), 0.8)), lit=[False, False, False])
            skin.facet([tips[i], tips[j], middle], [pale * k, pale * k, clear * 0.8], Vector((-cos(out) * 0.3, -sin(out) * 0.3, 1)), lit=[True, False, False])


def loose(skin, places):
    """Little ones that broke off, lying in the snow: (x, y, how long, which way, colours)."""
    for x, y, long, turn, paint in places:
        a, z = radians(turn), relief.ground_at(x, y)
        r = long * 0.26
        way, side = Vector((sin(a), cos(a), 0.18)).normalized(), Vector((cos(a), -sin(a), 0))
        up = side.cross(way)
        base = Vector((x, y, z + r * 0.55))
        ring = [[skin.vert(base + way * s * long + (side * cos(b) + up * sin(b)) * r * k, CLEAR) for b in (pi / 3 * i for i in range(6))] for s, k in ((-0.42, 0.85), (0.20, 1.0))]
        ends = [skin.vert(base - way * long * 0.52, CLEAR), skin.vert(base + way * long * 0.58, CLEAR)]
        pale, clear, deep = (nature.rgb(c) for c in PAINTS[paint])
        for i in range(6):
            j, b = (i + 1) % 6, pi / 3 * (i + 0.5)
            out = side * cos(b) + up * sin(b)
            shade = clear * (0.80 + 0.35 * max(0.0, out.z)) + pale * 0.10
            skin.facet([ring[0][i], ring[0][j], ring[1][j], ring[1][i]], [shade] * 4, out, lit=[False, True, True, False])
            skin.facet([ring[1][i], ring[1][j], ends[1]], [pale * 0.85] * 3, out + way, lit=[False, True, False])
            if not skin.light:
                skin.facet([ring[0][i], ring[0][j], ends[0]], [deep] * 3, out - way)


LOOSE = [(12.6, 24.4, 0.9, 40, 'violet'), (-3.2, 3.6, 0.8, 200, 'cyan'), (3.7, 4.0, 0.7, 120, 'cyan'), (-17.0, -33.6, 0.9, 80, 'cyan'), (5.6, -39.6, 0.8, 140, 'cyan'), (30.9, -31.8, 0.8, 100, 'violet'), (26.0, 34.4, 0.9, 10, 'violet'),
         (-42.0, 6.4, 0.8, 60, 'violet'), (44.6, 5.2, 0.7, 20, 'cyan'), (-28.6, 37.4, 0.7, 330, 'violet'), (12.0, -20.6, 0.7, 70, 'cyan'), (-47.2, 28.4, 0.8, 290, 'violet'), (6.0, 32.2, 0.8, 250, 'pale'), (-6.4, 43.4, 0.7, 20, 'violet')]
