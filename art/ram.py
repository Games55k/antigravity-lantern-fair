"""A horned festival ram for the lantern market, in units of poll height."""
from math import cos, sin, tau


def ram(m, x, y, size=1, z=0, *, sniff=0, look=0, turn=0, step=None):
    """Pose the neck from the withers and the skull from the poll.

    sniff, look and turn are excursions from the relaxed pose. A full step
    carries the ram .423 body heights to the left during a four-beat walk.
    """
    phase = tau*step if step is not None else 0
    bob = .013*sin(2*phase)
    nod = .052*sin(2*phase-.6) if step is not None else 0
    flick = sin(tau*(sniff+turn+look)) + .5*sin(phase)

    def world(p):
        return x + size*p[0], y + size*p[1], z + size*p[2]

    def oval(name, center, radii, mat):
        m.ell(name, world(center), tuple(size*r for r in radii), mat)

    def loft(name, rings, mat):
        n = len(rings[0])
        vertices = [world(p) for ring in rings for p in ring]
        faces = [(i+j, i+(j+1)%n, i+n+(j+1)%n, i+n+j)
                 for i in range(0, len(vertices)-n, n) for j in range(n)]
        faces += [tuple(reversed(range(n))), tuple(range(len(vertices)-n, len(vertices)))]
        m.mesh(name, vertices, faces, mat, smooth=True)

    def ring(cx, cy, h, a, b):
        return [(cx+a*cos(t), cy+b*sin(t), h) for t in angles]

    angles = [tau*j/16 for j in range(16)]
    wool = m.mat('#e8dab9', rough=.94)
    hair = m.mat('#d2b891', rough=.84)
    dark = m.mat('#39261b')
    horn = m.mat('#ad7440', rough=.42)
    crimson = m.mat('#bb2411')
    brass = m.mat('#f4b043', rough=.31, metal=.72)

    # Offset the far feet so the stance reads from the elevated side camera.
    for side in (-1, 1):
        for fore, foot, knee, hip in [(True, -.318-.065*side, -.295, -.288),
                                      (False, .344+.055*side, .387, .3)]:
            lift = 0
            if step is not None:
                # Feet advance at the ground's speed while in contact.
                # The opposite hind foot leads the next front placement.
                t = (step + (.5 if side < 0 else 0) + (.17 if fore else .95)) % 1
                swing = max(0, (t-.6)/.4)
                delta = .423*(t-.3-swing+sin(tau*swing)/tau)
                lift = .079*sin(.5*tau*swing)**2
                foot = (-.318 if fore else .344) + delta
                knee += .48*delta + (-.82 if fore else .7)*lift
            v = .115*side
            loft('Cloven hoof', [ring(foot-.015, v, lift, .053, .032),
                                 ring(foot-.008, v, .024+lift, .048, .031),
                                 ring(foot+.008, v, .058+lift, .032, .025)], dark)
            loft('Shank', [ring(foot, v, .043+lift, .032, .026),
                           ring(foot+.018, v, .094+lift, .023, .022),
                           ring(knee, v, .206+.52*lift, .036, .032),
                           ring((hip+knee)/2, v, .296+.25*lift, .048, .044),
                           ring(hip, v, .39+bob, .068, .055)], hair)
            loft('Shoulder' if fore else 'Haunch',
                 [ring(knee, v, (.242 if fore else .217)+.5*lift, .048, .04),
                  ring(hip, v, .335+bob, .088 if fore else .115, .067),
                  ring(hip, v, .47+bob, .138, .101),
                  ring(hip, v, .61+bob, .119, .077)], wool)

    # A broad saddle, deep belly and short dock. Vary the fleece silhouette
    # slightly over the surface so the glancing light catches irregular tufts.
    coat = []
    for i in range(41):
        u = (i-20)/20
        r = max(.01, 1-u**4)**.48
        section = []
        for j in range(32):
            t = tau*j/32
            tuft = 1+.022*sin(9*t+1.8*i)*cos(2.25*i-3*t)+.012*cos(11*t-i)
            section.append((.026+.464*u, .218*r*tuft*cos(t),
                            .539+bob+.016*cos(3*u)+.219*r*tuft*sin(t)))
        coat.append(section)
    loft('Fleece', coat, wool)
    wag = .14*flick
    loft('Dock', [ring(.519+.06*look, wag, .414+bob+wag*wag*2.4+.08*look, .018, .024),
                  ring(.5+.04*look, wag*.47, .532+bob+.04*look, .048, .061),
                  ring(.441, 0, .646+bob, .054, .064)], wool)

    bend = -1.52*sniff + .27*look + nod
    def neck(p):
        a, b, h = p
        a, h = a+.31, h-.5
        u = a*cos(bend) + h*sin(bend)
        w = h*cos(bend) - a*sin(bend)
        return -.31+u, b-.51*h*turn, .5+w+bob+.053*look*h/.339

    def ruff(*args):
        return [neck(p) for p in ring(*args)]

    loft('Ruff', [ruff(-.258, 0, .407, .161, .151), ruff(-.312, 0, .558, .165, .18),
                  ruff(-.371, -.015, .703, .139, .14), ruff(-.452, -.034, .854, .102, .111)], wool)

    # Turn just the head toward the viewer. The horns sweep back, curl
    # underneath the ears, then taper forward on the outside of the cheeks.
    poll = neck((-.505, -.046, .839))
    pitch = -.75*sniff + .86*look + nod*1.47
    yaw = .349 + 1.18*turn - .18*look
    def head(p):
        a, b, h = p
        u = a*cos(pitch)+(h-.839)*sin(pitch)
        return (poll[0]+u*cos(yaw)-b*sin(yaw), poll[1]+u*sin(yaw)+b*cos(yaw),
                poll[2]+(h-.839)*cos(pitch)-a*sin(pitch))

    skull = [(-.195, .684, .032, .039), (-.18, .707, .058, .055),
             (-.138, .744, .077, .064), (-.075, .79, .12, .089),
             (-.034, .86, .134, .104), (-.015, .923, .101, .087),
             (-.008, .95, .041, .05)]
    loft('Roman nose', [[head(p) for p in ring(a, 0, h, w, d)] for a, h, w, d in skull], hair)
    oval('Muzzle', head((-.224, 0, .71)), (.028, .04, .019), dark)
    for side in (-1, 1):
        oval('Eye', head((-.123, .081*side, .84)), (.018, .011, .012), dark)
        oval('Ear', head((.074, .158*side, .814+.059*flick*side)), (.075, .052, .033), hair)
        spiral = []
        for i in range(73):
            f = i/72
            t = 1.98 - 5.88*f
            r = .096 + .042*sin(3.5*f) - .019*f
            tube = (.053-.049*f**1.6)*(1+.056*cos(i*tau/3))
            spiral.append([head((.025+(r+tube*cos(s))*cos(t),
                                 (.078+.131*f)*side-tube*sin(s),
                                 .839+(r+tube*cos(s))*sin(t))) for s in angles])
        loft('Ridged horn', spiral, horn)

    loft('Silk collar', [ruff(-.361, -.012, .639, .161, .168),
                         ruff(-.374, -.015, .691, .153, .153)], crimson)
    knot = neck((-.41, -.17, .659))
    oval('Knot', knot, (.037, .027, .038), crimson)
    # Cords and bell hang under gravity, even when the collar is sideways.
    sway = .055*flick-.042*sin(2*phase)
    for tip in (-.296, -.385):
        m.line('Silk cords', [world(knot), world((knot[0]+.007+sway*.3, knot[1]-.021, knot[2]-.059)),
                              world((knot[0]+tip+.41+sway, knot[1]-.045, knot[2]-.164))],
               .011*size, crimson)
    loop = neck((-.501, -.086, .667))
    bell = (loop[0]-.009+sway, loop[1]-.006, loop[2]-.117+4*sway*sway)
    m.rod('Bell loop', world(loop), world(bell), .012*size, brass)
    oval('Brass bell', bell, (.048, .048, .05), brass)
