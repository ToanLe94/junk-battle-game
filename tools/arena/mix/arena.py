"""Puts everything where data/arenas.json says: for the pictures of render.py with all there is to see, and for the game (`light`) with
as few faces as will do. What a thing looks like is written in gear.py and nature.py; how much room it takes is in the list."""

import os
import random
import sys
from math import cos, pi, radians, sin

import numpy as np
from mathutils import Matrix, Vector

import gear
import layout
import look
import nature
import paint
import relief
import stage
from cliffs import Skin
from kit import mix
from look import FLAME, SMOKE
from shapes import LightPart, Part

GREEN = dict(frame='#7ea79d', panel='#4f7571')
BLUE = dict(frame='#8ea9c8', panel='#4e6480')
GREY = dict(frame='#9fb0c4', panel='#56657c')
STEELY = dict(frame='#9db1c1', panel='#5d7687')
ORANGE = dict(frame='#c98b49', panel='#8d6a3a')
BROWN = dict(frame='#a5713f', panel='#76502f')
DARK = dict(frame='#7d8090', panel='#585b6b')
WOODS = {'': dict(frame='#b98a4a', panel='#8d6a3a', lid='#c7a066'), 'dark': dict(frame='#8d7a66', panel='#5f5348'), 'tan': dict(frame='#c2a07a', panel='#9a7a58', lid='#cdb494')}


def from_the_moon():
    """The toaster of the Moon arena: the script it comes from, its painted sides, and the picture they are on. That script wants the
    props.py beside it, not one of Jupiter's."""
    old = next(p for p in sys.path if os.path.exists(os.path.join(p, 'relics.py')))
    sys.path.insert(0, old)
    import relics
    sys.path.pop(0)
    from wear import Atlas
    sides = relics.paint_toaster()
    return relics, sides, Atlas(1536).pack(list(sides.values())).picture()


class GamePart(LightPart):
    """For the game: what is too thin to be seen from a car is left out, and so are the sides that lie on the ground."""

    TINY = 0.12

    @staticmethod
    def around(r, seg):
        return min(seg, max(5, round(6 + 3.2 * r)))

    def box(self, size, at=(0, 0, 0), rot=(0, 0, 0), hide=(), **more):
        if sorted(size)[1] < self.TINY:
            return self
        if not any(rot) and at[2] - size[2] / 2 < 0.02 and len(self.stack) == 1:
            hide = (*hide, 'bottom')
        return super().box(size, at=at, rot=rot, hide=hide, **more)

    def bar(self, a, b, thick, *args, **more):
        return self if thick < self.TINY * 0.75 else super().bar(a, b, thick, *args, **more)

    def tube(self, path, r, color='#ffffff', seg=12, **more):
        return Part.tube(self, path, r, color, seg=self.around(r, seg) if r > 0.3 else 5, **more)

    def framed(self, size, colors, frame=0.3, cut=0.12, deep=0.1):
        return super().framed(size, colors, frame=frame, cut=0, deep=deep)


# --- how things look: what builds them, which pen draws them, and how they are set down ---

def crates_brown(p):
    for x, turn in ((-1.0, 0.04), (1.0, -0.05)):
        p.push(at=(x, 0, 0), rot=(0, 0, turn))
        gear.crate(p, 1.85, **BROWN, lid='#9c7a55')
        p.pop()


def crates_green(p):
    p.push(at=(-1.0, 0, 0))
    gear.crate(p, 1.85, **BROWN)
    p.pop().push(at=(1.1, 0.2, 0))
    gear.crate(p, 1.9, frame='#a5713f', panel='#7d5633')
    p.pop().push(at=(1.0, 0.2, 1.9))
    gear.crate(p, 2.1, frame='#86ab96', panel='#54807f', tall=1.7, cross=False, lid='#9cc0a6')
    p.pop()


def stack(p):
    gear.crate(p, 1.75, frame='#7f9d9a', panel='#55726f', cross=False)
    p.push(at=(0.05, 0, 1.75), rot=(0, 0, 0.05))
    gear.crate(p, 1.65, frame='#8bb0a5', panel='#5c807a', cross=False, lid='#9cc3b4')
    p.pop()
    p.push(at=(1.45, 0.35, 0))
    gear.crate(p, 1.25, frame='#9a9288', panel='#6d675f', tall=1.9, cross=False)
    p.pop()


