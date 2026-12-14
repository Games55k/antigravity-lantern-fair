"""The opposite bank, with tiled houses and pagodas from the moon-city skyline."""
from math import cos, pi, sin, tau
from random import Random

from studio import mat


def town(m):
    rng = Random(1703)
    tile = [mat(c, .45) for c in ('#233045', '#223a49', '#182b3c', '#334355')]
    wall = [mat(c) for c in ('#6b6270', '#445166', '#473444', '#49545b', '#996348')]
    wood, red, quay = mat('#372532'), mat('#80342a'), mat('#3c4556')
    brass = mat('#c18a44', .4, .32, .14)
    windows = [mat(c, glow=g) for c, g in (
        ('#ee7127', .5), ('#ff9639', .95), ('#ffba64', 1.4), ('#ffda81', 2))]
    silk = mat('#ff4216', glow=2.1)
    amber = mat('#ff9326', glow=2.8)

    def panel(points, finish):
        m.mesh('Inlay', points, [(0, 1, 2, 3)], finish)

    def collar(x, y, profile, finish, sides=8):
        # A flat edge of the octagon faces the water.
        angles = [(i+.5)*tau/sides for i in range(sides)]
        m.rings('Turned', [[(x+r*cos(a), y+r*sin(a), z) for a in angles]
                           for z, r in profile], finish, False)

    def lantern(x, y, top, r, paper):
        z = top-r*2.25
        collar(x, y, [(z-r, .54*r), (z-.5*r, r), (z+.5*r, r), (z+r, .54*r)], paper, 6)
        m.box((x, y, z), (.38, .38, 4.5*r), red)
        m.box((x, y, z-r), (r, r, .45), brass)

    def canopy(edge, ridge, z, height, curl, finish):
        """Sweep bowed tile faces from a roof ridge out to its flying eaves.

        The two ends of a hipped roof collapse to one point each at the top.
        On a pagoda all eight sides meet a central crown.
        """
        for k, (ax, ay) in enumerate(edge):
            bx, by = edge[(k+1) % len(edge)]
            left, right = ridge[k], ridge[(k+1) % len(edge)]
            div = 10 if left != right else 6

            def p(u, v, lift=0):
                x = (1-v)*((1-u)*left+u*right) + v*((1-u)*ax+u*bx)
                y = v*((1-u)*ay+u*by)
                h = height*max(0, 1-v)**1.85 + curl*(2*u-1)**4*v*v
                return x, y, z+h+lift

            # A shallow copper rim follows the painted fascia all the way round.
            for i in range(div):
                a, b = i/div, (i+1)/div
                for j in range(4):
                    s, t = j/4, (j+1)/4
                    vs = [p(a, s), p(a, t), p(b, t), p(b, s)]
                    if j == 0 and left == right:
                        m.mesh('Hip', vs[:3], [(0, 1, 2)], finish)
                    else:
                        panel(vs, finish)
                for lo, hi, color in [(-1.45, -.38, wood), (-.38, 0, brass)]:
                    panel([p(a, 1, lo), p(b, 1, lo), p(b, 1, hi), p(a, 1, hi)], color)
            # Raised corner seams continue out past the eaves in an upward curl.
            for j in range(5):
                m.rod('Hip', p(0, j/4, .34), p(0, (j+1)/4 if j < 4 else 1.075, .34),
                      .52 if j < 4 else .65, finish if j < 4 else brass, 4)

    def roof(w, d, z, finish):
        h, curl = min(d*.48, 15), d*.21
        length = max(3, w-.85*d)
        canopy([(-w, -d), (w, -d), (w, d), (-w, d)],
               [-length, length, length, -length], z, h, curl, finish)
        m.box((0, 0, z+h+.25), (2*length, 1.6, 1.6), finish)
        for end in (-length, length):
            x = 1.08*end
            m.rod('Ridge', (end, 0, z+h), (x, 0, z+h+2.8), .88, finish, 5)
            m.box((x, 0, z+h+2.7), (1, 1.3, 1.1), brass)

    def facade(w, d, bottom, height, near):
        # Different combinations of lit shutters per room, including side alleys.
        count = max(2, round(w/5.7))
        pitch = (2*w-2)/count
        level = rng.choice((.35, .63, .84, .94))
        y = -d-.14
        low, high = bottom+height*.24, bottom+height*.79

        def strip(a, b, lo, hi, finish, shift=0):
            v = y-shift
            panel([(a, v, lo), (b, v, lo), (b, v, hi), (a, v, hi)], finish)

        for i in range(count):
            a = -w+1+i*pitch
            b = a+pitch
            color = rng.choice(windows) if rng.random() < level else tile[0]
            strip(a+1, b-1, low, high, color)
            if near:
                c = (a+b)*.5
                strip(c-.2, c+.2, low, high, wood, .14)
                strip(a+1, b-1, high-1.8, high-1.35, wood, .22)
            strip(a-.8, a+.8, bottom, bottom+height, red, .28)
        strip(w-1.8, w-.2, bottom, bottom+height, red, .28)
        for z in (low, high):
            m.box((0, y, z), (2*w+1, .9, .9), wood)

    def house(x, y, base, w, d, floors, row):
        with m.group('Riverside', x, y, base, rng.uniform(-.19, .19)):
            finish = rng.choice(tile)
            h = rng.uniform(16, 20)
            m.box((0, 0, -base*.5-4), (2*w+4, 2*d+4, base+8), quay)
            for j in range(floors):
                z = j*h
                m.box((0, 0, z+h*.5), (2*w, 2*d, h), rng.choice(wall))
                for angle in (0, -pi/2, pi/2):
                    with m.group('Bay', 0, 0, 0, angle):
                        a, b = (d, w) if angle else (w, d)
                        facade(a, b, z, h, row == 0)
                if j:
                    m.box((0, 0, z), (2*w+6, 2*d+5, 1.8), wood)
                    if row == 0:
                        m.box((0, -d-2, z+3), (2*w+5, .76, .76), red)
                        for i in range(9):
                            m.box((w*(i/4-1), -d-2, z+1.6), (.76, .76, 3.2), wood)
                if row == 0 and rng.random() < .73:
                    for a in (-w+2, w-2):
                        lantern(a, -d-3, z+h-.68, 1.9, silk)
            roof(w+6, d+5, h*floors, finish)
            if row > 0 and w > 37 and rng.random() < .6:
                z = h*floors+6
                m.box((0, 0, z+5), (1.32*w, 1.24*d, 10), wood)
                facade(w*.66, d*.62, z, 10, False)
                roof(.77*w, .73*d, z+10, finish)

    def pagoda(x, y, base, floors, scale):
        with m.group('Pagoda', x, y, base, .16):
            collar(0, 0, [(-base-6, 46), (-5, 41), (0, 38)], quay)
            z = 0
            for k in range(floors):
                s = scale*(1-.063*k)
                h = 19*s
                r = 20*s
                collar(0, 0, [(z, r+1), (z+h, r)], red)
                collar(0, 0, [(z+.22*h, r+1.2), (z+.75*h, r+1.2)],
                       windows[k % 3+1])
                for i in range(8):
                    a = (i+.5)*tau/8
                    for t in (a, a+tau/16):
                        d = (r+1.3)*(1 if t == a else cos(pi/8))
                        m.box((d*cos(t), d*sin(t), z+h*.5), (1.57, 1.57, h), wood)
                collar(0, 0, [(z, r+5*s), (z+1.55, r+5*s)], wood)
                z += h
                rim = [(32*s*cos((i+.5)*tau/8), 32*s*sin((i+.5)*tau/8))
                       for i in range(8)]
                cap = k == floors-1
                rise = (26 if cap else 14)*s
                canopy(rim, [0]*8, z, rise, 6.5*s, tile[0])
                z += rise if cap else 5*s
            collar(0, 0, [(z-4, 3.2), (z+21, .18)], brass)
            for i in range(5):
                h = z+2+i*3.15
                collar(0, 0, [(h, 4-i*.56), (h+1.3, 3-i*.56)], brass)

    # Descending terraces overlap to keep the shoreline continuous at oblique angles.
    for x, y, z, n, size in [(-123, 250, 38, 5, .84), (232, 266, 52, 6, .96),
                             (576, 233, 33, 5, .86), (895, 275, 54, 4, .9)]:
        pagoda(x, y, z, n, size)

    for row, (waterline, base, width, depth) in enumerate([
            (94, 3, 33, 15), (148, 9, 38, 19), (207, 22, 41, 22)]):
        x = -340
        m.box((310, waterline, .5*base-5), (1420, depth*2+31, base+10), quay, 'Stone')
        while x < 960:
            w = width*rng.uniform(.70, 1.15)
            d = depth*rng.uniform(.79, 1.1)
            y = waterline+rng.uniform(-4, 6)
            z = base+rng.uniform(0, row*6)
            stories = rng.choice(((1, 1, 2, 2), (1, 2, 2, 3), (2, 2, 3, 3))[row])
            house(x+w, y, z, w, d, stories, row)
            x += w*2+rng.uniform(9, 18)

    # Pools of reflected colour along the bank. Drooping lantern strings sit
    # below the roofs so they don't compete with the main street's carp lights.
    for x in range(-330, 971, 100):
        m.box((x, 65, 9), (1.34, 1.34, 24), wood)
        m.box((x, 65, 21), (1.9, 1.9, 1.36), brass)
        if x == 970:
            break
        prev = (x, 65, 20)
        for i in range(1, 11):
            t = i/10
            p = x+100*t, 65, 20-28*t*(1-t)
            m.rod('Festoon', prev, p, .19, wood, 4)
            prev = p
            if i % 2:
                lantern(*p, 1.68, amber if i == 5 else silk)
