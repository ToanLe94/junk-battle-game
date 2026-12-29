"""What lies around the Jupiter arena, for the game: the sky with every cloud that is far away, as one picture once around, and a
few single clouds, which the game sets down around the decks as sheets that face the camera.

They are the sky and the clouds of render.py, seen from the middle of the arena, and they go through the same painter's filter.
Both pictures are kept in the temporary folder: taking them again takes a few minutes.
"""

import hashlib
import os
import random
import tempfile
from math import cos, degrees, hypot, pi, radians, sin, tan

import bpy
import numpy as np
from mathutils import Vector

import clouds
import layout
import sky
import stage

EYE = 8.0                           # metres above the hub: about where the camera of a player is
NEAR = 160.0                        # clouds nearer to the hub than this stand in the game one by one, the others are in the picture

# The picture of the sky: two strips, one below the other, each once around half of the horizon.
STRIP = (4096, 1024)
DOTS = STRIP[0] / 180               # to a degree, along the horizon
ROWS = [(-25.0, 0), (-8.0, 152), (20.0, 684), (60.0, 1024)]         # degrees above the horizon, and the row of a strip that shows them
EVEN = 6                            # so many rows at both ends of a strip have one colour, which goes on to straight above and below
# The picture of the clouds.
SHEET, TILE = (2048, 1024), (682, 341)
KINDS = [0, 1, 2, 3, 4, 8, 9, 10, 11]                               # of clouds.lumps(): heaps up to 7, smooth billows from 8 on
HEAPS = 5


# --- taking pictures, and the painter's filter ---

def dots(image):
    """The dots of a picture as they are on the screen, the lowest row first."""
    wide, tall = image.size
    all_ = np.empty(wide * tall * 4, np.float32)
    image.pixels.foreach_get(all_)
    return all_.reshape(tall, wide, 4)


def photograph(wide, tall):
    """Render the scene as it is, and give back its dots."""
    scene = bpy.context.scene
    path = os.path.join(tempfile.gettempdir(), f'jupiter-photo-{os.getpid()}.png')
    render = scene.render
    render.resolution_x, render.resolution_y, render.resolution_percentage = wide, tall, 100
    render.image_settings.color_mode, render.filepath = 'RGBA', path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path)
    image.colorspace_settings.name = 'Non-Color'
    found = dots(image).copy()
    bpy.data.images.remove(image)
    os.remove(path)
    return found


