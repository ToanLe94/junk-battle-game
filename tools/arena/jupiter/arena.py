"""Puts the arena together from the plan in layout.py: with every bolt and bevel for a picture, or light enough for the game."""

import random
from math import atan2, cos, degrees, hypot, pi, radians, sin

from mathutils import Vector

import decks
import layout
import props
from layout import frame, on_side, side, spot
from shapes import BEAM, FLASH, FLAT, LightPart, Part, outline, strokes

COLORS = {'orange': props.ORANGE, 'teal': props.TEAL, 'green': props.GREEN, 'grey': props.GREY, 'dark': '#6b6c69', 'dark green': '#687a6d'}


class Arena:
    """`light` ones are for the game: they carry the number of their thing, their lightning is only listed in `bolts`, and `skins`
    paints their crates and barriers (see panels.py)."""

    def __init__(self, stout, slender, distant, air, materials, seed=21, light=False, skins=None):
        self.stout, self.slender, self.distant, self.air = stout, slender, distant, air        # collections, see stage.pens
        self.materials, self.dice, self.seed = materials, random.Random(seed), seed
        self.part, self.light, self.skins = LightPart if light else Part, light, skins
        self.bolts = []
        self.number = 0                                            # of the thing that is being built, 0 for what is none
        self.triangles = 0

    def put(self, name, build, at, yaw=0.0, tilt=0.0, scale=(1, 1, 1), where=None, **more):
        """Build a thing and set it down: `yaw` clockwise in degrees, `tilt` lifts its far end (radians)."""
        p = self.part(name, painted=self.skins is not None)
        build(p)
        self.triangles += p.triangles()
        obj = p.finish(where or self.stout, self.materials, at=at, rot=(tilt, 0, -radians(yaw)), scale=scale, **more)
        obj['thing'] = self.number
        return obj

    # --- the decks, and what is painted on them ---

    def deck(self, name):
        middle, turn = frame(name)
        dice = random.Random(f'{self.seed} {name}')
        corners = outline(layout.corners_of(name))
        self.put(f'deck.{name}', lambda p: (decks.hub if name == 'hub' else decks.island)(p, corners, dice), middle, turn)
        for x, y, yaw in layout.MARKS.get(name, []):
            self.put(f'mark.{name}', lambda p: p.plate([(-0.85, -0.2, 0.02), (0.75, -0.2, 0.02), (0.85, 0.2, 0.02), (-0.75, 0.2, 0.02)], color='#e08f36', mat=FLAT, quiet=True), spot(name, x, y), turn + yaw)
        if name == 'hub':                                          # a mast behind one of its barriers
            x, y, _ = on_side(name, 270, 1.5, 0.45)
            self.put('mast', lambda p: p.cyl(0.13, 0.5, at=(0, 0, 0.25), color=props.STEEL_DARK, seg=8).cyl(0.06, 3.0, at=(0, 0, 1.8), color=props.STEEL_DARK, seg=6).cyl(0.03, 1.2, at=(0.3, 0, 1.6), color=props.STEEL_DARK, seg=5), spot(name, x, y))
        if name in layout.RINGS:
            x, y, r = layout.RINGS[name]
            self.put(f'ring.{name}', lambda p: props.floor_ring(p, r, turn=0.5), spot(name, x, y), turn)
        for angle in layout.ways_out(name):
            x, y, yaw = on_side(name, angle, 0, 1.55 if name == 'hub' else 1.75)
            self.put(f'arrows.{name}.{angle}', lambda p: props.arrows(p, 5.0 if name == 'hub' else 5.8, wide=1.2 if name == 'hub' else 1.45), spot(name, x, y), turn + yaw)

    # --- what stands on them: the things of data/arenas.json ---

    def things(self):
        posts = []
        for n, thing in enumerate(layout.RULES['things']):
            self.number = n + 1
            on, x, y, paint = thing['on'], thing['x'], thing['z'], thing.get('paint', [])
            yaw, dice = frame(on)[1] + thing.get('yaw', 0), random.Random(f'{self.seed} {n}')
            getattr(self, thing['look'].split('-')[0])(n, thing, on, (x, y), yaw, paint, dice, posts)
        self.number = 0

    def stack(self, n, thing, on, at, yaw, paint, dice, posts):
        """Crates, one on the other."""
        size, count = thing['size'], len(paint)
        gap = 0.035
        tall = (layout.RULES['shapes'][thing['look']][0]['height'] * size - gap * (count - 1)) / count
        for m, look in enumerate(paint):
            color, kind = look.rsplit(' ', 1)
            shift, turn = ((dice.uniform(-0.05, 0.05), dice.uniform(-0.05, 0.05)), dice.uniform(-2.0, 2.0)) if m else ((0, 0), 0)
            build = self.skins.crate(look, size, tall) if self.skins else lambda p: props.crate(p, COLORS[color], kind, size=size, dice=dice, tall=tall)
            self.put(f'crate.{n}.{m}', build, spot(on, at[0] + shift[0], at[1] + shift[1], m * (tall + gap)), yaw + turn)

    cube = stack

    def barrier(self, n, thing, on, at, yaw, paint, dice, posts):
        build = self.skins.barrier(paint[0], dice) if self.skins else lambda p: props.barrier(p, kind=paint[0], dice=dice)
        self.put(f'barrier.{n}', build, spot(on, *at), yaw)

    def barrel(self, n, thing, on, at, yaw, paint, dice, posts):
        self.put(f'barrel.{n}', lambda p: props.barrel(p, COLORS[paint[0]]), spot(on, *at), yaw)

    def wreck(self, n, thing, on, at, yaw, paint, dice, posts):
        self.put(f'wreck.{n}', lambda p: props.wreck(p, dice), spot(on, *at), yaw)

    def rail(self, n, thing, on, at, yaw, paint, dice, posts):
        half = thing['wide'] / 2
        self.put(f'rail.{n}', lambda p: props.rail(p, [(-half, 0, 0), (half, 0, 0)], tall=1.15), spot(on, *at), yaw, where=self.slender)

    def fence(self, n, thing, on, at, yaw, paint, dice, posts):
        """A sheet of energy between two posts, which belong to its width. Where two fences meet they share one."""
        wide, turn = thing['wide'] - props.POST, radians(thing['yaw'])
        for end in (-wide / 2, wide / 2):
            x, y = at[0] + end * cos(turn), at[1] - end * sin(turn)
            if all(on != deck or hypot(x - u, y - v) > 1.0 for deck, u, v in posts):
                posts.append((on, x, y))
                self.put(f'post.{n}.{end:.0f}', props.post, spot(on, x, y), yaw)
        self.put(f'sheet.{n}', lambda p: props.sheet(p, wide - 0.76, closed='gate' in paint), spot(on, *at), yaw)

    def tower(self, n, thing, on, at, yaw, paint, dice, posts):
        size = thing.get('size', 1)
        if 'balcony' in paint:
            number, self.number = self.number, 0                   # it is part of the deck
            self.put(f'balcony.{on}', lambda p: decks.balcony(p), spot(on, *at), frame(on)[1] + degrees(atan2(*at)))
            self.number = number
        self.put(f'tower.{n}', props.tower, spot(on, *at), yaw + dice.uniform(-14, 10), scale=(size, size, size))      # its red ball to the right, as in the reference
        foot = spot(on, *at)
        for _ in range(4):                                         # sparks that jump along its tube
            a = dice.uniform(0, 2 * pi)
            low, high = dice.uniform(5.2, 7.5), dice.uniform(10.6, 12.6)
            ends = [foot + Vector((r * cos(b), r * sin(b), z)) * size for r, b, z in ((1.0, a, low), (0.9, a + 0.7, high))]
            self.bolt(*ends, 0.055 * size, dice.randrange(9999), bends=11, wild=0.15, forks=2)

    # --- what joins them ---

    def ways(self):
        for n, link in enumerate(layout.LINKS):
            a, b, kind = layout.way_of(link)
            way = b - a
            flat, dice = hypot(way.x, way.y), random.Random(f'{self.seed} way {n}')
            bearing, slope, long = degrees(atan2(way.x, way.y)), atan2(way.z, flat), way.length + 0.5
            self.put(f'bridge.{n}', lambda p: decks.bridge(p, kind, long, dice), (a + b) / 2, bearing, slope)
            self.put(f'rails.{n}', lambda p: decks.bridge_rails(p, long), (a + b) / 2, bearing, slope, where=self.slender)
        x, y, looks = on_side('south', layout.GATE, 0, 0.1)
        self.put('gate', lambda p: decks.gate_ramp(p, 24.0, random.Random(self.seed), wide=7.6), spot('south', x, y, -0.05), frame('south')[1] + looks, -radians(6.0))

    # --- what floats and what stands around ---

    def bolt(self, a, b, r, seed, **more):
        a, b = Vector(a), Vector(b)
        if self.light:
            self.bolts.append(strokes(a, b, r=r, seed=seed, **more))
        else:
            self.put('bolt', lambda p: p.bolt((0, 0, 0), b - a, r=r, seed=seed, **more), a, fade=(60, 90))

    def surroundings(self):
        dice = random.Random(self.seed + 1)
        for n, (far, bearing) in enumerate(layout.PILLARS):
            b = radians(layout.TURN + bearing)
            self.put(f'pillar.{n}', lambda p: props.pillar(p, top=-0.55 if far < 20 else -0.9), (far * sin(b), far * cos(b), 0), 0, fade=(17, 34))
        for n, (x, y, z) in enumerate(layout.DISCS):
            r = 3.3 + 0.2 * n
            self.put(f'disc.{n}', lambda p: props.disc(p, r), (x, y, z), 22.5)
            self.put(f'beam.{n}', lambda p: p.cyl(r * 0.42, 1.0, at=(0, 0, 0.5), r2=r * 0.30, color='#8fe2f5', seg=24, mat=BEAM, caps=False), (x, y, z), scale=(1, 1, 5.5))
            self.put(f'beam.{n}.low', lambda p: p.cyl(r * 0.30, 1.0, at=(0, 0, 0.5), r2=r * 0.12, color='#8fe2f5', seg=24, mat=BEAM, caps=False), (x, y, z - 1.1), scale=(1, 1, -4.0))
            for k in range(3):
                a = dice.uniform(0, 2 * pi)
                self.bolt((x + 0.5 * cos(a), y + 0.5 * sin(a), z - 1.2), (x + 1.6 * cos(a), y + 1.6 * sin(a), z - dice.uniform(6, 10)), 0.13, dice.randrange(9999), wild=0.12, forks=2)
        x, y, z = layout.SAUCER
        self.put('saucer', props.saucer, (x, y, z), 0, -radians(1.5), where=self.distant)
        for k, (dx, dy, long) in enumerate(((0.5, 0, 17), (-1.2, 0.5, 12), (4.4, 0, 13), (-5.0, 0, 7))):
            self.bolt((x + dx, y + dy, z - 2.9 + abs(dx) * 0.2), (x + dx * 1.9 + dice.uniform(-1, 1), y + dy, z - long), 0.26 if k == 0 else 0.13, 31 + k, forks=4 if k == 0 else 2, wild=0.13)
        for k, a in enumerate((-2.8, -1.4, 0.3, 1.6)):
            q = Vector((x + 6.0 * cos(a), y + 6.0 * sin(a), z + 0.3))
            self.bolt(q, q + Vector((dice.uniform(-1.2, 1.2), 0, dice.uniform(2.2, 4.0))), 0.10, 51 + k, bends=7, wild=0.5, forks=1)
        for n, (x, y, foot, top, wide, deep, color, looks, branch) in enumerate(layout.MONOLITHS):
            self.put(f'monolith.{n}', lambda p: props.monolith(p, wide, top - foot, deep, '#f8a54a' if color == 'orange' else '#a2f0f4', random.Random(n + 3), branch=branch), (x, y, foot), looks + 180, fade=(2 - foot, 16 - foot), sharp=30, where=self.distant)
        self.cables()
        self.lightning(dice)

    def cables(self):
        for along_a, za, along_b, zb, sag, r in ((-0.9, -0.95, 2.1, -0.85, 3.9, 0.21), (0.3, -1.25, 2.9, -1.15, 6.4, 0.13)):
            a = spot('south', *on_side('south', 99.6, along_a, -0.15)[:2], za)
            b = spot('southeast', *on_side('southeast', 255.4, along_b, -0.15)[:2], zb)
            bands = ((0.17, props.AMBER), (0.45, props.CYAN), (0.80, props.AMBER)) if r > 0.2 else ((0.60, props.CYAN), (0.30, props.CYAN_SOFT))
            self.put('cable', lambda p: props.cable(p, (0, 0, 0), b - a, sag, r, bands), a)

    def lightning(self, dice):
        """Sparks that run down from the hulls. For a picture also the bolts that the reference shows, and some far off in the sky."""
        for name, count, reach, top, long in (('hub', 3, 5.2, -7.2, (7, 12)), ('south', 3, 9.0, -4.8, (9, 14)), ('southeast', 3, 9.5, -4.8, (8, 14)), ('west', 4, 10.0, -4.2, (7, 11)), ('east', 4, 9.0, -4.8, (7, 11)),
                                              ('north', 4, 8.0, -5.5, (7, 11)), ('northwest', 4, 8.0, -5.5, (7, 11))):
            middle = frame(name)[0]
            for k in range(count):
                a = 2 * pi * (k + dice.uniform(-0.25, 0.25)) / count
                far = reach * dice.uniform(0.75, 1.0)
                q = middle + Vector((far * cos(a), far * sin(a), top + (1.5 if name == 'hub' else 0)))
                self.bolt(q, q + Vector((dice.uniform(-2, 2), dice.uniform(-2, 2), -dice.uniform(*long))), dice.choice((0.09, 0.13, 0.17)), dice.randrange(9999), forks=dice.choice((1, 2, 3)), wild=0.13)
        for n, (one, other, far, r) in enumerate(() if self.light else layout.BOLTS):
            self.bolt(layout.aim(*one, far)[0], layout.aim(*other, far)[0], r, 70 + n, forks=2, wild=0.13)
        # Far off in the sky: a trunk with branches to both sides, and the clouds lit up where it comes from. From the decks the
        # horizon lies higher than for the camera of the reference, and the game sees no further than 600 metres.
        eye, far, lift, near = (Vector((0, 0, 8)), 560.0, 7.5, 0.9) if self.light else (Vector(layout.CAMERA['at']), 620.0, 0.0, 1.0)
        for bearing, high, low, seed in ((-13.2, -1.3, -4.9, 8), (30.4, -1.9, -7.4, 15), (150, 6, -3, 23), (-120, 7, -2, 29), (95, 5, -4, 35)):
            if self.light:
                high, low = min(high + lift, 9), min(low + lift, 1)
            b, luck = radians(bearing), random.Random(seed)
            right = Vector((cos(b), -sin(b), 0))
            a = eye + Vector((far * sin(b), far * cos(b), far * sin(radians(high))))
            long = far * (sin(radians(high)) - sin(radians(low)))
            foot = right * -0.28 * long + Vector((0, 0, -long))
            lines = [((0, 0, 0), foot, dict(r=0.75 * near, seed=seed, bends=12, forks=0, wild=0.07))]
            for part, way, size in ((0.10, 1, 0.42), (0.34, -1, 0.40), (0.42, 1, 0.48), (0.66, -1, 0.26), (0.70, 1, 0.24)):
                q = foot * part
                end = q + right * way * long * size * luck.uniform(0.55, 0.8) + Vector((0, 0, -long * size * luck.uniform(0.5, 0.9)))
                lines.append((q, end, dict(r=0.42 * near, seed=luck.randrange(9999), bends=8, forks=1, wild=0.13)))
            if self.light:
                self.bolts.append([line for p, q, more in lines for line in strokes(a + Vector(p), a + q, **more)])
                continue

            def draw(p):
                for one, other, more in lines:
                    p.bolt(one, other, **more)

            self.put('sky bolt', draw, a, fade=(900, 990))
            for dx, dz, wide, tall in ((2, 2.0, 46, 10.0), (0, 0.5, 24, 6.0)):
                self.put('flash', lambda p: p.plate([(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], color='#dbe8ff', mat=FLASH), a + right * dx + Vector((0, 0, dz)), bearing, scale=(wide, 1, tall), where=self.air)

    def build(self):
        for name in layout.FLOORS:
            self.deck(name)
        self.things()
        self.ways()
        self.surroundings()
        return self
