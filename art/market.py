"""Build a pair of transparent, orthographic Lantern Festival streets for the rim.

Run from the project root with Blender's Python package (see README).
"""
import argparse
import math
import random
from pathlib import Path

from studio import Model, mat, scene, setup, bpy
from figures import figure
import seasons

m = Model()
rng = random.Random(2027)
wood, dark, edge = mat('#854126'), mat('#42231d'), mat('#b05b30')
red, silk = mat('#a12016'), mat('#ce2b13', .43)
gold, brass = mat('#efad49', .34, .48), mat('#ab6529', .41, .55)
stone, lintel = mat('#826752'), mat('#b08d65')
tile = mat('#344147', .43)
tiles = [mat(c, .48) for c in ['#364149', '#404546', '#383e41', '#313334']]
paper = mat('#ffb54d', glow=2.1)
honey = mat('#ff912d', glow=1.3)
scarlet = mat('#e6270b', glow=.82)
coal = mat('#471614')
box, rod, sphere = m.box, m.rod, m.ell


def roof(width, depth, eaves, height, curl, winter=False):
    """Curved hipped roof. Each pan of tiles follows the sag of the rafters."""
    w,d = width/2,depth/2
    ridge = max(.3,w-d*1.08)
    for side in [-1,1]:
        for end in [False,True]:
            def p(u, v, dz=0):
                if end:
                    x, y = side*(ridge+(w-ridge)*v), d*u*v
                else:
                    x, y = u*(ridge+(w-ridge)*v), side*d*v
                z = eaves + height*(1-v)**1.72 + curl*abs(u)**5*v**2.1
                return x, y, z+dz

            count = int((depth if end else width)/1.65)
            if winter:
                seasons.tile_snow(m, p, count)
            for k in range(count):
                a,b = 2*k/count-1, 2*(k+1)/count-1
                slip = rng.choice(tiles)
                for j in range(6):
                    v0,v1 = j/6,(j+1)/6
                    corners = [p(a,v0),p(b,v0),p(b,v1),p(a,v1)]
                    m.mesh('Glazed tiles',corners,[(0,1,2,3)],slip)
                    rod('Barrel tile',p(a,v0),p(a,v1),.30,slip,7)
                rod('Barge board',p(a,1,-1.15),p(b,1,-1.15),.95,wood)
                rod('Gilt lip',p(a,1,-1.8),p(b,1,-1.8),.25,gold)
                sphere('Eave end',p(a,1),(.48,.47,.42),tile)
                if k%2 == 0:
                    rod('Rafter',p(a,.76,-1.6),p(a,1,-1.5),.37,red)
            if not end:
                for sign in [-1,1]:
                    m.line('Hip', [p(sign,i/12,.53) for i in range(13)],.73,tile)
                    m.line('Hip trim', [p(sign,i/12,1.1) for i in range(13)],.2,brass)
                    a = p(sign,1,.5)
                    tip = (a[0]+sign*1.9,a[1]+side*1.3,a[2]+2)
                    rod('Flying tip',a,tip,.59,tile)
                    sphere('Gilding',tip,(.54,.54,.75),gold)
    rod('Ridge',(-ridge,0,eaves+height),(ridge,0,eaves+height),1.08,tile)
    rod('Copper ridge cap',(-ridge,0,eaves+height+1),(ridge,0,eaves+height+1),.27,brass)
    if winter:
        sphere('Snow on ridge',(0,0,eaves+height+1.4),(ridge+.52,1.34,1.18),seasons.snow())
    for sign in (-1,1):
        x = sign*ridge
        z = eaves+height
        m.line('Chiwen',[(x-4*sign,0,z+.8),(x,0,z+1),(x+2*sign,0,z+2.5),
                         (x+1.6*sign,0,z+3.5)],.78,tile)
        for i in range(3):
            sphere('Ridge finial',(x-sign*i*2,0,z+1.63),(.54,.5,.63),brass)


