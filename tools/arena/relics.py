"""The giant household things that arenas are built around: a fridge, a toaster, a washing machine and plungers, all long
past their best. Each comes in two halves: its sides, painted with rust, scratches and dirt (see wear.py), and its shape, which
wears those paintings.

As with everything in props.py they stand around the origin: x to the right, y to the back, z up, the ground at z = 0.
"""

from math import cos, pi, radians, sin

import kit
from kit import GLOW, WORN, mix
from props import FLANGE, INK, PIPE, RUBBER, STEEL_DARK, WOOD, WOOD_DARK
from wear import Atlas, Panel

ENAMEL = '#d6e4e5'      # the fridge: white once, with a breath of blue
AGED = '#dfe2dc'        # the washing machine: white that has yellowed a little
CHROME = '#cfcac1'      # the toaster: warm metal
TEARS = (0.82, 0.81, 0.76)      # what dirty water leaves
LIME = (0.86, 0.93, 0.92)       # and what hard water leaves


# --- the paintings ---

FRIDGE = dict(w=6.6, d=6.0, h=13.6, foot=0.6)


def paint_fridge():
    w, d, tall = FRIDGE['w'], FRIDGE['d'], FRIDGE['h'] - FRIDGE['foot']
    shut = w - 0.12

    cold = Panel(shut, 3.9, ENAMEL, 11)                                     # the freezer door
    cold.sheen((1.0, 0.9), (2.1, 0.3))
    cold.groove(0.28, 0.28, shut - 0.28, 3.62)
    cold.dent(2.3, 1.5, 0.75, 0.5, turn=15)
    cold.grime('all', 0.4, (0.90, 0.89, 0.86))
    cold.smudge(4.6, 1.1, 1.3, 0.6, streak='across')
    cold.drips(3.9, 6.3, 3.5, 4, length=(0.8, 2.2))
    cold.scrape(3.5, 1.7, 38, 1.7, count=5, spread=0.7)
    cold.scratches(3)
    cold.climb(3.0, shut, 1.5, lean='right', hang=True)
    cold.rust(0.45, 2.9, 0.28, 0.4)
    cold.nicks(5)
    cold.chipped(('left', 'right', 'bottom'), 4)

    door = Panel(shut, 8.6, ENAMEL, 12)                                     # the big door
    door.sheen((0.4, 1.1), (1.7, 0.35), (5.4, 0.5))
    door.groove(0.28, 0.28, shut - 0.28, 8.32)
    door.dent(4.3, 4.4, 1.15, 0.85, turn=20)
    door.dent(1.5, 2.5, 0.55, 0.45)
    door.grime('bottom', 1.7)
    door.grime('all', 0.4, (0.90, 0.89, 0.86))
    door.smudge(1.4, 6.9, 1.1, 1.0, (0.90, 0.87, 0.81))                     # hands, over many years
    door.smudge(3.6, 6.0, 2.0, 0.7, streak='across')
    door.drips(3.6, 6.2, 8.4, 4, length=(0.9, 2.6))
    door.scrape(1.9, 2.9, 27, 3.8, count=8, spread=1.1, width=0.08)         # something heavy slid along here
    door.scratches(5)
    door.climb(1.4, shut, 2.7, lean='right')
    door.climb(0.0, 1.5, 1.2, lean='left')
    door.drip(0.55, 5.2, 1.7)
    door.rust(0.5, 5.4, 0.38, 0.5)
    door.rust(5.5, 6.8, 0.5, 0.36)
    door.nicks(9)
    door.chipped(('left', 'right'), 6)

    sides = []
    for seed, flip in ((13, False), (14, True)):                            # left and right: the same story, told mirrored
        p = Panel(d, tall, mix(ENAMEL, '#b9cbd2', 0.35), seed)
        at = lambda x: d - x if flip else x
        p.sheen((0.0, 1.2), (1.6, 0.4), (4.6, 0.7))
        p.dent(at(2.2), 4.6, 1.25, 0.95, turn=25)
        p.dent(at(4.3), 9.2, 0.7, 0.55)
        p.smudge(at(3.4), 7.4, 1.7, 2.6, streak='down')
        p.grime('bottom', 2.8)
        p.grime('all', 0.45, (0.90, 0.90, 0.88))
        p.drips(0.4, d - 0.4, tall - 0.2, 7, length=(1.2, 4.4), factor=TEARS)
        p.scrape(at(1.0) if not flip else at(5.0), 2.9, 10 if not flip else -8, 4.0, count=9, spread=1.4, width=0.09)
        p.scratches(8, length=(0.6, 2.2))
        lean = 'right' if flip else 'left'
        p.climb(0.0, d, 4.2, lean=lean)
        p.climb(0.0 if not flip else 2.6, 3.4 if not flip else d, 2.2, lean=lean, hang=True)
        p.drip(at(4.7), 10.6, 2.6, 0.14)
        p.rust(at(4.7), 11.0, 0.62, 0.75)
        p.drip(at(1.2), 6.9, 1.5)
        p.rust(at(1.2), 7.2, 0.4, 0.5)
        p.nicks(14)
        p.chipped(('left', 'right'), 8)
        sides.append(p)

    back = Panel(w, tall, mix(ENAMEL, '#9fb0b8', 0.6), 15)
    back.dent(4.8, 8.2, 0.9, 0.8)
    back.smudge(2.4, 9.0, 1.6, 2.2, streak='down')
    back.grime('bottom', 4.0)
    back.grime('all', 0.6, (0.88, 0.88, 0.86))
    back.drips(0.6, w - 0.6, tall - 0.2, 8, length=(1.5, 5.0), factor=TEARS)
    back.scratches(9)
    back.climb(0.0, w, 3.6, lean='both')
    back.climb(3.4, w, 2.4, lean='right', hang=True)
    back.rust(1.3, 6.6, 0.6, 0.45)
    back.nicks(16)
    back.chipped(('left', 'right'), 6)

    top = Panel(w, d, ENAMEL, 16)
    top.scratches(8)
    top.grime('all', 0.7, (0.88, 0.87, 0.84))
    top.dust(0.42)
    top.rust(5.3, 4.8, 0.9, 0.7)
    top.rust(0.9, 1.0, 0.6, 0.5)
    top.nicks(9)
    top.chipped(('left', 'right', 'top', 'bottom'), 4)
    return dict(freezer=cold, door=door, left=sides[0], right=sides[1], back=back, top=top)


