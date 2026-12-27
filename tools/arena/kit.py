"""Building blocks for arenas made in Blender: coloured shapes, the cartoon materials, the camera and the export.

Everything here works in Blender's own axes: x to the right, y away from the viewer, z up, in metres. Colours live in
the corners of the faces (the attribute "Col"), so a whole arena needs only a handful of materials.
"""

import math
from math import cos, pi, radians, sin

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# What a face is made of: the index of its material on every object. WORN faces carry a painting (see wear.py) and are
# found on few things; all others get by with one colour a face.
PAINT, GLOW, SHEER, WORN = 0, 1, 2, 3

# The sides of a box as seen from outside: which way each looks, what runs to its right, and what runs up.
SIDES = {
    'front': ((0, -1, 0), (1, 0, 0), (0, 0, 1)), 'back': ((0, 1, 0), (-1, 0, 0), (0, 0, 1)), 'top': ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
    'left': ((-1, 0, 0), (0, -1, 0), (0, 0, 1)), 'right': ((1, 0, 0), (0, 1, 0), (0, 0, 1)), 'bottom': ((0, 0, -1), (1, 0, 0), (0, -1, 0)),
}


def lin(color):
    """A colour as Blender stores it. `color` is '#rrggbb' or three numbers from 0 to 1, as seen on screen."""
    if isinstance(color, str):
        color = color.lstrip('#')
        color = tuple(int(color[i:i + 2], 16) / 255 for i in (0, 2, 4))

    def one(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return (one(color[0]), one(color[1]), one(color[2]), 1.0)


def mix(a, b, t):
    """Between two '#rrggbb' colours; t = 0 gives `a`."""
    pa = [int(a.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    pb = [int(b.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(pa, pb))


def place(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Where something goes: moved to `at`, turned by `rot` (radians around x, y, z) and stretched."""
    m = Matrix.Translation(Vector(at)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    if tuple(scale) != (1, 1, 1):
        m = m @ Matrix.Diagonal((*scale, 1))
    return m


def steady(bm):
    """Put the faces in an order that is the same every time. Some of Blender's tools leave them in any order, and the
    same arena would come out as another file with every build."""
    bm.verts.index_update()
    count = len(bm.verts)

    def place_of(face):
        a, b, c = sorted(v.index for v in face.verts)[:3]
        return (a * count + b) * count + c

    bm.faces.sort(key=place_of)


class Part:
    """One mesh in the making. Shapes are added one by one, each with its colour; `finish` turns it into an object.
    A `painted` one can also carry paintings on its sides."""

    def __init__(self, name, painted=False):
        self.name = name
        self.bm = bmesh.new()
        self.bm.loops.layers.float_color.new('Col')
        self.bm.faces.layers.int.new('quiet')
        if painted:
            self.bm.loops.layers.uv.new('UVMap')
        self.stack = [Matrix.Identity(4)]

    # --- where the next shapes go ---

    def push(self, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        self.stack.append(self.stack[-1] @ place(at, rot, scale))
        return self

    def pop(self):
        self.stack.pop()
        return self

    # --- plumbing ---

    def _take(self, tmp, color, mat, smooth, matrix, quiet=False):
        """Colour a finished shape, put it in its place and add it to the mesh. A `quiet` one gets no ink."""
        hush = tmp.faces.layers.int.new('quiet')
        col = tmp.loops.layers.float_color.get('Col') or tmp.loops.layers.float_color.new('Col')
        value = lin(color) if color is not None else None
        for f in tmp.faces:
            painted = f.material_index == WORN
            if not painted:
                f.material_index = mat
            f.smooth = smooth
            f[hush] = quiet
            if value is not None:
                for corner in f.loops:
                    corner[col] = (1, 1, 1, 1) if painted else value    # a painting brings its own colours
        bmesh.ops.transform(tmp, matrix=self.stack[-1] @ matrix, verts=tmp.verts)
        # A turn that mirrors would show the inside: turn the faces back.
        if (self.stack[-1] @ matrix).determinant() < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces)
        # The game draws a face from its front only. Blender draws both sides, so a picture would not show the mistake.
        shared = [e for e in tmp.edges if e.is_manifold]
        if any(not e.is_contiguous for e in shared) or (len(shared) == len(tmp.edges) and tmp.calc_volume(signed=True) < 0):
            raise SystemExit(f'{self.name}: a shape has faces that look inwards')
        steady(tmp)
        scratch = bpy.data.meshes.new('scratch')
        tmp.to_mesh(scratch)
        tmp.free()
        self.bm.from_mesh(scratch)
        bpy.data.meshes.remove(scratch)

    @staticmethod
    def _fresh():
        tmp = bmesh.new()
        tmp.loops.layers.float_color.new('Col')
        return tmp

    # --- shapes ---

    @staticmethod
    def _dress(tmp, size, skin):
        """Hang paintings on a box that is still around the origin. `skin` names a panel for some of its sides, or
        (panel, right, up) when the lower left corner of that side lies somewhere inside the panel."""
        uv = tmp.loops.layers.uv.new('UVMap')
        tmp.normal_update()
        for f in tmp.faces:
            side = max(SIDES, key=lambda name: f.normal.dot(Vector(SIDES[name][0])))
            if side not in skin:
                continue
            panel, right, up = skin[side] if isinstance(skin[side], tuple) else (skin[side], 0.0, 0.0)
            _, across, above = (Vector(v) for v in SIDES[side])
            half = Vector(size) / 2
            f.material_index = WORN
            for corner in f.loops:
                co = corner.vert.co
                corner[uv].uv = panel.uv(co.dot(across) + abs(half.dot(across)) + right, co.dot(above) + abs(half.dot(above)) + up)

    def box(self, size, at=(0, 0, 0), rot=(0, 0, 0), color='#ffffff', bevel=0.0, seg=1, mat=PAINT, smooth=False, edges=None, skin=None):
        """A box `size` big around `at`. `bevel` rounds its edges; `edges` picks which (given the two ends of an edge).
        `skin` hangs paintings on some of its sides: {'front': panel, ...}."""
        tmp = self._fresh()
        bmesh.ops.create_cube(tmp, size=1.0, matrix=Matrix.Diagonal((*size, 1)))
        if bevel > 0:
            chosen = [e for e in tmp.edges if edges is None or edges(e.verts[0].co, e.verts[1].co)]
            bmesh.ops.bevel(tmp, geom=chosen, offset=bevel, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
            smooth = smooth or seg > 1
        if skin:
            self._dress(tmp, size, skin)
        self._take(tmp, color, mat, smooth, place(at, rot))
        return self

    def cyl(self, r, h, at=(0, 0, 0), rot=(0, 0, 0), color='#ffffff', seg=16, r2=None, caps=True, mat=PAINT, smooth=True):
        """A cylinder standing along z, `h` high around `at`. `r2` is the radius of its top when that differs."""
        tmp = self._fresh()
        bmesh.ops.create_cone(tmp, cap_ends=caps, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        self._take(tmp, color, mat, smooth, place(at, rot))
        return self

    def ball(self, r, at=(0, 0, 0), color='#ffffff', seg=(16, 10), scale=(1, 1, 1), rot=(0, 0, 0), mat=PAINT, smooth=True):
        tmp = self._fresh()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg[0], v_segments=seg[1], radius=r)
        self._take(tmp, color, mat, smooth, place(at, rot, scale))
        return self

    def rock(self, r, at=(0, 0, 0), color='#9da2a9', seed=0, scale=(1, 1, 1), rot=(0, 0, 0), sub=2, rough=0.28, shades=0.07):
        """A boulder: a ball of flat faces, every corner pushed in or out a little. `shades` varies the grey of its faces."""
        import random
        dice = random.Random(seed)
        tmp = self._fresh()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=r)
        for v in tmp.verts:
            v.co *= 1 + dice.uniform(-rough, rough)
        col = tmp.loops.layers.float_color['Col']
        base = lin(color)
        for f in tmp.faces:
            k = 1 + dice.uniform(-shades, shades)
            for corner in f.loops:
                corner[col] = (base[0] * k, base[1] * k, base[2] * k, 1)
        self._take(tmp, None, PAINT, False, place(at, rot, scale))
        return self

    def lathe(self, profile, at=(0, 0, 0), rot=(0, 0, 0), color='#ffffff', seg=24, mat=PAINT, smooth=True, colors=None, skin=None):
        """Turn a line around the z axis. `profile` is a list of (radius, height) from one end to the other; a radius of
        0 closes that end in a point. `colors` gives every band between two points a colour of its own. `skin` is a panel
        that goes half way around and comes back mirrored, so that no seam shows (this takes an even `seg`)."""
        tmp = self._fresh()
        uv = tmp.loops.layers.uv.new('UVMap') if skin else None
        gone = [0.0]                                     # how long the line is up to each of its points
        for (r1, z1), (r2, z2) in zip(profile, profile[1:]):
            gone.append(gone[-1] + math.hypot(r2 - r1, z2 - z1))
        col = tmp.loops.layers.float_color['Col']
        rings = []
        for radius, height in profile:
            if radius <= 1e-6:
                rings.append([tmp.verts.new((0, 0, height))])
            else:
                rings.append([tmp.verts.new((radius * cos(2 * pi * i / seg), radius * sin(2 * pi * i / seg), height)) for i in range(seg)])
        for band, (low, high) in enumerate(zip(rings, rings[1:])):
            value = lin(colors[band] if colors else color)
            for i in range(seg):
                j = (i + 1) % seg
                if len(low) == 1 and len(high) == 1:
                    continue
                if len(low) == 1:
                    corners = (low[0], high[i], high[j])
                elif len(high) == 1:
                    corners = (low[i], low[j], high[0])
                else:
                    corners = (low[i], low[j], high[j], high[i])
                face = tmp.faces.new(corners)
                for corner in face.loops:
                    corner[col] = value
                if skin:
                    for corner, (k, up) in zip(face.loops, ((i, band), (i + 1, band), (i + 1, band + 1), (i, band + 1))):
                        part = 1 - abs(1 - 2 * k / seg)  # 0 to 1 and back again
                        corner[uv].uv = skin.uv(part * skin.w, gone[up] / gone[-1] * skin.h)
                        corner[col] = (1, 1, 1, 1)
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        self._take(tmp, None, WORN if skin else mat, smooth, place(at, rot))
        return self

    def tube(self, path, r, color='#ffffff', seg=12, caps=True, mat=PAINT, smooth=True, closed=False):
        """A round pipe along a list of points."""
        tmp = self._fresh()
        points = [Vector(p) for p in path]
        count = len(points)
        rings = []
        normal = None
        for i, p in enumerate(points):
            before = points[(i - 1) % count] if closed or i > 0 else p
            after = points[(i + 1) % count] if closed or i < count - 1 else p
            tangent = (after - before).normalized()
            if normal is None:
                helper = Vector((0, 0, 1)) if abs(tangent.z) < 0.9 else Vector((1, 0, 0))
                normal = tangent.cross(helper).normalized()
            else:
                normal = (normal - tangent * normal.dot(tangent)).normalized()  # carried along, so the pipe does not twist
            side = tangent.cross(normal)
            rings.append([tmp.verts.new(p + (normal * cos(2 * pi * k / seg) + side * sin(2 * pi * k / seg)) * r) for k in range(seg)])
        spans = count if closed else count - 1
        for i in range(spans):
            low, high = rings[i], rings[(i + 1) % count]
            for k in range(seg):
                tmp.faces.new((low[k], low[(k + 1) % seg], high[(k + 1) % seg], high[k]))
        if caps and not closed:
            tmp.faces.new(list(reversed(rings[0])))
            tmp.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        self._take(tmp, color, mat, smooth, Matrix.Identity(4))
        return self

    def torus(self, big, small, at=(0, 0, 0), rot=(0, 0, 0), color='#ffffff', seg=(18, 8), mat=PAINT):
        """A ring lying flat around `at`: `big` from its middle to the middle of the tube, `small` the tube itself."""
        self.push(at, rot)
        self.tube([(big * cos(2 * pi * i / seg[0]), big * sin(2 * pi * i / seg[0]), 0) for i in range(seg[0])], small, color, seg=seg[1], mat=mat, closed=True)
        return self.pop()

    def prism(self, outline, length, at=(0, 0, 0), rot=(0, 0, 0), color='#ffffff', mat=PAINT, smooth=False):
        """A flat outline pulled out into a bar. `outline` is a list of (x, z); the bar runs along y, `length` long around `at`."""
        tmp = self._fresh()
        front = [tmp.verts.new((x, -length / 2, z)) for x, z in outline]
        back = [tmp.verts.new((x, length / 2, z)) for x, z in outline]
        count = len(outline)
        tmp.faces.new(front)
        tmp.faces.new(list(reversed(back)))
        for i in range(count):
            j = (i + 1) % count
            tmp.faces.new((front[j], front[i], back[i], back[j]))
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        self._take(tmp, color, mat, smooth, place(at, rot))
        return self

    def plate(self, corners, color='#ffffff', mat=PAINT, both=False, quiet=False):
        """One flat face through these points, seen from the side its corners run anticlockwise. `both`: from the back too.
        `quiet`: no ink around it, for a stain or a board that lies on something."""
        tmp = self._fresh()
        tmp.faces.new([tmp.verts.new(p) for p in corners])
        if both:
            tmp.faces.new([tmp.verts.new(p) for p in reversed(corners)])
        self._take(tmp, color, mat, False, Matrix.Identity(4), quiet)
        return self

    def bar(self, a, b, thick, color='#ffffff', mat=PAINT, ends=True):
        """A square beam from point `a` to point `b`. Without its `ends`, for one whose ends nobody sees."""
        a, b = Vector(a), Vector(b)
        along = b - a
        length = along.length
        if length < 1e-6:
            return self
        turn = along.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        tmp = self._fresh()
        bmesh.ops.create_cube(tmp, size=1.0, matrix=Matrix.Diagonal((thick, thick, length, 1)))
        if not ends:
            tmp.normal_update()
            bmesh.ops.delete(tmp, geom=[f for f in tmp.faces if abs(f.normal.z) > 0.5], context='FACES_ONLY')
        self._take(tmp, color, mat, False, Matrix.Translation((a + b) / 2) @ turn)
        return self

    # --- done ---

    def triangles(self):
        return sum(len(f.verts) - 2 for f in self.bm.faces)

    def finish(self, collection, materials, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), sharp=38):
        """Make the object. Edges that bend more than `sharp` degrees stay hard; the rest is smoothed over."""
        limit = radians(sharp)
        for e in self.bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > limit:
                e.smooth = False
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for material in materials:
            mesh.materials.append(material)
        mesh.color_attributes.active_color = mesh.color_attributes['Col']
        mesh.color_attributes.render_color_index = mesh.color_attributes.find('Col')
        quiet = mesh.attributes['quiet'].data
        for face in mesh.polygons:  # light has no outline, and a stain neither: `ink` leaves these faces alone
            face.use_freestyle_mark = face.material_index in (GLOW, SHEER) or quiet[face.index].value
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = at
        obj.rotation_euler = rot
        obj.scale = scale
        collection.objects.link(obj)
        return obj


# --- materials ---

# Three flat steps of light, as the game's own cartoon shader has them (src/render/toon.ts). The steps of an arena lie
# further apart than those of the effects: big plain walls need them to show their shape. The dark side keeps more blue.
SHADE = (0.55, 0.55, 0.74)
MID = (0.84, 0.85, 0.93)
BRIGHT = (1.05, 1.04, 1.01)


def _nodes(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    return material, tree


def _toon_light(tree, shadow_at, bright_at):
    """The light on a white wall, cut into three flat steps: what every colour is multiplied with."""
    diffuse = tree.nodes.new('ShaderNodeBsdfDiffuse')
    diffuse.inputs['Color'].default_value = (1, 1, 1, 1)
    to_rgb = tree.nodes.new('ShaderNodeShaderToRGB')
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    stops = ramp.color_ramp.elements
    stops[0].position = 0.0
    stops[0].color = (*SHADE, 1)
    stops[1].position = shadow_at
    stops[1].color = (*MID, 1)
    last = stops.new(bright_at)
    last.color = (*BRIGHT, 1)
    tree.links.new(diffuse.outputs['BSDF'], to_rgb.inputs['Shader'])
    tree.links.new(to_rgb.outputs['Color'], ramp.inputs['Fac'])
    return ramp.outputs['Color']


def _shine(tree, color_socket, strength=1.0):
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    glow = tree.nodes.new('ShaderNodeEmission')
    glow.inputs['Strength'].default_value = strength
    tree.links.new(color_socket, glow.inputs['Color'])
    tree.links.new(glow.outputs['Emission'], out.inputs['Surface'])


def _multiply(tree, a, b):
    node = tree.nodes.new('ShaderNodeMix')
    node.data_type = 'RGBA'
    node.blend_type = 'MULTIPLY'
    node.inputs['Factor'].default_value = 1.0
    tree.links.new(a, node.inputs['A'])
    tree.links.new(b, node.inputs['B'])
    return node.outputs['Result']


def paint_material(shadow_at=0.3, bright_at=0.8, name='paint'):
    """Solid things: the colour of the corners, lit in three flat steps."""
    material, tree = _nodes(name)
    color = tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Col'
    _shine(tree, _multiply(tree, color.outputs['Color'], _toon_light(tree, shadow_at, bright_at)))
    return material


def painted_material(name, image, shadow_at=0.3, bright_at=0.8):
    """Things with a picture laid over them, lit in the same steps: the ground, the sides of old machines."""
    material, tree = _nodes(name)
    picture = tree.nodes.new('ShaderNodeTexImage')
    picture.image = image
    picture.extension = 'EXTEND'
    _shine(tree, _multiply(tree, picture.outputs['Color'], _toon_light(tree, shadow_at, bright_at)))
    return material


def _no_shadow(tree):
    """Light throws no shadow: the shader on its way to the output turns clear for whatever asks about shadows."""
    end = next(node for node in tree.nodes if node.type == 'OUTPUT_MATERIAL').inputs['Surface']
    asked, clear, pick = (tree.nodes.new(f'ShaderNode{kind}') for kind in ('LightPath', 'BsdfTransparent', 'MixShader'))
    tree.links.new(asked.outputs['Is Shadow Ray'], pick.inputs['Fac'])
    tree.links.new(end.links[0].from_socket, pick.inputs[1])
    tree.links.new(clear.outputs['BSDF'], pick.inputs[2])
    tree.links.new(pick.outputs['Shader'], end)


def glow_material(strength=1.6):
    """Lamps and neon tubes: the colour of the corners, shining by itself."""
    material, tree = _nodes('glow')
    color = tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Col'
    _shine(tree, color.outputs['Color'], strength)
    _no_shadow(tree)
    return material


def sheer_material(alpha=0.2):
    """A see-through sheet of light, as between the tubes of a neon fence."""
    material, tree = _nodes('sheer')
    color = tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Col'
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    glow = tree.nodes.new('ShaderNodeEmission')
    clear = tree.nodes.new('ShaderNodeBsdfTransparent')
    blend = tree.nodes.new('ShaderNodeMixShader')
    blend.inputs['Fac'].default_value = alpha
    tree.links.new(color.outputs['Color'], glow.inputs['Color'])
    tree.links.new(clear.outputs['BSDF'], blend.inputs[1])
    tree.links.new(glow.outputs['Emission'], blend.inputs[2])
    tree.links.new(blend.outputs['Shader'], out.inputs['Surface'])
    _no_shadow(tree)
    material.surface_render_method = 'BLENDED'
    material.use_backface_culling = False
    return material


def picture_material(name, image, strength=1.0):
    """A picture that shines by itself, whatever the light: the Earth in the sky."""
    material, tree = _nodes(name)
    picture = tree.nodes.new('ShaderNodeTexImage')
    picture.image = image
    _shine(tree, picture.outputs['Color'], strength)
    return material


def new_image(name, pixels, colorspace='sRGB'):
    """A picture from an array of height x width x 3 numbers from 0 to 1, the first row at the bottom."""
    import numpy as np
    height, width = pixels.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=False)
    rgba = np.ones((height, width, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(pixels, 0, 1)
    image.colorspace_settings.name = colorspace
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    return image


# --- the scene around the shapes ---

def reset():
    """An empty file with the settings every arena shares."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples = 32
    scene.eevee.use_shadows = True
    scene.eevee.use_gtao = False
    scene.eevee.use_raytracing = False
    scene.view_settings.view_transform = 'Standard'  # colours come out as they are written
    scene.view_settings.look = 'None'
    scene.render.film_transparent = False
    scene.unit_settings.system = 'METRIC'
    return scene


def collection(name, parent=None):
    made = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(made)
    return made


def sun(direction, strength=3.2, angle=0.6, reach=420):
    """Light from far away, travelling along `direction`."""
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = strength
    light.angle = radians(angle)
    light.use_shadow = True
    light.shadow_cascade_max_distance = reach
    obj = bpy.data.objects.new('sun', light)
    obj.rotation_euler = Vector(direction).normalized().to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def camera(name, target, turn, rise, far, lens=30, shift=0.0):
    """A camera `far` metres from `target`, standing `turn` degrees around it (0 is south of it, looking north) and
    looking down at `rise` degrees. `shift` moves the picture up without tilting the camera."""
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.sensor_width = 36
    data.shift_y = shift
    data.clip_start = 0.5
    data.clip_end = 6000
    obj = bpy.data.objects.new(name, data)
    a, e = radians(turn), radians(rise)
    eye = Vector(target) + Vector((-sin(a) * cos(e), -cos(a) * cos(e), sin(e))) * far
    obj.location = eye
    obj.rotation_euler = (Vector(target) - eye).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def ink(thickness=1.2, crease=140, color=(0.07, 0.08, 0.12)):
    """Dark lines around everything and along its sharp edges, drawn over the finished picture. Lamps, neon tubes and
    sheets of light get none."""
    scene = bpy.context.scene
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = 'ABSOLUTE'
    scene.render.line_thickness = thickness
    layer = bpy.context.view_layer
    layer.use_freestyle = True
    settings = layer.freestyle_settings
    settings.crease_angle = radians(crease)
    for old in list(settings.linesets):  # a new file comes with a set of lines that has no style, and fails
        settings.linesets.remove(old)
    lines = settings.linesets.new('ink')
    if lines.linestyle is None:
        lines.linestyle = bpy.data.linestyles.new('ink')
    lines.select_silhouette = True
    lines.select_border = True
    lines.select_crease = True
    lines.select_edge_mark = True
    lines.select_external_contour = True
    lines.select_by_face_marks = True
    lines.face_mark_negation = 'EXCLUSIVE'
    lines.face_mark_condition = 'ONE'
    lines.linestyle.color = color
    lines.linestyle.thickness = thickness
    return lines


def render(path, cam, size=(1344, 756), samples=32):
    scene = bpy.context.scene
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = samples
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 92
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
