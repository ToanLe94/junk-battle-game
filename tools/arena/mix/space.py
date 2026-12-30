"""What hangs in space behind the map, painted with numbers: stars and clouds of dust, the Earth, the sun, a planet with a ring and two
moons. It is the same behind all four pictures of the reference, so it is one picture that goes round with the camera (stage.py).
Rocks and satellites that drift there are real things: adrift.py.

Places are dots of that picture: x to the right, y down.
"""

from concurrent.futures import ThreadPoolExecutor
from math import cos, pi, radians, sin

import numpy as np

import earth
from sky import blend, color, layers, noise, over, step

WIDE, HIGH = 2688, 1512

EARTH = (664.7, 334.0, 202.5)               # middle and radius
EARTH_SEEN = (-106.0, 28.5, -1.5)           # the longitude and latitude that look at us, and how it is rolled, in degrees
SUN = (1668.0, -39.0, 211.0)
GIANT = (2302.0, 173.0, 232.0)
RING = (18.0, 10.0, 20.75, 0.170, 0.240)    # its middle seen from that of the planet, how it is tilted, how flat it looks behind the planet and before it
MOONS = [(1918.0, 222.0, 20.5, 3), (2475.0, 360.0, 51.0, 8)]
FROM_SUN = np.array([-0.62, -0.50, 0.60])   # where the light on planets comes from: right, down, towards us (it is not physics but looks right)

# Stars one would miss: place, how bright, and how long the rays of the cross are that they throw.
STARS = [(159, 161, 1.0, 22), (989, 251, 1.0, 20), (1040, 46, 0.95, 12), (1217, 93, 0.95, 12), (82, 1049, 0.85, 16), (2570, 1197, 0.9, 15), (505, 113, 0.9, 0), (1122, 132, 0.95, 0),
         (26, 1357, 0.9, 0), (2618, 1202, 0.7, 0), (140, 570, 0.8, 0), (1986, 173, 0.85, 0), (2005, 352, 0.7, 0), (128, 1115, 0.8, 0), (1385, 190, 0.6, 0), (560, 40, 0.55, 0)]
ROSY = (2601, 593)                          # one of them is pink

# Clouds of dust: place, how far they reach along and across, colour, how thick.
CLOUDS = [(330, 480, 430, 230, '#23406b', 0.95), (90, 560, 300, 190, '#252a5c', 0.80), (150, 1010, 270, 330, '#3a2d66', 0.85), (60, 250, 260, 190, '#2b1d38', 0.70), (150, 1330, 300, 200, '#13213c', 0.6),
          (2430, 560, 360, 210, '#2b3a74', 0.95), (2625, 650, 170, 110, '#5a2d4c', 0.90), (2200, 500, 320, 130, '#232a55', 0.70), (2590, 430, 210, 130, '#24375f', 0.8), (2420, 640, 160, 90, '#46284f', 0.6),
          (820, 420, 260, 160, '#14233f', 0.5), (2560, 1000, 260, 330, '#12203a', 0.55), (60, 330, 120, 110, '#4a1f3d', 0.35)]


def places():
    """The middle of every dot."""
    return np.meshgrid(np.arange(WIDE, dtype=np.float32) + 0.5, np.arange(HIGH, dtype=np.float32) + 0.5)


def lighten(picture, light):
    """Lay light over a picture: where both are bright it stays below white."""
    picture[:] = 1 - (1 - picture) * (1 - np.clip(light, 0, 1))


class Strands:
    """Soft lines, drawn one over the other. The strongest one counts."""

    def __init__(self):
        self.map = np.zeros((HIGH, WIDE), np.float32)

    def line(self, points, half, much):
        """`half` is how far a line reaches to each side, `much` how strong it is: one number for each point, or one for all."""
        points = np.asarray(points, np.float32)
        half, much = np.broadcast_to(half, len(points)), np.broadcast_to(much, len(points))
        for a, b, w0, w1, m0, m1 in zip(points, points[1:], half, half[1:], much, much[1:]):
            far = max(w0, w1) * 2.2 + 1.5
            x0, y0 = np.maximum(np.floor(np.minimum(a, b) - far), 0).astype(int)
            x1, y1 = np.minimum(np.ceil(np.maximum(a, b) + far) + 1, (WIDE, HIGH)).astype(int)
            if x0 >= x1 or y0 >= y1:
                continue
            x, y = np.arange(x0, x1, dtype=np.float32) + 0.5 - a[0], (np.arange(y0, y1, dtype=np.float32) + 0.5 - a[1])[:, None]
            way = b - a
            t = np.clip((x * way[0] + y * way[1]) / max(float(way @ way), 1e-6), 0, 1)
            off = np.hypot(x - t * way[0], y - t * way[1]) / (w0 + (w1 - w0) * t + 0.35)
            part = self.map[y0:y1, x0:x1]
            np.maximum(part, np.exp(-off * off) * (m0 + (m1 - m0) * t), out=part)


