"""Builds the big mixed arena and renders it, in Blender 5.3 or newer:

    blender --background --factory-startup --python tools/arena/mix/render.py -- side1 side2 side3 side4

It is the place in Mockup-References/Arena_3dEnvironment/Environment_Mix_Big made in three dimensions: Moon, Mars and ice on one
rock in space, cut apart by rivers of lava. These are pictures only; build.py makes the model for the game from the same numbers, which
stand in data/arenas.json and layout.py.

    side1 side2 side3 side4 drive top   which views (the first four are the cameras of the four references); `all` for all six
    --out FOLDER                        where the pictures go
    --percent 100                       how big, of 2688 x 1512 dots
    --samples 64                        how smooth the edges are
    --blend FILE                        also save the scene, with all six cameras in it: frame 1 is the first view, and so on
    --window x0,y0,x1,y1                only this part of the picture, in dots of a picture 2688 wide
    --no-lines                          without the ink, which takes most of the time
    --bare                              only ground, cliffs and lava

Sky, sun and dishes turn with the camera, as in the references: the frame of the timeline says how they stand.

The parts: layout.py (where everything stands), relief.py (how high the ground is), paint.py (what is painted on it), shell.py
(the ground), cliffs.py (edges, banks, lava), arena.py (puts things there), gear.py and nature.py (what those are), look.py (paint and light),
space.py and adrift.py (what hangs in space), stage.py (cameras, ink, darkroom), maps.py (paints the maps once and keeps them).
The toaster comes from the Moon arena (relics.py); shapes.py, nodes.py, sky.py from Jupiter; kit.py and earth.py from tools/arena.
"""

import argparse
import os
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)      # tools/arena
sys.path[:0] = [HERE, os.path.join(TOOLS, 'jupiter'), TOOLS]        # our own files first

import bpy
import numpy as np

import adrift
import arena
import cliffs
import kit
import layout
import look
import maps
import relief
import shell
import stage


def land(material, where):
    """The ground the cars drive on. The pen draws its edges, but not where it is ice."""
    spots, ways = shell.ground()
    _, first, corner = np.unique(np.round(spots * 1000).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    corner = corner.ravel()
    mesh = bpy.data.meshes.new('ground')
    mesh.from_pydata(spots[first].tolist(), [], corner.reshape(-1, 3).tolist())
    mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), bool))
    mesh.normals_split_custom_set_from_vertices(ways[first].tolist())
    ends, loops = np.empty(len(mesh.edges) * 2, np.int32), np.empty(len(mesh.loops), np.int32)
    mesh.edges.foreach_get('vertices', ends)
    mesh.loops.foreach_get('edge_index', loops)
    middle = spots[first][ends.reshape(-1, 2)].mean(1)
    cold = (relief.within(middle[:, 0], middle[:, 1], layout.ICE) > 0) & (relief.within(middle[:, 0], middle[:, 1], layout.MARS) < 0)
    mesh.attributes.new('freestyle_edge', 'BOOLEAN', 'EDGE').data.foreach_set('value', (np.bincount(loops, minlength=len(mesh.edges)) == 1) & ~cold)
    mesh.materials.append(material)
    where.objects.link(bpy.data.objects.new('ground', mesh))


def main():
    if bpy.app.version < (5, 3, 0):
        raise SystemExit(f'This needs Blender 5.3 or newer, not {bpy.app.version_string}: the darkroom is built with its nodes.')
    parser = argparse.ArgumentParser(prog='render.py')
    parser.add_argument('views', nargs='*', default=['side4'], help='side1 side2 side3 side4 drive top, or all')
    parser.add_argument('--out', default=os.path.join(HERE, '..', '..', '..', 'Mockup-References', 'Arena_3dEnvironment', 'Environment_Mix_Big_Blender'))
    parser.add_argument('--percent', type=int, default=100)
    parser.add_argument('--samples', type=int, default=64)
    parser.add_argument('--blend')
    parser.add_argument('--window')
    parser.add_argument('--no-lines', action='store_true')
    parser.add_argument('--bare', action='store_true')
    given = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    views = list(stage.VIEWS) if 'all' in given.views else given.views
    for name in views:
        if name not in stage.VIEWS:
            raise SystemExit(f'There is no view "{name}". There are: {", ".join(stage.VIEWS)}')

    began = time.time()
    painted, space, below = maps.kept()
    print(f'painted in {time.time() - began:.0f} s')
    scene = stage.reset(given.samples)
    sets, skies = stage.collection('set'), stage.collection('sky')
    whose = {name: stage.collection(name, sets) for name in ('ground', 'icy', 'rocky', 'stout', 'ways', 'slender', 'small', 'adrift', 'light')}
    relics, sides, sheet = arena.from_the_moon()
    materials = look.all_materials(kit.new_image('toaster', sheet))
    walls = dict(ice=materials[look.ICE], rock=materials[look.ROCK])
    land(look.ground(painted), whose['ground'])
    cliffs.cliffs(whose['icy'], whose['rocky'], walls)
    cliffs.banks(whose['icy'], whose['rocky'], walls)
    cliffs.lava(look.lava(), whose['light'])
    cliffs.falls(look.fall(), whose['light'])
    if not given.bare:
        arena.Arena(whose, materials, toaster=(relics, sides)).build()
    eyes = stage.cameras(stage.collection('cameras'))
    stage.sun(sets)
    rig = stage.frame_of_sky(skies, eyes)
    stage.backdrop(skies, rig, 'space', space, [name for name in stage.VIEWS if name != 'top'])
    stage.backdrop(skies, rig, 'below', below, ['top'])
    adrift.drift(rig, whose['adrift'], materials)
    stage.layers(sets, skies)
    stage.finish(whose, given.percent / 100, lines=not given.no_lines)
    render = scene.render
    render.resolution_percentage = given.percent
    faces = sum(len(o.data.polygons) for o in sets.all_objects if o.type == 'MESH')
    print(f'built in {time.time() - began:.0f} s: {len(sets.all_objects)} things, {faces} faces')

    if given.blend:
        scene.camera = eyes['side4']
        scene.frame_set(list(stage.VIEWS).index('side4') + 1)
        path = os.path.abspath(given.blend)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        render.filepath = '//mix-####'
        bpy.ops.wm.save_as_mainfile(filepath=path, compress=True, copy=True)
        print(f'saved {path}: {os.path.getsize(path) / 1e6:.0f} MB')

    if given.window:
        x0, y0, x1, y1 = (float(v) for v in given.window.split(','))
        render.use_border = render.use_crop_to_border = True
        render.border_min_x, render.border_max_x, render.border_min_y, render.border_max_y = x0 / 2688, x1 / 2688, 1 - y1 / 1512, 1 - y0 / 1512
    for name in views:
        began = time.time()
        scene.frame_set(list(stage.VIEWS).index(name) + 1)
        scene.camera = eyes[name]
        render.filepath = os.path.abspath(os.path.join(given.out, f'{name}.png'))
        bpy.ops.render.render(write_still=True)
        print(f'{name} in {time.time() - began:.0f} s: {render.filepath}')


main()
