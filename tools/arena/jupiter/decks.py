"""The floating decks and what joins them: islands with a rim of plates and a hull below, the hub, bridges and the gate ramp.

What cars drive on is made of DECK, GRATE, FLAT or FLOOR and lies where the rules of the game have it: at z = 0 of every deck
and bridge. What sticks out of that is no higher than a wheel rolls over without anybody seeing it.
"""

import random
from math import cos, hypot, pi, sin

import props
from kit import mix
from layout import WIDE
from props import AMBER, CYAN, CYAN_SOFT
from shapes import DECK, FLOOR, GLOW, GRATE, inset, outline, scaled

STEEL, TRIM = '#97846f', '#8f7f6c'
PLATES = {'teal': '#6d817c', 'dark': '#5b5b56', 'rust': '#a9683a', 'grey': '#7d7266'}
WALL = ('back',)    # the side of a plate that lies on a wall


def rim(p, corners, dice, tall=2.1, busy=1.0):
    """The edge of a deck: a lip, a band of plates with lamps in it, and a lower lip."""
    lip, band, low = inset(corners, -0.10), inset(corners, 0.20), inset(corners, -0.02)
    top, foot = -0.46, -(tall - 0.36)
    p.walls([(corners, 0.0), (lip, -0.05), (lip, -0.38), (band, top), (band, foot), (low, foot - 0.08), (low, -tall), (inset(corners, 1.4), -tall - 0.12)],
            [TRIM, TRIM, '#4a4038', '#463e36', '#5a5046', '#6a5d4f', '#3a3029'])
    for frame, wide, high in p.sides(band, top, band, foot):
        p.lean(frame)
        x = -wide / 2 + 0.12
        while x < wide / 2 - 0.7:
            w = min(dice.uniform(1.5, 3.7), wide / 2 - 0.12 - x)
            if wide / 2 - 0.12 - (x + w) < 0.9:
                w = wide / 2 - 0.12 - x
            at = x + w / 2
            pick = dice.random()
            if pick < 0.24 * busy and w > 1.7:                    # a box that sticks out, with a lamp in it
                p.box((w - 0.2, 0.62, high * 1.16), at=(at, -0.25, -high * 0.10), color=PLATES[dice.choice(('teal', 'teal', 'dark'))], bevel=0.09, hide=WALL)
                p.box((w * 0.66, 0.16, 0.34), at=(at, -0.55, high * 0.27), color='#3a322b', bevel=0.04, hide=WALL)
                p.lamp((w * 0.58, 0.14, 0.17), AMBER, at=(at, -0.60, high * 0.27))
            else:
                shade = PLATES[dice.choice(('teal', 'teal', 'dark', 'dark', 'dark', 'rust', 'grey', 'grey'))]
                p.box((w - 0.10, 0.22, high - 0.08), at=(at, -0.06, 0), color=mix(shade, '#4a4038', dice.uniform(0, 0.25)), bevel=0.045, hide=WALL)
                if dice.random() < 0.35:
                    p.box((w * 0.5, 0.10, high * 0.42), at=(at, -0.19, dice.uniform(-0.15, 0.15)), color=mix(shade, '#4a4038', 0.45), bevel=0.03, hide=WALL)
                elif dice.random() < 0.25:
                    p.lamp((w * 0.55, 0.10, 0.15), AMBER, at=(at, -0.18, high * 0.18))
            x += w
        p.pop()


def hull(p, corners, tiers, dice, top=-2.2, lamps=0.22, plates=(3, 5), tone='#6b5c4d', corners_lit=0.30, tints=('#8b7863', '#3b312a', '#7a5738')):
    """What hangs below a deck: tier under tier, each smaller. `tiers` are (scale above, scale below, height)."""
    z = top
    for n, (k1, k2, tall) in enumerate(tiers):
        upper, lower = scaled(corners, k1), scaled(corners, k2)
        shade = mix(tone, '#2e2621', 0.08 + 0.09 * n)
        p.walls([(upper, z), (lower, z - tall)], [shade], bottom=mix(shade, '#2e2621', 0.5))
        for frame, wide, high in p.sides(upper, z, lower, z - tall):
            p.lean(frame)
            count = max(1, round(wide / dice.uniform(*plates) * (0.6 if p.light and n > 1 else 1)))      # deep down nobody counts them
            for i in range(count):
                w = wide * 0.96 / count
                at = -wide * 0.48 + w * (i + 0.5)
                if dice.random() < 0.85:
                    out = dice.choice((0.18, 0.30, 0.45))
                    p.box((w - 0.16, out * 2, high * dice.uniform(0.62, 0.92)), at=(at, 0, dice.uniform(-0.06, 0.06) * high), color=mix(shade, dice.choice(tints), dice.uniform(0.1, 0.5)), bevel=0.06, hide=WALL)
                    if dice.random() < lamps:
                        p.lamp((w * dice.uniform(0.4, 0.7), 0.16, 0.20), AMBER if dice.random() < 0.62 else CYAN, at=(at, -out - 0.01, dice.uniform(-0.2, 0.2) * high))
            p.pop()
        if n < 3:                                                  # long slots of light that run around some of the corners
            frames = p.sides(upper, z, lower, z - tall)
            for i in range(len(frames)):
                if dice.random() < corners_lit:
                    up, tone_ = dice.uniform(-0.15, 0.2) * tall, AMBER if dice.random() < 0.75 else CYAN
                    for (frame, wide, high), end in ((frames[i], 1), (frames[(i + 1) % len(frames)], -1)):
                        long = min(2.6, wide * 0.42)
                        p.lean(frame)
                        p.box((long, 1.06, 0.42), at=(end * (wide / 2 - long / 2), 0, up), color='#332b25', hide=WALL)
                        p.lamp((long - 0.1, 1.16, 0.20), tone_, at=(end * (wide / 2 - long / 2 + 0.05), 0, up))
                        p.pop()
        z -= tall + 0.05
    return z


