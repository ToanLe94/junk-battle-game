"""The scene around the arena: the file, the sun, the cameras, the pen, and how the finished picture is put together.

The picture is rendered in three layers. `set` is everything built, with ink lines; `sky` is the sky and the clouds, which go
through a painter's filter; `over` is the clouds once more with the set cut out of them, and says where a cloud drifts in
front of a deck.
"""

from math import cos, pi, radians, sin

import bpy

import layout
from look import SUN
from nodes import Graph, lin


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


def sun(where):
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = pi                                    # a white floor that looks straight at it comes out as 1
    light.angle = radians(0.4)
    light.use_shadow = True
    obj = bpy.data.objects.new('sun', light)
    obj.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
    where.objects.link(obj)
    return obj


def camera(name, at, bearing, down, lens=layout.CAMERA['lens'], where=None):
    """A camera at a place, looking along a bearing (degrees clockwise from north) and so many degrees down."""
    data = bpy.data.cameras.new(name)
    data.lens, data.sensor_width = lens, 36
    data.clip_start, data.clip_end = 0.5, 9000
    obj = bpy.data.objects.new(name, data)
    obj.location = at
    obj.rotation_euler = (radians(90 - down), 0, -radians(bearing))
    (where or bpy.context.scene.collection).objects.link(obj)
    return obj


def pens(layer, stout, distant, color='#1a110b'):
    """Ink lines: a broad pen around every thing and a fine one along the edges inside it, both finer with distance. Thin tubes
    get the fine pen only (they are not in `stout`), and what stands far off (`distant`) has pens of its own, or its lines
    would be gone. Lamps, light and stains get none. A picture at half size (resolution_percentage) gets lines half as wide by itself."""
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
    around, inside = ('external_contour', 'contour'), ('silhouette', 'border', 'crease')
    #    name, dots wide in a picture of 2688, which lines, whose, and how it fades: metres from, to, what is left of it
    for name, width, kinds, whose, only, fade in (
            ('outline', 2.5, around, stout, True, (45, 135, 0.34)), ('edges', 1.2, inside, distant, False, (45, 130, 0.36)),
            ('distant outline', 2.2, around, distant, True, None), ('distant edges', 1.2, inside, distant, True, None)):
        lines = settings.linesets.new(name)
        style = lines.linestyle or bpy.data.linestyles.new(name)
        lines.linestyle = style
        for kind in ('silhouette', 'border', 'crease', 'edge_mark', 'external_contour', 'contour', 'suggestive_contour', 'ridge_valley', 'material_boundary'):
            setattr(lines, f'select_{kind}', kind in kinds)
        lines.select_by_face_marks = True
        lines.face_mark_negation = 'EXCLUSIVE'
        lines.face_mark_condition = 'ONE'
        lines.select_by_collection = True
        lines.collection = whose
        lines.collection_negation = 'INCLUSIVE' if only else 'EXCLUSIVE'
        style.color = lin(color)[:3]
        style.thickness = width
        style.thickness_position = 'CENTER'
        if fade:
            thinner = style.thickness_modifiers.new('far', 'DISTANCE_FROM_CAMERA')
            thinner.blend, thinner.influence = 'MULTIPLY', 1.0
            thinner.range_min, thinner.range_max = fade[:2]
            thinner.value_min, thinner.value_max = 1.0, fade[2]
            paler = style.color_modifiers.new('air', 'DISTANCE_FROM_CAMERA')        # ink fades into the air as things do
            paler.blend, paler.influence = 'MIX', 1.0
            paler.range_min, paler.range_max = 70, 190
            for element, tone in zip(paler.color_ramp.elements, (color, '#6a4632')):
                element.color = lin(tone)


# --- where to look from ---

def _around(bearing, far=96, high=33, down=20.12):
    """A camera that stands around the arena as the one of the reference does, and looks at its middle along this bearing."""
    b = radians(bearing)
    return (-far * sin(b), -far * cos(b), high), bearing, down, layout.CAMERA['lens']


# name: (place, bearing, degrees down, lens). 'front' is the camera of the reference.
VIEWS = {
    'front': (layout.CAMERA['at'], 0.0, layout.CAMERA['down'], layout.CAMERA['lens']),
    'left': _around(78), 'back': _around(172), 'right': _around(-64),
    'drive': ((-11.2, -50.0, 6.2), 11.0, 8.0, 23.0),
    'top': ((0, -20, 172), 0.0, 84.6, 25.5),
}


def cameras():
    """All of them, each bound to a frame of the timeline: frame 1 is the first view, 2 the second, and so on."""
    scene, made = bpy.context.scene, {}
    where = collection('cameras')
    for n, (name, (at, bearing, down, lens)) in enumerate(VIEWS.items()):
        made[name] = camera(name, at, bearing, down, lens, where)
        scene.timeline_markers.new(name, frame=n + 1).camera = made[name]
    scene.frame_start, scene.frame_end = 1, len(made)
    return made


def clear_view(veil, eyes, above=False):
    """Take away the clouds that would hang right before one of these cameras. For a look from `above` those of the
    reference's own picture go too: they are heaps meant to be seen from the side."""
    gone = 0
    for cloud in veil.objects:
        reach = max(cloud.scale) * 1.9 + 14
        cloud.hide_render = any((cloud.location - eye.location).length < reach for eye in eyes) or (above and cloud.name.startswith('hero'))
        gone += cloud.hide_render
    return gone


