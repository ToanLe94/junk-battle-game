"""The sides of crates and barriers, painted for the game.

Every kind is built with all its bolts, lit from the upper right, drawn with ink, and photographed from the front and from above.
The game gets plain boxes with these pictures on them: from where a player sees them they look the same, at a fiftieth of the faces.
"""

import hashlib
import os
import random
import tempfile
from math import pi, radians

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import layout
import look
import props
import shapes
import stage

SIZE = 2048                                 # of the picture with all of them, in dots
LENGTH, HEIGHT = 3.4, 1.78                  # of a barrier
RIM = 0.05                                  # the caps on the corners of a crate stick out this far, both sides together
INK, PEN = (26 / 255, 17 / 255, 11 / 255), 3        # the line along the edges of a crate, and how many dots it is wide on each side


def tiles():
    """Where every photograph lies in the picture, in dots from its lower left corner: {(what, look, side): (x, y, width, height)}."""
    crates = sorted({paint for thing in layout.RULES['things'] if thing['look'].startswith(('stack', 'cube')) for paint in thing['paint']})
    barriers = ['plain', 'plain 2', 'striped', 'striped 2']
    rows = [([('crate', name, 'side') for name in crates], 512, 360), ([('crate', name, 'top') for name in crates], 341, 320),
            ([('barrier', name, 'side') for name in barriers], 512, 268), ([('barrier', name, 'top') for name in barriers], 512, 56)]
    placed, y = {}, 0
    for names, wide, tall in rows:
        across = SIZE // wide
        for n, name in enumerate(names):
            placed[name] = (n % across * wide, y + n // across * tall, wide, tall)
        y += -(-len(names) // across) * tall
    assert y <= SIZE, f'the panels take {y} rows'
    return placed


def build(what, name):
    """One of them, with all there is to it: its shape, and how wide, deep and high its photograph is."""
    p, dice = shapes.Part('model'), random.Random(name)
    if what == 'crate':
        import arena
        color, kind = name.rsplit(' ', 1)
        props.crate(p, arena.COLORS[color], kind, size=2.5, dice=dice, tall=2.5 * 0.74)
        return p, (2.5, 2.5, 2.5 * 0.74)
    props.barrier(p, length=LENGTH, kind=name.split(' ')[0], dice=dice)
    return p, (LENGTH, 0.55, HEIGHT + 0.03)


def photographs(places, folder):
    """Take them all. Each is a file named after its place."""
    scene = stage.reset(16)
    sets = stage.collection('set')
    lamp = stage.sun(sets)
    stage.pens(scene.view_layers[0], sets, stage.collection('nothing'))
    scene.view_layers[0].freestyle_settings.as_render_pass = False
    scene.render.film_transparent = True
    scene.render.use_compositing = False
    materials = look.all_materials()
    eye = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    eye.data.type, eye.data.clip_end = 'ORTHO', 100
    scene.collection.objects.link(eye)
    scene.camera = eye
    for (what, name, side), (x, y, wide, tall) in places.items():
        p, (across, deep, high) = build(what, name)
        obj = p.finish(sets, materials)
        if side == 'side':
            eye.location, eye.rotation_euler, frame, light = (0, -20, high / 2), (pi / 2, 0, 0), (across, high), (0.42, -0.80, 0.44)
        else:
            eye.location, eye.rotation_euler, frame, light = (0, 0, 20), (0, 0, 0), (across, deep), (0.42, 0.30, 0.86)
        lamp.rotation_euler = (-Vector(light)).to_track_quat('-Z', 'Y').to_euler()
        # The dots of a photograph are as wide as they are high only in the picture of a crate that is as high as most.
        scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = wide, tall, 100
        scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = 1, 1
        stretch = (frame[0] / wide) / (frame[1] / tall)
        if stretch >= 1:
            scene.render.pixel_aspect_x = stretch
        else:
            scene.render.pixel_aspect_y = 1 / stretch
        eye.data.sensor_fit, eye.data.ortho_scale = 'HORIZONTAL', frame[0]
        scene.render.filepath = os.path.join(folder, f'{x}-{y}.png')
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(obj)


def painted():
    """The picture with all of them, as rows of red, green and blue from 0 to 1, the lowest row first. It is kept in the temporary
    folder, as taking the photographs takes a while. This empties the scene when it has to take them."""
    sources = [open(module.__file__, encoding='utf-8').read() for module in (props, shapes, look)] + [open(__file__, encoding='utf-8').read(), repr(tiles())]
    path = os.path.join(tempfile.gettempdir(), f'jupiter-panels-{hashlib.md5("".join(sources).encode()).hexdigest()[:10]}.npy')
    if not os.path.exists(path):
        places = tiles()
        whole = np.empty((SIZE, SIZE, 3), np.float32)
        whole[:] = INK
        with tempfile.TemporaryDirectory(prefix='jupiter-panels-') as folder:
            photographs(places, folder)
            for (what, *_), (x, y, wide, tall) in places.items():
                image = bpy.data.images.load(os.path.join(folder, f'{x}-{y}.png'))
                image.colorspace_settings.name = 'Non-Color'
                dots = np.empty(wide * tall * 4, np.float32)
                image.pixels.foreach_get(dots)
                dots = dots.reshape(tall, wide, 4)
                photo = dots[..., :3] * dots[..., 3:] + np.array(INK) * (1 - dots[..., 3:])
                if what == 'crate':
                    photo[:PEN] = photo[-PEN:] = photo[:, :PEN] = photo[:, -PEN:] = INK
                whole[y:y + tall, x:x + wide] = photo
                bpy.data.images.remove(image)
        half = f'{path}.{os.getpid()}.npy'
        np.save(half, (whole * 255 + 0.5).astype(np.uint8))
        os.replace(half, path)
    return np.load(path).astype(np.float32) / 255


class Skins:
    """Hangs the photographs on plain shapes. `crate` and `barrier` give back what `Arena.put` calls to build one."""

    def __init__(self):
        self.places = tiles()

    def frame(self, *name):
        """A photograph in the picture: from (0, 0) to (1, 1) on it, to the same on the whole."""
        x, y, wide, tall = self.places[name]
        inset = 1.0                                                # a dot: what lies beside it must not shine through
        return lambda u, v: ((x + inset + u * (wide - 2 * inset)) / SIZE, (y + inset + v * (tall - 2 * inset)) / SIZE)

    def crate(self, name, size, tall):
        s, h = (size + RIM * size / 2.5) / 2, tall + 0.035
        side, top = self.frame('crate', name, 'side'), self.frame('crate', name, 'top')
        faces = [([(x1, y1, 0), (x2, y2, 0), (x2, y2, h), (x1, y1, h)], side) for x1, y1, x2, y2 in ((-s, -s, s, -s), (s, -s, s, s), (s, s, -s, s), (-s, s, -s, -s))]
        faces.append(([(-s, -s, h), (s, -s, h), (s, s, h), (-s, s, h)], top))
        square = [(0, 0), (1, 0), (1, 1), (0, 1)]
        return lambda p: p.dressed([(corners, [frame(*spot) for spot in square]) for corners, frame in faces])

    def barrier(self, kind, dice):
        name = kind + dice.choice(('', ' 2'))
        side, top = self.frame('barrier', name, 'side'), self.frame('barrier', name, 'top')
        half, edge = LENGTH / 2, [(-y, z) for y, z in props.PROFILE if y > 0]              # from the floor up, on the side to -y
        faces = []
        for turn in (1, -1):                                       # both long sides, each as the front one
            for (y1, z1), (y2, z2) in zip(edge, edge[1:]):
                faces.append(([(-half * turn, y1 * turn, z1), (half * turn, y1 * turn, z1), (half * turn, y2 * turn, z2), (-half * turn, y2 * turn, z2)],
                              [side(0, z1 / HEIGHT), side(1, z1 / HEIGHT), side(1, z2 / HEIGHT), side(0, z2 / HEIGHT)]))
            # An end: its picture is a part of the long side between the bands.
            profile = [(y * turn, z) for y, z in edge] + [(-y * turn, z) for y, z in reversed(edge)]
            faces.append(([(-half * turn, y, z) for y, z in profile], [side(0.5 + y * 0.22, z / HEIGHT) for y, z in profile]))
        (y, z) = edge[-1]
        faces.append(([(-half, y, z), (half, y, z), (half, -y, z), (-half, -y, z)], [top(0, 0), top(1, 0), top(1, 1), top(0, 1)]))
        return lambda p: p.dressed(faces)
