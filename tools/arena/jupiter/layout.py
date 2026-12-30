"""Where everything stands.

The decks, the bridges and all that a car can hit are in data/arenas.json: the rules of the game read them from there, and so
does this. The rest is here, read off Mockup-References/Arena_3dEnvironment/Environment_5.png: the paint on the floors, and what
no car can reach.

Bearings are in degrees clockwise from north, which is where the reference looks. On a deck, y runs to the hub and x to the
right of that; `yaw` turns a thing clockwise. Angles around a deck count the same way, from its side to the hub. The z of the
game is y here, and its y is z.
"""

import json
import os
from math import atan2, cos, degrees, hypot, radians, sin

from mathutils import Vector

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'data', 'arenas.json'), encoding='utf-8') as file:
    RULES = json.load(file)['jupiter']

FLOORS, LINKS, WIDE = RULES['floors'], RULES['bridges']['links'], RULES['bridges']['width']
TURN = FLOORS['hub']['yaw']         # the bearing of the first deck
DECKS = [name for name in FLOORS if name != 'hub']


def shown():
    """The part of the rules that shows. When it changes, the model has to be built again."""
    return {name: RULES[name] for name in ('floors', 'bridges', 'shapes', 'things')}


# --- places ---

def frame(name):
    """Where a deck stands and how it is turned: its middle, and the bearing its y axis looks along."""
    floor = FLOORS[name]
    return Vector((floor['x'], floor['z'], floor['height'])), floor['yaw']


def spot(name, x, y, z=0.0):
    """A place on a deck, in the metres of the world."""
    middle, turn = frame(name)
    a = radians(turn)
    return middle + Vector((x * cos(a) + y * sin(a), -x * sin(a) + y * cos(a), z))


def corners_of(name):
    """The outline of a deck as (angle, distance from its middle)."""
    return sorted((degrees(atan2(x, y)) % 360, hypot(x, y)) for x, y in FLOORS[name]['corners'])


def side(name, angle):
    """The side of a deck that lies nearest to an angle: (its middle, the bearing it looks along, half its length)."""
    corners = corners_of(name)
    found = []
    for (a, r), (b, q) in zip(corners, corners[1:] + corners[:1]):
        one, two = Vector((r * sin(radians(a)), r * cos(radians(a)))), Vector((q * sin(radians(b)), q * cos(radians(b))))
        middle, way = (one + two) / 2, two - one
        off = abs((degrees(atan2(middle.x, middle.y)) - angle + 180) % 360 - 180)
        found.append((off, middle, degrees(atan2(-way.y, way.x)), way.length / 2))
    return min(found, key=lambda f: f[0])[1:]


def on_side(name, angle, along, back):
    """A place beside a side of a deck: `along` it (clockwise is right) and `back` from it, in the metres of the deck."""
    middle, looks, _ = side(name, angle)
    t = radians(looks)
    return middle.x - sin(t) * back + cos(t) * along, middle.y - cos(t) * back - sin(t) * along, looks


def edge(name, way):
    """How far it is from the middle of a deck to its edge, along a direction of the world."""
    middle, turn = frame(name)
    a = radians(turn)
    x, y = way.x * cos(a) - way.y * sin(a), way.x * sin(a) + way.y * cos(a)
    corners = [Vector(c) for c in FLOORS[name]['corners']]
    found = []
    for a, b in zip(corners, corners[1:] + corners[:1]):           # clockwise, so outwards is to the left
        out = Vector((a.y - b.y, b.x - a.x)).normalized()
        if out.x * x + out.y * y > 1e-9:
            found.append(a.dot(out) / (out.x * x + out.y * y))
    return min(found)


def way_of(link):
    """A bridge: (its two ends on the edges of its decks, the lower one first, and its look)."""
    one, other = sorted((link['from'], link['to']), key=lambda name: FLOORS[name]['height'])
    a, b = frame(one)[0], frame(other)[0]
    way = Vector((b.x - a.x, b.y - a.y, 0)).normalized()
    return a + way * edge(one, way), b - way * edge(other, -way), link['look']


# --- the camera of the reference: millimetres on a 36 mm sensor, metres, degrees down ---

CAMERA = dict(lens=25.30, at=(0.48, -92.81, 30.78), down=20.12)
LENS, DOWN, EYE = CAMERA['lens'] / 36 * 2688, radians(CAMERA['down']), Vector(CAMERA['at'])


