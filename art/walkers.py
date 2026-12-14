"""Render the walking cycles, turns, lifted lamp and foreground railing."""
import argparse
import math
from pathlib import Path

from studio import bpy, scene, setup, tilt
from market import balustrade, m, wood, dark, gold, brass, honey
from figures import figure

# One sheet, in screen coordinates. Each set of three rows is a rightward
# stride, a leftward stride, and a turn. The soles are at (14, 28).
FRAMES, WIDTH, HEIGHT = 16, 28, 32
SHEET_HEIGHT = HEIGHT * 13
FACING = 1.36


def pose(row, column, kind, yaw, step=None, lift=0):
    x = WIDTH*(column + .5)
    z = (SHEET_HEIGHT - HEIGHT*row - 28)/math.cos(tilt)
    figure(m, x, 0, 24, kind, yaw, z, step, lift)
    if kind == 'lady':
        m.lamp((x+6*math.sin(yaw),-4,z+11+5*lift), 60, '#ffad53', 2.5)


def door_leaf():
    # The right panel is mirrored at runtime. The two handles meet at the seam.
    with m.group('Tea house door', 184, 0, 3/math.cos(tilt)):
        m.box((0,0,11.5),(6.6,.6,23),dark)
        m.box((0,-.4,14.3),(5.6,.35,15.2),honey)
        m.box((0,-.45,3.6),(5.5,.4,5),wood)
        for x in (-2.94,-1.36,0,1.36,2.94):
            m.box((x,-.76,14.3),(.37,.4,15.6),dark)
        for z in (6.6,9.1,17.4,20,21.8):
            m.box((0,-.88,z),(6.3,.36,.38),wood)
        for z in (3.6,13.3):
            m.line('Carved diamond',[(x,-1,z+h) for x,h in
                [(0,1.9),(1.64,0),(0,-1.9),(-1.64,0),(0,1.9)]],.22,brass)
        m.ell('Pull',(2.35,-1.3,8.6),(.56,.62,.65),gold)
        m.lamp((0,-7,10),85,'#ffbf73',2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=Path('src/runtime/walkers.webp'))
    parser.add_argument('--samples', type=int, default=28)
    parser.add_argument('--blend', type=Path)
    args = parser.parse_args()
    setup(WIDTH*FRAMES, SHEET_HEIGHT, 4, args.samples)
    for base, kind in [(0, 'lady'), (3, 'jade'), (6, 'scholar')]:
        for i in range(FRAMES):
            pose(base, i, kind, FACING, step=i/FRAMES)
            pose(base+1, i, kind, -FACING, step=i/FRAMES)
            pose(base+2, i, kind, FACING*(1-2*i/(FRAMES-1)))
    for i in range(FRAMES):
        u = i/(FRAMES-1)
        pose(9, i, 'lady', .84-2.2*u, lift=math.sin(u*math.pi*.7))
        # Turn upstage and take the steps, then emerge facing the street.
        t = u*u*(3-2*u)
        pose(10, i, 'lady', FACING+(math.pi-.28-FACING)*t, step=u)
        pose(11, i, 'lady', -.28-(FACING-.28)*t, step=u)

    # Same angle, elevation and light as the bridge in market.py. The last
    # 32px of the sheet line up with the bottom 32px of the east street.
    with m.group('Near rail',92,11):
        balustrade(-6)
        m.lamp((-16,-4,20),224)
        m.lamp((16,-4,20),214)
        m.lamp((0,7,28),420,'#ffd797',3)
    door_leaf()
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()), compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
