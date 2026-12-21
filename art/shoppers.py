"""A basket of tangerines and a paper pinwheel for the night market."""
import argparse
from math import cos, sin, pi, tau
from pathlib import Path

from studio import bpy, scene, setup, mat, tilt, Model
from figures import figure, ROBES
from walkers import FRAMES, WIDTH, HEIGHT, FACING


SHEET_HEIGHT = 6 * HEIGHT
SIZE = 24


class Shoppers(Model):
    """Use the existing walking rig, replacing the lamp and merchant cap."""
    child = False
    omit = {'Lamp hanger', 'Lamp fittings', 'Paper lantern', 'Silk tassel',
            'Cap', 'Head wrap'}
    colours = dict(zip(ROBES['lady'], ('#f7b652', '#803850', '#fff2cb', '#715028')))
    colours.update(zip(ROBES['merchant'], ('#2676a5', '#2676a5', '#ffe5a1', '#be4130')))
    colours.update({'#514841': '#313f55', '#c3875b': '#efb282'})

    def mesh(self, name, verts, faces, material, smooth=False):
        if name in self.omit:
            return
        if material.name in self.colours:
            material = mat(self.colours[material.name])
        if self.child:
            # Keep the heel path, shorten the trunk, and enlarge the head
            # relative to the shoulders. Coordinates are still in actor space.
            if name in {'Face', 'Nose', 'Swept hair'}:
                verts = [(x*1.39, y*1.39, .736*SIZE+(z-.8*SIZE)*1.4)
                         for x,y,z in verts]
            else:
                verts = [(x, y, z*.92) for x,y,z in verts]
        super().mesh(name, verts, faces, material, smooth)


m = Shoppers()


def basket(hand, phase):
    # The handle pivots in the hand and the fruit lags the arm swing.
    x, y, z = hand
    with m.group('Harvest', x, y+.45*sin(phase-.8), z-4.1):
        cane, rim = mat('#c87d38'), mat('#ffcf74')
        def ring(r, h):
            return [(r*cos(i*pi/10), 1.09*r*sin(i*pi/10), h) for i in range(20)]
        m.rings('Basket', [ring(2.1,-2.6), ring(2.88,0)], cane)
        for i in range(4):
            h = -.6*i
            r = 2.96-.18*i
            m.rings('Woven edge', [ring(r,h-.23),ring(r,h)], rim if i == 0 else mat('#975428'))
        m.line('Reed handle', [(0, 2.94*cos(i*pi/14)-.45*sin(phase-.8)*sin(i*pi/14),
                               4.1*sin(i*pi/14)) for i in range(15)], .17, rim)
        for i in range(5):
            a = i*tau/5
            m.ell('Tangerine', (1.66*cos(a),1.71*sin(a),.13), (.97,.97,.92),
                  mat('#fc6b15' if i%2 else '#f34113', glow=.21))
        m.ell('Tangerine', (0,0,1), (1,1,.94), mat('#ff8f0d', glow=.17))
        m.ell('Leaf', (.68,.1,1.91), (.89,.47,.28), mat('#4b8b30'))


def pinwheel(hand, yaw, angle):
    x,y,z = hand
    axle = (x,y-1.7,z+6.8)
    m.rod('Bamboo', (x,y+.4,z-1.9),axle,.19,mat('#d89644'))
    # The spindle faces the breeze. Each paper square folds towards the pin.
    with m.group('Spinner', *axle, yaw=-yaw*.67):
        for i,colour in enumerate(('#e8321f','#ffc035','#eb4f20','#ffe192')):
            t = angle + i*pi/2
            def p(u,v,d):
                return u*cos(t)-v*sin(t), d, u*sin(t)+v*cos(t)
            m.mesh('Paper', [p(0,0,0),p(2.45,-1.62,.36),p(2.4,.88,.12),
                            p(1.56,1.23,-.77),p(0,0,-.92)],
                   [(0,1,2),(0,2,3),(0,3,4)],mat(colour,glow=.52))
        m.ell('Pin',(0,-1,0),(.48,.43,.48),mat('#fff0a3',glow=.44))


