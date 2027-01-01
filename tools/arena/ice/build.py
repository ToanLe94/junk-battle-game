"""Builds the model of the ice arena for the game, in Blender 5.3 or newer:

    blender --background --factory-startup --python tools/arena/ice/build.py

    --out FOLDER      where ice.glb goes (default: assets/arenas)

It is the arena of render.py, made light: things come from the same scripts with fewer faces, the walls of the pits and the cliffs from
shell.py, space from heaven.py, and the ground is a picture taken from above. The first time takes about a minute, for all the pictures;
after that they come out of the temporary folder.

The file is the one of tools/arena/pack.py with a few meshes of its own, as for the lava island (tools/arena/mix/build.py), from where the
pictures of the ground come too. src/render/arenaToon.ts and arenaAir.ts draw them:

stone     everything that nature made: crystals, the walls of the pits, the cliffs, and the snow as far as one sees. The first of its uv
          says how far a corner is from an edge that catches light (1: Skin.REACH metres), the second how clear it is (1: a crystal)
ground    COLOR_0 is what the shade there multiplies colours with
sheer     energy: a honeycomb (the last byte is 128 at its rim and 255 ring.FRAME metres in from there, uv in metres), or a beam of light (0,
          the second uv goes from its foot to its top)
dome      the night around everything. stars and planets hang before it; of all three only the directions count
"""

import argparse
import os
import sys
import time
from math import cos, radians, sin

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)      # tools/arena
sys.path[:0] = PATHS = [HERE, os.path.join(TOOLS, 'mix'), os.path.join(TOOLS, 'jupiter'), TOOLS]        # our own files first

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
import paint
import relief
import ring
import shell
import stage
from borrow import mix

_mix = mix('build')
sys.path[:] = PATHS + [path for path in sys.path if path not in PATHS]                                    # it puts its own files first
ACROSS = _mix.ACROSS = 136.0                    # metres that the picture of the ground covers, around the middle of the arena
QUALITY = dict(ground=87, dust=90, grime=90, sky=84, planets=90, gloss=80)                                        # of the pictures, as WebP
PLAIN = tuple(n for n in range(19) if n not in (look.DRESSED, look.SHEER, look.BEAM, look.SMOKE, look.FLAME))
SHADE = (0.385, 0.530, 0.690)                   # what the shade leaves of the colours of ice and snow
PAINTED_BY = [f'../ice/{name}.py' for name in ('build', 'shell', 'look', 'paint', 'relief', 'layout', 'maps')] + ['build.py', 'look.py', 'paint.py', 'relief.py', '../../../data/arenas.json']


def ground(file, spots, ways):
    corners, low, size = pack.places(dict(position=spots))
    shade = np.tile(np.array((*SHADE, 0.0)) * 255, (len(spots), 1))
    file.mesh('ground', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(ways)), COLOR_0=_mix.bytes_(shade)), 0, low, size)


def gloss(dots=1024):
    """Where the ice is slick, seen from above, the lowest row first: there the sky shines in it, which depends on where one looks from."""
    at = ((np.arange(dots, dtype=np.float32) + 0.5) / dots - 0.5) * ACROSS
    return np.repeat(relief.smooth(-0.10, 0.14, paint.to_slick(*np.meshgrid(at, at)))[..., None], 3, 2)


def sheer(file, beams):
    """The sheets of energy in the fence, and the light of the lamps in the air."""
    spots, ways, colors, uv = [], [], [], []
    for n, (x, y, yaw, wide, low, high, letter) in enumerate(ring.panes()):
        a, z = radians(yaw), relief.ground_at(x, y)
        corners, pieces = ring.sheet(wide, low, high)
        for piece in pieces:
            for i in (piece[k] for k in (0, 1, 2, 0, 2, 3)):
                along, up = corners[i]
                spots.append((x + along * cos(a), y - along * sin(a), z + up))
                ways.append((sin(a), cos(a), 0))
                colors.append((*(int(ring.COLORS[letter][k:k + 2], 16) for k in (1, 3, 5)), 128 if i < 4 else 255))
                uv.append((along + 7.3 * n, up))
    rows = pack.gather(beams, (look.BEAM,), ())
    light = np.concatenate([rows['color'] * 255, np.zeros((len(rows['own']), 1))], axis=1)
    corners, low, size = pack.places(dict(position=np.concatenate([np.array(spots), rows['position']])))
    file.mesh('sheer', dict(POSITION=corners, NORMAL=pack.small(pack.game_axes(np.concatenate([np.array(ways), rows['normal']]))), COLOR_0=_mix.bytes_(np.concatenate([np.array(colors, np.float32), light])),
                            TEXCOORD_0=np.concatenate([np.array(uv), rows['own'][:, [0, 2]] * [0, 1]]).astype(np.float32)), 0, low, size)