def pillar(x, y, h):
    rod('Vermilion post',(x,y,1),(x,y,h),1.15,red)
    for z,r,hh,finish in [(1.5,1.9,2,stone),(3,1.48,.9,brass),(h-6,1.26,.65,gold)]:
        rod('Footing',(x,y,z-hh/2),(x,y,z+hh/2),r,finish,12)
    for i in range(3):
        box((x,y,h-5+i*1.5),(3+i*2.5,4+i*1.6,1.3),edge if i==1 else dark)
        for side in [-1,1]:
            box((x+side*(1.5+i*1.2),y-2-i*.84,h-4.7+i*1.5),(1.2,1,1.2),gold)


def lantern(x, y, top, r, warm=False, power=0):
    cloth = paper if warm else scarlet
    z = top-1.66*r
    rod('Cord',(x,y,top),(x,y,z),.12,coal)
    sphere('Silk',(x,y,z),(r,r,r*.99),cloth)
    for i in range(8):
        a = i*math.pi/4
        def point(t):
            return x+r*math.cos(a)*math.cos(t),y+r*math.sin(a)*math.cos(t),z+.99*r*math.sin(t)
        m.line('Rib',[point((j-3)*.4) for j in range(7)],.065,edge)
    for sign in [-1,1]:
        k = z+sign*.96*r
        rod('Brass cuff',(x,y,k-.25),(x,y,k+.25),r*.42,brass)
    rod('Fringe',(x,y,z-r),(x,y,z-r*1.87),r*.14,silk)
    sphere('Bead',(x,y,z-r*1.3),(r*.18,)*3,gold)
    if power:
        m.lamp((x,y-r-.4,z),power,'#ff7628',r*.85)


def paving(x, y, width, depth, h=1.4):
    box((x,y,h/2),(width,depth,h),dark,'Foundation')
    n = max(2,round(width/8))
    for k in range(n):
        box((x-width/2+(k+.5)*width/n,y,h),(width/n-.09,depth,.46),
            rng.choice([stone,lintel,stone]),'Paving')


def gate(winter=False):
    # Frontal shop tablet so that real countdown text can sit on the lacquer.
    with m.group('Gate',61,11):
        paving(0,0,105,20)
        for x in (-48,-39,39,48):
            pillar(x,0,32.6)
        for z,h,finish in [(29,4.2,dark),(30.6,.94,brass),(32,1.6,red)]:
            box((0,0,z),(106,8,h),finish)
        box((0,-2,17.4),(79,5,23.3),dark)
        box((0,-4.6,17.4),(76,1,21),mat('#651a10',.39))
        for x in [-37,37]:
            box((x,-5.3,17.4),(.86,.72,20),gold)
            for z in (9,25.7):
                sphere('Rivet',(x*.95,-5.82,z),(.85,.55,.85),gold)
        for z in [7.7,27.1]:
            box((0,-5.3,z),(74,.7,.85),brass)
            box((0,-4.6,z+(-1.8 if z<10 else 1.8)),(80,2.5,1.82),edge)
        for sign in [-1,1]:
            lantern(sign*45,-7.3,30.3,4.2,power=40)
            lantern(sign*54,-5,32,2.55,warm=True,power=65)
            m.lamp((sign*31,-9,14),240)
            m.lamp((sign*44,-5,6),165)
        roof(115,21,34,9.8,4,winter)


def stall(winter=False):
    with m.group('Silk stall',147,14,0,.16):
        paving(0,0,42,16)
        for x in [-18.5,18.5]:
            for y in [-6,6]:
                rod('Striped bamboo',(x,y,1),(x,y,25+y*.27),.58,wood)
        for i in range(11):
            x = (i-5)*4
            for j in range(4):
                a,b = (j-2)*5,(j-1)*5
                def canopy(u,v):
                    return u,v,25+v*.28+v*v*.012
                m.mesh('Canopy',[canopy(x-2,a),canopy(x+2,a),canopy(x+2,b),canopy(x-2,b)],
                       [(0,1,2,3)],mat('#ba6939') if i%2 else mat('#9d4b27'))
                if winter and (j in (0,3) or (i+j)%4 == 0):
                    sphere('Snow on silk',canopy(x,b-1.5),(2.68,2.12,.88),seasons.snow())
            box((x,-10,21.6),(4,.42,3.5),red if i%2 else coal)
            box((x,-10.3,20.2),(4,.3,.45),gold)
        # Leave the middle bay open so the seller can raise the lamp.
        for x in [-15,-9,13,17]:
            lantern(x,-8.7,20,1.8,x in (-9,17),40)
        # The counter in stalls.py goes in front of the moving seller.
        m.lamp((0,-5,14),385)


