"""Write an arena for the game: a handful of meshes, in small numbers that go to the graphics card as they are.

The file is a GLB: a list in JSON of what it holds, then the numbers. Only the game has to read it (src/render/arenaFile.ts),
so it takes some liberties. Its axes are those of the game: x to the east, y up, z to the north. Corners are counted in
65535ths of the size of the mesh. And two attributes mean more than their names say:

COLOR_0   the colour as seen on screen, and in the last byte the number of the thing it belongs to (0: none)
_EXTRA    for a face with ink around it, which way the ink goes out, and how much further than its thickness (in halves)
          for a lamp or a tube, the colour of the light around it; such a face has no normal

The faces with ink come first in every mesh; `lined` says how many corners that makes.
"""

import json
import os
import struct
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import kit

SUN = Vector((0.55, -0.45, 1.0)).normalized()       # where the light comes from, as in the scene
HALO = 0.2                                          # how much of the sky the halo of a planet covers


def srgb(linear):
    linear = np.clip(linear, 0, 1)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.power(linear, 1 / 2.4) - 0.055)


def light_around(color):
    """The light that a lamp or tube of this colour spreads: the same, only stronger. White light stays faint."""
    r, g, b = color
    if b > r * 1.15:
        return (0.05, 0.62, 1.0)
    if r > b * 1.2:
        return (1.0, 0.36, 0.08) if g > b and g > 0.5 * r else (1.0, 0.07, 0.16)
    return (0.4, 0.46, 0.62)


def gather(objects, wanted, inked=(kit.PAINT, kit.WORN)):
    """The corners of all triangles made of a `wanted` material, three rows a triangle: a dictionary of columns. Those of an
    `inked` one get a line around them. `who` is the place of an object in the list, `own` a corner in its own metres."""
    found = []
    for who, obj in enumerate(objects):
        mesh = obj.data
        mesh.calc_loop_triangles()
        count = len(mesh.loop_triangles)
        if not count:
            continue

        def column(source, name, width, kind=np.float32):
            data = np.empty(len(source) * width, kind)
            source.foreach_get(name, data)
            return data.reshape(-1, width) if width > 1 else data

        loops = column(mesh.loop_triangles, 'loops', 3, np.int32)
        faces = column(mesh.loop_triangles, 'polygon_index', 1, np.int32)
        material = column(mesh.polygons, 'material_index', 1, np.int32)[faces]
        keep = np.isin(material, wanted)
        if not keep.any():
            continue
        loops, faces, material = loops[keep].ravel(), np.repeat(faces[keep], 3), np.repeat(material[keep], 3)
        corners = column(mesh.loops, 'vertex_index', 1, np.int32)[loops]
        world = np.array(obj.matrix_world, dtype=np.float64)
        turn = np.linalg.inv(world[:3, :3]).T

        def way(vectors):
            turned = vectors @ turn.T
            return turned / np.maximum(np.linalg.norm(turned, axis=1, keepdims=True), 1e-9)

        bm = bmesh.new()
        bm.from_mesh(mesh)
        shell = np.array([min(2.0, v.calc_shell_factor()) for v in bm.verts], np.float32)
        bm.free()
        own = column(mesh.vertices, 'co', 3)
        rows = dict(
            who=np.full(len(loops), who),
            own=own[corners],
            position=(own @ world[:3, :3].T + world[:3, 3])[corners],
            normal=way(column(mesh.corner_normals, 'vector', 3))[loops],
            outward=way(column(mesh.vertex_normals, 'vector', 3))[corners],
            shell=shell[corners],
            material=material,
            thing=np.full(len(loops), obj.get('thing', 0), np.uint8),
            lined=np.isin(material, inked),
            color=np.ones((len(loops), 3), np.float32),
            uv=np.zeros((len(loops), 2), np.float32),
        )
        if 'quiet' in mesh.attributes:
            quiet = np.empty(len(mesh.polygons), np.int32)
            mesh.attributes['quiet'].data.foreach_get('value', quiet)
            rows['lined'] &= quiet[faces] == 0
        if 'Col' in mesh.color_attributes:
            rows['color'] = column(mesh.color_attributes['Col'].data, 'color_srgb', 4)[loops][:, :3]
        if mesh.uv_layers:
            rows['uv'] = column(mesh.uv_layers.active.data, 'uv', 2)[loops]
        found.append(rows)
    whole = {name: np.concatenate([rows[name] for rows in found]) for name in found[0]}
    # Ink first. Whole triangles stay together, and in their order.
    order = np.argsort(~whole['lined'][::3], kind='stable')
    order = (order[:, None] * 3 + np.arange(3)).ravel()
    return {name: column[order] for name, column in whole.items()}


