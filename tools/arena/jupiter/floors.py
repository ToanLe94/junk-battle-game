"""The paint on the floors, made with numbers: three pictures that the game multiplies the plain colours with, where half grey
changes nothing.

`steel` is a piece of floor that repeats: plates with their seams, scratches, rust. It is fine enough to stand on. `stains` is
all of the arena from above, too coarse for a seam: broad patches, and the dark at the foot of everything that stands there.
`grime` repeats on all that is built: blotches, runs of dirt and chipped paint. look.py has the same marks for the pictures.
"""

from math import cos, radians, sin

import numpy as np

import layout
from sky import color, over, step

PLATE = (7.4, 5.2)                  # metres
STEEL = (2 * PLATE[0], 2 * PLATE[1])        # what `steel` covers: two rows of two plates
GRIME = 4.0                         # and `grime`
REACH = 66.0                        # `stains` reaches this far from the middle


def noise(u, v, cells, seed):
    """Smooth random numbers from about -1 to 1. It repeats when u or v grow by 1, and has so many cells on the way."""
    across, up = cells
    grid = np.random.default_rng(seed).random((up, across), np.float32) * 3 - 1.5
    x, y = u * across, v * up
    i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    tx, ty = x - i, y - j
    tx, ty = tx * tx * tx * (tx * (tx * 6 - 15) + 10), ty * ty * ty * (ty * (ty * 6 - 15) + 10)
    i, j, i2, j2 = i % across, j % up, (i + 1) % across, (j + 1) % up
    low = grid[j, i] + (grid[j, i2] - grid[j, i]) * tx
    high = grid[j2, i] + (grid[j2, i2] - grid[j2, i]) * tx
    return low + (high - low) * ty


def layers(u, v, cells, seed, count=3, fade=0.55):
    total, size, sum_of = 0.0, 1.0, 0.0
    for k in range(count):
        total = total + size * noise(u, v, (cells[0] * 2 ** k, cells[1] * 2 ** k), seed + k)
        sum_of += size
        size *= fade
    return total / sum_of


def spread(wide, high):
    """The middle of every dot of a picture, from 0 to 1, the lowest row first."""
    return np.meshgrid((np.arange(wide, dtype=np.float32) + 0.5) / wide, (np.arange(high, dtype=np.float32) + 0.5) / high)


def marks(x, share):
    """Spots with a hard edge where the numbers are highest: on this share of the picture."""
    at = np.quantile(x, 1 - share)
    return step(at - 0.02, at + 0.02, x)


def lines(x, y, half):
    """How much of a seam runs through a place: the plates lie in rows, every other one shifted. Also which plate it is."""
    wide, tall = PLATE
    row = np.floor(y / tall)
    x = x - np.where(row % 2 == 1, 0.32 * wide, 0)
    column = np.floor(x / wide)
    near = np.minimum(np.minimum(x - column * wide, (column + 1) * wide - x), np.minimum(y - row * tall, (row + 1) * tall - y))
    return step(half + 0.012, half - 0.004, near), (row % 2 * 2 + column % 2).astype(np.int32)


def steel(size=1024):
    u, v = spread(size, size)
    base = color('#97846f')
    bent = [0.022 * noise(u, v, (6, 4), seed) for seed in (1, 2)]
    x, y = u * STEEL[0] + bent[0], v * STEEL[1] + bent[1]
    seam, plate = lines(x, y, 0.030)
    pair, _ = lines(x + 0.15, y + 0.15, 0.010)                     # a finer, light line beside it
    picture = np.tile(base, (size, size, 1)) * (np.array([1.02, 0.985, 0.995, 1.03], np.float32)[plate])[..., None]
    over(picture, '#6d5c4a', 0.16 * marks(layers(u, v, (6, 5), 10, 4, 0.6), 0.07))
    over(picture, '#a8713c', 0.30 * marks(layers(u, v, (12, 24), 20, 3, 0.6), 0.012))
    over(picture, '#62523f', 0.42 * marks(layers(u, v, (9, 56), 30, 3, 0.7), 0.010))
    over(picture, '#bba589', 0.32 * marks(layers(u, v, (30, 10), 40, 2, 0.6), 0.012))
    worn = step(-0.45, 0.15, layers(u, v, (5, 4), 50, 3))
    over(picture, '#c4b092', 0.42 * pair)
    over(picture, '#4d4034', seam * (0.40 + 0.40 * worn))
    # Long straight cuts across several plates.
    for at, along, half in ((2.1, x, 0.012), (6.0, y, 0.010)):
        over(picture, '#5b4d40', 0.44 * worn * step(half + 0.010, half - 0.003, np.abs(along - at)))
    return np.clip(picture / base / 2, 0, 1)


