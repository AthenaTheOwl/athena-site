"""Original night freight cue. Eight bars, 96 BPM, 4/4, seed 17032027.

SPDX-License-Identifier: MIT
Source code under MIT. Rendered recording and composition under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). No samples, presets or inputs.
Run with Python and NumPy via write(path). The clock stays in beats until mixing.
"""

import wave

import numpy as np
from look import GRID


RATE = 48000
BEAT = 60 / GRID['bpm']
N = round(RATE * BEAT * GRID['beatsPerBar'] * GRID['bars'])
TAU = 2 * np.pi
SEED = 17032027


def hz(key):
    return 440 * 2 ** ((key - 69) / 12)


def timebase(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def rise(t, seconds):
    return np.sin(np.minimum(t / seconds, 1) * (np.pi / 2)) ** 2


def strike(t, attack, decay):
    return rise(t, attack) * np.exp(-t / decay) * rise(t[-1] - t, .02)


def write(path):
    """Write exactly 960000 stereo frames, signed 16-bit little-endian PCM."""
    rng = np.random.default_rng(SEED)
    space = np.zeros((2, N))
    close = np.zeros_like(space)
    drums = np.zeros_like(space)
    duck = np.ones(N)

    def put(bus, beat, sound, pan=0, gain=1):
        start = round(beat * BEAT * RATE)
        end = min(N, start + len(sound))
        if end <= start:
            return
        angle = (pan + 1) * np.pi / 4
        bus[0, start:end] += gain * np.cos(angle) * sound[:end - start]
        bus[1, start:end] += gain * np.sin(angle) * sound[:end - start]

    def grit(t, width):
        # A short moving average removes the abrasive top of each contact.
        noise = rng.standard_normal(len(t))
        return np.convolve(noise, np.hanning(width), 'same') / np.sqrt(width * .375)

    # Low voice, inner voicings and the arpeggiator's notes. A common C# stays
    # suspended through the transfer, changing from leading tone to major third.
    bars = (
        (38, (54, 57, 61, 64), (61, 69, 64, 66)),  # Dmaj9
        (30, (52, 57, 61, 68), (61, 64, 68, 69)),  # F#m9
        (38, (54, 57, 61, 64), (57, 64, 66, 73)),
        (28, (52, 56, 61, 66), (56, 61, 66, 71)),  # E6/9
        (35, (54, 57, 61, 62), (62, 69, 66, 73)),  # Bm9
        (28, (50, 57, 61, 66), (57, 66, 61, 69)),  # suspended E
        (33, (52, 56, 61, 71), (61, 68, 71, 76)),  # Amaj9
        (33, (52, 59, 61, 66), (59, 61, 66, 69)),  # A6/9
    )

    # Slow, breathing stereo reeds. Each side drifts at its own rate, with
    # independent attacks. Only the partials swell to full brightness.
    for i, (_, chord, _) in enumerate(bars):
        t = timebase(3.55)
        for j, key in enumerate(chord):
            for side in (-1, 1):
                a, b, c = rng.uniform(0, TAU, 3)
                env = rise(t, .19 + .13 * j + .08 * np.cos(b))
                env *= rise(t[-1] - t, 1.25) * (1 + .14 * np.sin(3.4 * t + c))
                x = TAU * hz(key) * (1 + side * .0022) * t + a
                x += .34 * np.sin((3 + .25 * j) * t + b)
                breath = .7 + .28 * np.sin(2.4 * t + a)
                wavelet = np.sin(x) + breath * (.33 * np.sin(2*x + c)
                         + .17 * np.sin(3*x) + .075 * np.sin(5*x + b))
                put(space, 4*i, env * wavelet, side * (.38 + .11*j), .063 - .006*j)

    def tine(beat, key, gain, pan, length=.40, echo=True):
        # A felt hammer followed by a gently beating pair of metal tongues.
        t = timebase(length * 6)
        x = TAU * hz(key) * t + .025 * np.sin(26*t)
        body = .68 * np.sin(x + .69*np.exp(-t/.083)*np.sin(2.01*x))
        body += .32 * np.sin(1.0029*x)
        body += .27 * np.sin(2.003*x) * np.exp(-t/.21)
        body += (.13*np.sin(3.98*x) + .11*np.sin(5.43*x)) * np.exp(-t/.046)
        y = body * strike(t, .004, length)
        put(space, beat, y, pan, gain)
        if echo:
            put(space, beat + .75, y, -.72*pan - .13, gain * .21)
            put(space, beat + 1.5, y, .72*pan + .13, gain * .095)

    # Opening call. A shorter, higher variation during departure, then the
    # same intervals an octave down on the far side. The last B falls to A.
    for beat, key, gain, length in (
        (.50, 73, .18, .44), (1.25, 76, .15, .30), (1.50, 71, .17, .60),
        (3.50, 69, .12, .30), (4.00, 68, .16, .63), (5.75, 64, .11, .30),
        (6.50, 73, .14, .42),
        (8.50, 73, .17, .37), (9.25, 76, .14, .25), (9.50, 78, .15, .55),
        (11.25, 76, .11, .27), (12, 71, .16, .60), (13.5, 68, .13, .37),
        (14.25, 66, .11, .32),
        (16.50, 61, .19, .47), (17.25, 64, .16, .29), (17.50, 59, .18, .53),
        (19.50, 57, .14, .36), (20, 66, .17, .64), (21.50, 69, .13, .35),
        (22.25, 71, .15, .50),
        (24, 73, .22, .74), (25.25, 76, .13, .32), (25.5, 71, .16, .62),
        (27.50, 68, .11, .36), (28, 69, .21, .73),
    ):
        tine(beat, key, gain, -.24 if beat < 16 else .22, length)

    # Pinned teeth, increasingly busy on the moving carriage.
    for i, (root, _, notes) in enumerate(bars):
        steps = (0, 3, 6, 10, 13) if i < 2 or i == 6 else (0, 2, 3, 6, 7, 9, 10, 13, 14)
        for j, step in enumerate(steps if i < 7 else (0, 3, 6)):
            k = (0, 2, 1, 3, 2, 0, 1, 3, 2)[j]
            tine(4*i + step/4 + .018, notes[k], .072 if j % 3 == 0 else .041,
                 .58*np.sin(j * 2.4 + i), .108, False)

        # Sub with enough octave and fifth to translate to small loudspeakers.
        line = ((0, 1.30, 0), (1.5, .57, 12), (2.5, .81, 0), (3.5, .42, 7))
        if i == 7:
            line = ((0, 2.35, 0),)
        for off, dur, interval in line:
            t = timebase(BEAT * dur + .095)
            x = TAU * hz(root + interval) * t + .16*(1 - np.exp(-t/.032))
            body = np.sin(x) + .33*np.sin(2*x) + .18*np.sin(3*x) + .065*np.sin(4*x)
            body *= rise(t, .017) * rise(t[-1] - t, .13) * (.74 + .26*np.exp(-t/.21))
            put(close, 4*i + off, body, gain=.275 if interval == 0 else .145)

    def kick(beat, gain):
        t = timebase(.55)
        x = TAU * (48*t + 3.75*(1 - np.exp(-t/.035)) + .48*(1 - np.exp(-t/.003)))
        y = np.sin(x) + .13 * np.sin(2*x) * np.exp(-t/.065)
        put(drums, beat, y * strike(t, .0019, .122), gain=gain)
        start = round(beat * BEAT * RATE)
        duck[start:start + len(t)] *= 1 - .64 * rise(t, .005) * np.exp(-t/.112)

    def contact(beat, pitch, gain, pan, size=1):
        # Impact, sprung arm and ring, with a very brief high-frequency edge.
        t = timebase(.36 * size)
        x = TAU * pitch * t
        hit = grit(t, 12)
        y = (.49*hit + .52*np.sin(5.31*x)) * strike(t, .0008, .007)
        y += (.77*np.sin(x) + .38*np.sin(2.37*x)) * strike(t, .001, .036*size)
        y += .21*np.sin(3.87*x) * strike(t, .002, .069*size)
        put(drums, beat, y, pan, gain)
        put(space, beat + .038, y, -pan, .22*gain)

    for i in range(8):
        start = i*4
        kicks = ((0, .58), (1.75, .31), (2.5, .46))
        if i in (2, 3, 4, 5):
            kicks = ((0, .58), (1.5, .38), (2, .46), (3.25, .36))
        if i == 7:
            kicks = ((0, .42),)
        for off, gain in kicks:
            kick(start + off, gain)
        if i == 7:
            break
        for off in (1, 3):
            contact(start + off + .012, 293, .16, .12)
            contact(start + off + .038, 502, .066, -.26)
            t = timebase(.25)
            brush = grit(t, 16)
            brush -= np.convolve(brush, np.ones(45)/45, 'same')
            put(drums, start + off, brush * strike(t, .004, .046), -.09, .052)
        for j in range(8):
            t = timebase(.16)
            edge = np.diff(grit(t, 9), prepend=0)
            y = edge * strike(t, .002, .026 if j % 2 else .012)
            if j % 2:
                y += .064*np.sin(TAU*3141*t)*strike(t, .001, .03)
            put(drums, start + j*.5 + rng.uniform(0, .015), y, .48*(-1)**j,
                (.114 if j % 2 else .048) * (.64 if i < 2 else 1))

    # Two jaws latch at departure, a travelling set of rollers crosses the
    # stereo field, then a deeper, slower locking stamp at the receiver.
    for beat, pitch, pan in ((8, 436, -.65), (16, 362, .62), (24, 219, .28)):
        contact(beat, pitch, .32, pan, 1.18)
        contact(beat + .066, .62*pitch, .27, pan * .81, 1.39)
        contact(beat + .21, 1.84*pitch, .09, pan * .78, .72)
        t = timebase(.39)
        catch = grit(t, 18) - grit(t, 43)
        catch *= strike(t, .002, .014) + .22*strike(t, .036, .079)
        put(drums, beat + .066, catch, pan, .12)
    for j in range(64):
        if j % 4 in (1, 3) or j % 8 == 6:
            pos = j / 64
            contact(8 + j/4 + .014, (633, 881, 546)[j % 3],
                    .05 + .036*np.sin(np.pi*pos), 1.55*pos-.79, .49)

    # Electric traction climbs into tune and coasts down into the stamp.
    t = timebase(16*BEAT)
    speed = rise(t, 2.05) * rise(t[-1] - t, 1.59)
    shaft = TAU * np.cumsum(55 + 55*speed + .3*np.sin(4*t)) / RATE
    motor = np.sin(shaft) + .55*np.sin(3*shaft) + .24*np.sin(6*shaft)
    motor += .42*grit(t, 167)
    # Wheel joints produce little bursts of friction every half beat.
    rasp = grit(t, 28)
    rasp -= np.convolve(rasp, np.ones(57)/57, 'same')
    motor += .86 * rasp * (.5 + .5*np.sin(TAU * t * 2/BEAT))**4
    motor *= speed * (.032 + .010*np.cos(TAU * t * 4/BEAT))
    travel = slice(round(8*BEAT*RATE), round(24*BEAT*RATE))
    close[0, travel] += motor * np.cos(.21 + .114*t)
    close[1, travel] += motor * np.sin(.21 + .114*t)

    # Brief inhale before the countershot and a high, sympathetic ring at seal.
    t = timebase(.86)
    swell = strike(t, .003, .19) * (np.sin(TAU * hz(71) * t) + .23*grit(t, 38))
    put(space, 16 - .86/BEAT, swell[::-1], .51, .093)
    tine(24.066, 81, .086, -.34, .95, False)

    # Independent diffuse reflections from one shared send, with no continuous
    # hiss. The impulse responses roll off bass and treble before convolution.
    t = timebase(1.8)
    fft_size = 1 << (N + len(t) - 2).bit_length()
    send = np.fft.rfft(.5 * (space[0] + space[1]), fft_size)
    for channel in space:
        ir = grit(t, 20)
        ir -= np.convolve(ir, np.ones(175)/175, 'same')
        ir *= np.exp(-t/.31) * rise(t, .057) * rise(t[-1] - t, .2)
        ir /= np.sqrt(ir @ ir)
        channel += .123 * np.fft.irfft(send * np.fft.rfft(ir, fft_size), fft_size)[:N]

    mix = drums + (space + close) * duck
    mix[:, -2*RATE:] *= rise(timebase(2)[::-1], 1.85)
    mix = np.tanh(1.68*mix)
    mix *= .84 / np.max(np.abs(mix))
    pcm = np.rint(mix.T * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as out:
        out.setparams((2, 2, RATE, N, 'NONE', 'not compressed'))
        out.writeframes(pcm.tobytes())
