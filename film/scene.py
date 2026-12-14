"""Export the original Blender models, with indexed keyframes for the film renderer."""
import json
import sys
from math import cos, sin, tau
from pathlib import Path
from random import Random

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'art'))
import market as mk
import lane
import stalls
import garland
import vendors
import walkers
from studio import mat, Model, tilt, rgb
from mathutils import Vector
from ram import ram
from figures import figure

out = HERE / 'out'
out.mkdir(exist_ok=True)
m, rnd = mk.m, Random(904)
lamps, clips = [], {}
verts = (out / 'models.bin').open('wb')
indices = (out / 'faces.bin').open('wb')


def lamp(self, center, power, color='#ff952e', radius=2):
    if self is m:
        lamps.append([*(self.transform @ Vector(center)), radius, *rgb(color), power])


# Add the detail that cannot be seen in the original 24-pixel-high portraits.
base_mesh = Model.mesh
def faces(self, name, vs, fs, finish, smooth=False):
    base_mesh(self, name, vs, fs, finish, smooth)
    if name == 'Bun':
        p = [Vector(v) for v in vs]
        center = sum(p, Vector((0,0,0))) / len(p)
        for k in range(9):
            theta = k*tau/9
            pts = []
            for j in range(6):
                a = theta + j*.055
                u = .36 + .18*j
                r = (p[80].x-center.x)*cos(u)
                pts.append(center + Vector((r*cos(a),r*sin(a),1.025*sin(u))))
            self.line('Fold',pts,.069,mat('#f5e0b8'))
    if name == 'Paper lantern':
        for k in range(0,16,2):
            self.line('Gilt ribs',[vs[i+k] for i in range(0,len(vs),16)],.048,mk.brass)
    if name == 'Face':
        p = [Vector(v) for v in vs]
        for side in (-1,1):
            eye = p[44+side] * .56 + p[60+side] * .44
            size = (p[44]-p[36]).length * .054
            self.ell('Painted eye', eye, (size,size,size*1.45), mat('#321b15'))
        smile = [(p[28+i]*.66 + p[44+i]*.34) - Vector((0,.035,0)) for i in (-1,0,1)]
        smile[1].z -= .047
        self.line('Smile', smile, .045, mat('#a9462e'))


Model.mesh, Model.lamp = faces, lamp


def collect(model=m):
    """Planar quads get independent normals. Lofts share their rim vertices."""
    points, triangles, offset = [], [], 0
    for (name, finish, soft), (v, f) in model.groups.items():
        vertices = np.array(v, np.float32)
        if soft:
            tri = np.array([(face[0], a, b) for face in f
                            for a,b in zip(face[1:],face[2:])], np.int32)
            # Ignore caps when averaging normals along the side of a cylinder.
            shells = np.array([face[:3] for face in f if len(face) == 4], np.int32)
            normals = np.zeros_like(vertices)
            if shells.size:
                quads = np.array([face for face in f if len(face)==4], np.int32)
                a,b,c,d = vertices[quads].transpose(1,0,2)
                n = np.cross(c-a,d-b)
                n /= np.maximum(1e-10, np.linalg.norm(n,axis=1,keepdims=True))
                for idx in quads.T:
                    np.add.at(normals, idx, n)
            else:
                a,b,c = vertices[tri].transpose(1,0,2)
                for idx in tri.T:
                    np.add.at(normals, idx, np.cross(b-a,c-a))
        else:
            ids, tr = [], []
            for face in f:
                i = len(ids)
                ids.extend(face)
                tr.extend((i,k,k+1) for k in range(i+1,i+len(face)-1))
            vertices = vertices[ids]
            tri = np.array(tr,np.int32)
            a,b,c = vertices[tri].transpose(1,0,2)
            normals = np.zeros_like(vertices)
            for idx in tri.T:
                np.add.at(normals,idx,np.cross(b-a,c-a))
        normals /= np.maximum(1e-9, np.linalg.norm(normals,axis=1,keepdims=True))
        props = finish.node_tree.nodes['Principled BSDF'].inputs
        tag = 0
        if name.endswith(('Silk','Paper lantern','Vellum','Silk scales','Silk fin','Paper shade')):
            tag = 1
        if name.endswith(('Paving','Cobbles','Flagstone','Voussoir')):
            tag = 2
        if name.endswith(('beam','Wood','Barge board','Rafter')):
            tag = 3
        if name.endswith(('Draped sleeve','Pleated robe','Silk jacket')):
            tag = 4
        if name.endswith('Sugar apple'):
            tag = 5
        if name.endswith(('Fleece','Ruff')):
            tag = 6
        if name.endswith('Silk') and props['Emission Strength'].default_value > .5:
            tag = 7
        part = np.empty((len(vertices),12),np.float32)
        part[:,:3], part[:,3], part[:,4:7] = vertices, tag, normals
        part[:,7] = props['Emission Strength'].default_value
        part[:,8:11] = finish.diffuse_color[:3]
        part[:,11] = props['Metallic'].default_value
        points.append(part)
        triangles.append(tri+offset)
        offset += len(vertices)
    model.groups.clear()
    return np.concatenate(points), np.concatenate(triangles)


