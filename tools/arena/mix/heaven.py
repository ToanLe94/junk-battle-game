"""Space around the map for the game: the night as one picture that goes all the way round, stars as little specks, and the Earth, the
sun and the rest as sheets with a painting each. The paintings are those of space.py. There they hang where the four pictures want
them; here every bearing gets something to look at, big and low enough to be seen from behind a car."""

from math import cos, radians, sin

import numpy as np

import space
from sky import blend, color, layers, over, step

NIGHT = (2048, 1024)
ATLAS = (1024, 1280)
# What hangs there: bearing and height in degrees, how many degrees half of its sheet is wide and high, its window in the atlas (x, y, wide, high; from the top).
SHEETS = dict(earth=(18, 9.5, 11.9, 11.9, (0, 0, 512, 512)), sun=(129, 13.0, 12.0, 12.0, (512, 0, 512, 512)), giant=(238, 11.5, 18.5, 9.25, (0, 512, 1024, 512)),
              big_moon=(306, 12.5, 3.6, 3.6, (0, 1024, 256, 256)), small_moon=(203, 17.0, 1.6, 1.6, (256, 1024, 128, 128)))
# Clouds of dust: bearing, height, how far they reach along and up, colour, how thick.
CLOUDS = [(-35, 18, 42, 17, '#23406b', 1.0), (-62, 6, 28, 13, '#2d2c66', 0.95), (40, 30, 34, 16, '#1d3357', 0.8), (62, -4, 30, 20, '#3a2d66', 0.9), (-105, 22, 36, 18, '#2b3a74', 1.0), (-140, 4, 26, 12, '#5a2d4c', 0.85),
          (-165, 26, 30, 14, '#24375f', 0.9), (170, -8, 34, 18, '#33295c', 0.9), (100, 34, 40, 14, '#1b2c50', 0.8), (0, -18, 44, 16, '#1d3057', 0.8), (-90, -22, 50, 18, '#231f4a', 0.8), (-20, 44, 60, 20, '#17294a', 0.7), (-125, 52, 60, 18, '#1f2750', 0.7)]


def night():
    """The dark, blue and violet with dust before it, and brown around the sun: height x width x 3, the lowest row first."""
    wide, high = NIGHT
    az, up = np.meshgrid(((np.arange(wide, dtype=np.float32) + 0.5) / wide - 0.5) * 360, ((np.arange(high, dtype=np.float32) + 0.5) / high - 0.5) * 180)
    grain = lambda cells, seed, count=4, fade=0.6, lean=1.0: layers((az + 180) / 360 * cells, up / 360 * cells * lean + 40, seed, count, fade, wrap=cells)
    picture = blend([(0, '#070c18'), (0.45, '#0a1120'), (1, '#0f1a30')], 0.5 + 0.5 * grain(6, 11, 3))
    fine = grain(24, 21, 5, 0.6, 1.3)
    puffs = grain(40, 27, 3, 0.55, 1.2)
    for bearing, height, across, tall, paint, much in CLOUDS:
        far = (az - bearing + 180) % 360 - 180
        near = np.exp(-(far / across) ** 2 - ((up - height) / tall) ** 2)
        over(picture, paint, np.clip(near * much * step(-0.60, 0.75, fine * 1.1 + 0.45 * puffs) * 1.15, 0, 1))
    over(picture, '#080d19', step(0.05, 0.50, grain(20, 31, 5, 0.6, 1.7)) * 0.55)         # dust that lets no light through
    bearing, height = SHEETS['sun'][:2]
    far = np.hypot(((az - bearing + 180) % 360 - 180) * np.cos(np.radians(up)), up - height)
    over(picture, blend([(8, '#3a2417'), (14, '#352419'), (20, '#2a2020'), (30, '#1c1a22'), (44, '#0f121d')], far), step(46, 10, far) * 0.90)
    return np.clip(picture, 0, 1)


def stars(count=520):
    """Corners of small diamonds, three rows a triangle: where to look for them, and their colours with how solid they are."""
    dice, spots, colors = np.random.default_rng(17), [], []
    tints = [color(c) for c in ('#ffffff', '#dfeaff', '#cfe0ff', '#fff1dd', '#f2f6ff')]

    def diamond(bearing, height, wide, tall, tint, much):
        middle, right, up = axes(bearing, height)
        a, b, c, d = (middle + right * x + up * y for x, y in ((-wide, 0), (0, -tall), (wide, 0), (0, tall)))
        spots.extend((a, b, c, a, c, d))
        colors.extend([(*tint, much)] * 6)

    for n in range(count):
        bearing, height = dice.uniform(-180, 180), np.degrees(np.arcsin(dice.uniform(-0.72, 0.92)))
        keen = dice.random() ** 4
        size = radians(0.045 + 0.055 * keen)
        tint = tints[dice.integers(0, 5)]
        diamond(bearing, height, size, size, tint, 0.35 + 0.65 * keen)
        if n % 26 == 0:                                    # a few with a cross of light
            long = radians(dice.uniform(0.5, 0.95))
            diamond(bearing, height, long, size * 0.45, tint, 0.55)
            diamond(bearing, height, size * 0.45, long, tint, 0.55)
            diamond(bearing, height, size * 1.7, size * 1.7, tint, 1.0)
    return np.array(spots), np.array(colors)


