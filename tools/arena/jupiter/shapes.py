"""Shapes for the Jupiter arena: the kit of the other arenas (tools/arena/kit.py), made to work in Blender 5.3 and with a few
shapes more: walls between two outlines, frames that lean against a wall, and bolts of lightning. A LightPart makes the same
shapes for the game, with as few faces as will do.
"""

import random
from math import cos, radians, sin

import bmesh
import bpy
from mathutils import Matrix, Vector

import kit

# What a face is made of. 3 is what kit.py calls WORN: faces with a painting. FLOOR is paint like SOLID, on what cars drive on.
SOLID, GLOW, HEX, DRESSED, DECK, GRATE, STONE, BEAM, FLAT, FLASH, FLOOR = range(11)


def turn_to(x_way, y_way, z_way, at=(0, 0, 0)):
    """A frame from the directions of its three axes and its middle."""
    m = Matrix((x_way, y_way, z_way)).transposed().to_4x4()
    m.translation = Vector(at)
    return m


def outline(corners):
    """Corners given as (bearing in degrees, distance from the middle), as places and in the order the kit wants them
    (anticlockwise from above)."""
    return [(r * sin(radians(a)), r * cos(radians(a))) for a, r in sorted(corners, reverse=True)]


def inset(corners, by):
    """The same outline with every side moved inwards by so many metres."""
    made = []
    count = len(corners)
    for i in range(count):
        a, b, c = (Vector(corners[(i + k) % count]) for k in (-1, 0, 1))
        d1, d2 = (b - a).normalized(), (c - b).normalized()
        n1, n2 = Vector((-d1.y, d1.x)), Vector((-d2.y, d2.x))      # to the left of the way: inwards
        made.append(tuple(b + (n1 + n2) * by / (1 + n1.dot(n2))))
    return made


def scaled(corners, k):
    return [(x * k, y * k) for x, y in corners]


