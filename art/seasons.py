"""Seasonal market details in the original street's camera space."""
from math import sin, cos, tau
from random import Random

from studio import mat


def snow():
    # Blue skylight in the shadows, amber highlights close to the lamps.
    return mat('#c3dffa', .86, glow=.32)


def tile_snow(m, surface, count):
    """Lay a scalloped blanket down the pitch, exposing strips of dark tile."""
    rng = Random(count)
    for k in range(count):
        a, b = 2*k/count-1, 2*(k+1)/count-1
        end = .63+.11*sin(.48*k)+rng.uniform(-.12,.10)
        if k % 7 == 2:
            end -= .17
        for j in range(6):
            lo, hi = j*end/6, (j+1)*end/6
            def strip(t):
                return [surface(u,t,.51+.34*sin(t*4)+dz)
                        for u,dz in ((a,0), ((a+b)/2,.38), (b,0))]
            m.mesh('Snow blanket',strip(lo)+strip(hi),[(0,1,4,3),(1,2,5,4)],snow())
        m.ell('Scallop',surface((a+b)/2,end,.74),(1.11,1.21,.63),snow())
        if k%11 not in (0,1,2,8):
            m.ell('Eave snow',surface((a+b)/2,1,.55),(1.32,1.04,.62+.23*sin(2*k)),snow())
    for u in (-1,1):
        m.line('Hip snow',[surface(u,i/12,1.36) for i in range(13)],.66,snow())


def snowdrifts(m, positions):
    rng = Random(38)
    for x in positions:
        for j in range(3):
            m.ell('Fresh snow',(x+3*(j-1),rng.uniform(1,3),1.1),
                  (rng.uniform(2,5),1.86,rng.uniform(.6,1.82)),snow())


def bridge_snow(m, arch):
    for i in range(-6,7):
        x = 6.8*i
        m.ell('Cap snow',(x,6,arch(x)+8.14),(1.2,1.08,.69),snow())
        if i < 6:
            for y,z in ((6,6.01),(-6,.38)):
                m.rod('Snow on parapet',(x,y,arch(x)+z),(x+6.8,y,arch(x+6.8)+z),.57,snow())
    for x in (-33,33):
        m.ell('Post snow',(x,5,28.8),(4.25,1.46,.81),snow())


def brazier(m):
    """A copper kettle on a small charcoal brazier at the tea counter."""
    iron, clay, brass = mat('#30252a'),mat('#943b24'),mat('#e3a454',.37,.53)
    with m.group('Hearth',186,2,1.2):
        for z,r,h,tint in [(0,4,1,iron),(.8,3.12,4,clay),(1.4,3.22,.4,brass),
                           (4,4,1,iron),(5,4.72,.83,clay),(5.7,4.79,.5,brass)]:
            m.rod('Stove',(0,0,z),(0,0,z+h),r,tint,20)
        for i in range(15):
            x = 3.48*cos(tau*i/15)
            y = 3.48*sin(tau*i/15)
            m.ell('Coals',(x,y,6.2),(1.01,1,.88+.4*cos(i*3)),
                  mat('#ff5312' if i%2 else '#ffae25',glow=4))
        m.box((0,-3.08,2.85),(3,.3,1.4),mat('#ff6623',glow=2))
        m.ell('Kettle',(0,0,9),(3.65,3.1,2.46),brass)
        m.ell('Lid',(0,0,11.04),(2.2,2,.56),iron)
        m.ell('Knob',(0,0,11.7),(.72,.68,.55),brass)
        m.line('Spout',[(-2,0,8.4),(-4.46,0,9),(-5.78,0,11.1)],.74,brass)
        m.line('Handle',[(3.2*cos(i*tau/24),0,9.54+4.89*sin(i*tau/24))
                         for i in range(13)],.39,iron)
        m.lamp((0,-4,6.45),98,'#ff6917',2)


