"""Where everything lies in the ice arena: a plain of ice and snow with a fence of energy around it, craters, and pits with steep walls.

What the rules of the game know as well comes from data/arenas.json: the pits, the hills and craters, and every thing that stands
there. What is only painted, or only there to be looked at, stands here. It was measured in the pictures of
Mockup-References/Arena_3dEnvironment/Environment_4 (4_4, and 4_1 for the sky). Metres, x to the east, y to the north, z up. A bearing
or a `yaw` is clockwise from above, in degrees, 0 in the north.
"""

import json
import os
from math import cos, hypot, radians, sin, tan

ID = 'ice'
RULES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'data', 'arenas.json'), encoding='utf8'))[ID]


def shown():
    """The part of the list that the model for the game shows. It goes into the file: a test compares the two."""
    coast = {key: RULES['coast'][key] for key in ('level', 'lines', 'pits', 'slopes')}
    return {**{key: RULES[key] for key in ('bowls', 'hills', 'shapes', 'things', 'slick')}, 'coast': coast}


THINGS, SHAPES = RULES['things'], RULES['shapes']
LINES = {name: [tuple(corner) for corner in corners] for name, corners in RULES['coast']['lines'].items()}
PITS = [LINES[name] for name in RULES['coast']['pits']]              # clockwise from above
SLOPES = RULES['coast']['slopes']                                    # the ways out of them: they climb along their yaw
LEVEL = RULES['coast']['level']                                      # how high the floor of the pits lies
CRATERS = [(b['x'], b['z'], b['radius'], b['depth'], b.get('lip', 0)) for b in RULES['bowls']]
RADIUS = RULES['radius']
SLICK = RULES['slick']                                               # ovals of ice on which cars slide, a few to a patch


def reach(a, b):
    return hypot(b[0] - a[0], b[1] - a[1])


def middle(a, b):
    return (a[0] + b[0]) / 2, (a[1] + b[1]) / 2


def run(shape):
    """How long the slope of a bridge is, seen from above."""
    return shape['height'] / tan(radians(shape['rampAngle']))


def polar(bearing, far):
    return far * sin(radians(bearing)), far * cos(radians(bearing))


# --- cameras: (place, bearing, degrees down, lens). The film is 36 mm wide, the pictures are 2688 x 1512 ---

CAMERAS = {
    'sky': ((0.0, -117.0, 40.0), 0.0, 13.0, 21.5),                   # as 4_1: with the planet over the horizon. That picture bends its ground, no camera can
    'drive': ((-9.0, -49.0, 5.4), 8.0, 4.0, 24.0),
    'pit': ((-31.0, -1.0, 6.5), 62.0, 17.0, 28.0),
    'top': ((0.0, 0.0, 190.0), 0.0, 90.0, 50.0),
    'high': ((0.0, -142.5, 84.7), 0.0, 32.3, 45.1),                  # 4_4
}

# --- the fence ---

