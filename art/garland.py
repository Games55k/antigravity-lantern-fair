"""Render the ornamental New Year garland with the same camera as market.py."""
import argparse
import math
from pathlib import Path

from studio import Model, bpy, mat, scene, setup, tilt
from mathutils import Vector

m = Model()
red = mat('#d9240d', rough=.37, glow=.12)
silk = mat('#fa4314', rough=.43, glow=.16)
cord = mat('#9c190e')
wood = mat('#72331a', rough=.38)
gold = mat('#ffc255', rough=.28, metal=.42, glow=.15)
brass = mat('#be681e', rough=.31, metal=.54, glow=.08)
ink = mat('#53220f')
jade = mat('#338373', rough=.26, metal=.18)
HEIGHT = 40


def point(x, y, depth=0):
    """Layout anchors use image coordinates. Positive depth recedes into the street."""
    return Vector((x, depth, (HEIGHT - y - depth*math.sin(tilt))/math.cos(tilt)))


def beam():
    # A bronze-tipped beam and a pierced knot suspended from the eave.
    m.rod('Wood',point(1,6),point(39,6),1.67,wood,24)
    m.line('Bracket',[point(3,14),point(10,12),point(16,7)],.92,wood)
    m.line('Gilt edge',[point(3,13,-.9),point(10,11,-.9),point(15,7,-.9)],.25,gold)
    m.rod('Lip',point(1,5.3,-1.5),point(38,5.3,-1.5),.19,gold)
    for x in (2,5,12,28,30,37,39):
        m.rod('Bronze ferrule',point(x-.52,6),point(x+.52,6),1.87,brass,24)
        m.rod('Gilt trim',point(x-.23,6),point(x+.23,6),1.99,gold,24)
    m.ell('Bud',point(40.25,6),(1.59,1.84,2.12),gold)
    m.rod('Suspension',point(35,6),point(35,21.4),.73,cord)
    for y in (8,9.8,19.6,21):
        m.ell('Binding',point(35,y),(1.27,1.27,.77),gold)
    for i in range(4):
        a = i*math.pi/2
        loop = []
        for j in range(19):
            t = j*math.tau/18
            u,v = 3.47+1.68*math.cos(t),1.1*math.sin(t)
            loop.append(point(35+u*math.cos(a)-v*math.sin(a),
                              14.7+u*math.sin(a)+v*math.cos(a),.12))
        m.line('Silk knot',loop,.64,silk)
    for r,material,d in [(4.3,gold,-.6),(3.46,red,-1.02),(1.91,gold,-1.48)]:
        with m.group('Diamond',*point(35,14.7,d)):
            m.rings('Filigree', [[(r*math.cos(i*math.pi/2),y,r*math.sin(i*math.pi/2))
                                  for i in range(4)] for y in [.35,-.35]],material,False)
    m.ell('Jade bead',point(35,14.65,-2),(1.1,.66,1.1),jade)
    m.lamp(point(31,9,-8),162,'#ffb762',4)


def ornament(x,y,side,variant):
    # Alternate the folds and tilt so the silk braid has some depth.
    base = point(x+side*1.4,y+.75,-.25)
    top = point(x+side*(10.6 if variant else 11.05),y+(9 if variant else 8.25),1.2)
    axis = top-base
    m.rod('Silk tie',point(x,y),base,.79,cord)
    m.rod('Vermilion paper',base,top,2.92,red if variant else silk,32)
    m.rod('Rolled rim',base-.03*axis,base,2.81,brass,32)
    m.rod('Red seal',base-.04*axis,base-.03*axis,2.09,cord,32)
    for t,width,finish in [(.065,.084,gold),(.2,.032,gold),(.79,.034,brass),
                           (.855,.095,gold),(.977,.023,ink)]:
        m.rod('Gilt bands',base+t*axis,base+(t+width)*axis,2.99,finish,32)
    front = Vector((0,-1,0))
    normal = (front - axis.normalized()*front.dot(axis.normalized())).normalized()
    across = axis.normalized().cross(normal)
    for r,finish,d in [(1.71,gold,2.97),(1.03,red,3.05)]:
        c = base + .5*axis + normal*d
        u,v = axis.normalized()*r,across*r
        m.mesh('Gold leaf',[c+u,c+v,c-u,c-v],[(0,1,2,3)],finish)
    m.ell('Stud',c+normal*.05,(.5,.24,.5),gold)
    m.lamp(point(x+side*4,y+1,-9),205,'#ffdf9b',3.5)


def tassel():
    for i in range(24):
        a = i*math.tau/24
        m.line('Thread',[point(102+math.cos(a)*r,h,math.sin(a)*r)
                         for r,h in [(1,5),(1.31,8),(2.42,14),(2.86,16-abs(math.cos(a)))]],
               .29,silk if i%4==0 else red)
    m.rod('Loop',point(102,1),point(102,5),.72,cord)
    m.ell('Bell',point(102,5),(2.66,2.66,2.5),brass)
    m.rod('Rim',point(102,5.6),point(102,6.85),2.78,gold,24)
    m.rod('Binding',point(102,8),point(102,8.81),1.71,gold,24)
    m.lamp(point(100,4,-6),115,'#ffc971',2)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=Path('src/runtime/garland.webp'))
    parser.add_argument('--blend',type=Path)
    args = parser.parse_args()
    setup(112, HEIGHT, 8, 48)
    beam()
    for row in (0,1):
        ornament(64,4+20*row,-1,row)
        ornament(72,4+20*row,1,row)
    tassel()
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()),compress=True)
    bpy.ops.render.render(write_still=True)