def sky(file):
    for name, (spots, uv) in (('dome', stage.dome()), ('planets', heaven.sheets())):
        file.mesh(name, dict(POSITION=pack.game_axes(spots).astype(np.float32), TEXCOORD_0=np.round(uv * 65535).astype(np.uint16)))
    spots, colors = heaven.stars()
    file.mesh('sky', dict(POSITION=pack.game_axes(spots).astype(np.float32), COLOR_0=_mix.bytes_(colors * 255)))


def main():
    parser = argparse.ArgumentParser(prog='build.py')
    parser.add_argument('--out', default=os.path.join(HERE, '..', '..', '..', 'assets', 'arenas'))
    given = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if bpy.app.version < (5, 3, 0):
        raise SystemExit(f'This needs Blender 5.3 or newer, not {bpy.app.version_string}.')
    began = time.time()
    # Pictures first: taking them empties the scene.
    land, ways = shell.ground()
    above = _mix.kept('ice-ground', PAINTED_BY, lambda: _mix.from_above(maps.kept(), land, ways))
    space = heaven.kept()
    pictures = dict(ground=_mix.grounded(above), dust=0.5 + 0.6 * (_mix.dust() - 0.5), grime=floors.grime(), sky=space['night'], planets=space['planets'], gloss=gloss())
    print(f'[arena] pictures in {time.time() - began:.1f} s')

    stage.reset()
    scenery, lights = stage.collection('scenery'), stage.collection('lights')
    materials = [bpy.data.materials.new(f'{n}') for n in range(19)]
    whose = dict.fromkeys(('ground', 'icy', 'rocky', 'stout', 'ways', 'slender', 'small', 'fence'), scenery)
    built = arena.Arena({**whose, 'light': lights}, materials, light=True).build()
    built.beams()
    for name in ('pits', 'crumbs', 'cliff', 'caps', 'snowfield'):
        skin = cliffs.Skin(name, light=True)
        getattr(shell, name)(skin)
        obj = skin.finish(materials[0], scenery)
        obj['thing'], obj['stone'] = 0, True
        print(f'[arena]   {name}: {len(skin.faces):,} triangles')
    bpy.context.view_layer.update()
    objects = list(scenery.objects)
    print(f'[arena] {built.triangles:,} triangles of things, {len(objects)} objects')
    print('[arena]   ' + ', '.join(f'{name} {cost:,}' for name, cost in sorted(built.costs.items(), key=lambda pair: -pair[1])))

    file = pack.File()
    carved, made = ([obj for obj in objects if bool(obj['stone']) == yes] for yes in (True, False))
    pack.solid(file, 'things', pack.gather(made, PLAIN, tuple(n for n in PLAIN if n not in (look.GLOW, look.FLAT))))
    pack.solid(file, 'stone', pack.gather(carved, tuple(range(19)), tuple(range(19))), painted=True)
    ground(file, land, ways)
    sheer(file, list(lights.objects))
    sky(file)
    for name, dots in pictures.items():
        _mix.picture(name, dots.astype(np.float32))
        file.picture(name, QUALITY[name])
    file.list['asset']['extras'] = dict(layout=layout.shown(), ground=ACROSS)
    path = os.path.abspath(os.path.join(given.out, 'ice.glb'))
    file.save(path)
    print(f'[arena] {path}: {os.path.getsize(path) / 1e6:.2f} MB, in {time.time() - began:.1f} s')


main()