def island(p, corners, dice):
    """An outer deck."""
    inner = inset(corners, 0.95)
    p.ring(corners, inset(corners, 0.85), 0.0, TRIM, mat=FLOOR)
    p.ring(inset(corners, 0.85), inner, 0.0, '#4b4037', mat=FLOOR, quiet=True)
    p.floor(inner, 0.0, STEEL, mat=DECK)
    rim(p, corners, dice)
    z = hull(p, corners, [(0.98, 0.95, 2.1), (0.90, 0.79, 2.3), (0.69, 0.51, 2.5), (0.38, 0.22, 2.0)], dice)
    for _ in range(5):                                              # pipes that hang out of the bottom
        a, far, long = dice.uniform(0, 2 * pi), dice.uniform(0.3, 2.0), dice.uniform(1.2, 3.4)
        p.cyl(dice.uniform(0.16, 0.34), long, at=(far * cos(a), far * sin(a), z - long / 2 + 0.6), r2=0.10, color='#4a3e34', seg=6)


def hub(p, corners, dice):
    """The deck in the middle: a deep hull of blocks, like a spinning top."""
    inner = inset(corners, 0.85)
    p.ring(corners, inset(corners, 0.75), 0.0, TRIM, mat=FLOOR)
    p.ring(inset(corners, 0.75), inner, 0.0, '#4b4037', mat=FLOOR, quiet=True)
    p.floor(inner, 0.0, STEEL, mat=DECK)
    rim(p, corners, dice, tall=1.9, busy=1.3)
    radius = max(hypot(x, y) for x, y in corners)
    round_ = outline([(15 + 30 * i, radius) for i in range(12)])
    z = hull(p, round_, [(0.92, 0.88, 1.4), (0.90, 0.80, 1.9), (0.78, 0.66, 2.0), (0.62, 0.49, 2.0), (0.44, 0.31, 1.8), (0.24, 0.14, 1.3)], dice, top=-2.0, lamps=0.30, plates=(1.6, 3.0), tone='#776b60', corners_lit=0.0, tints=('#8d8172', '#3a342f', '#6c5947'))
    for i in range(7):                                              # the spikes at its tip
        a, far, long = 2 * pi * i / 7, dice.uniform(0.4, 2.2), dice.uniform(1.6, 3.6)
        p.box((dice.uniform(0.35, 0.7), 0.35, long), at=(far * cos(a), far * sin(a), z - long / 2 + 1.0), rot=(0, 0, a), color='#51443a', bevel=0.08)


def balcony(p, r=3.5):
    """A round step beside a deck, for a tower to stand on."""
    corners = outline([(22.5 + 45 * i, r) for i in range(8)])
    p.floor(corners, 0.02, TRIM)
    p.walls([(corners, 0.02), (corners, -0.5), (scaled(corners, 0.93), -0.6), (scaled(corners, 0.93), -1.5), (scaled(corners, 0.55), -3.0)], [TRIM, '#4a4038', '#5d5247', '#4a3f35'], bottom='#3a3029')


