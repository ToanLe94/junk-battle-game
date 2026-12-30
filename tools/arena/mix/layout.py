"""Where everything lies on the big mixed map: a piece of the Moon, a piece of Mars and a sheet of ice on one floating rock, cut
apart by rivers of lava.

What the rules of the game know as well comes from data/arenas.json: the edges, how high the ground lies, and every thing that
stands on it. What is only painted, or only there to be looked at, stands here. It was measured in the four pictures of
Mockup-References/Arena_3dEnvironment/Environment_Mix_Big: about fifty marks that show in several of them gave the four cameras and
one plan. Metres, x to the east, y to the north, z up. `yaw` is clockwise from above, in degrees.
"""

import json
import os
from math import cos, hypot, radians, sin, tan

ID = 'mix'
RULES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'data', 'arenas.json'), encoding='utf8'))[ID]


def shown():
    """The part of the list that the model for the game shows. It goes into the file: a test compares the two."""
    coast = {key: RULES['coast'][key] for key in ('level', 'lines', 'shore', 'rim')}
    return {**{key: RULES[key] for key in ('bowls', 'hills', 'shapes', 'things')}, 'coast': coast}


# --- the edges: every line runs with the ground on its right or on its left, see paint.GROUND ---

LINES = {name: [tuple(corner) for corner in corners] for name, corners in RULES['coast']['lines'].items()}
RIMS = [name for name in LINES if name.startswith('RIM')]
BANKS = [name for name in LINES if name not in RIMS]
LEVEL = RULES['coast']['level']                            # how high the lava stands


def outline(names):
    """The corners along these lines, one after the other; '-' runs one backwards. A corner that two of them share counts once."""
    found = []
    for name in names:
        for corner in LINES[name.lstrip('-')][::-1 if name.startswith('-') else 1]:
            if not found or corner != found[-1]:
                found.append(corner)
    return found[:-1] if found[0] == found[-1] else found


LAND, ROCK = outline(RULES['coast']['shore']), outline(RULES['coast']['rim'])       # both clockwise from above


def joints():
    """Where one line of the shore ends and the next begins somewhere else, a straight wall stands between them: (the line before it, its two
    corners), with the ground on the right. They are banks, all of them."""
    order = [(name.lstrip('-'), LINES[name.lstrip('-')][::-1 if name.startswith('-') else 1]) for name in RULES['coast']['shore']]
    return [(name if name in BANKS else other, [line[-1], begin[0]]) for (name, line), (other, begin) in zip(order, order[1:] + order[:1]) if line[-1] != begin[0]]

# --- hills and hollows: x, y, radius, how deep, how high the rim ---

CRATERS = [(b['x'], b['z'], b['radius'], b['depth'], b.get('lip', 0)) for b in RULES['bowls'] if 'flat' not in b]
SNOWY = min(CRATERS, key=lambda c: hypot(c[0] - 35.4, c[1] + 49.2))                 # the one with moon dust around it, in the southeast
APRONS = [(-39.7, 58.4, 11.0), (18.5, 53.0, 12.0), (57.6, -35.5, 9.0), (-55.0, -26.0, 5.0), (66.0, -0.5, 5.0)]          # x, y, reach: rubble at the foot of rocks

# --- the four pictures: (place, bearing, degrees down, lens). The film is 36 mm wide, the pictures are 2688 x 1512 ---

CAMERAS = {
    'side1': ((-72.3, -112.1, 55.9), 32.11, 24.89, 30.79),
    'side2': ((68.0, 132.5, 68.0), 208.75, 27.1, 31.7),       # further back than it was painted from: so the whole rock is in the picture, as it is there
    'side3': ((-133.9, -27.5, 56.8), 75.28, 25.46, 30.00),
    'side4': ((3.1, -136.1, 60.0), 0.0, 25.91, 30.57),
}

# --- what the ground is made of. All of the south and east is ice, all of the northwest Moon dust; the rest lies on top ---

