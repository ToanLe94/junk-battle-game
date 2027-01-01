"""Builds the model of the big mixed arena for the game, in Blender 5.3 or newer:

    blender --background --factory-startup --python tools/arena/mix/build.py

    --out FOLDER      where mix.glb goes (default: assets/arenas)

It is the arena of render.py, made light: things come from the same scripts with fewer faces, the rock and the lava from shell.py,
space from heaven.py, and the ground is a picture taken from above. The first time takes about a minute, for all the pictures; after
that they come out of the temporary folder.

The file is the one of tools/arena/pack.py with a few meshes of its own. src/render/arenaToon.ts and lavaToon.ts draw them:

stone     everything that nature carved, down to the rocks adrift in space. The first of its uv says how far a corner is from an edge
          that catches light (1: Skin.REACH metres), the second how much the lava below heats it
ground    COLOR_0 is what the shade there multiplies colours with, and how much light of the lava falls on it
lava      NORMAL is the way it runs, COLOR_0 four numbers (shell.lava), and its uv are metres on a fall
dome      the night around everything. stars and planets hang before it; of all three only the directions count
"""

import argparse
import hashlib
import os
import sys
import tempfile
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)      # tools/arena
sys.path[:0] = [HERE, os.path.join(TOOLS, 'jupiter'), TOOLS]        # our own files first

import bpy
import numpy as np

import arena
import cliffs
import floors
import heaven
import kit
import layout
import look
import maps
import pack
import relief
import shell
import stage
from sky import step

ACROSS = 156.0                     # metres that the picture of the ground covers, around the middle of the arena
DOTS = 3072
QUALITY = dict(ground=86, dust=90, crust=92, grime=92, worn=86, sky=84, planets=90)          # of the pictures, as WebP
PLAIN = tuple(n for n in range(19) if n not in (look.DRESSED, look.SHEER, look.BEAM, look.SMOKE, look.FLAME))
# What the shade leaves of a colour on snow and ice, on sand, and on the dust of the Moon.
SHADES = dict(ice=(0.520, 0.640, 0.800), mars=(0.555, 0.500, 0.545), moon=(0.500, 0.520, 0.600))


def bytes_(*columns):
    return np.round(np.clip(np.concatenate([c if c.ndim > 1 else c[:, None] for c in columns], axis=1), 0, 255)).astype(np.uint8)


# --- pictures ---

def kept(name, sources, paint):
    """What `paint` makes, from the temporary folder if these scripts have made it before."""
    mark = hashlib.md5(b''.join(open(os.path.join(HERE, path), 'rb').read() for path in sources)).hexdigest()[:10]
    path = os.path.join(tempfile.gettempdir(), f'mix-game-{name}-{mark}.npz')
    if not os.path.exists(path):
        np.savez(f'{path}.{os.getpid()}.npz', dots=(paint() * 255 + 0.5).astype(np.uint8))
        os.replace(f'{path}.{os.getpid()}.npz', path)
    with np.load(path) as data:
        return data['dots'].astype(np.float32) / 255


def from_above(painted, corners, ways):
    """The colours of the ground without any light on them, the lowest row first."""
    scene = stage.reset(samples=12)
    material, where = look.ground(painted, bare=True), stage.collection('land')
    side = ACROSS
    for name, verts, faces in (('land', corners.tolist(), np.arange(len(corners)).reshape(-1, 3).tolist()),
                               ('below', [(-side, -side, -9), (side, -side, -9), (side, side, -9), (-side, side, -9)], [(0, 1, 2, 3)])):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        if name == 'land':
            mesh.polygons.foreach_set('use_smooth', np.ones(len(faces), bool))
            mesh.normals_split_custom_set([tuple(v) for v in ways])
        mesh.materials.append(material)
        where.objects.link(bpy.data.objects.new(name, mesh))
    eye = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    eye.data.type, eye.data.ortho_scale, eye.location = 'ORTHO', ACROSS, (0, 0, 100)
    where.objects.link(eye)
    scene.camera = eye
    scene.render.resolution_x = scene.render.resolution_y = DOTS
    scene.render.filepath = os.path.join(tempfile.gettempdir(), f'mix-ground-{os.getpid()}.png')
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(scene.render.filepath)
    dots = np.empty(DOTS * DOTS * 4, np.float32)
    image.pixels.foreach_get(dots)
    bpy.data.images.remove(image)
    os.remove(scene.render.filepath)
    return dots.reshape(DOTS, DOTS, 4)[..., :3]


