"""Twelve poses per stall keeper, aligned to the counter layers of stalls.py."""
import argparse
import math
from pathlib import Path

from studio import Model, bpy, mat, scene, setup, tilt
from figures import figure
from mathutils import Vector

m = Model()
bamboo = mat('#d4984a')
leaf = mat('#417048')
cream = mat('#fff1cc', glow=.22)
glaze = mat('#e52e0c', rough=.2, glow=.28)
petal = mat('#ff8196', glow=.15)
outfits = [
    ('#e3c59b','#7c4632','#985639','#813824'),
    ('#334d6b','#32485b','#ffbf77','#cb5a35'),
    ('#eea0a0','#76283f','#ffe9b8','#a43250')
]


def pose(shop, frame):
    lift = frame / 11
    x = 10 + frame*24
    z = (84 - shop*28 - 25)/math.cos(tilt)
    # Serve towards the customer, inclining the head on the way down.
    yaw = [.88, .1, -.12][shop] - lift*[.65,.56,.48][shop]
    wrist = Vector(figure(m,x,0,18,'jade' if shop == 2 else 'merchant',
                          yaw,z,lift=lift,serving=True,colors=outfits[shop]))
    def offset(a,b,h):
        return wrist + Vector((a,b,h))

    if shop == 0:
        # A bun between two bamboo tongs.
        for d in (-.52,.52):
            m.rod('Tongs',offset(-1.3,0,-.2),offset(4.2,d,1.1-.6*lift),.16,bamboo)
        m.ell('Bao',offset(4.15,0,1.25-.6*lift),(1.22,1.08,.95),cream)
    elif shop == 1:
        direction = Vector((.76-.60*lift,0,.5+.5*lift)).normalized()
        m.rod('Skewer',wrist-direction,wrist+direction*6.7,.14,bamboo)
        for i in range(4):
            m.ell('Haw',wrist+direction*(1.6+i*1.36),(.74,)*3,glaze)
    else:
        tip = offset(2.5-1.4*lift,0,1.7+1.4*lift)
        m.rod('Stem',wrist,tip,.15,leaf)
        for i in range(6):
            a = i*math.tau/6
            p = tip + Vector((.9*math.cos(a),-.1,.9*math.sin(a)))
            m.ell('Petal',p,(.78,.55,.7),petal)
        m.ell('Heart',tip+Vector((0,-.5,.1)),(.57,)*3,cream)
    m.lamp((x+3,-6,z+14),75,'#ffb964',3)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=Path('src/runtime/vendors.webp'))
    parser.add_argument('--blend',type=Path)
    args = parser.parse_args()
    setup(288,84,4,32)
    for row in range(3):
        for col in range(12):
            pose(row,col)
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()),compress=True)
    bpy.ops.render.render(write_still=True)
