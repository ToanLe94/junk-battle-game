"""Shader and compositor nodes, written as sums instead of clicked together.

    g = Graph(material.node_tree)
    g.finish(g.ramp(g.sun_on(...) * 0.6 + 0.2, [(0, '#402010'), (1, '#ffe0a0')]))
"""

import bpy


def lin(color, alpha=1.0):
    """A colour as Blender stores it. `color` is '#rrggbb' as seen on screen, or numbers that are linear already."""
    if not isinstance(color, str):
        return (*color[:3], alpha)
    parts = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in parts], alpha)


class Val:
    """What comes out of a node. It can be reckoned with like a number (or like a vector, with `Graph.vec`)."""

    def __init__(self, graph, socket):
        self.g, self.socket = graph, socket

    def __add__(self, other): return self.g.math('ADD', self, other)
    def __radd__(self, other): return self.g.math('ADD', other, self)
    def __sub__(self, other): return self.g.math('SUBTRACT', self, other)
    def __rsub__(self, other): return self.g.math('SUBTRACT', other, self)
    def __mul__(self, other): return self.g.math('MULTIPLY', self, other)
    def __rmul__(self, other): return self.g.math('MULTIPLY', other, self)
    def __truediv__(self, other): return self.g.math('DIVIDE', self, other)
    def __rtruediv__(self, other): return self.g.math('DIVIDE', other, self)
    def __pow__(self, other): return self.g.math('POWER', self, other)
    def __neg__(self): return self.g.math('MULTIPLY', self, -1.0)


class Graph:
    def __init__(self, tree, clear=True):
        self.tree = tree
        if clear:
            tree.nodes.clear()

    # --- plumbing ---

    def add(self, kind, inputs=None, **props):
        node = self.tree.nodes.new(kind)
        for name, value in props.items():
            setattr(node, name, value)
        for name, value in (inputs or {}).items():
            self.plug(node.inputs[name], value)
        return node

    def plug(self, socket, value):
        if value is None:
            return
        if isinstance(value, Val):
            self.tree.links.new(value.socket, socket)
        elif isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        elif isinstance(value, str) and value.startswith('#'):
            socket.default_value = lin(value)
        elif isinstance(value, (tuple, list)) and socket.type == 'RGBA':
            socket.default_value = lin(value)
        else:
            socket.default_value = value

    def out(self, node, name=0):
        return Val(self, node.outputs[name])

    # --- numbers ---

    def math(self, op, a, b=None, c=None, clamp=False):
        node = self.tree.nodes.new('ShaderNodeMath')
        node.operation = op
        node.use_clamp = clamp
        for i, value in enumerate((a, b, c)):
            self.plug(node.inputs[i], value)
        return self.out(node)

    def least(self, a, b): return self.math('MINIMUM', a, b)
    def most(self, a, b): return self.math('MAXIMUM', a, b)
    def size(self, a): return self.math('ABSOLUTE', a)
    def part(self, a): return self.math('FRACT', a)
    def whole(self, a): return self.math('FLOOR', a)

    def step(self, low, high, x, kind='SMOOTHSTEP'):
        """0 below `low`, 1 above `high`, smooth between them. `low` may be the higher of the two."""
        node = self.add('ShaderNodeMapRange', interpolation_type=kind)
        flip = not isinstance(low, Val) and not isinstance(high, Val) and low > high
        values = (x, high, low, 1.0, 0.0) if flip else (x, low, high, 0.0, 1.0)
        for name, value in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), values):
            self.plug(node.inputs[name], value)
        return self.out(node)

    # --- places and directions ---

    def vec(self, op, a, b=None, scale=None):
        node = self.tree.nodes.new('ShaderNodeVectorMath')
        node.operation = op
        self.plug(node.inputs[0], a)
        if b is not None:
            self.plug(node.inputs[1], b)
        if scale is not None:
            self.plug(node.inputs['Scale'], scale)
        return self.out(node, 'Value' if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else 'Vector')

    def xyz(self, vector):
        node = self.add('ShaderNodeSeparateXYZ', {'Vector': vector})
        return [self.out(node, i) for i in range(3)]

    def join(self, x=0.0, y=0.0, z=0.0):
        return self.out(self.add('ShaderNodeCombineXYZ', {'X': x, 'Y': y, 'Z': z}))

    def here(self): return self.out(self.add('ShaderNodeNewGeometry'), 'Position')
    def normal(self): return self.out(self.add('ShaderNodeNewGeometry'), 'Normal')
    def eye(self): return self.out(self.add('ShaderNodeNewGeometry'), 'Incoming')
    def own(self): return self.out(self.add('ShaderNodeTexCoord'), 'Object')
    def luck(self): return self.out(self.add('ShaderNodeObjectInfo'), 'Random')
    def far(self): return self.out(self.add('ShaderNodeCameraData'), 'View Distance')

    def attribute(self, name, what='Factor'):
        node = self.add('ShaderNodeAttribute', attribute_name=name)
        return self.out(node, what if what in node.outputs else 'Fac')

    # --- patterns ---

    def noise(self, at, scale=1.0, detail=2.0, rough=0.5, twist=0.0, what='Factor'):
        """Soft random numbers around 0.5; `what`='Color' gives three of them."""
        node = self.add('ShaderNodeTexNoise', {'Vector': at, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': twist})
        return self.out(node, what)

    def cells(self, at, scale=1.0, feature='F1', what='Distance', random=1.0):
        node = self.add('ShaderNodeTexVoronoi', {'Vector': at, 'Scale': scale, 'Randomness': random}, feature=feature)
        return self.out(node, what)

    # --- colours ---

    def ramp(self, x, stops, hard=False):
        node = self.tree.nodes.new('ShaderNodeValToRGB')
        ramp = node.color_ramp
        ramp.interpolation = 'CONSTANT' if hard else 'LINEAR'
        while len(ramp.elements) < len(stops):
            ramp.elements.new(1.0)
        for element, (place, color) in zip(ramp.elements, stops):
            element.position = place
        for element, (place, color) in zip(ramp.elements, stops):
            element.color = lin(color) if isinstance(color, (str, tuple, list)) else (color, color, color, 1)
        self.plug(node.inputs[0], x)
        return self.out(node)

    def steps(self, x, tones, soft=0.02):
        """Flat tones with a narrow blend between them: `tones` are (where it begins, colour), the first beginning at 0."""
        stops = [(0.0, tones[0][1])]
        for (_, before), (at, color) in zip(tones, tones[1:]):
            stops += [(max(0.0, at - soft), before), (min(1.0, at + soft), color)]
        return self.ramp(x, stops)

    def mix(self, much, a, b, blend='MIX'):
        node = self.add('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        node.clamp_factor = True
        for socket, value in zip([s for s in node.inputs if s.enabled and s.type in ('RGBA', 'VALUE')], (much, a, b)):
            self.plug(socket, value)
        return Val(self, next(s for s in node.outputs if s.enabled and s.type == 'RGBA'))

    def tint(self, color, much):
        """A colour made brighter or darker by a number."""
        return self.vec('SCALE', lin(color)[:3] if isinstance(color, str) else color, scale=much)

    def bright(self, color):
        return self.out(self.add('ShaderNodeRGBToBW', {'Color': color}))
