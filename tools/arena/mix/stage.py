"""The scene around the map: the file, the sun, the cameras, the sky behind them, the pen, and how the finished picture is put together.

In the four pictures sky and sun stand still while the map turns: every camera sees the same Earth, the same sun, the same light
from the right. So both hang on the camera here. Every view has its own frame of the timeline, and they move with it.
"""

from math import pi, radians

import bpy
import numpy as np
from mathutils import Matrix, Vector

import layout
from look import SUN
from nodes import Graph, lin

WIDE, HIGH = 2688, 1512
LENS = layout.CAMERAS[list(layout.CAMERAS)[-1]][3]                        # places in the sky are given in dots of this picture
AWAY = 1500.0                                            # how far the sky hangs behind the camera's glass

# name: (place, bearing, degrees down, lens)
VIEWS = {**layout.CAMERAS, 'drive': ((-38.0, -42.0, 5.2), 38.0, 5.0, 24.0), 'top': ((2.3, 4.6, 196.0), 0.0, 90.0, 28.0)}


def reset(samples=32):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.eevee.taa_render_samples = samples
    scene.eevee.use_shadows = True
    scene.view_settings.view_transform = 'Standard'      # colours come out as they are written
    scene.view_settings.look = 'None'
    scene.unit_settings.system = 'METRIC'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.compositor_device = 'GPU'
    scene.render.resolution_x, scene.render.resolution_y = WIDE, HIGH
    world = bpy.data.worlds.new('dark')
    world.use_nodes = True
    g = Graph(world.node_tree)
    g.add('ShaderNodeOutputWorld', {'Surface': g.out(g.add('ShaderNodeBackground', {'Color': (0, 0, 0, 1), 'Strength': 0.0}))})
    scene.world = world
    return scene


def collection(name, parent=None):
    made = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(made)
    return made


# --- cameras, and what hangs on them ---

def cameras(where):
    """All of them, each bound to a frame of the timeline: frame 1 is the first view, 2 the second, and so on."""
    scene, made = bpy.context.scene, {}
    for n, (name, (at, bearing, down, lens)) in enumerate(VIEWS.items()):
        data = bpy.data.cameras.new(name)
        data.lens, data.sensor_width = lens, 36
        data.clip_start, data.clip_end = 0.5, 4000
        obj = bpy.data.objects.new(name, data)
        obj.location = at
        obj.rotation_euler = (radians(90 - down), 0, -radians(bearing))
        where.objects.link(obj)
        made[name] = obj
        scene.timeline_markers.new(name, frame=n + 1).camera = obj
    scene.frame_start, scene.frame_end = 1, len(made)
    return made


def sun(where):
    """The light, turned anew for every view so that it comes from the right."""
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = pi                                    # a white floor that looks straight at it comes out as 1
    light.angle = radians(0.4)
    light.use_shadow = True
    obj = bpy.data.objects.new('sun', light)
    where.objects.link(obj)
    obj.rotation_mode = 'QUATERNION'
    for n, (_, bearing, _, _) in enumerate(VIEWS.values()):
        way = Matrix.Rotation(-radians(bearing), 3, 'Z') @ SUN
        obj.rotation_quaternion = (-way).to_track_quat('-Z', 'Y')
        obj.keyframe_insert('rotation_quaternion', frame=n + 1)
    return obj


def frame_of_sky(where, eyes):
    """What everything in the sky hangs on: it follows the camera of the frame. In it a dot of the picture has a fixed place."""
    rig = bpy.data.objects.new('sky frame', None)
    rig.empty_display_size = 5
    where.objects.link(rig)
    rig.rotation_mode = 'QUATERNION'
    for n, eye in enumerate(eyes.values()):
        k = LENS / eye.data.lens
        rig.location, rig.rotation_quaternion, rig.scale = eye.location, eye.rotation_euler.to_quaternion(), (k, k, 1)
        for what in ('location', 'rotation_quaternion', 'scale'):
            rig.keyframe_insert(what, frame=n + 1)
    return rig


def spot(px, py, away=AWAY):
    """The place in the sky frame behind this dot of the picture, and how many metres a dot measures there."""
    dot = away * 36 / LENS / WIDE
    return Vector(((px - WIDE / 2) * dot, (HIGH / 2 - py) * dot, -away)), dot