def drum(p):
    """A dark box with a round hatch in front."""
    gear.crate(p, 2.1, **DARK, caps='#aeb6c4', cross=False, lid='#a7acb8')
    p.torus(0.58, 0.09, at=(0, -1.0, 1.05), rot=(pi / 2, 0, 0), color='#9aa0ae', seg=(24, 6))
    p.cyl(0.54, 0.08, at=(0, -0.98, 1.05), rot=(pi / 2, 0, 0), color='#4a4d5b', seg=24)


def stub(p):
    """A short pipe of brass that fell over."""
    p.tube([(-1.5, 0, 0.45), (0.9, 0, 0.55)], 0.42, color='#c9a35c', seg=14)
    p.cyl(0.62, 0.5, at=(1.1, 0, 0.62), rot=(0, pi / 2, 0), color='#b98d48', seg=16)


PLAIN = {
    'container-green': lambda p: gear.container(p, 5.7, 3.35, 3.4, **GREEN, straps=(-0.52, 0.52), cross=True),
    'container-ridged': lambda p: gear.container(p, 6.0, 2.8, 2.9, **GREY, ridges='#b9c6d4'),
    'container-steel': lambda p: gear.container(p, 5.0, 2.7, 2.8, **STEELY, straps=(-0.5, 0.5)),
    'box-steel': lambda p: gear.container(p, 4.6, 3.0, 2.4, **STEELY, straps=(-0.5, 0.5)),
    'box-teal': lambda p: gear.container(p, 3.0, 1.8, 1.9, **GREEN, caps=None, straps=(-0.5, 0.5)),
    'crate-orange': lambda p: gear.crate(p, 2.5, **ORANGE, caps=gear.CAP),
    'crate-blue': lambda p: gear.crate(p, 2.7, **BLUE, caps='#d3e0ec', cross=True, lid='#a9dcec'),
    'crates-brown': crates_brown, 'crates-green': crates_green, 'stack': stack, 'drum': drum, 'stub': stub,
    'chest': lambda p: gear.chest(p, 2.9, 1.2, 1.3), 'table': gear.table, 'barrel': lambda p: gear.barrel(p, '#98743f'), 'screen': gear.gadget,
    'gadget': lambda p: gear.container(p, 1.5, 1.0, 0.95, frame='#5f9a98', panel='#3f6d6e', caps=None, straps=(-0.45, 0.45)),
    'pipe-west': lambda p: gear.big_pipe(p, 14.57, 1.9), 'pipe-south': lambda p: gear.big_pipe(p, 13.80, 2.05, joints=(0.44, 0.96)),
    'elbow': lambda p: gear.elbow(p, 0.55, 2.6, 1.5), 'hoop': lambda p: gear.hoop(p, 0.85, 1.6),
    'fridge': gear.fridge, 'washer': gear.washer, 'washer-small': lambda p: gear.washer(p, 3.2, 3.2, 3.4, second=True),
    'wreck': gear.car_wreck, 'booth': gear.booth, 'tyre': lambda p: gear.tyre(p, (0, 0, 0.34)), 'brazier': gear.brazier,
    'sunken-road': lambda p: gear.sunken(p, random.Random(9)), 'chimney': lambda p: gear.chimney_tower(p, 7.6), 'pole': lambda p: gear.pole_tower(p, 11.0),
}
# Rows of the same piece: the builder gets how many there are, and how long one is.
ROWS = {
    'barrier': lambda p, count, long, dice: gear.barrier(p, count, dice, long=long), 'fence': lambda p, count, long, dice: gear.fence(p, count, long=long),
    'planks': lambda p, count, long, dice: gear.planks(p, count, dice, wide=long - 0.05), 'low-wall': lambda p, count, long, dice: gear.low_wall(p, dice, count, long),
}
LAMPS = {'floodlight': (15.1, 1.0, False), 'floodlight-two': (15.4, 1.0, True), 'floodlight-big': (18.4, 1.3, False)}         # how high, how sturdy, lamps on both sides
DISHES = {'dish': (11.3, 2.35, 1.0), 'dish-small': (9.8, 1.65, 0.92), 'dish-large': (11.8, 2.6, 1.05)}                        # how high, the radius of the dish, how sturdy
SIGNS = {'bridge-1': ([(-1.2, 1), (0.6, 1)], [(-0.8, 1), (0.9, 1)], []), 'bridge-2': ([(-1.9, 1), (-0.2, 1), (1.5, 1)], [(-1.6, 1), (0.0, 1), (1.6, 1)], []),
         'bridge-3': ([(-2.0, 1), (-0.3, 1), (1.4, 1)], [(-0.9, 1), (1.0, 1)], [(-1.0, -1), (0.9, -1)])}                      # on the slope, and on both halves of the top: where, and which way