# --- the dark ---

def dark(x, y):
    """Night, a little of it blue and violet, and brown where the sun shines into the dust."""
    u, v = x + 60 * layers(x / 190, y / 190, 5, 3), y + 60 * layers(x / 190, y / 190, 6, 3)
    picture = blend([(0, '#070c18'), (0.45, '#0a1120'), (1, '#0d1526')], 0.5 + 0.5 * layers(x / 700, y / 700, 11, 3))
    fine = layers(u / 260, v / 200, 21, 6, 0.60)
    for n, (cx, cy, rx, ry, paint, much) in enumerate(CLOUDS):
        near = np.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)
        puff = step(-0.65, 0.80, fine * 1.15 + 0.45 * noise(u / 150, v / 120, 40 + n))
        over(picture, paint, np.clip(near * much * puff * 1.15, 0, 1))
    lanes = step(0.05, 0.50, layers(u / 300 + 7, v / 170, 31, 5, 0.60))             # dust that lets no light through
    over(picture, '#080d19', lanes * 0.55)
    far = np.hypot(x - SUN[0], y - SUN[1]) - SUN[2]
    haze = blend([(0, '#3a2417'), (110, '#352419'), (170, '#2d211b'), (260, '#231d1e'), (380, '#19181f'), (560, '#0f121d')], far)
    over(picture, haze, step(620, 200, far) * 0.92)
    return picture


def stars(picture, x, y):
    """Thousands of small ones, some larger, and a few with a cross of light."""
    dice = np.random.default_rng(17)
    count = 4300
    light = np.zeros_like(picture)
    at = np.stack([dice.uniform(3, WIDE - 4, count), dice.uniform(3, HIGH - 4, count)], 1)
    keen = dice.random(count) ** 7 * 0.95 + 0.10                                     # most of them are faint
    tints = np.array([color(c) for c in ('#ffffff', '#dfeaff', '#cfe0ff', '#fff1dd', '#f2f6ff')])[dice.integers(0, 5, count)]
    for (px, py), k, tint in zip(at, keen, tints):
        size = 0.55 + 1.05 * k
        i, j, r = int(px), int(py), int(2 + 2 * size)
        gx, gy = np.arange(i - r, i + r + 1), np.arange(j - r, j + r + 1)
        gx, gy = gx[(gx >= 0) & (gx < WIDE)], gy[(gy >= 0) & (gy < HIGH)]
        spot = np.exp(-((gx + 0.5 - px) ** 2 + ((gy + 0.5 - py) ** 2)[:, None]) / (2 * size * size * 0.42)) * min(1.0, k * 1.25)
        light[gy[0]:gy[-1] + 1, gx[0]:gx[-1] + 1] += spot[..., None] * tint
    rays, halo = Strands(), np.zeros((HIGH, WIDE), np.float32)
    for px, py, k, long in STARS + [(*ROSY, 0.95, 0)]:
        d = np.hypot(x - px, y - py)
        halo = np.maximum(halo, k * np.exp(-(d / 2.6) ** 2) + 0.35 * k * np.exp(-(d / 7.0) ** 2))
        for dx, dy, part in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (0.7, 0.7, 0.35), (-0.7, 0.7, 0.35), (0.7, -0.7, 0.35), (-0.7, -0.7, 0.35)) if long else ():
            rays.line([(px, py), (px + dx * long * part, py + dy * long * part)], (1.0, 0.25), (0.9 * k, 0.0))
    big = np.maximum(halo, rays.map)[..., None] * color('#e6f1ff')
    big = np.where((np.hypot(x - ROSY[0], y - ROSY[1]) < 20)[..., None], halo[..., None] * color('#ffc4e6'), big)
    lighten(picture, light)
    lighten(picture, big)


# --- the sun ---

