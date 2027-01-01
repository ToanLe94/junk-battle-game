"""Space over the ice: a clear night, paler towards the horizon, as one picture that goes all the way round, stars as little specks, and
a planet of gas with wide rings and a few moons as sheets with a painting each. In the pictures of the reference the planet stands low
behind the snow; over the arena in the game it hangs a little higher, so that one sees it over the fence from behind a car."""

import hashlib
import os
import tempfile
from math import cos, radians, sin

import numpy as np

import space
from borrow import mix
from sky import blend, layers, noise, over, step

_mix = mix('heaven')
axes, shrunk = _mix.axes, _mix.shrunk

NIGHT = (2048, 1024)
ATLAS = (1536, 1024)
WINDOWS = dict(giant=(0, 0, 1536, 768), moon=(0, 768, 256, 256), small_moon=(256, 768, 128, 128))         # places in the atlas, from its upper left corner
# What hangs there: which painting, bearing and height in degrees, and how many degrees half of its sheet is wide and high.
SHEETS = [('giant', -9.0, 13.5, 30.0, 16.1), ('moon', -46.0, 19.0, 3.4, 3.4), ('small_moon', 41.0, 20.0, 1.9, 1.9), ('moon', 158.0, 22.0, 4.6, 4.6), ('small_moon', -122.0, 15.0, 2.4, 2.4)]
IN_PICTURES = [('giant', -5.0, 7.6, 25.5, 13.5), ('moon', -31.0, 7.4, 1.9, 1.9), ('small_moon', 28.5, 7.8, 1.3, 1.3)]     # as in 4_1
TILT = 14.0                                          # the rings rise to the right by so many degrees


def night():
    """Navy above, the blue of the snow near the horizon, and a pale band of far stars: height x width x 3, the lowest row first."""
    wide, high = NIGHT
    az, up = np.meshgrid(((np.arange(wide, dtype=np.float32) + 0.5) / wide - 0.5) * 360, ((np.arange(high, dtype=np.float32) + 0.5) / high - 0.5) * 180)
    grain = lambda cells, seed, count=4, fade=0.6, lean=1.0: layers((az + 180) / 360 * cells, up / 360 * cells * lean + 40, seed, count, fade, wrap=cells)
    picture = blend([(-90, '#22476c'), (-4, '#2f5f8b'), (1.5, '#2c5982'), (5, '#224a72'), (10, '#19375a'), (18, '#132843'), (32, '#0f1e37'), (55, '#0b162b'), (90, '#091224')], up + 2.0 * grain(9, 5, 3))
    # The band of far stars crosses the sky from the west over the south to the east.
    lean = radians(38.0)
    turn = np.radians(az - 95.0)
    off = np.degrees(np.arcsin(np.clip(np.sin(np.radians(up)) * cos(lean) - np.cos(np.radians(up)) * np.sin(turn) * sin(lean), -1, 1)))
    fine, puffs = grain(24, 21, 5, 0.6, 1.3), grain(40, 27, 3, 0.55, 1.2)
    band = np.exp(-(off / 17.0) ** 2) * step(-0.55, 0.70, fine * 1.1 + 0.45 * puffs)
    over(picture, '#33507c', np.clip(band * 0.55, 0, 1))
    over(picture, '#5b6fa6', np.clip(np.exp(-(off / 7.0) ** 2) * step(0.0, 0.85, fine + 0.6 * puffs) * 0.38, 0, 1))
    over(picture, '#0b1529', step(0.10, 0.55, grain(20, 31, 5, 0.6, 1.7)) * np.exp(-(off / 11.0) ** 2) * 0.55)
    return np.clip(picture, 0, 1)


def stars():
    """As over the lava island, but none below the snow."""
    spots, colors = _mix.stars(620)
    kept = np.repeat(spots.reshape(-1, 3, 3)[:, :, 2].min(1) > 0.02, 3)
    return spots[kept], colors[kept]