def aim(px, py, far):
    """The place seen at a dot of the reference, so many metres away over the ground; and how many metres a dot is there."""
    u, v = (px - 1344) / LENS, (756 - py) / LENS
    way = Vector((u, cos(DOWN) + v * sin(DOWN), -sin(DOWN) + v * cos(DOWN)))
    way *= far / (way.x ** 2 + way.y ** 2) ** 0.5
    depth = way.y * cos(DOWN) - way.z * sin(DOWN)
    return EYE + way, depth / LENS


def seen(place):
    """The other way round: the dot of the reference on which a place lies (for places before its camera)."""
    way = Vector(place) - EYE
    depth, up = way.y * cos(DOWN) - way.z * sin(DOWN), way.y * sin(DOWN) + way.z * cos(DOWN)
    return 1344 + way.x / depth * LENS, 756 - up / depth * LENS, depth


# --- paint on the floors: x, y on the deck ---

RINGS = {'south': (0.1, 0.4, 4.6), 'southeast': (0.8, 2.7, 4.0)}                                    # and how wide
MARKS = {'west': [(4.6, 6.5, 40), (-1.5, -6.0, 100)], 'east': [(6.8, 6.4, 60)], 'hub': [(2.6, -0.6, 70), (4.6, -1.8, 100)]}        # and how they are turned
TOWERS = {'north': 5.9, 'southeast': -5.1, 'south': 5.8}          # how they are turned, in degrees
GATE = 187          # the side of the south deck where the ramp comes up that leads into the arena


def ways_out(name):
    """The sides of a deck with a strip of arrows before them: every way out."""
    return [k * 60 for k in range(6)] if name == 'hub' else [0, 60, 300] + ([GATE] if name == 'south' else [])


# --- what floats and what stands far off, in metres from the hub, x to the east and y to the north ---

DISCS = [(-18.6, -12.9, 0.5), (19.6, -4.8, 0.3)]
SAUCER = (-55.2, 46.3, 7.2)
# Bolts that the reference shows: from a dot of the picture to another, at so many metres, and how thick.
BOLTS = [((1204, 1392), (1180, 1500), 41, 0.17), ((1210, 1400), (1262, 1520), 41, 0.12), ((1790, 1290), (1700, 1490), 44, 0.18), ((1772, 1420), (1812, 1475), 44, 0.09), ((152, 880), (118, 948), 70, 0.12), ((172, 890), (200, 985), 70, 0.13),
         ((262, 1050), (200, 1130), 50, 0.10), ((1252, 872), (1246, 965), 88, 0.16), ((1300, 885), (1322, 985), 88, 0.09), ((1452, 862), (1428, 966), 88, 0.16), ((1366, 960), (1356, 1000), 86, 0.10), ((1530, 1352), (1660, 1392), 40, 0.05), ((1628, 1378), (1700, 1400), 40, 0.04)]
PILLARS = [(17.1, b) for b in (0, 60, 120, 240, 300)] + [(25.6, 240), (25.6, 60)]           # distance from the hub, bearing from the first deck
#            x, y, where it leaves the clouds, top, how wide, how deep, colour, where its front looks, the side its branch is on
MONOLITHS = [(-72.7, 38.1, -2.3, 28.2, 12.0, 10.4, 'orange', 112, -1), (-39.0, 133.8, -15.4, 21.2, 10.2, 8.0, 'cyan', 150, -1), (-32.7, 205.4, -25.9, -1.0, 9.2, 6.4, 'orange', 156, -1),
             (81.6, 79.2, -8.9, 25.8, 10.8, 9.4, 'cyan', 229, 1), (93.4, 150.3, -22.7, -1.6, 8.8, 7.2, 'orange', 223, 1), (90.2, 53.4, -8.7, 8.4, 9.4, 8.6, 'orange', 239, 1),
             (150.0, -70.0, -8.0, 22.0, 14.0, 10.0, 'cyan', 268, 1), (-120.0, -110.0, -8.0, 26.0, 15.0, 10.0, 'cyan', 72, -1), (52.0, -190.0, -12.0, 12.0, 13.0, 9.0, 'orange', 318, 1), (-170.0, -30.0, -10.0, 16.0, 14.0, 9.0, 'orange', 118, 1)]
