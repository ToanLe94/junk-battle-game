"""The ground reckoned in numbers: how far it is to an edge, what a place is made of, how high it lies. Everything takes and gives
whole arrays of numpy."""

from math import cos, radians, sin

import numpy as np

import layout


# --- soft random numbers ---

def noise(x, y, cell, seed=0):
    """Soft hills from -1 to 1, about `cell` metres wide."""
    grid = np.random.default_rng(seed).random((128, 128)).astype(np.float32) * 2 - 1
    u, v = np.asarray(x, np.float32) / cell + 1000.0, np.asarray(y, np.float32) / cell + 1000.0
    i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    s, t = u - i, v - j
    s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
    at = lambda a, b: grid[(j + b) & 127, (i + a) & 127]
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t


def smooth(low, high, x):
    """0 below `low`, 1 above `high` (or the other way round), smooth between them."""
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


# --- lines and outlines ---

def along(x, y, line, closed=False):
    """How far it is to a line, and which place of the line is nearest: (distance, number of the segment + part of it)."""
    best, place = np.full(np.shape(x), 1e9, np.float32), np.zeros(np.shape(x), np.float32)
    points = list(line) + ([line[0]] if closed else [])
    for n, ((ax, ay), (bx, by)) in enumerate(zip(points, points[1:])):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / max(dx * dx + dy * dy, 1e-9), 0, 1)
        far = np.hypot(x - ax - t * dx, y - ay - t * dy)
        nearer = far < best
        best = np.where(nearer, far, best)
        place = np.where(nearer, n + t, place)
    return best, place


def inside(x, y, outline):
    """Whether places lie inside an outline."""
    odd = np.zeros(np.shape(x), bool)
    for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1]):
        if y1 != y2:
            odd ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1) + x1)
    return odd


def within(x, y, outlines):
    """How many metres places lie inside any of these outlines; less than 0 outside."""
    deepest = np.full(np.shape(x), -1e9, np.float32)
    for outline in outlines:
        far, _ = along(x, y, outline, closed=True)
        deepest = np.maximum(deepest, np.where(inside(x, y, outline), far, -far))
    return deepest


def oval(x, y, cx, cy, rx, ry, yaw):
    """How far out of a tilted oval a place lies: 0 in its middle, 1 on its line."""
    a = radians(yaw)
    dx, dy = x - cx, y - cy
    return np.hypot((dx * cos(a) - dy * sin(a)) / rx, (dx * sin(a) + dy * cos(a)) / ry)


def to_lines(x, y, names):
    """How many metres it is to the nearest of these lines of the layout."""
    return np.minimum.reduce([along(x, y, layout.LINES[name])[0] for name in names])


def to_banks(x, y):
    return to_lines(x, y, layout.BANKS)


def to_rim(x, y):
    return to_lines(x, y, layout.RIMS)


# --- how high the ground lies ---

LIP = 2.0               # how broad the rim of a crater is on both sides, as in src/game/arena.ts


def height(x, y):
    """The same sums as `solidGround` in src/game/arena.ts: what one sees is what cars drive on."""
    x, y = np.asarray(x, np.float64), np.asarray(y, np.float64)
    z = np.zeros(np.broadcast(x, y).shape)
    for b in layout.RULES['bowls']:
        far, flat = np.hypot(x - b['x'], y - b['z']), b.get('flat', 0)
        z = z - np.where(far < b['radius'], b['depth'] / 2 * (1 + np.cos(np.pi * np.clip((far - flat) / (b['radius'] - flat), 0, 1))), 0)
        z = z + b.get('lip', 0) * np.clip(1 - ((far - b['radius']) / LIP) ** 2, 0, 1) ** 2
    for h in layout.RULES['hills']:
        z = z + h['height'] * np.clip(1 - oval(x, y, h['x'], h['z'], h['width'], h['length'], h['yaw']) ** 2, 0, 1) ** 2
    return z


def ground_at(x, y):
    """The height of one place, for whatever is put there."""
    return float(height(x, y))


# --- what the ground is made of ---

def made_of(x, y):
    """'ice', 'mars' or 'moon' for one place: what its walls are made of, too."""
    x, y = np.array([x], np.float32), np.array([y], np.float32)
    if within(x, y, layout.MARS)[0] > 0:
        return 'mars'
    return 'ice' if within(x, y, layout.ICE)[0] > 0 else 'moon'
