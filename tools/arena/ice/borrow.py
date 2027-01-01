"""Scripts of the lava island that the ice arena needs although it has a file of the same name: `mix('paint')` is tools/arena/mix/paint.py.
Whatever such a script imports itself comes from here first, so it paints and builds with the numbers of this arena."""

import importlib.util
import os
import sys

MIX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'mix')


def mix(name):
    full = f'mix_{name}'
    if full not in sys.modules:
        spec = importlib.util.spec_from_file_location(full, os.path.join(MIX, f'{name}.py'))
        module = sys.modules[full] = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
    return sys.modules[full]