ICE = [
    # south of the canyon's branch, and everything east of the canyon
    [(-80, -90), (-80, -20), (-57, -23), (-46, -21), (-40, -12), (-32.4, -9), (-36, -3.5), (-37.5, 0), (-35, 6), (-30, 7), (-24, 3.5), (-6, 2), (0, 10), (0, 90),
     (95, 90), (95, -90)],
    # the pocket around the tall crystal
    [(1, 9), (-7, 7), (-20, 6.5), (-26, 8.5), (-28.5, 12), (-28.5, 21), (-25.5, 28), (-19.5, 32.5), (-12, 35), (-5, 35.5), (1, 40)],
]
MARS = [
    # the southwest, up to the canyon's branch
    [(-41, -55.5), (-43, -70), (-85, -70), (-85, -20), (-57, -23), (-46, -21), (-40, -12), (-32.4, -9), (-36.5, -3.5), (-38.5, 0), (-36, 7), (-30, 7.5), (-24, 3.5), (-6, 2),
     (-2, 0), (-2.5, -3.2), (-9, -4.4), (-15.5, -9.5), (-13, -11.5), (-14, -17), (-20.5, -20), (-23, -27.5), (-20, -33.5), (-24.5, -34.5), (-28, -38.5),
     (-25, -40), (-29, -44.5), (-33, -46), (-30, -51.5), (-28.5, -54), (-32, -53), (-36, -54.5)],
    # the round place in the middle of the east, and the desert behind it
    [(8.5, 30), (7.5, 24), (8.2, 16), (9, 9), (13, 4.5), (19, 1.8), (26, 3), (33, 1.0), (38, 1.5), (47, -1.8), (52, -0.5), (57, -2.5), (66, -5), (78, -6), (72, 0),
     (66, 1.8), (56, 4), (50, 5), (43, 7.5), (40, 14), (38, 22), (35.5, 28), (33, 35), (39.5, 46), (45, 54), (52, 90), (0, 90), (0, 47), (6, 45), (11, 40), (12, 35)],
    # the corner in the east, below its lava
    [(37, -19), (40, -22), (41.5, -26), (42, -31), (43.5, -36), (45, -40), (45.5, -44), (47, -60), (95, -60), (95, -5), (67, -5), (57, -8), (51, -14), (47, -18), (43, -19.6)],
    # red sand around the tall rocks and along the edge in the north
    [(-47.5, 74), (-49.5, 62), (-49, 53.5), (-44, 49.0), (-35, 50), (-29.5, 54), (-26.5, 59.5), (-19, 58.5), (-10, 55.5), (0, 54), (0, 90), (-60, 90)],
]
SNOWFIELD = [(25, 40), (30, 28), (38, 23), (40, 13), (50, 6), (60, 0), (74, -4), (74, 60), (25, 74)]           # where snow lies thick
# Loose patches: x, y, how far they reach along and across, yaw; and what they are.
PATCHES = [
    (-34.3, -19.6, 6.0, 4.4, 10, 'snow'), (16.2, 14.2, 3.9, 2.9, 0, 'snow'), (-44.0, 15.0, 5.0, 3.6, 20, 'snow'), (-19.4, 45.6, 2.6, 1.3, 0, 'mars'),
    (-21.5, 1.0, 5.0, 1.0, 0, 'mars'), (-24.0, 11.0, 6.0, 1.6, 10, 'mars'), (30.5, 9.5, 4.5, 2.6, 30, 'snow'), (37.0, 26.0, 7.0, 4.0, 20, 'mars'), (23.0, 6.5, 2.6, 1.4, 10, 'snow'),
    (-33.8, -52.0, 3.0, 1.2, 10, 'snow'), (28.0, 31.0, 5.0, 1.5, -20, 'snow'), (12.0, 29.0, 3.0, 2.0, 0, 'snow'), (40.0, 3.0, 5.0, 1.6, -10, 'snow'), (-60.0, -19.5, 3.0, 2.0, 0, 'mars'),
]

# --- things ---

THINGS, SHAPES = RULES['things'], RULES['shapes']


def middle(a, b):
    return (a[0] + b[0]) / 2, (a[1] + b[1]) / 2


def reach(a, b):
    return hypot(b[0] - a[0], b[1] - a[1])


def ends(thing):
    """From where to where something long goes: a bridge, for which slopes count, or a row."""
    shape = SHAPES[thing['look']][0]
    half = thing.get('wide', shape['length']) / 2 + (run(shape) if shape['kind'] == 'bridge' else 0)
    turn = radians(thing.get('yaw', 0))
    x, y = half * cos(turn), -half * sin(turn)
    return (thing['x'] - x, thing['z'] - y), (thing['x'] + x, thing['z'] + y)


