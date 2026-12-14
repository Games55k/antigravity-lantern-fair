# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1"]
# ///
"""《桥上月》 · 16 bars in D, 96 bpm. Run with uv run film/score.py.

An original score for the Lantern Fair film. All instruments, foley and
the room impulse response are synthesized here, without any samples.
"""
from pathlib import Path
import wave

import numpy as np
from scipy import signal, ndimage

SR, BEAT, SECONDS = 48_000, 60 / 96, 40
TAU = np.pi * 2
rng = np.random.default_rng(20270206)
dry = np.zeros((SECONDS * SR, 2))
room = np.zeros_like(dry)
echo = np.zeros_like(dry)


def clock(duration):
    return np.arange(round(SR * duration)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def ramp(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def air(t, low, high):
    bp = signal.butter(2, [low, high], 'bandpass', fs=SR, output='sos')
    return signal.sosfilt(bp, rng.standard_normal(len(t))) * np.sqrt(SR / (2*(high-low)))


def play(beat, samples, level, pan=0., send=.38, delay=0.):
    onset = round(beat * BEAT * SR)
    start, end = max(0, onset), min(len(dry), onset + len(samples))
    if end <= start:
        return
    stereo = samples[start-onset:end-onset, None] * level * np.sqrt([.5-.5*pan, .5+.5*pan])
    dry[start:end] += stereo
    room[start:end] += stereo * send
    echo[start:end] += stereo * delay


def zheng(beat, note, amp=1., pan=-.23, damp=1., bend=0.):
    """Dispersive strings. Pick position cancels some partials at each attack."""
    f = hz(note)
    t = clock(min(3.7, 3.9 * damp))
    position = rng.uniform(.135, .235)
    lift = bend * (ramp((t-.12)/.135) - .12*ramp((t-.32)/.18))
    vibrato = .085 * np.sin(TAU*5.4*t) * ramp((t-.21)/.36)
    phase = TAU*f * (t + .00022*(1-np.exp(-90*t)) +
                     np.cumsum(2**((lift+vibrato)/12)-1)/SR)
    y = np.zeros_like(t)
    for k in range(1, min(29, int(14500/f))):
        strength = np.sin(k*np.pi*position) / (k**1.27 * np.sin(np.pi*position))
        time = damp * (1.35 / (1 + .26*k + .012*k*k)) * (360/f)**.21
        partial = phase*k*np.sqrt(1+.000056*k*k)
        y += strength * np.sin(partial) * np.exp(-t/time)
    y += .21 * air(t, 1000, 7600) * np.exp(-132*t)
    y *= ramp(t/.0017) * ramp((t[-1]-t)/.19)
    play(beat, y, .101*amp, pan, .51, .129)


def xiao(beat, note, length, amp=1., scoop=-.52, accent=False):
    """Bamboo wind. A fingered grace note, tongue attack, and breath deltas."""
    span = length*BEAT
    t = clock(span + .105)
    attack = min(.092, .27*span)
    breath = np.interp(t, t[::1000], rng.normal(0, .018, len(t[::1000])))
    vibrato = np.sin(TAU*rng.uniform(4.8, 5.8)*t + .9*np.sin(7*t))
    pitch = scoop * np.exp(-t/.037) + breath + .135*vibrato*ramp((t-.12)/.28)
    if accent:
        pitch += 2.1 * (ramp((t-.072)/.016) - ramp((t-.111)/.022))
    pitch -= .27*ramp((t-span+.06)/.16)
    theta = TAU*hz(note)*np.cumsum(2**(pitch/12))/SR
    pressure = (1+.055*vibrato + breath*3) * (1-.24*ramp((t-.19)/.75))
    level = pressure * ramp(t/attack) * ramp((span+.104-t)/min(.22,.6*span))
    y = np.sin(theta)
    for k, gain in enumerate([.24, .17, .071, .057, .028, .018, .017], 2):
        y += gain*level*np.sin(k*theta + .6*k)
    y += (.061 + .206*np.exp(-32*t)) * air(t, 1150, 6800)
    y += .042*air(t, hz(note)*.96, hz(note)*1.065)
    play(beat-.034, y*level, .193*amp, .085, .46, .128)


def bell(beat, note, amp=1., pan=.3):
    t = clock(3.1)
    y = sum(a*np.sin(TAU*r*hz(note)*t) * np.exp(-t/d) for r, a, d in [
        (.501, .23, .43), (1, .77, .78), (1.0024, .26, .69),
        (2.01, .23, .56), (2.73, .13, .35), (4.14, .061, .15), (6.8, .041, .09)])
    play(beat, y * ramp(t/.003) * ramp((3.1-t)/.32), .134*amp, pan, .74, .22)


def strings(beat, note, length, amp, pan):
    """Build bowed timbres on a periodic table, then play slightly detuned desks."""
    f = hz(note)
    bass = note < 42
    t = clock(length*BEAT + .62)
    wavephase = np.linspace(0, TAU, 2049)
    table = np.zeros_like(wavephase)
    for k in range(1, min(53, int(11000/f))):
        body = .82 + .49*np.exp(-((f*k-485)/160)**2)
        tilt = (1+(f*k/(810 if bass else 1410))**2)**-.69
        table += body * tilt * np.sin(k*wavephase+rng.uniform(-.44,.44)) / (k**1.26)
    env = ramp(t/(.29 if bass else .56)) * ramp((t[-1]-t)/.86)
    for i in (-1, 1):
        drift = np.interp(t, t[::3300], rng.uniform(-.0023, .0023, len(t[::3300])))
        drift += .002*np.sin(TAU*rng.uniform(4.45, 5.65)*t)
        phase = np.cumsum((1 + drift + i*(.0017 if bass else .004))*f/SR)
        y = np.interp((phase+rng.random()) % 1., wavephase/TAU, table)
        y += .016*air(t, 650, 4200)
        y *= env*(.86+.14*np.sin(TAU*.71*t + rng.uniform(0, TAU)))
        play(beat-.22, y, amp*(.129 if bass else .046),
             i*(.08 if bass else .45)+pan, .16 if bass else .51)


def drum(beat, amp, head=66, pan=0.):
    t = clock(1.65)
    pitch = t + .0051*(1-np.exp(-85*t)) + .004*(1-np.exp(-11*t))
    y = sum(a*np.sin(TAU*head*r*pitch)*np.exp(-t/d) for r, a, d in [
        (1, 1., .32), (1.48, .51, .19), (2.05, .33, .16), (3.34,.26,.078), (5.4,.12,.054)])
    y += .44*air(t, 180, 1650)*np.exp(-47*t)
    play(beat, y*ramp(t/.0024)*ramp((1.65-t)/.3), .33*amp, pan, .31)


def tap(beat, amp, high=False):
    t = clock(.29)
    f = (875 if high else 583) * rng.uniform(.96,1.035)
    y = np.sin(TAU*f*t)*np.exp(-t/.046) + .48*np.sin(TAU*f*2.37*t)*np.exp(-t/.028)
    y += .7*air(t, 900, 5200)*np.exp(-95*t)
    play(beat, y*ramp(t/.0007)*ramp((.29-t)/.05), .106*amp, .39 if high else -.27, .54)


def sweep(beat, rise, fall, amp, band):
    t = clock(rise + fall)
    env = ramp(t/rise)**3 * np.exp(-np.maximum(t-rise, 0)*5.2/fall) * ramp((t[-1]-t)/.06)
    for pos in (-.85, .85):
        play(beat-rise/BEAT, air(t, *band)*env, amp, pos, .47)


def score():
    # The bass moves independently from the upper voices. Hold back on the
    # first lantern, then open the strings to full width at the sparks cue.
    chords = [
        (38, (57,62,66,76), .38), (31, (50,59,64,69), .57),
        (38, (54,57,64,69), .69), (40, (55,59,62,66), .59),
        (35, (50,55,62,69), .68), (35, (54,57,62,66), .81),
        (30, (49,57,61,64), .73), (31, (50,59,62,69), .81),
        (40, (55,59,62,66), .68), (33, (52,57,62,71), .92),
        (31, (50,55,59,66,69), 1.18), (33, (52,57,59,61,69), 1.08),
        (38, (54,57,62,64), .74), (35, (54,57,62,66), .69),
        (33, (52,55,62,69), .68), (38, (50,57,64,66), .63)
    ]
    for i, (root, upper, amp) in enumerate(chords):
        at = 4*i
        strings(at, root, 3.85, amp, 0.)
        for index, note in enumerate(upper):
            strings(at, note, 3.92, amp*(1-.05*index), (.35, -.34, .21, -.23, .03)[index])
        zheng(at, root+12, .86*amp, -.05, 1.09)
        if 2 <= i <= 14:
            # A second, muted plucked line follows the steps through the street.
            taps = (0, 2, 1, 3, 2, 0, 1) if i%2 else (1, 2, 0, 3, 1, 2, 0)
            for j, index in enumerate(taps):
                when = at + .5*(j+1) + rng.uniform(-.009,.011)
                if 39 < when < 40 or 58.8 < when < 60:
                    continue
                zheng(when, upper[index], (.37 if j%2 else .49)*amp, .32, .41)

    # Prologue, two bars answered by the wind's pickup.
    for at, pitch, strength in [
        (.11,50,.79),(.19,57,.74),(.27,62,.96),(1.51,66,.8),(2.47,71,.72),
        (3.04,69,.93),(4,59,1.),(4.49,62,.83),(5,64,.98),
        (6.5,69,.75),(6.92,71,.66),(7.18,74,.61)]:
        zheng(at, pitch, strength, -.25, .92, 2 if at==5 else 0)
    bell(.29, 86, .97)
    bell(4.03, 83, .61, -.42)
    bell(7.2, 86, .38)

    # D gong pentatonic melody with passing C-sharps. Each entry gives
    # (beat, MIDI note, beats held). Short gaps make room for inhalation.
    tune = [
        (7.50, 64, .42),
        (8, 66, .89), (9, 69, .45), (9.5, 71, 1.03), (10.49, 69, .39), (11, 66, .79),
        (12, 64, 1.41), (13.54, 62, .42), (14, 64, .43), (14.51, 66, .77),
        (15.54, 69, .41), (16, 71, .89), (17, 74, .43), (17.49, 76, 1.02),
        (18.5, 74, .42), (19, 71, .74),
        (20, 74, 1.38), (21.5, 71, .49), (22, 69, .43), (22.52, 71, .43), (23, 66, .69),
        (24, 69, 1.4), (25.5, 66, .49), (26, 64, .83), (27, 61, .43), (27.51, 59, .38),
        (28, 62, .8), (29, 64, .45), (29.5, 66, .92), (30.5, 69, .45), (31, 71, .77),
        (32, 69, .87), (33, 66, .42), (33.5, 64, 1.43),
        (35.48, 62, .42), (36, 64, .87), (37, 66, .4), (37.5, 69, .75), (38.27, 71, .95),
        (40, 74, 1.46), (41.5, 76, .43), (42, 78, 1.52), (43.5, 76, .4),
        (44, 76, .74), (44.74, 74, .24), (45, 71, .47), (45.5, 69, 1.35),
        (47, 71, .42), (47.53, 73, .43),
        (48, 74, 1.25), (49.49, 69, .45), (50, 66, .9), (51, 64, .64),
        (52, 66, .94), (53, 69, .44), (53.5, 71, 1.33), (55, 69, .76),
        (56, 66, .95), (57, 64, .42), (57.52, 62, .39), (58, 64, .96),
        (59.52, 69, .41), (60, 62, 1.73)
    ]
    for at, note, length in tune:
        strength = (1.06 if 40<=at<48 else .9) * (.73 if length<.55 else .96)
        xiao(at, note, length, strength,
             -1.7 if at in (8,16,20,32,40,48) else rng.uniform(-.53,.21),
             at in (9.5,17.49,24,29.5,42,53.5))
        if at % 1 == 0 or at in (9.5, 17.49, 21.5, 25.5, 29.5, 37.5, 53.5):
            zheng(at+.017, note-12 if 40<=at<48 else note, strength*.72,
                  -.29, .74, 1.92 if at in (14,29,37) else 0)

    # Plucked ornaments leading over the bridge and into the sparks.
    for stop, run in [
        (8, [50,54,57,62,66]), (20, [54,59,62,66,69,71]),
        (28,[71,69,66,64,62]), (40, [45,52,57,59,62,64,69,71,74]),
        (48,[57,62,64,66,69,74]), (60,[50,57,62,66,69,74])]:
        for i, note in enumerate(run):
            zheng(stop - (len(run)-i)**1.16 * .066, note, .29+.059*i, -.45, .71)
    for beat, note in [(8,78), (12,76), (16,83), (20,86), (24,81), (28,74),
                       (32,81), (36,76), (40,86), (42,90), (44,88), (48,86),
                       (53.5,83), (56,78), (60,86), (60.14,81)]:
        bell(beat, note, .71 if beat in (40,48,60) else .42, rng.uniform(-.55,.55))

    # Steady footsteps with shifting accents; the percussion drops out on
    # the return to the actual interface.
    for at, amp in [(0,.38),(8,.54),(12,.44),(16,.55),(20,.78),(24,.72),
                    (28,.76),(32,.6),(36,.74),(40,1.13),(44,.96),(48,.59),
                    (52,.49),(56,.48),(60,.63)]:
        drum(at, amp)
        if 8 <= at < 48:
            drum(at+1.52, amp*.48, 115, -.22)
            drum(at+2, amp*.78, 82, .14)
            if at >= 20:
                drum(at+3.52, amp*.5, 116, -.22)
    for i in range(8,58):
        if i%4 in (1,3):
            tap(i+.01, .74 if i<48 else .46, i%4==3)
        if 20<=i<48 and i%4 in (0,3):
            tap(i+.52, .39, True)
        for j in (0.,.51):
            t = clock(.16)
            y = air(t, 4300, 11200)*ramp(t/.015)*np.exp(-t/.031)
            play(i+j, y, (.017 if j else .009)*(.65 if i>=48 else 1.), -.46, .26)
    for i in range(8):
        drum(38+i*.25, .14+.055*i, 156-7*i, (-1)**i*.2)

    # Air, paper crackles and particles. Impacts align to picture cuts.
    for at in (8,20,32,40,48,60):
        sweep(at, 1.13, 1.4, .038 if at==40 else .018, (400, 6100))
        sweep(at, .57, 1.2, .073 if at==40 else .037, (48, 246))
    for i in range(12):
        at = 37.6 + i*.165 + rng.uniform(-.032,.032)
        sweep(at, .003, .17, rng.uniform(.03,.062), (710,7900))
    for at in (40, 42, 44, 46.5):
        sweep(at, .05, 1.7, .024, (1750, 13500))
        for _ in range(25):
            t = clock(.08)
            y = air(t, 3700, 14000)*ramp(t/.0009)*np.exp(-142*t)
            play(at+rng.uniform(.05,1.63), y, rng.uniform(.016,.053), rng.uniform(-.9,.9), .67)
    for i in range(5):
        zheng(60+.084*i, (50,57,62,66,74)[i], .79, .09, .89)


def master():
    # Cross-feed echoes into a small hall. High frequencies decay faster.
    for i, gain in enumerate((1., .52, .29), 1):
        offset = round(.75*BEAT*SR*i)
        direction = -1 if i % 2 else 1
        tail = echo[:-offset, ::direction] * gain
        dry[offset:] += tail
        room[offset:] += tail*.92
    t = clock(3.4)
    for side in (0, 1):
        ir = (air(t,180,4000)*np.exp(-2.53*t) + .67*air(t,3100,9700)*np.exp(-4.9*t))
        ir *= ramp((t-.025)/.046)
        ir /= np.linalg.norm(ir)
        for ms in (23,36,53,67,81):
            ir[round((ms+rng.uniform(-3.,3.))*SR/1000)] += rng.uniform(.13,.25)
        src = .76*room[:,side] + .24*room[:,1-side]
        dry[:,side] += .63*signal.fftconvolve(src, ir)[:len(src)]

    y = signal.sosfilt(signal.butter(2, 32, 'highpass', fs=SR, output='sos'), dry, axis=0)
    t = clock(SECONDS)
    y *= (ramp(t/.061)*ramp((SECONDS-t)/1.32))[:,None]
    rms = np.sqrt(np.maximum(ndimage.uniform_filter1d(np.mean(y*y, axis=1), int(SR*.35)), 1e-9))
    y *= (1.18/(1+(rms/.161)**3)**.15)[:,None]
    y = .891*np.tanh(y/.891)
    return y


if __name__ == '__main__':
    score()
    audio = master()
    path = Path(__file__).parent / 'out' / 'score.wav'
    path.parent.mkdir(exist_ok=True)
    with wave.open(str(path), 'wb') as output:
        output.setparams((2, 2, SR, 0, 'NONE', 'not compressed'))
        output.writeframes(np.rint(audio*32767).astype('<i2').tobytes())
    print(path, f'{len(audio)/SR:.3f}s, peak {20*np.log10(np.max(np.abs(audio))):.1f} dBFS')