class File:
    """The GLB in the making."""

    def __init__(self):
        self.data = bytearray()
        self.list = dict(asset=dict(version='2.0', generator='tools/arena/pack.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[],
                         accessors=[], bufferViews=[], images=[], buffers=[])

    def view(self, raw, **more):
        while len(self.data) % 4:
            self.data.append(0)
        self.list['bufferViews'].append(dict(buffer=0, byteOffset=len(self.data), byteLength=len(raw), **more))
        self.data += raw
        return len(self.list['bufferViews']) - 1

    def column(self, values, normalized=True):
        """One attribute or list of corners. Attributes are filled up to a multiple of four bytes, as graphics cards like it."""
        kinds = {np.dtype(np.int8): 5120, np.dtype(np.uint8): 5121, np.dtype(np.uint16): 5123, np.dtype(np.uint32): 5125, np.dtype(np.float32): 5126}
        flat = values.ndim == 1
        accessor = dict(componentType=kinds[values.dtype], count=len(values), type='SCALAR' if flat else f'VEC{values.shape[1]}')
        if flat:
            accessor['bufferView'] = self.view(values.tobytes(), target=34963)
        else:
            wide = values.dtype.itemsize * values.shape[1]
            stride = (wide + 3) // 4 * 4
            rows = np.zeros((len(values), stride), np.uint8)
            rows[:, :wide] = np.ascontiguousarray(values).view(np.uint8).reshape(len(values), wide)
            accessor['bufferView'] = self.view(rows.tobytes(), byteStride=stride, target=34962)
            if values.dtype != np.float32 and normalized:
                accessor['normalized'] = True
        self.list['accessors'].append(accessor)
        return len(self.list['accessors']) - 1

    def mesh(self, name, columns, lined=0, low=(0, 0, 0), size=(1, 1, 1)):
        """Add a mesh of these columns, three rows a triangle. Corners that are the same in every way are kept once."""
        rows = np.concatenate([np.ascontiguousarray(c).view(np.uint8).reshape(len(c), -1) for c in columns.values()], axis=1)
        _, first, which = np.unique(rows.view(np.dtype((np.void, rows.shape[1]))).ravel(), return_index=True, return_inverse=True)
        order = np.argsort(first)                               # in the order in which the triangles need them
        place = np.empty_like(order)
        place[order] = np.arange(len(order))
        corners = place[which].astype(np.uint16 if len(first) < 65536 else np.uint32)
        attributes = {key: self.column(c[first[order]]) for key, c in columns.items()}
        self.list['meshes'].append(dict(name=name, primitives=[dict(attributes=attributes, indices=self.column(corners))], extras=dict(lined=int(lined))))
        self.list['nodes'].append(dict(name=name, mesh=len(self.list['meshes']) - 1, translation=[float(v) for v in low], scale=[float(v) for v in size]))
        self.list['scenes'][0]['nodes'].append(len(self.list['nodes']) - 1)
        print(f'[arena]   {name}: {len(corners) // 3:,} triangles, {len(first):,} corners')

    def picture(self, name, quality):
        image = bpy.data.images[name]
        path = os.path.join(tempfile.gettempdir(), f'junk-battle-{os.getpid()}-{name}.webp')
        image.file_format = 'WEBP'
        image.save(filepath=path, quality=quality, save_copy=True)
        with open(path, 'rb') as file:
            raw = file.read()
        os.remove(path)
        self.list['images'].append(dict(name=name, mimeType='image/webp', bufferView=self.view(raw)))
        print(f'[arena]   {name}: {image.size[0]} x {image.size[1]}, {len(raw) / 1e3:.0f} kB')

    def save(self, path):
        while len(self.data) % 4:
            self.data.append(0)
        self.list['buffers'] = [dict(byteLength=len(self.data))]
        text = json.dumps(self.list, separators=(',', ':')).encode()
        text += b' ' * (-len(text) % 4)
        with open(path, 'wb') as file:
            file.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(self.data)))
            file.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
            file.write(struct.pack('<II', len(self.data), 0x004E4942) + self.data)


def game_axes(rows):
    return rows[:, [0, 2, 1]]


def places(rows):
    """Corners in 65535ths of the box around them, with that box."""
    spots = game_axes(rows['position'])
    low, size = spots.min(axis=0), np.maximum(np.ptp(spots, axis=0), 1e-6)
    return np.round((spots - low) / size * 65535).astype(np.uint16), low, size


def small(vectors):
    return np.round(np.clip(vectors, -1, 1) * 127).astype(np.int8)


