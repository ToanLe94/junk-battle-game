"""Old age, painted: rust, scratches, dents and dirt for the sides of giant household things.

Every side of a thing is a Panel, painted in metres: x from its left edge, y from its lower edge, as seen from outside.
An Atlas lays all panels on one picture and knows where each of them went, so a whole junkyard costs one texture.

The style is that of a cartoon: flat patches with crisp ragged edges and a few pen strokes, no soft airbrush.
"""

from math import cos, pi, radians, sin

import numpy as np

DOTS = 53           # dots of the picture for every metre
GUTTER = 6          # dots around every panel that repeat its edge, so that neighbours do not bleed into it from afar

RUST = (0.68, 0.40, 0.22)
RUST_DARK = (0.49, 0.28, 0.17)
RUST_LIGHT = (0.80, 0.53, 0.31)
METAL = (0.50, 0.54, 0.59)
PEN = (0.24, 0.29, 0.35)
DUST = (0.70, 0.71, 0.74)


def rgb(color):
    return np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)


class Panel:
    """One side of a thing, `w` metres wide and `h` high, in one colour to begin with."""

    def __init__(self, w, h, color, seed):
        self.w, self.h = w, h
        self.cols, self.rows = round(w * DOTS), round(h * DOTS)
        self.dice = np.random.default_rng(seed)
        xs = (np.arange(self.cols, dtype=np.float32) + 0.5) / DOTS
        ys = (np.arange(self.rows, dtype=np.float32) + 0.5) / DOTS
        self.X, self.Y = np.meshgrid(xs, ys)
        self.rgb = np.empty((self.rows, self.cols, 3), dtype=np.float32)
        self.rgb[:] = rgb(color)
        self.at = None                          # its lower left corner on the picture, in dots: set by the atlas
        self.size = None
        # Raggedness at three sizes, shared by everything that is painted on this panel.
        self.wide, self.mid, self.fine = self.noise(1.3), self.noise(0.42), self.noise(0.14)

    # --- plumbing ---

    def noise(self, cell, cell_h=None):
        """Soft random hills from -1 to 1, about `cell` metres wide (and `cell_h` high, when that differs)."""
        nx, ny = max(2, int(self.w / cell) + 3), max(2, int(self.h / (cell_h or cell)) + 3)
        coarse = self.dice.random((ny + 1, nx + 1)).astype(np.float32) * 2 - 1

        def spread(count, steps):
            at = np.linspace(0.3, steps - 1.3, count, dtype=np.float32)
            i = np.floor(at).astype(int)
            t = at - i
            return i, t * t * (3 - 2 * t)

        (i, s), (j, t) = spread(self.cols, nx), spread(self.rows, ny)
        rows = coarse[j] * (1 - t)[:, None] + coarse[j + 1] * t[:, None]
        return rows[:, i] * (1 - s)[None, :] + rows[:, i + 1] * s[None, :]

    def near(self, x0, y0, x1, y1):
        """The dots between two corners given in metres, as slices."""
        cut = lambda v, top: min(top, max(0, int(v * DOTS)))
        return slice(cut(y0, self.rows), cut(y1 + 1, self.rows)), slice(cut(x0, self.cols), cut(x1 + 1, self.cols))

    @staticmethod
    def inside(d):
        """1 where the distance `d` (metres, negative inside a shape) says inside, 0 outside, smooth over one dot."""
        return np.clip(0.5 - d * DOTS, 0, 1)

    def cover(self, part, mask, color, strength=1.0):
        k = (mask * strength)[..., None]
        self.rgb[part] = self.rgb[part] * (1 - k) + np.asarray(color, dtype=np.float32) * k

    def tint(self, part, mask, factor):
        """Multiply the colour by `factor` where the mask is 1."""
        self.rgb[part] *= 1 - mask[..., None] * (1 - np.asarray(factor, dtype=np.float32))

    # --- rust and lost paint ---

    def _rust(self, part, d, core=0.3, stain=0.22):
        """Paint that came off and left rust. `d` is how far a dot lies outside the edge of the hole, in metres."""
        wide, mid, fine = self.wide[part], self.mid[part], self.fine[part]
        d = d + 0.06 * mid + 0.03 * fine                                        # no edge is clean
        if stain:
            self.tint(part, self.inside(d - stain * (0.55 + 0.45 * mid)), (0.90, 0.80, 0.69))
        hole = self.inside(d)
        self.cover(part, hole, RUST)
        self.cover(part, self.inside(d + core * (1 + 0.8 * wide) + 0.12 * mid), RUST_DARK)
        self.cover(part, hole * (fine + 0.6 * mid > 0.62), RUST_LIGHT, 0.85)
        self._rim(part, d)

    def _rim(self, part, d):
        """The paint around a hole has a thickness: it throws a thin shadow on one side and catches light on the other."""
        gy, gx = np.gradient(d)
        facing = (gy - gx) / (np.hypot(gx, gy) * 2 ** 0.5 + 1e-6)
        rim = np.exp(-(((d + 0.02) / 0.032) ** 2))[..., None]
        self.rgb[part] *= 1 - 0.42 * rim * np.clip(facing, 0, 1)[..., None]
        self.rgb[part] += 0.15 * rim * np.clip(-facing, 0, 1)[..., None]

    def rust(self, x, y, rx, ry, corners=13, jag=0.42):
        """A ragged patch of rust around a place."""
        part = self.near(x - rx * 1.4 - 0.5, y - ry * 1.4 - 0.5, x + rx * 1.4 + 0.5, y + ry * 1.4 + 0.5)
        dx, dy = (self.X[part] - x) / rx, (self.Y[part] - y) / ry
        radii = 1 - jag * self.dice.random(corners)
        r = np.interp(np.arctan2(dy, dx), np.linspace(-pi, pi, corners + 1), np.append(radii, radii[0]))
        self._rust(part, (np.hypot(dx, dy) - r) * min(rx, ry), core=0.34 * min(rx, ry))

    def _jagged(self, x0, x1, reach, lean, pitch):
        """The corners of a ragged outline between x0 and x1, and how far each of them reaches. No two are alike."""
        xs = [x0]
        while xs[-1] < x1 - 0.8 * pitch:
            xs.append(xs[-1] + pitch * self.dice.uniform(0.45, 1.6))
        xs[-1] = x1
        xs = np.array(xs)
        t = (xs - x0) / (x1 - x0)
        swell = {'left': (1 - t) ** 1.3, 'right': t ** 1.3, 'both': np.abs(2 * t - 1) ** 1.4, 'middle': np.sin(pi * t) ** 0.8}[lean]
        tips = swell * self.dice.uniform(0.55, 1.0, len(xs))
        low = self.dice.integers(0, 2)
        tips[low::2] *= self.dice.uniform(0.25, 0.7, len(tips[low::2]))         # high and low in turn, or it is just a wave
        return xs, reach * (tips * 1.08 - 0.08)

    def climb(self, x0, x1, reach, lean='both', hang=False, pitch=0.75):
        """Rust that creeps up from the lower edge in ragged tongues, or hangs down from the upper one (`hang`).
        `lean` says where it reaches furthest: 'left', 'right', 'both' ends, or the 'middle'."""
        xs, tips = self._jagged(x0, x1, reach, lean, pitch)
        part = self.near(x0 - 0.5, self.h - reach - 0.9 if hang else 0, x1 + 0.5, self.h if hang else reach + 0.9)
        X = self.X[part] + 0.20 * self.mid[part] + 0.28 * self.wide[part]       # its flanks wander
        away = (self.h - self.Y[part]) if hang else self.Y[part]
        tall = np.interp(X, xs, tips)
        d = (away - tall) / np.sqrt(1 + np.minimum((np.gradient(tall, axis=1) * DOTS) ** 2, 12))
        self._rust(part, np.maximum(d, np.maximum(x0 - X, X - x1)), core=0.4, stain=0.26)

    def tongue(self, x, y, wide, up, down, over=False):
        """A patch of rust that starts at a seam or a shoulder and runs down from it in points. `over`: this part of
        the panel lies upside down on the thing, so it runs up instead."""
        xs, falls = self._jagged(x - wide, x + wide, down, 'middle', 0.55)
        ys, rises = self._jagged(x - wide, x + wide, up, 'middle', 0.8)
        way = -1 if over else 1
        part = self.near(x - wide - 0.6, y - max(up, down) - 0.8, x + wide + 0.6, y + max(up, down) + 0.8)
        X, height = self.X[part] + 0.18 * self.mid[part], (self.Y[part] - y) * way + 0.12 * self.wide[part]
        fall, rise = np.interp(X, xs, falls), np.interp(X, ys, rises)
        lower = (-height - fall) / np.sqrt(1 + np.minimum((np.gradient(fall, axis=1) * DOTS) ** 2, 12))
        upper = (height - rise) / np.sqrt(1 + np.minimum((np.gradient(rise, axis=1) * DOTS) ** 2, 12))
        ends = np.abs(X - x) - 0.82 * wide                                      # or its stain runs on along the seam
        self._rust(part, np.maximum(np.maximum(lower, upper), ends), core=0.36, stain=0.24)

    def nicks(self, count, box=None, size=(0.10, 0.26), rusty=0.65):
        """Small splinters where the paint jumped off. Some rust, the others show bare metal."""
        x0, y0, x1, y1 = box or (0.3, 0.3, self.w - 0.3, self.h - 0.3)
        for _ in range(count):
            x, y = self.dice.uniform(x0, x1), self.dice.uniform(y0, y1)
            long, slim, turn = self.dice.uniform(*size), self.dice.uniform(0.3, 0.6), self.dice.uniform(0.5, 2.6)
            part = self.near(x - 0.7, y - 0.7, x + 0.7, y + 0.7)
            dx, dy = self.X[part] - x, self.Y[part] - y
            along, across = (dx * cos(turn) + dy * sin(turn)) / long, (-dx * sin(turn) + dy * cos(turn)) / (long * slim)
            corners = self.dice.integers(4, 8)
            radii = self.dice.uniform(0.35, 1.2, corners)
            r = np.interp(np.arctan2(across, along), np.linspace(-pi, pi, corners + 1), np.append(radii, radii[0]))
            d = (np.hypot(along, across) - r) * long * slim
            if self.dice.random() < rusty:
                self._rust(part, d, core=0.09, stain=0.08)
            else:
                d = d + 0.02 * self.fine[part]
                self.cover(part, self.inside(d), METAL)
                self._rim(part, d)

    def chipped(self, edges, count=5, size=(0.12, 0.34)):
        """Paint knocked off along the edges of the panel: 'left', 'right', 'top', 'bottom'."""
        for edge in edges:
            for _ in range(count):
                k = self.dice.uniform(0.04, 0.96)
                x = {'left': 0, 'right': self.w}.get(edge, k * self.w)
                y = {'bottom': 0, 'top': self.h}.get(edge, k * self.h)
                long, short = self.dice.uniform(*size), self.dice.uniform(0.07, 0.16)
                flat = edge in ('top', 'bottom')
                part = self.near(x - 0.8, y - 0.8, x + 0.8, y + 0.8)
                dx, dy = self.X[part] - x, self.Y[part] - y
                d = (np.abs(dx if flat else dy) / long + np.abs(dy if flat else dx) / short - 1) * short
                self._rust(part, d, core=0.05, stain=0.06)

    # --- strokes ---

    def scratch(self, x, y, turn, length, width=0.06, bend=0.0, color=PEN, strength=0.8):
        """One stroke from (x, y) in the direction `turn` (degrees, 0 to the right), thin at both ends."""
        c, s = cos(radians(turn)), sin(radians(turn))
        ex, ey = x + length * c, y + length * s
        slack = abs(bend) * length + 0.3
        part = self.near(min(x, ex) - slack, min(y, ey) - slack, max(x, ex) + slack, max(y, ey) + slack)
        dx, dy = self.X[part] - x, self.Y[part] - y
        t = (dx * c + dy * s) / length
        across = -dx * s + dy * c - bend * length * 4 * t * (1 - t) + 0.012 * self.fine[part]
        half = width / 2 * np.sqrt(np.clip(4 * t * (1 - t), 0, 1))
        on = (t > 0) & (t < 1)
        self.rgb[part] += (0.10 * self.inside(np.abs(across + width * 0.95) - half * 0.8) * on)[..., None]     # the bright burr beside it
        self.cover(part, self.inside(np.abs(across) - half) * on, color, strength)

    def scrape(self, x, y, turn, length, count=6, spread=0.9, width=0.06, **more):
        """Several strokes side by side, as something heavy leaves when it slides along."""
        for i in range(count):
            off = (i - (count - 1) / 2) * spread / count + self.dice.uniform(-0.05, 0.05)
            long = length * self.dice.uniform(0.45, 1.0)
            start = self.dice.uniform(0, length - long)
            a = radians(turn)
            self.scratch(x + start * cos(a) - off * sin(a), y + start * sin(a) + off * cos(a), turn + self.dice.uniform(-4, 4), long,
                         width * self.dice.uniform(0.6, 1.4), bend=self.dice.uniform(-0.03, 0.03), **more)

    def scratches(self, count, box=None, length=(0.5, 1.6), width=(0.035, 0.07)):
        """Single strokes here and there, and now and then two that cross."""
        x0, y0, x1, y1 = box or (0.4, 0.4, self.w - 0.4, self.h - 0.4)
        for _ in range(count):
            x, y, turn = self.dice.uniform(x0, x1), self.dice.uniform(y0, y1), self.dice.uniform(20, 160)
            long = self.dice.uniform(*length)
            self.scratch(x, y, turn, long, self.dice.uniform(*width), bend=self.dice.uniform(-0.08, 0.08))
            if self.dice.random() < 0.35:
                self.scratch(x + 0.15, y - 0.1, turn + self.dice.uniform(25, 60), long * 0.5, self.dice.uniform(*width))

    # --- dents and dirt ---

    def dent(self, x, y, rx, ry, turn=0.0):
        """A hollow knocked into the sheet: dark on the side the light comes over, bright on the other."""
        reach = max(rx, ry) * 1.3
        part = self.near(x - reach, y - reach, x + reach, y + reach)
        a = radians(turn)

        def hollow(sx, sy, k=1.0):
            dx, dy = self.X[part] - x - sx, self.Y[part] - y - sy
            along, across = dx * cos(a) + dy * sin(a), -dx * sin(a) + dy * cos(a)
            return self.inside((np.hypot(along / (rx * k), across / (ry * k)) - 1 + 0.10 * self.wide[part]) * min(rx, ry))

        whole, off = hollow(0, 0), 0.30 * min(rx, ry)
        self.tint(part, whole, (0.95, 0.955, 0.965))
        self.tint(part, whole * (1 - hollow(off, -off)), (0.79, 0.81, 0.86))
        self.rgb[part] *= 1 + 0.09 * (whole * (1 - hollow(-off, off)))[..., None]

    def drip(self, x, y, length, width=0.09, factor=(0.80, 0.68, 0.55)):
        """What rain and rust leave below a hole or a seam: a streak that runs down and thins out."""
        part = self.near(x - 0.5, y - length - 0.1, x + 0.5, y)
        t = (y - self.Y[part]) / length
        half = width * np.clip(1 - t, 0, 1) ** 0.55 * (1 + 0.35 * self.mid[part])
        streak = self.inside(np.abs(self.X[part] - x - 0.05 * self.mid[part]) - half) * (t > 0)
        self.tint(part, streak * (t < 1), factor)
        self.tint(part, streak * (t < 0.45), np.asarray(factor) * 0.3 + 0.7)

    def drips(self, x0, x1, y, count, length=(0.6, 2.2), **more):
        for x in self.dice.uniform(x0, x1, count):
            self.drip(x, y, self.dice.uniform(*length), self.dice.uniform(0.05, 0.13), **more)

    def grime(self, edge, reach, factor=(0.83, 0.81, 0.77)):
        """Dirt that gathers along an edge, in two flat steps: 'bottom', 'top', 'left', 'right', or 'all' around."""
        X, Y = self.X, self.Y
        away = {'bottom': Y, 'top': self.h - Y, 'left': X, 'right': self.w - X,
                'all': np.minimum(np.minimum(X, self.w - X), np.minimum(Y, self.h - Y))}[edge]
        whole = (slice(None), slice(None))
        ragged = 0.5 * self.wide + 0.3 * self.mid + 0.1 * self.fine
        self.tint(whole, self.inside(away - reach * (0.62 + 0.6 * ragged)), factor)
        self.tint(whole, self.inside(away - reach * (0.24 + 0.4 * ragged)), factor)

    def smudge(self, x, y, rx, ry, factor=(0.86, 0.87, 0.89), streak=None):
        """A dirty cloud with torn edges; `streak` ('across' or 'down') tears it along that direction, like a wiped stain."""
        part = self.near(x - rx * 1.6, y - ry * 1.6, x + rx * 1.6, y + ry * 1.6)
        d = np.hypot((self.X[part] - x) / rx, (self.Y[part] - y) / ry) - 1
        if streak:
            torn = self.noise(1.6, 0.13) if streak == 'across' else self.noise(0.13, 1.6)
            d = d + 0.75 * torn[part]
        d = d + 0.35 * self.wide[part] + 0.3 * self.mid[part] + 0.12 * self.fine[part]
        self.tint(part, self.inside(d * min(rx, ry)), factor)
        self.tint(part, self.inside((d + 0.55) * min(rx, ry)), np.asarray(factor) * 0.6 + 0.4)

    def dust(self, amount=0.5, color=DUST):
        """Moon dust that settled on top: flat patches, more of them the higher `amount` is (0 to 1)."""
        field = 0.6 * self.wide + 0.35 * self.mid + 0.12 * self.fine
        whole = (slice(None), slice(None))
        self.cover(whole, self.inside((1 - 2 * amount - field) * 0.4), color, 0.55)
        self.cover(whole, self.inside((1.45 - 2 * amount - field) * 0.4), color, 0.6)

    # --- how the thing was made ---

    def sheen(self, *bands, turn=62):
        """Long bands of light that slant over the sheet: (where along the lower edge, how wide), in metres."""
        a = radians(turn)
        across = self.X - self.Y * cos(a) / sin(a)
        for at, width in bands:
            self.rgb *= 1 + 0.045 * self.inside(np.abs(across - at) - width / 2)[..., None]

    def groove(self, x0, y0, x1, y1, radius=0.4, width=0.07):
        """A pressed line around a field, with round corners: dark, and bright along its inner side."""
        dx = np.abs(self.X - (x0 + x1) / 2) - (x1 - x0) / 2 + radius
        dy = np.abs(self.Y - (y0 + y1) / 2) - (y1 - y0) / 2 + radius
        d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - radius
        self.rgb *= 1 + 0.08 * self.inside(np.abs(d + width * 1.2) - width * 0.6)[..., None]
        self.cover((slice(None), slice(None)), self.inside(np.abs(d) - width / 2), PEN, 0.5)

    def bolt(self, x, y, r=0.13):
        part = self.near(x - 0.5, y - 0.5, x + 0.5, y + 0.5)
        dx, dy = self.X[part] - x, self.Y[part] - y
        self.cover(part, self.inside(np.hypot(dx, dy) - r), PEN, 0.55)
        self.cover(part, self.inside(np.hypot(dx + r * 0.25, dy - r * 0.25) - r * 0.6), (0.78, 0.80, 0.83), 0.8)

    # --- where it went ---

    def uv(self, x, y):
        """Where a place on the panel lies on the picture, from 0 to 1."""
        return ((self.at[0] + min(self.w, max(0.0, x)) * DOTS) / self.size, (self.at[1] + min(self.h, max(0.0, y)) * DOTS) / self.size)