class Arena:
    """`whose` are the collections (see stage.pens), `materials` those of look.all_materials(). For the game every object says in `thing` the
    number of the thing it belongs to, counted from 1, and in `stone` whether it was carved by nature."""

    def __init__(self, whose, materials, light=False, toaster=None):
        self.whose, self.materials, self.light, self.toaster = whose, materials, light, toaster
        self.thing, self.number, self.triangles = None, 0, 0
        self.costs = {}                                                        # triangles by look, for whoever wants to save some

    def put(self, build, where='stout', lift=0.0, scale=None, painted=False, name=None):
        """Build a thing and set it down where the list has it."""
        t = self.thing
        p = (GamePart if self.light else Part)(name or t['look'], painted=painted)
        build(p)
        self.triangles += p.triangles()
        size = t.get('size', 1)
        return self.mine(p.finish(self.whose[where], self.materials, at=(t['x'], t['z'], relief.ground_at(t['x'], t['z']) + lift), rot=(0, 0, -radians(t.get('yaw', 0))), scale=scale or (size, size, size)))

    def mine(self, obj, stone=False):
        obj['thing'], obj['stone'] = self.number, stone
        return obj

    def carve(self, name, build, material=look.CRAG, where='rocky'):
        """The same for what is made of facets: `build` gets a skin, and puts it down itself."""
        skin = Skin(name, self.light)
        build(skin)
        self.triangles += len(skin.faces)
        return self.mine(skin.finish(self.materials[material], self.whose[where]), stone=True)

    # --- one thing ---

    def stand(self, look_, dice):
        t, shape = self.thing, layout.SHAPES[self.thing['look']][0]
        if look_ in PLAIN:
            self.put(PLAIN[look_])
        elif look_ == 'crate':
            self.put(lambda p: gear.crate(p, 1.8, **WOODS[t.get('paint', '')], cross=t.get('size', 1) > 0.9))
        elif look_ in ROWS:
            self.put(lambda p: ROWS[look_](p, t['parts'], t['wide'] / t['parts'], dice))
        elif look_ in SIGNS:
            a, b = layout.ends(t)
            self.put(lambda p: gear.bridge(p, layout.reach(a, b), shape['width'], shape['height'], layout.run(shape), SIGNS[look_], dice), where='ways')
        elif look_ == 'ramp':
            self.put(lambda p: gear.ramp(p, shape['length'], shape['width'], shape['height'], dice), where='ways')
        elif look_ == 'arch':
            self.put(lambda p: gear.arch(p, shape['length'] + 2 * layout.run(shape), shape['width'], shape['height'], layout.run(shape), dice))
        elif look_ == 'toaster':
            relics, sides = self.toaster
            self.put(lambda p: relics.toaster(p, sides), scale=(0.50, 0.54, 0.60), lift=-0.1, painted=True)
        elif look_ in LAMPS:
            tall, k, both = LAMPS[look_]
            mast = []
            self.put(lambda p: mast.extend(gear.floodlight(p, tall, both=both, k=k)))
            self.put(lambda p: gear.light_mast(p, *mast, k), where='slender', name='mast')
        elif look_ in DISHES:
            tall, r, k = DISHES[look_]
            joint = []
            self.put(lambda p: joint.append(gear.dish_tower(p, tall, r, k)))
            ways = {'': Vector((0.52, -0.42, 0.74))}
            if t['x'] > 0:                                             # this one looks the other way in two of the pictures
                ways['side1'] = ways['side4'] = Vector((-0.40, -0.44, 0.80))
            self.turning(lambda p: gear.bowl(p, r), joint[0], ways)
        elif look_ == 'two-dishes':
            top = []
            self.put(lambda p: top.append(gear.twin_tower(p, 13.7)))
            self.turning(gear.twin_heads, top[0], None)
        elif look_ == 'mast':
            self.put(lambda p: gear.radio_mast(p, 16.9), where='slender')
        else:
            self.grow(look_, dice)

    def turning(self, build, lift, way):
        """A thing that turns with the camera of the frame, as the dishes in the pictures do: its z looks along `way` (to the right, away
        and up, as the camera stands; one for each view, '' for all others), or without one its front looks at the camera. In the game
        it stands still."""
        obj = self.put(build, lift=lift, name='head')
        obj.rotation_mode = 'QUATERNION'
        for n, (view, (_, bearing, _, _)) in enumerate(stage.VIEWS.items()):
            turn = Matrix.Rotation(-radians(bearing), 3, 'Z')
            obj.rotation_quaternion = (turn @ way.get(view, way[''])).to_track_quat('Z', 'Y') if way else turn.to_quaternion()
            if self.light:
                break
            obj.keyframe_insert('rotation_quaternion', frame=n + 1)

    def grow(self, look_, dice):
        """What grew or fell there."""
        t, light = self.thing, self.light
        at, size = (t['x'], t['z']), t.get('size', 1)
        if look_ in layout.CRYSTALS:
            tall, blunt = layout.CRYSTALS[look_], look_ == 'crystal-4'
            self.carve(look_, lambda skin: nature.crystal(skin, at, tall, 10 + int(look_[-1]), blunt=0.8 if blunt else 0.0, thick=0.190 if blunt else 0.165, small=6 if light else 8), look.CLEAR, 'icy')
            if not light:
                nature.heap((at[0] + 0.3, at[1] - 0.2), tall * 0.150 * 2.15, 1.15, 50 + int(look_[-1]), self.materials[look.SNOW], self.whose['light'], 1.08)
        elif look_ in layout.ROCKS:
            self.carve(look_, lambda skin: nature.crag(skin, at, *layout.ROCKS[look_], dice, boulders=0 if light else 9))
        elif look_ == 'dome':
            self.carve(look_, lambda skin: nature.dome(skin, at, 2.6, 1.75, dice, nature.STONE['dome']))
        elif look_ == 'mesa':
            self.carve(look_, lambda skin: nature.mesa(skin, at, size, 0.75 * size, dice, nature.STONE['slab']))
        elif look_ == 'fin':
            self.carve(look_, lambda skin: nature.fin(skin, at, t['yaw'], layout.SHAPES[look_], dice), look.ICE, 'icy')
        elif look_ in ('boulder', 'boulder-big', 'flat-rock'):
            what = t['paint']
            squash = layout.SHAPES[look_][0]['height'] / 0.99
            self.carve(look_, lambda skin: nature.boulder(skin, at, size, dice, nature.STONE[what], squash=squash, points=(16 if size > 2 else 11) if light else 30 if size > 2 else 15, wild=0.18, line=0.55),
                       look.SNOW if what == 'snow' else look.CRAG, 'icy' if what == 'snow' else 'rocky')
        else:
            raise SystemExit(f'Nobody knows what "{look_}" looks like.')

    # --- what no rule knows about: too small to stop a car, or out of its reach ---

    def pebbles(self, count):
        dice = np.random.default_rng(8)
        x, y = dice.uniform(-73, 77, count * 4), dice.uniform(-67, 76, count * 4)
        clear = relief.inside(x, y, layout.LAND) & (relief.to_banks(x, y) > 1.3) & (relief.to_rim(x, y) > 1.0)
        for points, much in layout.TRACKS:
            clear &= relief.along(x, y, points)[0] > 1.7 * min(1, much + 0.3)
        for cx, cy, r, *_ in layout.CRATERS:
            clear &= np.hypot(x - cx, y - cy) > r * 1.1
        for t in layout.THINGS:
            for s in layout.SHAPES[t['look']]:
                clear &= np.hypot(x - t['x'], y - t['z']) > 1.2 * max(t.get('wide', 0), s.get('width', 0), s.get('length', 0), 2 * s.get('radius', 0)) * t.get('size', 1) / 2
        x, y = x[clear][:count], y[clear][:count]
        mars, ice = relief.within(x, y, layout.MARS), relief.within(x, y, layout.ICE)
        luck, points = random.Random(9), 7 if self.light else 10

        def grit(skin, frozen):
            for px, py, m, i in zip(x, y, mars, ice):
                size = luck.choice((0.14, 0.17, 0.20, 0.24, 0.30, 0.38, 0.50, 0.70)) * luck.uniform(0.85, 1.2)
                if self.light:
                    size = min(0.42, 0.16 + size * 0.5)
                cold = m <= 0.4 and i > 0.4
                if cold != frozen or (cold and luck.random() > 0.16) or (not cold and m <= 0.4 and (m > -0.4 or i > -0.4)):
                    continue
                if cold:
                    nature.boulder(skin, (px, py), size * 0.9, luck, nature.STONE['snow'], points=points, sink=0.2, foot=0.9, line=0.3)
                else:
                    color = mix('#ac6b48', '#7d4a34', luck.random()) if m > 0.4 else mix('#a5a6aa', '#72747e', luck.random())
                    nature.boulder(skin, (px, py), size, luck, color, squash=luck.uniform(0.45, 0.72), points=points, sink=0.1, line=0.35, wild=0.2)

        self.carve('pebbles', lambda skin: grit(skin, False), where='small')
        self.carve('crumbs of snow', lambda skin: grit(skin, True), look.SNOW, 'small')

    def stones(self):
        """Slabs that broke off the banks and lie half in the lava."""
        dice = random.Random(12)

        def slabs(skin):
            for name, step in (('WEST_SOUTH', 2.4), ('WEST_NORTH', 3.6), ('BRANCH_SOUTH', 4.0), ('EAST_SOUTH', 3.4), ('EAST_NORTH', 3.6)):
                line, side = layout.LINES[name], paint.GROUND[name]
                gone = dice.uniform(0, step)
                for a, b in zip(line, line[1:]):
                    long = layout.reach(a, b)
                    while gone < long:
                        t, off = gone / long, dice.uniform(0.35, 0.75)
                        x, y = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / long * side * off, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / long * side * off
                        gone += step * dice.uniform(0.8, 2.4)
                        if relief.ground_at(x, y) < -0.8:                      # nothing lies where cars drive out
                            continue
                        r, turn = dice.uniform(0.45, 0.85), dice.uniform(0, 6)
                        points = [(x + r * k * cos(turn + j * 1.05), y + r * k * sin(turn + j * 1.05), layout.LEVEL + z + dice.uniform(-0.1, 0.1)) for z, k in ((-0.5, 1.05), (0.10 + 0.45 * r, 0.80)) for j in range(6)]
                        nature.hull(skin, points, nature.STONE['burnt'], dice, foot=0.5)
                    gone -= long

        self.carve('slabs', slabs, look.ROCK)

    # --- smoke and fire: sheets that turn to the camera of the frame ---

    def smoke(self):
        for x, y, z, wide, tall, color in ((6.1, 48.5, 7.4, 3.4, 11.0, '#cfcacb'), (31.6, 40.6, 1.0, 4.8, 17.0, '#d6cac2'), (70.2, -7.4, 0.0, 3.0, 9.0, '#cbc1c0')):
            self.sheet('smoke', x, y, z, wide, tall, color, SMOKE)
        for x, y, z, wide, tall in ((31.8, 40.0, 0.3, 1.5, 4.2), (32.6, 39.7, 0.3, 1.1, 2.8)):
            self.sheet('flame', x, y, z, wide * 0.72, tall * 0.66, '#ff9a2a', FLAME)

    def sheet(self, name, x, y, z, wide, tall, color, material):
        self.thing, self.number = dict(look=name, x=x, z=y), 0
        obj = self.put(lambda p: p.plate([(-1, 0, 0), (1, 0, 0), (1, 0, 1), (-1, 0, 1)], color=color, mat=material), where='light', lift=z, scale=(wide, 1, tall))
        for n, (_, bearing, _, _) in enumerate(stage.VIEWS.values()):
            obj.rotation_euler = (0, 0, -radians(bearing))
            obj.keyframe_insert('rotation_euler', frame=n + 1)

    def build(self):
        for n, thing in enumerate(layout.THINGS):
            self.thing, self.number = thing, n + 1
            before = self.triangles
            self.stand(thing['look'], random.Random(100 + n))
            self.costs[thing['look']] = self.costs.get(thing['look'], 0) + self.triangles - before
        self.number = 0
        self.pebbles(150 if self.light else 620)
        self.stones()
        if not self.light:
            self.smoke()
        return self
