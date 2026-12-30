"""How things look: paint in flat steps of light with the marks of a brush, ice, lava, and light that shines by itself.

In the four pictures the sun stands on the right and a little behind for every one of the cameras, so it goes round with them
(stage.py). What the shaders need to know about it they ask the camera."""

import bpy
from mathutils import Vector

import paint
from nodes import Graph

SUN = Vector((0.624, 0.154, 0.766)).normalized()       # towards the sun, as the camera stands: right, away from it, up
FILL = Vector((-0.30, -0.86, 0.40)).normalized()       # what the sky and the ground throw back comes from the camera's side
LEFT = Vector((-0.80, -0.38, 0.46)).normalized()       # where the sky is brighter for what stands in the shade: it tells the planes of a rock apart

# What a colour is multiplied with in the sun, on a side the sun grazes, in the shade that some light still reaches, and in the dark.
BRIGHT, MID, SOFT, DARK = (1.0, 1.0, 1.0), (0.60, 0.62, 0.67), (0.225, 0.275, 0.365), (0.095, 0.115, 0.170)
AIR = '#5b5566'         # what lies far away takes on this colour
ICY_NOOK = (0.22, 0.37, 0.52)                          # what is left of the colour of ice and snow in corners


def fresh(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    return material, Graph(material.node_tree)


def corners_color(g):
    return g.attribute('Col', 'Color')


def turned(g, way):
    """A direction as the camera sees it (right, away, up), as a direction in the world. The camera's own up tilts; the world's does not."""
    right = g.out(g.add('ShaderNodeVectorTransform', {'Vector': (1, 0, 0)}, vector_type='VECTOR', convert_from='CAMERA', convert_to='WORLD'))
    rx, ry, _ = g.xyz(right)
    return g.join(rx * way.x - ry * way.y, ry * way.x + rx * way.y, way.z)


def light_on(g, normal=None):
    """How much of the sun a white wall gets: 0 in the shade, 1 when it looks straight at it."""
    white = g.add('ShaderNodeBsdfDiffuse', {'Color': (1, 1, 1, 1), 'Normal': normal})
    return g.out(g.add('ShaderNodeRGBToBW', {'Color': g.out(g.add('ShaderNodeShaderToRGB', {'Shader': g.out(white)}))}))


def toon(g, normal=None, mid=MID, soft=SOFT, dark=DARK, wild=1.0, both=False, half=None):
    """The light on a white wall in four flat steps, with an edge as a brush would leave it; with `both`, also whether the sun is there.
    `half` is one more step, for ground that turns away from the sun just a little."""
    light, here = light_on(g, normal), g.here()
    wobble = (g.noise(here, 0.9, 2, 0.6) - 0.5) * 0.12 * wild
    way = normal if normal is not None else g.normal()
    fill = g.step(0.18, 0.42, g.vec('DOT_PRODUCT', way, turned(g, FILL)) + wobble)
    shade = g.mix(fill, dark, soft)
    if half is None:
        lit = g.mix(g.step(0.56, 0.62, light + wobble * 0.5), mid, BRIGHT)
    else:
        lit = g.mix(g.step(0.500, 0.525, light + wobble * 0.8), mid, half)
        lit = g.mix(g.step(0.655, 0.680, light + wobble * 0.7), lit, BRIGHT)
    sunny = g.step(0.08, 0.14, light + wobble * 0.4)
    tone = g.mix(sunny, shade, lit)
    return (tone, sunny) if both else tone


def carved(g, mid, light, soft, dark, wild=1.0, bright=BRIGHT, left=0.58):
    """Light on rock and ice that is cut into planes: two steps in the sun, and three in the shade, by how far a plane turns to the
    left: beyond `left` it is lighter. Also whether the sun is there."""
    sun, here = light_on(g), g.here()
    wobble = (g.noise(here, 0.9, 2, 0.6) - 0.5) * 0.10 * wild
    turn = g.vec('DOT_PRODUCT', g.normal(), turned(g, LEFT)) + wobble
    shade = g.mix(g.step(-0.03, 0.02, turn), dark, soft)
    shade = g.mix(g.step(left - 0.03, left + 0.04, turn), shade, light)
    lit = g.mix(g.step(0.56, 0.62, sun + wobble * 0.5), mid, bright)
    sunny = g.step(0.08, 0.14, sun + wobble * 0.4)
    return g.mix(sunny, shade, lit), sunny


def close(g, distance=1.6):
    """How dark it is in corners: 1 in the open."""
    return g.out(g.add('ShaderNodeAmbientOcclusion', {'Distance': distance}, samples=12), 'AO')


def heated(g, color):
    """What lava below shines on: `heat` is an attribute of the walls above it."""
    heat = g.attribute('heat')
    flicker = 0.86 + (g.noise(g.here(), 0.7, 2, 0.6) - 0.5) * 0.9
    warm = g.math('MULTIPLY', heat, flicker, clamp=True)
    color = g.mix(g.step(0.02, 0.40, warm) * 0.75, color, g.mix(1.0, color, (0.95, 0.42, 0.28), 'MULTIPLY'))
    color = g.mix(g.step(0.25, 0.85, warm) * 0.72, color, '#b8431c')
    color = g.mix(g.step(0.70, 1.0, warm) * 0.75, color, '#f47a22')
    return color, g.tint('#ff5a14', g.step(0.55, 1.0, warm) * 0.14)


def finish(g, material, color, glow=None, cover=None, corner=0.55, reach=1.6, air=0.5, nook=(0.30, 0.33, 0.42)):
    """The last steps for everything solid: corners (`nook` is what is left of a colour there), and the air in between."""
    if corner:
        color = g.mix(g.step(0.92, 0.42, close(g, reach)) * corner, color, g.mix(1.0, color, nook, 'MULTIPLY'))
    if air:
        color = g.mix(g.step(110, 520, g.far(), 'LINEAR') * air, color, AIR)
    shine = g.out(g.add('ShaderNodeEmission', {'Color': color}))
    if cover is not None:
        shine = g.out(g.add('ShaderNodeMixShader', {0: cover, 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: shine}))
    g.add('ShaderNodeOutputMaterial', {'Surface': shine})
    g.add('ShaderNodeOutputAOV', {'Color': glow if glow is not None else (0, 0, 0, 1)}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'


def lit_only(g, cover):
    """Light throws no shadow: it is clear for whatever asks about shadows."""
    return cover * (1.0 - g.out(g.add('ShaderNodeLightPath'), 'Is Shadow Ray'))


# --- the ground ---

def picture(name, dots):
    """An array (height x width x 3, 0 to 1, the first row at the bottom) as an image that holds numbers, not colours."""
    import numpy as np
    high, wide = dots.shape[:2]
    image = bpy.data.images.new(name, wide, high, alpha=False, float_buffer=high <= 2048)
    image.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((high, wide, 4), np.float32)
    rgba[..., :3] = dots
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    image.pack()
    return image


def ground(maps, bare=False):
    """The ground, lit; or `bare`, nothing but its colours, for the picture that the game lays on it."""
    material, g = fresh('ground')
    x, y, z = g.xyz(g.here())
    flat = g.join(x, y, 0)
    spot = g.join((x - paint.MIDDLE[0]) / paint.SIZE + 0.5, (y - paint.MIDDLE[1]) / paint.SIZE + 0.5, 0)

    def read(name):
        node = g.add('ShaderNodeTexImage', {'Vector': spot}, image=picture(name, maps[name]), interpolation='Cubic' if name != 'marks' else 'Linear', extension='EXTEND')
        parts = g.add('ShaderNodeSeparateColor', {'Color': g.out(node)})
        return [g.out(parts, i) for i in range(3)]

    ice, mars, snow = read('borders')
    burnt, rubble, grey = read('dust')
    track, crack, sweep = read('marks')
    pale = read('tones')[0]
    n = lambda scale, detail=3, rough=0.6, twist=0.0, at=flat: g.noise(at, scale, detail, rough, twist) - 0.5
    big, middle, small, tiny = n(0.10, 4, 0.62, 0.8), n(0.34, 4, 0.62, 0.7), n(1.25, 3, 0.62, 0.5), n(5.0, 2, 0.6)
    licks = g.noise(g.vec('MULTIPLY', flat, (0.55, 1.5, 1)), 0.62, 4, 0.66, 0.9) - 0.5                   # tongues blown over the border
    ragged = big * 9.0 + middle * 4.5 + licks * 5.0 + small * 1.7 + tiny * 0.55
    ice = (ice - 0.5) * paint.SPREAD
    mars = (mars - 0.5) * paint.SPREAD

    # Moon dust: greys that lie over each other, darker flecks, and pits.
    dust = big * 0.8 + middle * 0.75 + small * 0.35 + 0.5
    moon = g.steps(dust, [(0, '#89898b'), (0.34, '#979694'), (0.44, '#a3a29e'), (0.54, '#aeada7'), (0.66, '#bdbbb4')], 0.012)
    streak = g.noise(g.vec('MULTIPLY', flat, (0.55, 1.7, 1)), 1.0, 3, 0.65, 0.6)
    moon = g.mix(g.step(0.635, 0.66, streak) * 0.55, moon, '#7f8187')
    moon = g.mix(g.step(0.345, 0.32, streak) * 0.5, moon, '#c4c4be')

    # Red sand.
    sand = g.steps(big * 0.7 + middle * 0.8 + small * 0.4 + 0.5, [(0, '#c88b60'), (0.33, '#d99c6e'), (0.43, '#e6ae7d'), (0.55, '#f0bd8e'), (0.68, '#fbd0a1')], 0.012)
    sand = g.mix(1.0, sand, g.ramp(pale + big * 0.22 + middle * 0.12, [(0.0, (0.535, 0.300, 0.285)), (0.4, (0.790, 0.560, 0.490)), (0.7, (0.880, 0.780, 0.695)), (1.0, (0.980, 0.980, 1.0))]), 'MULTIPLY')
    sand = g.mix(g.step(165, 235, g.far() + middle * 30) * 0.24, sand, '#cba487')
    sand = g.mix(g.step(0.625, 0.65, streak) * 0.5, sand, '#96502f')
    sand = g.mix(rubble * g.step(-0.10, 0.06, small + middle * 0.6) * 0.75, sand, '#8a4629')

    # Ice: a floor of clear blue slabs with white seams, frost blown over it, and snow.
    bent = g.vec('ADD', flat, g.vec('SCALE', g.vec('SUBTRACT', g.noise(flat, 0.45, 1, 0.5, what='Color'), (0.5, 0.5, 0.5)), scale=1.3))
    wide, narrow = g.cells(bent, 0.165, 'DISTANCE_TO_EDGE'), g.cells(g.vec('ADD', bent, (31, 17, 0)), 0.30, 'DISTANCE_TO_EDGE')
    slab = lambda at, scale: g.out(g.add('ShaderNodeSeparateColor', {'Color': g.cells(at, scale, 'F1', 'Color')}))
    tilt = (slab(bent, 0.165) - 0.5) * 0.26 + (slab(g.vec('ADD', bent, (31, 17, 0)), 0.30) - 0.5) * 0.20
    rink = g.steps(big * 0.8 + middle * 0.40 + tilt + 0.5, [(0, '#78afc9'), (0.30, '#89c0d6'), (0.42, '#98cedf'), (0.56, '#a9d9e7'), (0.70, '#c2e6f0')], 0.05)
    fade = g.noise(flat, 0.21, 2, 0.5)
    seams = g.step(0.0095, 0.0020, wide) * g.step(0.38, 0.58, fade) * 0.80
    fine = g.step(0.0105, 0.0015, narrow) * g.step(0.52, 0.38, fade) * 0.55
    rink = g.mix(g.most(seams, fine), rink, '#eef9fc')
    white = g.steps(middle * 1.1 + small * 0.35 + big * 0.5 + 0.5, [(0, '#aecbe0'), (0.26, '#c0d8e8'), (0.38, '#d0e2ed'), (0.50, '#dfebf2'), (0.68, '#ecf4f7')], 0.012)
    waves = g.noise(g.vec('MULTIPLY', flat, (0.8, 1.25, 1)), 0.075, 3, 0.5, 0.9) * 7.5 + small * 0.10
    drift = g.step(0.62, 0.0, g.part(waves))
    white = g.mix(drift * g.step(-0.10, 0.10, middle + big * 0.6) * 0.75, white, '#93c4dc')
    # Hollows in the snow with one straight side, blue as the ice below.
    lumps = g.vec('MULTIPLY', bent, (0.85, 1.20, 1))
    hollow = g.add('ShaderNodeTexVoronoi', {'Vector': lumps, 'Scale': 0.15}, feature='F1')
    turn, lean, luck = (g.out(g.add('ShaderNodeSeparateColor', {'Color': g.out(hollow, 'Color')}), i) for i in range(3))
    across = g.vec('DOT_PRODUCT', g.vec('SUBTRACT', lumps, g.out(hollow, 'Position')), g.vec('NORMALIZE', g.join(turn - 0.5, lean - 0.5, 0)))
    white = g.mix(g.step(0.62, 0.70, luck) * g.step(0.30, 0.42, across + small * 0.5) * g.step(2.6, 1.0, across + middle * 2.0) * 0.72, white, '#9ccae0')
    # Snow lies in patches with torn edges; around them it is thin and the ice shows through.
    lies = snow + middle * 0.85 + small * 0.28 + big * 0.35
    cold = g.mix(g.step(0.30, 0.46, lies) * 0.55, rink, '#cfe4ee')
    cold = g.mix(g.step(0.50, 0.53, lies), cold, white)

    # The torn borders: first a breath of frost, then the thing itself.
    onto = g.step(-3.2, 0.6, ice + ragged * 0.45)
    color = g.mix(onto * 0.45, moon, '#c9d9e2')
    color = g.mix(g.step(-0.10, 0.12, ice + ragged * 0.45), color, cold)
    edge = mars + ragged * 0.42
    color = g.mix(g.step(-1.5, 0.2, edge + small * 1.5) * 0.35, color, '#c79a80')
    color = g.mix(g.step(-0.07, 0.07, edge), color, sand)
    red = g.step(-0.07, 0.07, edge)
    frozen = g.step(-0.10, 0.12, ice + ragged * 0.45) * (1.0 - red)

    steep = g.step(0.86, 0.66, g.xyz(g.normal())[2]) * g.step(0.70, 0.62, grey)
    walls = g.steps(small * 1.1 + middle * 0.8 + 0.5, [(0, '#6fb0d0'), (0.36, '#86c1da'), (0.50, '#9fd0e3'), (0.64, '#bfe2ee')], 0.012)
    color = g.mix(steep * frozen * 0.92, color, walls)
    color = g.mix(g.most(g.step(0.86, 0.97, grey), grey * g.step(-0.32, 0.12, middle + small * 0.6) * 0.85) * frozen, color, g.steps(middle + small * 0.5 + 0.5, [(0, '#83858f'), (0.45, '#9d9ea6'), (0.60, '#b7b8bf')], 0.02))
    # What cars and wind left.
    ink = g.mix(red, g.mix(frozen, '#6e6b64', '#6d8fa2'), '#7f4427')
    color = g.mix(g.math('MULTIPLY', track, 0.92 + small * 0.7, clamp=True) * 0.86, color, ink)
    color = g.mix(g.step(0.53, 0.85, sweep) * 0.45, color, g.mix(red, g.mix(frozen, '#c9c9c4', '#eaf8fc'), '#dca57a'))
    color = g.mix(g.step(0.47, 0.12, sweep) * 0.70, color, g.mix(red, g.mix(frozen, '#63646d', '#86b2c6'), '#8a4a2b'))
    # Flecks and grains.
    fleck = g.noise(g.vec('MULTIPLY', flat, (1.0, 1.35, 1)), 2.3, 2, 0.7, 0.4)
    loose = 1.0 - frozen
    color = g.mix(g.step(0.70, 0.715, fleck) * 0.75 * loose, color, g.mix(red, '#62646b', '#7d4227'))
    color = g.mix(g.step(0.285, 0.27, fleck) * 0.6 * loose, color, g.mix(red, '#cdcdc8', '#dc9b6d'))
    # Burnt along the lava, and cracks.
    scorched = g.step(0.30, 0.75, burnt + middle * 0.9 + small * 0.4) * loose
    color = g.mix(scorched * 0.55, color, g.mix(red, '#77706c', '#87472d'))
    color = g.mix(g.step(0.10, 0.65, crack) * 0.88, color, g.mix(red, g.mix(frozen, '#43444c', '#3f7c9f'), '#4d2a1e'))

    if bare:
        g.add('ShaderNodeOutputMaterial', {'Surface': g.out(g.add('ShaderNodeEmission', {'Color': color}))})
        return material

    # In the shade snow turns blue, sand brown and dust grey.
    mid = g.mix(red, g.mix(frozen, (0.60, 0.63, 0.69), (0.70, 0.82, 0.92)), (0.62, 0.58, 0.60))
    soft = g.mix(red, g.mix(frozen, (0.24, 0.31, 0.44), (0.23, 0.36, 0.55)), (0.23, 0.225, 0.30))
    dark = g.mix(red, g.mix(frozen, (0.14, 0.18, 0.27), (0.13, 0.23, 0.40)), (0.12, 0.11, 0.16))
    half = g.mix(red, g.mix(frozen, (0.82, 0.835, 0.865), (0.83, 0.905, 0.955)), (0.835, 0.80, 0.80))
    color = g.mix(1.0, color, toon(g, mid=mid, soft=soft, dark=dark, wild=0.7, half=half), 'MULTIPLY')
    finish(g, material, color, corner=0.42, reach=1.3, nook=g.mix(frozen, (0.30, 0.33, 0.42), ICY_NOOK))
    return material


# --- lava ---

def molten(g, at, shore=None):
    """The colours of lava: rounded plates of crust that swim in it, and bright veins where it wells up between them. How much there is
    of each colour was measured in the pictures."""
    bent = g.vec('ADD', at, g.vec('SCALE', g.vec('SUBTRACT', g.noise(at, 0.55, 2, 0.5, what='Color'), (0.5, 0.5, 0.5)), scale=1.3))
    flow = g.noise(at, 0.17, 2, 0.5, 0.4) - 0.5
    ripple = g.noise(bent, 1.5, 2, 0.6, 0.6) - 0.5
    gap = g.cells(bent, 0.37, 'F2') - g.cells(bent, 0.37, 'F1')                      # 0 in the middle of a vein, up to 0.8 on a plate
    luck = g.out(g.add('ShaderNodeSeparateColor', {'Color': g.cells(bent, 0.37, 'F1', 'Color')}))
    x = gap + (luck - 0.5) * 0.36 * g.step(0.02, 0.30, gap) + flow * 0.40 + ripple * 0.10 + 0.15
    if shore is not None:                                  # along the banks it runs hotter
        x = x - g.step(1.0, 0.1, shore) * 0.16
    color = g.steps(x, [(0.0, '#ffdb6b'), (0.110, '#fdb540'), (0.180, '#f5802a'), (0.235, '#e6521f'), (0.330, '#cb391b'), (0.445, '#8f2817'), (0.510, '#571c14'), (0.78, '#451510')], 0.014)
    shine = g.ramp(x, [(0.07, (0.34, 0.115, 0.014)), (0.20, (0.22, 0.042, 0.005)), (0.32, (0.12, 0.013, 0.002)), (0.50, (0.030, 0.003, 0.001)), (0.80, (0.010, 0.001, 0.0))])
    return color, shine


def lava():
    material, g = fresh('lava')
    x, y, _ = g.xyz(g.here())
    color, shine = molten(g, g.join(x, y, 0), g.attribute('shore'))
    finish(g, material, color, glow=shine, corner=0)
    return material


def fall():
    """Lava that falls: red and orange, with short streaks of yellow that run down it. Its texture runs across (u, in metres) and down
    (v); `gone` is how many metres it has come since it began."""
    material, g = fresh('fall')
    u, v, _ = g.xyz(g.out(g.add('ShaderNodeUVMap', uv_map='UVMap')))
    gone, edge = g.attribute('gone'), g.attribute('edge')                         # `edge` is 0 on its rims, 1 inside
    wave = g.noise(g.join(u * 0.5, v * 0.14, 3.0), 1.0, 2, 0.5) - 0.5
    broad = g.noise(g.join(u * 1.05 + wave * 1.2, v * 0.24, 0.0), 1.0, 2, 0.5, 0.2) - 0.5
    thin = g.noise(g.join(u * 2.5 + wave * 2.0, v * 0.46, 7.0), 1.0, 2, 0.5, 0.2) - 0.5
    lip = g.step(1.6, 3.4, gone) * g.step(7.0, 4.0, gone)                         # it is hottest where it turns over the edge, and along its sides
    x = broad * 1.35 + thin * 1.05 + 0.385 + lip * 0.13 + g.step(0.70, 0.30, edge) * 0.10 - g.step(9, 46, gone, 'LINEAR') * 0.06
    color = g.steps(x, [(0.0, '#6f1f14'), (0.27, '#a62c17'), (0.35, '#d8411b'), (0.43, '#ee5f1f'), (0.51, '#f98427'), (0.59, '#fdb038'), (0.68, '#ffd75c'), (0.80, '#ffeb95')], 0.022)
    shine = g.ramp(x, [(0.30, (0.05, 0.006, 0.001)), (0.48, (0.15, 0.022, 0.003)), (0.68, (0.30, 0.095, 0.012))])
    cover = g.step(0.36, 0.42, edge * 0.62 + (broad * 1.1 + thin * 0.5 + 0.5) * 0.55 - g.step(14, 46, gone, 'LINEAR') * 0.30)
    finish(g, material, color, glow=g.tint(shine, cover), cover=cover, corner=0)
    return material


# --- ice, rock and snow ---

def ice():
    """Facets of ice: the colours of the corners, lighter along the edges, with clouds and hair cracks inside."""
    material, g = fresh('ice')
    base, here = corners_color(g), g.here()
    x, y, z = g.xyz(here)
    clouds = g.noise(g.join(x, y, z * 0.55), 0.42, 4, 0.62, 0.8) - 0.5
    color = g.tint(base, 1.0 + g.step(0.045, 0.075, clouds) * 0.20 - g.step(-0.04, -0.075, clouds) * 0.17)
    bent = g.vec('ADD', here, g.vec('SCALE', g.vec('SUBTRACT', g.noise(here, 0.3, 2, 0.5, what='Color'), (0.5, 0.5, 0.5)), scale=3.0))
    vein = g.step(0.022, 0.006, g.cells(g.vec('MULTIPLY', bent, (1.0, 1.0, 0.5)), 0.24, 'DISTANCE_TO_EDGE')) * g.step(-0.02, 0.10, clouds)
    color = g.mix(vein * 0.16, color, '#d6eff8')
    tone, sunny = carved(g, (0.40, 0.50, 0.58), (0.34, 0.39, 0.44), (0.150, 0.200, 0.255), (0.055, 0.075, 0.115), bright=(0.70, 0.78, 0.83))
    color = g.mix(1.0, color, tone, 'MULTIPLY')
    # Light catches in the edges, as wide as a hand is long, here more and there less.
    far = g.attribute('rim')
    rim = far + (g.noise(here, 1.3, 2, 0.6) - 0.5) * 0.09
    color = g.mix(g.step(0.090, 0.040, rim) * g.step(-5.0, -4.0, far) * 0.55, color, g.mix(sunny, '#86bfd5', '#e4f6fb'))
    color = g.mix(g.step(-4.0, -5.0, far) * 0.90, color, g.mix(g.step(-7.0, -8.0, far), g.mix(sunny, '#9cc6dc', g.mix(g.step(0.02, 0.05, clouds), '#dbe8f0', '#e8f1f6')), g.mix(sunny, '#c4e2ee', '#f4fbfd')))
    color, shine = heated(g, color)
    finish(g, material, color, glow=shine, corner=0.6, reach=2.4, nook=ICY_NOOK)
    return material


def crystal():
    """The tall crystals: clear ice with light in it."""
    material, g = fresh('crystal')
    base, here = corners_color(g), g.here()
    clouds = g.noise(g.vec('MULTIPLY', here, (1, 1, 0.4)), 0.55, 3, 0.6, 0.8) - 0.5
    color = g.tint(base, 1.0 + g.step(0.04, 0.07, clouds) * 0.16 - g.step(-0.05, -0.08, clouds) * 0.15)
    tone, sunny = carved(g, (0.62, 0.81, 0.89), (0.31, 0.45, 0.56), (0.105, 0.22, 0.36), (0.045, 0.110, 0.205), wild=0.5)
    color = g.mix(1.0, color, tone, 'MULTIPLY')
    rim = g.attribute('rim') + (g.noise(here, 1.1, 2, 0.6) - 0.5) * 0.10
    color = g.mix(g.step(0.085, 0.040, rim) * 0.72, color, g.mix(sunny, '#8ed0e2', '#e2f8fb'))
    finish(g, material, color, glow=g.tint('#58c8ff', 0.010), corner=0.40, reach=1.2, nook=ICY_NOOK)
    return material


def rock(name='rock', light=(0.34, 0.33, 0.36), soft=(0.138, 0.134, 0.158), dark=(0.057, 0.059, 0.080), air=0.5, mid=(0.38, 0.365, 0.39), bright=(0.74, 0.72, 0.73), fade=0.42, edges=False):
    """Cliffs, tall rocks and boulders: the colour of the corners, with broad stains and streaks."""
    material, g = fresh(name)
    base, here = corners_color(g), g.here()
    x, y, z = g.xyz(here)
    big = g.noise(g.join(x, y, z * 0.6), 0.36, 4, 0.62, 0.7) - 0.5
    color = g.tint(base, 1.0 + g.step(0.04, 0.07, big) * 0.17 - g.step(-0.04, -0.07, big) * 0.19)
    small = g.noise(here, 1.9, 3, 0.62, 0.5) - 0.5
    color = g.tint(color, 1.0 + g.step(0.11, 0.13, small) * 0.14 - g.step(-0.11, -0.13, small) * 0.14)
    tone, sunny = carved(g, mid, light, soft, dark, bright=bright)
    grey = g.bright(color)
    color = g.mix((1.0 - sunny) * fade, color, g.join(grey, grey, grey))              # in the shade colours fade
    color = g.mix(1.0, color, tone, 'MULTIPLY')
    if edges:                                                                        # light catches in some of the edges
        rim = g.attribute('rim') + (g.noise(here, 1.1, 2, 0.6) - 0.5) * 0.22
        color = g.mix(g.step(0.115, 0.050, rim) * (sunny * 0.26 + 0.18), color, g.mix(sunny, '#b57a54', '#e9bb8d'))
    color, shine = heated(g, color)
    finish(g, material, color, glow=shine, corner=0.6 if air else 0, reach=2.4, air=air)
    return material


def snow():
    material, g = fresh('snow')
    base = corners_color(g)
    small = g.noise(g.here(), 1.1, 3, 0.6, 0.6) - 0.5
    color = g.tint(base, 1.0 - g.step(0.05, 0.08, small) * 0.09)
    color = g.mix(1.0, color, toon(g, mid=(0.74, 0.85, 0.93), soft=(0.28, 0.42, 0.60), dark=(0.18, 0.29, 0.46)), 'MULTIPLY')
    finish(g, material, color, corner=0.4, nook=ICY_NOOK)
    return material


# --- what people built ---

def solid(name='solid', grime=1.0, air=0.5, mid=MID, soft=SOFT, dark=DARK):
    """Painted metal, wood and concrete: the colour of the corners, blotched, streaked and scratched."""
    material, g = fresh(name)
    base = corners_color(g)
    shift = g.vec('ADD', g.own(), g.join(g.luck() * 37.0, g.luck() * 91.0, 0.0))
    x, y, z = g.xyz(shift)
    blotch = g.noise(shift, 0.75, 3, 0.6, 0.4)
    color = g.tint(base, 1.0 - g.step(0.53, 0.56, blotch) * 0.13 * grime + g.step(0.42, 0.39, blotch) * 0.12 * grime)
    runs = g.noise(g.join((x + y) * 2.6, (x - y) * 2.6, z * 0.4), 1.0, 2, 0.6)
    color = g.tint(color, 1.0 - g.step(0.60, 0.64, runs) * 0.16 * grime)
    chips = g.noise(shift, 3.6, 3, 0.65)
    color = g.mix(g.step(0.665, 0.68, chips) * 0.5 * grime, color, g.mix(1.0, color, (0.40, 0.36, 0.36), 'MULTIPLY'))
    color = g.mix(1.0, color, toon(g, mid=mid, soft=soft, dark=dark), 'MULTIPLY')
    finish(g, material, color, corner=0.55 if air else 0, air=air)
    return material


def pipe():
    """Cast metal, as a brush does it: bands of light and dark along it, some patches of old paint, and rust."""
    material, g = fresh('pipe')
    base = corners_color(g)
    own = g.vec('ADD', g.own(), g.join(g.luck() * 37.0, 0.0, 0.0))
    patch = g.noise(g.vec('MULTIPLY', own, (0.55, 1.0, 1.0)), 0.42, 3, 0.55, 0.6)
    color = g.mix(g.step(0.590, 0.602, patch) * 0.45, base, '#b9c3cc')
    color = g.mix(g.step(0.395, 0.383, patch) * 0.50, color, '#67748a')
    rust = g.noise(g.vec('ADD', own, (11, 5, 3)), 0.46, 4, 0.60, 0.5)
    color = g.mix(g.step(0.625, 0.640, rust) * 0.70, color, '#8f6248')
    color = g.mix(g.step(0.690, 0.700, rust) * 0.60, color, '#6e4532')
    way, wave = g.normal(), (g.noise(own, 0.7, 2, 0.6) - 0.5) * 0.10
    along = lambda x, y, z: g.vec('DOT_PRODUCT', way, turned(g, Vector((x, y, z)).normalized())) + wave
    color = g.mix(1.0, color, toon(g, mid=(0.55, 0.555, 0.59), soft=(0.215, 0.228, 0.280), dark=(0.095, 0.10, 0.138), wild=0.4), 'MULTIPLY')
    back = along(0.30, -0.42, 0.86)
    color = g.mix(g.step(0.62, 0.66, back) * g.step(0.80, 0.76, back) * 0.42, color, '#4d525e')          # a dark band beside the light
    color = g.mix(g.step(0.86, 0.90, back) * 0.26, color, '#d5d9de')
    color = g.mix(g.step(0.955, 0.970, back) * 0.50, color, '#e9edf0')
    low = along(-0.55, -0.60, -0.40)
    color = g.mix(g.step(0.88, 0.93, low) * 0.40, color, '#7f93a8')                                      # what the ice throws back from below
    finish(g, material, color)
    return material


def enamel():
    """White paint of kitchens: clean but for a few scuffs."""
    material, g = fresh('enamel')
    base = corners_color(g)
    own = g.vec('ADD', g.own(), g.join(g.luck() * 37.0, 0.0, 0.0))
    soft = g.noise(own, 0.32, 2, 0.5) - 0.5
    color = g.tint(base, 1.0 - g.step(0.03, 0.05, soft) * 0.055)
    scuff = g.noise(own, 1.6, 3, 0.62)
    color = g.mix(g.step(0.70, 0.712, scuff) * 0.40, color, '#9aa9b5')
    color = g.mix(1.0, color, toon(g, mid=(0.72, 0.78, 0.85), soft=(0.34, 0.43, 0.55), dark=(0.20, 0.26, 0.36), wild=0.4), 'MULTIPLY')
    finish(g, material, color, corner=0.4)
    return material


def worn(image):
    """Things with a painting on their sides (see wear.py)."""
    material, g = fresh('worn')
    color = g.out(g.add('ShaderNodeTexImage', {'Vector': g.out(g.add('ShaderNodeUVMap', uv_map='UVMap'))}, image=image, interpolation='Cubic'))
    color = g.mix(1.0, color, corners_color(g), 'MULTIPLY')
    color = g.mix(1.0, color, toon(g, mid=(0.72, 0.76, 0.81), soft=(0.40, 0.47, 0.57)), 'MULTIPLY')
    finish(g, material, color, corner=0.4)
    return material


def deck():
    """The road of the bridges: worn plates with scratches along them."""
    material, g = fresh('deck')
    base, own = corners_color(g), g.vec('ADD', g.own(), g.join(g.luck() * 31.0, 0.0, 0.0))
    x, y, _ = g.xyz(own)
    color = g.tint(base, 1.0 + (g.noise(own, 0.5, 3, 0.6, 0.5) - 0.5) * 0.35)
    lines = g.noise(g.join(x * 0.35, y * 5.0, 2.0), 1.0, 3, 0.7)
    color = g.mix(g.step(0.60, 0.63, lines) * 0.40, color, '#33353a')
    color = g.mix(g.step(0.36, 0.33, lines) * 0.35, color, '#a09a90')
    rust = g.noise(own, 0.9, 3, 0.65, 0.6)
    color = g.mix(g.step(0.66, 0.68, rust) * 0.45, color, '#7c5a42')
    color = g.mix(1.0, color, toon(g), 'MULTIPLY')
    finish(g, material, color)
    return material


def flat():
    """Paint on a road that takes the light as the road does, half worn off."""
    material, g = fresh('flat')
    color = corners_color(g)
    left = g.step(0.40, 0.47, g.noise(g.here(), 1.3, 4, 0.65))
    color = g.mix(1.0, color, toon(g), 'MULTIPLY')
    finish(g, material, color, cover=left * 0.9 + 0.05, corner=0)
    return material


def neon(strength=1.0):
    """Lamps and signs: the colour of the corners, and what glows around them in a deeper shade of it."""
    material, g = fresh('neon')
    base = corners_color(g)
    red, green, blue = (g.out(g.add('ShaderNodeSeparateColor', {'Color': base}), i) for i in range(3))
    halo = g.mix(g.step(0.65, 0.85, g.least(red, blue)), g.tint(base, 0.30), (0.13, 0.36, 0.46))      # what is white shines blue around it
    shine = g.add('ShaderNodeEmission', {'Color': base, 'Strength': strength})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, g.math('ADD', 1.0, 0.0)), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': halo}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'
    return material


def beam():
    """Light in the air under a lamp: strongest at z = 0 of its own, gone at z = 1."""
    material, g = fresh('beam')
    base = corners_color(g)
    _, _, z = g.xyz(g.own())
    facing = g.size(g.vec('DOT_PRODUCT', g.normal(), g.eye()))
    cover = g.step(1.0, 0.0, z) * g.step(0.0, 0.9, facing) * 0.07
    shine = g.add('ShaderNodeEmission', {'Color': base})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    material.surface_render_method = 'BLENDED'
    return material


def smoke():
    """Smoke on a sheet that faces the camera. It is 2 wide and 1 high in its own measure, z = 0 where it rises from."""
    material, g = fresh('smoke')
    base = corners_color(g)
    x, _, z = g.xyz(g.own())
    luck = g.luck() * 9.0
    sway = (g.noise(g.join(z * 1.6, luck, 0), 1.0, 2) - 0.5) * 0.9 * z
    wide = z * 0.55 + 0.10
    inside = g.step(1.0, 0.10, g.size((x - sway) / wide))
    torn = g.noise(g.join(x * 1.3 + luck, luck, z * 2.4), 1.4, 3, 0.55, 1.2)
    cover = inside * g.step(0.30, 0.74, torn + 0.06) * g.step(1.0, 0.15, z) * g.step(0.0, 0.08, z) * 0.36
    shine = g.add('ShaderNodeEmission', {'Color': g.mix(g.step(0.42, 0.62, torn), g.tint(base, 0.72), base)})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    material.surface_render_method = 'BLENDED'
    return material


def flame():
    """Fire on a sheet, measured as smoke is."""
    material, g = fresh('flame')
    x, _, z = g.xyz(g.own())
    luck = g.luck() * 9.0
    lick = g.noise(g.join(x * 2.2 + luck, luck, z * 1.7), 1.6, 3, 0.6, 0.8)
    body = g.step(1.0, 0.0, g.size(x) / (1.0 - z * 0.75)) * g.step(1.0, 0.1, z) + (lick - 0.5) * 0.9
    cover = g.step(0.30, 0.42, body) * g.step(0.0, 0.05, z)
    color = g.ramp(body, [(0.30, '#e2471a'), (0.45, '#fb8a22'), (0.62, '#ffd04a'), (0.85, '#fff3b0')])
    shine = g.add('ShaderNodeEmission', {'Color': color})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': g.tint(color, cover * 0.55)}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'
    return material


def sheer():
    material, g = fresh('sheer')
    shine = g.add('ShaderNodeEmission', {'Color': corners_color(g)})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, g.math('ADD', 0.35, 0.0)), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    material.surface_render_method = 'BLENDED'
    return material