def brushed(picture, size):
    """The painter's filter of stage.finish, with a brush so many dots wide. It empties the scene."""
    tall, wide = picture.shape[:2]
    scene = stage.reset(1)
    image = bpy.data.images.new('raw', wide, tall)                  # its dots are taken as they are on the screen
    rgba = np.ones((tall, wide, 4), np.float32)
    rgba[..., :3] = picture
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    tree = bpy.data.node_groups.new('brush', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    raw, filter_, end = (tree.nodes.new(kind) for kind in ('CompositorNodeImage', 'CompositorNodeKuwahara', 'NodeGroupOutput'))
    raw.image = image
    for key, value in dict(Size=size, Uniformity=3, Sharpness=0.8, Type='Anisotropic').items():
        filter_.inputs[key].default_value = value
    tree.links.new(raw.outputs['Image'], filter_.inputs['Image'])
    tree.links.new(filter_.outputs[0], end.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True
    scene.camera = stage.camera('eye', (0, 0, 0), 0, 0)
    return photograph(wide, tall)[..., :3]


def blurred(x, reach):
    """Three boxes make a soft blur."""
    r = max(1, round(reach / 2))
    for axis in (0, 1):
        for _ in range(3):
            pad = [(r + 1, r) if a == axis else (0, 0) for a in range(x.ndim)]
            sums = np.cumsum(np.pad(x, pad, mode='edge'), axis=axis, dtype=np.float64)
            high = np.take(sums, range(2 * r + 1, sums.shape[axis]), axis=axis)
            low = np.take(sums, range(0, sums.shape[axis] - 2 * r - 1), axis=axis)
            x = ((high - low) / (2 * r + 1)).astype(np.float32)
    return x


def sample(picture, x, y):
    """The colours at places between the dots. Outside the picture its edge goes on."""
    tall, wide = picture.shape[:2]
    x, y = np.clip(x - 0.5, 0, wide - 1.001), np.clip(y - 0.5, 0, tall - 1.001)
    i, j = x.astype(np.int32), y.astype(np.int32)
    u, v = (x - i)[..., None], (y - j)[..., None]
    return (picture[j, i] * (1 - u) + picture[j, i + 1] * u) * (1 - v) + (picture[j + 1, i] * (1 - u) + picture[j + 1, i + 1] * u) * v


# --- the sky ---

def far_sea(air):
    """The sea of clouds from where the single ones end to the horizon, as it looks from the decks. (clouds.sea is for whoever
    looks down on it from high above.)"""
    dice = air.dice
    #    distance, how many, size, how far below the horizon their tops are (degrees), flatness, light, haze
    for r, count, size, below, flat, bias, dim in (
            (185, 24, 36, 6.9, 0.72, 0.0, 0.05), (222, 26, 44, 6.1, 0.70, 0.0, 0.02), (278, 28, 52, 5.2, 0.60, 0.01, 0.02), (350, 32, 64, 4.4, 0.50, 0.0, 0.03),
            (445, 36, 80, 3.7, 0.40, 0.01, 0.06), (570, 39, 104, 3.1, 0.30, 0.01, 0.10), (730, 42, 136, 2.6, 0.22, 0.01, 0.16), (930, 45, 176, 2.2, 0.16, 0.01, 0.22)):
        for i in range(count):
            a = 2 * pi * (i + dice.uniform(-0.4, 0.4)) / count + r * 0.013
            far, s = r * dice.uniform(0.92, 1.08), size * dice.uniform(0.75, 1.3)
            f = flat * dice.uniform(0.85, 1.15)
            z = EYE - far * tan(radians(below)) - s * f * 1.05 + dice.uniform(-0.10, 0.04) * size
            air.put(far * sin(a), far * cos(a), z, s, f, bias + dice.uniform(-0.06, 0.05), dim, foot=0.1)


VIEWS, TILT = 8, 17.5                                               # so many photographs once around, and how far up they look (degrees)
HALF_WIDE, HALF_TALL = 0.625, 1.085                                 # what they show to either side, as tangents


def is_near(name, x, y):
    """Does this cloud stand in the game, or is it part of the picture? The great tower and the banks belong together."""
    return hypot(x, y) < NEAR and not name.startswith('hero far')


def take_sky():
    """The sky and the far clouds as straight photographs: [(bearing, colours, how much of a dot is cloud)]."""
    scene = stage.reset(32)
    skies, veil = stage.collection('sky'), stage.collection('clouds')
    air = clouds.Sky(veil, clouds.kept(), clouds.cloud_material())
    far_sea(air)
    clouds.heroes(air)
    for cloud in veil.objects:
        cloud.hide_render = is_near(cloud.name, *cloud.location.xy)
    ball = stage.dome(skies, sky.painted(wall=False), deep=(-3.2, -6.0))
    scene.render.film_transparent = True
    scene.render.use_compositing = False
    far = DOTS * degrees(1)
    wide, tall = round(2 * HALF_WIDE * far), round(2 * HALF_TALL * far)
    found = []
    for k in range(VIEWS):
        bearing = -180 + 360 * (k + 0.5) / VIEWS
        eye = stage.camera(f'eye.{k}', (0, 0, EYE), bearing, -TILT)
        eye.data.sensor_fit, eye.data.sensor_height, eye.data.lens = 'VERTICAL', 36, 18 / HALF_TALL
        scene.camera = eye
        ball.hide_render = False
        colors = photograph(wide, tall)[..., :3]
        ball.hide_render = True
        found.append((bearing, colors, photograph(wide, tall)[..., 3:]))
    return found


def rolled_out(photographs):
    """The same as one picture once around, as many dots to a degree everywhere: (colours, clouds), the lowest row first."""
    low, high = ROWS[0][0], ROWS[-1][0]
    az = (np.arange(2 * STRIP[0]) + 0.5) / DOTS - 180
    up = np.radians(low + (np.arange(round((high - low) * DOTS)) + 0.5) / DOTS)[:, None]
    whole = np.zeros((len(up), len(az), 4), np.float32)
    share = 180 / VIEWS
    for bearing, colors, cover in photographs:
        off = (az - bearing + 180) % 360 - 180
        seen = np.nonzero(np.abs(off) < share + 3)[0]
        a = np.radians(off[seen])[None, :]
        ahead, t = np.cos(up) * np.cos(a), radians(TILT)
        depth = ahead * cos(t) + np.sin(up) * sin(t)
        x, y = np.cos(up) * np.sin(a) / depth, (np.sin(up) * cos(t) - ahead * sin(t)) / depth
        tall, wide = colors.shape[:2]
        found = sample(np.concatenate([colors, cover], axis=2), (x / HALF_WIDE + 1) / 2 * wide, (y / HALF_TALL + 1) / 2 * tall)
        weight = np.clip((share + 3 - np.abs(off[seen])) / 6, 0, 1)
        whole[:, seen] += found * weight[None, :, None]
    return whole[..., :3], whole[..., 3:]


def row_of(up):
    """The row of a strip that shows this height above the horizon, counted from below."""
    return np.interp(up, [r[0] for r in ROWS], [r[1] for r in ROWS])


def height_of(row):
    return np.interp(row, [r[1] for r in ROWS], [r[0] for r in ROWS])


def place(east, along, up):
    """Where the sky lies in its picture, from (0, 0) at the upper left corner to (1, 1): in the half to the `east` or the other
    one, `along` from its left end (0) to its right end (1), and `up` in degrees. All above the highest row looks like that, and
    all below the lowest."""
    row = float(np.clip(row_of(up), EVEN / 2, STRIP[1] - EVEN / 2))
    return (0.5 + along * (STRIP[0] - 1)) / STRIP[0], ((STRIP[1] - row) / STRIP[1] + east) / 2


def paint_sky():
    colors, cover = rolled_out(take_sky())
    dot = DOTS * degrees(1 / layout.LENS)                           # what a dot of the reference is in this picture
    across, pad, halves = colors.shape[1], 64, []
    for start in (0, STRIP[0]):                                     # the whole is too wide for the filter
        piece = np.arange(start - pad, start + STRIP[0] + pad) % across                # it needs to see beyond the ends, or there is a seam
        broad, fine = (brushed(colors[:, piece], size * dot) for size in (18, 7))
        halves.append((fine + (broad - fine) * np.clip(blurred(cover[:, piece], 9 * dot), 0, 1))[:, pad:-pad])
    whole = np.concatenate(halves, axis=1)
    soft = (np.roll(whole, 1, axis=0) + whole + np.roll(whole, -1, axis=0)) / 3
    up = height_of(np.arange(STRIP[1]) + 0.5)
    x, y = np.arange(across)[None, :] + 0.5, ((up - ROWS[0][0]) * DOTS)[:, None]
    fine_rows = ((up > ROWS[1][0]) & (up < ROWS[2][0]))[:, None, None]             # elsewhere three rows become one
    rows = np.where(fine_rows, sample(whole, x, y), sample(soft, x, y))
    for start, end, color in ((-15.0, height_of(EVEN), sky.color(clouds.HAZE)), (46.0, height_of(STRIP[1] - EVEN), rows[-40:].mean(axis=(0, 1)))):
        rows += (color - rows) * sky.step(start, end, up)[:, None, None]
    return np.concatenate([rows[:, STRIP[0]:], rows[:, :STRIP[0]]])                # the lowest row first: the eastern half is the lower one


# --- the clouds nearby ---

DOWN = radians(20.0)                                                # how far one looks down on them
FLAT = 0.72


def frames(meshes):
    """What each of the pictures shows, in the metres of a lump: from left to right and from low to high, with its middle at 0."""
    found = []
    for kind in KINDS:
        co = np.empty(len(meshes[kind].vertices) * 3, np.float32)
        meshes[kind].vertices.foreach_get('co', co)
        x, y, z = co.reshape(-1, 3)[co.reshape(-1, 3)[:, 2] > -0.45].T              # below that it has faded away
        up = y * sin(DOWN) + z * FLAT * cos(DOWN)
        found.append((x.min() - 0.08, x.max() + 0.08, up.min() - 0.05, up.max() + 0.08))
    return found


def take_clouds():
    """Every kind as a photograph with square dots: colours, how sure they are, and how much of a dot is cloud."""
    scene = stage.reset(64)
    veil = stage.collection('clouds')
    scene.render.film_transparent = True
    scene.render.use_compositing = False
    meshes = clouds.kept()
    air = clouds.Sky(veil, meshes, clouds.cloud_material())
    found = []
    for kind, (left, right, low, high) in zip(KINDS, frames(meshes)):
        obj = bpy.data.objects.new(f'cloud.{kind}', meshes[kind])
        obj.scale, obj.color = (1, 1, FLAT), (0.5, 0.0, 0.6, 0.0)
        veil.objects.link(obj)
        eye = stage.camera(f'eye.{kind}', (0, 0, 0), 0, degrees(DOWN))
        x, up = (left + right) / 2, (low + high) / 2
        eye.location = Vector((x, 0, 0)) + Vector((0, sin(DOWN), cos(DOWN))) * up - Vector((0, cos(DOWN), -sin(DOWN))) * 20
        eye.data.type, eye.data.sensor_fit, eye.data.ortho_scale = 'ORTHO', 'HORIZONTAL', right - left
        scene.camera = eye
        photo = photograph(round((right - left) * 300), round((high - low) * 300))
        bpy.data.objects.remove(obj)
        cover = photo[..., 3:]
        found.append((photo[..., :3], cover, np.maximum(cover, sky.step(0.60, 0.80, blurred(cover, 16)))))      # one sees through its folds: close them
    return found


def spread(colors, cover):
    """Carry the colours of a cloud on beyond its edge, so that nothing dark shines through where the edge is soft."""
    done, weight = colors * cover, cover.copy()
    for reach in (3, 8, 20, 60, 180):
        near, much = blurred(colors * cover, reach), blurred(cover, reach)
        free = np.clip(1 - weight, 0, 1)
        done += near * free
        weight += much * free
    return done / np.maximum(weight, 1e-4)


def paint_clouds():
    whole = np.zeros((SHEET[1], SHEET[0], 4), np.float32)
    whole[..., :3] = sky.color(clouds.HAZE)
    for n, (colors, sure, cover) in enumerate(take_clouds()):
        colors = brushed(spread(colors, sure), 12)
        cover = brushed(np.repeat(cover, 3, axis=2), 8)[..., :1]
        photo = np.concatenate([colors, cover], axis=2)
        x0, y0 = tile(n)
        tall, wide = photo.shape[:2]
        reach = max(1, round(wide / TILE[0]))
        x, y = np.meshgrid((np.arange(TILE[0]) + 0.5) / TILE[0] * wide, (np.arange(TILE[1]) + 0.5) / TILE[1] * tall)
        whole[y0:y0 + TILE[1], x0:x0 + TILE[0]] = sample(blurred(photo, reach) if reach > 1 else photo, x, y)
    return whole


def tile(n):
    """The lower left corner of a picture on the sheet, in dots."""
    return n % 3 * TILE[0], n // 3 * TILE[1]


class Plan(clouds.Sky):
    """Writes down the clouds that clouds.py would put into the sky. It throws the same dice."""

    def __init__(self, seed=5):
        self.dice, self.meshes, self.clouds = random.Random(seed), range(12), []

    def put(self, x, y, z, size, flat=0.8, bias=0.0, dim=0.0, foot=0.0, turn=None, lean=0.0, calm=False, deep=1.0, name='cloud'):
        lump = self.dice.choice(self.meshes[8:] if calm else self.meshes[:8])
        wide = self.dice.uniform(0.85, 1.1)
        if turn is None:
            self.dice.uniform(0, 2 * pi)
        self.clouds.append(dict(at=(x, y, z), size=size / 1.7, wide=wide, flat=flat, bias=bias, dim=dim, name=name, kind=HEAPS + (lump - 8) % 4 if lump >= 8 else lump % HEAPS))


def nearby():
    """The clouds that the game sets down one by one."""
    plan = Plan()
    clouds.sea(plan)
    clouds.heroes(plan)
    return [c for c in plan.clouds if is_near(c['name'], *c['at'][:2])]


# --- what the game gets ---

def kept(name, make):
    """What `make` paints, kept in the temporary folder as long as the scripts it comes from stay the same."""
    sources = [open(module.__file__, encoding='utf-8').read() for module in (clouds, sky, stage)] + [open(__file__, encoding='utf-8').read()]
    path = os.path.join(tempfile.gettempdir(), f'jupiter-{name}-{hashlib.md5("".join(sources).encode()).hexdigest()[:10]}.npy')
    if not os.path.exists(path):
        half = f'{path}.{os.getpid()}.npy'
        np.save(half, (np.clip(make(), 0, 1) * 255 + 0.5).astype(np.uint8))
        os.replace(half, path)
    return np.load(path).astype(np.float32) / 255


def sky_picture():
    return kept('backdrop', paint_sky)


def cloud_picture():
    return kept('clouds', paint_clouds)