class Atlas:
    """One square picture that holds many panels."""

    def __init__(self, size=2048):
        self.size = size
        self.panels = []

    def pack(self, panels):
        """Give every panel a place: the largest first, each in the free corner it fills most tightly."""
        self.panels = sorted(panels, key=lambda p: -p.rows * p.cols)
        free = [(0, 0, self.size, self.size)]
        for p in self.panels:
            wide, tall = p.cols + 2 * GUTTER, p.rows + 2 * GUTTER
            fits = [(min(w - wide, h - tall), i) for i, (_, _, w, h) in enumerate(free) if w >= wide and h >= tall]
            if not fits:
                raise SystemExit(f'The panels do not fit on a picture of {self.size} dots: no room for {p.w} x {p.h} m')
            x, y, w, h = free.pop(min(fits)[1])
            p.at, p.size = (x + GUTTER, y + GUTTER), self.size
            # What is left of that corner is cut in two, so that the larger piece stays whole.
            if w - wide > h - tall:
                free += [(x + wide, y, w - wide, h), (x, y + tall, wide, h - tall)]
            else:
                free += [(x + wide, y, w - wide, tall), (x, y + tall, w, h - tall)]
        return self

    def picture(self):
        """All panels on one picture: height x width x 3 numbers from 0 to 1, the first row at the bottom."""
        sheet = np.full((self.size, self.size, 3), 0.6, dtype=np.float32)
        for p in self.panels:
            padded = np.pad(np.clip(p.rgb, 0, 1), ((GUTTER, GUTTER), (GUTTER, GUTTER), (0, 0)), mode='edge')
            x, y = p.at[0] - GUTTER, p.at[1] - GUTTER
            sheet[y:y + padded.shape[0], x:x + padded.shape[1]] = padded
        return sheet
