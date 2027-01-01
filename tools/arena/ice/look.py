"""How things look in the ice arena: the paint, steel, crystal and snow of the lava island (tools/arena/mix/look.py), and what it does not have:
a ground of ice and snow alone, and sheets of energy. The sun stands still over the map here, in the east and a little to the north."""

from mathutils import Vector

import paint
from borrow import mix

_mix = mix('look')
_mix.turned = lambda g, way: g.join(way.x, way.y, way.z)            # there the light turns with the camera
from mix_look import *                                              # noqa: F401,F403 (what gear.py, nature.py and the others ask `look` for)
from mix_look import BRIGHT, finish, fresh, lit_only, picture, toon, carved, corners_color
from nodes import Graph

SUN = Vector((0.624, 0.154, 0.766)).normalized()
_mix.AIR = '#7fb2d2'                                                # what lies far away takes on the colour of the snow
_mix.ICY_NOOK = (0.20, 0.36, 0.54)
HEX = _mix.SHEER                                                    # sheets of energy


def ground(maps, bare=False):
    """The ground, lit; or `bare`, nothing but its colours, for the picture that the game lays on it."""
    material, g = fresh('ground')
    x, y, z = g.xyz(g.here())
    flat = g.join(x, y, 0)
    spot = g.join((x - paint.MIDDLE[0]) / paint.SIZE + 0.5, (y - paint.MIDDLE[1]) / paint.SIZE + 0.5, 0)

    def read(name):
        node = g.add('ShaderNodeTexImage', {'Vector': spot}, image=picture(name, maps[name]), interpolation='Cubic' if name == 'lay' else 'Linear', extension='EXTEND')
        parts = g.add('ShaderNodeSeparateColor', {'Color': g.out(node)})
        return [g.out(parts, i) for i in range(3)]

    snow, rim, floor = read('lay')
    track, crack, sweep = read('marks')
    plane, wall, _ = read('facets')
    bare_ice, bank, scratch = read('slick')
    n = lambda scale, detail=3, rough=0.6, twist=0.0, at=flat: g.noise(at, scale, detail, rough, twist) - 0.5
    big, middle, small = n(0.085, 4, 0.62, 0.8), n(0.30, 4, 0.62, 0.7), n(1.2, 3, 0.62, 0.5)
    slab = lambda at, scale, what=0: g.out(g.add('ShaderNodeSeparateColor', {'Color': g.cells(at, scale, 'F1', 'Color')}), what)
    bent = g.vec('ADD', flat, g.vec('SCALE', g.vec('SUBTRACT', g.noise(flat, 0.40, 1, 0.5, what='Color'), (0.5, 0.5, 0.5)), scale=1.5))
    other = g.vec('ADD', bent, (31, 17, 0))

    # Ice: a floor of clear blue slabs with white seams.
    tilt = (slab(bent, 0.120) - 0.5) * 0.42 + (slab(other, 0.26) - 0.5) * 0.24
    ice = g.steps(big * 0.6 + middle * 0.30 + tilt + 0.5, [(0, '#4b8cb8'), (0.30, '#5c9cc4'), (0.42, '#6eaccf'), (0.56, '#80bbd8'), (0.72, '#97cbe2')], 0.03)
    fade = g.noise(flat, 0.17, 2, 0.5)
    seams = g.step(0.0075, 0.0015, g.cells(bent, 0.120, 'DISTANCE_TO_EDGE')) * g.step(0.42, 0.60, fade) * 0.75
    fine = g.step(0.0090, 0.0015, g.cells(other, 0.26, 'DISTANCE_TO_EDGE')) * g.step(0.50, 0.36, fade) * 0.45
    ice = g.mix(g.most(seams, fine), ice, '#d7eef7')
    # Snow: pale planes that lie over each other like strokes of a broad brush, and hollows with one straight side, blue as the ice below.
    lumps = g.vec('MULTIPLY', bent, (0.62, 1.25, 1))
    planes = (slab(lumps, 0.21) - 0.5) * 0.52 + (slab(g.vec('ADD', lumps, (7, 13, 0)), 0.45) - 0.5) * 0.26
    white = g.steps(planes + middle * 0.55 + big * 0.35 + 0.5, [(0, '#93c6e0'), (0.27, '#a6d2e7'), (0.41, '#b7dcec'), (0.55, '#c6e5f1'), (0.72, '#d6eef7')], 0.02)
    hollow = g.add('ShaderNodeTexVoronoi', {'Vector': lumps, 'Scale': 0.13}, feature='F1')
    turn, lean, luck = (g.out(g.add('ShaderNodeSeparateColor', {'Color': g.out(hollow, 'Color')}), i) for i in range(3))
    across = g.vec('DOT_PRODUCT', g.vec('SUBTRACT', lumps, g.out(hollow, 'Position')), g.vec('NORMALIZE', g.join(turn - 0.5, lean - 0.5, 0)))
    white = g.mix(g.step(0.60, 0.68, luck) * g.step(0.25, 0.40, across + small * 0.5) * g.step(2.5, 0.9, across + middle * 2.0) * 0.70, white, '#7db6d6')
    white = g.mix(g.step(0.13, 0.17, n(0.75, 3, 0.65, 0.4, g.vec('MULTIPLY', flat, (0.55, 1.6, 1)))) * 0.65, white, '#e2f3fa')
    # It lies in patches with torn, straight-cut edges; around them it is thin and the ice shows through.
    lies = snow + planes * 0.42 + middle * 0.60 + small * 0.16 + big * 0.55
    color = g.mix(g.step(0.34, 0.50, lies) * 0.50, ice, '#a3cfe5')
    color = g.mix(g.step(0.545, 0.565, lies), color, white)
    fleck = g.noise(flat, 3.1, 2, 0.7, 0.4)
    color = g.mix(g.step(0.715, 0.73, fleck) * g.step(0.10, 0.0, lies - 0.5) * 0.55, color, '#dcf0f8')

    # The walls of the craters, and what is steep.
    cut = g.ramp(plane + small * 0.05, [(0.08, '#28598c'), (0.26, '#3a74a6'), (0.42, '#5391bf'), (0.58, '#80bada'), (0.80, '#c3e3f0')])
    color = g.mix(wall * 0.97, color, cut)
    # Pits: a deep blue floor with paler slabs, and a rim of fresh snow above.
    deep = g.steps(tilt * 1.5 + middle * 0.5 + small * 0.2 + 0.5, [(0, '#4486b4'), (0.32, '#5796c1'), (0.46, '#6aa8cc'), (0.60, '#80b9d7'), (0.76, '#a3d0e6')], 0.03)
    slopes = g.step(0.985, 0.95, g.xyz(g.normal())[2]) * floor
    deep = g.mix(g.most(seams, fine), deep, '#d7eef7')
    deep = g.mix(rim * g.step(-0.25, 0.2, middle + small) * 0.55, deep, '#3f7cab')
    color = g.mix(floor, color, g.mix(slopes * 0.85, deep, white))
    color = g.mix(rim * (1.0 - floor) * g.step(-0.18, 0.05, middle + small * 0.6) * 0.8, color, '#dcf0f8')

    # What cars and wind left.
    dry = 1.0 - wall * 0.8
    color = g.mix(g.step(0.53, 0.85, sweep) * 0.42 * dry, color, '#d9eff8')
    color = g.mix(g.step(0.47, 0.12, sweep) * 0.50 * dry, color, '#6ba5c8')
    color = g.mix(g.math('MULTIPLY', track, 0.92 + small * 0.7, clamp=True) * (1.0 - floor) * 0.80, color, '#557f9f')
    # Slick ice: deep, clear and smooth, darker than all around it, with pale clouds and cracks far down in it, and a line of snow along its edge.
    color = g.mix(bank * g.step(-0.42, -0.10, middle + small * 0.8) * 0.90, color, '#e4f5fb')
    depths = g.steps(big * 0.5 + middle * 0.55 + tilt * 0.9 + 0.5, [(0, '#1f6a9c'), (0.34, '#2a7fb0'), (0.48, '#3793c0'), (0.60, '#49a7cf'), (0.74, '#66bedd')], 0.05)
    depths = g.mix(g.step(0.006, 0.001, g.cells(other, 0.34, 'DISTANCE_TO_EDGE')) * g.step(0.45, 0.58, fade) * 0.40, depths, '#9bd8ec')
    depths = g.mix(g.step(0.12, 0.60, scratch) * 0.62, depths, '#d3f0f8')
    color = g.mix(bare_ice * (1.0 - floor), color, depths)
    color = g.mix(g.step(0.10, 0.65, crack) * 0.85, color, '#2f6d98')

    if bare:
        g.add('ShaderNodeOutputMaterial', {'Surface': g.out(g.add('ShaderNodeEmission', {'Color': color}))})
        return material
    tone = toon(g, mid=(0.60, 0.76, 0.89), soft=(0.118, 0.232, 0.412), dark=(0.070, 0.155, 0.300), wild=0.7, half=(0.80, 0.89, 0.95))
    color = g.mix(1.0, color, tone, 'MULTIPLY')
    finish(g, material, color, corner=0.42, reach=1.3, nook=_mix.ICY_NOOK, air=0.55)
    return material


