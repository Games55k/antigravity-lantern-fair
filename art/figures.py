"""Lantern-market pedestrians, modelled in units of one standing figure."""
from math import cos, sin, tau


# Outer silk, skirt or lower robe, collar, sash.
ROBES = {
    'lady':     ('#bd3221', '#f3d8ad', '#ffe6be', '#822422'),
    'jade':     ('#a3c7b6', '#497c72', '#f7e6bf', '#9b522b'),
    'scholar':  ('#31465b', '#31465b', '#bbcbc4', '#1e2529'),
    'merchant': ('#a55c34', '#a55c34', '#e5b478', '#492f26'),
}


def figure(m, x, y, size=1, kind='lady', yaw=0, z=0, step=None, lift=0,
           serving=False, colors=None, *, bow=0, salute=0, lantern=False, extend=0):
    """Place feet at (x,y,z). Return the serving hand for props, if requested."""
    coat, skirt, trim, belt = map(m.mat, colors or ROBES[kind])
    woman = kind in ('lady', 'jade')
    vendor = kind == 'merchant'
    skin = m.mat('#efb181' if woman else '#c3875b')
    ink, shoe = m.mat('#211715'), m.mat('#38231e')
    gold = m.mat('#e6a346', rough=.32, metal=.58)
    c, s = cos(yaw), sin(yaw)
    walking = step is not None
    phase = (step or 0)*tau
    swing = cos(phase) if walking else 0
    rise = .027*sin(phase)**2 if walking else 0
    sway = .018*sin(phase) if walking else 0
    cb, sb = cos(bow), sin(bow)
    suspended = False

    def bend(b, h):
        # A slight nod at the neck accompanies the bend at the waist.
        if h > .79:
            b, h = b*cb-(h-.79)*sb, .79+b*sb+(h-.79)*cb
        return b*cb-(h-.46)*sb, .46+b*sb+(h-.46)*cb

    def pos(a, b, h):
        # The heel stays planted while hips and shoulders follow the stride.
        weight = min(1, max(0, (h-.06)/.42))
        a += sway*weight
        h += rise*weight
        if serving:
            # Reach across the counter from the waist while both feet stay put.
            lean = max(0,h-.44)*(1-lift)
            b -= .31*lean
            h -= .1*lean
        if bow and not suspended and h > .46:
            b, h = bend(b,h)
        return x + size*(a*c - b*s), y + size*(a*s + b*c), z + size*h

    def line(name, pts, radius, mat):
        m.line(name, [pos(*p) for p in pts], radius*size, mat)

    def drape(name, rings, mat, pleats=0):
        # Rings run from hem to neck or cuff to shoulder. Tilt the local
        # cross-section through the elbow so the cloth hangs below the arm.
        n = 36 if pleats else 16
        verts, faces = [], []
        for ring in rings:
            h, w, d, a, b, tilt = (*ring, 0, 0, 0)[:6]
            for j in range(n):
                t = j*tau/n
                r = 1 + pleats*w*cos(9*t + h*2)
                v = d*r*sin(t)
                verts.append(pos(a + w*r*cos(t), b + v*cos(tilt), h - v*sin(tilt)))
        for i in range(0, len(verts)-n, n):
            for j in range(n):
                p, q = i+j, i+(j+1) % n
                faces.append((p, q, q+n, p+n))
        faces.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))])
        m.mesh(name, verts, faces, mat, smooth=True)

    # Stagger the stride. Only the shopkeeper has a hem short enough to
    # expose the trousers. The skirt flares and trails behind the heel.
    stride = .075 if kind in ('lady', 'merchant') else .028
    for side in (-1, 1):
        a, b, heel = .048*side, stride*side, 0
        if walking:
            # Half a cycle in stance, then lift and swing the foot forward.
            t = (step + (.5 if side < 0 else 0)) % 1
            b = .62*(t-.25) if t < .5 else -.155*cos(t*tau)
            heel = .066*max(0,-sin(t*tau))
        drape('Cloth shoe', [(heel,.029,.058,a,b-.018), (heel+.02,.034,.067,a,b-.024),
              (heel+.041,.029,.043,a,b-.012), (heel+.06,.024,.03,a,b)], shoe)
        if walking:
            drape('Gaiter', [(heel+.03,.024,.029,a,b),(.14,.042,.05,a,b*.82),
                  (.31,.05,.062,a,b*.41-.015),(.44,.049,.052,a,0)], skirt)
        if vendor:
            drape('Trousers', [(.035,.03,.033,a,b), (.12,.037,.04,a,b*.8),
                  (.16,.047,.05,a,b*.7), (.35,.049,.062,a)], m.mat('#514841'))
    hem = .197 if vendor else .032 if woman else .059
    radius = .143 if woman else .122
    waist = .636 if woman else .56
    trail = .034+.023*sin(phase*2-.8) if walking else stride*.46
    flare = .045*abs(swing)
    drape('Pleated robe', [
        (hem+rise,radius,radius+.021+flare,-.012-sway,trail),
        (hem+.04+rise,radius*.97,radius+.014+flare,-.011-sway,trail*.85),
        (.34,.113,.096+flare*.35,0,.012), (.49,.102,.079), (waist,.084,.064)
    ], skirt, .64 if woman else .32)
    shoulder = .101 if woman else .118
    drape('Silk jacket', [(waist-.01,.09,.069), (waist+.02,.083,.065),
          (.704,shoulder,.078,0,-.007), (.758,shoulder,.065),
          (.786,.074,.053), (.799,.04,.037)], coat)
    drape('Woven sash', [(waist-.018,.093,.072), (waist+.017,.089,.07)], belt)
    line('Cross collar', [(-.042,-.028,.797), (-.012,-.079,.74),
         (.016,-.087,.709)], .011, trim)
    line('Folded lapel', [(.042,-.028,.797), (.022,-.073,.746),
         (-.02,-.086,.695), (-.055,-.056,waist+.013)], .012, trim)
    if woman:
        line('Silk sash ends', [(-.044,-.063,waist), (-.056,-.071,.52),
             (-.04,-.095,.39), (-.068-sway,-.11-flare,.225)], .009, belt)

    # One hand carries the lantern clear of the skirt. The others are
    # tucked in broad sleeves, reaching forward, or swinging mid-step.
    # The raised wrist leads the light. The shade swings behind it.
    reach = -.236 - .05*swing - .044*lift - extend
    wrist = .597 + .235*lift + .018*swing
    for side in (-1, 1):
        outward = side > 0 and (serving or kind in ('lady', 'merchant'))
        if outward or kind == 'jade' or (kind == 'scholar' and side < 0):
            a, b = (.201,reach+.028) if outward else (.042*side,-.152)
            h = wrist+.028 if outward else .604
            if serving and outward:
                a, b, h = .28-.10*lift, -.215, .585+.21*lift
            sleeve = [(h-.115,.063,.105,a,b,1.55), (h-.105,.065,.102,a,b+.036,1.5),
                      (.54+.08*lift,.066,.092,.14*side,-.07,1.08)]
            hand = a,b-.022,h-.024
            radii = .022,.036,.022
        else:
            a, b = .145*side, .05*side-.139*swing*side
            cuff = .45+.04*abs(swing)
            sleeve = [(cuff,.057,.069,a,b,0), (cuff+.04,.063,.075,a,b,0), (.57,.061,.07,a,b*.6,0)]
            hand = a,b-.021,cuff-.017
            radii = .02,.023,.038
        if salute:
            # Fold the loose sleeves inwards until the palm covers the fist.
            def fold(start, end):
                return tuple(u+(v-u)*salute for u,v in zip(start,end))
            sleeve = [fold(sleeve[0],(.622,.058,.105,.058*side,-.239,1.75)),
                      fold(sleeve[1],(.617,.062,.099,.082*side,-.203,1.65)),
                      fold(sleeve[2],(.584,.068,.085,.167*side,-.111,1.24))]
            hand = fold(hand,(.018*side,-.251-.012*side,.694))
        hand = pos(*hand)
        m.ell('Hand', hand, tuple(r*size for r in radii), skin)
        if serving and outward:
            serving_hand = hand
        drape('Cuff lining', sleeve[:2], trim)
        drape('Draped sleeve', sleeve[1:] + [(.622,.057,.06,.13*side,-.015,.34),
              (.728,.047,.059,.099*side), (.77,.03,.038,.08*side)], coat)

    drape('Neck', [(.765,.032,.029), (.86,.032,.033,0,-.009)], skin)
    drape('Face', [(.815,.02,.025,0,-.026), (.837,.042,.049,0,-.019),
          (.87,.052,.062,0,-.012), (.909,.048,.056,0,-.007), (.93,.036,.044)], skin)
    m.ell('Nose', pos(0,-.073,.86), (.007*size,.01*size,.012*size), skin)
    drape('Swept hair', [(.823,.035,.029,0,.026), (.873,.056,.052,0,.011),
          (.898,.055,.069,0,-.006), (.934,.047,.053,0,.003), (.952,.029,.036)], ink)
    if woman:
        m.ell('Coiled bun', pos(0,.031,.961), (.041*size,.042*size,.039*size), ink)
        line('Hairpin', [(-.06,.013,.943), (.071,.022,.968)], .004, gold)
        m.ell('Blossom', pos(.043,.013,.956), (.016*size,)*3, belt)
    else:
        brim = .056 if vendor else .049
        drape('Cap', [(.907,.06,.071), (.928,.062,.068),
              (.987,brim,.055,0,.014), (1,brim*.85,.044,0,.014)], ink)
        if vendor:
            line('Head wrap', [(-.052,-.029,.92), (0,-.076,.928),
                 (.052,-.029,.92)], .011, belt)

    if serving:
        return serving_hand
    if kind == 'lady' or lantern:
        # The handle follows the bent arm, the pendant still hangs vertically.
        suspended = True
        if bow:
            reach, wrist = bend(reach,wrist)
        angle = .29*sin(phase-.83) if walking else 0
        def hanging(length):
            return (.201, reach+length*sin(angle), wrist-length*cos(angle))
        line('Lamp hanger', [hanging(0), hanging(.084)], .006, gold)
        line('Lamp fittings', [hanging(.08), hanging(.25)], .047, gold)
        drape('Paper lantern', [(h,r,r,a,b,angle) for length,r in (
            (.092,.042),(.114,.071),(.166,.082),(.219,.071),(.236,.042)
        ) for a,b,h in [hanging(length)]], m.mat('#ff962e', glow=4.5))
        line('Silk tassel', [hanging(.25), hanging(.32)], .011, coat)
