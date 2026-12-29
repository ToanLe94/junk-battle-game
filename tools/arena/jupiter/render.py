"""Builds the Jupiter arena and renders it, in Blender 5.3 or newer:

    blender --background --factory-startup --python tools/arena/jupiter/render.py -- front left back

It is the picture Mockup-References/Arena_3dEnvironment/Environment_5.png made in three dimensions: a hub with six decks
around it, floating in the clouds of Jupiter. These are pictures only: they show how the arena is meant to look. The model that
the game loads comes from build.py, which reads the same layout from data/arenas.json but leaves out what nobody sees from a car.

    front left back right drive top     which views (`front` is the camera of the reference); `all` for all six
    --out FOLDER                        where the pictures go
    --percent 100                       how big, of 2688 x 1512 dots
    --samples 64                        how smooth the edges are
    --blend FILE                        also save the scene, with all six cameras in it: frame 1 is the first view, and so on
    --window x0,y0,x1,y1                only this part of the picture, in dots of a picture 2688 wide
    --no-lines                          without the ink, which takes most of the time

The parts: layout.py (where everything stands), arena.py (puts it there), decks.py and props.py (what it is made of),
shapes.py (what those are made of), look.py (paint and light), clouds.py, sky.py, stage.py (cameras, ink, darkroom), nodes.py.
"""

import argparse
import os
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]                       # our own files first, then tools/arena for kit.py

import bpy

import arena
import clouds
import look
import sky
import stage


def main():
    if bpy.app.version < (5, 3, 0):
        raise SystemExit(f'This needs Blender 5.3 or newer, not {bpy.app.version_string}: the darkroom is built with its nodes.')
    parser = argparse.ArgumentParser(prog='render.py')
    parser.add_argument('views', nargs='*', default=['front'], help='front left back right drive top, or all')
    parser.add_argument('--out', default=os.path.join(HERE, '..', '..', '..', 'Mockup-References', 'Arena_3dEnvironment', 'Environment_5_Blender'))
    parser.add_argument('--percent', type=int, default=100)
    parser.add_argument('--samples', type=int, default=64)
    parser.add_argument('--blend')
    parser.add_argument('--window')
    parser.add_argument('--no-lines', action='store_true')
    given = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    views = list(stage.VIEWS) if 'all' in given.views else given.views
    for name in views:
        if name not in stage.VIEWS:
            raise SystemExit(f'There is no view "{name}". There are: {", ".join(stage.VIEWS)}')

    began = time.time()
    scene = stage.reset(given.samples)
    sets, skies, veil = (stage.collection(name) for name in ('set', 'sky', 'clouds'))
    stout, slender, distant = (stage.collection(name, sets) for name in ('stout', 'slender', 'distant'))
    stage.sun(sets)
    built = arena.Arena(stout, slender, distant, skies, look.all_materials()).build()
    air = clouds.Sky(veil, clouds.kept(), clouds.cloud_material())
    clouds.sea(air)
    clouds.heroes(air)
    stage.dome(skies, sky.painted())
    eyes = stage.cameras()
    stage.layers(sets, skies, veil)
    stage.finish(stout, distant, given.percent / 100, lines=not given.no_lines)
    render = scene.render
    render.resolution_x, render.resolution_y, render.resolution_percentage = 2688, 1512, given.percent
    print(f'built in {time.time() - began:.0f} s: {len(sets.all_objects)} things, {built.triangles} triangles, {air.count} clouds')

    if given.blend:
        # A file has all cameras in it, so nothing may hang before any of them.
        stage.clear_view(veil, eyes.values())
        scene.camera = eyes['front']
        scene.frame_set(1)
        path = os.path.abspath(given.blend)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        render.filepath = '//jupiter-####'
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
        stage.clear_view(veil, [eyes[name]], above=name == 'top')
        render.filepath = os.path.abspath(os.path.join(given.out, f'{name}.png'))
        bpy.ops.render.render(write_still=True)
        print(f'{name} in {time.time() - began:.0f} s: {render.filepath}')


main()
