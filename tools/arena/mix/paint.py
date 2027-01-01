"""What is painted on the ground, as maps of numbers that look.ground() turns into colours: seen from above, north up. The borders
are kept as distances, so the shader can tear them as finely as a picture needs."""

from math import cos, hypot, pi, radians, sin

import numpy as np

import layout
import relief

SIZE, MIDDLE = 160.0, (2.0, 4.5)        # metres across, and the place in the middle
SPREAD = 16.0                           # metres of distance that a map of borders holds, from edge to edge


def squares(dots):
    """The places in the middle of all dots: x and y, the first row in the south."""
    at = (np.arange(dots, dtype=np.float32) + 0.5) / dots - 0.5
    return np.meshgrid(at * SIZE + MIDDLE[0], at * SIZE + MIDDLE[1])


def curve(points, step=0.35):
    """A smooth line through these points, as places `step` metres apart."""
    p = np.array([points[0], *points, points[-1]], np.float32)
    made = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        n = max(2, int(np.hypot(*(c - b)) / step))
        t = (np.arange(n) / n)[:, None]
        made.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(made + [p[-1:]])


class Sheet:
    """A map one draws lines on. More is darker; where lines cross, the darker one stays."""

    def __init__(self, dots):
        self.dots, self.per = dots, dots / SIZE
        self.map = np.zeros((dots, dots), np.float32)

    def line(self, places, half, much, tread=0.0, soft=0.05, begin=0.0):
        """A band along `places`, `half` metres to each side. `half` and `much` may be one number for each place. `tread` is how
        deep the pattern of a tyre shows."""
        places = np.asarray(places, np.float32)
        half, much = np.broadcast_to(half, len(places)), np.broadcast_to(much, len(places))
        gone = begin
        for n in range(len(places) - 1):
            a, b = places[n], places[n + 1]
            way = b - a
            long = float(np.hypot(*way))
            if long < 1e-6:
                continue
            reach = max(half[n], half[n + 1]) + 2 * soft
            low = ((np.minimum(a, b) - reach - np.array(MIDDLE)) / SIZE + 0.5) * self.dots
            high = ((np.maximum(a, b) + reach - np.array(MIDDLE)) / SIZE + 0.5) * self.dots
            i0, j0 = np.maximum(np.floor(low).astype(int), 0)
            i1, j1 = np.minimum(np.ceil(high).astype(int) + 1, self.dots)
            if i0 >= i1 or j0 >= j1:
                gone += long
                continue
            x = ((np.arange(i0, i1, dtype=np.float32) + 0.5) / self.dots - 0.5) * SIZE + MIDDLE[0] - a[0]
            y = (((np.arange(j0, j1, dtype=np.float32) + 0.5) / self.dots - 0.5) * SIZE + MIDDLE[1] - a[1])[:, None]
            u = (x * way[0] + y * way[1]) / long
            v = (x * -way[1] + y * way[0]) / long
            t = np.clip(u / long, 0, 1)
            far = np.hypot(u - t * long, v)
            wide = half[n] + (half[n + 1] - half[n]) * t
            ink = np.clip((wide - far) / soft + 0.5, 0, 1) * (much[n] + (much[n + 1] - much[n]) * t)
            if tread:
                s = (gone + u) / 0.42 + np.abs(v) * 1.2                             # chevrons
                ink = ink * (1 - tread * np.clip(1.6 * np.abs((s % 1) - 0.5) * 2 - 0.55, 0, 1)) * (1 - 0.6 * tread * (np.abs(v) < 0.035)) * (0.80 + 0.20 * (np.abs(v) > wide - 0.08))      # and a sharper mark at its edges
            part = self.map[j0:j1, i0:i1]
            np.maximum(part, ink, out=part)
            gone += long


