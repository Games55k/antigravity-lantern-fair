"""Blender Cycles atlas for the lantern strung lane between the two streets."""
import argparse
import math
from pathlib import Path

from studio import bpy, scene, setup, tilt
from market import m, mat, gold, brass, lintel, stone, tiles, dark, paper, scarlet, wood

sin, cos, tau = math.sin, math.cos, math.tau
red = mat('#8d2216', rough=.36)
wire = mat('#f5ac45', rough=.32, metal=.44, glow=.22)
cord = mat('#612c1c')
fringe = mat('#e73d16', glow=.22)


def height(y):
    return (56-y)/cos(tilt)


def spindle(x, intervals, material, name='Turning', n=24, angle=0):
    """Turn a vertical profile specified in screen space, from foot to tip."""
    m.rings(name, [[(x + r*cos(a*tau/n + angle), r*sin(a*tau/n + angle), height(y))
                    for a in range(n)] for y,r in intervals], material, n > 8)


def street_post():
    # An octagonal stone shoe and a tapered vermilion column.
    x = 16
    spindle(x, [(54.24,2.67),(53.45,2.67),(53.1,2.24),(50.4,2.04),
                (50.1,2.35),(49.4,2.32),(48.55,1.4)], stone, n=8, angle=.18)
    spindle(x, [(53.38,2.72),(52.9,2.37)], lintel, n=8, angle=.18)
    spindle(x, [(49,1.28),(44,1.16),(12,.84),(8,.97)], red)
    for y,r,h in [(48.8,1.72,1.1),(47.8,1.36,.37),(45,1.27,.52),
                  (14.25,1.08,.4),(12,1.44,1.1),(10.1,1.7,1)]:
        spindle(x, [(y+h*.5,r),(y-h*.5,r)], brass)
        spindle(x, [(y-h*.5+.14,r+.04),(y-h*.5,r+.04)], wire)
    for k in (-1,1):
        m.rod('Knee brace',(x,0,height(10)),(x+2.9*k,0,height(8.06)),.52,wood)
        m.rod('Cloud bracket',(x+1.45*k,0,height(9.2)),(x+1.45*k,0,height(7)),.34,red)
    m.box((x,0,height(8)),(7,3,.73),dark)
    m.box((x,0,height(7.43)),(5.6,3.3,.41),brass)
    # Hipped canopy. Curve the four hips and accent the corner finials.
    for k in range(4):
        def roof_point(u, v):
            a = k*tau/4 + .16
            z = height(6.86) + 3.1*(1-v)**1.8 + 1.35*(abs(u)*v)**4
            return x + 5.7*v*(cos(a)-u*sin(a)), 4*v*(sin(a)+u*cos(a)), z

        for j in range(8):
            u,t = j/4-1,(j+1)/4-1
            for i in range(6):
                v,w = i/6,(i+1)/6
                m.mesh('Glazed tile',[roof_point(u,v),roof_point(t,v),roof_point(t,w),
                                      roof_point(u,w)], [(0,3,2,1)],tiles[j%4])
                m.rod('Barrel tile',roof_point(u,v),roof_point(u,w),.16,tiles[0])
            m.rod('Gilt eave',roof_point(t,1),roof_point(u,1),.17,brass)
        m.line('Hip seam',[roof_point(1,i/10) for i in range(11)],.21,brass)
        m.ell('Hip finial', roof_point(1,1), (.27,.27,.4), gold)
    spindle(x, [(4.9,1.4),(3.95,1.57),(3.5,.58),(2.47,.57),(1.35,.04)], brass)
    m.ell('Pearl',(x,0,height(2.8)),(.71,.71,.76),gold)
    m.lamp((12,-5,height(10)),110,'#ff943b',2.2)
    m.lamp((22,-3,height(49)),67,'#ff973a',3)


def tassel(x,y,length):
    p = lambda h: y+h*length
    spindle(x,[(p(.97),.52),(p(.85),.61),(p(.48),.38),(p(.24),.15),(y,.13)],fringe)
    m.ell('Bead',(x,0,height(p(.27))),(.4,.4,.5),gold)
    spindle(x,[(p(.54),.47),(p(.48),.47)],wire)


def festival_lamps():
    for x in (44,68):
        spindle(x,[(5.56,.16),(2,.16)],cord)
        spindle(x,[(5.39,1.69),(4.63,1.54),(4.3,.53)],brass)
        spindle(x,[(13.7,1.37),(12.61,1.6)],brass)
        tassel(x,13.64,4.6)
    # Paper lantern, with fine gold meridians.
    profile = [(9-4.24*sin(a*.13),4.16*cos(a*.13)) for a in range(-9,10)]
    spindle(44,profile,scarlet)
    for i in range(10):
        a = i*tau/10+.14
        m.line('Rib',[(44+(r+.014)*cos(a),(r+.014)*sin(a),height(y))
                      for y,r in profile],.089,wire)
    m.lamp((43,-5,height(8)),29,'#ffac49',2.1)
    # Six-sided palace lantern with pierced, flared lacquer crown.
    rings = [(13.1,1.75),(11.87,3.48),(6.62,3.46),(5.04,1.65)]
    spindle(68,rings,paper,n=6,angle=.13)
    for y in (6.86,11.82):
        spindle(68,[(y+.73,3.15),(y+.1,4.17),(y-.19,4.17),(y-.94,2.6)],red,n=6,angle=.13)
        spindle(68,[(y+.06,4.22),(y-.21,4.22)],wire,n=6,angle=.13)
    for i in range(6):
        a = i*tau/6+.13
        m.line('Frame', [(68+r*cos(a),r*sin(a),height(y)) for y,r in rings],.21,dark)
    m.lamp((67,-6,height(7)),26,'#ff8830',2)


