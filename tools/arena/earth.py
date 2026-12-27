"""The Earth as a cartoon would draw it, for the sky of the Moon: a picture 360 degrees wide and 180 high."""

from math import cos, pi, radians, sin

import numpy as np

LANDS = [
    # North America
    [(-166, 60), (-168, 66), (-156, 71), (-140, 70), (-125, 70), (-110, 68), (-95, 68), (-88, 64), (-94, 59), (-88, 56), (-80, 52), (-79, 56),
     (-77, 62), (-72, 62), (-65, 59), (-62, 56), (-56, 52), (-60, 47), (-66, 44), (-70, 42), (-74, 40), (-76, 35), (-81, 31), (-80, 26),
     (-82, 25), (-83, 29), (-88, 30), (-94, 29), (-97, 26), (-97, 21), (-94, 18), (-90, 21), (-87, 21), (-88, 16), (-83, 15), (-83, 10),
     (-79, 9), (-77, 8), (-80, 7), (-85, 10), (-88, 13), (-94, 16), (-100, 17), (-105, 20), (-106, 23), (-110, 23), (-113, 29), (-115, 31),
     (-117, 33), (-121, 35), (-124, 40), (-124, 47), (-128, 51), (-134, 57), (-140, 60), (-148, 60), (-152, 58), (-158, 56), (-162, 55), (-160, 58)],
    # South America
    [(-77, 8), (-72, 12), (-64, 11), (-60, 8), (-52, 5), (-50, 0), (-44, -2), (-37, -5), (-35, -9), (-39, -15), (-41, -22), (-48, -26),
     (-53, -33), (-58, -38), (-65, -42), (-67, -50), (-69, -54), (-73, -52), (-74, -45), (-72, -37), (-71, -30), (-70, -18), (-76, -14),
     (-81, -5), (-80, 0), (-78, 3)],
    # Greenland
    [(-52, 60), (-43, 60), (-30, 68), (-20, 74), (-22, 80), (-40, 83), (-60, 82), (-68, 78), (-58, 74), (-54, 68)],
    # Africa
    [(-17, 15), (-16, 22), (-10, 30), (-6, 35), (10, 37), (20, 32), (32, 31), (36, 23), (43, 12), (51, 11), (42, -2), (39, -10), (35, -22),
     (28, -33), (20, -35), (17, -28), (12, -17), (13, -6), (9, 3), (-5, 5), (-12, 8)],
    # Europe
    [(-9, 37), (-9, 43), (-1, 44), (-4, 48), (2, 51), (8, 54), (10, 58), (5, 61), (12, 65), (25, 70), (40, 68), (40, 45), (28, 41), (22, 37),
     (15, 40), (10, 44), (3, 43), (-1, 37)],
    # Cuba and its neighbours, as one
    [(-85, 22), (-80, 23), (-74, 20), (-68, 19), (-70, 18), (-77, 18), (-82, 21)],
]

# Storms over the oceans: longitude, latitude, how far they reach (degrees), how far their arms have turned at the start.
STORMS = [(-148, 41, 29, 0.0), (-43, 46, 20, 0.45), (-124, -12, 15, 0.7)]

SOLID, VEIL = 0.055, 0.11       # how much of the ball lies under white cloud, and how much more under a thin veil


def ball_noise(points, cells, dice):
    """Soft hills from -1 to 1 on a ball: random numbers on a grid in space, read where the ball passes through it.
    `points` lie on (or near) a ball of radius 1; `cells` is how many hills fit across it."""
    grid = dice.random((cells + 6,) * 3).astype(np.float32) * 2 - 1
    at = (points * 0.5 + 0.5) * cells + 2
    low = np.clip(np.floor(at).astype(np.int32), 0, cells + 4)
    t = np.clip(at - low, 0, 1)
    t = t * t * (3 - 2 * t)
    (i, j, k), (u, v, w) = np.moveaxis(low, -1, 0), np.moveaxis(t, -1, 0)
    total = 0
    for a, x in ((0, 1 - u), (1, u)):
        for b, y in ((0, 1 - v), (1, v)):
            total = total + x * y * (grid[i + a, j + b, k] * (1 - w) + grid[i + a, j + b, k + 1] * w)
    return total