TOASTER = dict(w=13.0, d=6.4, h=7.0, low=1.2, bend=2.1, ends=1.3)


def paint_toaster():
    t = TOASTER
    side = t['h'] - t['bend'] - t['low']                                    # how far up a side is straight
    around = 2 * side + pi * t['bend'] + t['d'] - 2 * t['bend']             # from the foot of one side over the top to the other
    w = t['w']

    coat = Panel(w, around, CHROME, 21)                                     # both sides and the top, in one piece
    coat.sheen((1.0, 1.6), (3.0, 0.5), (8.0, 1.2), (9.6, 0.4), turn=66)
    for low, high in ((0.45, side + 1.0), (around - side - 1.0, around - 0.45)):
        coat.groove(0.85, low, w - 0.85, high, radius=1.2, width=0.08)
    coat.dent(8.0, 2.7, 1.3, 0.9, turn=-12)
    coat.dent(4.4, around - 2.4, 1.2, 0.9, turn=10)
    coat.grime('bottom', 1.6, (0.84, 0.80, 0.74))
    coat.grime('top', 1.6, (0.84, 0.80, 0.74))
    coat.smudge(5.6, 3.6, 2.2, 0.9, (0.88, 0.86, 0.82), streak='across')
    coat.smudge(8.8, around - 3.4, 2.0, 0.9, (0.88, 0.86, 0.82), streak='across')
    coat.smudge(6.5, around / 2, 6.0, 1.5, (0.90, 0.85, 0.78))              # crumbs and smoke around the slots
    coat.scrape(4.0, 1.7, 9, 4.6, count=8, spread=1.2, width=0.09)
    coat.scrape(6.0, around - 2.9, -7, 4.2, count=7, spread=1.0, width=0.08)
    coat.scratches(18, length=(0.6, 2.4))
    # Rust from the foot upward, and from the shoulders down.
    coat.climb(0.0, 5.4, 3.9, lean='left', pitch=0.9)
    coat.climb(7.2, w, 4.1, lean='right', pitch=0.9)
    coat.climb(0.0, 5.0, 3.6, lean='left', pitch=0.9, hang=True)
    coat.climb(8.2, w, 4.0, lean='right', pitch=0.9, hang=True)
    coat.climb(5.4, 8.4, 1.5, lean='middle', hang=True)
    for x, wide, down in ((3.2, 1.2, 2.5), (7.0, 0.7, 1.4), (11.0, 1.1, 2.2)):
        coat.tongue(x, side + 2.0, wide, 0.9, down)
        coat.tongue(w - x, around - side - 2.0, wide, 0.9, down, over=True)
    middle = around / 2
    for x, y, rx, ry in ((1.0, middle + 0.5, 0.8, 1.1), (12.0, middle - 0.4, 0.8, 1.3), (6.4, middle, 1.9, 0.26), (3.4, middle + 1.7, 0.9, 0.35), (9.4, middle - 1.7, 1.0, 0.35)):
        coat.rust(x, y, rx, ry)
    coat.nicks(38, size=(0.12, 0.38), rusty=0.8)

    ends = []
    for seed in (22, 23):
        p = Panel(t['d'], t['h'] - t['low'], CHROME, seed)
        p.sheen((0.4, 0.8), (1.5, 0.3))
        p.grime('bottom', 1.2, (0.84, 0.80, 0.74))
        p.smudge(3.2, 3.2, 1.6, 1.6, (0.90, 0.87, 0.82))
        p.drips(2.4, 4.0, 2.4, 4, length=(0.6, 1.6))
        p.scratches(7)
        p.climb(0.0, 2.8, 2.2, lean='left')
        p.climb(4.0, t['d'], 2.6, lean='right')
        p.tongue(3.2 if seed == 22 else 4.2, t['h'] - t['low'] - 0.9, 1.7, 0.8, 1.5)
        p.nicks(9, size=(0.10, 0.28), rusty=0.8)
        ends.append(p)
    return dict(coat=coat, left=ends[0], right=ends[1])