def carp():
    """A bent silk body over bamboo hoops, with flared and gilded fins."""
    pearl = mat('#ffde83', glow=1.05)
    ember = mat('#fb4b0d', glow=.8)
    amber = mat('#ff7d16', glow=1.0)
    pupil = mat('#1b1320')
    # Local axes follow the carp as it rises slightly toward the tea house.
    def p(x, y, h):
        return 104+x*.982-h*.19, y, height(12)+.19*x+.982*h

    # Tail root to snout. Ring indices 4..11 carry the gilded scales.
    profile = [(-7.4,1.12),(-6,1.6),(-4,2.9),(-2,3.94),(0,4.53),(1,4.63),
               (2,4.66),(3,4.54),(4,4.3),(5,3.99),(6,3.6),(7,3.14),
               (8,2.48),(9.3,1.31),(9.75,.54)]
    n = 32
    def rib(x,r,a):
        return p(x,.77*r*cos(a),r*sin(a))
    rings = [[rib(x,r,i*tau/n) for i in range(n)] for x,r in profile]
    for i,(r0,r1) in enumerate(zip(rings,rings[1:])):
        for j in range(n):
            k = (j+1)%n
            level = sin((j+.5)*tau/n)
            cloth = pearl if level<-.62 else amber if level<-.18 else ember if level<.5 else scarlet
            if i>9 and level>-.6:
                cloth = scarlet
            m.mesh('Silk scales',[r0[j],r0[k],r1[k],r1[j]],[(0,1,2,3)],cloth)
    # Crescent scales conform to the near side of the model.
    for x1 in (-3,-1.1,.8,2.7,4.6):
        for band in (-1,0,1):
            arc = []
            for j in range(11):
                a = 2*(j/10)-1
                x = x1 - .75*(1-a*a) - .29*abs(band)
                r = next(r0+(r1-r0)*(x-x0)/(x2-x0) for (x0,r0),(x2,r1) in
                         zip(profile,profile[1:]) if x0<=x<=x2)
                arc.append(rib(x,r+.13,math.pi - .34 - .55*band - .27*a))
            m.line('Scale',arc,.115,mat('#ffb741',metal=.32,glow=.83))
    m.line('Gills',rings[9]+[rings[9][0]],.139,wire)
    for side in (-1,1):
        m.ell('Iris',p(6.95,2.27*side,.94),(1.4,.52,1.36),pearl)
        m.ell('Pupil',p(7.15,2.64*side,1.05),(.94,.37,1),pupil)
        m.ell('Glint',p(7.31,2.95*side,1.49),(.26,.14,.28),paper)
    m.ell('Lips',p(9.62,0,.08),(.6,.88,.68),wire)
    m.line('Barbel',[p(9.9,-.5,0),p(11,-.8,-.6),p(11.5,-.8,-1.8),p(10,-.8,-2.6)],.155,wire)

    def fin(root, tips):
        tip = [p(*v) for v in tips]
        for i in range(len(tip)-1):
            m.mesh('Silk fin',[p(*root),tip[i],tip[i+1]],[(0,1,2)],scarlet if i%2 else ember)
        for t in tip[::2]:
            m.rod('Fin rib',p(*root),t,.11,amber)
        m.line('Fin edge',tip,.14,wire)
    fin((-6,0,0),[(-9,0,3.6),(-12,.2,4.8),(-15,0,4),(-13,-.4,2.76),
                  (-11,0,-.65),(-12,-.3,-2.25),(-14,0,-3.25),(-11,.3,-3.6),(-9,0,-2.6)])
    fin((0,0,2),[(-5,0,3),(-5.7,.1,5.5),(-3,-.1,5.3),(-1,0,6.37),
                 (1,-.2,5.4),(2.8,0,5.27),(4.2,0,3.58)])
    fin((4,-3,-.52),[(2,-3.5,-2.8),(-1,-3.7,-3.56),(-3,-4,-2.66),(-1,-3.9,-2.02),(.8,-3.6,-.5)])
    for x,h in ((-5,2.5),(4,4)):
        m.rod('Suspension',(104,0,height(2)),p(x,0,h),.11,cord)
    tassel(104,16,6.2)
    m.lamp((106,-5,height(11)),36,'#ffd097',3.35)


def paving():
    # Projection of the upper surface spans rows 50..54. The lip fills
    # rows 54..56. An uninterrupted sub-base keeps the seams opaque.
    depth = 4/sin(tilt)
    top = height(54)
    m.box((160,depth/2,(top-.21)/2),(64,depth,top-.21),dark)
    finishes = [stone,mat('#916b51'),mat('#78604a'),mat('#8b6b53')]
    for row in range(2):
        breaks = [128,140,153,166,177,192] if row else [128,134,146,160,172,185,192]
        for i,(a,b) in enumerate(zip(breaks,breaks[1:])):
            x0 = a+(.046 if a>128 else 0)
            x1 = b-(.046 if b<192 else 0)
            m.box(((x0+x1)/2,(row+.5)*depth/2,top-.17),
                  (x1-x0,depth/2,.34),finishes[row if b==192 else (row+i)%4],'Flagstone')
            if row == 0:
                m.box(((x0+x1)/2,0,top*.37),(x1-x0,.06,top*.72),
                      mat('#613d2b') if i in (2,3) else mat('#583c2d'),'Fascia')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=Path('src/runtime/lane.webp'))
    args = parser.parse_args()
    setup(192,56,4,48)
    # Constrain antialiasing to the footprint of each atlas texel. Otherwise
    # the paving leaks a column of half-covered pixels into the carp cell.
    scene.cycles.pixel_filter_type = 'BOX'
    street_post()
    festival_lamps()
    carp()
    paving()
    m.finish()
    scene.render.filepath = str(args.out.resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