def combed(grain, east, north, steps=26, stride=1.3):
    """Noise combed along a wind: every dot takes the mean of what lies along the wind through it. That leaves fine
    hairs which follow the wind and thin out at both ends. `east` and `north` are the wind, in dots."""
    tall, width = grain.shape
    rows, cols = np.mgrid[0:tall, 0:width].astype(np.float32)
    total, weights = grain.copy(), 1.0
    for way in (-stride, stride):
        x, y = cols.copy(), rows.copy()
        i, j = cols.astype(np.int32), rows.astype(np.int32)
        for step in range(1, steps + 1):
            x += way * east[j, i]
            y += way * north[j, i]
            i, j = np.floor(x).astype(np.int32) % width, np.clip(y, 0, tall - 1).astype(np.int32)
            weight = cos(pi / 2 * step / (steps + 1)) ** 2
            total += weight * grain[j, i]
            weights += weight
    return total / weights


def finer(field):
    """The same field with twice as many dots each way."""
    tall, width = field.shape
    x, y = (np.arange(width * 2) + 0.5) / 2 - 0.5, np.clip((np.arange(tall * 2) + 0.5) / 2 - 0.5, 0, tall - 1)
    i, j = np.floor(x).astype(int), np.minimum(np.floor(y).astype(int), tall - 2)
    u, v = (x - i).astype(np.float32)[None, :], (y - j).astype(np.float32)[:, None]
    rows = field[j] * (1 - v) + field[j + 1] * v
    return rows[:, i % width] * (1 - u) + rows[:, (i + 1) % width] * u


def clouds(ball, LON, LAT, dice):
    """How cloudy every dot is: more is whiter. Thin streaks along the winds, wound up into storms over the oceans."""
    tall, width = LAT.shape
    hills = lambda cells: ball_noise(ball, cells, dice)
    a, b = np.radians(LON), np.radians(LAT)
    east = np.stack([-np.sin(a), np.cos(a), np.zeros_like(a)], axis=-1)
    north = np.stack([-np.sin(b) * np.cos(a), -np.sin(b) * np.sin(a), np.cos(b)], axis=-1)
    angle = 0.95 * hills(5) + 0.55 * hills(11)
    e, n = np.cos(angle), np.sin(angle)
    crowd = 0.75 * hills(5) + 0.45 * hills(10) - 0.15
    for x, y, reach, start in STORMS:
        cx, cy = radians(x), radians(y)
        eye = np.array([cos(cy) * cos(cx), cos(cy) * sin(cx), sin(cy)], dtype=np.float32)
        near = ball @ eye
        off = np.degrees(np.arccos(np.clip(near, -1, 1))) * (1 + 0.16 * hills(9))   # no storm is a perfect round
        away = ball * near[..., None] - eye
        away /= np.linalg.norm(away, axis=-1, keepdims=True) + 1e-6
        around = np.cross(ball, away) * (1 if y > 0 else -1)
        flow = around * 0.93 - away * 0.36                                      # round and round, and slowly inward
        pull = np.clip(1.25 - off / reach, 0, 1)
        pull = pull * pull * (3 - 2 * pull)
        e, n = e * (1 - pull) + np.sum(flow * east, axis=-1) * pull, n * (1 - pull) + np.sum(flow * north, axis=-1) * pull
        # Two arms that wind inward, with clear sky between them.
        t = off / reach
        side = np.arctan2(ball @ np.cross(eye, [-sin(cx), cos(cx), 0]), ball @ np.array([-sin(cx), cos(cx), 0]))
        arm = np.cos(2 * side * (1 if y > 0 else -1) + 2 * pi * (1.0 * np.log(np.maximum(t, 0.05)) + start))
        crowd = np.where(t < 1.25, crowd * (1 - pull) + pull * (0.95 * arm - 0.2 + 0.5 * hills(12)), crowd)
    long = np.hypot(e, n) + 1e-6
    crowd = crowd - 2.5 * np.clip(1 - long / 0.7, 0, 1)                         # where two winds meet the air is still, and clear
    squeeze = 1 / np.maximum(np.cos(b), 0.2)                                    # a degree of longitude is shorter up north
    hair = 0
    for cell, weight in ((2.2, 0.55), (4.5, 0.6)):
        coarse = dice.standard_normal((int(tall / cell) + 2, int(width / cell) + 2)).astype(np.float32)
        rows, cols = (np.arange(tall) / cell).astype(int), (np.arange(width) / cell).astype(int)
        streak = combed(coarse[rows][:, cols], e / long * squeeze, n / long)
        hair = hair + weight * streak / streak.std()
    return hair * 0.62 + crowd