WASHER = dict(w=8.4, d=8.0, h=9.0, door=(4.2, 3.9), knobs=7.85)


def paint_washer():
    w, d, h = WASHER['w'], WASHER['d'], WASHER['h']
    cx, cy = WASHER['door']

    front = Panel(w, h, AGED, 31)
    front.sheen((0.0, 1.0), (1.3, 0.35), (6.6, 0.8))
    front.groove(0.32, 0.32, w - 0.32, 6.85, radius=0.45)
    front.smudge(cx, cy, 3.45, 3.4, (0.88, 0.87, 0.82))                     # dirt all around the round door
    front.dent(1.35, 1.7, 0.8, 0.6, turn=30)
    front.dent(7.3, 5.9, 0.6, 0.5)
    front.grime('bottom', 1.5)
    front.grime('all', 0.4, (0.90, 0.89, 0.86))
    front.drips(1.2, 3.4, 7.05, 5, length=(0.9, 2.6), factor=LIME)          # soap, from the drawer
    front.drips(cx - 2.0, cx + 2.0, 1.45, 7, length=(0.6, 1.4), factor=TEARS)
    front.scrape(5.0, 1.0, 14, 2.7, count=7, spread=0.8, width=0.08)
    front.scratches(8)
    front.climb(0.0, 3.6, 1.9, lean='left')
    front.climb(4.6, w, 2.4, lean='right')
    front.drip(7.75, 6.0, 1.8, 0.12)
    front.rust(7.75, 6.3, 0.42, 0.5)
    front.drip(0.6, 5.0, 1.3)
    front.rust(0.6, 5.2, 0.32, 0.42)
    front.climb(4.8, w, 0.9, lean='right', hang=True)
    front.nicks(18)
    front.chipped(('left', 'right', 'top'), 5)

    sides = []
    for seed, flip in ((32, False), (33, True)):
        p = Panel(d, h, mix(AGED, '#bfc6c2', 0.35), seed)
        at = lambda x: d - x if flip else x
        p.sheen((0.6, 1.1), (2.2, 0.35), (5.6, 0.7))
        p.groove(0.9, 1.0, d - 0.9, h - 1.2, radius=0.7)
        p.dent(at(5.6), 5.9, 1.3, 1.0, turn=-20)
        p.dent(at(2.6), 7.2, 0.6, 0.45)
        p.smudge(at(4.4), 4.4, 2.4, 1.5, streak='down')
        p.grime('bottom', 2.0)
        p.grime('all', 0.45, (0.90, 0.89, 0.87))
        p.drips(0.6, d - 0.6, h - 0.2, 7, length=(1.0, 3.6), factor=TEARS)
        p.scrape(1.4, 2.2 if flip else 6.4, 9 if flip else -12, 4.8, count=9, spread=1.3, width=0.09)
        p.scratches(10, length=(0.6, 2.0))
        p.climb(0.0, d, 3.0, lean='left' if flip else 'right')
        p.climb(0.4, 3.0, 1.8, lean='left', hang=True)
        if not flip:                                                        # the hoses go in here, and they leak
            for x, y in ((2.6, 2.6), (4.4, 4.6)):
                p.drips(x - 0.6, x + 0.6, y - 0.7, 3, length=(0.8, 1.9))
                p.rust(x, y, 1.05, 1.0, jag=0.3)
        else:
            p.drip(1.5, 5.2, 1.6, 0.12)
            p.rust(1.5, 5.6, 0.6, 0.55)
        p.nicks(18)
        p.chipped(('left', 'right'), 6)
        sides.append(p)

    back = Panel(w, h, mix(AGED, '#a9b0ad', 0.55), 34)
    for x in (1.15, w - 1.15):
        for y in (1.35, 4.4, 7.3):
            back.bolt(x, y)
    back.smudge(4.0, 5.0, 2.0, 2.0, streak='down')
    back.dent(2.9, 2.9, 0.9, 0.7)
    back.grime('bottom', 2.4)
    back.grime('all', 0.5, (0.89, 0.88, 0.86))
    back.drips(1.4, w - 1.4, h - 1.6, 6, length=(1.0, 3.4), factor=TEARS)
    back.scratches(9)
    back.climb(0.0, w, 2.6, lean='both')
    back.rust(6.3, 5.4, 0.7, 0.5)
    back.nicks(14)

    top = Panel(w, d, AGED, 35)
    for x, y, r in ((5.9, 5.2, 0.75), (5.3, 5.7, 0.75), (2.0, 2.2, 0.6)):   # rings that cups left
        part = top.near(x - 1.2, y - 1.2, x + 1.2, y + 1.2)
        ring = abs((((top.X[part] - x) ** 2 + (top.Y[part] - y) ** 2) ** 0.5) - r + 0.05 * top.mid[part]) - 0.05
        top.tint(part, top.inside(ring), (0.78, 0.68, 0.56))
    top.scratches(9)
    top.grime('all', 0.7, (0.88, 0.87, 0.83))
    top.dust(0.42)
    top.rust(1.0, 7.0, 0.9, 0.7)
    top.rust(7.5, 0.9, 0.6, 0.6)
    top.nicks(10)
    top.chipped(('left', 'right', 'top', 'bottom'), 4)

    knobs = Panel(w - 0.5, 1.5, '#c3c9c6', 36)                              # the strip with the knobs on it
    knobs.grime('all', 0.28, (0.88, 0.87, 0.83))
    knobs.smudge(4.9, 0.75, 1.5, 0.6, (0.88, 0.86, 0.80))                   # fingers
    knobs.drips(0.4, 7.4, 1.4, 5, length=(0.4, 1.1), factor=TEARS)
    knobs.scratches(5, length=(0.4, 1.0))
    knobs.climb(5.6, w - 0.5, 0.75, lean='right')
    knobs.climb(0.0, 1.6, 0.6, lean='left', hang=True)
    knobs.nicks(7, size=(0.08, 0.18))
    knobs.chipped(('left', 'right', 'bottom'), 3, size=(0.10, 0.24))
    return dict(front=front, left=sides[0], right=sides[1], back=back, top=top, knobs=knobs)


