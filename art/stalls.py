"""Booth layers. The spare cell above the cart holds the west lantern counter."""
import argparse
from math import sin, cos, tau
from pathlib import Path
from random import Random

from studio import bpy, scene, setup, tilt
from market import m, mat, wood, dark, gold, brass, edge, red, lantern, honey, silk

rng = Random(127)
cane = mat('#da964f')
rim = mat('#ffc371')
twine = mat('#94532f')
bamboo = mat('#9a6b36')
pine = mat('#246667', glow=.13)
ginger = mat('#e5a559', glow=.26)
cotton = mat('#fff2d4')
box, rod, ball = m.box, m.rod, m.ell


def disk(x,y,z,h,r,finish):
    rod('Turned wood',(x,y,z),(x,y,z+h),r,finish,24)


def booth():
    # Soft indigo cloth sagging between the rafters, with a scalloped valance.
    for x in (-19,19):
        rod('Bamboo',(x,3,0),(x,3,23),.6,bamboo)
        rod('Brace',(x,3,15),(x*.7,4,22.4),.37,bamboo)
        for z in range(2,22,4):
            disk(x,3,z,.36,.72,rim)
    for y,z in [(5,23),(13,21),(-.6,20.8)]:
        rod('Awning spar',(-24,y,z),(24,y,z),.49,brass)
    for side in (1,-1):
        for i in range(12):
            start = i*4-24
            def surface(u,v):
                return (start+4*u, 5+v*(8 if side==1 else -6),
                        23.5-2.65*v**1.4-.26*sin(tau*u/2)+.004*(start+4*u)**2)
            cover = m.mat('#467e78',glow=.12) if i%2 else pine
            for k in range(4):
                m.mesh('Cloth',[surface(t,v) for t,v in
                       ((0,k/4),(1,k/4),(1,(k+1)/4),(0,(k+1)/4))],[(0,1,2,3)],cover)
            m.line('Cord',[surface(0,k/4) for k in range(5)],.06,ginger)
            if side>0:
                continue
            edge_points=[]
            for j in range(11):
                x,y,z = surface(j/10,1)
                edge_points.append((x,y,z-1.4-1.63*sin(tau*j/20)))
            m.mesh('Scallop',[surface(0,1),surface(1,1)]+edge_points[::-1],
                   [tuple(range(13))],cover)
            m.line('Braid',edge_points,.2,ginger)
    for x in (-16.2,17):
        lantern(x,.45,19.6,2.65,power=85)
    m.lamp((1,-8,21),170,'#ffb168',5)


def counter():
    box((0,3.4,4.5),(35,6,7),wood)
    for x in (-16.5,16.5):
        box((x,.25,4.4),(1.39,.87,8.5),dark)
        for z in (1,7):
            box((x,-.32,z),(1.56,.23,.42),brass)
    box((0,3.5,8.3),(39,7.6,.94),dark)
    box((0,3.5,8.88),(39.5,7.9,.29),cane)
    box((0,.15,4.8),(29,.74,5.2),red)
    for z in (2.5,7.12):
        box((0,-.28,z),(29,.23,.26),brass)
    for x in (-10,0,10):
        m.line('Lozenge',[(x+u,-.45,4.8+v) for u,v in
               [(-2.72,0),(0,-2),(2.72,0),(0,2),(-2.72,0)]],.17,ginger)
        ball('Stud',(x,-.58,4.8),(.66,.2,.66),gold)
    # Bamboo baskets, rolled hoops and a ring of pleated buns in each.
    for x,levels,r in ((10,3,4.95),(-11,1,4.25),(0,1,3.82)):
        for i in range(levels):
            z = 9.04+2.06*i
            for dz,h,rr,finish in [(0,.32,1,twine),(.32,1.49,.98,cane),(1.81,.25,1,rim)]:
                disk(x,4,z+dz,h,r*rr,finish)
            for sign in (-1,1):
                box((x+sign*(r+.27),4,z+1.15),(.98,2,.62),bamboo)
        disk(x,4,z+2.06,.11,r-.39,twine)
        for j in range(7):
            dx,dy = (0,0) if j==6 else (r*.6*cos(tau*j/6),r*.6*sin(tau*j/6))
            ball('Bun',(x+dx,4+dy,z+2.65),(r*.287,r*.287,1.04),cotton)
            ball('Pleat',(x+dx,4+dy,z+3.54),(.49,.49,.38),cotton)
    m.lamp((6,-3,19),137,'#ffd093',4)
    m.lamp((-12,0,15),46,'#ffa34e',3)


def wheel(x,y,z,r):
    def p(a):
        return x+r*cos(a),y,z+r*sin(a)
    for i in range(8):
        rod('Spoke',(x,y,z),p(i*tau/8),.24,cane)
    m.line('Tyre',[p(tau*i/24) for i in range(25)],.57,dark)
    m.line('Inlay',[(a,b-.5,c) for a,b,c in [p(tau*i/24) for i in range(25)]],.14,brass)
    rod('Axle',(x,y+2,z),(x,y-.88,z),.91,wood)
    ball('Bronze',(x,y-1,z),(.52,.48,.52),gold)


def lamp_counter():
    # Same origin and angle as the west awning in market.stall().
    with m.group('Silk stall',0,14,0,.16):
        box((0,-5,5.2),(37,5,7),wood)
        box((0,-5,8.83),(40,6,.92),dark)
        box((0,-8,5.4),(25,.3,6),red)
        for h in (2.7,8.25):
            box((0,-8.2,h),(26,.25,.34),brass)
        for i in range(9):
            x = -16 + i*4
            r = (1.66,1.19,1.38)[i%3]
            ball('Paper shade',(x,-5,9.35+r),(r,r,r),(silk,gold,honey)[i%3])
            disk(x,-5,9.35+2*r,.4,r*.46,brass)
        m.lamp((0,-9,14),218)