def sheets(places=SHEETS):
    """The corners of the paintings and their places in the atlas, from its upper left corner."""
    spots, uv = [], []
    for name, bearing, height, wide, tall in places:
        x, y, w, h = WINDOWS[name]
        middle, right, up = axes(bearing, height)
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 0), (1, 1), (0, 1)):
            spots.append(middle + right * np.tan(radians(wide)) * (2 * u - 1) + up * np.tan(radians(tall)) * (2 * v - 1))
            uv.append(((x + 0.5 + u * (w - 1)) / ATLAS[0], (y + 0.5 + (1 - v) * (h - 1)) / ATLAS[1]))
    return np.array(spots), np.array(uv)


# --- the planet ---

# The rings from the inner to the outer edge: how many radii of the planet out, which colour, how solid.
RINGS = [(1.30, '#4b5d72', 0.0), (1.40, '#53667a', 0.30), (1.52, '#5d6f82', 0.42), (1.60, '#65778a', 0.50), (1.63, '#4a5a6d', 0.14), (1.67, '#7f97ad', 0.55), (1.76, '#93adc6', 0.74), (1.84, '#a9b6da', 0.82), (1.93, '#ada4d8', 0.84), (2.01, '#a7a2d6', 0.84),
         (2.06, '#8fc0dc', 0.86), (2.15, '#a2d3e6', 0.88), (2.23, '#92aec4', 0.82), (2.27, '#5a6c80', 0.22), (2.33, '#53657a', 0.18), (2.37, '#7d8b9c', 0.66), (2.50, '#93a0ae', 0.76), (2.62, '#808d9c', 0.70), (2.70, '#66758a', 0.50), (2.74, '#56677c', 0.12),
         (2.80, '#62738a', 0.30), (2.88, '#56677c', 0.0)]
FLAT = 0.300                                         # how flat they look


def rings(picture, X, Y, cx, cy, r, front):
    """One half of the rings: the one before the planet, or the one behind it."""
    a = radians(TILT)
    dx, dy = X - cx, Y - cy
    u, v = (dx * cos(a) - dy * sin(a)) / r, (dx * sin(a) + dy * cos(a)) / r
    far = np.hypot(u, v / FLAT)
    turn = np.arctan2(v / FLAT, u)
    wave = 0.006 * noise(np.abs(turn) * 2.2 + 9, far * 7, 71)
    where = [b[0] for b in RINGS]
    paint = blend([b[:2] for b in RINGS], far + wave)
    cover = np.interp(far + wave, where, [b[2] for b in RINGS]).astype(np.float32)
    grooves = 0.55 * noise(far * 95, np.abs(turn) * 0.7, 72) + 0.55 * noise(far * 41, np.abs(turn) * 0.9, 73) + 0.35 * noise(far * 19, np.abs(turn), 74)
    paint = paint * (1 + 0.17 * grooves[..., None]) * (0.80 + 0.22 * step(-2.2, 1.6, u))[..., None]
    cover = cover * (1 + 0.22 * grooves)
    half = np.clip(v * r * (1 if front else -1) + 0.5, 0, 1)
    over(picture, paint, np.clip(cover * half, 0, 1))