# The cup of a plunger from its rim up to the neck, as (radius, height), and how long that line is.
CUP = [(2.75, 0.35), (2.35, 0.9), (1.5, 1.9), (0.85, 2.5), (0.6, 2.75)]
CUP_LONG = sum(((r2 - r1) ** 2 + (z2 - z1) ** 2) ** 0.5 for (r1, z1), (r2, z2) in zip(CUP, CUP[1:]))
STICK = dict(r=0.33, long=10.0)


def paint_plunger():
    cup = Panel(pi * CUP[0][0], CUP_LONG, '#c2413a', 41)                    # half way around; the other half mirrors it
    cup.smudge(2.6, 1.7, 1.5, 0.9, (0.86, 0.80, 0.80))
    cup.smudge(6.6, 2.0, 1.2, 0.7, (0.88, 0.84, 0.84))
    for x in cup.dice.uniform(0.2, cup.w - 0.2, 9):                         # rubber that has gone hard cracks from the rim
        cup.scratch(x, 0.0, cup.dice.uniform(72, 108), cup.dice.uniform(0.5, 1.5), 0.08, bend=cup.dice.uniform(-0.1, 0.1), color=(0.36, 0.10, 0.10))
    cup.scrape(1.2, 1.0, 14, 2.6, count=5, spread=0.7, color=(0.86, 0.62, 0.58), strength=0.7)
    cup.scrape(5.0, 0.8, -10, 2.0, count=4, spread=0.6, color=(0.86, 0.62, 0.58), strength=0.7)
    dirt = 0.5 * cup.wide + 0.3 * cup.mid + 0.1 * cup.fine                  # moon dust that crept up from below
    everywhere = (slice(None), slice(None))
    cup.cover(everywhere, cup.inside(cup.Y - 0.75 * (0.8 + dirt)), (0.66, 0.53, 0.53), 0.8)
    cup.cover(everywhere, cup.inside(cup.Y - 0.32 * (0.8 + dirt)), (0.68, 0.66, 0.68), 0.85)

    stick = Panel(pi * STICK['r'], STICK['long'], WOOD, 42)
    for _ in range(26):                                                     # the grain of the wood
        stick.scratch(stick.dice.uniform(0.05, stick.w), stick.dice.uniform(0, 8.5), 90, stick.dice.uniform(0.8, 3.0), 0.035, color=(0.45, 0.30, 0.18), strength=0.6)
    stick.grime('bottom', 2.2, (0.80, 0.76, 0.72))
    stick.smudge(0.5, 8.3, 0.9, 1.0, (0.80, 0.74, 0.68))                    # where hands held it
    stick.smudge(0.4, 4.6, 0.8, 0.7, (0.86, 0.82, 0.78))
    for y in (1.4, 3.3, 6.1, 9.2):                                          # lacquer that came off
        part = stick.near(0, y - 1, stick.w, y + 1)
        d = abs(stick.Y[part] - y) - 0.22 + 0.3 * stick.mid[part] + 0.1 * stick.fine[part]
        stick.cover(part, stick.inside(d), (0.80, 0.63, 0.45), 0.85)
    return dict(cup=cup, stick=stick)