def bridge(p, kind, length, dice):
    """From deck to deck along y, its floor at z = 0 and its middle at the origin. 'ramp' and 'plain' ones have plates, the
    ramp with big arrows; 'grate' ones let the light through."""
    if p.light:
        light_bridge(p, kind, length, dice)
        return
    h, w = length / 2, WIDE / 2
    p.box((WIDE - 0.5, length - 0.3, 0.34), at=(0, 0, -0.24), color='#4d443b')
    for s in (-1, 1):
        p.box((0.46, length, 0.50), at=(s * (w - 0.23), 0, -0.13), color='#8d7f6d', bevel=0.05)
        p.box((0.16, length - 0.5, 0.42), at=(s * (w - 0.10), 0, -0.55), color='#4a433b', bevel=0.03)
        for i in range(int(length / 2.4)):
            y = -h + 1.6 + i * (length - 3.2) / max(1, int(length / 2.4) - 1)
            p.box((0.14, 0.9, 0.26), at=(s * (w - 0.02), y, -0.53), color='#6a5e50', bevel=0.03)
        p.box((WIDE + 0.1, 0.85, 0.34), at=(0, s * (h - 0.42), -0.10), color='#9a8b78', bevel=0.05)
        p.box((0.55, length - 1.2, 0.5), at=(s * w * 0.48, 0, -0.62), color='#443a32')
    for i in range(int(length / 3.4) + 1):
        p.box((WIDE - 1.4, 0.35, 0.34), at=(0, -h + 1.0 + i * (length - 2.0) / int(length / 3.4), -0.55), color='#51463c')
    y0, y1 = -h + 0.92, h - 0.92
    inner = w - 0.52
    p.hush()                                                       # its plates are parted by light seams, not by ink
    if kind == 'grate':
        strip = 0.62
        rows = max(2, round((y1 - y0) / 3.1))
        p.box((2 * strip, y1 - y0, 0.12), at=(0, 0, -0.015), color='#93877a')
        for i in range(rows):
            a, b = y0 + (y1 - y0) * i / rows, y0 + (y1 - y0) * (i + 1) / rows
            for s in (-1, 1):
                p.box((inner - strip - 0.10, b - a - 0.14, 0.05), at=(s * (inner + strip) / 2, (a + b) / 2, -0.045), color='#85765f', mat=GRATE)
                p.box((inner - strip, 0.15, 0.11), at=(s * (inner + strip) / 2, b if i < rows - 1 else b - 0.05, -0.02), color='#978976')
                p.box((0.12, b - a, 0.11), at=(s * (strip + 0.03), (a + b) / 2, -0.01), color='#6f6355')
            p.plate([(-0.15, a + 0.9, 0.055), (0.15, a + 0.9, 0.055), (0.15, b - 0.9, 0.055), (-0.15, b - 0.9, 0.055)], color=CYAN_SOFT, mat=GLOW)
    else:
        rows = max(3, round((y1 - y0) / 4.2))
        p.box((2 * inner, y1 - y0, 0.06), at=(0, 0, -0.05), color='#a39682')
        for i in range(rows):
            a, b = y0 + (y1 - y0) * i / rows, y0 + (y1 - y0) * (i + 1) / rows
            for s in (-1, 1):
                p.box((inner - 0.10, b - a - 0.12, 0.05), at=(s * inner / 2, (a + b) / 2, -0.012), color=mix('#7b6e5f', '#6b6054', dice.random()))
        signs(p, kind, h)
    p.hush(False)


def signs(p, kind, h):
    """The light on the plates of a bridge: big arrows up a ramp, a few short strips on others."""
    if kind == 'ramp':
        for i, tone in enumerate([CYAN_SOFT, CYAN_SOFT, '#bff1f8', '#ffd58a', '#ffbf62']):
            props.chevron(p, -2.6 + i * 1.35, 3.1, tone)
    else:
        for y in (-h * 0.42, 0.0, h * 0.42):
            strip(p, y - 0.55, y + 0.55, 0.13, 0.03)


def strip(p, y1, y2, wide, z):
    p.floor([(-wide, y1), (wide, y1), (wide, y2), (-wide, y2)], z, CYAN_SOFT, mat=GLOW)