def grounded(dots):
    """Darker where something stands on it, so that nothing seems to float."""
    metres = (np.arange(DOTS, dtype=np.float32) + 0.5) / DOTS * ACROSS - ACROSS / 2
    dark = np.zeros((DOTS, DOTS), np.float32)
    for thing in layout.THINGS:
        for shape in layout.SHAPES[thing['look']]:
            if shape['kind'] in ('bridge', 'ramp', 'deck') or thing.get('y', 0) + shape.get('lift', 0) > 0.6:
                continue
            size, turn = thing.get('size', 1), np.radians(thing.get('yaw', 0))
            c, s = np.cos(turn), np.sin(turn)
            sx, sz = shape.get('x', 0) * size, shape.get('z', 0) * size
            x0, y0 = thing['x'] + sx * c + sz * s, thing['z'] - sx * s + sz * c
            wide = thing.get('wide', shape.get('width', 0) * size) / 2
            long, r = shape.get('length', 0) * size / 2, shape.get('radius', 0) * size
            reach = max(wide, long, r) * 1.5 + 2.5
            i, j = (slice(max(0, int((at - reach + ACROSS / 2) / ACROSS * DOTS)), int((at + reach + ACROSS / 2) / ACROSS * DOTS) + 1) for at in (x0, y0))
            dx, dy = np.meshgrid(metres[i] - x0, metres[j] - y0)
            if r:
                far = np.hypot(dx, dy) - r
            else:
                more = turn + np.radians(shape.get('yaw', 0))
                u, v = dx * np.cos(more) - dy * np.sin(more), dx * np.sin(more) + dy * np.cos(more)
                a, b = np.abs(u) - wide, np.abs(v) - long
                far = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0)
            near = 0.42 * step(0.22, 0.05, far) + 0.24 * step(1.3, 0.1, far)
            np.maximum(dark[j, i], near, out=dark[j, i])
    return dots * (1 - dark[..., None] * np.array((1.0, 0.92, 0.82), np.float32))


def dust(size=1024):
    """Grain that is too fine for the picture of the ground, on a tile of 12 metres: half grey changes nothing."""
    u, v = floors.spread(size, size)
    shade = 1 + 0.045 * step(0.10, 0.16, floors.layers(u, v, (7, 9), 11, 4, 0.62)) - 0.055 * step(-0.12, -0.18, floors.layers(u, v, (9, 7), 21, 4, 0.62))
    shade *= 1 - 0.10 * floors.marks(floors.layers(u, v, (18, 44), 31, 3, 0.6), 0.035) + 0.08 * floors.marks(floors.layers(u, v, (20, 38), 41, 3, 0.6), 0.030)
    shade *= 1 - 0.20 * floors.marks(floors.layers(u, v, (52, 60), 51, 2, 0.5), 0.010) + 0.16 * floors.marks(floors.layers(u, v, (60, 52), 61, 2, 0.5), 0.008)
    return np.clip(np.repeat(shade[..., None], 3, 2) / 2, 0, 1).astype(np.float32)


def crust(size=512, cells=8):
    """The plates that swim in the lava, on a tile that repeats: 0 is the middle of a bright vein, more is thicker crust (look.molten has
    the same). Rivers and falls both take it from here, and the colours are in src/render/lavaToon.ts."""
    dice = np.random.default_rng(4)
    spots, lucky = (dice.random((cells, cells, 2)) * 0.9 + 0.05).astype(np.float32), dice.random((cells, cells)).astype(np.float32)
    u, v = floors.spread(size, size)
    x, y = ((at + 0.045 * floors.layers(u, v, (12, 12), seed, 2, 0.5)) * cells for at, seed in ((u, 71), (v, 81)))
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    first, second, luck = np.full(u.shape, 9.0, np.float32), np.full(u.shape, 9.0, np.float32), np.zeros(u.shape, np.float32)
    for di in range(-2, 3):
        for dj in range(-2, 3):
            a, b = (i + di) % cells, (j + dj) % cells
            far = np.hypot(i + di + spots[b, a, 0] - x, j + dj + spots[b, a, 1] - y)
            nearer = far < first
            second = np.where(nearer, first, np.minimum(second, far))
            luck, first = np.where(nearer, lucky[b, a], luck), np.where(nearer, far, first)
    gap = second - first
    thick = gap + (luck - 0.5) * 0.36 * step(0.02, 0.30, gap) + 0.09 * floors.layers(u, v, (32, 32), 91, 2, 0.6) + 0.15
    return np.repeat(np.clip(thick / 1.2, 0, 1)[..., None], 3, 2).astype(np.float32)


def picture(name, dots):
    """Dots from 0 to 1, the lowest row first, as a picture that `pack` can write."""
    if dots.shape[2] == 3:
        return kit.new_image(name, dots)
    image = bpy.data.images.new(name, dots.shape[1], dots.shape[0], alpha=True)
    image.alpha_mode = 'CHANNEL_PACKED'                            # the colours under what is clear stay as they are
    image.pixels.foreach_set(dots.ravel())
    image.update()
    return image


# --- meshes ---