def giant(picture, X, Y):
    """A planet of gas in beige and brown. The shadow of something falls across it from the upper left, with a straight edge."""
    high, wide = X.shape
    cx, cy, r = wide / 2, high / 2, wide / 2 * np.tan(radians(10.0)) / np.tan(radians(SHEETS[0][3]))
    dx, dy, dz, cover, _, far = space.ball(X, Y, cx, cy, r)
    out = np.maximum(far - 1, 0)
    halo = (np.exp(-out / 0.035) * 0.55 + np.exp(-out / 0.13) * 0.30)[..., None] * (far > 0.97)[..., None]
    space.lighten(picture, halo * np.array((0.42, 0.72, 0.92), np.float32))
    rings(picture, X, Y, cx, cy, r, False)
    a = radians(TILT)
    along, across = dx * cos(a) - dy * sin(a), dx * sin(a) + dy * cos(a)
    lean = across + 0.20 * dz
    swirl = 0.045 * layers(along * 2.4 + 3, lean * 6, 81, 4, 0.6) + 0.022 * noise(along * 8, lean * 18, 85)
    v = lean + swirl
    tone = blend([(-1.0, '#b9ab98'), (-0.80, '#d5c8b0'), (-0.66, '#e6dac0'), (-0.55, '#c6a482'), (-0.49, '#e0d0b3'), (-0.36, '#efe4cb'), (-0.27, '#c29a75'), (-0.18, '#ab8260'), (-0.12, '#d8c2a2'), (0.0, '#efe3c8'), (0.10, '#dcc3a0'), (0.16, '#bb9270'),
                  (0.24, '#d9c09d'), (0.36, '#eadcc1'), (0.46, '#c9a883'), (0.54, '#e2d2b6'), (0.70, '#cdb695'), (0.85, '#b9a58c'), (1.2, '#9c8f80')], v)
    hair = noise(along * 3.0 + 2.0 * v, v * 40, 91) * 0.5 + noise(along * 5, v * 80, 92) * 0.35
    tone = tone * (1 + 0.075 * hair[..., None])
    rolls = 1 - np.abs(layers(along * 3.8, v * 10, 95, 3, 0.55)) * 2
    over(tone, '#b08058', step(0.60, 0.94, rolls) * step(-0.42, -0.28, v) * step(0.30, 0.16, v) * 0.34)
    over(tone, '#f5ecd6', step(0.70, 0.95, rolls) * step(0.12, 0.26, v) * step(0.62, 0.48, v) * 0.28)
    # The edge of the shadow runs down to the right; right beside it the light is strongest.
    edge = dx * 0.775 + dy * -0.632 - 0.035 + 0.006 * noise(dy * 5, dx * 5, 98)
    lit = step(-0.018, 0.018, edge)
    beam = lit * step(0.42, 0.30, edge)
    limb = np.clip(1.10 - 0.42 * far ** 3, 0, 1.05)
    dark, day = np.array((0.455, 0.475, 0.520), np.float32), np.array((0.93, 0.94, 0.95), np.float32)
    tone = tone * (dark * (1 - lit[..., None]) + day * lit[..., None]) * (limb[..., None] * (1 + 0.12 * beam[..., None]))
    over(tone, '#7fb9d8', np.clip(far, 0, 1) ** 7 * 0.62)
    over(tone, '#c8effb', step(0.955, 1.0, far) * 0.70)
    over(picture, tone.astype(np.float32), cover)
    rings(picture, X, Y, cx, cy, r, True)


def paintings():
    """The atlas: height x width x 4, the lowest row first."""
    atlas = np.zeros((ATLAS[1], ATLAS[0], 4), np.float32)

    def lay(name, picture):
        x, y, w, h = WINDOWS[name]
        edge = np.minimum.reduce(np.meshgrid(*(np.minimum(np.arange(n) + 0.5, n - np.arange(n) - 0.5) for n in (w, h))))
        atlas[y:y + h, x:x + w] = shrunk(picture, w, h) * step(1, 0.05 * h, edge)[..., None]        # its glow ends before its sheet does

    lay('giant', _mix.cut_out(giant, 3072, 1536))
    lay('moon', _mix.cut_out(lambda p, x, y: space.moon(p, x, y, 256.0, 256.0, 150.0, 8), 512, 512))
    lay('small_moon', _mix.cut_out(lambda p, x, y: space.moon(p, x, y, 128.0, 128.0, 74.0, 3), 256, 256))
    solid = atlas[..., 3:]
    atlas[..., :3] = np.clip(atlas[..., :3] / np.maximum(solid, 1 / 255), 0, 1)
    return atlas[::-1]


def kept():
    """Night and paintings, from the temporary folder if this script has painted them before."""
    here = os.path.dirname(os.path.abspath(__file__))
    mark = hashlib.md5(b''.join(open(os.path.join(here, path), 'rb').read() for path in ('heaven.py', '../mix/heaven.py', '../mix/space.py', '../jupiter/sky.py'))).hexdigest()[:10]
    path = os.path.join(tempfile.gettempdir(), f'ice-sky-{mark}.npz')
    if not os.path.exists(path):
        np.savez(f'{path}.{os.getpid()}.npz', **{name: (paint() * 255 + 0.5).astype(np.uint8) for name, paint in (('night', night), ('planets', paintings))})
        os.replace(f'{path}.{os.getpid()}.npz', path)
    with np.load(path) as data:
        return {name: data[name].astype(np.float32) / 255 for name in data.files}
