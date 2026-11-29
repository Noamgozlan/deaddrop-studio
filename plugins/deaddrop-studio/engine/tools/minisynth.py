# The built-in orchestra for tools/score.py: a stand-in for the renderer's sample player when its CC0 sample library is absent
# (no core/audio/instruments/index.json in the renderer dir, soxr missing, or score.py --synth). Pure numpy/scipy, deterministic.
# It plays every instrument name score.py writes, with the sampler's call shapes: seed(), render(events), room().
#   sustained strings  contrabass cellos violas violins violins_trem   (detuned saws, bow attack, vibrato, low-passed)
#   plucked            cellos_pizz violins_pizz harp                   (Karplus-Strong strings)
#   brass              horn trombone_stac                              (saws through an opening filter: the low brass stab)
#   percussion         timpani (pitched) gran_cassa toms               (pitch-dropping membranes plus noise)
# An unknown name plays as a soft sine, so a score never fails on a missing instrument.
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter

SR = 48000
_rng = np.random.default_rng(1)

def seed(n):
    global _rng; _rng = np.random.default_rng(n)

def _hz(m):
    if isinstance(m, str):
        pc = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}; n = m.strip()
        k = pc.get(n[0].upper(), 9) + n[1:].count('#') - n[1:].count('b'); o = int(''.join(c for c in n[1:] if c.isdigit() or c == '-') or 4)
        m = 12 * (o + 1) + k
    return 440.0 * 2 ** ((float(m) - 69) / 12)

def _lp(x, f, o=2): return sosfilt(butter(o, min(f, SR / 2 - 500) / (SR / 2), 'low', output='sos'), x).astype(np.float32)
def _hp(x, f, o=2): return sosfilt(butter(o, f / (SR / 2), 'high', output='sos'), x).astype(np.float32)
def _bp(x, lo, hi): return sosfilt(butter(2, [lo / (SR / 2), min(hi, SR / 2 - 500) / (SR / 2)], 'band', output='sos'), x).astype(np.float32)

def _env(n, att, rel):
    t = np.arange(n) / SR; d = n / SR
    return (np.minimum(1, t / max(att, 0.003)) * np.clip((d - t) / max(rel, 0.01), 0, 1)).astype(np.float32)

def _strings(m, dur, vel, trem=False, bright=1.0):
    n = int((dur + 0.5) * SR); t = np.arange(n) / SR; f = _hz(m)
    vib = 1 + 0.0035 * np.sin(2 * np.pi * 5.1 * t + _rng.random() * 6) * np.minimum(1, t / 0.6)
    y = np.zeros(n, np.float32)
    for d in (-0.007, -0.002, 0.003, 0.0075):
        ph = np.cumsum(f * (1 + d) * vib) / SR + _rng.random(); y += (2 * (ph % 1.0) - 1).astype(np.float32)
    cut = (900 + 1800 * vel) * bright * (1.6 if trem else 1.0); y = _lp(_lp(y / 4, min(cut, 6000)), min(cut * 1.5, 8000))
    y += 0.03 * _bp(_rng.standard_normal(n).astype(np.float32), 1500, 6000) * (0.4 + vel)   # bow noise
    if trem: y *= (0.55 + 0.45 * np.abs(np.sin(2 * np.pi * 7.0 * t))).astype(np.float32)
    return (y * _env(n, 0.12 if not trem else 0.06, 0.45) * (0.3 + 0.7 * vel)).astype(np.float32)

_PC = {}
def _pluck(m, dur, vel, bright=0.5, body=0.0):
    """Karplus-Strong: a noise burst through a delay line with an averaging loss filter (as one IIR filter, fast)"""
    k = (round(_hz(m), 2), round(min(dur, 4.0), 2), round(vel, 2), bright, body)
    if k not in _PC:
        f = _hz(m); n = int((min(dur, 4.0) + 0.6) * SR); p = max(2, int(round(SR / f))); a = 0.996 if f < 200 else 0.993
        x = np.zeros(n); x[:p] = _lp(np.random.default_rng(int(f * 10)).standard_normal(p).astype(np.float32), 1500 + 6000 * bright)
        den = np.zeros(p + 2); den[0] = 1; den[p] = -a / 2; den[p + 1] = -a / 2
        y = lfilter([1.0], den, x).astype(np.float32)
        if body: y = y + body * _lp(y, 400)
        _PC[k] = (y / (np.abs(y).max() + 1e-9) * (0.35 + 0.65 * vel) * _env(n, 0.002, 0.08)).astype(np.float32)
    return _PC[k].copy()

def _brass(m, dur, vel, stac=False):
    d = min(dur, 0.45) if stac else dur; n = int((d + 0.35) * SR); t = np.arange(n) / SR; f = _hz(m)
    y = np.zeros(n, np.float32)
    for k, dt in enumerate((-0.004, 0.0, 0.005)):
        ph = np.cumsum(np.full(n, f * (1 + dt))) / SR + 0.21 * k; y += (2 * (ph % 1.0) - 1).astype(np.float32)
    env_f = 300 + (1400 + 2200 * vel) * np.exp(-t / (0.18 if stac else 0.6)) + 400 * vel        # the filter opens on the attack, then closes
    out = np.zeros(n, np.float32); blk = 512
    for i in range(0, n, blk):                                                                     # a time-varying low-pass, block by block
        out[i:i + blk] = _lp(y[max(0, i - 2048):i + blk], float(env_f[i]), 2)[-len(y[i:i + blk]):]
    out = np.tanh(1.8 * out / 3).astype(np.float32)
    return (out * _env(n, 0.02, 0.25 if stac else 0.4) * (0.4 + 0.6 * vel)).astype(np.float32)

