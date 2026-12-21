"""Four 32px hand props, aligned with the market camera and character sheets."""
import argparse
from math import cos, sin, tau, sqrt
from pathlib import Path

from studio import Model, bpy, mat, scene, setup, tilt


def umbrella(m):
    """A bamboo oil-paper umbrella. The hand holds the handle at (16,22)."""
    bamboo = mat('#a66c32', glow=.09)
    gilt = mat('#ffcc6f', glow=.27)
    wine = mat('#8a2818', glow=.19)
    reds = [mat(c, glow=.34) for c in ('#db3c25','#f35631','#ef663b')]
    m.rod('Handle',(0,0,-.85),(0,0,20.56),.42,bamboo)
    m.rod('Grip',(0,0,-1.3),(0,0,1.83),.63,wine)
    for h in (-.99,1.59,12.05,18.77):
        m.rod('Band',(0,0,h),(0,0,h+.33),.7,gilt)
    m.ell('Finial',(0,0,20.11),(.73,.73,.91),gilt)
    def point(i,r):
        a = tau*i/24
        return r*cos(a),r*sin(a),19.34-.17*r-.013*r*r
    for i in range(24):
        for j,(a,b) in enumerate(((.01,1.78),(1.78,5),(5,8.85),(8.85,9.42),(9.42,11.56),(11.56,12.1))):
            finish = gilt if j in (3,5) else wine if j==0 else reds[(i+1)%3]
            m.mesh('Oiled silk',[point(i,a),point(i,b),point(i+1,b),point(i+1,a)],[(0,1,2,3)],finish)
        m.line('Rib',[point(i,r) for r in (.1,1.78,5,8.85,9.42,11.56,12.37)],.1,bamboo)
        m.rod('Stretcher',(0,0,12.05),point(i,7.21),.092,bamboo)
        if i%3 == 1:
            for j in range(5):
                a = tau*j/5
                x,y,z = point(i+.49+.32*cos(a),6.82+.68*sin(a))
                m.ell('Printed blossom',(x,y,z+.13),(.48,.48,.16),mat('#fff2bd',glow=.65))
    m.lamp((0,-7,12),85,'#ffc983',3)


def rabbit(m):
    """A glowing paper hare, facing left and suspended from (16,4)."""
    gold = mat('#bc702c',glow=.24)
    silk = mat('#ffdc98',glow=1.58)
    lining = mat('#ff8055',glow=.67)
    bead = mat('#550e10')
    red = mat('#d02919',glow=.24)
    m.line('Hanger',[(-5.5,0,4),(0,0,15.9),(6.5,0,4.2)],.33,gold)
    m.ell('Hook',(0,0,15.8),(.78,.78,.72),gold)
    m.ell('Body',(1.34,0,-.26),(7.78,4.41,5.83),silk)
    m.ell('Tail',(9.2,.35,1.38),(2.28,2.03,2.09),silk)
    for x in (2,5):
        r = sqrt(1-((x-1.34)/7.78)**2)
        m.line('Bamboo hoop',[(x,4.45*r*cos(k*tau/24),-.26+5.88*r*sin(k*tau/24))
                              for k in range(25)],.137,gold)
    for x,dx,y,h in [(-7.31,.76,.08,8.7),(-5.68,4.64,-1,7.68)]:
        for front,finish in [(False,silk),(True,lining)]:
            sections=[]
            for j in range(13):
                u = j/12
                width = .12 + 1.4*sin(u*tau/2)**.6
                if front:
                    u = .11+.76*u
                    width *= .58
                sections.append([(x+dx*u+width*cos(t),y-(.94 if front else 0)+
                                  width*sin(t)*(.16 if front else .72),5.8+h*u)
                                 for t in (k*tau/12 for k in range(12))])
            m.rings('Ear',sections,finish)
    m.ell('Head',(-6.2,-.5,2.85),(4.92,4.08,4.66),silk)
    m.ell('Eye',(-8.1,-4.17,4.04),(.78,.62,.89),bead)
    m.ell('Nose',(-10.83,-1.85,2.87),(.56,.55,.48),red)
    m.ell('Cheek',(-6.41,-4.44,2.32),(1.08,.38,.73),lining)
    m.line('Scarf',[(-6.8,-3.27,-.1),(-3,-4.13,.37),(-1.4,-3.24,3.1)],.61,red)
    m.ell('Bell',(-3.11,-4.52,-.53),(1.1,1.1,1.16),gold)
    m.box((0,0,-6.15),(17,6,.88),red,'Cart')
    for x in (-5.3,5.3):
        m.rod('Wheel',(x,-2,-6.53),(x,-3.5,-6.53),1.85,red,20)
        m.ell('Hub',(x,-3.63,-6.53),(.86,.32,.86),gold)


def fan(m):
    """Palm-leaf fan. The grip is centred on (16,27)."""
    cane = mat('#a65029',glow=.31)
    weave = [mat(c,glow=.26) for c in ('#ffc767','#fee197','#e8a24e')]
    rim = mat('#934326')
    m.rod('Handle',(0,0,-2.23),(0,0,9),.69,cane)
    for z in (-2.31,1.9,4.42):
        m.rod('Binding',(0,0,z),(0,0,z+.57),.84,weave[1])
    def edge(i):
        a = tau*i/36
        return 9.74*cos(a)*(1+.18*sin(a)),.66*sin(a*3),15.65+10*sin(a)
    for i in range(36):
        m.mesh('Fan segment',[(0,0,4.52),edge(i),edge(i+1)],[(0,1,2)],weave[i%3])
        m.rod('Hem',edge(i),edge(i+1),.48,rim)
        if not i%2:
            m.rod('Vein',(0,-.1,4.52),edge(i),.15,weave[2])
    m.lamp((-5,-8,14),156,'#fff2c6',4)


def peach_spray(m,scale=1):
    """A cut peach branch. The basket lip meets the stems at (16,28)."""
    def p(x,y,z):
        return scale*x,scale*y,scale*z
    bark = mat('#8e5532',glow=.25)
    greens = [mat(c,glow=.4) for c in ('#71ad4f','#a1ca5d')]
    blooms = [mat(c,glow=.48) for c in ('#ff7a9d','#ffb6c6','#ff628d','#ffced0')]
    for i,(x,y,z) in enumerate([(-7,1,14.3),(-2,0,22),(6,1.6,18.3),(7,-.3,11.5),(-2,-2,10)]):
        m.line('Peach twig',[p(0,0,0),p(-.4,0,5),p(x*.41,y,z*.73),p(x,y,z)],.45*scale,bark)
        for sign in (-1,1):
            a,b,c = x*.66,y,z-4.6
            m.mesh('Leaf',[p(a,b,c),p(a+sign*2,b-.56,c+2.55),p(a+sign*4,b,c+3),
                           p(a+sign*2,b-.56,c+.18),p(a+sign*2,b-1.34,c+1.55)],
                   [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],greens[(i+sign+1)%2])
        for j in range(5):
            t = j*tau/5+i
            m.ell('Petal',p(x+1.98*cos(t),y,z+1.97*sin(t)),p(1.64,1.41,1.67),blooms[i%4])
        m.ell('Stamen',p(x,y-1.25,z),p(1.22,.84,1.21),mat('#ffcf5b',glow=.65))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=Path('src/runtime/season-props.webp'))
    args = parser.parse_args()
    setup(128,32,4,48)
    m = Model()
    for i,(prop,anchor) in enumerate(((umbrella,22),(rabbit,19),(fan,27),(peach_spray,28))):
        with m.group(prop.__name__,16+32*i,0,(32-anchor)/cos(tilt)):
            prop(m)
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
