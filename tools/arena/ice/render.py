"""Builds the ice arena and renders it, in Blender 5.3 or newer:

    blender --background --factory-startup --python tools/arena/ice/render.py -- high sky

It is the place in Mockup-References/Arena_3dEnvironment/Environment_4 made in three dimensions. These are pictures only; build.py makes the
model for the game from the same numbers, which stand in data/arenas.json and layout.py.

    high sky drive pit top              which views (`high` is the camera of 4_4, `sky` looks at the horizon as 4_1 does); `all` for all five
    --out FOLDER                        where the pictures go
    --percent 100                       how big, of 2688 x 1512 dots
    --samples 64                        how smooth the edges are
    --blend FILE                        also save the scene, with all cameras in it: frame 1 is the first view, and so on
    --window x0,y0,x1,y1                only this part of the picture, in dots of a picture 2688 wide
    --no-lines                          without the ink, which takes most of the time
    --bare                              only the ground, the pits and the cliffs

The parts: layout.py (where everything lies), relief.py (how high the ground is), paint.py and maps.py (what is painted on it), shell.py (the
ground, the walls of the pits, the cliffs, the snowfield), arena.py (puts things there), things.py, ring.py and crystals.py (what those are),
look.py (paint and light), heaven.py (space), stage.py (cameras, sun, ink, darkroom). borrow.py fetches what comes from the lava island
(tools/arena/mix); shapes.py, nodes.py, sky.py are from Jupiter, kit.py from tools/arena.
"""

import argparse
import os
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)      # tools/arena
sys.path[:0] = [HERE, os.path.join(TOOLS, 'mix'), os.path.join(TOOLS, 'jupiter'), TOOLS]        # our own files first

import bpy
import numpy as np

import arena
import cliffs
import heaven
import layout
import look
import maps
import relief
import shell
import stage


def land(material, where):
    """The ground, smooth but for the pits. The pen draws the rims of those."""
    spots, ways = shell.ground()
    _, first, corner = np.unique(np.round(np.hstack([spots, ways]) * 1000).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    corner = corner.ravel()
    mesh = bpy.data.meshes.new('ground')
    mesh.from_pydata(spots[first].tolist(), [], corner.reshape(-1, 3).tolist())
    mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), bool))
    mesh.normals_split_custom_set_from_vertices(ways[first].tolist())
    ends, loops = np.empty(len(mesh.edges) * 2, np.int32), np.empty(len(mesh.loops), np.int32)
    mesh.edges.foreach_get('vertices', ends)
    mesh.loops.foreach_get('edge_index', loops)
    middle = spots[first][ends.reshape(-1, 2)].mean(1)
    rim = (np.bincount(loops, minlength=len(mesh.edges)) == 1) & (middle[:, 2] > -0.2) & (np.hypot(middle[:, 0], middle[:, 1]) < layout.RADIUS)
    rim &= ~np.any([relief.climb(s, middle[:, 0], middle[:, 1])[1] for s in layout.SLOPES], axis=0)
    mesh.attributes.new('freestyle_edge', 'BOOLEAN', 'EDGE').data.foreach_set('value', rim)
    mesh.materials.append(material)
    where.objects.link(bpy.data.objects.new('ground', mesh))


def carved(name, material, where):
    skin = cliffs.Skin(name)
    getattr(shell, name)(skin)
    return skin.finish(material, where)


def main():
    if bpy.app.version < (5, 3, 0):
        raise SystemExit(f'This needs Blender 5.3 or newer, not {bpy.app.version_string}: the darkroom is built with its nodes.')
    parser = argparse.ArgumentParser(prog='render.py')
    parser.add_argument('views', nargs='*', default=['high'], help=f'{" ".join(stage.VIEWS)}, or all')
    parser.add_argument('--out', default=os.path.join(HERE, '..', '..', '..', 'Mockup-References', 'Arena_3dEnvironment', 'Environment_4_Blender'))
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
    painted, above = maps.kept(), heaven.kept()
    print(f'painted in {time.time() - began:.0f} s')
    scene = stage.reset(given.samples)
    sets, skies = stage.collection('set'), stage.collection('sky')
    whose = {name: stage.collection(name, sets) for name in ('ground', 'icy', 'rocky', 'stout', 'ways', 'slender', 'small', 'fence', 'light')}
    materials = look.all_materials()
    land(look.ground(painted), whose['ground'])
    carved('pits', look.wall(), whose['rocky'])
    carved('cliff', look.wall(cliff=True), whose['icy'])
    carved('caps', materials[look.SNOW], whose['ground'])
    carved('snowfield', materials[look.SNOW], whose['ground'])
    carved('crumbs', materials[look.SNOW], whose['small'])
    if not given.bare:
        built = arena.Arena(whose, materials).build()
        built.sheets(materials[look.HEX])
        built.beams()
    eyes = stage.cameras(stage.collection('cameras'))
    stage.sun(sets)
    stage.space(skies, eyes, above)
    stage.layers(sets, skies)
    stage.finish(whose, given.percent / 100, lines=not given.no_lines)
    render = scene.render
    render.resolution_percentage = given.percent
    faces = sum(len(o.data.polygons) for o in sets.all_objects if o.type == 'MESH')
    print(f'built in {time.time() - began:.0f} s: {len(sets.all_objects)} things, {faces} faces')

    if given.blend:
        scene.camera = eyes['high']
        scene.frame_set(list(stage.VIEWS).index('high') + 1)
        path = os.path.abspath(given.blend)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        render.filepath = '//ice-####'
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