def paint_all():
    """Paint every side of every thing: the sides by thing, and the picture that holds them all."""
    sides = dict(fridge=paint_fridge(), toaster=paint_toaster(), washer=paint_washer(), plunger=paint_plunger())
    atlas = Atlas().pack([panel for thing in sides.values() for panel in thing.values()])
    return sides, atlas.picture()


# --- the shapes that wear them ---

def fridge(p, sides):
    """A fridge as tall as a house, its big door ajar and cold light coming out. The doors look along -y."""
    w, d, h, foot = FRIDGE['w'], FRIDGE['d'], FRIDGE['h'], FRIDGE['foot']
    front, shut = -d / 2, w - 0.12
    edge, metal = mix(ENAMEL, '#a9bac0', 0.5), '#87919b'
    p.box((w - 0.5, d - 0.5, 0.7), at=(0, 0, 0.35), color=STEEL_DARK)
    p.box((w, d, h - foot), at=(0, 0, foot + (h - foot) / 2), color=mix(ENAMEL, '#8fa3ab', 0.5), bevel=0.45, seg=3,
          skin=dict(left=sides['left'], right=sides['right'], back=sides['back'], top=sides['top']))
    p.box((shut, 0.42, 3.9), at=(0, front - 0.2, h - 2.2), color=edge, bevel=0.14, seg=2, skin=dict(front=sides['freezer']))
    p.box((w - 0.3, 0.3, 0.22), at=(0, front - 0.06, h - 4.28), color=INK)                          # the gap between the doors
    p.box((w - 1.0, 0.2, 8.3), at=(0, front + 0.02, 5.2), color='#9fe3ff', mat=GLOW)                # the light inside

    def handle(x, z, y):
        """A bar on two feet, lying along x."""
        p.box((2.2, 0.32, 0.36), at=(x, y - 0.38, z), color=metal, bevel=0.1, seg=2)
        for foot_x in (x - 0.8, x + 0.8):
            p.box((0.3, 0.3, 0.3), at=(foot_x, y - 0.12, z), color=STEEL_DARK)

    handle(-w / 2 + 1.65, h - 3.7, front - 0.41)
    p.box((1.1, 0.08, 0.42), at=(w / 2 - 1.3, front - 0.44, h - 1.0), color=metal)                  # where its name was
    p.push(at=(w / 2 - 0.06, front, 0), rot=(0, 0, radians(24)))                                    # the big door, on its hinge
    p.box((shut, 0.42, 8.6), at=(-shut / 2, -0.2, 5.2), color=edge, bevel=0.14, seg=2, skin=dict(front=sides['door']))
    handle(-shut + 1.59, 8.75, -0.41)
    p.pop()
    back = d / 2
    p.box((w - 1.4, 0.2, 2.8), at=(0, back + 0.04, 2.4), color='#3b3f4a')                           # the grille over the motor
    for i in range(5):
        p.box((w - 1.8, 0.1, 0.16), at=(0, back + 0.16, 1.4 + i * 0.5), color='#7c8590')
    p.tube([(1.8, back + 0.1, 3.6), (2.2, back + 0.7, 2.4), (2.6, back + 1.0, 0.4)], 0.16, color=RUBBER, seg=6)