def crystal():
    """Tall crystals, blue ones and violet ones: clear, with light in them, and paler along their edges."""
    material, g = fresh('crystal')
    base, here = corners_color(g), g.here()
    clouds = g.noise(g.vec('MULTIPLY', here, (1, 1, 0.4)), 0.65, 3, 0.6, 0.8) - 0.5
    color = g.tint(base, 1.0 + g.step(0.04, 0.07, clouds) * 0.20 - g.step(-0.05, -0.08, clouds) * 0.18)
    tone, sunny = carved(g, (0.74, 0.86, 0.92), (0.42, 0.56, 0.70), (0.215, 0.345, 0.520), (0.110, 0.200, 0.360), wild=0.5)
    color = g.mix(1.0, color, tone, 'MULTIPLY')
    rim = g.attribute('rim') + (g.noise(here, 1.1, 2, 0.6) - 0.5) * 0.08
    pale = g.mix(0.62, base, '#ffffff')
    color = g.mix(g.step(0.085, 0.040, rim) * 0.80, color, g.mix(sunny, g.mix(1.0, pale, (0.50, 0.66, 0.84), 'MULTIPLY'), pale))
    finish(g, material, color, glow=g.tint(base, 0.016), corner=0.30, reach=1.0, nook=_mix.ICY_NOOK, air=0.3)
    return material