def sun(picture, X, Y, whole=False):
    """In the pictures one sees its lower half only. `whole` draws all of it, for the game."""
    window = around(*SUN[:2], SUN[2] + 280)
    shift = np.array([SUN[0] - 1668.0, SUN[1] + 39.0], np.float32)                   # all places below are those of the pictures
    cx, cy, r = 1668.0, -39.0, SUN[2]
    picture, x, y = picture[window], X[window] - shift[0], Y[window] - shift[1]
    dx, dy = x - cx, y - cy
    far = np.hypot(dx, dy)
    # What burns up from its rim: two loops, tongues of fire below, and a fringe of small flames all around.
    dice = np.random.default_rng(5)
    fire = Strands()

    def strand(points, wild, half, much, bends=26):
        """One hair of a flame along these points, blown about a little."""
        p = np.array(points, np.float32)
        at = np.linspace(0, len(p) - 1, bends)
        line = np.stack([np.interp(at, np.arange(len(p)), p[:, k]) for k in (0, 1)], 1)
        for _ in range(3):
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
        a, b = dice.uniform(0, 6, 2)
        s = np.linspace(0, 1, bends)
        line += (wild * np.stack([np.sin(s * 5.1 + a) + 0.5 * np.sin(s * 13 + b), np.cos(s * 4.3 + b) + 0.5 * np.cos(s * 12 + a)], 1)) * (np.sin(s * pi) ** 0.5)[:, None]
        fire.line(line + shift, half * (0.45 + np.sin(s * pi)), np.interp(s, [0, 0.15, 0.6, 1], much))

    left = [(1478, 8), (1444, 34), (1424, 66), (1420, 96), (1432, 118), (1460, 124), (1488, 116), (1512, 96)]
    right = [(1858, 36), (1884, 46), (1900, 72), (1905, 98), (1892, 118), (1866, 118), (1844, 106), (1826, 92)]
    for loop in (left, right):
        mx, my = np.mean(loop, 0)
        for n in range(40):
            k, slip = dice.uniform(0.74, 1.26), dice.uniform(-8, 8, 2)
            begin = dice.uniform(0, 3.0) if n % 3 else 0.0                              # most hairs are only a part of the loop
            part = [np.array([np.interp(t, range(8), [q[i] for q in loop]) for i in (0, 1)]) for t in np.linspace(begin, min(7.0, begin + dice.uniform(3.0, 7.0)), 9)]
            broad = n < 22                                                              # broad and faint ones below, a few thin bright ones on top
            strand([(mx + (px - mx) * k + slip[0] * 0.5, my + (py - my) * k + slip[1] * 0.5) for px, py in part], 6.0, dice.uniform(3.0, 7.0) if broad else dice.uniform(0.4, 1.3),
                   np.array([0.40, 0.50, 0.36, 0.20]) * dice.uniform(0.5, 1.0) if broad else np.array([0.62, 0.70, 0.46, 0.20]) * dice.uniform(0.4, 1.0))
    for tongue in ([(1626, 166), (1616, 184), (1608, 204), (1606, 236)], [(1606, 164), (1598, 186), (1590, 206)], [(1768, 138), (1744, 162), (1750, 186), (1760, 228)], [(1756, 146), (1742, 172), (1756, 200), (1762, 218)],
                   [(1768, 140), (1766, 160), (1764, 176)], [(1560, 146), (1550, 166), (1552, 184)]):
        for _ in range(9):
            slip = dice.uniform(-7, 7)
            strand([(px + slip * (1 - 0.16 * i), py) for i, (px, py) in enumerate(tongue)], 3.0, dice.uniform(0.6, 1.9), np.array([0.95, 0.70, 0.34, 0.0]) * dice.uniform(0.4, 1.0), 16)
    for a in dice.uniform(-pi, pi, 370) if whole else dice.uniform(-1.45, 1.45, 170):
        long, lean = dice.uniform(6, 30) * (1.6 if dice.random() < 0.12 else 1), dice.uniform(-0.12, 0.12)
        strand([(cx + sin(a + lean * t) * (r - 3 + long * t), cy + cos(a + lean * t) * (r - 3 + long * t)) for t in (0, 0.5, 1)], 1.2, dice.uniform(0.6, 1.6), np.array([0.8, 0.6, 0.3, 0.0]) * dice.uniform(0.3, 0.9), 8)
    out = far - r
    glow = blend([(0, '#ffc45e'), (9, '#ef9438'), (24, '#b96024'), (48, '#6b391a'), (84, '#2f1a0f'), (140, '#110a06'), (240, '#000000')], out)
    lighten(picture, glow * step(270, 0, out)[..., None])
    heat = fire.map[window] * step(-6, 4, out)
    lighten(picture, blend([(0, '#000000'), (0.22, '#6a2309'), (0.45, '#b84a16'), (0.70, '#f58a34'), (1.0, '#ffe08a')], heat))
    # The ball: grains that boil, brighter towards its rim, and one white patch.
    u, v = dx + 20 * layers(x / 44, y / 44, 3, 3), dy + 20 * layers(x / 44, y / 44, 4, 3)
    grain = 1 - np.abs(layers(u / 34, v / 30, 9, 4, 0.55)) * 2.1
    soft = layers(u / 90, v / 90, 14, 4, 0.6)
    heat = 0.44 + 0.19 * grain + 0.24 * soft + 0.62 * np.exp(-((x - 1668) / 44) ** 2 - ((y - 14) / 40) ** 2)
    ball = blend([(0.10, '#e8923a'), (0.34, '#f1a848'), (0.50, '#f8c566'), (0.66, '#ffde86'), (0.86, '#fff0b4'), (1.05, '#fffbe6')], heat)
    over(ball, '#fff4bd', step(0.74, 0.97, far / r) * 0.90)
    over(ball, '#ffffff', step(0.95, 1.0, far / r) * 0.45)
    over(picture, ball, np.clip(r - far + 0.5, 0, 1))