RING = 61.15                                                         # how far out its middle stands
CYAN, LILAC = 'c', 'p'
# From post to post around the ring: where a stretch begins and ends, and the colours of its sheets, clockwise. Between them stand the gates.
FENCE = [
    (244.6, 279.4, 'pccpc'), (279.4, 307.6, 'ccpc'), (307.6, 319.0, 'cp'), (319.0, 336.6, 'ccc'), (336.6, 347.3, 'cc'), (347.3, 378.0, 'cccpc'), (378.0, 386.0, 'cp'),
    (386.0, 403.8, 'ccc'), (403.8, 415.3, 'pc'), (415.3, 440.7, 'ccpp'), (440.7, 477.0, 'cpcpc'), (126.2, 140.6, 'pc'), (140.6, 220.5, 'ccppccpc'), (220.5, 235.4, 'pc'),
]
# Lattice masts with two antennas: bearing, distance, how high.
MASTS = [(307.6, 62.6, 12.4), (347.3, 62.6, 12.4), (18.0, 62.6, 12.4), (55.3, 62.6, 12.4), (279.4, 64.6, 12.0), (80.7, 64.6, 12.0), (220.5, 64.8, 12.0), (140.6, 64.8, 12.0)]
TOWERS = [(319.0, 62.4), (403.8, 62.4)]                              # beside the gates in the north
FLOODLIGHTS = [(-64.9, 39.5, 118.0), (64.9, 39.5, -118.0)]           # x, y, and the bearing they shine to
JUNK = dict(fridge=(-26.5, 74.5), washer=(37.2, 77.0))               # half sunk outside
# Ice cliffs outside: the foot of their wall as (x, y, how high the top is above it), the arena on the right of the way, and how far back the top goes.
CLIFFS = [
    [(-90, -8, 0.8), (-84, 6, 4.6), (-78.0, 20, 8.0), (-73.5, 31, 9.2), (-68.5, 41, 10.4), (-62.5, 46.5, 12.4), (-58.0, 52, 14.0), (-55.5, 61, 14.6), (-53.0, 69, 13.4), (-54.0, 81, 9.5), (-58.0, 96, 1.2)],
    [(55.0, 95, 1.2), (50.0, 81, 9.0), (47.5, 69, 12.2), (51.0, 60.5, 12.6), (58.0, 57.0, 11.6), (63.5, 52.5, 10.6), (67.5, 46.0, 9.6), (73.0, 41.5, 9.2), (77.5, 32, 9.2), (81.0, 21, 8.0), (86.0, 6, 4.6), (92.0, -8, 0.8)],
]
# Rises in the snow far out: bearing, distance, how wide, deep and high.
SWELLS = [(-150, 105, 40, 16, 4.0), (-118, 120, 44, 22, 6.5), (-95, 150, 60, 30, 12.0), (-8, 128, 44, 14, 3.2), (12, 150, 52, 20, 5.0), (30, 175, 60, 24, 6.0), (96, 140, 56, 28, 11.0), (122, 112, 40, 20, 5.5), (152, 108, 44, 16, 4.2), (178, 125, 60, 22, 5.0),
          (-60, 190, 90, 40, 20.0), (62, 200, 90, 40, 19.0), (-32, 185, 60, 22, 9.5), (205, 160, 60, 26, 9.0), (-14, 235, 90, 30, 14.0), (14, 260, 110, 30, 13.0), (140, 200, 100, 36, 15.0), (-135, 200, 100, 36, 16.0), (175, 230, 120, 36, 14.0)]

# --- marks on the ground ---

