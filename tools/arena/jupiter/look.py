"""How things look: paint in flat steps of light with the marks of a brush, neon, energy sheets, stone, and the pen."""

import bpy
from mathutils import Vector

from nodes import Graph

SUN = Vector((0.624, 0.154, 0.766)).normalized()       # towards the sun: on the right, a little behind, 50 degrees up
FILL = Vector((-0.25, -0.9, 0.36)).normalized()        # the clouds in front throw some light back

# What a colour is multiplied with in the sun, on a side the sun grazes, in the shade that the clouds still reach, and in the dark.
BRIGHT, MID, SOFT, DARK = (1.0, 1.0, 1.0), (0.60, 0.575, 0.55), (0.31, 0.285, 0.28), (0.185, 0.182, 0.215)
AIR = '#cf9a68'         # what lies far away takes on this colour
DEEP = '#7a4c3a'        # and what lies deep this one


def toon(g, normal=None, soft=SOFT):
    """The light on a white wall in four flat steps, with an edge as a brush would leave it."""
    white = g.add('ShaderNodeBsdfDiffuse', {'Color': (1, 1, 1, 1), 'Normal': normal})
    light = g.out(g.add('ShaderNodeRGBToBW', {'Color': g.out(g.add('ShaderNodeShaderToRGB', {'Shader': g.out(white)}))}))
    here = g.here()
    wobble = (g.noise(here, 0.9, 2, 0.6) - 0.5) * 0.12
    way = normal if normal is not None else g.normal()
    fill = g.step(0.40, 0.55, g.vec('DOT_PRODUCT', way, tuple(FILL)) + wobble)
    shade = g.mix(fill, DARK, soft)
    lit = g.mix(g.step(0.60, 0.66, light + wobble * 0.5), MID, BRIGHT)
    return g.mix(g.step(0.10, 0.16, light + wobble * 0.4), shade, lit)


def close(g, distance=1.6):
    """How dark it is in corners: 1 in the open."""
    return g.out(g.add('ShaderNodeAmbientOcclusion', {'Distance': distance}, samples=16), 'AO')


