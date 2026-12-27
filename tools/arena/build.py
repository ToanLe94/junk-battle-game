"""Build an arena in Blender: render it from four sides, save the .blend, export the GLB for the game.

    blender --background --factory-startup --python tools/arena/build.py -- moon [options]

    --out DIR        where the .glb and .blend go (default: assets/arenas)
    --shots DIR      where the pictures go (default: the same place)
    --views a,b      what to render: front, left, back, right, and drive, the view from behind a car (default: all
                     five; "none" for no picture). The name of one thing in the arena gives a close look at it:
                     fridge, toaster-back, washer-left
    --size WxH       size of the pictures (default: 1344x756)
    --parts a,b      build only some of it, for a quick look: ground, fence, props, outside, sky
    --no-lines       no ink lines (much faster)
    --no-export      no .blend and no .glb
"""

import importlib
import math
import os
import sys
import time

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
sys.dont_write_bytecode = True   # no __pycache__ beside the scripts

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import kit  # noqa: E402
import pack  # noqa: E402

# Where the camera stands for each picture: degrees around the arena (0 looks north, as the game starts).
# "drive" is not one of the four sides: it looks at the arena from where a player's camera would be.
VIEWS = {'front': 0, 'left': 90, 'back': 180, 'right': 270, 'drive': None}


def options():
    words = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    root = os.path.dirname(os.path.dirname(here))
    found = dict(name=None, out=os.path.join(root, 'assets', 'arenas'), shots=None, views=list(VIEWS), size=(1344, 756), parts=None, lines=True, export=True)
    i = 0
    while i < len(words):
        word = words[i]
        if word in ('--out', '--shots', '--views', '--size', '--parts'):
            value = words[i + 1]
            i += 1
            if word == '--views':
                found['views'] = [] if value == 'none' else value.split(',')
            elif word == '--size':
                found['size'] = tuple(int(n) for n in value.split('x'))
            elif word == '--parts':
                found['parts'] = value.split(',')
            else:
                found[word[2:]] = os.path.abspath(value)
        elif word == '--no-lines':
            found['lines'] = False
        elif word == '--no-export':
            found['export'] = False
        else:
            found['name'] = word
        i += 1
    if not found['name']:
        raise SystemExit('Which arena? For example: build.py -- moon')
    found['shots'] = found['shots'] or found['out']
    return found


def triangles(objects):
    return sum(sum(len(f.vertices) - 2 for f in obj.data.polygons) for obj in objects if obj.type == 'MESH')


def close_up(name):
    """A camera in front of one thing, a little to its side and at about the height of a car's camera. `name` may end in
    -back, -left or -right for the other sides."""
    bpy.context.view_layer.update()                                    # nothing knows its place before this
    name, _, side = name.partition('-') if name not in bpy.data.objects else (name, '', '')
    obj = bpy.data.objects[name]
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    centre = sum(corners, Vector()) / 8
    size = max((c - centre).length for c in corners)
    ahead = obj.matrix_world.to_3x3() @ Vector((0, -1, 0))             # where its front looks
    # The camera's turn counts from the south, clockwise: see kit.camera.
    turn = math.degrees(math.atan2(-ahead.x, -ahead.y)) + {'': 28, 'back': 208, 'left': 118, 'right': -62}[side]
    return kit.camera(name, target=centre, turn=turn, rise=9, far=size * 3.1, lens=36)


def main():
    opt = options()
    started = time.time()
    arena = importlib.import_module(opt['name'])
    made = arena.build(opt['parts'])
    scene = bpy.context.scene
    print(f"[arena] built in {time.time() - started:.1f} s: {triangles(scene.objects):,} triangles in {len(scene.objects)} objects")
    for name in ('scenery', 'land', 'sky'):
        print(f"[arena]   {name}: {triangles(made[name].all_objects):,} triangles")

    if opt['lines'] and opt['views']:
        lines = kit.ink()
        lines.select_by_collection = True      # the land has no edges worth a line, and the sky none at all
        lines.collection = made['scenery']
    os.makedirs(opt['shots'], exist_ok=True)
    for view in opt['views']:
        began = time.time()
        if view == 'drive':
            cam = kit.camera(view, target=(-2.0, 2.0, 6.0), turn=-16.9, rise=-2.1, far=48.1, lens=24)
            if made['backdrop']:
                arena.aim_backdrop(made['backdrop'])       # the sky as it hangs in the game
        elif view not in VIEWS:
            cam = close_up(view)
            if made['backdrop']:
                arena.aim_backdrop(made['backdrop'])
        else:
            cam = kit.camera(view, target=(0, 0, 2.0), turn=VIEWS[view], rise=15.2, far=134, lens=36)
            bpy.context.view_layer.update()
            if made['backdrop']:
                made['backdrop'].matrix_world = cam.matrix_world.copy()   # and as the reference shows it: the same from every side
        path = os.path.join(opt['shots'], f"{opt['name']}-{view}.jpg")
        kit.render(path, cam, size=opt['size'])
        print(f"[arena] {view}: {path} in {time.time() - began:.1f} s")

    if opt['export']:
        os.makedirs(opt['out'], exist_ok=True)
        if made['backdrop']:
            arena.aim_backdrop(made['backdrop'])
        for image in bpy.data.images:
            if image.source == 'GENERATED' and not image.packed_file:
                image.pack()
        blend = os.path.join(opt['out'], f"{opt['name']}.blend")
        bpy.context.preferences.filepaths.save_version = 0      # no .blend1 beside it: the scripts can make it again
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        print(f"[arena] {blend}: {os.path.getsize(blend) / 1e6:.2f} MB")
        glb = os.path.join(opt['out'], f"{opt['name']}.glb")
        pack.write(glb, made, arena.layout(), arena.PICTURES)
        print(f"[arena] {glb}: {os.path.getsize(glb) / 1e6:.2f} MB")
    print(f"[arena] done in {time.time() - started:.1f} s")


main()