def solid(file, name, rows, painted=False):
    """Things with ink around them, and the lamps among them."""
    shining = rows['material'] == kit.GLOW
    normal = np.where(shining[:, None], 0, game_axes(rows['normal']))
    extra = np.concatenate([game_axes(rows['outward']), rows['shell'][:, None] / 2], axis=1)
    if shining.any():
        lights, which = np.unique(rows['color'][shining], axis=0, return_inverse=True)
        extra[shining] = np.array([(*light_around(color), 0) for color in lights])[which.ravel()]
    # The way out counts only where there is ink: elsewhere it would keep corners apart for nothing.
    extra[~rows['lined'] & ~shining] = 0
    corners, low, size = places(rows)
    color = np.concatenate([np.round(rows['color'] * 255), rows['thing'][:, None]], axis=1).astype(np.uint8)
    columns = dict(POSITION=corners, NORMAL=small(normal), _EXTRA=small(extra), COLOR_0=color)
    if painted:
        columns['TEXCOORD_0'] = np.round(np.stack([rows['uv'][:, 0], 1 - rows['uv'][:, 1]], axis=1).clip(0, 1) * 65535).astype(np.uint16)
    file.mesh(name, columns, rows['lined'].sum(), low, size)


def sky(file, objects):
    """Everything in the sky but the Earth. The camera is always in the middle of it, so nothing here ever changes: the
    light is in the colours, and the faces are in the order in which they cover each other."""
    parts = {}
    for obj in objects:
        rows = gather([obj], (kit.PAINT, kit.GLOW, kit.SHEER))
        lit = rows['normal'] @ np.array(SUN)
        step = np.where((lit >= 0.72)[:, None], kit.BRIGHT, np.where((lit >= 0.12)[:, None], kit.MID, kit.SHADE))
        linear = np.where(rows['color'] <= 0.04045, rows['color'] / 12.92, ((rows['color'] + 0.055) / 1.055) ** 2.4)
        color = np.where((rows['material'] == kit.PAINT)[:, None], srgb(linear * step), rows['color'])
        alpha = np.where(rows['material'] == kit.SHEER, HALO, 1.0)
        far = np.linalg.norm(rows['position'].reshape(-1, 3, 3).mean(axis=1), axis=1)
        order = (np.argsort(-far, kind='stable')[:, None] * 3 + np.arange(3)).ravel()
        parts[obj.name] = (rows['position'][order], np.concatenate([color, alpha[:, None]], axis=1)[order])
    positions, colors = (np.concatenate([parts[name][i] for name in ('stars', 'earth-halo', 'satellite')]) for i in (0, 1))
    # The game draws it at the far end of the world: only the direction of a corner counts.
    file.mesh('sky', dict(POSITION=(game_axes(positions) / 1000).astype(np.float32), COLOR_0=np.round(np.clip(colors, 0, 1) * 255).astype(np.uint8)))


def write(path, made, layout, pictures):
    """`made` are the collections of the arena. `layout` goes along, so a test can tell whether the file is out of date."""
    bpy.context.view_layer.update()
    file = File()
    meshes = [obj for obj in made['scenery'].all_objects if obj.type == 'MESH']
    outside = [obj for obj in meshes if obj.name.startswith('outside-')]
    inside = [obj for obj in meshes if not obj.name.startswith('outside-')]
    solid(file, 'things', gather(inside, (kit.PAINT, kit.GLOW)))
    solid(file, 'relics', gather(inside, (kit.WORN,)), painted=True)
    solid(file, 'outside', gather(outside, (kit.PAINT, kit.GLOW)))
    rows = gather(inside, (kit.SHEER,))
    corners, low, size = places(rows)
    file.mesh('sheer', dict(POSITION=corners, COLOR_0=np.concatenate([np.round(rows['color'] * 255), np.full((len(corners), 1), 51)], axis=1).astype(np.uint8)), 0, low, size)
    for name in ('ground', 'plain'):
        rows = gather([made['land'].all_objects[name]], (0,))
        corners, low, size = places(rows)
        columns = dict(POSITION=corners, NORMAL=small(game_axes(rows['normal'])))
        if name == 'plain':
            columns['COLOR_0'] = np.concatenate([np.round(rows['color'] * 255), np.zeros((len(corners), 1))], axis=1).astype(np.uint8)
        file.mesh(name, columns, 0, low, size)
    rows = gather([made['sky'].all_objects['earth']], (0,))
    file.mesh('earth', dict(POSITION=(game_axes(rows['position']) / 1000).astype(np.float32),
                            TEXCOORD_0=np.round(np.stack([rows['uv'][:, 0], 1 - rows['uv'][:, 1]], axis=1).clip(0, 1) * 65535).astype(np.uint16)))
    sky(file, [made['sky'].all_objects[name] for name in ('stars', 'earth-halo', 'satellite')])
    for name, quality in pictures.items():
        file.picture(name, quality)
    file.list['asset']['extras'] = dict(layout=layout)
    file.save(path)