def ground(file, spots, ways):
    x, y = spots[:, 0], spots[:, 1]
    red = relief.smooth(-0.8, 0.8, relief.within(x, y, layout.MARS))[:, None]
    cold = relief.smooth(-1.2, 1.2, relief.within(x, y, layout.ICE))[:, None]
    shade = np.array(SHADES['moon']) * (1 - cold) + np.array(SHADES['ice']) * cold
    shade = shade * (1 - red) + np.array(SHADES['mars']) * red
    warm = 0.7 * relief.smooth(3.6, 0.0, relief.to_banks(x, y))
    corners, low, size = pack.places(dict(position=spots))
    file.mesh('ground', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(ways)), COLOR_0=bytes_(shade * 255, warm * 255)), 0, low, size)


def lava(file):
    spots, ways, marks, uv = shell.lava()
    corners, low, size = pack.places(dict(position=spots))
    file.mesh('lava', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(ways)), COLOR_0=bytes_(marks * 255), TEXCOORD_0=uv.astype(np.float32)), 0, low, size)


def dome(file):
    spots, uv = [], []
    rows, columns = [-90, -60, -40, -24, -12, 0, 12, 24, 40, 60, 90], 32
    for i in range(columns):
        for low, high in zip(rows, rows[1:]):
            a, b, c, d = (((i + k) / columns, up) for k, up in ((0, low), (1, low), (1, high), (0, high)))
            for across, up in ((a, b, c) if high == 90 else (a, c, d) if low == -90 else (a, b, c, a, c, d)):
                spots.append(heaven.axes(across * 360 - 180, up)[0])
                uv.append((across, 0.5 - up / 180))
    file.mesh('dome', dict(POSITION=pack.game_axes(np.array(spots)).astype(np.float32), TEXCOORD_0=np.round(np.array(uv) * 65535).astype(np.uint16)))


def sky(file):
    dome(file)
    spots, colors = heaven.stars()
    file.mesh('sky', dict(POSITION=pack.game_axes(spots).astype(np.float32), COLOR_0=bytes_(colors * 255)))
    spots, uv = heaven.sheets()
    file.mesh('planets', dict(POSITION=pack.game_axes(spots).astype(np.float32), TEXCOORD_0=np.round(uv * 65535).astype(np.uint16)))


def main():
    parser = argparse.ArgumentParser(prog='build.py')
    parser.add_argument('--out', default=os.path.join(HERE, '..', '..', '..', 'assets', 'arenas'))
    given = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if bpy.app.version < (5, 3, 0):
        raise SystemExit(f'This needs Blender 5.3 or newer, not {bpy.app.version_string}.')
    began = time.time()
    # Pictures first: taking them empties the scene.
    relics, sides, sheet = arena.from_the_moon()
    land, ways = shell.ground()
    above = kept('ground', ['build.py', 'shell.py', 'look.py', 'paint.py', 'relief.py', 'layout.py', '../../../data/arenas.json'], lambda: from_above(maps.kept()[0], land, ways))
    heavens = ['heaven.py', 'space.py', '../jupiter/sky.py', '../earth.py']
    pictures = dict(ground=grounded(above), dust=dust(), crust=crust(), grime=floors.grime(), worn=heaven.shrunk(sheet, 1024, 1024), sky=kept('night', heavens, heaven.night), planets=kept('planets', heavens, heaven.paintings))
    print(f'[arena] pictures in {time.time() - began:.1f} s')

    stage.reset()
    scenery = stage.collection('scenery')
    materials = [bpy.data.materials.new(f'{n}') for n in range(19)]
    built = arena.Arena(dict.fromkeys(('icy', 'rocky', 'stout', 'ways', 'slender', 'small', 'light'), scenery), materials, light=True, toaster=(relics, sides)).build()
    for name in ('columns', 'banks', 'mouths', 'adrift'):
        skin = cliffs.Skin(name, light=True)
        getattr(shell, name)(skin)
        obj = skin.finish(materials[0], scenery)
        obj['thing'], obj['stone'] = 0, True
    bpy.context.view_layer.update()
    objects = list(scenery.objects)
    print(f'[arena] {built.triangles:,} triangles of things, {len(objects)} objects')

    file = pack.File()
    carved, made = ([obj for obj in objects if bool(obj['stone']) == yes] for yes in (True, False))
    pack.solid(file, 'things', pack.gather(made, PLAIN, tuple(n for n in PLAIN if n not in (look.GLOW, look.FLAT))))
    pack.solid(file, 'relics', pack.gather(made, (look.DRESSED,), (look.DRESSED,)), painted=True)
    pack.solid(file, 'stone', pack.gather(carved, (0,), (0,)), painted=True)
    ground(file, land, ways)
    lava(file)
    sky(file)
    for name, dots in pictures.items():
        picture(name, dots)
        file.picture(name, QUALITY[name])
    file.list['asset']['extras'] = dict(layout=layout.shown(), ground=ACROSS)
    path = os.path.abspath(os.path.join(given.out, 'mix.glb'))
    file.save(path)
    print(f'[arena] {path}: {os.path.getsize(path) / 1e6:.2f} MB, in {time.time() - began:.1f} s')


if __name__ == '__main__':
    main()