# --- planets ---

def ball(x, y, cx, cy, r):
    """The side of a ball that looks at us: right, down, towards us; how much of a dot it covers; how much sun it gets."""
    dx, dy = (x - cx) / r, (y - cy) / r
    flat = dx * dx + dy * dy
    dz = np.sqrt(np.clip(1 - flat, 0, 1))
    far = np.sqrt(flat)
    way = FROM_SUN / np.linalg.norm(FROM_SUN)
    return dx, dy, dz, np.clip((1 - far) * r + 0.5, 0, 1), dx * way[0] + dy * way[1] + dz * way[2], far


def around(cx, cy, reach):
    """The window of the picture around a place, as slices."""
    return slice(max(0, int(cy - reach)), min(HIGH, int(cy + reach) + 1)), slice(max(0, int(cx - reach)), min(WIDE, int(cx + reach) + 1))


STORMS = [(-143, 49, 0.42, 3.4), (-134, 24, 0.34, 2.0), (-47, 50, 0.40, 2.8), (-118, 6, 0.30, -2.2), (-62, 36, 0.30, 1.6)]        # longitude, latitude, reach (the ball has radius 1), turn
# Where clouds gather, and where the sky is clear: longitude, latitude, reach along and across, how much.
CLOUDED = [(-140, 49, 20, 11, 0.34), (-131, 33, 13, 12, 0.24), (-141, 22, 14, 7, 0.16), (-113, 57, 9, 5, 0.40), (-122, 50, 7, 5, 0.22), (-88, 49, 11, 3.5, 0.36), (-74, 37, 10, 3.5, 0.52), (-62, 42, 9, 3.5, 0.46), (-52, 50, 7, 7, 0.44),
           (-56, 28, 7, 4, 0.40), (-90, 14, 9, 3, 0.36), (-120, 76, 40, 7, 0.30), (-150, 64, 14, 6, 0.24), (-104, 43, 5, 3, 0.20), (-75, 60, 9, 4, 0.16), (-104, 34, 13, 8, -0.36), (-88, 38, 8, 6, -0.20), (-90, 25, 9, 4, -0.24), (-100, 23, 8, 7, -0.24), (-72, 24, 9, 5, -0.12)]
LAKES = [(-87, 47.6, 3.0, 0.8), (-87.2, 43.9, 0.9, 2.0), (-82.6, 44.8, 1.4, 1.7), (-81.0, 42.2, 1.9, 0.5), (-77.9, 43.7, 1.4, 0.5), (-98, 52.4, 0.9, 1.7), (-114, 61.8, 2.4, 0.6), (-121, 66, 2.2, 0.8)]


