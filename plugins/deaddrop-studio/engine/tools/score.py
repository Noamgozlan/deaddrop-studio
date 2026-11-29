# An ORIGINAL score for a film, driven only by data.json (MUSIC situations, REVEAL times, DUR). Own synthesis only: the renderer's
# sample player with its CC0 orchestral library when that is installed (setup.mjs --samples), else tools/minisynth.py. Deterministic.
# The character follows skills/documentary-studio/references/voice-and-sound.md section 3: a cue per situation, operation and action
# stretches as an action thriller (driving ostinato, pulses, percussion, low brass hits, risers), sad colours only where innocents die,
# a continuous bed plus a melodic line, and at a reveal a riser, about half a second of silence, then a hit. Key: E minor.
#
#   python tools/score.py <film> [--synth]   out/score.wav + out/score_<stem>.wav (bed, pulse, perc, line, hits), 48 kHz stereo, exactly DUR
#
#   dread      mystery: a low drone, a far high tone, a slow heartbeat on the timpani, a three-note harp figure that asks (E B G)
#   pulse      the watch: a low pulse every 1.25 s, a pad, a dry pizzicato ticking figure at 104 bpm
#   operation  the action: 120 bpm, a string ostinato in sixteenths, an octave bass, toms and a big drum, low brass stabs every two
#              bars, a tremolo that climbs, and a long violin melody on top; it builds over the section
#   fallout    loss (use only where innocents or your own side die): a dark pad, the figure low and slow
#   coda       the end: the figure resolved (E B E) over an E major pad
#   none       silence
# Each section is rendered on its own and cut at its end (5 ms in, 50 ms out). Reveals (data.json REVEAL, from shots with "hit") live
# in the 'hits' stem: a riser, 0.5 s where every stem is silent, then the hit.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config as CFG
import minisynth
import soundfile as sf
import json, time
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000
INSTR = ['contrabass', 'cellos', 'violas', 'violins', 'violins_trem', 'cellos_pizz', 'violins_pizz', 'harp', 'timpani', 'gran_cassa', 'toms', 'horn', 'horn_stac', 'trombone_stac']
def _sampler():
    """the renderer's sample player, only when its sample library is present and every instrument of this score loads"""
    if '--synth' in sys.argv: return None
    if not os.path.exists(os.path.join(CFG.LEMO_DIR, 'core', 'audio', 'instruments', 'index.json')): return None
    try:
        sys.path.insert(0, CFG.LEMO_DIR); from core.audio import sampler as S0
        for nm in INSTR: S0.load(nm)
        return S0
    except Exception as e:
        print(f'score: sample library not usable ({str(e)[:80]}); using the built-in synth'); return None
S = _sampler() or minisynth
print('score: instruments from', 'the sample library (CC0)' if S is not minisynth else 'tools/minisynth.py (built-in synth)')

ARGV = [a for a in sys.argv[1:] if not a.startswith('--')]
if not ARGV: sys.exit('usage: python tools/score.py <film dir> [--synth]')
F = os.path.abspath(ARGV[0]).replace('\\', '/')
D = json.load(open(f'{F}/data.json', encoding='utf-8')); DUR = float(D['DUR']); N = int(round(DUR * SR))
REVEAL = [float(x) for x in D.get('REVEAL', [])]
SECS, cur = [], 0.0                                     # contiguous sections covering 0..DUR
for m in sorted(D.get('MUSIC', []), key=lambda m: m['a']):
    a, b = max(cur, float(m['a'])), min(DUR, float(m['b']))
    if a > cur + 1e-3: SECS.append((cur, a, 'none'))
    if b > a + 1e-3: SECS.append((a, b, m.get('mood', 'none'))); cur = b
if cur < DUR - 1e-3: SECS.append((cur, DUR, 'none'))