def flower_lamp():
    with m.group('Festival tower',188,8):
        paving(0,0,40,14)
        for sign in [-1,1]:
            x = sign*11.2
            rod('Pole',(x,0,1),(x,0,47),.75,red)
            rod('Prop',(sign*18.7,-4,1.5),(x,0,32),.65,red)
            for h in [4,10,16,22]:
                rod('Strut',(x,0,h),(sign*(19-h/4),-3,h+1.5),.33,wood)
            sphere('Finial',(x,0,47.4),(.9,.9,1.45),gold)
            for h in [42,35,28,21]:
                lantern(x*1.18,-.4,h,2.34)
        for z in [46,32]:
            box((0,0,z),(24,1.5,1.1),red)
            box((0,-.8,z),(24,.24,.4),gold)
        # A three-dimensional, eight-sided palace lamp, gilt filigree and pendants.
        rings = []
        for z,r in [(11,4),(14,8),(29,8),(32,5)]:
            ring = [(r*math.sin((i+.5)*math.pi/4),r*math.cos((i+.5)*math.pi/4),z)
                    for i in range(8)]
            rings.append(ring)
            m.line('Frame',ring+[ring[0]],.52,brass)
        m.rings('Vellum',rings,mat('#ffa71e',glow=3.6),smooth=False)
        # Gilt fretwork on the front panel.
        for h in [15,28]:
            box((0,-7.46,h),(5.9,.4,.7),brass)
        m.line('Diamond',[(0,-7.6,17),(2.5,-7.6,21.5),(0,-7.6,26),
                           (-2.5,-7.6,21.5),(0,-7.6,17)],.37,red)
        sphere('Amber bead',(0,-7.75,21.5),(1.2,.44,1.6),silk)
        for i in range(8):
            m.line('Frame',[r[i] for r in rings],.49,red)
            x,y,z = rings[1][i]
            rod('Pendant',(x,y,z),(x,y,8.6),.22,gold)
            rod('Tassel',(x,y,9),(x,y,5.2),.4,red)
            for h in [16,27]:
                sphere('Ru yi',(x,y,h),(1.28,1.28,1),brass)
        sphere('Drop',(0,0,7),(3.6,3.6,3.7),scarlet)
        for tier in range(3):
            count = 12-3*tier
            for i in range(count):
                with m.group('Corolla',0,0,32+tier*1.4,math.tau*i/count+tier*.46):
                    petals = []
                    for j in range(9):
                        u = j/8
                        length = 2.8+(7-2*tier)*math.sin(u*1.6)
                        height = u**1.7*(5+tier)
                        width = .09+math.sin(math.pi*u)*3.5
                        petals.append([(length+.44*math.cos(t),width*math.sin(t),height)
                                       for t in [math.tau*k/10 for k in range(10)]])
                    m.rings('Peony',petals,[red,silk,mat('#ffa643')][tier])
                    m.line('Trim',[ring[0] for ring in petals],.19,gold)
        sphere('Lotus finial',(0,0,43.5),(1.5,1.5,2.4),brass)
        m.lamp((0,-8,19),310,'#ff7c16',5)
        m.lamp((0,-10,37),265,'#ffbe5c',3)
        m.lamp((11,-3,7),350,'#ff9f46',3)
        m.lamp((-8,-2,5),190)
    paving(225,6,39,10,.7)
    # The two visitors at the lotus tower are posed in walkers.py.
    m.lamp((239,-1,11),140)
    m.lamp((210,-1,11),234)
    m.lamp((226,10,19),375,'#ffb761',2.8)


