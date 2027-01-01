"""Puts everything where data/arenas.json says, and the ring of the arena around it: for the pictures of render.py with all there is to see, and
for the game (`light`) with as few faces as will do. What things look like is written in things.py, ring.py and crystals.py; how much room they
take is in the list."""

import random
from math import cos, pi, radians, sin

import bpy
import numpy as np

import crystals
import gear
import kit
import layout
import look
import relief
import ring
import shell
import things
from borrow import mix

_mix = mix('arena')
WAYS = ('bridge', 'arch', 'plate', 'gate-side', 'gate-north')
LEAN = {'oven': (6.5, 15.0), 'washer': (8.0, -10.5)}                  # degrees that the machines have sunk in: towards the back, and to the right


class Arena(_mix.Arena):
    """`whose` are the collections (see stage.pens), `materials` those of look.all_materials(). For the game every object says in `thing` the
    number of the thing it belongs to, counted from 1, and in `stone` whether it was carved by nature."""

    def stand(self, look_, dice):
        t, shapes = self.thing, layout.SHAPES[self.thing['look']]
        if look_ in WAYS:
            self.put(self.way(look_, shapes, dice), 'ways')
        elif look_.startswith('barrier'):
            self.put(lambda p: things.barrier(p, t['wide'], dice, look_[8:]))
        elif look_ in LEAN:
            self.put(lambda p: self.sunk(p, look_), lift=-relief.ground_at(t['x'], t['z']))
            box, a = shapes[0], radians(t['yaw'])
            x, y = t['x'] + box.get('x', 0) * cos(a), t['z'] - box.get('x', 0) * sin(a)
            self.carve(f'{look_} snow', lambda skin: shell.heap(skin, x, y, t['yaw'], box['width'], box['length'], dice), look.SNOW, 'small')
        elif look_.startswith('crystal'):
            self.carve(look_, lambda skin: crystals.cluster(skin, t, dice), look.CLEAR, 'icy')
            number, self.number = self.number, 0                        # its stump stays when it breaks
            self.carve(f'{look_} stump', lambda skin: crystals.stump(skin, t, random.Random(500 + number)), look.CLEAR, 'small')
            self.number = number
        elif look_ in things.PLAIN:
            self.put(things.PLAIN[look_])
        else:
            raise SystemExit(f'Nobody knows what "{look_}" looks like.')

    @staticmethod
    def way(look_, shapes, dice):
        shape = shapes[0]
        if look_ in ('bridge', 'arch'):
            return lambda p: things.bridge(p, shape, layout.run(shape), dice, 4 if look_ == 'bridge' else 5)
        if look_ == 'plate':
            return lambda p: things.plate(p, shape['length'], shape['width'], shape['height'], dice)
        return lambda p: (things.gate_side if look_ == 'gate-side' else things.gate_north)(p, shapes, dice)

    @staticmethod
    def sunk(p, look_):
        """A machine that fell from the sky: it leans around a place at the height of a car, so that cars bump into what they see."""
        back, right = LEAN[look_]
        p.push(at=(0, 0, 1.3), rot=(radians(-back), radians(right), 0)).push(at=(0, 0, -2.3))
        if look_ == 'oven':                                             # its door is in its right side
            p.push(rot=(0, 0, pi / 2))
            things.oven(p, 5.2, 5.8, 8.2)
            p.pop()
        else:
            things.washer(p, 6.3, 6.0, 8.6)
        p.pop().pop()

    # --- what no rule knows about ---

    def beside(self, build, bearing, far, where='stout', name='ring', lift=0.0, yaw=None):
        x, y = layout.polar(bearing, far)
        self.thing, self.number = dict(look=name, x=x, z=y, yaw=bearing if yaw is None else yaw), 0
        return self.put(build, where, lift=lift)

    def fence(self):
        dice = random.Random(31)
        for bearing in ring.posts():
            self.beside(ring.post, bearing, layout.RING, 'fence', 'post')
        for bearing, far, long, _ in ring.panels():
            self.beside(lambda p: ring.panel(p, long, dice), bearing, far, 'fence', 'panel')
        for bearing, far, tall in layout.MASTS:
            self.beside(lambda p: ring.mast(p, tall), bearing, far, 'ways', 'mast')
        for bearing, far in layout.TOWERS:
            self.beside(ring.lantern, bearing, far, 'ways', 'lantern')
        for x, y, turn in layout.FLOODLIGHTS:
            self.thing, self.number = dict(look='floodlight', x=x, z=y, yaw=turn + 180), 0
            self.put(ring.lamps, 'ways')
        self.gates()

    def gates(self):
        """What closes the ring where a road runs through it: a low wall under the road."""
        dice = random.Random(32)
        for thing in layout.THINGS:
            if thing['look'] == 'gate-side':
                a = radians(thing['yaw'])
                x, y = thing['x'] + 20.3 * cos(a), thing['z'] - 20.3 * sin(a)
                self.thing, self.number = dict(look='gate wall', x=x, z=y, yaw=thing['yaw'] + 90), 0
                self.put(lambda p: p.prism(ring.BASE, 7.2, rot=(0, 0, pi / 2), color=kit.mix(ring.STEEL_DARK, ring.STEEL, dice.random()), mat=look.IRON), 'ways')

    def junk(self):
        """Outside: a fridge as high as a house with its hoses, and one more washing machine. Inside: something purple that burst."""
        x, y = layout.JUNK['fridge']
        self.thing, self.number = dict(look='fridge', x=x, z=y, yaw=14), 0
        self.put(lambda p: (p.push(at=(0, 0, -4.2), rot=(radians(7), radians(-9), 0)), things.fridge(p), p.pop()))
        for path, r in (([(4.4, -1.0, 6.4), (6.2, -1.6, 7.4), (7.8, -2.0, 6.6), (8.4, -2.2, 4.4), (8.2, -2.4, 1.6), (8.0, -2.4, -0.8)], 0.62), ([(4.8, 0.6, 4.6), (7.0, 0.8, 5.0), (9.6, 0.4, 4.2), (11.0, 0.0, 2.2), (11.4, -0.2, -0.8)], 0.55),
                        ([(-4.4, -1.4, 4.4), (-5.8, -2.0, 4.0), (-6.8, -2.4, 2.2), (-7.0, -2.6, -0.8)], 0.60)):
            self.put(lambda p: things.hose(p, path, r))
        x, y = layout.JUNK['washer']
        self.thing = dict(look='washer', x=x, z=y, yaw=-24)
        self.put(lambda p: (p.push(at=(0, 0, -2.4), rot=(radians(-4), radians(15), 0)), things.washer(p, 9.4, 8.8, 11.4), p.pop()))
        dice = random.Random(33)
        for name, wide, deep, yaw in (('fridge', 9.4, 8.2, 14), ('washer', 9.8, 9.2, -24)):
            x, y = layout.JUNK[name]
            self.carve(f'{name} snow', lambda skin: shell.heap(skin, x, y, yaw, wide, deep, dice, high=(1.4, 3.8), far=(2.0, 5.5)), look.SNOW, 'small')
        self.thing = dict(look='burst', x=15.8, z=6.7)
        self.put(things.burst, 'small')

    def sheets(self, material):
        """The energy between the posts, for the pictures. For the game build.py makes them."""
        for n, (x, y, yaw, wide, low, high, letter) in enumerate(ring.panes()):
            corners, faces = ring.sheet(wide, low, high)
            mesh = bpy.data.meshes.new(f'sheet.{n}')
            mesh.from_pydata([(u, 0, v) for u, v in corners], [], faces)
            loops = np.array([i for f in faces for i in f])
            mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', (np.array(corners)[loops] + (7.3 * n, 0)).ravel())
            mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.tile(kit.lin(ring.COLORS[letter]), len(loops)))
            mesh.attributes.new('rim', 'FLOAT', 'CORNER').data.foreach_set('value', np.where(loops < 4, 0.0, ring.FRAME))
            mesh.attributes.new('freestyle_face', 'BOOLEAN', 'FACE').data.foreach_set('value', [True] * 5)
            mesh.materials.append(material)
            obj = bpy.data.objects.new(f'sheet.{n}', mesh)
            obj.location, obj.rotation_euler = (x, y, relief.ground_at(x, y)), (0, 0, -radians(yaw))
            self.whose['light'].objects.link(obj)

    def beams(self):
        """The light of the lamps in the air."""
        high, down = ring.BOARD
        for x, y, turn in layout.FLOODLIGHTS:
            self.thing, self.number = dict(look='beam', x=x, z=y, yaw=turn + 180), 0
            obj = self.put(ring.shine, 'light', lift=high)
            obj.rotation_euler = (radians(90 + down), 0, -radians(turn + 180))
            obj.scale = (1, 1, 26)

    def build(self):
        for n, thing in enumerate(layout.THINGS):
            self.thing, self.number = thing, n + 1
            before = self.triangles
            self.stand(thing['look'], random.Random(100 + n))
            self.costs[thing['look']] = self.costs.get(thing['look'], 0) + self.triangles - before
        for name in ('fence', 'junk'):
            before = self.triangles
            getattr(self, name)()
            self.costs[name] = self.triangles - before
        self.number = 0
        self.carve('loose crystals', lambda skin: crystals.loose(skin, crystals.LOOSE), look.CLEAR, 'small')
        return self