def capsule(length, width, steps=5):
    """The outline of a slot: a bar with round ends. For Part.prism."""
    r = width / 2
    reach = length / 2 - r
    points = [(reach + r * cos(a), r * sin(a)) for a in (-pi / 2 + pi * i / steps for i in range(steps + 1))]
    return points + [(-x, -z) for x, z in points]


def toaster(p, sides):
    """A toaster the size of a bus: a round-shouldered loaf of rusty metal, its lever and knobs at the +x end."""
    t = TOASTER
    w, d, h, low = t['w'], t['d'], t['h'], t['low']
    cream, brown, black = '#e6ddc9', '#6d4a34', '#34343c'
    p.box((w + 0.35, d + 0.35, low + 0.1), at=(0, 0, (low + 0.1) / 2), color=black, bevel=0.35, seg=2)

    def ring(x, inset):
        """The outline of the loaf at one place along it, from the foot of the -y side over the top to the other foot."""
        half, top = d / 2 - inset, h - inset
        bend = t['bend'] - 0.4 * inset
        points = [(x, -half, low)]
        points += [(x, -half + bend - bend * cos(a), top - bend + bend * sin(a)) for a in (pi / 2 * i / 6 for i in range(7))]
        points += [(x, half - bend + bend * sin(a), top - bend + bend * cos(a)) for a in (pi / 2 * i / 6 for i in range(7))]
        return points + [(x, half, low)]

    # How far along the coat each point of the outline lies, measured on the full-size ring.
    full = ring(0, 0)
    along = [0.0]
    for (_, y1, z1), (_, y2, z2) in zip(full, full[1:]):
        along.append(along[-1] + ((y2 - y1) ** 2 + (z2 - z1) ** 2) ** 0.5)
    stretch = sides['coat'].h / along[-1]                                   # the painting follows the true curve, the shape its corners

    round_end = [(w / 2 - t['ends'] + t['ends'] * sin(a), 0.7 * t['ends'] * (1 - cos(a))) for a in (pi / 2 * k / 4 for k in range(5))]
    stations = [(-x, inset) for x, inset in reversed(round_end)] + round_end
    tmp = p._fresh()
    uv = tmp.loops.layers.uv.new('UVMap')
    rings = [[tmp.verts.new(point) for point in ring(x, inset)] for x, inset in stations]
    for (x1, _), (x2, _), left, right in zip(stations, stations[1:], rings, rings[1:]):
        for i in range(len(left) - 1):
            face = tmp.faces.new((left[i], right[i], right[i + 1], left[i + 1]))
            for corner, (x, k) in zip(face.loops, ((x1, i), (x2, i), (x2, i + 1), (x1, i + 1))):
                corner[uv].uv = sides['coat'].uv(x + w / 2, along[k] * stretch)
    for loop, name, way in ((rings[0], 'left', -1), (rings[-1], 'right', 1)):
        face = tmp.faces.new(loop if way < 0 else list(reversed(loop)))
        for corner in face.loops:
            corner[uv].uv = sides[name].uv(d / 2 + way * corner.vert.co.y, corner.vert.co.z - low)
    p._take(tmp, '#ffffff', WORN, True, kit.place())

    for y in (-0.82, 0.82):                                                                         # the two slots
        p.prism(capsule(w - 3.0, 1.2), 0.3, at=(0, y, h - 0.09), rot=(pi / 2, 0, 0), color='#8e8578')
        p.prism(capsule(w - 3.3, 0.86), 0.3, at=(0, y, h - 0.05), rot=(pi / 2, 0, 0), color=INK)
    end = w / 2
    p.push(at=(end, 0, 0), rot=(0, 0, pi / 2))                                                      # now -y looks out of the +x end
    p.prism([(x, z + 3.95) for x, z in ((-0.75, -1.75), (0.75, -1.75), (0.75, 0.9), (0.53, 1.43), (0, 1.65), (-0.53, 1.43), (-0.75, 0.9))], 0.16, color=cream)
    p.box((0.62, 0.2, 2.7), at=(0, -0.03, 3.75), color=INK)
    p.box((1.9, 1.0, 0.62), at=(0, -0.6, 4.75), color=brown, bevel=0.2, seg=2)
    for x in (-1.85, 1.85):
        p.cyl(0.72, 0.26, at=(x, -0.08, 2.35), rot=(pi / 2, 0, 0), color=cream, seg=14)
        p.cyl(0.52, 0.5, at=(x, -0.16, 2.35), rot=(pi / 2, 0, 0), color=black, seg=14)
        p.box((0.1, 0.06, 0.42), at=(x, -0.43, 2.48), rot=(0, 0.5 if x > 0 else -0.7, 0), color=cream)
    p.pop()