def finish(g, material, color, cover=None, glow=None):
    """The last steps for everything solid: corners, air and depth, and the end of what dissolves into the haze."""
    here = g.here()
    _, _, z = g.xyz(here)
    color = g.mix(g.step(0.92, 0.42, close(g)) * 0.55, color, g.mix(1.0, color, (0.42, 0.36, 0.36), 'MULTIPLY'))
    color = g.mix(g.step(85, 420, g.far(), 'LINEAR') * 0.55, color, AIR)
    color = g.mix(g.step(-3.0, -19.0, z) * 0.62, color, DEEP)
    first, last, _ = g.xyz(g.out(g.add('ShaderNodeObjectInfo'), 'Color'))
    rest = g.step(-last, -first, z + (g.noise(here, 0.35, 2) - 0.5) * 7.0)
    cover = rest if cover is None else rest * cover
    paint = g.add('ShaderNodeEmission', {'Color': color})
    both = g.add('ShaderNodeMixShader', {0: cover, 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(paint)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': glow if glow is not None else (0, 0, 0, 1)}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'


def lit_only(g, cover):
    """Light throws no shadow: it is clear for whatever asks about shadows."""
    return cover * (1.0 - g.out(g.add('ShaderNodeLightPath'), 'Is Shadow Ray'))


def fresh(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    return material, Graph(material.node_tree)


def corners_color(g):
    return g.attribute('Col', 'Color')


def solid(name='solid', grime=1.0):
    """Painted metal and concrete: the colour of the corners, blotched, streaked and scratched."""
    material, g = fresh(name)
    base = corners_color(g)
    shift = g.vec('ADD', g.own(), g.join(g.luck() * 37.0, g.luck() * 91.0, 0.0))
    x, y, z = g.xyz(shift)
    blotch = g.noise(shift, 0.55, 3, 0.6, 0.4)
    color = g.tint(base, 1.0 - g.step(0.53, 0.56, blotch) * 0.10 * grime + g.step(0.40, 0.37, blotch) * 0.10 * grime)
    runs = g.noise(g.join((x + y) * 2.6, (x - y) * 2.6, z * 0.35), 1.0, 2, 0.6)
    color = g.tint(color, 1.0 - g.step(0.60, 0.64, runs) * 0.16 * grime)
    chips = g.noise(shift, 3.4, 3, 0.65)
    color = g.mix(g.step(0.665, 0.68, chips) * 0.55 * grime, color, g.mix(1.0, color, (0.42, 0.36, 0.33), 'MULTIPLY'))
    color = g.mix(1.0, color, toon(g), 'MULTIPLY')
    finish(g, material, color)
    return material


def deck():
    """The floor of the decks: steel plates with fine straight seams, stains, scratches and old paint. It is drawn in metres of
    the deck itself."""
    material, g = fresh('deck')
    base = corners_color(g)
    luck = g.luck()
    wob = g.vec('SUBTRACT', g.noise(g.own(), 0.5, 1, 0.5, what='Color'), (0.5, 0.5, 0.5))
    bent = g.vec('ADD', g.own(), g.vec('SCALE', wob, scale=0.035))
    turned = g.out(g.add('ShaderNodeVectorRotate', {'Vector': bent, 'Angle': luck * 0.5 + 0.12}, rotation_type='Z_AXIS'))
    moved = g.vec('ADD', turned, g.join(luck * 11.0, luck * 7.0, 0.0))

    def slabs(at, wide, tall, seam, offset):
        node = g.add('ShaderNodeTexBrick', {'Vector': at, 'Color1': (0, 0, 0, 1), 'Color2': (1, 1, 1, 1), 'Scale': 1.0, 'Mortar Size': seam, 'Mortar Smooth': 0.1,
                                           'Brick Width': wide, 'Row Height': tall}, offset=offset, offset_frequency=2)
        return g.out(node, 'Factor'), g.xyz(g.out(node, 'Color'))[0]

    seam, tone = slabs(moved, 7.4, 5.2, 0.034, 0.32)
    pair, _ = slabs(g.vec('ADD', moved, (0.17, 0.17, 0)), 7.4, 5.2, 0.018, 0.32)          # a second, finer line beside it
    thin, _ = slabs(g.vec('ADD', moved, (2.1, 1.3, 0)), 13.0, 11.0, 0.016, 0.5)
    n1 = g.noise(moved, 0.17, 3, 0.55, 0.6)
    n2 = g.noise(moved, 0.62, 4, 0.6, 0.8)
    color = g.tint(base, 0.975 + tone * 0.05 + g.step(0.545, 0.565, n1) * 0.07 - g.step(0.455, 0.435, n1) * 0.07)
    color = g.mix(g.step(0.625, 0.64, n2) * 0.26, color, '#6d5c4a')
    mx, my, _ = g.xyz(moved)
    rust = g.noise(g.join(mx * 0.45, my * 1.1, 3.1), 0.8, 3, 0.6, 0.5)
    color = g.mix(g.step(0.675, 0.69, rust) * 0.38, color, '#a8713c')
    scratch = g.noise(g.join(mx * 0.30, my * 3.6, 7.7), 1.0, 3, 0.7)
    color = g.mix(g.step(0.695, 0.71, scratch) * 0.42, color, '#62523f')
    pale = g.noise(g.join(mx * 2.4, my * 0.32, 1.7), 1.0, 2, 0.6)
    color = g.mix(g.step(0.68, 0.70, pale) * 0.30, color, '#bba589')
    worn = g.step(0.34, 0.50, g.noise(moved, 0.33, 3, 0.6))
    color = g.mix(pair * 0.42, color, '#c4b092')
    color = g.mix(seam * (worn * 0.40 + 0.38), color, '#4d4034')
    color = g.mix(thin * worn * 0.42, color, '#5b4d40')
    color = g.mix(1.0, color, toon(g), 'MULTIPLY')
    finish(g, material, color)
    return material


def grate():
    """Expanded metal in the bridges: light wires in the shape of diamonds over the dark."""
    material, g = fresh('grate')
    base = corners_color(g)
    x, y, _ = g.xyz(g.own())
    bend = (g.noise(g.own(), 1.3, 1) - 0.5) * 0.08
    u, v = (x + bend) / 0.34, (y + bend) / 0.24
    a, b = g.size(g.part(u + v) - 0.5), g.size(g.part(u - v) - 0.5)
    wire = g.step(0.34, 0.42, g.most(a, b))
    color = g.mix(wire, g.mix(1.0, base, (0.17, 0.145, 0.13), 'MULTIPLY'), base)
    color = g.tint(color, 1.0 + (g.noise(g.own(), 0.5, 2) - 0.5) * 0.45)
    color = g.mix(1.0, color, toon(g), 'MULTIPLY')
    finish(g, material, color)
    return material


def stone():
    """The old monoliths: grey-brown rock with broad stains and hair cracks."""
    material, g = fresh('stone')
    base = corners_color(g)
    own = g.own()
    x, y, z = g.xyz(own)
    big = g.noise(g.join(x * 0.20, y * 0.20, z * 0.06), 1.0, 4, 0.6, 0.7)
    color = g.tint(base, 1.0 + g.step(0.53, 0.56, big) * 0.09 - g.step(0.47, 0.43, big) * 0.13)
    runs = g.noise(g.join(x * 0.9, y * 0.9, z * 0.05), 1.0, 2, 0.6)
    color = g.tint(color, 1.0 - g.step(0.58, 0.61, runs) * 0.12)
    bent = g.vec('ADD', own, g.vec('SCALE', g.noise(own, 0.35, 3, 0.6, what='Color'), scale=3.4))
    crack = g.step(0.013, 0.005, g.cells(g.vec('MULTIPLY', bent, (1.0, 1.0, 0.55)), 0.15, 'DISTANCE_TO_EDGE'))
    color = g.mix(crack * g.step(0.47, 0.53, g.noise(own, 0.12, 2)) * 0.75, color, '#33251c')
    color = g.mix(1.0, color, toon(g, soft=(0.215, 0.20, 0.205)), 'MULTIPLY')
    finish(g, material, color)
    return material


def neon(name='neon', strength=1.0):
    """Lamps and tubes: the colour of the corners. What glows around them is a deeper shade of the same colour."""
    material, g = fresh(name)
    base = corners_color(g)
    red, _, blue = g.xyz(base)
    halo = g.tint(g.mix(g.step(-0.05, 0.05, red - blue), '#3fa9ff', '#ff7d1c'), g.bright(base) * 0.8 + 0.2)
    first, last, _ = g.xyz(g.out(g.add('ShaderNodeObjectInfo'), 'Color'))
    _, _, z = g.xyz(g.here())
    cover = g.step(-last, -first, z)
    facing = g.size(g.vec('DOT_PRODUCT', g.normal(), g.eye()))
    core = g.mix(g.step(0.80, 0.35, facing) * 0.75, base, g.out(g.add('ShaderNodeHueSaturation', {'Color': base, 'Saturation': 2.4, 'Value': 0.85})))
    shine = g.add('ShaderNodeEmission', {'Color': core, 'Strength': strength})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': g.tint(halo, cover)}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'
    return material


def hexes(size=0.62):
    """The energy sheets of the fences: a honeycomb of light. Drawn in metres of the sheet, x along it and z up."""
    material, g = fresh('hexes')
    base = corners_color(g)
    x, _, z = g.xyz(g.own())
    u, v = x / size, z / size
    tall = 3 ** 0.5
    ax, ay = g.math('WRAP', u, 0.5, -0.5), g.math('WRAP', v, tall / 2, -tall / 2)
    bx, by = g.math('WRAP', u - 0.5, 0.5, -0.5), g.math('WRAP', v - tall / 2, tall / 2, -tall / 2)

    def reach(px, py):
        px, py = g.size(px), g.size(py)
        return g.most(px, px * 0.5 + py * (tall / 2))

    nearest = g.least(reach(ax, ay), reach(bx, by))
    far = g.far()
    line = g.step(0.5 - 0.066, 0.5 - 0.036, nearest + g.step(60, 160, far, 'LINEAR') * 0.02)
    flicker = 0.75 + (g.noise(g.own(), 0.35, 2) - 0.5) * 1.1
    cover = g.math('ADD', 0.20, line * 0.52 * flicker, clamp=True)
    color = g.mix(line, base, '#bfe9f4')
    shine = g.add('ShaderNodeEmission', {'Color': color})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': g.tint(base, line * 0.10 + 0.02)}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'
    material.use_transparent_shadow = True
    return material


def beam():
    """A column of soft light: strongest at its foot (z = 0 of its own), gone at its top (z = 1). It is laid over what is behind
    it instead of being strewn in dots, which would show as grain."""
    material, g = fresh('beam')
    base = corners_color(g)
    _, _, z = g.xyz(g.own())
    facing = g.size(g.vec('DOT_PRODUCT', g.normal(), g.eye()))
    cover = g.step(1.0, 0.0, z) * g.step(0.0, 0.9, facing) * 0.17
    shine = g.add('ShaderNodeEmission', {'Color': base})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    material.surface_render_method = 'BLENDED'
    return material


def flash():
    """Clouds lit up from inside: a soft sheet of light, torn like cloud. It is 2 by 2 of its own metres."""
    material, g = fresh('flash')
    base = corners_color(g)
    own = g.own()
    x, _, z = g.xyz(own)
    reach = g.step(1.0, 0.0, (x * x + z * z) ** 0.5)
    torn = g.noise(g.join(x * 1.1 + g.luck() * 9.0, 0.0, z * 1.5), 1.6, 3, 0.55, 1.6)
    cover = g.math('MULTIPLY', reach * reach, g.step(0.30, 0.70, torn) * 0.70 + reach * 0.35, clamp=True)
    shine = g.add('ShaderNodeEmission', {'Color': base})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': g.tint('#8fb4ff', cover * 0.35)}, aov_name='Glow')
    material.surface_render_method = 'DITHERED'
    return material


def flat():
    """Paint on the floor that takes the light like the floor does, without grime of its own."""
    material, g = fresh('flat')
    color = corners_color(g)
    worn = g.step(0.36, 0.42, g.noise(g.here(), 1.1, 4, 0.65))
    color = g.mix(1.0, color, toon(g), 'MULTIPLY')
    finish(g, material, color, cover=worn * 0.9 + 0.1)
    return material


def all_materials():
    """In the order of the numbers in shapes.py."""
    paint = solid()
    return [paint, neon(), hexes(), paint, deck(), grate(), stone(), beam(), flat(), flash(), paint]