def run(shape):
    """How long the slope of a bridge is, seen from above."""
    return shape['height'] / tan(radians(shape['rampAngle']))


BRIDGES = [ends(thing) for thing in THINGS if thing['look'].startswith('bridge-')]
MARKS = {'bridge-1': '', 'bridge-2': '>>> ~~', 'bridge-3': '>>> >> <<'}

# --- marks on the ground ---

# Where cars went: the middle between the wheels, and how dark the track is.
TRACKS = [
    # the southwest
    ([(-13.5, -6.5), (-16.5, -8.4), (-20, -12), (-22.8, -16.5), (-24.5, -21), (-27.5, -26), (-33.5, -31), (-40.5, -35.8), (-45, -41), (-47.2, -46), (-47.8, -52)], 0.9),
    ([(-33.5, 3), (-31.4, -0.5), (-27.5, -4.5), (-24.3, -9.5), (-23.2, -14), (-24.4, -20.6), (-25.7, -28), (-24.4, -35.4), (-21.4, -40.6), (-17.8, -47.5), (-16.4, -53.8), (-18.0, -60), (-20.8, -66)], 1.0),
    ([(-17, -34), (-22, -32.3), (-28, -30.8), (-34.5, -32.6), (-43.3, -37.6), (-49, -39.8), (-55, -41)], 0.8),
    ([(-14.5, -5.4), (-20.5, -6.6), (-25.5, -4.3), (-29.8, 0.4), (-33, 4.4)], 0.55),
    ([(-19, -32.6), (-26, -33.8), (-34, -35.5), (-43, -35.4), (-52, -34.2)], 0.5),
    ([(-26.5, -24.5), (-29.8, -29), (-36, -34.5), (-42.5, -40.5), (-45, -46), (-44.5, -51)], 0.55),
    # the fan in the south
    ([(-19.6, -44), (-17.4, -49.5), (-18.2, -55), (-21.5, -60.5), (-25, -64)], 0.75),
    ([(-18.6, -46), (-16.0, -51.5), (-14.8, -57), (-14.6, -65)], 0.6),
    ([(-21.5, -39.5), (-17.0, -45), (-14.2, -50), (-12.8, -56)], 0.35),
    # around the fridge and the tall crystal
    ([(-35.5, -5), (-38.7, -4.0), (-42.5, -0.6), (-46.4, 4), (-50.4, 9.6), (-52.6, 14.6), (-52.4, 19), (-49.6, 23.2), (-44.2, 26), (-37.6, 27.3), (-30.3, 29), (-23, 31.3), (-16.4, 32.4), (-8, 32.9)], 0.75),
    ([(-37.5, 2.2), (-41.2, 3.2), (-46.6, 7.6), (-49.6, 12.9), (-50.2, 17.3), (-47.5, 22), (-41, 24.6), (-33, 25.9), (-27.5, 29.6)], 0.6),
    ([(-32.4, 27.4), (-35.3, 21.8), (-34.8, 16.4), (-31.8, 12.6), (-27.0, 10.4), (-20, 10.6)], 0.55),
    ([(-29.5, 27.6), (-32.8, 21.6), (-32.4, 17), (-29.6, 13.2), (-24.6, 12)], 0.35),
    ([(-45.3, -5.4), (-44.1, 0.7), (-44.0, 6.4), (-40.4, 11.6)], 0.5),
    ([(-24.6, 42), (-28.2, 38.8), (-28.6, 35), (-25.4, 31.6)], 0.5),
    ([(-27.5, 44.6), (-31.5, 40.2), (-31.2, 35.4)], 0.3),
    # around the washing machine
    ([(8, -38.4), (12, -39.4), (17.4, -39.6), (23.4, -38.2), (28.6, -33.4), (31.4, -26.6), (32.4, -18.5), (33, -11), (34.6, -4.8), (39, -0.2), (45.5, 2.2)], 0.65),
    ([(9.5, -41), (16, -42), (24, -40.8), (31.3, -35.2), (34.2, -27)], 0.3),
    ([(9.5, -1.6), (14, -0.6), (20, 0.2), (26.5, -1.6)], 0.25),
]
# The round place, where they go in circles: middle, reach along and across, from which to which bearing, how dark.
SWIRLS = [(18.6, 15.6, 5.2, 5.0, 150, 400, 0.5), (19.4, 15.8, 7.4, 7.2, -60, 250, 0.7), (20.0, 16.4, 9.8, 9.6, 40, 330, 0.75), (20.6, 16.6, 12.2, 12.0, -100, 170, 0.7),
          (21.2, 17.0, 14.6, 13.8, 0, 130, 0.5), (17.0, 9.0, 5.4, 5.0, 60, 330, 0.6), (17.4, 9.4, 7.6, 7.2, 110, 300, 0.5), (24.5, 17, 9.5, 9, -30, 120, 0.5)]