def washer(p, sides):
    """A washing machine as big as a hut, its round door looking along -y, hoses at its left."""
    w, d, h = WASHER['w'], WASHER['d'], WASHER['h']
    front, back, left = -d / 2, d / 2, -w / 2
    grey, chrome = '#747d87', '#98a1a9'
    p.box((w, d, h), at=(0, 0, h / 2), color=AGED, bevel=0.4, seg=3, skin=sides)
    p.box((w - 0.5, 0.3, 1.5), at=(0, front - 0.08, WASHER['knobs']), color='#b3b9b7', skin=dict(front=sides['knobs']))
    p.box((2.6, 0.3, 0.95), at=(left + 1.9, front - 0.16, WASHER['knobs']), color='#a4abac')
    p.box((1.3, 0.2, 0.2), at=(left + 1.9, front - 0.32, WASHER['knobs'] + 0.18), color=grey)
    for x in (0.35, 1.65):
        p.cyl(0.56, 0.2, at=(x, front - 0.24, WASHER['knobs']), rot=(pi / 2, 0, 0), color='#dfe2dc', seg=12)
        p.cyl(0.42, 0.5, at=(x, front - 0.32, WASHER['knobs']), rot=(pi / 2, 0, 0), color=grey, seg=12)
    p.box((1.3, 0.3, 0.62), at=(w / 2 - 1.25, front - 0.16, WASHER['knobs']), color='#8fe6ff', mat=GLOW)
    z = WASHER['door'][1]
    p.torus(2.62, 0.36, at=(0, front - 0.18, z), rot=(pi / 2, 0, 0), color=chrome, seg=(24, 8))
    p.torus(2.05, 0.3, at=(0, front - 0.24, z), rot=(pi / 2, 0, 0), color='#c9cecb', seg=(24, 6))
    p.cyl(2.3, 0.3, at=(0, front - 0.1, z), rot=(pi / 2, 0, 0), color='#27344d', seg=24)
    p.plate([(-1.2, front - 0.27, z + 0.6), (-0.8, front - 0.27, z + 0.4), (0.2, front - 0.27, z + 1.45), (-0.4, front - 0.27, z + 1.35)], color='#6d8fba', quiet=True)
    p.box((0.5, 0.5, 1.3), at=(2.95, front - 0.45, z), color=grey)
    p.box((w - 1.6, 0.16, h - 2.4), at=(0, back + 0.03, h / 2 - 0.2), color='#aeb4b0', skin=dict(back=(sides['back'], 0.8, 1.0)))    # the plate on its back
    for x in (-1.4, 1.2):
        p.cyl(0.5, 0.5, at=(x, back + 0.25, h - 2.4), rot=(pi / 2, 0, 0), color=grey, seg=10)
    p.box((2.0, 0.3, 1.2), at=(2.2, back + 0.14, 1.6), color='#8f9793')
    for y, z in ((1.4, 2.6), (-0.4, 4.6)):                                                          # the hoses
        path = [(left + 0.3, y, z), (left - 1.2, y, z), (left - 1.9, y, z - 0.5), (left - 2.2, y, z - 1.4), (left - 2.2, y, -0.4)]
        p.tube(path, 0.5, color=PIPE, seg=8)
        p.cyl(0.68, 0.36, at=(left - 0.2, y, z), rot=(0, pi / 2, 0), color=FLANGE, seg=8)


def plunger(p, sides):
    """A plunger stuck to the ground: a red rubber cup and a long wooden handle, straight up."""
    red, dark = '#b23a33', '#8d2a22'
    p.lathe([(2.3, 0.0), (2.75, 0.0), CUP[0]], seg=20, color=dark)
    p.lathe(CUP, seg=20, skin=sides['cup'])
    p.lathe([CUP[-1], (0.6, 3.3), (0.0, 3.3)], seg=20, color=red)
    p.cyl(0.4, 0.55, at=(0, 0, 3.5), color=WOOD_DARK, seg=10)
    p.lathe([(STICK['r'], 0.0), (STICK['r'], STICK['long'])], at=(0, 0, 3.3), seg=10, skin=sides['stick'])
    p.ball(0.36, at=(0, 0, 3.3 + STICK['long']), color=WOOD, seg=(10, 6))