def backdrop(where, rig, name, dots, views):
    """A painted sky (height x width x 3, first row at the bottom) that fills the picture in these views."""
    high, wide = dots.shape[:2]
    image = bpy.data.images.new(name, wide, high, alpha=False)
    rgba = np.ones((high, wide, 4), np.float32)
    rgba[..., :3] = dots
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    image.pack()
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    g = Graph(material.node_tree)
    paint = g.add('ShaderNodeTexImage', {'Vector': g.out(g.add('ShaderNodeUVMap', uv_map='UVMap'))}, image=image, interpolation='Linear')
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(g.add('ShaderNodeEmission', {'Color': g.out(paint)}))})
    mesh = bpy.data.meshes.new(name)
    dot = spot(0, 0)[1]
    x, y = WIDE / 2 * dot, HIGH / 2 * dot
    mesh.from_pydata([(-x, -y, -AWAY), (x, -y, -AWAY), (x, y, -AWAY), (-x, y, -AWAY)], [], [(0, 1, 2, 3)])
    layer = mesh.uv_layers.new(name='UVMap')
    for loop, uv in zip(layer.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = uv
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.parent = rig
    where.objects.link(obj)
    for n, view in enumerate(VIEWS):
        obj.hide_render = obj.hide_viewport = view not in views
        obj.keyframe_insert('hide_render', frame=n + 1)
        obj.keyframe_insert('hide_viewport', frame=n + 1)
    return obj


# --- ink ---

def pens(layer, whose):
    """Ink lines. `whose` are the collections: 'stout' things get a broad pen around them and a fine one inside, 'ways' a lighter pair of
    them, 'slender' and 'small' things a fine one only, what is 'adrift' in the sky a pair that does not get thinner, 'rocky' ones a pen at the edges that are marked, 'icy' ones a blue pen around them."""
    scene = bpy.context.scene
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = 'ABSOLUTE'
    scene.render.line_thickness = 1.0
    layer.use_freestyle = True
    settings = layer.freestyle_settings
    settings.crease_angle = radians(130)                 # bevels are left alone, corners are drawn
    settings.as_render_pass = True
    settings.use_culling = True
    for old in list(settings.linesets):                  # a new file comes with a set of lines that has no style, and fails
        settings.linesets.remove(old)
    around, inside, marked = ('external_contour', 'contour'), ('silhouette', 'border', 'crease'), ('edge_mark',)
    dark, blue = '#0d0f17', '#16344d'
    #    name, dots wide in a picture of 2688, which lines, whose, colour, how strong, and how it fades: metres from, to, what is left of it
    for name, width, kinds, group, color, strong, fade in (
            ('outline', 2.3, around, 'stout', dark, 1.0, (70, 230, 0.38)), ('edges', 1.15, inside, 'stout', dark, 0.85, (70, 220, 0.36)),
            ('thin things', 1.1, around, 'slender', dark, 0.85, (70, 220, 0.42)),
            ('rock', 2.0, around, 'rocky', dark, 0.95, (70, 230, 0.42)), ('rock edges', 1.15, marked, 'rocky', dark, 0.70, (70, 220, 0.40)),
            ('ice', 1.8, around, 'icy', blue, 0.95, (70, 230, 0.45)),
            ('ways', 1.8, around, 'ways', dark, 0.95, (70, 230, 0.42)), ('ways inside', 0.9, inside, 'ways', dark, 0.80, (70, 220, 0.40)),
            ('pebbles', 0.95, around, 'small', dark, 0.72, (70, 230, 0.55)), ('adrift', 2.2, around, 'adrift', '#080a12', 1.0, None), ('adrift edges', 0.9, inside + marked, 'adrift', '#0d0f17', 0.7, None),
            ('hills', 1.9, ('external_contour',), 'ground', '#141a2c', 0.85, (70, 230, 0.5)), ('rims', 1.5, marked, 'ground', '#1b1c26', 0.70, (70, 240, 0.5))):
        lines = settings.linesets.new(name)
        style = lines.linestyle or bpy.data.linestyles.new(name)
        lines.linestyle = style
        for kind in ('silhouette', 'border', 'crease', 'edge_mark', 'external_contour', 'contour', 'suggestive_contour', 'ridge_valley', 'material_boundary'):
            setattr(lines, f'select_{kind}', kind in kinds)
        lines.select_by_face_marks = group in ('stout', 'slender', 'ways', 'icy', 'rocky')
        lines.face_mark_negation = 'EXCLUSIVE'
        lines.face_mark_condition = 'BOTH' if group in ('icy', 'rocky') else 'ONE'      # faces that shine; or what cliffs hide in the ground
        lines.select_by_collection = True
        lines.collection = whose[group]
        style.color = lin(color)[:3]
        style.alpha = strong
        style.thickness = width
        style.thickness_position = 'CENTER'
        if not fade:
            continue
        thinner = style.thickness_modifiers.new('far', 'DISTANCE_FROM_CAMERA')
        thinner.blend, thinner.influence = 'MULTIPLY', 1.0
        thinner.range_min, thinner.range_max = fade[:2]
        thinner.value_min, thinner.value_max = 1.0, fade[2]


# --- layers, and putting them together ---

def layers(sets, skies):
    scene = bpy.context.scene
    first = scene.view_layers[0]
    first.name = 'set'
    paint = scene.view_layers.new('sky')
    for layer, hidden in ((first, skies), (paint, sets)):
        for child in layer.layer_collection.children:
            child.exclude = child.collection == hidden
    glow = first.aovs.add()
    glow.name, glow.type = 'Glow', 'COLOR'
    scene.render.film_transparent = True


def finish(whose, scale=1.0, lines=True, brush=2.6, raw=False):
    """The darkroom: a painter's brush over what was built, ink on it, the sky behind, and the light that spreads around lava and lamps."""
    scene = bpy.context.scene
    if lines:
        pens(scene.view_layers['set'], whose)
        scene.view_layers['sky'].use_freestyle = False
    tree = bpy.data.node_groups.new('darkroom', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')

    def node(kind, inputs=None, **props):
        made = tree.nodes.new(kind)
        for key, value in props.items():
            setattr(made, key, value)
        for key, value in (inputs or {}).items():
            socket = made.inputs[key]
            if isinstance(value, bpy.types.NodeSocket):
                tree.links.new(value, socket)
            elif value is not None:
                socket.default_value = value
        return made

    def blend(kind, much, a, b):
        made = node('ShaderNodeMix', data_type='RGBA', blend_type=kind)
        for socket, value in zip([s for s in made.inputs if s.enabled and s.type in ('RGBA', 'VALUE')], (much, a, b)):
            if isinstance(value, bpy.types.NodeSocket):
                tree.links.new(value, socket)
            else:
                socket.default_value = value
        return next(s for s in made.outputs if s.enabled and s.type == 'RGBA')

    def over(back, front):
        return node('CompositorNodeAlphaOver', {'Background': back, 'Foreground': front}).outputs[0]

    built, sky = (node('CompositorNodeRLayers', layer=name) for name in ('set', 'sky'))
    body = built.outputs['Image']
    if brush:
        body = node('CompositorNodeKuwahara', {'Image': body, 'Size': brush * scale, 'Uniformity': 2, 'Sharpness': 0.9, 'Type': 'Anisotropic'}).outputs[0]
        body = blend('MIX', 0.75, built.outputs['Image'], body)
    if lines:
        here = node('CompositorNodeDilateErode', {'Mask': built.outputs['Alpha'], 'Size': max(1, round(3 * scale))}).outputs[0]
        ink = node('CompositorNodeSetAlpha', {'Image': built.outputs['Freestyle'], 'Alpha': here, 'Type': 'Apply Mask'}).outputs[0]
        body = over(body, ink)
    whole = over(sky.outputs['Image'], body)
    for size, much in ((6, 0.38), (22, 0.40), (70, 0.33), (170, 0.20)):
        halo = node('CompositorNodeBlur', {'Image': built.outputs['Glow'], 'Size': (size * scale, size * scale)}).outputs[0]
        whole = blend('SCREEN', much, whole, halo)
    end = tree.nodes.new('NodeGroupOutput')
    tree.links.new(built.outputs['Image'] if raw else whole, end.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True
    return tree