def paint(width=2048, seed=11):
    """Two blues, green and sand, a little ice, and thin clouds that one can see the land through. Returns height x
    width x 3 numbers from 0 to 1, the south pole at the bottom."""
    half = width // 2
    dice = np.random.default_rng(seed)

    def map_of(wide):
        lon = (np.arange(wide, dtype=np.float32) + 0.5) / wide * 360 - 180
        lat = (np.arange(wide // 2, dtype=np.float32) + 0.5) / wide * 360 - 90
        return np.meshgrid(lon, lat)

    # Everything soft is worked out on a map half as fine.
    LON, LAT = map_of(half)
    a, b = np.radians(LON), np.radians(LAT)
    ball = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], axis=-1)
    hills = lambda cells: finer(ball_noise(ball, cells, dice))
    cover = clouds(ball, LON, LAT, dice)
    weight = np.cos(b).ravel()                                                  # dots near the poles are small
    order = np.argsort(cover.ravel())[::-1]
    share = np.cumsum(weight[order]) / weight.sum()
    solid, veil = (cover.ravel()[order][np.searchsorted(share, s)] for s in (SOLID, SOLID + VEIL))
    cover = finer(cover)

    LON, LAT = map_of(width)
    # The coasts are given as a few straight lines; the map is pulled about a little so that they wander.
    wander, ripple = hills(14), hills(40)
    WLON, WLAT = LON + 3.0 * wander + 1.6 * ripple, LAT + 2.6 * hills(13) - 1.6 * ripple
    land = np.zeros(LON.shape, dtype=bool)
    for outline in LANDS:
        xs, ys = zip(*outline)
        rows = slice(*np.searchsorted(LAT[:, 0], (min(ys) - 6, max(ys) + 6)))
        cols = slice(*np.searchsorted(LON[0], (min(xs) - 7, max(xs) + 7)))
        X, Y = WLON[rows, cols], WLAT[rows, cols]
        inside = np.zeros(X.shape, dtype=bool)
        for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1]):
            inside ^= ((y1 > Y) != (y2 > Y)) & (X < (x2 - x1) * (Y - y1) / ((y2 - y1) or 1e-9) + x1)
        land[rows, cols] |= inside
    rough = hills(12) * 0.6 + hills(34) * 0.4
    picture = np.empty((*LON.shape, 3), dtype=np.float32)
    picture[:] = (0.07, 0.22, 0.56)
    picture[hills(5) + 0.4 * rough > 0.12] = (0.10, 0.31, 0.70)
    dry = (np.abs(np.abs(WLAT) - 27) < 8 + 6 * rough) | ((WLON < -100 + 8 * rough) & (WLAT > 30) & (WLAT < 47))
    for where, color in ((land, (0.31, 0.55, 0.30)), (land & (rough > 0.12), (0.21, 0.44, 0.26)), (land & dry, (0.69, 0.60, 0.39)),
                         (land & dry & (rough > 0.2), (0.56, 0.47, 0.32)), (land & (WLAT > 59 + 6 * rough), (0.52, 0.56, 0.45))):
        picture[where] = color
    greenland = land & (WLON > -74) & (WLON < -10) & (WLAT > 59)
    ice = greenland | (WLAT > 85 + 5 * rough) | (WLAT < -76 + 5 * rough)
    picture[ice] = (0.88, 0.93, 0.97)
    picture[ice & (rough + 0.3 * ripple > 0.05)] = (0.70, 0.81, 0.92)
    thin = cover > veil
    picture[thin] = picture[thin] * 0.58 + np.array([0.86, 0.92, 0.98], dtype=np.float32) * 0.42
    picture[cover > solid] = (0.95, 0.97, 1.0)
    return picture