def willow(m):
    """A spreading willow behind the sheep, with a gap for the bridge lantern."""
    rng = Random(149)
    bark = mat('#55302a')
    greens = [mat(c,glow=.35) for c in ('#287365','#318763','#65b469','#a5cc65','#126154')]
    with m.group('Willow',52,20):
        m.line('Trunk',[(0,0,0),(-2,0,13),(1,0,23),(-6,0,33)],1.73,bark)
        for i,(x,z) in enumerate([(-29,32),(-21,37),(-10,41),(0,43),(13,40),(23,34),(7,34)]):
            y = rng.uniform(-2,5)
            m.line('Limb',[(0,0,19),(.43*x,y*.55,z-4),(x,y,z)],.84,bark)
            for k in range(7):
                sx,sy,sz = x+rng.uniform(-5,5),y+rng.uniform(-4,4),z+rng.uniform(-2,3)
                m.line('Sprig',[(x,y,z),(sx,sy,sz)],.28,bark)
                length = rng.uniform(8,19) + (5 if i == 0 else 0)
                drift = rng.uniform(-4,2)
                def branch(t):
                    return sx+drift*t+1.56*sin(t*3.8),sy-t*2,sz-length*t
                m.line('Bough',[branch(j/6) for j in range(7)],.14,greens[0])
                for j in range(11):
                    a,b,c = branch(j/11)
                    d = (1 if j%2 else -1)*rng.uniform(1,2.6)
                    depth = rng.uniform(2,4)
                    m.mesh('Willow leaf',[(a,b,c),(a+.49*d-.78,b-.4,c-1.14),
                        (a+d,b-.62,c-depth),(a+.49*d+.78,b-.4,c-1.14),(a+.49*d,b-.88,c-1.4)],
                        [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],rng.choice(greens))
        m.lamp((-8,-9,35),580,'#a0ffdd',6)
        m.lamp((8,-6,24),184,'#ffce75',4)


def lotus(m,x,y,z,r):
    """Two whorls of silk-pink petals and a luminous seed head."""
    for layer in range(2):
        for i in range(7):
            angle = (i+.5*layer)*tau/7
            with m.group('Bloom',x,y,z,angle):
                rings = []
                for j in range(7):
                    u = j/6
                    length = u*r*(1-layer*.45)
                    w = r*(.015+.33*sin(u*3.13))
                    height = r*(u*u*(.73+layer*.48)+.18*u)
                    rings.append([(length+.22*w*cos(t),w*sin(t),height-.46*w*cos(t))
                                  for t in [tau*k/8 for k in range(8)]])
                m.rings('Lotus petals',rings,mat('#ffadba' if layer else '#f35b84',glow=.58))
    m.ell('Seed head',(x,y,z+r*.48),(.38*r,.35*r,.32*r),mat('#ffe299',glow=1))


def foliage(m,x,y,z,r):
    m.ell('Jade pad',(x,y,z),(r,.74*r,.6),mat('#31996f',glow=.37))
    for i in range(7):
        t = i*tau/7
        m.rod('Veins',(x,y,z+.61),(x+.89*r*cos(t),y+.64*r*sin(t),z+.31),.1,mat('#aad871'))


def lotus_pot(m,x,y):
    with m.group('Lotus jar',x,y):
        m.ell('Glaze',(0,0,4),(5.3,4.45,4),mat('#367579',.21,glow=.18))
        m.rod('Rim',(0,0,6),(0,0,7),5.54,mat('#dda54c'),20)
        for u,v,h in [(-3,0,11),(3,1,16),(0,-2,9)]:
            m.rod('Stem',(0,0,6),(u,v,h),.29,mat('#64913e'))
            foliage(m,u,v,h,4.5)
        m.rod('Stem',(0,0,7),(-1,-1,14),.32,mat('#88a655'))
        lotus(m,-1,-1,14,4.38)


def river_lotus(m):
    # The low leaves nest in the opening under the arch. Larger ones
    # emerge in front, leaving the bridge deck clear for the procession.
    m.ell('Pool',(92,8,-1.48),(33,8.3,2.45),mat('#246b6b',.22,glow=.24))
    for x,y,z,r in [(74,3,.88,6),(81,1,1.51,7.5),(87,3,.91,5),
                    (102,2,.9,5),(109,4,.95,6),(115,2,1.28,6.2)]:
        foliage(m,x,y,z,r)
    lotus(m,81,1,2.13,4.78)
    lotus(m,109,3,1.82,3.18)