def hawthorn():
    candy = mat('#ec260c',.17,glow=.25)
    glaze = mat('#ac0f06',.17,glow=.12)
    for y in (1,6):
        rod('Handle',(-16,y,9),(-8,y,7),.44,bamboo)
    box((0,4,6.1),(22,6,4.1),edge)
    box((0,4,8.25),(24,7,.59),dark)
    box((0,.83,6.15),(21,.49,2.75),red)
    for x in (-9.7,1,9.7):
        box((x,1,6),(.65,1,3.84),brass)
    for x in (-3.2,1):
        disk(x,3.7,8.52,.78,2.06,rim)
        ball('Paper parcel',(x,3.7,9.54),(1.66,1.56,.73),cotton)
    box((9,2.5,2),(.97,1.15,4.4),wood)
    wheel(-5,.5,4.63,4.33)
    # Straw socket and a splayed fan of spun-sugar hawthorns.
    for h,r,tint in [(8.6,2.2,bamboo),(9.58,2.39,cane),(10.56,2.16,red),(11.54,2.36,cane)]:
        disk(7,4,h,1,r,tint)
    for i in range(6):
        angle = -.74+.317*i
        def p(length):
            return 7+length*sin(angle),3.8+sin(4*i),10.72+length*cos(angle)
        length = 12-.98*abs(i-2.5)
        rod('Stick',p(0),p(length+.58),.125,rim)
        for k in range(4):
            ball('Sugar apple',p(length-1.75*k),(.97,.96,1.01),candy if (k+i)%3 else glaze)
    rod('Bracket',(-10,5,6),(-10,5,15),.35,bamboo)
    rod('Bracket',(-10,5,15),(-14,5,15),.36,bamboo)
    lantern(-12.7,4.8,15,2.1,True,36)
    m.lamp((2,-4,19),194,'#ffc597',3)


def parasol():
    coral = mat('#de643c',glow=.22)
    rose = mat('#a92a1c',glow=.26)
    straw = mat('#ffc075',glow=.21)
    rod('Parasol shaft',(-7,8,0),(-6,8,24),.48,bamboo)
    def p(i,r):
        a = i*tau/24
        return -6+r*cos(a),8+r*sin(a),22.95-.145*r-.006*r*r+.092*r*cos(a)
    for i in range(24):
        for j,(r,s) in enumerate(((.1,6),(6,12.15),(12.15,13),(13,14.9),(14.9,15.3))):
            shade = straw if j in (2,4) else rose if i%3==0 else coral
            m.mesh('Oiled silk',[p(i,r),p(i,s),p(i+1,s),p(i+1,r)],[(0,1,2,3)],shade)
        m.line('Parasol ribs',[p(i,r) for r in (.1,6,12,15.6)],.11,cane)
    disk(-6,8,22.4,1.14,1.36,brass)
    ball('Crown',(-6,8,24),(.65,.65,.81),gold)
    lantern(-17,1.2,17.55,1.87,True,44)
    m.lamp((-7,-5,18),92,'#ff9d4d',4)


def flowers():
    leaf = [mat('#47875c'),mat('#33664d'),mat('#658845')]
    tints = [mat(hex,glow=.17) for hex in ['#ffac77','#ef3c25','#e7908b','#ffc351','#fff4d5']]
    for x,y,h,r in [(-9,6,7,5),(12,7,8,5),(5,3,4,4.2),(-17,3,4,3.5),(-3,2,4.5,4.6),(18,3,5,4)]:
        for scale in (0,.32,.61,1):
            disk(x,y,h*scale,.39,r*(.74+.26*scale)+.14,twine)
        m.rings('Woven bamboo', [[(x+(r*.74+.26*r*u)*cos(tau*k/20),
                        y+(r*.74+.26*r*u)*sin(tau*k/20),h*u) for k in range(20)]
                        for u in (0,1)],cane)
        tint = rng.choice(tints)
        for j in range(13):
            a = j*2.4
            d = r*(j/12)**.5
            px,py,pz = x+d*cos(a),y+d*sin(a),h+1.9+(r-d)*.7+rng.uniform(-.38,.38)
            rod('Stem',(x,y,h),(px,py,pz),.12,leaf[0])
            ball('Leaf',(px+.91*cos(a),py,pz-.75),(.96,.63,1.34),rng.choice(leaf))
            col = tint if j%4 else rng.choice(tints)
            for k in range(5):
                t = k*tau/5+a
                ball('Petal',(px+.86*cos(t),py-.18,pz+.83*sin(t)),(.67,.77,.68),col)
            ball('Pollen',(px,py-.86,pz),(.51,.46,.56),ginger)
    m.lamp((-2,-5,17),115,'#ffd7ad',4)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=Path('src/runtime/stalls.webp'))
    args = parser.parse_args()
    # Two rows of 64 x 40 cells. Project both sets of feet onto row 38
    # of their cell so a vendor can stand between the canopy and counter.
    setup(192,80,4,48)
    for row,parts in enumerate(((booth,lamp_counter,parasol),(counter,hawthorn,flowers))):
        for i,part in enumerate(parts):
            with m.group(part.__name__,32+64*i,0,(42-40*row)/cos(tilt)):
                part()
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
