"""The sky of the Jupiter arena, painted with numbers: bands of cloud that stream around the Great Red Spot, and the dark
storm that hangs over them.

The picture runs once around the horizon (left to right: bearings from -180 to 180 degrees) and from a little below the
horizon to the zenith. Low down it is drawn finer than high up: `rise_of` says how high a row stands.
"""

import hashlib
import os
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np

SIZE = (12288, 2048)
LOW, SPAN = -6.0, 96.0            # degrees above the horizon of the lowest row, and how many degrees the picture is high
SPOT = (13.0, 3.45)               # the Great Red Spot: its bearing and how high it stands, in degrees
SPOT_SIZE = (3.0, 1.06)           # half its width and half its height


def rise_of(v):
    """Degrees above the horizon for a place in the picture, 0 at its bottom and 1 at its top."""
    return LOW + SPAN * v * v


def color(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def step(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def noise(x, y, seed, wrap=None):
    """Smooth random numbers from about -1 to 1 at many places. `wrap` makes it repeat after that many units of x."""
    size = 256
    grid = np.random.default_rng(seed).random((size, size), np.float32) * 3 - 1.5
    i, j = np.floor(x), np.floor(y)
    tx, ty = x - i, y - j
    tx, ty = tx * tx * tx * (tx * (tx * 6 - 15) + 10), ty * ty * ty * (ty * (ty * 6 - 15) + 10)
    i, j = i.astype(np.int32), j.astype(np.int32)
    left, right = (np.mod(i, wrap) % size, np.mod(i + 1, wrap) % size) if wrap else (i % size, (i + 1) % size)
    low, high = (j % size) * size, ((j + 1) % size) * size
    grid = grid.ravel()
    a = grid[low + left]
    a += (grid[low + right] - a) * tx
    b = grid[high + left]
    b += (grid[high + right] - b) * tx
    return a + (b - a) * ty


def layers(x, y, seed, count=4, fade=0.5, wrap=None):
    total, size, sum_of = 0.0, 1.0, 0.0
    for k in range(count):
        total = total + size * noise(x * 2 ** k, y * 2 ** k, seed + k, wrap and wrap * 2 ** k)
        sum_of += size
        size *= fade
    return total / sum_of


def blend(stops, x):
    """Colours along a line: `stops` are (place, colour), in order."""
    places = np.array([s[0] for s in stops], np.float32)
    colors = np.stack([color(s[1]) for s in stops])
    return np.stack([np.interp(x, places, colors[:, c]).astype(np.float32) for c in range(3)], -1)


def over(picture, paint, much):
    """Lay a colour, or another picture, over this one."""
    picture += ((color(paint) if isinstance(paint, str) else paint) - picture) * much[..., None]


def flats(x, size, soft=0.35):
    """The same value in flat steps of this size, as a brush lays paint; `soft` is how much of a step is slope."""
    y = x / size
    low = np.floor(y)
    return (low + step(0.5 - soft / 2, 0.5 + soft / 2, y - low)) * size


# The bands by their height above the horizon, read off the reference.
BANDS = [(-6, '#8a5a42'), (-1.5, '#b07a50'), (-0.3, '#cf9a66'), (0.5, '#dcae78'), (1.0, '#c98d5c'), (1.35, '#e7c594'), (1.9, '#f1dcb0'), (2.3, '#dcae78'),
         (2.65, '#eed6a8'), (3.0, '#cf9560'), (3.4, '#ebcb98'), (3.85, '#d39a66'), (4.1, '#b06a45'), (4.5, '#a05a3d'), (4.85, '#c98f5e'), (5.2, '#ead0a0'), (5.65, '#cf9a68'),
         (6.1, '#f4e2ba'), (6.8, '#f9eac4'), (7.3, '#ecc88f'), (7.8, '#dda066'), (8.3, '#cc8650'), (8.9, '#a8684a'), (9.8, '#7d5145'), (11.5, '#694641'),
         (15, '#5c403e'), (24, '#64453f'), (40, '#523a3b'), (90, '#4a3536')]


def strip(az, up, wall=True):
    """One upright strip of the picture, for these bearings and heights. `wall`: see `paint`."""
    az, up = np.meshgrid(az.astype(np.float32), up.astype(np.float32))

    # Everything streams along the horizon and parts around the spot, like a river around a stone: `flow` says which
    # layer of the river a place belongs to, and stays the same all along one stream. Higher up the streams climb to the
    # right, as they do in the reference.
    dx, dy = (az - SPOT[0]) / SPOT_SIZE[0], (up - SPOT[1]) / SPOT_SIZE[1]
    r = np.sqrt(dx * dx + dy * dy)
    part = np.where(r > 1, 1.0 / np.maximum(r, 1) ** 1.7, 1.0) * np.exp(-np.clip(r - 1, 0, None) / 4.5)
    flow = up - (up - SPOT[1]) * part * 0.94
    near = np.exp(-((az - SPOT[0]) / 34) ** 2)
    flow -= 0.075 * (az - SPOT[0]) * near * step(3.0, 7.5, up)

    # Slow waves in the bands, more of them higher up, and the curls that the spot leaves behind on its left.
    wave = 0.55 * layers(az / 22.5, up / 4.0, 11, 2, wrap=16) + 0.22 * layers(az / 5.625, up / 1.6, 21, 3, wrap=64)
    flow += wave * (0.35 + 0.65 * step(3, 9, up)) * (1 - 0.85 * part)
    broad = layers((az + 2.5 * part * dx) / 11.25, flow / 0.75, 61, 3, 0.55, wrap=32)
    # Behind the spot, on its left, the bands break in rows of small waves, like foam behind a stone.
    along = az - (SPOT[0] - 2.4)
    lift = up - (SPOT[1] + 1.12 + 0.055 * along)                   # they come down to the left
    sway = 0.60 * layers(az / 2.8125, up / 0.9, 31, 3, wrap=128)
    big = 0.55 + 0.65 * step(-9, -1.5, along)                      # the nearer to the spot, the bigger
    turn = 2 * np.pi * (az / 1.30 + 0.16 * lift / 0.34 + 0.95 * sway)
    ripple = lift / 0.44 + big * (0.24 * np.sin(turn) + 0.10 * np.sin(2.6 * turn + 1.1)) + 0.75 * sway
    where = step(0.7, -0.9, along) * step(-14.0, -7.0, along) * np.exp(-(np.abs(lift + 0.12) / (0.74 + 0.028 * along)) ** 4)
    foam = np.cos(2 * np.pi * ripple) * where
    clots = layers(az / 0.9375 + 0.5 * np.sin(turn), lift / 0.30, 37, 2, wrap=384)
    crest = where * step(-7.5, -2.5, along) * step(0.02, 0.16, clots + 0.42 * np.cos(2 * np.pi * ripple) - 0.42 - 0.35 * np.abs(lift - 0.05) + 0.25 * step(-5, -1, along))
    flow += 0.10 * foam

    # Strokes of a broad brush that follow the stream.
    drift = az + 2.5 * part * dx
    broad = layers(drift / 11.25, flow / 0.75, 61, 3, 0.55, wrap=32)
    brush = layers(drift / 5.625 + 0.3 * broad, flow / 0.30, 66, 3, 0.5, wrap=64)
    dabs = layers(drift / 2.8125 + 0.4 * brush, flow / 0.17, 71, 2, 0.5, wrap=128)
    level = flow + (0.55 * broad + 0.36 * brush + 0.16 * dabs) * step(-1, 3, up) * (1 - 0.6 * part)
    picture = blend(BANDS, flats(level, 0.27))
    picture *= (1 + 0.10 * flats(brush, 0.5) + 0.06 * broad + 0.05 * flats(dabs, 0.6))[..., None]
    # To the right of the spot the bands are browner, with strokes of orange in them.
    right = step(16, 27, az) * step(75, 45, az) * step(1.2, 3.2, up)
    picture *= (1 - np.array([0.07, 0.15, 0.20], np.float32) * right[..., None])
    over(picture, '#d2844f', 0.60 * step(0.10, 0.22, brush + 0.25 * dabs) * step(8, 20, az) * step(75, 45, az) * step(3.0, 4.6, up) * (1 - part))

    # The curls are drawn in cream with a dark line below, like foam.
    over(picture, '#b9754d', 0.62 * where)
    over(picture, '#a35c3e', 0.80 * step(0.30, 0.50, -foam))
    over(picture, '#efd3a4', 0.90 * step(0.22, 0.40, foam + 0.10 * brush))
    over(picture, '#fbf1da', 0.92 * crest)

    # The spot: an eye with a cream collar and a brown lid, and in it strokes that wind inwards.
    turn = np.arctan2(dy, dx)
    c, d = np.cos(turn), np.sin(turn)
    eye = r
    q = eye * (1 + 0.035 * layers(c * 2.2 + 5, d * 2.2 + 5, 81, 2))
    over(picture, '#f6e3b8', 0.85 * step(1.62, 1.12, q) * step(0.92, 1.05, q) * (0.75 + 0.25 * np.clip(1 + brush, 0, 1.4)))
    over(picture, '#a2583a', 0.92 * np.exp(-((q - 1.92 - 0.10 * broad) / 0.24) ** 2) * step(0.05, 0.75, dy / np.maximum(r, 0.01)))
    over(picture, '#c98a5a', 0.55 * np.exp(-((q - 1.75) / 0.22) ** 2) * step(0.05, 0.75, -dy / np.maximum(r, 0.01)))
    wind = q * 2.6 - turn / (2 * np.pi)
    strokes = np.sin(wind * 2 * np.pi + 1.4 * layers(c * 1.3 + 3, d * 1.3 + q * 1.5 + 3, 91, 2)) * (0.55 + 0.6 * layers(c * 2.6 + 9, d * 2.6 + q * 2.4, 95, 2))
    body = blend([(0, '#ac4f2c'), (0.25, '#bd5f36'), (0.5, '#cc723e'), (0.75, '#d98a4e'), (1.0, '#e6a868')], np.clip(0.16 + 0.60 * np.clip(q, 0, 1) ** 1.3 + 0.27 * strokes + 0.09 * brush - 0.05 * dy, 0, 1))
    over(picture, body, step(1.06, 0.95, q))
    over(picture, '#94492a', np.exp(-((q - 1.0) / 0.05) ** 2) * (0.35 + 0.35 * step(-0.2, 0.6, d)))

    # Around the spot the light gathers; away from it the bands are a little browner.
    over(picture, '#ffe9bd', 0.34 * np.exp(-((az - SPOT[0] + 2) / 13) ** 2) * np.exp(-((up - 6.6) / 1.7) ** 2) * step(-0.5, 0.3, brush))
    picture *= (0.87 + 0.13 * np.exp(-((az - SPOT[0]) / 52) ** 2))[..., None]

    # The storm above: broad grey-brown sheets with torn lower edges, hanging lowest to the left of the spot and rising to
    # its right, where the light comes under them.
    slant = up - 0.16 * (az - SPOT[0]) * near
    warp = layers(az / 22.5, slant / 6.0, 101, 2, wrap=16)
    mass = layers(az / 11.25 + 0.9 * warp, slant / 2.9 + 0.7 * warp, 105, 3, 0.5, wrap=32)
    torn = 1.25 * mass + 0.55 * layers(az / 5.625 + 0.5 * warp, slant / 1.25, 111, 3, 0.5, wrap=64)
    places = np.array([-180, -120, -60, -30, -12.5, -2.5, 4, 11.5, 18.5, 26.5, 35, 60, 120, 180], np.float32)
    edges = np.array([7.5, 6.0, 7.0, 5.0, 4.7, 5.2, 6.9, 9.4, 11.6, 9.6, 7.9, 8.0, 6.5, 7.5], np.float32)
    depth = up - np.interp(az, places, edges).astype(np.float32) + torn
    # Sheet hangs over sheet, the lowest the lightest. Each is painted in a few flat tones, with a torn edge the light catches.
    for k, (shift, dark, seed) in enumerate(((-2.3, 0.46, 156), (-1.1, 0.26, 161), (0.3, 0.10, 171), (1.9, -0.02, 181), (4.2, -0.10, 191))):
        ragged = 0.75 * layers(az / 5.625 + 0.7 * warp, slant / 1.5 + 0.5 * mass, seed, 3, 0.55, wrap=64) + 0.22 * layers(az / 1.40625 + 0.8 * mass, slant / 0.34, seed + 3, 2, 0.5, wrap=256)
        deep = depth - shift + ragged
        cover = step(-0.07, 0.10, deep)
        strokes = 0.62 * layers(az / 5.625 + 1.2 * warp + 0.10 * slant, slant / 0.85 + 0.8 * mass, seed + 5, 3, 0.55, wrap=64) + 0.40 * mass + 0.16 * layers(az / 1.875 + 0.9 * warp, slant / 0.26 + mass, seed + 8, 2, 0.5, wrap=192)
        tone = dark + strokes + 0.34 * np.exp(-(deep / 0.55) ** 2) - 0.10 * step(0, 3.5, deep)
        sheet = blend([(-0.8, '#503b3d'), (-0.45, '#5c4544'), (-0.15, '#6a4f49'), (0.10, '#7a594d'), (0.35, '#8d6552'), (0.60, '#a97556'), (0.85, '#c88f5f'), (1.15, '#dfae76')], flats(tone, 0.17))
        over(picture, sheet, (0.62, 0.86, 0.96, 0.97, 0.97)[k] * cover)
    # Behind the great tower of cloud on the left all is rust.
    rust = 0.75 * layers(az / 11.25 + 0.5 * warp, up / 4.2 + 0.6 * warp, 151, 3, 0.55, wrap=32) + 0.35 * layers(az / 2.8125, up / 1.3, 155, 3, 0.55, wrap=128)
    over(picture, blend([(-0.7, '#8a5542'), (-0.25, '#9d6448'), (0.05, '#ad7050'), (0.35, '#bf855c'), (0.7, '#d3a06c')], flats(rust - 0.10 * step(3, 12, up), 0.16)), wall * step(-18.5, -25, az + 1.5 * mass) * step(-72, -46, az + 6 * mass) * step(-1.5, 1.5, up))
    banks(picture, az, up)
    return np.clip(picture, 0, 1)


# Banks of small clouds before the horizon: how high their tops stand, how long and how high their heads are (degrees), light.
BANKS = [(1.75, 2.8125, 0.34, 0.02), (1.15, 2.8125, 0.42, 0.08), (0.45, 3.75, 0.52, 0.0), (-0.40, 3.75, 0.62, 0.07), (-1.35, 5.625, 0.75, 0.02), (-2.60, 5.625, 0.90, 0.05), (-3.90, 7.5, 1.0, 0.0)]
CLOUD = [(0.0, '#96593f'), (0.18, '#ab6b49'), (0.34, '#bd7f51'), (0.50, '#cf9760'), (0.66, '#deb075'), (0.80, '#ebc88f'), (0.92, '#f3daab'), (1.05, '#f9e8c2')]


def banks(picture, az, up):
    """The far clouds: bank before bank, each with a torn top that the light catches, and in it the relief of its heads."""
    below = int(np.searchsorted(up[:, 0], 3.6))                    # rows are sorted from the bottom up
    az, up, part = az[:below], up[:below], picture[:below]
    for n, (top, long, high, light) in enumerate(BANKS):
        seed, wrap = 200 + 20 * n, round(360 / long)
        warp = layers(az / (2 * long), up / (3 * high) + 7.1 * n, seed, 2, 0.5, wrap=wrap // 2)

        def heads(x, y):                                           # round above, with sharp folds between them
            u, v = x / long + 0.40 * warp, y / (1.7 * high) + 0.30 * warp
            return 0.95 * np.abs(layers(u, v, seed + 3, 1, wrap=wrap)) + 0.50 * np.abs(noise(u * 2, v * 2, seed + 5, wrap * 2)) + 0.24 * np.abs(noise(u * 4, v * 4, seed + 7, wrap * 4))

        here = heads(az, up)
        relief = here - heads(az + 0.06 * long, up + 0.16 * high)  # light from above, on the right
        deep = top + 0.75 * layers(az / 22.5, np.full_like(up, 3.3 * n), seed + 9, 2, 0.6, wrap=16) + high * (1.25 * here - 0.5) - up
        cover = step(-0.02, 0.05, deep)
        tone = 0.36 + light + 0.95 * relief + 0.22 * here + 0.26 * np.exp(-np.clip(deep, 0, None) / (0.45 * high)) - 0.16 * step(0.6, 3.2, deep / high) + 0.10 * warp
        over(part, blend(CLOUD, flats(tone, 0.13)), cover * (0.72 + 0.045 * n))
    picture[:below] = part


def paint(size=SIZE, parts=48, wall=True):
    """The whole sky as rows of red, green and blue from 0 to 1, the lowest row first. The `wall` of rust behind the great tower
    on the left belongs to the view of the reference: from elsewhere the tower does not hide where it ends."""
    width, height = size
    az = (np.arange(width, dtype=np.float32) + 0.5) / width * 360 - 180
    up = rise_of((np.arange(height, dtype=np.float32) + 0.5) / height)
    with ThreadPoolExecutor(min(12, os.cpu_count() or 4)) as pool:
        return np.concatenate(list(pool.map(lambda piece: strip(piece, up, wall), np.array_split(az, parts))), axis=1)


def painted(size=SIZE, wall=True):
    """The same sky, kept in the temporary folder: painting it takes a minute in full size, and every view needs it."""
    with open(__file__, encoding='utf-8') as text:
        mark = hashlib.md5(text.read().encode()).hexdigest()[:10]
    path = os.path.join(tempfile.gettempdir(), f'jupiter-sky-{mark}-{size[0]}x{size[1]}{"" if wall else "-open"}.npy')
    if not os.path.exists(path):
        half = f'{path}.{os.getpid()}.npy'
        np.save(half, (paint(size, wall=wall) * 255 + 0.5).astype(np.uint8))
        os.replace(half, path)                                     # whole or not at all: another view may be reading
    return np.load(path).astype(np.float32) / 255


def look(picture, wide=71.0, across=1344, rows=(12.0, -4.5), middle=0.0):
    """A look at part of it, for checking: straight in degrees, without perspective."""
    height, width = picture.shape[:2]
    az = np.linspace(-wide / 2, wide / 2, across) + middle
    up = np.linspace(rows[1], rows[0], int(across * (rows[0] - rows[1]) / wide))
    i = np.mod(((az + 180) / 360 * width).astype(int), width)
    j = np.clip((np.sqrt(np.clip(up - LOW, 0, None) / SPAN) * height).astype(int), 0, height - 1)
    return picture[j][:, i][::-1]