# Where cars went: the middle between the wheels, and how dark the track is.
TRACKS = [
    ([(-44.0, 18.6), (-47.9, 14.7), (-51.6, 9.7), (-51.8, 3.7), (-49.2, -5.3), (-45.3, -13.5), (-40.9, -21.8), (-36.2, -28.7), (-31.5, -34.0), (-26.9, -37.7), (-21.1, -40.6), (-15.2, -42.1), (-9.1, -43.1)], 0.85),
    ([(-46.0, 16.0), (-49.8, 9.0), (-49.6, 1.7), (-46.6, -8.0), (-43.2, -15.8), (-39.4, -21.6), (-34.7, -23.8), (-31.3, -22.6), (-27.5, -20.2), (-23.2, -18.6)], 0.65),
    ([(-30.5, -21.8), (-32.5, -25.7), (-32.8, -29.8), (-29.6, -34.0), (-23.2, -37.3), (-16.1, -38.0), (-9.2, -35.0), (-4.3, -28.7), (-1.7, -22.6), (2.0, -18.2), (7.7, -16.2), (15.0, -15.0)], 0.95),
    ([(-23.2, -14.4), (-19.5, -17.7), (-13.3, -20.6), (-7.3, -20.0), (-3.6, -21.0), (-2.2, -24.9), (-4.6, -31.5), (-8.0, -36.8)], 0.7),
    ([(-24.1, 15.8), (-27.8, 8.5), (-28.6, 2.6), (-25.8, -6.2), (-21.1, -11.7), (-14.6, -15.2), (-6.5, -16.5), (2.0, -15.9), (10.2, -14.6), (18.1, -12.4)], 0.95),
    ([(-25.4, 1.4), (-23.4, -5.6), (-18.4, -12.4), (-17.1, -16.1), (-18.0, -19.4), (-21.7, -23.8), (-24.6, -26.4)], 0.6),
    ([(-8.2, -29.4), (-9.7, -34.3), (-8.5, -39.6), (-3.9, -43.4), (4.0, -45.5), (13.1, -45.2), (22.3, -42.1), (29.7, -37.0), (34.9, -30.1), (36.1, -23.4), (33.5, -19.0), (28.4, -15.6)], 0.95),
    ([(-6.8, -31.5), (-7.4, -36.4), (-4.8, -40.3), (1.7, -43.1), (10.9, -43.7), (20.0, -40.9), (27.8, -35.7), (32.8, -29.4)], 0.55),
    ([(52.4, 16.0), (54.6, 8.4), (53.4, -0.4), (48.6, -10.8), (42.6, -17.7), (38.9, -25.7), (35.1, -32.9)], 0.8),
    ([(50.0, -8.0), (46.0, -13.6), (40.3, -17.2), (33.4, -17.2), (28.0, -13.2)], 0.6),
    ([(10.6, 38.8), (9.4, 31.0), (11.2, 22.4), (17.0, 17.6), (24.6, 13.0), (27.7, 6.8), (25.6, 1.8)], 0.6),
    ([(-8.2, 13.7), (-7.4, 7.6), (-1.2, 2.5), (5.4, 3.2), (8.4, 9.6), (6.0, 14.8), (-0.4, 16.4), (-6.4, 14.2)], 0.45),
    ([(-20.6, 43.7), (-26.5, 40.8), (-28.8, 35.7), (-26.6, 29.4), (-20.4, 22.8), (-15.0, 19.0)], 0.5),
    ([(-24.7, 52.0), (-12.3, 53.4), (-2.4, 49.9), (8.5, 51.3), (18.0, 53.4), (28.0, 47.6), (36.0, 40.4), (44.6, 30.4), (50.6, 20.4)], 0.55),
    ([(33.0, 12.0), (30.4, 4.0), (32.4, -4.6), (38.8, -10.4), (44.0, -15.0)], 0.45),
]
SWIRLS = [(0.0, 7.6, 7.6, 6.6, 0, 360, 0.30), (0.0, 7.6, 11.0, 9.6, 40, 300, 0.22), (-24.0, -29.0, 12.0, 9.0, 0, 360, 0.22), (14.8, -26.6, 13.0, 12.0, 60, 330, 0.24), (24.0, 18.0, 13.0, 13.0, 120, 330, 0.18)]
# Long cracks in the ice: jagged lines, and how wide they begin. Around the craters paint.py adds more.
CRACKS = [
    ([(-24.4, -42.0), (-19.6, -45.0), (-17.4, -49.4), (-12.0, -51.6)], 0.30), ([(-17.4, -49.4), (-19.0, -54.6)], 0.20), ([(7.6, -49.6), (13.4, -52.0), (18.4, -50.4)], 0.26), ([(-41.0, -36.6), (-45.0, -33.4), (-46.4, -29.0)], 0.22),
    ([(35.4, -45.8), (39.4, -41.8), (44.4, -40.6)], 0.24), ([(-5.0, -26.6), (-9.6, -23.8), (-13.2, -24.0)], 0.15), ([(47.0, -30.4), (43.8, -26.0), (45.6, -21.0)], 0.2), ([(-52.4, 22.0), (-47.6, 19.0), (-43.0, 20.4)], 0.18),
    ([(20.0, 36.4), (24.6, 39.6), (30.0, 39.0)], 0.18), ([(-38.4, 41.0), (-33.6, 44.4), (-29.0, 43.0)], 0.2), ([(-4.0, 19.4), (-7.4, 23.2), (-6.4, 28.0)], 0.16), ([(27.4, 53.0), (33.0, 49.4), (36.6, 45.0)], 0.2),
]
# Where the snow lies thick and pale, and where the wind has swept the ice bare: x, y, how far that reaches along and across, yaw, how much.
DRIFTS = [
    (0, 26, 46, 26, 0, 0.55), (-38, 20, 20, 24, 0, 0.45), (40, 18, 18, 26, 0, 0.45), (15, -27, 13, 11, 0, 0.55), (0, 8, 13, 12, 0, 0.35), (-28, -14, 7, 6, 0, 0.4), (-52, -28, 9, 16, 20, 0.4), (52, -32, 9, 16, -20, 0.45), (6, -11, 22, 5, 5, 0.3),
    (-16, -50, 17, 8, 20, -0.55), (12, -51, 22, 7, -8, -0.45), (-34, -40, 12, 12, 0, -0.4), (30, -48, 12, 8, 30, -0.4), (-6, -28, 7, 10, 0, -0.35), (-36, -8, 9, 9, 0, -0.35), (44, -12, 9, 9, 0, -0.35), (24, -10, 9, 5, 0, -0.35), (0, 52, 30, 6, 0, -0.2),
]
