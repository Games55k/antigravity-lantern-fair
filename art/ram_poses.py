"""Render the bridge ram's head gestures and walking cycle in four rows."""
import argparse
from math import cos
from pathlib import Path

from ram import ram
from studio import Model, bpy, scene, setup, tilt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=Path('src/runtime/ram-poses.webp'))
    parser.add_argument('--samples', type=int, default=28)
    args = parser.parse_args()
    m = Model()
    setup(40*16, 32*4, 4, args.samples)
    # All poses have the same ground contact at (20, 28). The walk loops
    # through 16 distinct frames. Other rows are reversible from frame 0.
    for row, action in enumerate(('sniff', 'look', 'step', 'turn')):
        z = (128 - row*32 - 28)/cos(tilt)
        for i in range(16):
            x = 40*i + 20
            amount = i/16 if action == 'step' else i/15
            ram(m, x, 0, 18.9, z, **{action: amount})
            m.lamp((x+11,-5,z+14),92)
            m.lamp((x-12,-7,z+17),60,'#ffba68',3)
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