def grime(size=512):
    u, v = spread(size, size)
    shade = np.ones((size, size), np.float32)
    blotch = layers(u, v, (3, 3), 60, 3, 0.6)
    shade *= 1 - 0.08 * step(0.22, 0.28, blotch) + 0.07 * step(-0.30, -0.38, blotch)
    shade *= 1 - 0.12 * marks(layers(u, v, (14, 2), 70, 2, 0.6), 0.09)             # runs of dirt, down the walls
    picture = np.repeat(shade[..., None], 3, 2)
    picture *= 1 + (np.array([0.42, 0.36, 0.33], np.float32) - 1) * (0.45 * marks(layers(u, v, (14, 14), 80, 3, 0.65), 0.010))[..., None]
    return np.clip(picture / 2, 0, 1)


def foot_prints():
    """The things that stand on the floors: (place, turn in radians, half its width, half its length), a round one without a length."""
    for thing in layout.RULES['things']:
        size, middle = thing.get('size', 1), layout.spot(thing['on'], thing['x'], thing['z'])
        shape = layout.RULES['shapes'][thing['look']][0]
        if thing['look'] in ('fence', 'rail'):
            continue
        turn = radians(layout.frame(thing['on'])[1] + thing.get('yaw', 0))
        if shape['kind'] == 'pillar':
            yield middle, turn, shape['radius'] * size, None
        else:
            yield middle, turn, shape['width'] * size / 2, shape['length'] * size / 2


def stains(size=1024):
    u, v = spread(size, size)
    x, y = (u * 2 - 1) * REACH, (v * 2 - 1) * REACH
    broad = layers(u, v, (22, 22), 90, 3, 0.55)
    picture = np.repeat((1 + 0.06 * step(0.12, 0.17, broad) - 0.06 * step(-0.20, -0.26, broad))[..., None], 3, 2)
    over(picture, picture * np.array([0.86, 0.83, 0.80], np.float32), 0.7 * marks(layers(u, v, (34, 34), 100, 3, 0.6), 0.04))
    dark = np.zeros((size, size), np.float32)
    for middle, turn, wide, long in foot_prints():
        reach = np.hypot(wide, long or 0) + 2
        # Only the dots around it.
        i0, i1 = (np.clip(((c + d) / REACH + 1) / 2 * size, 0, size).astype(int) for c in (middle.x,) for d in (-reach, reach))
        j0, j1 = (np.clip(((c + d) / REACH + 1) / 2 * size, 0, size).astype(int) for c in (middle.y,) for d in (-reach, reach))
        dx, dy = x[j0:j1, i0:i1] - middle.x, y[j0:j1, i0:i1] - middle.y
        if long is None:
            far = np.hypot(dx, dy) - wide
        else:
            a, b = np.abs(dx * cos(turn) - dy * sin(turn)) - wide, np.abs(dx * sin(turn) + dy * cos(turn)) - long
            far = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0)
        part = dark[j0:j1, i0:i1]
        np.maximum(part, step(1.1, 0.0, far) ** 1.5, out=part)
    picture *= (1 - np.array([0.42, 0.47, 0.47], np.float32) * dark[..., None])
    return np.clip(picture / 2, 0, 1)
