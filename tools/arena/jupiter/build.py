"""Builds the model of the Jupiter arena for the game, in Blender 5.3 or newer:

    blender --background --factory-startup --python tools/arena/jupiter/build.py

    --out FOLDER      where jupiter.glb goes (default: assets/arenas)

It is the arena of render.py, made light: the same scripts build it from data/arenas.json with fewer faces, and what is small is
painted (panels.py, floors.py). What lies around it is a picture of the sky and some clouds (backdrop.py). The first time takes a
few minutes, for all these pictures; after that they come out of the temporary folder.

The file is the one of tools/arena/pack.py with a few meshes of its own. src/render/arenaToon.ts draws them:

ground    what cars drive on. The last byte of its colour says what it is made of (KINDS), its uv are metres along the deck
sheer     energy: a honeycomb (last byte 255, uv in metres), or a beam of light (0, the second uv goes from its foot to its top)
bolts     lightning, as ribbons: NORMAL is the way it runs, and COLOR_0 the side of the ribbon, how far along the bolt it is, how
          thick, and the number of the bolt
clouds    sheets that face the camera: POSITION is the middle, and _EXTRA the way from there to the corner in metres, how much
          haze lies over the cloud, and how light it is
outside   its last byte says where a thing dissolves into the clouds: so many eighths of a metre below zero it begins (0: nowhere)
"""

import argparse
import os
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]                       # our own files first, then tools/arena for kit.py and pack.py

import bpy
import numpy as np

import arena
import backdrop
import floors
import kit
import layout
import pack
import panels
import stage
from shapes import BEAM, DECK, DRESSED, FLAT, FLOOR, GLOW, GRATE, HEX, SOLID, STONE

QUALITY = dict(worn=90, steel=94, stains=92, grime=92, sky=90, clouds=88)          # of the pictures, as WebP
KINDS = {DECK: 0, GRATE: 1, FLAT: 2, FLOOR: 3}
THICKEST = 0.8                                                     # half of a bolt, in metres


def of(rows, keep):
    """Some of the faces: `keep` says yes or no for every corner."""
    return {name: column[keep] for name, column in rows.items()}


def bytes_(*columns):
    return np.round(np.clip(np.concatenate([c if c.ndim > 1 else c[:, None] for c in columns], axis=1), 0, 255)).astype(np.uint8)


def ground(file, objects):
    rows = pack.gather(objects, tuple(KINDS), ())
    kind = np.vectorize(KINDS.get)(rows['material'])
    # Every deck shows another piece of the same floor, turned another way.
    turns, shifts = np.zeros(len(objects)), np.zeros((len(objects), 2))
    for n, obj in enumerate(objects):
        if obj.name.startswith('deck.'):
            k = layout.DECKS.index(obj.name[5:]) + 1 if obj.name[5:] in layout.DECKS else 0
            turns[n], shifts[n] = 0.12 + 0.071 * k, (2.9 * k, 4.3 * k)
    c, s = np.cos(turns[rows['who']]), np.sin(turns[rows['who']])
    x, y = rows['own'][:, 0], rows['own'][:, 1]
    uv = np.stack([x * c - y * s, x * s + y * c], axis=1) + shifts[rows['who']]
    corners, low, size = pack.places(rows)
    file.mesh('ground', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(rows['normal'])), COLOR_0=bytes_(rows['color'] * 255, kind * 85), TEXCOORD_0=uv.astype(np.float32)), 0, low, size)


def sheer(file, objects):
    rows = pack.gather(objects, (HEX, BEAM), ())
    beam = rows['material'] == BEAM
    uv = np.where(beam[:, None], rows['own'][:, [0, 2]] * [0, 1], rows['own'][:, [0, 2]])
    corners, low, size = pack.places(rows)
    file.mesh('sheer', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(rows['normal'])), COLOR_0=bytes_(rows['color'] * 255, np.where(beam, 0, 255)), TEXCOORD_0=uv.astype(np.float32)), 0, low, size)


def bolts(file, all_):
    """Every line becomes a ribbon with two corners at each of its points."""
    spots, ways, colors = [], [], []
    for number, lines in enumerate(all_):
        for points, sizes in lines:
            points = np.array([tuple(p) for p in points])
            way = np.gradient(points, axis=0)
            way /= np.linalg.norm(way, axis=1, keepdims=True)
            along = np.linspace(0, 255, len(points))
            for i in range(len(points) - 1):
                for j, side in ((i, 0), (i, 255), (i + 1, 255), (i, 0), (i + 1, 255), (i + 1, 0)):
                    spots.append(points[j])
                    ways.append(way[j])
                    colors.append((side, along[j], sizes[j] / THICKEST * 255, number))
    corners, low, size = pack.places(dict(position=np.array(spots)))
    file.mesh('bolts', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(np.array(ways))), COLOR_0=bytes_(np.array(colors))), 0, low, size)


