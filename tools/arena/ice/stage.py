"""The scene around the ice: the cameras, the sun that stands still, and space behind it all. The file itself, the pen and the darkroom are
those of the lava island (tools/arena/mix/stage.py)."""

from math import pi, radians

import bpy
import numpy as np

import heaven
import kit
import layout
from borrow import mix
from look import SUN
from nodes import Graph, lin

_mix = mix('stage')
VIEWS = _mix.VIEWS = layout.CAMERAS
reset, collection, cameras, layers = _mix.reset, _mix.collection, _mix.cameras, _mix.layers
FAR = 3000.0                                             # how far away space hangs


def pens(whose):
    """What the pens of the lava island draw here: it has things adrift, we have a fence."""
    return {**whose, 'adrift': whose['fence']}


def finish(whose, scale=1.0, lines=True, **more):
    tree = _mix.finish(pens(whose), scale, lines, **more)
    if lines:
        for lines_ in bpy.context.scene.view_layers['set'].freestyle_settings.linesets:
            style = lines_.linestyle
            if lines_.name in ('rims', 'rock', 'rock edges', 'ice'):                             # on ice it is a blue one
                style.color = lin('#12304c')[:3]
            if lines_.name.startswith('adrift'):                                                 # posts and rails get the pens of other things
                style.thickness = 1.9 if lines_.name == 'adrift' else 0.85
                thinner = style.thickness_modifiers.new('far', 'DISTANCE_FROM_CAMERA')
                thinner.blend, thinner.influence = 'MULTIPLY', 1.0
                thinner.range_min, thinner.range_max = 70, 230
            style.thickness *= 1.35 if lines_.name != 'ice' else 1.6                             # the cameras stand farther away, and the lines of the picture stay strong
            for thinner in style.thickness_modifiers:
                thinner.value_min, thinner.value_max = 1.0, 0.55
    return tree


def sun(where):
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = pi                                    # a white floor that looks straight at it comes out as 1
    light.angle = radians(0.4)
    light.use_shadow = True
    obj = bpy.data.objects.new('sun', light)
    where.objects.link(obj)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = (-SUN).to_track_quat('-Z', 'Y')
    return obj


# --- space ---

def shining(name, image=None, clear=False):
    """Something that shines by itself: with a picture, or with the colours of its corners. `clear`: one sees through where that says so."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    g = Graph(material.node_tree)
    if image:
        paint = g.add('ShaderNodeTexImage', {'Vector': g.out(g.add('ShaderNodeUVMap', uv_map='UVMap'))}, image=image, interpolation='Linear')
        color, cover = g.out(paint), g.out(paint, 'Alpha')
    else:
        color, cover = g.attribute('Col', 'Color'), g.attribute('solid')
    shine = g.out(g.add('ShaderNodeEmission', {'Color': color}))
    if clear:
        shine = g.out(g.add('ShaderNodeMixShader', {0: cover, 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: shine}))
        material.surface_render_method = 'BLENDED'
    g.add('ShaderNodeOutputMaterial', {'Surface': shine})
    return material


def hung(name, spots, material, where, rig, uv=None, colors=None, far=FAR):
    """Triangles in the directions `spots`, three rows each."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata((np.asarray(spots) * far).tolist(), [], np.arange(len(spots)).reshape(-1, 3).tolist())
    if uv is not None:
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.stack([uv[:, 0], 1 - uv[:, 1]], 1).astype(np.float32).ravel())
    if colors is not None:
        paint = np.array([kit.lin(tuple(c[:3])) for c in colors], np.float32)
        mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', paint.ravel())
        mesh.attributes.new('solid', 'FLOAT', 'CORNER').data.foreach_set('value', np.asarray(colors)[:, 3].astype(np.float32))
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.parent = rig
    where.objects.link(obj)
    return obj


def picture(name, dots):
    """Dots from 0 to 1, the lowest row first, as a picture. The colours under what is clear stay as they are."""
    if dots.shape[2] == 3:
        return kit.new_image(name, dots)
    image = bpy.data.images.new(name, dots.shape[1], dots.shape[0], alpha=True)
    image.alpha_mode = 'CHANNEL_PACKED'
    image.pixels.foreach_set(dots.astype(np.float32).ravel())
    image.update()
    image.pack()
    return image


def dome(columns=32):
    """The night as a ball: directions, and places in its picture from the upper left corner."""
    spots, uv = [], []
    rows = [-90, -40, -12, -4, 0, 6, 14, 24, 40, 60, 90]
    for i in range(columns):
        for low, high in zip(rows, rows[1:]):
            a, b, c, d = (((i + k) / columns, up) for k, up in ((0, low), (1, low), (1, high), (0, high)))
            for across, up in ((a, b, c) if high == 90 else (a, c, d) if low == -90 else (a, b, c, a, c, d)):
                spots.append(heaven.axes(across * 360 - 180, up)[0])
                uv.append((across, 0.5 - up / 180))
    return np.array(spots), np.array(uv)


def space(where, eyes, painted):
    """Night, stars and planets. They go along with the camera of the frame, so that they seem to be out of reach."""
    rig = bpy.data.objects.new('space', None)
    where.objects.link(rig)
    for n, eye in enumerate(eyes.values()):
        rig.location = eye.location
        rig.keyframe_insert('location', frame=n + 1)
    spots, uv = dome()
    hung('night', spots, shining('night', picture('night', painted['night'])), where, rig, uv)
    spots, colors = heaven.stars()
    hung('stars', spots, shining('stars', clear=True), where, rig, colors=colors, far=FAR * 0.9)
    spots, uv = heaven.sheets(heaven.IN_PICTURES)
    hung('planets', spots, shining('planets', picture('planets', painted['planets']), clear=True), where, rig, uv, far=FAR * 0.8)
    return rig
