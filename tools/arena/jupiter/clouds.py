"""The sea of clouds under the arena and the towers of cloud around it: a few lumps of cloud, each made of balls grown on
balls and melted together, set down again and again in other sizes and turns.
"""

import hashlib
import inspect
import os
import random
import tempfile
from math import cos, pi, radians, sin

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from layout import aim, seen
from nodes import Graph

# Where the light of the sky comes from, as seen by the clouds: high on the right, a little behind the arena.
LIGHT = Vector((0.62, 0.18, 0.76)).normalized()


def lump(name, seed, wide=1.0, tall=1.0, detail=0.05, smooth=4, busy=True):
    """One heap of cloud about three units across (a quiet one, not `busy`, has few and large heads), its foot around z = 0: a core, a ring of heads around it and some on top.
    Every head carries smaller ones on its upper and outer side, and those carry smaller ones again."""
    dice = random.Random(seed)
    spots = []

    def grow(at, r, out, depth):
        spots.append((at, r))
        if depth == 0:
            return
        for _ in range((dice.randint(5, 8) if depth == 2 else dice.randint(2, 4)) if busy else (dice.randint(3, 5) if depth == 2 else dice.randint(0, 2))):
            a, up = dice.uniform(0, 2 * pi), dice.uniform(0.0, 1.0)
            way = Vector((cos(a) * (1 - up * up) ** 0.5, sin(a) * (1 - up * up) ** 0.5, up)) + out * 0.8
            way.normalize()
            grow(at + way * r * dice.uniform(0.72, 0.95), r * (dice.uniform(0.36, 0.56) if busy else dice.uniform(0.46, 0.70)), way, depth - 1)

    grow(Vector((0, 0, 0.22 * tall)), 0.80, Vector((0, 0, 1)), 2)
    spots += [(Vector((0.42 * wide * cos(a), 0.34 * wide * sin(a), 0.34 * tall)), 0.56) for a in (0.4, 1.7, 3.0, 4.2, 5.4)]      # these fill the pits between the heads
    count = dice.randint(6, 8)
    for i in range(count):
        a, far = 2 * pi * (i + dice.uniform(-0.3, 0.3)) / count, dice.uniform(0.62, 1.05)
        way = Vector((cos(a), sin(a) * 0.8, 0))
        grow(way * far * wide + Vector((0, 0, dice.uniform(-0.05, 0.22) * tall)), dice.uniform(0.40, 0.60), way * 0.7, 2)
    for i in range(dice.randint(2, 4)):
        a, far = dice.uniform(0, 2 * pi), dice.uniform(0.05, 0.42)
        grow(Vector((cos(a) * far * wide, sin(a) * far * wide * 0.8, dice.uniform(0.55, 0.95) * tall)), dice.uniform(0.36, 0.55), Vector((0, 0, 0.6)), 2)
    bm = bmesh.new()
    for at, r in spots:
        bmesh.ops.create_icosphere(bm, subdivisions=3 if r > 0.3 else 2, radius=r, matrix=Matrix.Translation(at))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    melt = obj.modifiers.new('melt', 'REMESH')
    melt.mode, melt.voxel_size, melt.use_smooth_shade = 'VOXEL', detail, True
    soft = obj.modifiers.new('soft', 'SMOOTH')
    soft.factor, soft.iterations = 0.5, smooth
    made = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    # How the cloud would lie if all its small heads were gone: broad light needs that, or it would look like a rock.
    soft.iterations = 60
    calm = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    broad = [0.0] * (3 * len(calm.vertices))
    calm.vertices.foreach_get('normal', broad)
    made.attributes.new('broad', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', broad)
    bpy.data.meshes.remove(calm)
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    made.name = name
    made.polygons.foreach_set('use_smooth', [True] * len(made.polygons))
    return made


# From the dark foot of a cloud to its lit top.
TONES = [(0.0, '#7c4838'), (0.20, '#955640'), (0.34, '#ae6c49'), (0.47, '#c48757'), (0.60, '#d69f69'), (0.72, '#e4b981'), (0.84, '#efcf9a'), (0.94, '#f7e2b6')]
HAZE = '#a0664b'        # what lies deep under the decks sinks into this colour


def cloud_material(name='cloud', tones=TONES, haze=HAZE, fine=0.34, stroke=0.62, touch=0.24, soft=0.05):
    """Broad brush tones by the light: the whole cloud has a lit and a dark side, and every head on it a smaller one. The foot
    fades away, so that clouds lie behind each other in layers. The colour of the object sets a cloud apart: red makes it
    lighter or darker (0.5 is even), green sinks it in haze, blue says where it fades, alpha how dark it gets for whoever looks
    steeply down on it (0 not at all, 1 as the others, up to 4: sooner)."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    g = Graph(material.node_tree)
    own = g.own()
    mine = g.add('ShaderNodeObjectInfo')
    bias, dim, foot = g.xyz(g.out(mine, 'Color'))
    luck = g.luck()
    x, y, height = g.xyz(own)
    seat = g.vec('ADD', own, g.join(luck * 31.0, luck * 17.0, luck * 7.0))
    turned = g.add('ShaderNodeVectorTransform', {'Vector': g.join(x, y * 1.3, height * 1.1 - 0.35)}, vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD')
    whole = g.vec('NORMALIZE', g.out(turned))
    # Strokes of a broad brush: they bend the light along streaks that lie a little slanted.
    bend = g.vec('SUBTRACT', g.noise(g.vec('MULTIPLY', seat, (1.0, 1.0, 1.9)), 1.15, 1, 0.5, 0.9, what='Color'), (0.5, 0.5, 0.5))
    calm = g.add('ShaderNodeVectorTransform', {'Vector': g.attribute('broad', 'Vector')}, vector_type='NORMAL', convert_from='OBJECT', convert_to='WORLD')
    bent = g.vec('ADD', g.vec('ADD', g.vec('SCALE', g.normal(), scale=fine), g.vec('SCALE', whole, scale=0.60)),
                 g.vec('ADD', g.vec('SCALE', g.vec('NORMALIZE', g.out(calm)), scale=0.95), g.vec('SCALE', bend, scale=stroke)))
    light = g.vec('DOT_PRODUCT', g.vec('NORMALIZE', bent), tuple(LIGHT))
    brush = g.noise(g.vec('MULTIPLY', seat, (1.0, 1.0, 2.4)), 1.7, 2, 0.5, 1.2) - 0.5
    tone = light * 0.42 + 0.37 + g.step(-0.3, 1.5, height, 'LINEAR') * 0.20 + brush * touch + (bias - 0.5)
    tone = g.mix(dim, g.join(tone, tone, tone), g.join(*[(tone - 0.42) * 0.55 + 0.36] * 3))      # deep down everything is calmer
    tone = g.xyz(tone)[0]
    color = g.mix(dim * 0.75, g.steps(tone, tones, soft=soft), haze)
    down = g.xyz(g.eye())[2]                                       # the abyss; from straight above it is not so black
    deep = g.out(mine, 'Alpha')
    steep = g.step(0.58 - deep * 0.05, 0.74 - deep * 0.05, down + brush * 0.10) * g.least(deep, 1.0) * (1.0 - g.step(0.76, 0.95, down) * 0.42)
    color = g.mix(steep * 0.92, color, g.mix(1.0, color, (0.36, 0.29, 0.40), 'MULTIPLY'))
    # Lit edges are crisp, dark ones dissolve; so does the foot.
    facing = g.vec('DOT_PRODUCT', g.normal(), g.eye())
    edge = g.step(0.0, 0.34 + g.step(0.65, 0.2, tone) * 0.40 + dim * 0.55, facing + brush * 0.30)
    fade = g.step(foot - 0.95, foot - 0.15, height + brush * 0.9)
    shine = g.add('ShaderNodeEmission', {'Color': color})
    both = g.add('ShaderNodeMixShader', {0: edge * fade, 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    material.surface_render_method = 'DITHERED'
    material.use_backface_culling = True
    return material


def lumps():
    """Eight heaps and four smooth billows."""
    heaps = [lump(f'lump{i}', 100 + i, wide=(1.0, 0.85, 1.15, 0.8)[i % 4], tall=(0.9, 1.2, 0.8, 1.4)[i % 4]) for i in range(8)]
    return heaps + [lump(f'lump{i}', 200 + i, wide=1.0, tall=(0.9, 1.15)[i % 2], smooth=7, busy=False) for i in range(8, 12)]


def kept():
    """The same twelve, kept in the temporary folder: melting them takes a quarter of a minute."""
    mark = hashlib.md5((inspect.getsource(lump) + inspect.getsource(lumps)).encode()).hexdigest()[:10]
    path = os.path.join(tempfile.gettempdir(), f'jupiter-lumps-{mark}.blend')
    if not os.path.exists(path):
        half = f'{path}.{os.getpid()}.blend'
        bpy.data.libraries.write(half, set(lumps()), fake_user=True)
        os.replace(half, path)                                     # whole or not at all: another Blender may be reading
        for mesh in [m for m in bpy.data.meshes if m.name.startswith('lump')]:
            bpy.data.meshes.remove(mesh)
    with bpy.data.libraries.load(path) as (there, here):
        here.meshes = there.meshes
    return sorted(here.meshes, key=lambda mesh: int(mesh.name[4:]))


class Sky:
    """Puts clouds into a collection."""

    def __init__(self, collection, meshes, material, seed=5):
        self.collection, self.meshes, self.dice = collection, meshes, random.Random(seed)
        billow = cloud_material('billow', fine=0.62, stroke=0.42, touch=0.30, soft=0.055)
        for n, mesh in enumerate(meshes):
            mesh.materials.clear()
            mesh.materials.append(material if n < 8 else billow)
        self.count = 0

    def put(self, x, y, z, size, flat=0.8, bias=0.0, dim=0.0, foot=0.0, turn=None, lean=0.0, calm=False, deep=1.0, name='cloud'):
        """A cloud `size` metres from its middle to its side. `bias` makes it lighter or darker, `dim` hazier; it fades
        away around `foot` (0 is where its lowest balls lie, 1 near its top, -0.5 the least).
        A `calm` one is a smooth billow. `deep` is how much of the dark below it takes on."""
        mesh = self.dice.choice(self.meshes[8:] if calm else self.meshes[:8])
        obj = bpy.data.objects.new(f'{name}.{self.count:03d}', mesh)
        self.count += 1
        s = size / 1.7
        obj.location = (x, y, z)
        obj.scale = (s, s * self.dice.uniform(0.85, 1.1), s * flat)
        obj.rotation_euler = (0, lean, self.dice.uniform(0, 2 * pi) if turn is None else turn)
        obj.color = (0.5 + bias, dim, foot + 0.5, deep)
        obj.visible_shadow = False
        self.collection.objects.link(obj)
        return obj

    def tower(self, x, y, z, wide, high, bias=0.0, dim=0.0, lean=0.35):
        """A tower of cloud with its foot at `z`: broad and in shadow below, heaped up on one side, bright on top, with a long
        bank trailing away from it."""
        dice = self.dice
        a = dice.uniform(0, 2 * pi)
        side = Vector((cos(a), sin(a), 0))
        for i in range(7):                                         # the mass: calm billows
            t = i / 6
            at = Vector((x, y, z + high * (0.10 + 0.62 * t))) + side * wide * lean * (t - 0.3) + Vector((dice.uniform(-1, 1), dice.uniform(-1, 1), 0)) * wide * 0.30 * (1 - t)
            self.put(*at, wide * (1.05 - 0.45 * t) * dice.uniform(0.9, 1.1), dice.uniform(0.85, 1.05), bias - 0.05 + 0.12 * t, dim + 0.30 * (1 - t), foot=-0.25, calm=True)
        for i in range(8):                                         # heads that catch the light
            t = (i + 0.5) / 8
            b = dice.uniform(0, 2 * pi)
            at = Vector((x, y, z + high * (0.25 + 0.72 * t))) + side * wide * lean * t + Vector((cos(b), sin(b), 0)) * wide * (0.75 - 0.5 * t)
            self.put(*at, wide * (0.42 - 0.14 * t) * dice.uniform(0.8, 1.2), 0.9, bias + 0.04 + 0.08 * t, dim, foot=-0.2, calm=i % 2 == 0)
        for i in range(5):                                         # the bank
            at = Vector((x, y, 0)) + side * wide * (0.9 + 0.75 * i)
            self.put(at.x, at.y, z + high * (0.18 - 0.03 * i), wide * (0.75 - 0.07 * i), 0.6, bias + 0.02, dim, foot=-0.15, calm=True)


def gloom(x, y, z):
    """The lower left corner of the reference is as dark as can be: how deep in the dark a cloud there lies."""
    across, down, depth = seen((x, y, z))
    if depth < 5:
        return 1.0
    return 1.0 + 3.0 * min(1, max(0, (520 - across) / 420)) * min(1, max(0, (down - 960) / 260))


def sea(sky):
    """The sea all around, from the haze under the decks to the horizon. The tops of the far clouds stay below the sky's bands."""
    dice = sky.dice
    #   distance, how many, size, height of the tops, flatness, light, haze
    for r, count, size, top, flat, bias, dim in (
            (0, 4, 26, -29, 0.6, 0.02, 0.62), (30, 9, 25, -27, 0.6, 0.02, 0.62), (58, 14, 24, -23, 0.6, 0.0, 0.55), (84, 18, 25, -19, 0.65, -0.02, 0.40),
            (112, 21, 26, -14, 0.7, -0.02, 0.22), (142, 23, 30, -12, 0.75, 0.0, 0.08), (178, 25, 36, -17, 0.75, 0.0, 0.02), (222, 27, 44, -26, 0.7, 0.0, 0.0), (278, 30, 55, -37, 0.62, 0.0, 0.0),
            (350, 33, 70, -51, 0.52, 0.0, 0.03), (445, 36, 90, -69, 0.42, 0.01, 0.06), (570, 39, 116, -93, 0.32, 0.01, 0.10), (730, 42, 150, -122, 0.24, 0.01, 0.16), (930, 45, 190, -158, 0.17, 0.01, 0.22)):
        for i in range(count):
            a = 2 * pi * (i + dice.uniform(-0.4, 0.4)) / count + r * 0.013
            far = r * dice.uniform(0.9, 1.1)
            x, y, s = far * sin(a), far * cos(a), size * dice.uniform(0.75, 1.3)
            f = flat * dice.uniform(0.85, 1.15)
            z = top - s * f * 1.05 + dice.uniform(-0.10, 0.04) * size
            sky.put(x, y, z, s, f, bias + dice.uniform(-0.06, 0.05), dim, foot=0.1, deep=gloom(x, y, top))


def heroes(sky):
    """The clouds that make the picture of the reference, each by the dot its middle lies on and how many dots it reaches to its
    side: the tower on the left, the ridge that falls away from it, the bank on the right, and what drifts past the decks."""
    def at(px, py, reach, far, bias=0.0, flat=0.85, foot=-0.25, dim=0.0, name='hero', **more):
        place, dot = aim(px, py, far)
        size = reach * dot
        sky.put(place.x, place.y, place.z - size * flat * 0.45, size, flat=flat, bias=bias, foot=foot, dim=dim, name=name, **more)

    # The tower on the left: rust in its shadow, cream along its right edge.
    for px, py, reach, bias in ((-40, 540, 280, -0.05), (210, 520, 270, -0.07), (430, 480, 240, -0.05), (40, 300, 290, -0.07), (290, 260, 280, -0.10), (110, 60, 290, -0.05), (400, 40, 240, -0.03), (-20, -120, 280, -0.03), (300, -150, 280, -0.02)):
        at(px, py, reach, 262, bias, flat=1.0, dim=0.35, calm=True, name='hero far')
    for px, py, reach, bias in ((600, -90, 200, 0.10), (585, 80, 175, 0.10), (560, 230, 150, 0.05), (735, 300, 125, 0.09), (640, 380, 160, 0.03), (805, 370, 110, 0.07), (710, 470, 160, 0.03), (520, 460, 150, 0.0), (890, 440, 115, 0.04)):
        at(px, py, reach, 240, bias, flat=0.95, calm=True, name='hero far')
    for px, py, reach, bias in ((655, 0, 95, 0.14), (640, 140, 80, 0.13), (640, 240, 75, 0.10), (775, 285, 70, 0.11), (690, 350, 75, 0.07), (450, 300, 95, 0.02), (850, 360, 60, 0.09)):
        at(px, py, reach, 228, bias, flat=0.9, calm=True, name='hero far')
    # The ridge: behind the second and the third monolith, down to the horizon.
    for px, py, reach, bias in ((880, 330, 90, 0.08), (930, 420, 110, 0.02), (1080, 350, 80, 0.08), (1165, 400, 85, 0.08), (1020, 440, 120, 0.02), (1250, 450, 85, 0.05), (820, 470, 120, 0.0), (1340, 465, 70, 0.04)):
        at(px, py, reach, 330, bias, flat=0.8, name='hero far')
    # At the feet of the monoliths, in front of them.
    for px, py, reach, far, bias in ((230, 600, 115, 118, 0.09), (60, 560, 130, 128, 0.07), (430, 600, 105, 120, 0.10), (560, 610, 90, 126, 0.06), (1020, 510, 85, 205, 0.09), (930, 505, 70, 215, 0.07), (1130, 490, 70, 250, 0.08),
                                     (2050, 540, 80, 225, 0.08), (2180, 560, 85, 165, 0.08), (2300, 575, 90, 160, 0.05), (2440, 640, 100, 136, 0.08), (2560, 600, 110, 150, 0.06), (1930, 500, 75, 260, 0.06)):
        at(px, py, reach, far, bias, flat=0.75, foot=-0.05, calm=True)
    # The bank on the right.
    for px, py, reach, bias in ((2680, 400, 190, 0.07), (2520, 455, 150, 0.05), (2380, 480, 130, 0.03), (2710, 540, 200, 0.02), (2240, 490, 110, 0.03), (1820, 500, 110, 0.03), (1640, 500, 110, 0.02), (1480, 495, 110, 0.03)):
        at(px, py, reach, 290, bias, flat=0.8, foot=-0.1, calm=True, name='hero far')
    # In front of the decks: the lower right corner, and past the edges of the picture.
    for px, py, reach, far, bias, deep in ((2330, 1450, 200, 41, 0.03, 0.05), (2550, 1410, 230, 42, 0.05, 0.0), (2730, 1270, 210, 46, 0.05, 0.0), (2110, 1540, 170, 38, 0.02, 0.15), (1930, 1600, 140, 37, -0.02, 0.4),
                                           (2720, 1080, 160, 60, -0.12, 0.6), (2710, 850, 140, 84, 0.04, 0.5), (2640, 980, 110, 74, -0.13, 0.6),
                                           (40, 1000, 150, 70, -0.03, 0.4), (150, 1120, 130, 66, -0.16, 2.2), (-40, 1220, 190, 66, -0.24, 3.0), (90, 1360, 160, 62, -0.24, 3.0), (30, 850, 110, 92, -0.12, 0.5), (-40, 730, 120, 100, -0.34, 0.5)):
        at(px, py, reach, far, bias, flat=0.75, foot=-0.05, calm=True, deep=deep)
    # Towers around the rest of the horizon, for whoever looks another way.
    for bearing, far, wide, high in ((70, 275, 66, 84), (112, 260, 54, 60), (148, 300, 74, 92), (190, 280, 58, 64), (228, 290, 70, 86), (268, 285, 54, 58)):
        a = radians(bearing)
        x, y = far * sin(a), far * cos(a)
        sky.tower(x, y, -44, wide, high)