def bloom(m, x, y, z, r, tint, petals=5):
    # Cupped petals with a darker centre, tilted up towards the street camera.
    for j in range(petals):
        a = tau*j/petals+x
        w = 2.25*r/petals
        vertices = []
        for d,side,h in [(0,0,0),(.56,-w,.24),(.92,-.52*w,.35),(1,.34*w,.37),
                         (.66,w,.28),(.48,0,.39)]:
            u,v = d*r*cos(a)-side*sin(a), d*r*sin(a)+side*cos(a)
            vertices.append((x+u,y+.27*v-r*h,z+v))
        m.mesh('Petal',vertices,[(k,(k+1)%5,5) for k in range(5)],tint,True)
    heart = mat('#c43a3a' if petals == 5 else '#f99a17',glow=.37)
    m.ell('Pollen',(x,y-.43*r,z),(.24*r,.13*r,.24*r),heart)


def leaf(m,x,y,z,r,a,tint,maple=False):
    # Each leaf folds along its vein. The maple silhouette has five points.
    outline = [(0,0),(.62,-.35),(1.1,0),(.62,.35)]
    if maple:
        outline = [(0,0),(.12,-.76),(.28,-.4),(.75,-.67),(.59,-.23),(1.12,0),
                   (.59,.23),(.75,.67),(.28,.4),(.12,.76)]
    verts = [(x+r*(u*cos(a)-v*sin(a)),y+.32*v*r,z+r*(u*sin(a)+v*cos(a)))
             for u,v in outline]
    n = len(verts)
    verts.append((x+.42*r*cos(a),y-.22*r,z+.42*r*sin(a)))
    m.mesh('Leaf',verts,[(i,(i+1)%n,n) for i in range(n)],tint)


def orchard(m, season):
    """Open peach boughs and a full maple crown above the ram's path."""
    spring = season == 'spring'
    rng = Random(129 if spring else 273)
    bark = mat('#613322')
    shades = ('#b83f61','#ed6688','#ff9eba','#ffc5ce','#ffdde1') if spring else (
        '#ad3218','#c64716','#ed6a13','#ffa116','#ffcd39')
    palette = [mat(c,glow=.43) for c in shades]
    bud = mat('#95b649',glow=.27)
    # Each branch forks from the trunk. The outer tips leave space above
    # the left bridge lantern and the heads of the passing travellers.
    branches = [
        (18, (-15,-1,24), [(-30,26),(-22,29),(-15,26)]),
        (25, (-12,1,33), [(-24,35),(-16,37),(-8,35)]),
        (30, (4,2,39), [(-4,42),(4,43),(13,41)]),
        (25, (12,-1,32), [(7,34),(18,38),(26,35)]),
        (18, (14,2,26), [(14,29),(23,30),(31,28)])]
    with m.group('Peach' if spring else 'Maple',51,20):
        m.line('Trunk',[(0,0,0),(1,0,12),(-3,0,18),(0,0,25),(-3,0,31)],1.68,bark)
        for height, elbow, tips in branches:
            if not spring:
                elbow = (-elbow[0],*elbow[1:])
                tips = [(-x,z) for x,z in tips]
            m.rod('Bough',(-3 if height != 25 else 0,0,height),elbow,1.07,bark)
            for x,z in tips:
                y = rng.uniform(-2,4)
                m.line('Fork',[elbow,((elbow[0]+x)/2,y,z-2),(x,y,z)],.65,bark)
                for j in range(6):
                    a = j*tau/6 + rng.random()
                    px,py,pz = x+4*cos(a),y+rng.uniform(-3,1),z+2.2*sin(a)
                    m.rod('Twig',(x,y,z),(px,py,pz),.29,bark)
                    if spring:
                        leaf(m,px,py,pz,4.15,a,bud)
                    for i in range(3 if spring else 5):
                        shade = rng.choice(palette[:3] if py>0 else palette[1:])
                        t = i*2.4+a
                        u,v,w = px+1.87*cos(t),py-.38*i,pz+1.5*sin(t)
                        if spring:
                            bloom(m,u,v,w,rng.uniform(.95,1.84),shade)
                        else:
                            leaf(m,u,v,w,rng.uniform(2.3,3.91),t,shade,True)
        m.lamp((-13,-8,36),392,'#ffd5ee' if spring else '#ffd797',5)
        m.lamp((16,-10,29),258,'#fff1c4',5)


