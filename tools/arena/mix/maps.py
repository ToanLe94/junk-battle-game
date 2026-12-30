"""The maps of the ground and the pictures of space. They are painted with numbers, each on a core of its own, and kept in the
temporary folder: it takes a quarter of a minute, and every render needs them. A change in the scripts they come from paints them anew."""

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
RULES = os.path.join(HERE, '..', '..', '..', 'data', 'arenas.json')
FROM = dict(ground=[RULES, *(os.path.join(HERE, name) for name in ('layout.py', 'relief.py', 'paint.py'))],
            space=[os.path.join(HERE, 'space.py'), os.path.join(TOOLS, 'jupiter', 'sky.py'), os.path.join(TOOLS, 'earth.py')])
WORK = dict(ground=('tracks', 'cracks', 'strokes', 'borders', 'dust', 'tones'), space=('space', 'below'))


def place(name):
    """The file for what these scripts paint as they are now."""
    mark = hashlib.md5(b''.join(open(path, 'rb').read() for path in FROM[name])).hexdigest()[:10]
    return os.path.join(tempfile.gettempdir(), f'mix-{name}-{mark}.npz')


def one(name):
    sys.path[:0] = [HERE, os.path.join(TOOLS, 'jupiter'), TOOLS]
    if name in WORK['space']:
        import space
        return (space.paint(name == 'below') * 255 + 0.5).astype(np.uint8)
    import paint
    return getattr(paint, name)()


def main():
    began, places = time.time(), {name: place(name) for name in WORK}
    missing = [name for name in WORK if not os.path.exists(places[name])]
    jobs = [job for name in missing for job in WORK[name]]
    if not jobs:
        return
    with ProcessPoolExecutor(len(jobs)) as crew:
        made = dict(zip(jobs, crew.map(one, jobs)))
    if 'ground' in missing:
        fine = np.stack([made.pop('tracks'), made.pop('cracks'), made.pop('strokes').repeat(2, 0).repeat(2, 1)], -1)
        for name in ('borders', 'dust', 'tones'):
            made[name] = made[name].astype(np.float16)
        made['marks'] = (fine * 255).astype(np.uint8)
    for name in missing:
        parts = ('borders', 'dust', 'tones', 'marks') if name == 'ground' else WORK['space']
        half = f'{places[name]}.{os.getpid()}.npz'
        np.savez(half, **{part: made[part] for part in parts})
        try:
            os.replace(half, places[name])                         # whole or not at all: another render may be reading
        except PermissionError:                                    # it is: that render has painted the same
            os.remove(half)
    print(f'maps painted in {time.time() - began:.0f} s: {", ".join(missing)}')


def kept():
    """The maps of the ground by name, and the two pictures of space: what is behind the map, and what is below it."""
    if not all(os.path.exists(place(name)) for name in WORK):
        subprocess.run([sys.executable, '-B', os.path.abspath(__file__)], check=True)   # Blender's own Python: it can use all cores
    with np.load(place('ground')) as data:
        ground = {name: data[name].astype(np.float32) / (255 if data[name].dtype == np.uint8 else 1) for name in data.files}
    with np.load(place('space')) as data:
        return ground, *(data[name].astype(np.float32) / 255 for name in WORK['space'])


if __name__ == '__main__':
    main()