# Cracks that nothing falls into: jagged lines, and how wide they begin.
CRACKS = [
    ([(-8.4, -46.2), (-12.0, -47.2), (-15.2, -45.2)], 0.30), ([(-12.0, -47.2), (-12.6, -50.5)], 0.16), ([(-6.6, -60.4), (-10.8, -58.8), (-13.0, -59.2)], 0.30),
    ([(-26.6, -55.4), (-23.4, -55.0), (-20.8, -55.3)], 0.22), ([(-28.3, -54.4), (-29.6, -51.4), (-28.8, -48.6)], 0.18), ([(3.0, -60.2), (6.2, -58.0)], 0.26),
    ([(7.8, -62.6), (10.2, -61.0), (13.6, -60.4)], 0.20), ([(-5.6, -20.4), (-10.0, -20.8), (-12.2, -23.4)], 0.18), ([(3.4, -17.6), (6.6, -19.8), (10.0, -19.4)], 0.18),
    ([(-6.6, -30.0), (-9.4, -28.6), (-12.6, -29.6)], 0.16), ([(0.2, -30.0), (3.0, -31.0), (5.0, -29.2)], 0.15), ([(-0.8, -43.0), (2.6, -44.0), (5.0, -42.4)], 0.18),
    ([(3.8, 23.4), (6.6, 25.6), (6.4, 28.8)], 0.18), ([(4.0, 36.0), (7.6, 37.0)], 0.16), ([(44.6, -46.0), (41.0, -46.4), (38.2, -44.4)], 0.18), ([(24.0, -61.6), (22.2, -58.0), (24.4, -55.0)], 0.22),
    ([(-60.2, -15.0), (-61.4, -12.4), (-58.8, -10.6), (-59.4, -8.8)], 0.26), ([(-51.0, -16.6), (-52.6, -14.6), (-50.8, -12.8)], 0.22), ([(-68.4, 1.6), (-65.2, 2.0), (-63.8, 0.8)], 0.24),
    ([(-52.0, -23.2), (-53.0, -25.6), (-51.2, -27.0)], 0.22), ([(-66.4, 24.6), (-63.0, 23.8), (-60.8, 24.8)], 0.2), ([(-54.0, -41.2), (-50.6, -39.8), (-48.4, -40.6)], 0.2),
]
GREY = [(40.5, 20.5, 4.0), (55.7, 6.1, 3.0), (36.0, 28.8, 2.4), (60.0, 4.0, 4.0)]      # moon dust on the snow: x, y, reach

# --- what grew or fell there ---