def clip(name, frames=1, pose=None, model=m):
    start, first = verts.tell()//48, indices.tell()//4
    for i in range(frames):
        if pose:
            pose(i)
        vv, ff = collect(model)
        if not i:
            base = ff
            count = len(vv)
            ff.tofile(indices)
        else:
            assert np.array_equal(base,ff) and count==len(vv), name
        vv.tofile(verts)
    clips[name] = [start, count, first, base.size, frames]
    print(name, count, base.size//3, frames, flush=True)


def strand(start, end, y, h1, h2, sag, count, size):
    def p(t):
        return start+(end-start)*t, y, h1+(h2-h1)*t-sag*4*t*(1-t)
    m.line('Lantern wire',[p(i/36) for i in range(37)],.14,mk.dark)
    for i in range(count):
        mk.lantern(*p((i+.5)/count),size*(.86 if i%2 else 1),i%3==1)


def street():
    # Both riverbanks, the stone lane, and the embankment facing the camera.
    for left,right in [(-115,419),(501,800)]:
        m.box(((left+right)/2,14,-5),(right-left,60,10),mk.dark)
        finishes = [mat(c) for c in ('#706665','#655b58','#716461','#564f50','#827068')]
        for j in range(8):
            x = left
            while right-x>.01:
                w = min(right-x,rnd.uniform(8,15))
                m.box((x+w/2,-12.25+7.5*j,.05),(w-.1,7.43,.45),rnd.choice(finishes),'Cobbles')
                if not j:
                    m.box((x+w/2,-16,-3),(w-.11,1.25,6),mk.stone,'Cobbles')
                x += w
    mk.gate()
    mk.stall()
    with m.group('Counter',147):
        stalls.lamp_counter()
    figure(m,145,15,19,'merchant',.2,1.6,lantern=True,lift=.55)
    mk.flower_lamp()
    with m.group('East',368,-11):
        mk.teahouse()
        mk.bridge()
        with m.group('Front',92,11):
            mk.balustrade(-6)
        with m.group('Orchard',-18,13):
            mk.plum()
    with m.group('Porch',557,9,0,-.28):
        for x in (-26.3,-19.7):
            with m.group('Panel',x-184,-7,-.8):
                walkers.door_leaf()
    for x in (228,411):
        with m.group('Lamp post',x-16,0,-1.6):
            lane.street_post()
    def h(x):
        return 45.8+5.6*((x-309)/(81 if x<309 else 102))**2
    m.line('Festoon',[(x,0,h(x)) for x in range(228,412,3)],.16,mk.dark)
    for x in (251,344):
        with m.group('Pair',x-44,0,h(x)-lane.height(2)):
            lane.festival_lamps()
        m.rod('Wire',(x+24,0,h(x)),(x+24,0,h(x+24)),.1,mk.dark)
    with m.group('Bao',258,5,.3):
        with m.group('Awning',0,0,4):
            stalls.booth()
        for x in (-19,19):
            m.rod('Bamboo',(x,3,0),(x,3,4.25),.6,stalls.bamboo)
        stalls.counter()
    with m.group('Candy',311,4,.28):
        stalls.hawthorn()
    with m.group('Flower stall',360,3,.28):
        stalls.parasol()
        stalls.flowers()
    for x,y in [(208,-3),(294,-7),(335,-2),(517,-7),(537,-9),(576,-12)]:
        kind = 'jade' if x in (208,335,517) else 'scholar'
        figure(m,x,y,rnd.uniform(18,23),kind, rnd.choice([2.7,-2.3,1.42,-1.25]),.28)
    # A few floating lotus lights in the river.
    for x,y in [(416,-25),(424,-22),(445,-45),(488,-31),(498,-35),(531,-28),(538,-26),(392,-20)]:
        for i in range(8):
            angle=i*tau/8
            m.ell('Petal',(x+1.42*cos(angle),y+1.42*sin(angle),-2.75),
                  (.98,.98,.79),mat('#d93b25',glow=.32))
        m.ell('Candle',(x,y,-2.22),(.73,.73,1.01),mat('#ffbd4f',glow=5.2))
    # Recessed strings give the close-ups points of defocused amber light.
    for n in range(-1,7):
        x = 120*n
        strand(x,x+120,43,47,47,12,10,2.65)
        m.rod('Post',(x,43,-6),(x,43,50),.79,mk.dark)
        if n not in (3,4):
            strand(x,x+120,31,28,28,7,12,1.82)
    for x in (115,213,280,318,372,412,517,592):
        m.lamp((x,-8,17),275,'#ffa64b',5)
    for x,y in [(263,9),(312,9),(360,9),(399,1),(406,3),(456,0),(487,0),(546,-9)]:
        m.lamp((x,y,23),270,'#ffad54',4)
    # Plum trees close to the lens frame the bridge from the canal.
    for x,y,z in [(549,-57,-13),(196,-49,-14)]:
        with m.group('Near shore',x-57,y-17,z):
            mk.plum()
    clip('street')


street()
with m.group('The carp',-104,0,-lane.height(2)):
    lane.carp()
clip('carp')
with garland.m.group('Wood',-35,0,-34/cos(tilt)):
    garland.beam()
clip('beam',model=garland.m)
for i in range(2):
    with garland.m.group('Paper',0,0,-40/cos(tilt)):
        garland.ornament(0,0,1 if i else -1,i)
    garland.m.rod('Cord',(0,0,.1),(0,0,-4.5),.87,garland.cord)
    clip('cracker'+str(i),model=garland.m)
with garland.m.group('Pendant',-102,0,-39/cos(tilt)):
    garland.tassel()
clip('pendant',model=garland.m)
for row in range(3):
    def pose(i):
        with vendors.m.group('Baker',-10-24*i,0,-(59-row*28)/cos(tilt)):
            vendors.pose(row,i)
    clip('shop'+str(row),12,pose,vendors.m)
clip('ram',21,lambda i: ram(m,0,0,15,sniff=max(0,1-i/11),look=max(0,(i-11)/10)*.7,turn=.16))
clip('offer',17,lambda i: figure(m,0,0,23,'lady',1.32,0,lift=i/22,bow=i*.017,extend=i*.005))
clip('walk',24,lambda i: figure(m,0,0,23,'lady',1.41,0,step=i/24,lift=.41))
clip('greet',13,lambda i: figure(m,0,0,21,'scholar',-1.22+i*.056,0,salute=i/12,bow=i*.025))
clip('visitor',24,lambda i: figure(m,0,0,20,'jade',-1.46,0,step=i/24))
clip('stroll',24,lambda i: figure(m,0,0,22,'scholar',1.5,0,step=i/24))
if '--draft' not in sys.argv:
    from town import town
    town(m)
    clip('town')
(out/'scene.json').write_text(json.dumps(dict(lights=lamps,clips=clips)))