def stream(m, season):
    # A narrow pool under the arch reflects the trees and bridge lamps.
    rng = Random(321)
    spring = season == 'spring'
    water = mat('#347d80' if spring else '#754233',.28,glow=.34)
    m.ell('Pool',(92,8,-1.36),(33,8.3,2.74),water)
    for i in range(18):
        x,y = rng.uniform(-23,23),rng.uniform(-6,6)
        z = -1.31+2.74*max(0,1-(x/33)**2-(y/8.3)**2)**.5
        tint = ('#ffacc5' if spring else '#ffad29') if i%3 else '#ffdf90'
        m.ell('Drift',(92+x,8+y,z),(rng.uniform(.68,1.6) if i%3 else 3.81,.41,.21),mat(tint,glow=.58))
    reeds = mat('#6ab079' if spring else '#e19c44',glow=.27)
    for x,h in ((66,5.6),(70,3.6),(116,4.8)):
        for i in range(6):
            a = .49+.41*i
            u,v = h*cos(a),h*sin(a)*rng.uniform(.62,1)
            m.mesh('Rush',[(x-.43,1,0),(x+.43,1,0),(x+.2*u,.76,.55*v),
                           (x+u,1,v),(x+.2*u-.56,.76,.55*v)],
                   [(0,1,2,4),(4,2,3)],reeds)


def flower_jar(m, x, y, kind):
    """Celadon pots on the paving, small enough to leave the tablet legible."""
    rng = Random(x)
    green = mat('#54934e',glow=.21)
    with m.group(kind,x,y):
        glaze = mat('#2f8380',.22,glow=.13)
        m.ell('Jar',(0,0,4.4),(5.56,4,3.98),glaze)
        for h,r in [(1.33,3.5),(6.8,5.73)]:
            m.rod('Gilt',(0,0,h),(0,0,h+.64),r,mat('#ebb964',.36,.4),20)
        for i in range(9):
            u,v,w = 5.45*cos(i*2.4),2.2*sin(i*2.4),11+5.75*(i/8)+rng.random()
            m.rod('Stem',(0,0,7),(u,v,w),.24,green)
            leaf(m,.77*u,v,w-2,3.8,i*2.4,green)
            if kind == 'peach':
                bloom(m,u,v,w,2.66,mat('#ff8fac' if i%2 else '#ffcbcb',glow=.41))
            elif kind == 'chrysanthemum':
                bloom(m,u,v,w,3.2,mat('#ffbc1b' if i%2 else '#ffde60',glow=.49),14)
            else:
                for j in range(5):
                    leaf(m,u,v,w,3.7,j*2.4,green)
                    bloom(m,u+1.42*cos(j*2.4),v-.62,w+1.42*sin(j*2.4),
                          1.13,mat('#ffc537',glow=.68),4)


def rabbit_lantern(m):
    """Paper rabbit with a red bow on a pair of brass wheels."""
    paper = mat('#ffe8b4',glow=1.62)
    pink = mat('#ff806c',glow=.53)
    red = mat('#bf1812',glow=.27)
    with m.group('Moon rabbit',114,3):
        m.box((0,0,3.3),(14,5,1.1),red)
        for d in (-1,1):
            m.rod('Wheel',(4.3*d,-3,2),(4.3*d,2,2),1.65,mat('#9a5232'))
            m.ell('Hub',(4.3*d,-3.1,2),(.8,.19,.8),mat('#ffb62b',glow=.66))
        m.ell('Vellum',(1,0,7.5),(5.55,3.72,4.33),paper)
        m.ell('Tail',(6.42,0,9.05),(1.72,1.55,1.72),paper)
        for x,drift in [(-3.85,1.24),(-1.48,4.7)]:
            for offset,r,finish in [(0,1.49,paper),(-.69,.76,pink)]:
                m.rings('Ear',[[(x+drift*t+r*w*cos(a),offset+.66*r*w*sin(a),14+6.87*t)
                                 for a in [j*tau/10 for j in range(10)]]
                               for t,w in [(0,.47),(.55,1),(.88,.74),(1,.08)]],finish)
        m.ell('Face',(-3,0,12),(4.13,3.58,3.98),paper)
        m.ell('Eye',(-4.8,-3.35,12.17),(.81,.62,.91),mat('#551017'))
        m.ell('Cheek',(-3.16,-3.37,10.68),(1.14,.43,.72),pink)
        m.ell('Nose',(-6.94,-.88,11.19),(.55,.56,.5),red)
        for d in (-1,1):
            m.ell('Ribbon',(-2.45+1.1*d,-3.29,8.63),(1.3,.63,1),red)
        m.lamp((-2,1,8),42,'#ffac62',3)
