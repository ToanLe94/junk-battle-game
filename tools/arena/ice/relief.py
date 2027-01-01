"""How high the ground lies, and how far it is to a pit. The sums are those of the lava island (tools/arena/mix/relief.py), and so those
of src/game/arena.ts; outside the fence the snow rises and falls as the picture has it. Everything takes and gives whole arrays of numpy."""

from math import cos, radians, sin

import numpy as np

import layout
from borrow import mix

_mix = mix('relief')
noise, smooth, along, inside, within, oval = _mix.noise, _mix.smooth, _mix.along, _mix.inside, _mix.within, _mix.oval

OUT = layout.RADIUS + 3.5                  # up to here the ground is that of the rules


def height(x, y):
    """The land: what cars drive on, and the snowfield around it. Over a pit it goes on as if there was none."""
    x, y = np.asarray(x, np.float64), np.asarray(y, np.float64)
    z, far = _mix.height(x, y), np.hypot(x, y)
    if np.max(far) <= OUT:
        return z
    rise = np.zeros(np.broadcast(x, y).shape)
    for bearing, away, wide, deep, tall in layout.SWELLS:
        cx, cy = layout.polar(bearing, away)
        a = radians(bearing)
        u, v = (x - cx) * cos(a) - (y - cy) * sin(a), (x - cx) * sin(a) + (y - cy) * cos(a)
        rise = np.maximum(rise, tall * np.clip(1 - (u / wide) ** 2 - (v / (deep * 1.7)) ** 2, 0, 1) ** 1.5)
    rise = rise + 0.35 * noise(x, y, 17, 3) + 1.1 * noise(x, y, 46, 4) * smooth(90, 150, far)
    return z + rise * smooth(OUT, OUT + 14, far)


def ground_at(x, y):
    """The height of one place, for whatever is put there."""
    return float(height(x, y))


def to_pits(x, y):
    """How many metres places lie inside a pit; less than 0 outside."""
    return within(x, y, layout.PITS)


def climb(slope, x, y):
    """Where places lie on the way out of a pit: how far up it they are, 0 to 1, and whether they are on it at all."""
    a = radians(slope['yaw'])
    dx, dy = x - slope['x'], y - slope['z']
    across, up = dx * cos(a) - dy * sin(a), dx * sin(a) + dy * cos(a)
    return np.clip(up / slope['length'] + 0.5, 0, 1), (np.abs(across) <= slope['width'] / 2) & (np.abs(up) <= slope['length'] / 2)