def dome(file):
    """The sky as a ball around everything, of which only the directions count."""
    spots, uv = [], []
    rows = [-90, backdrop.ROWS[0][0], -16.5, -8, -1, 6, 13, 20, 30, 40, 50, backdrop.ROWS[-1][0], 90]
    columns = 24                                                   # of each half
    for east in (0, 1):
        for i in range(columns):
            for low, high in zip(rows, rows[1:]):
                corner = lambda k, up: (((i + k) / columns + east - 1) * 180, up, backdrop.place(east, (i + k) / columns, up))
                a, b, c, d = corner(0, low), corner(1, low), corner(1, high), corner(0, high)
                for bearing, up, at in ((a, b, c) if high == 90 else (a, c, d) if low == -90 else (a, b, c, a, c, d)):
                    t, e = np.radians(bearing), np.radians(up)
                    spots.append((np.sin(t) * np.cos(e), np.cos(t) * np.cos(e), np.sin(e)))
                    uv.append(at)
    file.mesh('dome', dict(POSITION=pack.game_axes(np.array(spots)).astype(np.float32), TEXCOORD_0=np.round(np.array(uv) * 65535).astype(np.uint16)))


def clouds(file):
    """The clouds nearby, each a sheet around its middle."""
    spots, extra, uv = [], [], []
    frames = backdrop.frames(backdrop.clouds.kept())
    wide, tall = backdrop.SHEET
    for cloud in backdrop.nearby():
        left, right, low, high = frames[cloud['kind']]
        x0, y0 = backdrop.tile(cloud['kind'])
        s, up = cloud['size'], cloud['size'] * cloud['flat'] / backdrop.FLAT
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 0), (1, 1), (0, 1)):
            spots.append(cloud['at'])
            extra.append(((left + u * (right - left)) * s, (low + v * (high - low)) * up, 0.75 * cloud['dim'], 1 + 1.4 * cloud['bias']))
            uv.append(((x0 + 1 + u * (backdrop.TILE[0] - 2)) / wide, 1 - (y0 + 1 + v * (backdrop.TILE[1] - 2)) / tall))
    corners, low, size = pack.places(dict(position=np.array(spots)))
    file.mesh('clouds', dict(POSITION=corners, _EXTRA=np.array(extra, np.float32), TEXCOORD_0=np.round(np.array(uv) * 65535).astype(np.uint16)), 0, low, size)


def picture(name, dots):
    """Dots from 0 to 1, the lowest row first, as a picture that `pack` can write."""
    image = kit.new_image(name, dots[..., :3])
    if dots.shape[2] == 4:
        bpy.data.images.remove(image)
        image = bpy.data.images.new(name, dots.shape[1], dots.shape[0], alpha=True)
        image.alpha_mode = 'CHANNEL_PACKED'                        # the colours under what is clear stay as they are
        image.pixels.foreach_set(dots.ravel())
        image.update()
    return image


def main():
    parser = argparse.ArgumentParser(prog='build.py')
    parser.add_argument('--out', default=os.path.join(HERE, '..', '..', '..', 'assets', 'arenas'))
    given = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if bpy.app.version < (5, 3, 0):
        raise SystemExit(f'This needs Blender 5.3 or newer, not {bpy.app.version_string}.')
    began = time.time()
    # Pictures first: taking them empties the scene.
    pictures = dict(worn=panels.painted(), steel=floors.steel(), stains=floors.stains(), grime=floors.grime(), sky=backdrop.sky_picture(), clouds=backdrop.cloud_picture())
    print(f'[arena] pictures in {time.time() - began:.1f} s')
    stage.reset()
    scenery = stage.collection('scenery')
    built = arena.Arena(scenery, scenery, scenery, scenery, [bpy.data.materials.new(f'{n}') for n in range(11)], light=True, skins=panels.Skins()).build()
    bpy.context.view_layer.update()
    objects = list(scenery.objects)
    print(f'[arena] {built.triangles:,} triangles in {len(objects)} objects, {len(built.bolts)} bolts')

    file = pack.File()
    inside, outside = ([obj for obj in objects if (obj['thing'] > 0) == yes] for yes in (True, False))
    pack.solid(file, 'things', pack.gather(inside, (SOLID, GLOW), (SOLID,)))
    pack.solid(file, 'relics', pack.gather(inside, (DRESSED,), (DRESSED,)), painted=True)
    rows = pack.gather(outside, (SOLID, GLOW, STONE), (SOLID, STONE))
    fades = np.array([0 if obj.name.startswith('deck.') else min(255, round(obj.color[0] * 8)) for obj in outside])
    rows['thing'] = fades[rows['who']].astype(np.uint8)
    pack.solid(file, 'outside', rows)
    ground(file, objects)
    sheer(file, objects)
    bolts(file, built.bolts)
    clouds(file)
    dome(file)
    for name, dots in pictures.items():
        picture(name, dots)
        file.picture(name, QUALITY[name])
    file.list['asset']['extras'] = dict(layout=layout.shown())
    path = os.path.abspath(os.path.join(given.out, 'jupiter.glb'))
    file.save(path)
    print(f'[arena] {path}: {os.path.getsize(path) / 1e6:.2f} MB, in {time.time() - began:.1f} s')


main()