# The numbers of the materials on every built thing. The first three, 7 and 9 are those of shapes.py, whose pen leaves light alone.
SOLID, GLOW, SHEER, DRESSED, DECK, ICE, ROCK, BEAM, FLAT, SMOKE, SNOW, CLEAR, FLAME, PIPE, ENAMEL, CRAG, STONE_AFAR, METAL_AFAR, IRON = range(19)


def all_materials(image=None):
    plain = solid()
    return [plain, neon(), sheer(), worn(image) if image else plain, deck(), ice(), rock(), beam(), flat(), smoke(), snow(), crystal(), flame(), pipe(), enamel(), rock('crag', (0.42, 0.375, 0.36), (0.205, 0.176, 0.178), (0.088, 0.073, 0.082), mid=(0.62, 0.595, 0.58), bright=(1.22, 1.26, 1.26), fade=0.0, edges=True),
            rock('stone afar', (0.30, 0.31, 0.36), (0.125, 0.135, 0.185), (0.060, 0.068, 0.105), air=0, mid=(0.56, 0.55, 0.57), bright=(1.0, 1.0, 1.0)), solid('metal afar', 0.4, air=0), solid('iron', 0.8, mid=(0.62, 0.63, 0.66), soft=(0.335, 0.350, 0.385), dark=(0.150, 0.160, 0.190))]