def globe(P, lon, lat):
    """The colours of the Earth at these places of a ball of radius 1 (and their longitude and latitude, in degrees)."""
    dice = np.random.default_rng(23)
    grids = {}

    def hills(at, cells, seed=0):
        return earth.ball_noise(np.clip(at, -1.2, 1.2), cells, np.random.default_rng(1000 * seed + cells))

    def fractal(at, cells, count, seed, fade=0.55):
        total = weight = 0
        for k in range(count):
            total, weight = total + fade ** k * hills(at, cells * 2 ** k, seed + k), weight + fade ** k
        return total / weight

    rough, small = fractal(P, 9, 4, 1), fractal(P, 30, 3, 5)
    x, y = lon + 4.0 * hills(P, 12, 11) + 2.4 * fractal(P, 30, 3, 12, 0.65), lat + 3.0 * hills(P, 12, 15) + 2.0 * fractal(P, 30, 3, 16, 0.65)
    land = np.zeros(lon.shape, bool)
    for outline in earth.LANDS:
        for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1]):
            land ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / ((y2 - y1) or 1e-9) + x1)
    broken = fractal(P, 26, 3, 61, 0.6)                                             # north of Canada: islands, torn by narrow straits
    land |= (broken > 0.02 + 0.30 * step(6, 14, np.hypot((lon + 95) / 3.4, lat - 74))) & (lat > 67.5) & (lon > -128) & (lon < -64)
    land |= np.hypot((x + 56) / 3.2, (y - 48.6) / 1.7) < 1
    for ax, ay, rx, ry in LAKES:
        land &= np.hypot((x - ax) / rx, (y - ay) / ry) > 1
    # Seas: deep blue, lighter over the shelves.
    paint = blend([(-0.7, '#0f2458'), (-0.1, '#173471'), (0.25, '#1f4487'), (0.8, '#2a5698')], rough + 0.25 * small)
    warm = np.hypot((lon + 77) / 9, (lat - 23) / 6)
    over(paint, '#3f8fb4', step(1.1, 0.5, warm + 0.5 * small) * 0.7)
    # Land: forests in the east, dry in the west and south, bare in the north, ice at the top.
    dry = step(-0.35, 0.45, (-99 - lon) / 16 - np.abs(lat - 34) / 20 + 0.75 * rough + 0.45)
    ground = blend([(-0.7, '#24402b'), (-0.2, '#365836'), (0.1, '#496b41'), (0.35, '#62794c'), (0.7, '#8a8a62')], rough * 0.8 + small * 0.9)
    over(ground, blend([(-0.7, '#5e4c3c'), (-0.2, '#806a50'), (0.1, '#a08565'), (0.4, '#b89d7a'), (0.8, '#cdb894')], small * 1.2 + 0.5 * rough), dry * 0.92)
    over(ground, '#5f6f58', step(50, 60, lat + 8 * rough) * 0.75)
    over(ground, '#9b9384', step(0.05, 0.45, small) * step(54, 62, lat) * 0.6)
    white = np.maximum(step(70, 79, lat + 7 * rough), step(-76, -58, x) * step(-10, -24, x) * step(59.5, 61, y) * 1.0)
    over(ground, blend([(-0.6, '#c5d9e8'), (0.1, '#e4eff6'), (0.6, '#f7fbfd')], small), white)
    paint = np.where(land[..., None], ground, paint)
    over(paint, '#e6f0f6', step(70, 79, lat + 9 * rough) * 0.92)
    over(paint, '#b9d2e2', step(60, 71, lat + 14 * small) * (~land) * 0.55)
    # Clouds: soft noise that every storm winds up around its eye.
    at = P.copy()
    for ax, ay, reach, turns in STORMS:
        c = np.array([cos(radians(ay)) * cos(radians(ax)), cos(radians(ay)) * sin(radians(ax)), sin(radians(ay))], np.float32)
        near = np.linalg.norm(at - c, axis=-1) / reach
        a = turns * np.clip(1 - near, 0, 1) ** 1.6
        along = (at @ c)[..., None] * c
        flat = at - along
        at = along + flat * np.cos(a)[..., None] + np.cross(c, flat) * np.sin(a)[..., None]
    at = at + 0.07 * np.stack([hills(at, 11, 31), hills(at, 11, 32), hills(at, 11, 33)], -1) + 0.03 * np.stack([hills(at, 26, 34), hills(at, 26, 35), hills(at, 26, 36)], -1)
    at = at * np.array([1.0, 1.0, 1.55], np.float32) / 1.55                          # they stretch along the winds, east and west
    crowd = fractal(at, 9, 6, 41, 0.72) * 1.05 - 0.07
    for ax, ay, rx, ry, much in CLOUDED:
        crowd = crowd + much * np.exp(-((lon - ax + 3 * rough) / rx) ** 2 - ((lat - ay + 2 * small) / ry) ** 2)
    curls = 1 - np.abs(fractal(at + 0.3, 16, 4, 47, 0.6)) * 2.6                       # hairs in them
    over(paint, '#b4c7da', step(-0.02, 0.24, crowd + 0.10 * curls) * 0.42)
    over(paint, '#e9f1f7', step(0.16, 0.42, crowd + 0.07 * curls) * 0.86)
    over(paint, '#ffffff', step(0.38, 0.60, crowd) * 0.6)
    return paint


