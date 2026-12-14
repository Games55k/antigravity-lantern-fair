"""Greetings at the silk booth, by the ram and on the bridge.

Each row starts at rest and ends in a held gesture. The runtime can release
it in reverse or sample a small fraction of a turn between encounters.
"""
import argparse
import math
from pathlib import Path

from figures import figure
from studio import Model, bpy, scene, setup, tilt

FRAMES, WIDTH, HEIGHT = 16, 28, 32
ROWS = 7
m = Model()


def pose(row, frame):
    x = WIDTH*(frame+.5)
    z = ((ROWS-row)*HEIGHT-28)/math.cos(tilt)
    t = frame/(FRAMES-1)
    # First look towards the passer-by, then salute or nod.
    turn = min(1, t*1.42)
    greet = max(0, (t-.31)/.69)
    if row == 0:
        kind, yaw = 'jade', 2.5-1.43*t
        action = dict(bow=.13*greet)
    elif row == 1:
        # Turn across the back of the stall instead of spinning through
        # the long arc facing the camera.
        kind, yaw = 'scholar', -2.6-2.52*turn
        action = dict(salute=t, bow=.25*greet)
    elif row == 2:
        kind, yaw = 'merchant', .18+.86*turn
        action = dict(lantern=True, lift=t)
        m.lamp((x+6+2*t,-3,z+10+6*t),85,'#ffb250',2.5)
    elif row == 3:
        kind, yaw = 'merchant', -1.35-.22*t
        action = dict(bow=.42*t, extend=.10*t, lift=-.08*t)
    elif row == 4:
        kind, yaw = 'jade', -1.36+.97*turn
        action = dict(bow=.27*greet)
    elif row == 5:
        kind, yaw = 'scholar', 1.36-.91*turn
        action = dict(salute=t, bow=.36*greet)
    else:
        # Raise the handle first, then offer the light to the ram.
        kind, yaw = 'lady', 1.36+.09*t
        action = dict(bow=.31*t, extend=.104*t, lift=.625*t+.12*math.sin(t*math.pi))
        m.lamp((x+6.5+4.5*t,-4,z+11),60,'#ffad53',2.5)
    figure(m,x,0,24,kind,yaw,z,**action)
    if row < 2:
        m.lamp((x,6,z+15),145,'#ffb963',3)
    elif row == 3:
        m.lamp((x-7,-7,z+14),92)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=Path('src/runtime/neighbors.webp'))
    parser.add_argument('--blend',type=Path)
    args = parser.parse_args()
    setup(WIDTH*FRAMES,HEIGHT*ROWS,4,32)
    for row in range(ROWS):
        for frame in range(FRAMES):
            pose(row,frame)
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()),compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