def axes(bearing, height):
    """Where something in the sky is, and which way is right and up there, as one sees it."""
    t, e = radians(bearing), radians(height)
    return np.array((sin(t) * cos(e), cos(t) * cos(e), sin(e))), np.array((cos(t), -sin(t), 0)), np.array((-sin(t) * sin(e), -cos(t) * sin(e), cos(e)))


def sheets():
    """The corners of the paintings and their places in the atlas, from its upper left corner."""
    spots, uv = [], []
    for bearing, height, wide, tall, (x, y, w, h) in SHEETS.values():
        middle, right, up = axes(bearing, height)
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 0), (1, 1), (0, 1)):
            spots.append(middle + right * np.tan(radians(wide)) * (2 * u - 1) + up * np.tan(radians(tall)) * (2 * v - 1))
            uv.append(((x + 0.5 + u * (w - 1)) / ATLAS[0], (y + 0.5 + (1 - v) * (h - 1)) / ATLAS[1]))
    return np.array(spots), np.array(uv)


def shrunk(picture, wide, high):
    """The same picture with fewer dots: each is the mean of what it covers."""
    for axis, count in ((0, high), (1, wide)):
        whole = np.cumsum(np.insert(np.moveaxis(picture, axis, 0).astype(np.float64), 0, 0, axis=0), axis=0)
        at = np.linspace(0, whole.shape[0] - 1, count + 1)
        low = np.minimum(at.astype(int), whole.shape[0] - 2)
        part = (at - low).reshape(-1, *[1] * (picture.ndim - 1))
        edge = whole[low] * (1 - part) + whole[low + 1] * part
        picture = np.moveaxis(np.diff(edge, axis=0) * count / (whole.shape[0] - 1), 0, axis)
    return picture.astype(np.float32)


def cut_out(draw, wide, high):
    """What `draw` paints on a canvas of this size, without the canvas: painted on black and on white, the difference is what one sees
    through it. Its colours are multiplied with how solid it is."""
    space.WIDE, space.HIGH = wide, high
    x, y = space.places()
    black, white = np.zeros((high, wide, 3), np.float32), np.ones((high, wide, 3), np.float32)
    draw(black, x, y)
    draw(white, x, y)
    solid = np.clip(1 - (white - black).min(-1, keepdims=True), 0, 1)
    return np.concatenate([np.clip(black, 0, 1), solid], -1)


def paintings():
    """The atlas: height x width x 4, the lowest row first."""
    atlas = np.zeros((ATLAS[1], ATLAS[0], 4), np.float32)
    old = space.WIDE, space.HIGH, space.EARTH, space.SUN, space.GIANT

    def lay(name, picture):
        x, y, w, h = SHEETS[name][4]
        edge = np.minimum.reduce(np.meshgrid(*(np.minimum(np.arange(n) + 0.5, n - np.arange(n) - 0.5) for n in (w, h))))
        atlas[y:y + h, x:x + w] = shrunk(picture, w, h) * step(1, 0.09 * h, edge)[..., None]        # its glow ends before its sheet does

    space.EARTH = (288.0, 288.0, 202.5)
    lay('earth', cut_out(space.the_earth, 576, 576))
    space.SUN = (362.0, 362.0, 211.0)
    lay('sun', cut_out(lambda *to: space.sun(*to, whole=True), 724, 724))
    space.GIANT = (532.0 - space.RING[0], 266.0, 232.0)
    lay('giant', cut_out(space.giant, 1064, 532))
    lay('big_moon', cut_out(lambda p, x, y: space.moon(p, x, y, 128.0, 128.0, 78.0, 8), 256, 256))
    lay('small_moon', cut_out(lambda p, x, y: space.moon(p, x, y, 64.0, 64.0, 38.0, 3), 128, 128))
    space.WIDE, space.HIGH, space.EARTH, space.SUN, space.GIANT = old
    solid = atlas[..., 3:]
    atlas[..., :3] = np.clip(atlas[..., :3] / np.maximum(solid, 1 / 255), 0, 1)
    return atlas[::-1]