CRYSTALS = {'crystal-1': 15.6, 'crystal-2': 12.5, 'crystal-3': 12.4, 'crystal-4': 7.6}                              # how tall they are
# Tall rocks: height, radii below and above, how far off its middle the top stands; then the lower ones that lean on it, the same way
# (their place seen from the tall one); then how far away boulders lie.
ROCKS = {
    'crag-1': (17.5, 3.9, 1.05, (-0.6, 0.1), [(-6.2, 3.2, 9.9, 2.1, 0.50, (-0.7, 0.4)), (5.7, -2.9, 10.0, 2.2, 0.55, (-0.5, 0.2)), (0.7, -4.0, 4.7, 2.1, 1.0, (0.0, 0.5)), (3.6, -4.5, 3.2, 1.7, 0.9, (-0.2, 0.3)), (-2.6, -3.3, 3.4, 1.7, 0.8, (0.2, 0.3)),
        (0.6, 3.9, 7.4, 2.1, 1.1, (0.0, -0.4)), (-3.4, 4.6, 4.8, 2.0, 0.9, (0.3, -0.5)), (4.6, 1.8, 4.4, 1.8, 0.8, (-0.4, -0.2))], 10.0),
    'crag-2': (17.0, 4.2, 1.55, (0.7, 0.2), [(-3.3, -1.5, 9.8, 2.3, 1.15, (0.5, 0.2)), (3.3, -1.9, 8.5, 1.9, 0.75, (-0.5, 0.2)), (-7.2, -0.8, 4.6, 2.2, 1.0, (0.5, 0.1)), (-1.9, -4.1, 5.0, 1.9, 0.9, (0.2, 0.4)), (5.6, -3.3, 2.9, 1.4, 0.7, (-0.2, 0.2)), (-5.0, -4.0, 3.1, 1.8, 1.0, (0.3, 0.3)),
        (0.9, 3.7, 8.6, 2.2, 1.1, (-0.2, -0.5)), (-3.9, 3.8, 6.0, 2.1, 1.0, (0.4, -0.4)), (4.9, 2.4, 5.2, 2.0, 0.9, (-0.5, -0.2)), (2.6, 6.2, 3.2, 1.9, 1.0, (-0.1, -0.4))], 9.0),
    'crag-3': (8.6, 2.35, 0.85, (0.3, 0.1), [(-3.3, 0.9, 3.7, 1.5, 0.45, (1.3, -0.2)), (1.5, 1.3, 5.3, 1.4, 0.65, (-0.3, -0.2)), (-1.5, -1.5, 4.6, 1.4, 0.6, (0.4, 0.3)), (-0.9, -3.1, 3.2, 1.35, 0.55, (0.1, 0.5)), (1.4, -2.5, 4.1, 1.35, 0.7, (-0.1, 0.4)), (3.1, -0.2, 2.5, 1.2, 0.6, (-0.4, 0.0)),
        (-0.6, 3.0, 3.4, 1.4, 0.6, (0.1, -0.4))], 6.0),
}
SAND = dict(x=-72, y=-66, step=12, rows=[     # how pale the sand is, measured in the four pictures: dark and red along the edge, light where everybody drives; the first row in the south
    (0.25, 0.17, 0.12, 0.13, 0.15, 0.40, 0.43, 0.41, 0.35, 0.31, 0.27, 0.25, 0.25, 0.24), (0.19, 0.07, 0.11, 0.15, 0.17, 0.40, 0.47, 0.45, 0.38, 0.30, 0.24, 0.17, 0.10, 0.24),
    (0.02, 0.08, 0.19, 0.38, 0.50, 0.49, 0.52, 0.50, 0.43, 0.37, 0.27, 0.18, 0.07, 0.09), (0.00, 0.10, 0.27, 0.52, 0.60, 0.58, 0.60, 0.56, 0.50, 0.46, 0.36, 0.23, 0.16, 0.11),
    (0.08, 0.11, 0.16, 0.55, 0.68, 0.75, 0.75, 0.64, 0.55, 0.49, 0.47, 0.33, 0.18, 0.10), (0.36, 0.23, 0.24, 0.52, 0.69, 0.75, 0.78, 0.88, 0.85, 0.64, 0.48, 0.27, 0.19, 0.11),
    (0.39, 0.43, 0.26, 0.51, 0.67, 0.75, 0.85, 0.91, 0.92, 0.69, 0.55, 0.07, 0.09, 0.20), (0.37, 0.41, 0.39, 0.52, 0.65, 0.74, 0.85, 0.91, 0.92, 0.76, 0.63, 0.23, 0.28, 0.41),
    (0.26, 0.29, 0.24, 0.26, 0.43, 0.55, 0.73, 0.76, 0.77, 0.72, 0.68, 0.56, 0.52, 0.47), (0.15, 0.01, 0.05, 0.07, 0.07, 0.23, 0.22, 0.30, 0.46, 0.51, 0.56, 0.54, 0.51, 0.49),
    (0.09, 0.00, 0.03, 0.05, 0.10, 0.22, 0.27, 0.21, 0.28, 0.37, 0.44, 0.47, 0.47, 0.47), (0.09, 0.03, 0.07, 0.04, 0.16, 0.29, 0.29, 0.28, 0.27, 0.27, 0.34, 0.41, 0.43, 0.43),
    (0.09, 0.10, 0.10, 0.04, 0.19, 0.30, 0.26, 0.27, 0.30, 0.22, 0.31, 0.38, 0.39, 0.40)])
CRUSTS = [(-60.4, -20.0, 1.55), (-57.6, -21.4, 0.5), (-1.9, -34.6, 0.7), (57.6, -5.4, 0.9)]            # rocks that drift in the lava: x, y, reach