def the_earth(picture, X, Y):
    cx, cy, r = EARTH
    window = around(cx, cy, r * 1.75)
    part, x, y = picture[window], X[window], Y[window]
    far = np.hypot(x - cx, y - cy) / r
    # Air around it, brightest where the sun stands: up and to the right.
    side = lambda dx, dy, far: np.clip((dx * 0.55 - dy * 0.83) / np.maximum(far, 0.01), -1, 1)
    out, bright = np.maximum(far - 1, 0), step(-0.7, 0.9, side((x - cx) / r, (y - cy) / r, far))
    lighten(part, (np.exp(-out / 0.050) * 0.50 + np.exp(-out / 0.16) * 0.36)[..., None] * (0.25 + 0.75 * bright)[..., None] * color('#4596e0'))
    # The ball itself, four times as finely as the picture.
    box = around(cx, cy, r + 2)
    part, x, y = picture[box], X[box], Y[box]
    shift = np.array([-0.25, 0.25], np.float32)
    x, y = (x[:, :, None] + shift[None, None, :]).reshape(x.shape[0], -1).repeat(2, 0), (y[:, None, :] + shift[None, :, None]).reshape(-1, y.shape[1]).repeat(2, 1)
    dx, dy, dz, cover, _, far = ball(x, y, cx, cy, r)
    lon, lat, roll = (radians(v) for v in EARTH_SEEN)
    right, up = dx * cos(roll) - dy * sin(roll), -dx * sin(roll) - dy * cos(roll)
    k = 1 / np.maximum(1, far)                                                       # just outside its rim the ball goes on as it ends
    right, up = right * k, up * k
    toward, north = dz * cos(lat) - up * sin(lat), up * cos(lat) + dz * sin(lat)
    P = np.stack([toward * cos(lon) - right * sin(lon), toward * sin(lon) + right * cos(lon), north], -1).astype(np.float32)
    paint = globe(P, np.degrees(np.arctan2(P[..., 1], P[..., 0])), np.degrees(np.arcsin(np.clip(P[..., 2], -1, 1))))
    s = side(dx, dy, far)
    day = step(-0.72, 0.42, dx * 0.55 - dy * 0.66 + dz * 0.36)
    paint = paint * (np.array([0.10, 0.13, 0.22]) * (1 - day[..., None]) + np.array([1.02, 1.03, 1.04]) * day[..., None])
    over(paint, '#7cc8ee', np.clip(far, 0, 1) ** 5 * (0.10 + 0.90 * step(-0.3, 0.8, s)) * 0.74)
    over(paint, '#d8f4ff', step(0.945, 1.0, far) * step(0.0, 0.9, s) * 0.80)
    over(paint, '#244f8e', step(0.92, 1.0, far) * step(0.3, -0.8, s) * 0.35)
    paint = np.clip(paint, 0, 1).reshape(part.shape[0], 2, part.shape[1], 2, 3).mean((1, 3)).astype(np.float32)
    over(part, paint, cover.reshape(part.shape[0], 2, part.shape[1], 2).mean((1, 3)))


# The ring from its inner to its outer edge: where, which grey, and how little one sees through it.
BANDS = [(262, '#59686e', 0.0), (285, '#59686e', 0.10), (312, '#20262f', 0.12), (322, '#262a32', 0.35), (340, '#343b42', 0.55), (352, '#3c454b', 0.55), (366, '#3c454b', 0.60), (378, '#59656b', 0.80), (392, '#6f7b80', 0.90), (404, '#7d8789', 0.94), (418, '#878d8f', 0.95),
         (432, '#83888a', 0.95), (444, '#868c8e', 0.95), (447, '#555d63', 0.90), (450, '#31373d', 0.80), (459, '#2f353b', 0.80), (463, '#5b6368', 0.88), (474, '#686e71', 0.90), (490, '#6c7173', 0.90), (504, '#63686b', 0.88), (511, '#50575c', 0.75), (516, '#3a4148', 0.0)]