def strokes(a, b, r=0.09, seed=0, bends=9, wild=0.16, forks=3):
    """Lightning from `a` to `b`, thinner towards its end, with forks: a list of lines, each with its points and how thick it is
    at every one of them (half of it)."""
    dice, found = random.Random(seed), []

    def run(a, b, r, bends, forks):
        way = b - a
        side = way.orthogonal().normalized()
        other = way.normalized().cross(side)
        points = [a]
        for i in range(1, bends):
            t = i / bends
            off = way.length * wild * (1 - abs(2 * t - 1) ** 3) * 0.75
            points.append(a + way * (t + dice.uniform(-0.3, 0.3) / bends) + side * dice.uniform(-off, off) + other * dice.uniform(-off, off))
        points.append(b)
        found.append((points, [r * (1 - 0.8 * i / bends) for i in range(bends + 1)]))
        for _ in range(forks):
            i = dice.randrange(1, max(2, bends - 2))
            out = (way.normalized() + side * dice.uniform(-1, 1) + other * dice.uniform(-1, 1)).normalized()
            run(points[i], points[i] + out * way.length * dice.uniform(0.16, 0.36), r * 0.5, max(3, bends // 2), 0)

    run(Vector(a), Vector(b), r, bends, forks)
    return found


class Part(kit.Part):
    """One mesh in the making, as in kit.py, with more shapes. Between `hush()` and `hush(False)` the pen leaves shapes alone."""

    hushed = False
    light = False

    def hush(self, on=True):
        self.hushed = on
        return self

    def _take(self, tmp, color, mat, smooth, matrix, quiet=False):
        super()._take(tmp, color, mat, smooth, matrix, quiet or self.hushed)

    def box(self, size, hide=(), **more):
        """`hide` names the sides that nobody will ever see: a LightPart goes without them. 'front' is the one to -y."""
        return super().box(size, **more)

    def lamp(self, size, color, side='front', **more):
        """A box of light, of which one sees little more than one side."""
        return self.box(size, color=color, mat=GLOW, hide=[name for name in kit.SIDES if name != side], **more)

    def lean(self, matrix):
        """The next shapes go into this frame, until `pop`."""
        self.stack.append(self.stack[-1] @ matrix)
        return self

    def face(self, corners, color, mat=SOLID, quiet=False):
        return self.plate(corners, color=color, mat=mat, quiet=quiet)

    def floor(self, corners, z, color, mat=SOLID, quiet=False):
        return self.plate([(x, y, z) for x, y in corners], color=color, mat=mat, quiet=quiet)

    def framed(self, size, colors, frame=0.3, cut=0.12, deep=0.1):
        """A box around the origin with a sunk panel in every side but the bottom. `colors` are (frame, panel), `frame` is how
        broad the frame is, `cut` how much is cut off the corners of a panel, `deep` how far it is sunk. It is one skin, so
        that the pen draws every edge once."""
        tmp = self._fresh()
        col = tmp.loops.layers.float_color['Col']
        x, y, z = (v / 2 for v in size)
        sides = [((1, 0, 0), (0, 0, 1), (0, -1, 0), x, z, y), ((0, 1, 0), (0, 0, 1), (1, 0, 0), y, z, x), ((-1, 0, 0), (0, 0, 1), (0, 1, 0), x, z, y),
                 ((0, -1, 0), (0, 0, 1), (-1, 0, 0), y, z, x), ((1, 0, 0), (0, 1, 0), (0, 0, 1), x, y, z)]
        paint, panel = kit.lin(colors[0]), kit.lin(colors[1])

        def face(verts, value):
            for corner in tmp.faces.new(verts).loops:
                corner[col] = value

        for right, up, out, w, h, far in sides:
            right, up, out = Vector(right), Vector(up), Vector(out)
            at = lambda u, v, d=0.0: tmp.verts.new(right * u + up * v + out * (far - d))
            a, b = w - frame, h - frame
            outer = [at(-w, -h), at(w, -h), at(w, h), at(-w, h)]
            around = [(-a, -b + cut), (-a + cut, -b), (a - cut, -b), (a, -b + cut), (a, b - cut), (a - cut, b), (-a + cut, b), (-a, b - cut)]
            rim, foot = [at(u, v) for u, v in around], [at(u, v, deep) for u, v in around]
            for i in range(4):                                     # the frame: a corner, then the beam to the next one
                face((outer[i], rim[2 * i + 1], rim[2 * i]), paint)
                face((outer[i], outer[(i + 1) % 4], rim[(2 * i + 2) % 8], rim[2 * i + 1]), paint)
            for i in range(8):
                j = (i + 1) % 8
                face((rim[i], rim[j], foot[j], foot[i]), paint)
            face(foot, panel)
        face([tmp.verts.new(v) for v in ((-x, y, -z), (x, y, -z), (x, -y, -z), (-x, -y, -z))], paint)
        bmesh.ops.remove_doubles(tmp, verts=tmp.verts, dist=1e-4)
        self._take(tmp, None, SOLID, False, Matrix.Identity(4))
        return self

    def dressed(self, faces):
        """One skin with a painting on it. `faces` are (corners, their places in the picture)."""
        tmp = self._fresh()
        uv = tmp.loops.layers.uv.new('UVMap')
        for corners, spots in faces:
            f = tmp.faces.new([tmp.verts.new(corner) for corner in corners])
            f.material_index = DRESSED
            for corner, spot in zip(f.loops, spots):
                corner[uv].uv = spot
        bmesh.ops.remove_doubles(tmp, verts=tmp.verts, dist=1e-4)
        self._take(tmp, '#ffffff', DRESSED, False, Matrix.Identity(4))
        return self

    def ring(self, outer, inner, z, color, mat=SOLID, quiet=False):
        """A flat band between two outlines with the same number of corners."""
        tmp = self._fresh()
        low = [tmp.verts.new((x, y, z)) for x, y in outer]
        high = [tmp.verts.new((x, y, z)) for x, y in inner]
        for i in range(len(outer)):
            j = (i + 1) % len(outer)
            tmp.faces.new((low[i], low[j], high[j], high[i]))
        self._take(tmp, color, mat, False, Matrix.Identity(4), quiet)
        return self

    def walls(self, rings, colors, lid=None, bottom=None, mat=SOLID, quiet=False):
        """Walls from outline to outline, from the top down. `rings` are (outline, height), `colors` one for every wall.
        `lid` and `bottom` close it with a colour."""
        tmp = self._fresh()
        col = tmp.loops.layers.float_color['Col']
        rows = [[tmp.verts.new((x, y, z)) for x, y in corners] for corners, z in rings]
        for (upper, lower), color in zip(zip(rows, rows[1:]), colors):
            value = kit.lin(color)
            for i in range(len(upper)):
                j = (i + 1) % len(upper)
                f = tmp.faces.new((lower[i], lower[j], upper[j], upper[i]))
                for corner in f.loops:
                    corner[col] = value
        for row, color, turned in ((rows[0], lid, False), (rows[-1], bottom, True)):
            if color:
                f = tmp.faces.new(list(reversed(row)) if turned else row)
                for corner in f.loops:
                    corner[col] = kit.lin(color)
        self._take(tmp, None, mat, False, Matrix.Identity(4), quiet)
        return self

    def sides(self, upper, z1, lower, z2):
        """The frames of a wall between two outlines, one for every side: (frame, width, height). In such a frame x runs to the
        right along the side as seen from outside, z up the wall, and -y sticks out of it; its middle is 0."""
        made = []
        count = len(upper)
        for i in range(count):
            j = (i + 1) % count
            a, b = Vector((*lower[i], z2)), Vector((*lower[j], z2))
            c, d = Vector((*upper[j], z1)), Vector((*upper[i], z1))
            x = (b - a).normalized()
            up = ((c + d) / 2 - (a + b) / 2)
            tall = up.length
            z = up.normalized()
            made.append((turn_to(x, z.cross(x), z, (a + b + c + d) / 4), ((b - a).length + (c - d).length) / 2, tall))
        return made

    def bolt(self, a, b, color='#e9fbff', **more):
        """Lightning from `a` to `b`: see `strokes`."""
        for points, sizes in strokes(a, b, **more):
            for p, q, r1, r2 in zip(points, points[1:], sizes, sizes[1:]):
                along = q - p
                self.cyl(r1, along.length * 1.03, r2=r2, seg=5, color=color, mat=GLOW, caps=False,
                         **dict(zip(('at', 'rot'), ((p + q) / 2, along.to_track_quat('Z', 'Y').to_euler()))))
        return self

    def finish(self, collection, materials, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), sharp=38, fade=None):
        """Make the object. `fade` = (from, to): so many metres below zero it begins to dissolve into the haze, and is gone."""
        self.bm.normal_update()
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
        # Light has no outline, and a stain neither: the pen leaves faces with this mark alone.
        count = len(mesh.polygons)
        quiet, made_of = [False] * count, [0] * count
        mesh.attributes['quiet'].data.foreach_get('value', quiet)
        mesh.polygons.foreach_get('material_index', made_of)
        mark = mesh.attributes.new('freestyle_face', 'BOOLEAN', 'FACE')
        mark.data.foreach_set('value', [bool(q) or m in (GLOW, HEX, BEAM, FLASH) for q, m in zip(quiet, made_of)])
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location, obj.rotation_euler, obj.scale = at, rot, scale
        obj.color = (*(fade or (15, 30)), 0, 1)            # colours cannot be negative: metres below zero
        collection.objects.link(obj)
        return obj


class LightPart(Part):
    """The same shapes for the game: no rounded edges, round things with few sides, and none of the sides that a builder hides."""

    light = True

    @staticmethod
    def around(r, seg):
        """How many sides something round needs."""
        return min(seg, max(5, int(5 + 4 * r)))

    def box(self, size, at=(0, 0, 0), rot=(0, 0, 0), color='#ffffff', bevel=0.0, seg=1, mat=SOLID, hide=()):
        tmp = self._fresh()
        bmesh.ops.create_cube(tmp, size=1.0, matrix=Matrix.Diagonal((*size, 1)))
        if hide:
            tmp.normal_update()
            gone = [Vector(kit.SIDES[side][0]) for side in hide]
            bmesh.ops.delete(tmp, geom=[f for f in tmp.faces if any(f.normal.dot(way) > 0.9 for way in gone)], context='FACES')
        self._take(tmp, color, mat, False, kit.place(at, rot))
        return self

    def cyl(self, r, h, seg=16, r2=None, **more):
        return super().cyl(r, h, seg=self.around(max(r, r2 or 0), seg), r2=r2, **more)

    def lathe(self, profile, seg=24, **more):
        return super().lathe(profile, seg=self.around(max(r for r, _ in profile), seg), **more)

    def tube(self, path, r, color='#ffffff', seg=12, **more):
        return super().tube(path, r, color, seg=min(seg, 4 if r < 0.08 else 5), **more)

    def torus(self, big, small, seg=(18, 8), **more):
        return super().torus(big, small, seg=(self.around(big, seg[0]), 4), **more)

    def ball(self, r, seg=(16, 10), **more):
        return super().ball(r, seg=(min(seg[0], 8), min(seg[1], 5)), **more)
