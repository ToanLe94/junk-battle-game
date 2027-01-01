"""What is painted on the ice, as maps of numbers that look.ground() turns into colours: seen from above, north up. The strokes of the
brush come from the lava island's script (tools/arena/mix/paint.py), with the tracks and craters of this arena's layout."""

from math import cos, pi, sin

import numpy as np

import layout
import relief
from borrow import mix

_mix = mix('paint')
SIZE, MIDDLE = _mix.SIZE, _mix.MIDDLE
strokes = _mix.strokes


def tracks(dots=4096):
    """Where cars went: two smooth lines for each, darker and paler; here and there a second car went the same way."""
    sheet, dice = _mix.Sheet(dots), np.random.default_rng(3)
    for n, (points, much) in enumerate(layout.TRACKS):
        middle = _mix.curve(points)
        way = np.gradient(middle, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
        side = np.stack([-way[:, 1], way[:, 0]], 1)
        far = np.arange(len(middle)) * 0.35
        ends = np.clip(far / 7.0, 0, 1) * np.clip((far[-1] - far) / 7.0, 0, 1)
        for wheel in (-1, 1):
            for again in range(2 if much > 0.7 else 1):
                off = wheel * 1.10 + again * (0.75 + 0.5 * relief.noise(far, far * 0 + 3, 16, 40 + n))
                worn = 0.80 + 0.40 * relief.noise(far, far * 0 + wheel * 7 + again * 3, 7.0, 60 + n)
                sheet.line(middle + side * np.reshape(off, (-1, 1)), 0.20 if again else 0.25, np.clip((0.30 + 0.75 * much) * worn * ends * (0.60 if again else 1.0), 0, 1), soft=0.05)
    return sheet.map


def rims():
    """The craters as polygons: for each its corners as (bearing, how far out: the rim, the break in its wall, the foot), and tones for its planes."""
    dice, made = np.random.default_rng(12), []
    for cx, cy, r, depth, _ in layout.CRATERS:
        count = int(8 + r * 1.35)
        corners = [(2 * pi * (i + dice.uniform(-0.30, 0.30)) / count, dice.uniform(0.94, 1.04), dice.uniform(0.70, 0.82), dice.uniform(0.44, 0.60)) for i in range(count)]
        made.append((cx, cy, r, depth, corners, dice.uniform(-1, 1, (count, 4))))
    return made


def cracks(dots=4096):
    """Hair cracks: those of the layout, those that run out from the rims of the craters, and some behind the edges of the pits."""
    sheet, dice = _mix.Sheet(dots), np.random.default_rng(6)

    def crack(points, wide, forks=2):
        places = _mix.jagged(points, dice)
        thin = np.linspace(1, 0.12, len(places))
        sheet.line(places, thin * wide * 0.5, 1.0, soft=0.045)
        for _ in range(forks):
            i = int(dice.integers(1, max(2, len(places) - 1)))
            way = places[min(i + 1, len(places) - 1)] - places[i - 1]
            turn = dice.choice((-1, 1)) * dice.uniform(0.6, 1.2)
            way = np.array([way[0] * cos(turn) - way[1] * sin(turn), way[0] * sin(turn) + way[1] * cos(turn)])
            way = way / (np.hypot(*way) + 1e-9) * dice.uniform(0.8, 2.6)
            fork = _mix.jagged([places[i], places[i] + way], dice, 0.5, 0.15)
            sheet.line(fork, np.linspace(1, 0.2, len(fork)) * wide * 0.4 * thin[i], 0.9, soft=0.045)

    for points, wide in layout.CRACKS:
        crack(points, wide)
    for cx, cy, r, depth, _ in layout.CRATERS:
        if depth < 1:
            continue
        for i in range(int(2 + r * 0.6)):
            a = 2 * pi * (i + dice.uniform(-0.35, 0.35)) / int(2 + r * 0.6)
            far = r * dice.uniform(1.25, 1.75)
            crack([(cx + r * 1.02 * sin(a), cy + r * 1.02 * cos(a)), (cx + far * sin(a + dice.uniform(-0.25, 0.25)), cy + far * cos(a))], dice.uniform(0.12, 0.26), int(dice.integers(0, 2)))
    for cx, cy, r, depth, corners, _ in rims():                                    # the rim itself, drawn with a pen that lifts off now and then
        ring = [np.array((cx + r * q * sin(a), cy + r * q * cos(a))) for a, q, _, _ in corners]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            if dice.random() < 0.88:
                sheet.line(np.array([a, (a + b) / 2, b]), np.array((0.055, 0.085, 0.055)) * min(1.0, 0.5 + depth * 0.3), min(1.0, 0.45 + depth * 0.25), soft=0.04)
    for pit in layout.PITS:
        for i, (x, y) in enumerate(pit):
            if dice.random() < 0.30:
                (ax, ay), (bx, by) = pit[i - 1], pit[(i + 1) % len(pit)]
                way = np.array([-(by - ay), bx - ax]) / (np.hypot(bx - ax, by - ay) + 1e-9)              # away from the pit
                crack([(x, y), (x + way[0] * dice.uniform(1.0, 3.4), y + way[1] * dice.uniform(1.0, 3.4))], dice.uniform(0.10, 0.22), int(dice.integers(0, 2)))
    return sheet.map


def lay(dots=1024):
    """Three maps: how thick the snow lies, how near the edge of a pit is (1: there), and what is the floor of one."""
    x, y = _mix.squares(dots)
    far = np.hypot(x, y)
    pits = relief.to_pits(x, y)
    snow = 0.40 + 0.18 * relief.smooth(-50, 10, y) + 0.45 * relief.smooth(61.5, 66, far)
    for cx, cy, rx, ry, yaw, much in layout.DRIFTS:
        snow = snow + much * relief.smooth(1.0, 0.25, relief.oval(x, y, cx, cy, rx, ry, yaw))
    for cx, cy, r, *_ in layout.CRATERS:
        q = np.hypot(x - cx, y - cy) / r
        snow = np.maximum(snow, relief.smooth(1.55, 1.05, q) * relief.smooth(0.90, 1.0, q) * 0.95)
    for thing in layout.THINGS:                                                    # snow blown against what stands there
        if thing['look'].startswith('crystal') or thing['look'] in ('oven', 'washer'):
            r = max(s.get('radius', s.get('width', 0) / 2) + np.hypot(s.get('x', 0), s.get('z', 0)) for s in layout.SHAPES[thing['look']]) * thing.get('size', 1)
            snow = np.maximum(snow, relief.smooth(r + 2.4, r + 0.3, np.hypot(x - thing['x'], y - thing['z'])) * 0.95)
    snow = np.maximum(snow, relief.smooth(-2.6, -0.3, pits) * 0.95 * (pits < 0))
    return np.stack([np.clip(snow, 0, 1), relief.smooth(1.4, 0.0, np.abs(pits)), (pits > 0).astype(np.float32)], -1)


def to_slick(x, y):
    """How many metres inside a patch of slick ice a place lies, less than 0 outside. The rules of the game know smooth ovals; the line that one
    sees wanders a foot's length around them."""
    inside = np.full(x.shape, -99, np.float32)
    for o in layout.SLICK:
        inside = np.maximum(inside, (1 - relief.oval(x, y, o['x'], o['z'], o['width'], o['length'], o['yaw'])) * min(o['width'], o['length']))
    return inside + 0.30 * relief.noise(x, y, 2.1, 71) + 0.10 * relief.noise(x, y, 0.7, 72)


def slick(dots=4096):
    """Three maps: where the ice is bare and slick, the snow that was pushed to its edge, and the scratches in it."""
    x, y = _mix.squares(dots)
    near = to_slick(x, y)
    sheet, dice = _mix.Sheet(dots), np.random.default_rng(8)
    for o in layout.SLICK:                                                         # wheels that lost their hold: arcs, two by two, across all of it
        yaw = np.radians(o['yaw'])
        along, across = np.array((sin(yaw), cos(yaw))), np.array((cos(yaw), -sin(yaw)))
        for _ in range(int(2 + o['length'] * 0.9)):
            at = np.array((o['x'], o['z'])) + along * dice.uniform(-0.8, 0.8) * o['length'] + across * dice.uniform(-0.8, 0.8) * o['width']
            way, bend, long = yaw + dice.uniform(-0.55, 0.55), dice.uniform(-0.16, 0.16), dice.uniform(1.4, 5.0)
            places = []
            for i in range(14):
                places.append(at.copy())
                at += np.array((sin(way), cos(way))) * long / 13
                way += bend * long / 13
            thin = np.sin(np.linspace(0.15, pi - 0.15, 14))
            for off in ((0.0,) if dice.random() < 0.5 else (0.0, 0.34)):
                sheet.line(np.array(places) + across * off, thin * dice.uniform(0.018, 0.045), dice.uniform(0.45, 1.0), soft=0.035)
    bank = relief.smooth(-0.95, -0.12, near + 0.35 * relief.noise(x, y, 2.6, 73)) * (near < 0.10)
    return np.stack([relief.smooth(-0.03, 0.05, near), bank, sheet.map * (near > 0)], -1)


def facets(dots=2048):
    """The walls of the craters, cut into broad planes: how light each plane is (0.5 is nothing special), and how much of a wall a place is."""
    x, y = _mix.squares(dots)
    light, much = np.full(x.shape, 0.5, np.float32), np.zeros(x.shape, np.float32)
    for cx, cy, r, depth, corners, tones in rims():
        grow = r * 1.2
        window = tuple(slice(max(0, int(((c - grow - m) / SIZE + 0.5) * dots)), int(((c + grow - m) / SIZE + 0.5) * dots) + 1) for c, m in ((cy, MIDDLE[1]), (cx, MIDDLE[0])))
        dx, dy = x[window] - cx, y[window] - cy
        turn, q = np.arctan2(dx, dy) % (2 * pi), np.hypot(dx, dy) / r
        value, wall = np.full(q.shape, 0.5, np.float32), np.zeros(q.shape, np.float32)
        count = len(corners)
        for i, (a, rim_a, mid_a, low_a) in enumerate(corners):
            b, rim_b, mid_b, low_b = corners[(i + 1) % count]
            span = (b - a) % (2 * pi)
            u = ((turn - a) % (2 * pi)) / span
            here = u <= 1
            rim, mid, low = rim_a + (rim_b - rim_a) * u, mid_a + (mid_b - mid_a) * u, low_a + (low_b - low_a) * u
            t = np.where(q > mid, (q - mid) / np.maximum(rim - mid, 0.05), (q - low) / np.maximum(mid - low, 0.05))                        # up a plane, 0 to 1
            first = (u > t) if i % 2 else (u + t < 1)                              # every plane is broken in two, across
            plane = np.where(q > mid, np.where(first, tones[i][0], tones[i][1]), np.where(first, tones[i][2], tones[i][3]))
            facing = a + span / 2
            shade = 0.40 - 0.33 * (sin(facing) * 0.70 + cos(facing) * 0.72)        # what looks away from the sun, and to the south, is dark
            shade = shade + 0.15 * plane + 0.05 * (q > mid)
            value = np.where(here, shade, value)
            wall = np.where(here, relief.smooth(0.0, 0.03, rim - q) * relief.smooth(0.0, 0.03, q - low), wall)
        wall = wall * min(1.0, 0.35 + depth * 0.5)
        part = much[window]
        light[window] = np.where(wall > part, value, light[window])
        much[window] = np.maximum(part, wall)
    return np.stack([np.clip(light, 0, 1), much, much], -1)