def teahouse(winter=False):
    paving(179,7.5,98,14,.76)
    paving(223,4.8,19,8,.52)
    with m.group('Tea house',189,20,0,-.28):
        paving(0,0,98,27,2)
        for j in range(3):
            box((0,-13-j*1.4,2-j*.6),(44,2,.75),stone)
        box((0,4,14),(89,18,24),dark)
        for col in [-42,-30,-17,17,30,42]:
            pillar(col,-9,30)
        # The bay between the first lanterns is a recessed entrance. The two
        # sliding lattice panels are rendered separately in walkers.py.
        for x in [-36,23.5,36]:
            box((x,-5.4,14),(11.6,1.3,21),honey,'Lantern paper')
            for k in range(-4,5):
                box((x+k*1.23,-6.2,14),(.4,.46,21),dark,'Lattice')
            for z in [5,8,10,19,21,23]:
                box((x,-6.43,z),(11.6,.5,.52),wood,'Lattice')
            for k in [-3,0,3]:
                m.line('Lattice',[(x+k+dx,-6.6,z) for dx,z in
                                  [(0,12),(-1.7,14.7),(0,17.4),(1.7,14.7),(0,12)]],.22,dark)
        box((-23,-5,13),(13,1,21),mat('#ff9439', glow=.86),'Tea room')
        for x in (-28,-26.8,-19.2,-18):
            box((x,-6,13),(.48,.5,21),wood,'Partition')
        for z in (3.1,17.8,21.8):
            box((-23,-6.1,z),(13,.6,.42),brass,'Lintel')
        for step in range(3):
            box((-23,-12.8-2.2*step,2.2-.61*step),(15,2.5,.64),lintel,'Threshold')
        m.lamp((-23,-8,12),168,'#ffb55b',2.7)
        # Recessed illuminated counter with a shopkeeper behind it.
        box((0,-5.4,14),(30,.8,19),paper)
        for x in range(-14,15,4):
            box((x,-6,15),(.64,.65,20),red)
        box((0,-11,6.3),(29,3,7.2),wood)
        box((0,-11,10.2),(30,4,.8),brass)
        for x in [-12,-8,5,9,12]:
            sphere('Pot',(x,-10.6,11.8),(1.37,1.3,1.55),rng.choice([stone, tile, silk]))
        figure(m,-2,-8.4,19,'merchant',-.15,2.5)
        m.lamp((0,-12,16),430)
        for z,h,finish in [(26,5,wood),(23.7,.78,gold),(28,1.3,silk),(29,1.4,dark)]:
            box((0,-9,z),(94,5,h),finish)
        for x in [-43,-30,-16,16,30,43]:
            lantern(x,-13,26,3.22,power=36)
        for side in [-1,1]:
            box((side*45,4,14),(1,18,22),wood)
            box((side*46,4,14),(1,15,16),honey)
            for y in range(-4,13,2):
                box((side*47,y,14),(1.2,.75,18),dark)
        roof(107,33,30,11,5.5,winter)
    m.lamp((173,-1,9),170)
    m.lamp((213,-2,10),290)


def arch(x):
    return 2.1 + 9.5*max(0,1-(x/41)**2)


def balustrade(y):
    for i in range(-6,7):
        x = i*6.8
        z = arch(x)
        box((x,y,z+3.5),(1.16,1.16,7),stone)
        sphere('Cap',(x,y,z+7),(.95,.95,1.22),lintel)
        if i<6:
            for h in [1.6,5.45]:
                rod('Rail',(x,y,z+h),(x+6.8,y,arch(x+6.8)+h),.48,lintel)


def bridge(winter=False):
    # Swept, segmented stone arch. The opening under the deck stays transparent.
    with m.group('Arch',92,11):
        for i in range(30):
            a,b = (i-15)*2.74,(i-14)*2.74
            top = [(x,y,arch(x)) for x,y in [(a,-7),(b,-7),(b,7),(a,7)]]
            base = [(x,y,z-3.2-5*(x/41)**6) for x,y,z in top]
            base = [(x,y,max(0,z)) for x,y,z in base]
            m.mesh('Voussoir',base+top,[(0,1,5,4),(3,2,1,0),(4,5,6,7),(1,2,6,5),
                                        (2,3,7,6),(3,0,4,7)],rng.choice([stone,lintel,stone]))
        # The near railing is rendered separately so it occludes the walkers.
        balustrade(6)
        if winter:
            seasons.bridge_snow(m, arch)
        for x in [-33,33]:
            rod('Post',(x,5,3),(x,5,29),.64,dark)
            box((x,5,28),(8,2,1.2),wood)
            lantern(x+math.copysign(3,x),4,28,3.35,power=104)
        m.lamp((-16,-4,20),224)
        m.lamp((16,-4,20),214)
        m.lamp((0,7,28),420,'#ffd797',3)
    paving(35,7,49,10,.6)
    # The ram and its keeper share this bank with the passing traveller.
    m.lamp((40,-2,15),92)