def dome(where, picture, deep=(-0.6, -3.5)):
    """The painted sky on the inside of a ball around everything. It is as far away as a sky should be: its place is worked out
    from the way one looks, not from the ball. The higher the eye, the further below it lies the horizon. From here to there
    (`deep`, in degrees above it) the abyss takes over."""
    import bmesh
    import numpy as np

    import sky
    high, wide = picture.shape[:2]
    image = bpy.data.images.new('sky', wide, high)
    rgba = np.ones((high, wide, 4), np.float32)
    rgba[..., :3] = picture
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    image.pack()
    material = bpy.data.materials.new('sky')
    material.use_nodes = True
    g = Graph(material.node_tree)
    eye = g.eye()
    way = g.vec('SCALE', eye, scale=-1.0)
    x, y, z = g.xyz(way)
    stands = g.xyz(g.here())[2] + g.xyz(eye)[2] * g.far()          # how high the camera is
    up = g.math('ARCSINE', z) * (180 / pi) + g.step(8, 30, stands, 'LINEAR') * 9.9 + 0.4
    u = g.math('ARCTAN2', x, y) / (2 * pi) + 0.5
    v = g.math('SQRT', g.math('MULTIPLY', up - sky.LOW, 1 / sky.SPAN, clamp=True))
    paint = g.out(g.add('ShaderNodeTexImage', {'Vector': g.join(u, v)}, image=image, interpolation='Cubic', extension='EXTEND'))
    abyss = g.steps(g.noise(g.vec('MULTIPLY', way, (1, 1, 2.2)), 5.0, 3, 0.55, 0.8), [(0, '#7f4e3d'), (0.42, '#8c5842'), (0.52, '#9a6549'), (0.62, '#a87250')], 0.03)
    color = g.mix(g.step(*deep, up), paint, abyss)
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(g.add('ShaderNodeEmission', {'Color': color}))})
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=4000)
    mesh = bpy.data.meshes.new('sky')
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material)
    obj = bpy.data.objects.new('sky', mesh)
    where.objects.link(obj)
    return obj


# --- layers, and putting them together ---

def layers(sets, skies, veil):
    scene = bpy.context.scene
    first = scene.view_layers[0]
    first.name = 'set'
    paint, over = scene.view_layers.new('sky'), scene.view_layers.new('over')
    for layer, hidden, cut in ((first, (skies, veil), ()), (paint, (sets,), ()), (over, (skies,), (sets,))):
        for child in layer.layer_collection.children:
            child.exclude = child.collection in hidden
            if child.collection in cut:
                for part in (child, *child.children):    # a collection inside it does not follow by itself
                    part.holdout = True
    glow = first.aovs.add()
    glow.name, glow.type = 'Glow', 'COLOR'
    scene.render.film_transparent = True


def finish(stout, distant, scale=1.0, lines=True, raw=False):
    """The darkroom: the sky through a painter's filter, the set with its lines on it, the clouds that drift before it, and the
    light that spreads around lamps and lightning."""
    scene = bpy.context.scene
    if lines:
        pens(scene.view_layers['set'], stout, distant)
        for name in ('sky', 'over'):
            scene.view_layers[name].use_freestyle = False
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

    def math(op, a, b, clamp=False):
        made = node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for socket, value in zip(made.inputs, (a, b)):
            if isinstance(value, bpy.types.NodeSocket):
                tree.links.new(value, socket)
            else:
                socket.default_value = value
        return made.outputs[0]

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

    built, paint, veil = (node('CompositorNodeRLayers', layer=name) for name in ('set', 'sky', 'over'))
    # A broad brush for the clouds and a finer one for the sky, whose bands would drown in the broad one.
    broad, fine = (node('CompositorNodeKuwahara', {'Image': paint.outputs['Image'], 'Size': size * scale, 'Uniformity': 3, 'Sharpness': 0.8, 'Type': 'Anisotropic'}).outputs[0] for size in (18, 7))
    cloudy = node('CompositorNodeBlur', {'Image': veil.outputs['Alpha'], 'Size': (9 * scale, 9 * scale)}).outputs[0]
    brush = blend('MIX', cloudy, fine, broad)
    soft = node('CompositorNodeBlur', {'Image': veil.outputs['Alpha'], 'Size': (3.5 * scale, 3.5 * scale)}).outputs[0]
    body = built.outputs['Image']
    if lines:
        here = node('CompositorNodeDilateErode', {'Mask': built.outputs['Alpha'], 'Size': max(1, round(3 * scale))}).outputs[0]
        ink = node('CompositorNodeSetAlpha', {'Image': built.outputs['Freestyle'], 'Alpha': here, 'Type': 'Apply Mask'}).outputs[0]
        body = over(body, ink)
    whole = blend('MIX', soft, over(brush, body), brush)
    seen = math('SUBTRACT', 1.0, soft, clamp=True)
    glow = blend('MULTIPLY', 1.0, built.outputs['Glow'], node('CompositorNodeCombineColor', {'Red': seen, 'Green': seen, 'Blue': seen}).outputs[0])
    for size, much in ((5, 0.45), (18, 0.50), (60, 0.42)):
        halo = node('CompositorNodeBlur', {'Image': glow, 'Size': (size * scale, size * scale)}).outputs[0]
        whole = blend('SCREEN', much, whole, halo)
    # Darker towards the corners, as the reference is.
    oval = node('CompositorNodeEllipseMask', {'Position': (0.5, 0.56), 'Size': (0.98, 0.98)}).outputs[0]
    oval = node('CompositorNodeBlur', {'Image': oval, 'Size': (620 * scale, 420 * scale), 'Type': 'Fast Gaussian'}).outputs[0]
    whole = blend('MULTIPLY', math('MULTIPLY', math('SUBTRACT', 1.0, oval, clamp=True), 0.45), whole, (0.42, 0.33, 0.30, 1))
    end = tree.nodes.new('NodeGroupOutput')
    tree.links.new(built.outputs['Image'] if raw else whole, end.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True
    return tree