STEMS = ['bed', 'pulse', 'perc', 'line', 'hits']
ROOMS = {'bed': (.6, .24), 'pulse': (.35, .1), 'perc': (.45, .14), 'line': (.55, .22), 'hits': (.7, .25)}
STEM_G = {'bed': 1.0, 'pulse': 1.0, 'perc': 0.9, 'line': 0.9, 'hits': 1.0}
rng = np.random.default_rng(2026); S.seed(20261127)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR / 2 - 200) / (SR / 2), 'low', output='sos'), x, axis=0).astype(np.float32)
def noise(n): return rng.standard_normal(n).astype(np.float32)
def noise_sweep(d, f0=300, f1=9000, curve=2.0):
    n = int(d * SR); u = np.arange(n) / SR / d; x = noise(n); fc = f0 * (f1 / f0) ** u; y = np.zeros(n, np.float32)
    for fb in [200, 400, 800, 1600, 3200, 6400, 12000]:
        w = np.exp(-0.5 * (np.log2(fc / fb) / 0.55) ** 2).astype(np.float32)
        y += sosfilt(butter(2, [fb / 1.5 / (SR / 2), min(fb * 1.5, 22000) / (SR / 2)], 'band', output='sos'), x).astype(np.float32) * w
    return y * u ** curve
def sub_hit(f0=80, f1=28, dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / 0.09)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur * 0.35)) * np.minimum(1, t / 0.002); y[:int(0.01 * SR)] += 0.3 * lp(noise(int(0.01 * SR)), 3000)
    return np.tanh(1.4 * y).astype(np.float32)

class Span:
    def __init__(s, n): s.n = n; s.b = {k: np.zeros((n, 2), np.float32) for k in STEMS}; s.evs = []
    def put(s, stem, x, u, g=1.0):
        if x.ndim == 1: x = np.stack([x, x], 1)
        i = int(round(u * SR)); j = max(0, -i); i = max(0, i); m = min(s.n - i, len(x) - j)
        if m > 0: s.b[stem][i:i + m] += x[j:j + m] * g
    def ev(s, stem, u, inst, pitch, dur, vel, pan=0.0, gain=1.0, **kw):
        if 0 <= u < s.n / SR: s.evs.append((stem, dict(t=u, inst=inst, pitch=pitch, dur=max(0.04, float(dur)), vel=float(min(1, max(0.02, vel))), pan=pan, gain=gain, **kw)))
    def finish(s):
        for k in STEMS:
            e = [d for st, d in s.evs if st == k]
            if e: x = S.render(e, dur=s.n / SR + 3, master=False); m = min(s.n, len(x)); s.b[k][:m] += x[:m]
            if np.abs(s.b[k]).max() > 0:
                x = S.room(s.b[k], size=ROOMS[k][0], mix=ROOMS[k][1]).astype(np.float32); s.b[k] = np.pad(x, ((0, max(0, s.n - len(x))), (0, 0)))[:s.n]
        return s.b

# ---------------------------------------------------------------- the cues (u = seconds from the section start, L = its length)
def figure(B, t, g=1.0, low=False, res=False, stem='line'):     # three notes that ask (E B G); resolved (E B E)
    ns = (['E2', 'B2', 'G3'] if low else ['E3', 'B3', 'E4' if res else 'G4'])
    for i, p in enumerate(ns): B.ev(stem, t + i * 0.6, 'harp', p, 3.4, 0.5, -0.15 + i * 0.15, 0.9 * g)
def long_strings(B, stem, a, b, notes, vel=0.22, g=0.5, every=8.0):
    t = a
    while t < b - 0.3:
        d = min(every + 0.6, b - t + 0.4)
        for i, p in enumerate(notes): B.ev(stem, t + i * 0.05, ['contrabass', 'cellos', 'violas', 'violins'][min(i, 3)] if len(notes) > 1 else 'cellos', p, d, vel, (i - 1) * 0.25, g, attack=0.8)
        t += every
def dread(B, L):
    long_strings(B, 'bed', 0, L, ['E1', 'E2'], 0.28, 0.6)
    if L > 2.5: B.ev('bed', 1.5, 'violins', 'B5', L - 1.5, 0.1, 0.25, 0.3, attack=1.5)
    for i, t in enumerate(np.arange(0.2, L - 0.3, 2.5)): B.ev('pulse', t, 'timpani', 'E2', 1.0, 0.16 + 0.04 * (i % 2 == 0), 0.0, 0.55); B.ev('pulse', t, 'contrabass', 'E1', 0.6, 0.3, 0.0, 0.6)
    for t in np.arange(0.3, L - 1.5, 8.0): figure(B, t, 0.9)