def _drum(f0, f1, decay, noise_amt, vel, n_dur=None, nband=(200, 4000)):
    d = n_dur or decay * 4; n = int(d * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / decay) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 1.52) / SR) * np.exp(-t / (decay * 0.5))
    y += noise_amt * _bp(_rng.standard_normal(n).astype(np.float32), *nband) * np.exp(-t / 0.035)
    return (np.tanh(1.4 * y) * np.minimum(1, t / 0.0015) * (0.35 + 0.65 * vel)).astype(np.float32)

def hit(inst, var=None, vel=0.8, dur=None):
    if inst in ('gran_cassa', 'bass_drum'): y = _drum(70, 42, 0.45, 0.5, vel, 2.0, (80, 1200))
    elif inst == 'toms': y = _drum(150 if var and 'high' in str(var) else 105, 78 if var and 'high' in str(var) else 62, 0.22, 0.4, vel, 1.0)
    else:   # a cymbal-like wash for any other unpitched name
        n = int(1.6 * SR); t = np.arange(n) / SR; y = _hp(_rng.standard_normal(n).astype(np.float32), 3200) * 0.5 * np.exp(-t / 0.5) * vel
    if dur is not None and len(y) > dur * SR: y = y[:int(dur * SR)] * np.linspace(1, 0, int(dur * SR), dtype=np.float32)
    return y.astype(np.float32)

def _note(e):
    inst, m, d, v = e.get('inst'), e.get('pitch', 69), float(e.get('dur') or 0.5), float(e.get('vel', 0.8))
    if inst in ('contrabass', 'cellos', 'violas', 'violins'): return _strings(m, d, v, bright={'contrabass': 0.7, 'cellos': 0.85, 'violas': 1.0, 'violins': 1.15}[inst])
    if inst == 'violins_trem': return _strings(m, d, v, trem=True, bright=1.1)
    if inst in ('cellos_pizz', 'violins_pizz'): return _pluck(m, min(d, 1.2), v, 0.35, 0.4)
    if inst == 'harp': return _pluck(m, d, v, 0.6, 0.15)
    if inst in ('horn', 'trombone', 'tuba'): return _brass(m, d, v)
    if inst in ('horn_stac', 'trombone_stac', 'tuba_stac'): return _brass(m, d, v, stac=True)
    if inst == 'timpani': f = _hz(m); return _drum(f * 1.35, f, 0.55, 0.25, v, 2.5, (100, 1500))
    if inst in ('gran_cassa', 'bass_drum', 'toms', 'clash', 'sus_cymbal'): return hit(inst, m if isinstance(m, str) else None, v)
    n = int((d + 0.3) * SR); return (np.sin(2 * np.pi * _hz(m) * np.arange(n) / SR) * _env(n, 0.05, 0.3) * 0.3 * v).astype(np.float32)

def render(events, dur=None, master=False):
    evs = [e if isinstance(e, dict) else dict(zip(['t', 'inst', 'pitch', 'dur', 'vel', 'pan', 'gain'], e)) for e in events]
    if dur is None: dur = max(e['t'] + (e.get('dur') or 1) + 3 for e in evs) if evs else 1
    out = np.zeros((int(dur * SR), 2), np.float32)
    for e in evs:
        x = _note(e); att = float(e.get('attack') or 0)
        if att > 0: k = min(len(x), int(att * SR)); x[:k] *= np.linspace(0, 1, k, dtype=np.float32)
        pan = float(e.get('pan') or 0); g = float(e.get('gain') if e.get('gain') is not None else 1.0)
        l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
        i = int(round(float(e['t']) * SR)); m = min(len(out) - i, len(x))
        if i < 0 or m <= 0: continue
        out[i:i + m, 0] += x[:m] * l * g; out[i:i + m, 1] += x[:m] * r * g
    return out

def room(x, size=0.5, mix=0.2):
    """a small algorithmic room: two decorrelated, darkening noise tails (RT60 0.3-2.8 s) convolved per channel; same length out"""
    x = np.asarray(x, np.float32); st = x if x.ndim == 2 else np.stack([x, x], 1)
    rt = 0.3 + 2.5 * float(size); n = int(rt * SR); t = np.arange(n) / SR; r = np.random.default_rng(11)
    wet = np.zeros_like(st)
    for c in range(2):
        tail = r.standard_normal(n).astype(np.float32) * np.exp(-6.9 * t / rt).astype(np.float32)
        dark = _lp(tail, 2500); k = np.clip(t / rt, 0, 1)
        ir = np.concatenate([np.zeros(int(0.02 * SR), np.float32), tail * (1 - k) + dark * k]); ir /= np.sqrt((ir ** 2).sum()) + 1e-9
        wet[:, c] = fftconvolve(st[:, c], ir)[:len(st)]
    return (st * (1 - mix) + wet * mix * 1.1).astype(np.float32)
