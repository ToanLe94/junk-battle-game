"""The maps of the ground, painted with numbers, each on a core of its own, and kept in the temporary folder. A change in the scripts
they come from paints them anew."""

import hashlib
import os
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
PATHS = [HERE, os.path.join(TOOLS, 'mix'), os.path.join(TOOLS, 'jupiter'), TOOLS]             # our own files first
FROM = [os.path.join(HERE, '..', '..', '..', 'data', 'arenas.json'), *(os.path.join(HERE, f'{name}.py') for name in ('layout', 'relief', 'paint')), *(os.path.join(TOOLS, 'mix', f'{name}.py') for name in ('relief', 'paint'))]
WORK = ('tracks', 'cracks', 'strokes', 'lay', 'facets', 'slick')


def place():
    """The file for what these scripts paint as they are now."""
    mark = hashlib.md5(b''.join(open(path, 'rb').read() for path in FROM)).hexdigest()[:10]
    return os.path.join(tempfile.gettempdir(), f'ice-ground-{mark}.npz')


def one(name):
    sys.path[:0] = PATHS
    import paint
    return getattr(paint, name)()


def main():
    began, path = time.time(), place()
    if os.path.exists(path):
        return
    with ProcessPoolExecutor(len(WORK)) as crew:
        made = dict(zip(WORK, crew.map(one, WORK)))
    marks = np.stack([made['tracks'], made['cracks'], made['strokes'].repeat(2, 0).repeat(2, 1)], -1)
    half = f'{path}.{os.getpid()}.npz'
    np.savez(half, **{name: (np.clip(dots, 0, 1) * 255 + 0.5).astype(np.uint8) for name, dots in dict(marks=marks, lay=made['lay'], facets=made['facets'], slick=made['slick']).items()})
    os.replace(half, path)
    print(f'maps painted in {time.time() - began:.0f} s')


def kept():
    """The maps of the ground by name."""
    if not os.path.exists(place()):
        subprocess.run([sys.executable, '-B', os.path.abspath(__file__)], check=True)            # Blender's own Python: it can use all cores
    with np.load(place()) as data:
        return {name: data[name].astype(np.float32) / 255 for name in data.files}


if __name__ == '__main__':
    main()