def pulse(B, L):
    long_strings(B, 'bed', 0, L, ['E2', 'B2', 'G3'], 0.18, 0.5)
    for n, t in enumerate(np.arange(0, L - 0.1, 1.25)): B.ev('pulse', t, 'contrabass', 'E1', 0.7, 0.38, 0.0, 0.9); B.ev('perc', t, 'timpani', 'E2', 0.8, 0.13 + 0.05 * (n % 2 == 0), 0.0, 0.45)
    step = 60 / 104 / 2; notes = ['E4', 'B3', 'G4', 'B3']
    for n, t in enumerate(np.arange(0, L - 0.05, step)): B.ev('line', t, 'violins_pizz' if n % 2 else 'cellos_pizz', notes[n % 4], 0.25, 0.3 * (1.0 if n % 4 == 0 else 0.65), 0.2 * (-1) ** n, 0.55)
    for t in np.arange(1.0, L - 2.0, 10.0): figure(B, t, 0.6)
def operation(B, L):
    beat = 0.5; s16 = beat / 4; bar = 4 * beat
    OST = ['E3', 'E3', 'G3', 'E3', 'B3', 'E3', 'A3', 'E3', 'E3', 'E3', 'G3', 'E3', 'C4', 'B3', 'A3', 'G3']
    MEL = [('E5', 4), ('G5', 2), ('F#5', 2), ('E5', 4), ('B4', 4), ('C5', 4), ('B4', 2), ('A4', 2), ('B4', 8)]
    for k in range(int(L / bar) + 1):
        t0 = k * bar; p = min(1.0, t0 / max(L, 1e-3))
        for j in range(16):
            t = t0 + j * s16
            if t >= L: break
            acc = 1.0 if j % 4 == 0 else 0.7
            B.ev('pulse', t, 'cellos', OST[j], s16 * 0.9, (0.34 + 0.25 * p) * acc, -0.2, 0.75)
            if p > 0.35: B.ev('pulse', t, 'violas', OST[j][:-1] + str(int(OST[j][-1]) + 1), s16 * 0.9, (0.25 + 0.2 * p) * acc, 0.25, 0.5)
            if j % 2 == 0: B.ev('pulse', t, 'contrabass', 'E1' if j % 4 == 0 else 'E2', s16 * 1.6, 0.42, 0.0, 0.8)
        for b_ in (0, 1.5):                                                       # the drums: 1 ... and-of-2, the big drum on the bar
            B.ev('perc', t0 + b_ * beat, 'toms', 'low_mallet', 0.6, 0.55 + 0.3 * p, -0.1, 0.8)
        B.ev('perc', t0, 'gran_cassa', 'hit', 1.2, 0.5 + 0.3 * p, 0.0, 0.7); B.ev('perc', t0 + 3 * beat, 'timpani', 'E2', 0.8, 0.3 + 0.3 * p, 0.0, 0.6)
        if k % 4 == 3:
            for j in range(4): B.ev('perc', t0 + 3 * beat + j * s16, 'toms', 'high_mallet', 0.3, 0.4 + 0.12 * j, 0.15, 0.6)
        if k % 2 == 0:                                                            # the low brass stab
            for p_ in ('E2', 'B2'): B.ev('hits', t0, 'horn_stac', p_, 0.4, 0.6 + 0.3 * p, 0.0, 0.7)
            B.ev('hits', t0, 'trombone_stac', 'E2', 0.4, 0.55 + 0.3 * p, 0.1, 0.6)
        if p > 0.45 and k % 4 == 0: B.ev('bed', t0, 'violins_trem', ['B4', 'C5', 'D5', 'E5'][min(3, int((p - 0.45) * 8))], bar * 4, 0.18 + 0.2 * p, 0.2, 0.45, attack=0.4)
    t = 0.0                                                                       # the melody: long violin notes over the ostinato
    for i in range(64):
        n_, beats = MEL[i % len(MEL)]
        if t >= L - 0.3: break
        B.ev('line', t, 'violins', n_, min(beats * beat, L - t), 0.3, 0.15, 0.5, attack=0.15); t += beats * beat