def ring(picture, X, Y, front):
    """One half of the ring: the one before the planet, or the one behind it."""
    cx, cy = GIANT[0] + RING[0], GIANT[1] + RING[1]
    a, flat = radians(RING[2]), RING[4 if front else 3]
    window = around(cx, cy, 530)
    part, dx, dy = picture[window], X[window] - cx, Y[window] - cy
    u, v = dx * cos(a) - dy * sin(a), dx * sin(a) + dy * cos(a)
    far = np.hypot(u, v / flat)
    turn = np.abs(np.arctan2(v / flat, u))
    wave = 1.4 * noise(turn * 2.2 + 9, far / 60, 71)                                 # no groove is quite round
    where = [b[0] for b in BANDS]
    paint = blend([b[:2] for b in BANDS], far + wave)
    cover = np.interp(far + wave, where, [b[2] for b in BANDS]).astype(np.float32)
    tight = np.hypot(u, v / flat ** 2) / np.maximum(far, 1)                          # how many metres of ring one dot holds: what is finer than that is left out
    grooves = 0.62 * noise(far / 2.3, turn * 0.7, 72) * step(0.7, 1.7, 2.3 / tight) + 0.55 * noise(far / 5.5, turn * 0.9, 73) * step(0.7, 1.7, 5.5 / tight) + 0.45 * noise(far / 12, turn, 74)
    paint = paint * (1 + 0.24 * grooves[..., None])
    paint = paint * (0.84 + 0.26 * step(1.0, -0.6, u / 515))[..., None]              # darker to the right, away from the sun
    half = np.clip(v * (1 if front else -1) + 0.5, 0, 1)
    if front:                                                                       # before the ball it is thinner, and the ball shines through
        on = np.clip((GIANT[2] - np.hypot(X[window] - GIANT[0], Y[window] - GIANT[1])) + 0.5, 0, 1)
        cover = cover * (1 - 0.30 * on)
    over(part, paint, np.clip(cover * half, 0, 1))


def giant(picture, X, Y):
    """A planet of gas, teal, with bands that lie as its ring does."""
    cx, cy, r = GIANT
    window = around(cx, cy, r * 1.6)
    part, x, y = picture[window], X[window], Y[window]
    dx, dy, dz, cover, light, far = ball(x, y, cx, cy, r)
    out = np.maximum(far - 1, 0)
    side = np.clip(-dx * 0.85 + dy * 0.1, -1, 1)
    lighten(part, (np.exp(-out / 0.045) * 0.55 + np.exp(-out / 0.15) * 0.30)[..., None] * (0.22 + 0.78 * step(-0.6, 0.8, side))[..., None] * color('#6fc3cc'))
    a = radians(RING[2])
    along, across = dx * cos(a) - dy * sin(a), dx * sin(a) + dy * cos(a)
    lean = across + 0.26 * dz * 0.9                                                 # one looks at it a little from above
    # Streams: where a band ends is torn and rolled up.
    swirl = 0.050 * layers(along * 2.6 + 3, lean * 7, 81, 4, 0.6) + 0.022 * noise(along * 9, lean * 20, 85)
    bent = 0.030 * layers(along * 6, lean * 9, 88, 3)
    eye = np.hypot((along + 0.42 + bent) / 0.150, (lean - 0.115 - bent) / 0.056)      # a storm
    v = lean + swirl
    tone = blend([(-1.0, '#5f98a2'), (-0.86, '#79adb4'), (-0.74, '#8fc0c4'), (-0.66, '#6c9ea8'), (-0.52, '#9ccaca'), (-0.44, '#77a9b0'), (-0.34, '#a9d3d0'), (-0.24, '#8ebec0'), (-0.17, '#b9dfd9'), (-0.06, '#a3cfcc'),
                  (0.02, '#7fb0b6'), (0.09, '#8fbfc2'), (0.17, '#6b9da8'), (0.25, '#a4d1cd'), (0.36, '#aed8d2'), (0.44, '#8bbcbf'), (0.50, '#54838f'), (0.56, '#7fb0b5'), (0.70, '#5d8f9b'), (0.85, '#4d7f8d'), (1.2, '#3f6f7e')], v)
    hair = noise(along * 3.2 + 2.0 * v, v * 42, 91) * 0.5 + noise(along * 5, v * 85, 92) * 0.35
    tone = tone * (1 + 0.085 * hair[..., None])
    rolls = 1 - np.abs(layers(along * 4.2, v * 11, 95, 3, 0.55)) * 2
    over(tone, '#c9e9e2', step(0.62, 0.92, rolls) * step(0.16, 0.30, v) * step(0.52, 0.40, v) * 0.45)
    over(tone, '#5b8d99', step(0.70, 0.95, rolls) * step(0.42, 0.50, v) * step(0.66, 0.54, v) * 0.5)
    over(tone, '#8fbec1', step(1.25, 0.75, eye) * 0.7)
    over(tone, '#6799a4', step(0.20, 0.04, np.abs(eye - 0.82)) * 0.55)
    over(tone, '#5f929d', step(0.16, 0.03, np.abs(eye - 0.42)) * 0.45)
    # Light from the left; on the right it is evening.
    day = step(-0.52, 0.72, -dx * 0.90 + dy * 0.10 + dz * 0.26 + 0.035 * layers(dx * 3, dy * 3, 97, 3))
    grey = tone.mean(-1, keepdims=True)
    tone = (grey + (tone - grey) * 0.84) * (np.array([0.215, 0.30, 0.37]) * (1 - day[..., None]) + np.array([0.97, 0.97, 0.97]) * day[..., None])
    over(tone, '#c2efec', step(0.86, 1.0, far) * step(-0.15, 0.9, side) * 0.75)
    over(tone, '#5f9fae', step(0.93, 1.0, far) * step(0.2, -0.7, side) * 0.55)
    ring(picture, X, Y, False)
    over(part, tone.astype(np.float32), cover)
    ring(picture, X, Y, True)