def tracks(dots=4096):
    """Tyre tracks, darker and paler as cars leave them."""
    sheet, dice = Sheet(dots), np.random.default_rng(3)
    for n, (points, much) in enumerate(layout.TRACKS):
        middle = curve(points)
        way = np.gradient(middle, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
        side = np.stack([-way[:, 1], way[:, 0]], 1)
        far = np.arange(len(middle)) * 0.35
        ends = np.clip(far / 3.0, 0, 1) * np.clip((far[-1] - far) / 3.0, 0, 1) if n else 1.0
        for wheel in (-1, 1):
            for again in range(2 if much > 0.7 else 1):                             # some went the same way twice, not quite
                off = wheel * 1.15 + (again * dice.uniform(0.35, 0.75) * dice.choice((-1, 1)) + 0.3 * relief.noise(far, far * 0 + again, 14, 40 + n) * again)
                worn = 0.72 + 0.45 * relief.noise(far, far * 0 + wheel * 7 + again * 3, 5.0, 60 + n)
                sheet.line(middle + side * np.reshape(off, (-1, 1)), 0.27, np.clip((0.34 + 0.86 * much) * worn * ends * (0.66 if again else 1.0), 0, 1), tread=0.42)
    return sheet.map


def strokes(dots=2048):
    """Broad strokes of a brush, dark ones and light ones, where sand was thrown about or snow blown along. 0.5 is nothing."""
    dark, light, dice = Sheet(dots), Sheet(dots), np.random.default_rng(4)
    for cx, cy, rx, ry, a0, a1, much in layout.SWIRLS:
        for again in range(9):
            grow = 1 + dice.uniform(-0.17, 0.17)
            start = dice.uniform(a0, a1 - 40)
            turn = np.radians(np.linspace(start, start + dice.uniform(40, 130), 40))
            wave = 1 + 0.03 * np.sin(turn * 3 + dice.uniform(0, 6))
            places = np.stack([cx + rx * grow * wave * np.sin(turn), cy + ry * grow * wave * np.cos(turn)], 1)
            taper = np.sin(np.linspace(0, pi, 40)) ** 0.6
            (dark if again % 3 else light).line(places, taper * dice.uniform(0.10, 0.34), much * dice.uniform(0.5, 1.0), soft=0.10)
    for cx, cy, r, *_ in layout.CRATERS:                                            # furrows down the outer side of craters
        for i in range(int(50 + 24 * r)):
            a = dice.uniform(0, 2 * pi)
            inside = i % 5 < 2                                                      # down the inner wall, or down the outer side
            far = np.linspace(0.97, dice.uniform(0.62, 0.85), 10) if inside else np.linspace(1.04, 1.04 + dice.uniform(0.12, 0.62) * (1.4 if r < 3 else 1.0), 10)
            turn = a + np.linspace(0, dice.uniform(-0.09, 0.09), 10)
            places = np.stack([cx + r * far * np.cos(turn), cy + r * far * np.sin(turn)], 1)
            taper = np.linspace(1, 0.15, 10)
            dark.line(places, taper * r * dice.uniform(0.018, 0.050), dice.uniform(0.45, 1.0), soft=0.08)
    for n, (points, much) in enumerate(layout.TRACKS):                              # sand pushed aside along the tracks
        middle = curve(points)
        way = np.gradient(middle, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
        side = np.stack([-way[:, 1], way[:, 0]], 1)
        for _ in range(int(len(middle) / 14)):
            i = int(dice.integers(0, max(1, len(middle) - 30)))
            part = slice(i, i + int(dice.integers(14, 30)))
            count = len(middle[part])
            taper = np.sin(np.linspace(0, pi, count)) ** 0.7
            places = middle[part] + side[part] * dice.uniform(-2.2, 2.2)
            (light if dice.random() < 0.40 else dark).line(places, taper * dice.uniform(0.08, 0.26), much * dice.uniform(0.2, 0.6), soft=0.10)
    return np.clip(0.5 + 0.5 * light.map - 0.5 * dark.map * (light.map < 0.05), 0, 1)


def jagged(points, dice, step=0.7, wild=0.22):
    """A line that breaks its way."""
    made = [np.array(points[0], float)]
    for a, b in zip(points, points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        long = np.hypot(*(b - a))
        count = max(1, round(long / step))
        side = np.array([-(b - a)[1], (b - a)[0]]) / long
        made += [a + (b - a) * i / count + (side * dice.uniform(-wild, wild) if i < count else 0) for i in range(1, count + 1)]
    return np.array(made)


def cracks(dots=4096):
    """Hair cracks: those of the plan, and one inland from every place where an edge bends inwards."""
    sheet, dice = Sheet(dots), np.random.default_rng(6)

    def crack(points, wide, forks=2):
        places = jagged(points, dice)
        thin = np.linspace(1, 0.16, len(places))
        sheet.line(places, thin * wide * 0.5, 1.0, soft=0.045)
        for _ in range(forks):
            i = int(dice.integers(1, max(2, len(places) - 1)))
            way = places[min(i + 1, len(places) - 1)] - places[i - 1]
            turn = dice.choice((-1, 1)) * dice.uniform(0.6, 1.2)
            way = np.array([way[0] * cos(turn) - way[1] * sin(turn), way[0] * sin(turn) + way[1] * cos(turn)])
            way = way / (np.hypot(*way) + 1e-9) * dice.uniform(0.8, 2.4)
            places2 = jagged([places[i], places[i] + way], dice, 0.5, 0.15)
            sheet.line(places2, np.linspace(1, 0.2, len(places2)) * wide * 0.5 * thin[i] * 0.8, 0.9, soft=0.045)

    for points, wide in layout.CRACKS:
        crack(points, wide)
    for name, corners in layout.LINES.items():
        for i, way in notches(corners, name):
            a = np.array(corners[i], float)
            long = dice.uniform(0.9, 3.4)
            turn = dice.uniform(-0.5, 0.5)
            way = np.array([way[0] * cos(turn) - way[1] * sin(turn), way[0] * sin(turn) + way[1] * cos(turn)])
            if name.startswith('RIM') or dice.random() < 0.35:
                crack([a - way * 0.2, a + way * long], dice.uniform(0.12, 0.26), forks=int(dice.integers(0, 2)))
    return sheet.map


# On which side of its line the ground lies, walking along it: 1 is right.
GROUND = {name: -1 if f'-{name}' in layout.RULES['coast'].get('shore', ()) else 1 for name in layout.LINES}


def notches(corners, name, least=14.0):
    """The corners of an edge that bend towards the ground, by more than so many degrees: (number, way inland)."""
    found = []
    side = GROUND[name]
    for i in range(1, len(corners) - 1):
        a, b, c = corners[i - 1], corners[i], corners[i + 1]
        d1, d2 = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1])
        l1, l2 = hypot(*d1), hypot(*d2)
        turn = np.degrees(np.arcsin(np.clip((d1[0] * d2[1] - d1[1] * d2[0]) / (l1 * l2), -1, 1)))
        if turn * side > least:                                                     # to the left when the ground lies on the right
            nx, ny = (d1[1] / l1 + d2[1] / l2) * side, -(d1[0] / l1 + d2[0] / l2) * side
            size = hypot(nx, ny) or 1
            found.append((i, (nx / size, ny / size)))
    return found


def borders(dots=1024):
    """Three maps: how far inside the ice a place lies, how far inside the red sand (0.5 is the border), and how much snow lies there."""
    x, y = squares(dots)
    ice, mars = relief.within(x, y, layout.ICE), relief.within(x, y, layout.MARS)
    rim, banks = relief.to_rim(x, y), relief.to_banks(x, y)
    snow = np.maximum(relief.smooth(11, 1.5, rim), relief.smooth(5.5, 0.8, banks) * 0.92)
    snow = np.maximum(snow, relief.smooth(-3, 3, relief.within(x, y, [layout.SNOWFIELD])))
    snow = np.maximum(snow, relief.smooth(46, 62, y) * 0.9)
    snow = np.maximum(snow, relief.smooth(5, -2, ice) * 0.55)                       # it thins out before it ends
    snow = np.maximum(snow, relief.smooth(4, 0, -mars) * 0.45)
    heap = np.zeros_like(x)
    for cx, cy, rx, ry, yaw, what in layout.PATCHES:
        d = (1 - relief.oval(x, y, cx, cy, rx, ry, yaw)) * min(rx, ry)
        if what == 'snow':
            mars, ice = np.minimum(mars, -d), np.maximum(ice, d)
            heap = np.maximum(heap, relief.smooth(-0.5, 1.0, d))
        else:
            mars = np.maximum(mars, d)
    for thing in layout.THINGS:
        if thing['look'] in layout.CRYSTALS:
            heap = np.maximum(heap, relief.smooth(5.0, 2.4, np.hypot(x - thing['x'], (y - thing['z']) * 1.15)))
    snow = np.maximum(snow, heap)
    spread = lambda d: np.clip(d / SPREAD + 0.5, 0, 1)
    return np.stack([spread(ice), spread(mars), np.clip(snow, 0, 1)], -1)


def dust(dots=1024):
    """Three maps more: burnt ground near the lava, the rubble under rocks and towers, and moon dust that lies on the snow."""
    x, y = squares(dots)
    burnt = relief.smooth(2.6, 0.2, relief.to_banks(x, y))
    rubble = np.zeros_like(x)
    for cx, cy, r in layout.APRONS:
        rubble = np.maximum(rubble, relief.smooth(1.05, 0.35, np.hypot(x - cx, y - cy) / r))
    grey = np.zeros_like(x)
    cx, cy, r, *_ = layout.SNOWY
    q = np.hypot(x - cx, y - cy) / r
    turn = np.arctan2(y - cy, x - cx)
    ray = 0.5 + 0.5 * np.sin(turn * 17 + cx) * np.sin(turn * 7 + cy)
    grey = np.where(q < 1.02, 1.0, np.maximum(grey, relief.smooth(1.60 + 0.80 * ray, 0.98, q) * 0.8))
    for cx, cy, r in layout.GREY:
        grey = np.maximum(grey, relief.smooth(1.1, 0.3, np.hypot(x - cx, y - cy) / r) * 0.8)
    return np.stack([burnt, rubble, grey], -1)


def tones(dots=1024):
    """How pale the sand is, from the table of the layout."""
    x, y = squares(dots)
    table = np.array(layout.SAND['rows'], np.float32)
    part = lambda at, begin, count: np.clip((at - begin) / layout.SAND['step'], 0, count - 1.001)
    i, j = part(x, layout.SAND['x'], table.shape[1]), part(y, layout.SAND['y'], table.shape[0])
    a, b = i.astype(int), j.astype(int)
    u, v = i - a, j - b
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    pale = (table[b, a] * (1 - u) + table[b, a + 1] * u) * (1 - v) + (table[b + 1, a] * (1 - u) + table[b + 1, a + 1] * u) * v
    return np.stack([pale] * 3, -1)