def plum(winter=False):
    bark, leaf = mat('#482821'), mat('#324838')
    flowers = [mat('#b52b17'), mat('#d94c33'), mat('#f58a68'), mat('#932115')]
    def branch(start, end, r, depth):
        mid = tuple((a+b)/2 + rng.uniform(-1.9,1.9) for a,b in zip(start,end))
        m.line('Old plum',[start,mid,end],r,bark)
        if winter:
            m.line('Settled snow',[(x,y-.22,z+r*.84) for x,y,z in (start,mid,end)],.48,seasons.snow())
            if depth == 0:
                sphere('Blossom snow',(mid[0],mid[1],mid[2]+1),(1.9,1.1,.76),seasons.snow())
        if depth == 0:
            for i in range(5):
                u = rng.random()
                point = tuple(a+(b-a)*u+rng.uniform(-1.23,1.23) for a,b in zip(mid,end))
                size = rng.uniform(.48,1.41)
                sphere('Plum blossom',point,(size,size*.89,size*.78),rng.choice(flowers+[leaf]))
            return
        for sign in [-1,1]:
            x,y,z = end
            branch(end,(x+sign*rng.uniform(2,7),y+rng.uniform(-2.8,2.8),
                        z+rng.uniform(.8,5.2)),r*.61,depth-1)
    with m.group('Spring',57,17):
        m.line('Trunk',[(0,0,0),(1,0,13),(-4,0,21),(-4,0,27)],1.52,bark)
        branch((-4,0,20),(-16,2,24),1.05,3)
        branch((-4,0,26),(-8,-2,33),1.05,3)
        branch((-4,0,23),(6,2,29),1.08,3)
        m.lamp((-7,-4,26),140)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path)
    parser.add_argument('--scene', choices=('classic', 'spring', 'summer', 'autumn', 'winter'), default='classic')
    parser.add_argument('--scale', type=int, default=4)
    parser.add_argument('--samples', type=int, default=40)
    parser.add_argument('--blend', type=Path)
    args = parser.parse_args()
    winter = args.scene == 'winter'
    suffix = '' if args.scene == 'classic' else '-' + args.scene
    out = args.out or Path(f'src/runtime/market-rim{suffix}.webp')
    setup(512,56,args.scale,args.samples)
    paving(143,4,80,7,.42)
    gate(winter)
    stall(winter)
    flower_lamp()
    if winter:
        seasons.snowdrifts(m, [11, 26, 89, 112, 128, 174, 202, 240])
    elif args.scene == 'summer':
        seasons.lotus_pot(m, 114, 3)
        seasons.lotus_pot(m, 7, 6)
    elif args.scene == 'spring':
        seasons.flower_jar(m, 10, 5, 'peach')
        seasons.flower_jar(m, 112, 3, 'peach')
    elif args.scene == 'autumn':
        seasons.flower_jar(m, 10, 5, 'chrysanthemum')
        seasons.rabbit_lantern(m)
    with m.group('East',256):
        teahouse(winter)
        bridge(winter)
        if args.scene == 'summer':
            seasons.willow(m)
            seasons.river_lotus(m)
        elif args.scene in ('spring', 'autumn'):
            seasons.orchard(m, args.scene)
            seasons.stream(m, args.scene)
            seasons.flower_jar(m, 221, -3, 'peach' if args.scene == 'spring' else 'osmanthus')
        else:
            plum(winter)
        if winter:
            seasons.snowdrifts(m, [16, 39, 53, 130, 138, 218, 230])
            seasons.brazier(m)
    m.finish()
    scene.render.filepath = str(out.resolve())
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()), compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()