def moon(picture, X, Y, cx, cy, r, seed):
    """A small one: pale plains, dark seas, craters."""
    window = around(cx, cy, r * 1.7 + 6)
    part, x, y = picture[window], X[window], Y[window]
    dx, dy, dz, cover, _, far = ball(x, y, cx, cy, r)
    lighten(part, (np.exp(-np.maximum(far - 1, 0) / 0.10) * 0.34)[..., None] * step(-0.9, 0.9, -dx * 0.7 - dy * 0.7)[..., None] * color('#8fc4d6'))
    bulge = 1 / (0.45 + 0.55 * dz)                                                  # what lies at the rim is squeezed
    u, v = dx * bulge, dy * bulge
    seas = layers(u * 2.7 + seed, v * 2.7, seed, 4, 0.6)
    tone = blend([(-0.6, '#5f7d8d'), (-0.14, '#6b8998'), (-0.02, '#7f9dab'), (0.12, '#8fabb6'), (0.6, '#a2bcc4')], seas)
    dice = np.random.default_rng(seed)
    for _ in range(16 if r > 30 else 5):
        a, q, s = dice.uniform(0, 2 * pi), dice.uniform(0, 0.95), dice.uniform(0.06, 0.17)
        d = np.hypot(u - q * cos(a), v - q * sin(a)) / s
        over(tone, '#647f90', step(1.0, 0.8, d) * 0.42)
        over(tone, '#a9c3ca', step(0.28, 0.08, np.abs(d - 1.05)) * step(-0.2, 0.7, ((u - q * cos(a)) + (v - q * sin(a))) / s) * 0.45)
    day = step(-0.50, 0.78, -dx * 0.55 - dy * 0.45 + dz * 0.42)
    tone = tone * (np.array([0.22, 0.33, 0.43]) * (1 - day[..., None]) + np.array([0.94, 0.97, 0.98]) * day[..., None])
    over(tone, '#bfe3ea', step(0.88, 1.0, far) * step(-0.4, 0.9, -dx * 0.7 - dy * 0.7) * 0.6)
    over(part, tone.astype(np.float32), cover)


# --- all of it ---

def strips(work, x, y, count=12):
    """The same work on many strips of the picture at once."""
    rows = [slice(HIGH * i // count, HIGH * (i + 1) // count) for i in range(count)]
    with ThreadPoolExecutor() as crew:
        return np.concatenate(list(crew.map(lambda s: work(x[s], y[s]), rows)))


def paint(only_stars=False):
    """The whole sky, height x width x 3 from 0 to 1 as a screen shows it, the first row at the bottom."""
    x, y = places()
    if only_stars:                                                                  # what lies below the map: night, and the stars of it
        picture = blend([(0, '#070c18'), (0.45, '#0a1120'), (1, '#0f1930')], 0.5 + 0.5 * layers(x / 700, y / 700, 12, 4))
        for cx, cy, rx, ry, tint in ((420, 420, 620, 420, '#1d3057'), (2300, 1050, 640, 430, '#33295c'), (1500, 1450, 800, 260, '#1b2c50'), (2450, 260, 420, 260, '#4a2745')):
            near = np.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)
            over(picture, tint, np.clip(near * (0.6 + 1.1 * layers(x / 240, y / 240, 51, 5, 0.55)), 0, 0.9))
        stars(picture, x, y)
        return picture[::-1]
    picture = strips(dark, x, y).astype(np.float32)
    stars(picture, x, y)
    sun(picture, x, y)
    the_earth(picture, x, y)
    giant(picture, x, y)
    for m in MOONS:
        moon(picture, x, y, *m)
    return np.clip(picture, 0, 1)[::-1]