def winter_wrap(child, sway, rise, phase, walking):
    """Follow the shoulder motion before the rig scales the child's torso."""
    cream = mat('#fff3da',.92,glow=.19)
    red = mat('#e33124',.79,glow=.45)
    gold = mat('#ffbb44',.48,glow=.22)
    def ring(h,w,d):
        return [(SIZE*(sway+w*cos(i*tau/24)), SIZE*d*sin(i*tau/24),
                 SIZE*(h+rise+.008*cos(2*i*tau/24))) for i in range(24)]
    if not child:
        m.rings('Plum cape',[ring(.655,.184,.127), ring(.72,.166,.109),
                             ring(.764,.145,.089),ring(.805,.078,.066)],mat('#b82239',glow=.22))
        m.rings('Fur hem',[ring(.644,.17,.124),ring(.661,.19,.13),ring(.683,.183,.124)],cream)
        m.ell('Clasp',(sway*SIZE,-2.85,SIZE*(.701+rise)),(.58,.38,.58),gold)
    m.rings('Winter collar',[ring(.742,.102,.087),ring(.77,.142,.113),
                             ring(.805,.124,.101),ring(.831,.074,.082)],red if child else cream)
    if child:
        # The two scarf tails lag the stride, well clear of the pinwheel.
        for side in (-1,1):
            sections = []
            for j in range(10):
                u = j/9
                drift = .059*u*sin(phase-2.5*u) if walking else 0
                a = sway+.053*side+.025*sin(phase-3*u)*u
                b = .084+.26*u + .06*u*side
                h = .778+rise-.153*u-.052*side*u+drift
                sections.append([(SIZE*(a+.047*cos(t)),SIZE*b,SIZE*(h+.039*sin(t)))
                                 for t in (k*tau/8 for k in range(8))])
            m.rings('Scarf tail',sections[:-2],red)
            m.rings('Scarf trim',sections[-3:-1],gold)
            m.rings('Scarf tip',sections[-2:],red)


def pose(row, column, yaw, step=None, *, winter=False):
    x = WIDTH*(column+.5)
    z = (SHEET_HEIGHT-HEIGHT*row-28)/cos(tilt)
    phase = tau*(step or 0)
    sway = .018*sin(phase)
    rise = .027*sin(phase)**2
    swing = cos(phase) if step is not None else 0
    child = row >= 3
    with m.group('Child' if child else 'Shopper', x, 0, z, yaw):
        m.child = child
        figure(m, 0, 0, SIZE, 'merchant' if child else 'lady', step=step)
        if winter:
            winter_wrap(child, sway, rise, phase, step is not None)
        m.child = False
        # Same wrist coordinates as the outward sleeve in figures.figure.
        hand = (SIZE*(.201+sway), SIZE*(-.236-.05*swing),
                SIZE*(.597+.018*swing+rise)*(.92 if child else 1))
        if child:
            for side in (-1,1):
                a = SIZE*(.087*side+1.39*sway)
                h = SIZE*(.945+1.4*rise)
                m.ell('Hair loop',(a,.51,h),(1.19,1.21,1.29),mat('#211715'))
                m.ell('Ribbon',(a,.48,h-.84),(1.18,.94,.38),mat('#e22c22'))
                m.line('Streamer',[(a,.6,h-.84),(a,1.67,h-1.28),
                                   (a,2.52+swing*.62,h-3)],.24,mat('#e53223'))
            pinwheel(hand, yaw, phase)
        else:
            basket(hand,phase)
    m.lamp((x,-8,z+16),96,'#ffcd90',4)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path)
    parser.add_argument('--winter', action='store_true')
    args = parser.parse_args()
    out = args.out or Path('src/runtime/shoppers-winter.webp' if args.winter else 'src/runtime/shoppers.webp')
    setup(WIDTH*FRAMES, SHEET_HEIGHT, 4, 28)
    for base in (0,3):
        for i in range(FRAMES):
            pose(base, i, FACING, i/FRAMES, winter=args.winter)
            pose(base+1, i, -FACING, i/FRAMES, winter=args.winter)
            pose(base+2, i, FACING*(1-2*i/(FRAMES-1)), winter=args.winter)
    m.finish()
    scene.render.filepath = str(out.resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