def fallout(B, L):
    long_strings(B, 'bed', 0, L, ['E2', 'B2', 'G3', 'D4'], 0.16, 0.5)
    for t in np.arange(0.4, L - 2.0, 7.0): figure(B, t, 0.7, low=True)
def coda(B, L):
    long_strings(B, 'bed', 0, L, ['E2', 'B2', 'G#3', 'B3'], 0.2, 0.55, every=max(4.0, L))
    B.ev('pulse', 0.02, 'timpani', 'E2', 2.0, 0.3, 0.0, 0.6); figure(B, 0.4, 1.0, res=True)
MOODS = {'dread': dread, 'pulse': pulse, 'operation': operation, 'fallout': fallout, 'coda': coda}
MOOD_G = {'dread': 1.15, 'pulse': 1.0, 'operation': 0.8, 'fallout': 1.0, 'coda': 1.05}

# ---------------------------------------------------------------- render
t_start = time.time(); OUT = {k: np.zeros((N, 2), np.float32) for k in STEMS}
for i, (a, b, mood) in enumerate(SECS):
    if mood not in MOODS: continue
    rng = np.random.default_rng(2026 + i); S.seed(20261127 + i)
    n = int(round((b - a) * SR)); B = Span(n); MOODS[mood](B, n / SR)
    for k, x in B.finish().items():
        x *= MOOD_G[mood]; fi, fo = min(n, int(0.005 * SR)), min(n, int(0.05 * SR))
        if fi: x[:fi] *= np.linspace(0, 1, fi)[:, None]
        if fo: x[-fo:] *= np.linspace(1, 0, fo)[:, None]
        i0 = int(round(a * SR)); m = min(N - i0, n); OUT[k][i0:i0 + m] += x[:m]
# the reveals: a riser that ends 0.5 s before the reveal, every stem silent for that half second, then the hit
rng = np.random.default_rng(7); S.seed(20261128)
G = Span(N)
for t in REVEAL:
    d = min(2.2, max(0.0, t - 0.6))
    if d > 0.4: G.put('hits', noise_sweep(d, 300, 9000, 2.0), t - 0.5 - d, 0.45); G.ev('hits', t - 0.5 - d, 'violins_trem', 'E5', d, 0.35, 0.2, 0.5, attack=d * 0.8)
    G.put('hits', sub_hit(80, 28, 2.2), t, 1.0); G.ev('hits', t, 'gran_cassa', 'hit', 2.0, 0.9, 0.0, 0.9); G.ev('hits', t, 'timpani', 'E2', 2.5, 0.7, 0.0, 0.8)
    for p_ in ('E2', 'B1'): G.ev('hits', t, 'horn', p_, 1.6, 0.7, 0.0, 0.6)
for k, x in G.finish().items(): OUT[k] += x
for t in REVEAL:
    a0, a1 = int(max(0, t - 0.5) * SR), int(t * SR); r = int(0.03 * SR)
    for k in STEMS:
        y = OUT[k]; y[a0:a0 + r] *= np.linspace(1, 0, min(r, len(y) - a0))[:, None]; y[a0 + r:a1] = 0
fi = min(N, int(0.06 * SR)); ramp = np.ones(N, np.float32); tt = np.arange(N) / SR; m_ = tt > DUR - 2.2
ramp[m_] = np.clip((DUR - tt[m_]) / 2.2, 0, 1) ** 1.6
for k in STEMS: OUT[k][:fi] *= np.linspace(0, 1, fi)[:, None]; OUT[k] *= ramp[:, None]; OUT[k] *= STEM_G[k]
tot = sum(OUT[k] for k in STEMS); sc = 0.7 / max(1e-9, float(np.abs(tot).max()))
os.makedirs(f'{F}/out', exist_ok=True)
for k in STEMS: sf.write(f'{F}/out/score_{k}.wav', OUT[k] * sc, SR, subtype='FLOAT')
sf.write(f'{F}/out/score.wav', tot * sc, SR, subtype='FLOAT')
print(f'score: {len(SECS)} sections ({", ".join(f"{m}:{b - a:.1f}s" for a, b, m in SECS)}) | {len(REVEAL)} reveal(s) | {time.time() - t_start:.1f} s -> {F}/out')