def light_bridge(p, kind, length, dice):
    """The same for the game. Its plates lie at z = 0, where the rules have the bridge, in one flat floor a little below."""
    h, w = length / 2, WIDE / 2
    p.box((WIDE - 0.5, length - 0.3, 0.34), at=(0, 0, -0.24), color='#4d443b', hide=('top',))
    for s, out in ((-1, 'left'), (1, 'right')):
        within = ('left', 'right')[s < 0]
        p.box((0.46, length, 0.44), at=(s * (w - 0.23), 0, -0.16), color='#8d7f6d')
        p.box((0.16, length - 0.5, 0.42), at=(s * (w - 0.10), 0, -0.55), color='#4a433b', hide=('top', within))
        for i in range(4):
            p.hush().box((0.14, 0.9, 0.26), at=(s * (w - 0.02), (i - 1.5) * length / 4.4, -0.53), color='#6a5e50', hide=[side for side in ('front', 'back', 'left', 'right', 'top', 'bottom') if side != out]).hush(False)
        p.box((WIDE + 0.1, 0.85, 0.30), at=(0, s * (h - 0.42), -0.11), color='#9a8b78', hide=('bottom',))
        p.box((0.55, length - 1.2, 0.5), at=(s * w * 0.48, 0, -0.62), color='#443a32', hide=('top',))
    y0, y1, inner = -h + 0.85, h - 0.85, w - 0.46

    def slab(x1, x2, a, b, color, z=0.0, mat=FLOOR):
        p.floor([(x1, a), (x2, a), (x2, b), (x1, b)], z, color, mat=mat, quiet=True)

    if kind == 'grate':
        middle = 0.66
        rows = max(2, round((y1 - y0) / 3.1))
        slab(-middle, middle, y0, y1, '#93877a')
        for i in range(rows):
            a, b = y0 + (y1 - y0) * i / rows, y0 + (y1 - y0) * (i + 1) / rows
            for s in (-1, 1):
                x1, x2 = sorted((s * middle, s * inner))
                slab(x1, x2, a, b - 0.16, '#85765f', mat=GRATE)
                slab(x1, x2, b - 0.16, b, '#978976')
            strip(p, a + 0.9, b - 0.9, 0.15, 0.03)
    else:
        rows = max(3, round((y1 - y0) / 4.2))
        slab(-inner, inner, y0, y1, '#a39682', z=-0.02)
        for i in range(rows):
            a, b = y0 + (y1 - y0) * i / rows, y0 + (y1 - y0) * (i + 1) / rows
            for s in (-1, 1):
                x1, x2 = sorted((s * 0.05, s * (inner - 0.05)))
                slab(x1, x2, a + 0.05, b - 0.05, mix('#7b6e5f', '#6b6054', dice.random()))
        signs(p, kind, h)


def bridge_rails(p, length):
    """The rails of a bridge: a thing of their own, because the broad pen would swallow such thin tubes."""
    for s in (-1, 1):
        props.rail(p, [(s * (WIDE / 2 - 0.24), -length / 2 + 0.35, 0.06), (s * (WIDE / 2 - 0.24), length / 2 - 0.35, 0.06)], tall=1.05, gap=2.4 if p.light else 1.9)


def gate_ramp(p, length, dice, wide=8.2):
    """The way in: a ramp that comes up to the first deck from outside, along y from 0 outwards to `length`."""
    w = wide / 2
    p.box((wide, length, 0.55), at=(0, length / 2, -0.30), color='#5b5147')
    p.box((wide - 0.2, 1.3, 0.2), at=(0, 0.55, 0.02), color='#958776', bevel=0.04)
    for s in (-1, 1):
        p.box((0.62, length - 1.2, 0.45), at=(s * (w - 0.32), length / 2 + 0.6, -0.05), color='#8c7e6c', bevel=0.05)
        for i in range(4):
            y = 1.6 + i * length / 4.2
            p.box((0.30, length / 4.2 - 0.9, 0.08), at=(s * (w - 0.32), y + length / 9, 0.19), color='#ffae52', mat=GLOW)
        p.box((0.35, length - 2.0, 0.75), at=(s * (w - 0.25), length / 2 + 0.6, -0.65), color='#4a4139', bevel=0.05)
        for y in () if p.light else (3.2, length * 0.45, length * 0.75):       # wheels and arms under it
            p.cyl(0.85, 0.5, at=(s * (w - 0.15), y, -1.05), rot=(0, pi / 2, 0), color='#3c3631', seg=14)
            p.cyl(0.42, 0.62, at=(s * (w - 0.15), y, -1.05), rot=(0, pi / 2, 0), color='#7a6d5e', seg=10)
        p.bar((s * (w - 1.2), 0.6, -1.9), (s * (w - 1.2), length * 0.42, -0.7), 0.34, '#6d6153')
    rows = 4
    for i in range(rows):
        a, b = 1.35 + (length - 1.7) * i / rows, 1.35 + (length - 1.7) * (i + 1) / rows
        for s in (-1, 1):
            p.box((w - 0.85, b - a - 0.30, 0.07), at=(s * (w - 0.55) / 2, (a + b) / 2, 0.0), color=mix('#776b5d', '#665b4f', dice.random()), bevel=0.02)
        for s in (-1, 1):
            p.plate([(s * (w - 1.35) - 0.08, a + 0.7, 0.05), (s * (w - 1.35) + 0.08, a + 0.7, 0.05), (s * (w - 1.35) + 0.08, a + 2.3, 0.05), (s * (w - 1.35) - 0.08, a + 2.3, 0.05)], color='#ffbf62', mat=GLOW)