def wall(cliff=False):
    """Walls in broad planes of blue ice: those of the pits, deep blue where the sun does not reach, and the brighter ones of the cliffs."""
    material, g = fresh('cliff' if cliff else 'wall')
    base, here = corners_color(g), g.here()
    clouds = g.noise(here, 0.8, 3, 0.62, 0.6) - 0.5
    color = g.tint(base, 1.0 + g.step(0.05, 0.08, clouds) * 0.14 - g.step(-0.05, -0.08, clouds) * 0.12)
    tones = ((0.62, 0.80, 0.91), (0.265, 0.455, 0.640), (0.165, 0.325, 0.505), (0.090, 0.205, 0.360)) if cliff else ((0.52, 0.72, 0.86), (0.260, 0.440, 0.620), (0.125, 0.265, 0.435), (0.060, 0.145, 0.270))
    tone, sunny = carved(g, *tones, bright=(1.0, 1.0, 1.0) if cliff else (0.90, 0.96, 1.0), left=0.84 if cliff else 0.58)
    color = g.mix(1.0, color, tone, 'MULTIPLY')
    rim = g.attribute('rim') + (g.noise(here, 1.3, 2, 0.6) - 0.5) * 0.09
    color = g.mix(g.step(0.075, 0.035, rim) * 0.45, color, g.mix(sunny, '#7fb6d6', '#eaf7fc'))
    finish(g, material, color, corner=0.45, reach=2.0, nook=_mix.ICY_NOOK, air=0.25)
    return material


def energy():
    """A sheet of energy: a honeycomb of light, 88 centimetres from cell to cell, on a tint of the same colour. Its uv are metres, and `rim`
    says how near its frame is."""
    material, g = fresh('energy')
    base = corners_color(g)
    u, v, _ = g.xyz(g.out(g.add('ShaderNodeUVMap', uv_map='UVMap')))
    def reach(a, b):                                                # half the width of the cell around a place, there
        a, b = g.size(a), g.size(b)
        return g.most(a, a * 0.5 + b * 0.8660254)
    wrap = lambda a, w: (g.part(a / w + 0.5) - 0.5) * w
    cell, tall = 0.88, 1.7320508
    a, b = u / cell, v / cell
    side = g.least(reach(wrap(a, 1.0), wrap(b, tall)), reach(wrap(a + 0.5, 1.0), wrap(b + tall / 2, tall)))
    line = g.step(0.428, 0.452, side)
    halo = g.step(0.27, 0.48, side)
    edge = g.attribute('rim')
    frame = g.step(0.16, 0.07, edge)
    wave = g.noise(g.join(u * 0.35, v * 0.8, g.luck() * 20.0), 0.55, 2, 0.5, 0.6) - 0.5
    line = g.most(line * (0.86 + wave * 1.2), frame)
    pale = g.mix(0.60, base, '#ffffff')
    color = g.mix(line, base, pale)
    cover = g.math('ADD', 0.40 + wave * 0.25 + halo * 0.10 + g.step(1.3, 0.1, edge) * 0.16, line * 0.55, clamp=True)
    shine = g.add('ShaderNodeEmission', {'Color': color})
    both = g.add('ShaderNodeMixShader', {0: lit_only(g, cover), 1: g.out(g.add('ShaderNodeBsdfTransparent')), 2: g.out(shine)})
    g.add('ShaderNodeOutputMaterial', {'Surface': g.out(both)})
    g.add('ShaderNodeOutputAOV', {'Color': g.tint(base, line * 0.16 + 0.02)}, aov_name='Glow')
    material.surface_render_method = 'BLENDED'
    return material


def all_materials():
    """Those of the lava island by their numbers, with our crystal and our energy."""
    made = _mix.all_materials()
    made[HEX], made[_mix.CLEAR] = energy(), crystal()
    made[_mix.IRON] = _mix.solid('iron', 0.8, mid=(0.56, 0.61, 0.69), soft=(0.205, 0.275, 0.385), dark=(0.085, 0.125, 0.200))
    return made
