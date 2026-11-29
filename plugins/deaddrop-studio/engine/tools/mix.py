# The film mix: the narration parts, the real clips, the score stems ducked from the voice envelope, every SFX entry of data.json
# (own synthesis, each trimmed to its "end"). Levels from skills/documentary-studio/references/voice-and-sound.md sections 3-5.
#
#   python tools/mix.py <film>     out/mix.wav (48 kHz stereo 24-bit, exactly DUR) + out/stem_voice.wav, stem_music.wav, stem_fx.wav
#                                  (at the mix's gain, before the true-peak safety limiter) + out/mix_windows.json
#
#   voice : each VOICE part at .at (70 Hz high-pass, a gentle 3:1 compressor, +1.5 dB presence), active RMS over the words = -18 dBFS.
#           Real clips (REALS) at the narrator's loudness - 1 dB, dry. A silent voice (the default) has no audio but keeps its word
#           timings: the mix then places the music against a virtual narrator at -18 dBFS, exactly where a real voice would sit.
#   music : the score stems summed, a 2.5 dB dip at 2.8 kHz for the voice. The base level is solved so the MEDIAN MUSIC LEVEL IN THE
#           PAUSES sits 13 dB under the speech level (the guide's measure and target), and the music ducks 6 dB from the voice
#           envelope while the narrator speaks (6 dB deeper under real clips). A safety ceiling keeps every speaking window at least
#           9 dB clear. Both numbers (pauses, and while speaking) are printed and written to mix_windows.json.
#   fx    : one synthesized sound per SFX entry (tick click flip paper stamp thud whoosh beep hit riser), relative to the voice
#           level, trimmed to its "end" (30 ms fade), 8 dB back under real clips.
#   out   : a true-peak safety limiter at -1.5 dBTP; NOT loudness-normalised (tools/master.mjs does -14 LUFS).
import os, sys
import soundfile as sf
import json, argparse, glob
import numpy as np
from scipy.signal import butter, sosfilt, lfilter
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sndlib as L
SR = L.SR
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
ap = argparse.ArgumentParser(); ap.add_argument('film'); ap.add_argument('--score', default=None)
ARGS = ap.parse_args()
P = os.path.abspath(ARGS.film).replace('\\', '/')
D = json.load(open(f'{P}/data.json', encoding='utf-8')); DUR = float(D['DUR']); N = int(round(DUR * SR))
OUTD = f'{P}/out'
WD = D.get('WD') or [[None, float(v['at']), float(v['at']) + float(v.get('len', 0))] for v in D.get('VOICE', [])]
os.makedirs(OUTD, exist_ok=True)
VTARGET = -18.0; PAUSE_GAP = 13.0; DUCK = 6.0; CLEAR = 9.0
rng = np.random.default_rng(2026)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, min(hi, SR / 2 - 100)], 'band', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def peq(x, f0, db, Q=1.0):
    A = 10 ** (db / 40); w = 2 * np.pi * f0 / SR; al = np.sin(w) / (2 * Q)
    b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A]); a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A])
    return lfilter(b / a[0], a / a[0], x, axis=0).astype(np.float32)
def put(dst, x, at, g=1.0):
    i = int(round(at * SR)); j = 0
    if i < 0: j = -i; i = 0
    n = min(len(dst) - i, len(x) - j)
    if n > 0: dst[i:i + n] += x[j:j + n] * g
def fade(x, a=0.01, b=0.01):
    x = x.copy(); ra, rb = max(1, min(len(x) // 2, int(a * SR))), max(1, min(len(x) // 2, int(b * SR)))
    x[:ra] *= np.linspace(0, 1, ra)[:, None]; x[-rb:] *= np.linspace(1, 0, rb)[:, None]; return x
def st(y, pan=0.0):
    l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414; return np.stack([y * l, y * r], 1).astype(np.float32)
def active_db(x, fr=0.4, rg=20):
    m = x.mean(1) if x.ndim == 2 else x; h = max(1, min(int(fr * SR), len(m))); f = m[:len(m) // h * h].reshape(-1, h)
    e = 10 * np.log10(np.mean(f.astype(np.float64) ** 2, 1) + 1e-12); return float(10 * np.log10(np.mean(10 ** (e[e > e.max() - rg] / 10))))
def spans_mask(spans, n, t0=0.0):
    m = np.zeros(n, bool)
    for a, b in spans: m[max(0, int((a - t0) * SR)):max(0, min(n, int((b - t0) * SR)))] = True
    return m
def movavg(x, n):
    """moving average via cumsum (centred), same length"""
    n = max(1, int(n)); c = np.concatenate([[0.0], np.cumsum(x, dtype=np.float64)]); i = np.arange(len(x))
    lo = np.clip(i - n // 2, 0, len(x)); hi = np.clip(i - n // 2 + n, 0, len(x))
    return (c[hi] - c[lo]) / np.maximum(1, hi - lo)

# ================================================================ voice
voice = np.zeros((N, 2), np.float32)
for v in D.get('VOICE', []):
    if not v.get('file') or not os.path.exists(f'{P}/{v["file"]}'): continue           # a --draft build has no voice files
    x = hp(L.load(f'{P}/{v["file"]}'), 70); put(voice, fade(x, 0.004, 0.02), float(v['at']))
REAL_SPANS = [(float(r['at']), float(r['at']) + float(r['dur'])) for r in D.get('REALS', [])]
realm = spans_mask(REAL_SPANS, N)
wmask = spans_mask([(w[1], w[2]) for w in WD], N) & ~realm
HAS_VOICE = bool(D.get('VOICE')) and bool(wmask.any()) and float(np.abs(voice[wmask]).max()) > 1e-6
VIRTUAL = not HAS_VOICE and bool(wmask.any())                                          # silent voice with word timings
if HAS_VOICE:
    V0 = active_db(voice[wmask])
    voice, V_GR = L.compress(voice, V0 - 4.0, 3.0); voice = peq(voice, 3300, 1.5, 0.8)
    voice *= 10 ** ((VTARGET - L.rms_db(voice[wmask])) / 20)
    voice, _ = L.tp_limit(voice, VTARGET + 15.0)
    VL = L.rms_db(voice[wmask]); V_ACT = active_db(voice[wmask]); V_LU = L.lufs(voice[wmask])
else:
    V_GR = 0.0; VL = VTARGET; V_ACT = VTARGET + 3.0; V_LU = -20.0
    print('silent voice: music placed against a virtual narrator at -18 dBFS on the word timings' if VIRTUAL else 'no narration at all: music alone')
real = np.zeros((N, 2), np.float32)
for r in D.get('REALS', []):
    x = hp(L.load(f'{P}/{r["file"]}'), 80)
    x = fade(x, 0.015, 0.05) * 10 ** ((V_LU - 1.0 - L.lufs(x) + float(r.get('gain_db', 0.0))) / 20)
    x, _ = L.compress(x, V_ACT - 5.0, 2.5); x, _ = L.tp_limit(x, V_ACT + 12.0)
    put(real, x[:int(float(r['dur']) * SR) + int(0.05 * SR)], float(r['at']))
vstem = voice + real
vm = vstem.mean(1)

# ================================================================ speech, pauses, the duck envelope (control rate 100 Hz)
SPK = sorted([(w[1], w[2]) for w in WD] + [(a + 0.05, b - 0.05) for a, b in REAL_SPANS])
PHR = []
for a, b in SPK:
    if PHR and a - PHR[-1][1] < 0.45: PHR[-1][1] = max(PHR[-1][1], b)
    else: PHR.append([a, b])
PAUSES = []; prev = 0.0
for a, b in PHR:
    if a - prev >= 0.6: PAUSES.append((prev, a))
    prev = b
if DUR - prev >= 0.6: PAUSES.append((prev, DUR))
CR = 100; H = SR // CR; NC = N // H + 2; tc = np.arange(NC) / CR
if HAS_VOICE:
    pw = np.pad(vm.astype(np.float64) ** 2, (0, NC * H - N))[:NC * H].reshape(NC, H).mean(1)
    env_db = 10 * np.log10(movavg(pw, 0.05 * CR) + 1e-20)                               # 50 ms voice envelope
    act = np.clip((env_db - (VL - 26.0)) / 12.0, 0, 1)                                   # 0 at 26 dB under his level .. 1 at 14 dB under
else: act = np.pad(wmask.astype(np.float64), (0, NC * H - N))[:NC * H].reshape(NC, H).max(1)   # a virtual narrator: speaking on the words
act = np.maximum(act, np.roll(movavg(act, 0.35 * CR), -int(0.12 * CR)))               # hold through syllables, 0.12 s look-ahead
duck_c = movavg(act, 0.25 * CR)                                                       # about 0.12 s in, 0.25 s out
real_c = movavg(spans_mask(REAL_SPANS, NC * H)[::H][:NC].astype(float), 0.3 * CR)

# ================================================================ SFX (own synthesis)
def nz(d): return rng.standard_normal(max(1, int(d * SR))).astype(np.float32)
def ex(n, tau): return np.exp(-np.arange(n) / (tau * SR)).astype(np.float32)
def sweep_band(x, fc):
    y = np.zeros_like(x)
    for fb in [250, 500, 1000, 2000, 4000, 8000]:
        w = np.exp(-0.5 * (np.log2(fc / fb) / 0.6) ** 2).astype(np.float32); y += sosfilt(butter(2, [fb / 1.5, min(fb * 1.5, 20000)], 'band', fs=SR, output='sos'), x).astype(np.float32) * w
    return y
def metal(t, parts, scale=1.0):
    return sum(a * np.sin(2 * np.pi * f * scale * t) * np.exp(-t / tau) for f, a, tau in parts)
def fx_boom():      # deep: a falling sub, a low rumble tail, 2.2 s
    n = int(2.2 * SR); t = np.arange(n) / SR; f = 28 + 42 * np.exp(-t / 0.18)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7) + 0.5 * lp(nz(2.2), 220) * np.exp(-t / 0.6) * np.minimum(1, t / 0.01) + 0.4 * bp(nz(2.2), 800, 5000) * ex(n, 0.01)
    return st(np.tanh(1.3 * y).astype(np.float32))
def fx_whoosh():    # 0.55 s, peak at 0.2 s, panning right to left (the reading direction of the frame)
    d = 0.55; u = np.arange(int(d * SR)) / SR; e = np.where(u < 0.2, (u / 0.2) ** 2, np.exp(-(u - 0.2) / 0.1))
    fc = 400 * np.exp(np.log(3200 / 400) * np.minimum(u / 0.2, 1)) * np.where(u > 0.2, np.exp(-(u - 0.2) * 3), 1)
    y = sweep_band(nz(d), fc) * e; pan = np.linspace(0.6, -0.6, len(y)); return np.stack([y * (1 - pan), y * (1 + pan)], 1).astype(np.float32) * 0.7
def fx_tick():      # a dry tick: a pin landing, a lamp named, a date dropping
    n = int(0.07 * SR); t = np.arange(n) / SR
    y = bp(nz(0.07), 2200, 8000) * ex(n, 0.0016) * 1.3 + (np.sin(2 * np.pi * 3150 * t) * .55 + np.sin(2 * np.pi * 5230 * t) * .35) * ex(n, 0.006)
    j = int(0.0055 * SR); y[j:] += y[:n - j] * 0.45; return st(y.astype(np.float32))
def fx_click():     # a relay: two contacts 6 ms apart, dry (a box locks, a lamp turns green)
    n = int(0.1 * SR); t = np.arange(n) / SR
    a = (bp(nz(0.1), 2500, 9000) * ex(n, 0.0015) + metal(t, [(2900, .6, .012), (4600, .4, .008), (1500, .35, .018)])).astype(np.float32)
    j = int(0.006 * SR); y = a.copy(); y[j:] += 0.6 * a[:n - j]; return st(bp(y.astype(np.float32), 600, 9000))
def fx_flip():      # a flip tile: four quick clicks
    n = int(0.3 * SR); y = np.zeros(n, np.float32); c = fx_click()[:, 0]
    for i in range(4): j = int((0.03 + i * 0.05) * SR); m = min(len(c), n - j); y[j:j + m] += c[:m] * (0.7 + 0.1 * i)
    return st(y)
def fx_stamp():     # a seal stamp: a low thump and a paper slap, a little room
    n = int(0.55 * SR); t = np.arange(n) / SR
    y = 1.2 * np.sin(2 * np.pi * 80 * t * (1 - 0.5 * t)) * np.exp(-t / 0.05) + 0.5 * np.sin(2 * np.pi * 160 * t) * np.exp(-t / 0.02) + 0.9 * bp(nz(0.55), 700, 5000) * ex(n, 0.006)
    y[int(0.012 * SR):] += (0.08 * bp(nz(0.55), 300, 3000) * ex(n, 0.07))[:n - int(0.012 * SR)]; return st(np.tanh(1.2 * y).astype(np.float32), 0.05)
def fx_paper():     # paper slide and rustle: crinkle grains in a 1-6 kHz band, 0.5 s
    d = 0.5; n = int(d * SR); u = np.arange(n) / SR; e = np.sin(np.pi * np.clip(u / d, 0, 1)) ** 0.8
    gr = np.repeat(rng.uniform(0.2, 1.0, n // 240 + 1) ** 3, 240)[:n]
    y = bp(nz(d), 1000, 6000) * e * gr * 1.4 + 0.3 * bp(nz(d), 300, 1200) * e
    return st(y.astype(np.float32), rng.uniform(-0.2, 0.2))
def fx_beep():      # the console: one soft two-tone beep when a feed comes up
    n = int(0.32 * SR); y = np.zeros(n, np.float32)
    for t0, f_ in ((0.0, 988), (0.15, 1318)):
        i = int(t0 * SR); m = int(0.12 * SR); u = np.arange(m) / SR
        y[i:i + m] += (np.sin(2 * np.pi * f_ * u) * np.minimum(1, u / 0.004) * np.minimum(1, (0.12 - u) / 0.02)).astype(np.float32)
    return st(lp(y, 6000) * 0.5)
def fx_thud():      # a low thump: a red X, a figure landing
    n = int(0.5 * SR); t = np.arange(n) / SR; f = 38 + 60 * np.exp(-t / 0.03)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12) + 0.5 * lp(nz(0.5), 400) * ex(n, 0.03)
    return st(np.tanh(1.4 * y).astype(np.float32))
def fx_hit():       # a cinematic hit: boom plus a bright snap
    b = fx_boom(); n = int(0.4 * SR); b[:n] += 0.35 * st(bp(nz(0.4), 1500, 9000) * ex(n, 0.01)); return np.tanh(b).astype(np.float32)
def fx_riser():     # a 1.6 s noise riser with a rising tone
    d = 1.6; n = int(d * SR); u = np.arange(n) / SR / d; y = sweep_band(nz(d), 300 * (9000 / 300) ** u) * u ** 2 * 1.3
    y += 0.25 * np.sin(2 * np.pi * np.cumsum(180 * 8 ** u) / SR) * u ** 2
    return st(y.astype(np.float32))
MAKE = {'tick': fx_tick, 'click': fx_click, 'flip': fx_flip, 'paper': fx_paper, 'stamp': fx_stamp, 'thud': fx_thud, 'whoosh': fx_whoosh, 'beep': fx_beep, 'hit': fx_hit, 'riser': fx_riser}
LEVEL = {'tick': -24, 'click': -22, 'flip': -22, 'paper': -24, 'stamp': -13, 'thud': -15, 'whoosh': -21, 'beep': -26, 'hit': -12, 'riser': -20}
SHORT = {'tick', 'click', 'flip', 'thud', 'beep'}
FRESH = {'whoosh', 'paper', 'riser'}
fx = np.zeros((N, 2), np.float32); cache = {}; NS = {}; SKIP = []; TRIM = 0
for e in D.get('SFX', []):
    k = e.get('k')
    if k not in MAKE: SKIP.append(k); k = 'tick'
    if k not in cache or k in FRESH: cache[k] = MAKE[k]()
    x = cache[k]; t = float(e['t']); lvl = active_db(x, 0.05 if k in SHORT else 0.2)
    end = float(e['end']) if e.get('end') is not None else t + len(x) / SR
    keep = max(0.08, end - t + 0.04)                     # ends with its picture (40 ms grace for the cut's own frame)
    if len(x) > keep * SR: x = fade(x[:int(keep * SR)], 0.0005, 0.03); TRIM += 1
    x = x * 10 ** ((V_ACT + LEVEL[k] + float(e.get('db', 0.0)) - lvl) / 20)
    put(fx, x, t); NS[k] = NS.get(k, 0) + 1
fx *= np.where(realm, 10 ** (-8 / 20), 1.0)[:, None]

# ================================================================ music: the duck and the solved base (pauses at -13 dB under the speech)
WIN, HOP = int(0.4 * SR), int(0.2 * SR)
def wdb(m):
    c = np.concatenate([[0.0], np.cumsum(m.astype(np.float64) ** 2)]); idx = np.arange(0, len(m) - WIN, HOP)
    return idx, 10 * np.log10(np.maximum(c[idx + WIN] - c[idx], 0.0) / WIN + 1e-20)
def mix_music(mus):
    n = len(mus); mus = peq(hp(mus, 28), 2800, -2.5, 0.9)
    idx, _ = wdb(mus.mean(1)); tw = (idx + WIN / 2) / SR
    cS = np.concatenate([[0], np.cumsum(wmask.astype(np.int64))]); cP = np.concatenate([[0], np.cumsum(spans_mask(PAUSES, n).astype(np.int64))])
    speak = (cS[idx + WIN] - cS[idx]) >= 0.5 * WIN; pause = (cP[idx + WIN] - cP[idx]) >= WIN    # windows half full of words / wholly inside a pause
    dk = duck_c[:int(n / SR * CR) + 2]; rl = real_c[:len(dk)]; tcc = tc[:len(dk)]
    def curve(base): return np.interp(np.arange(n) / SR, tcc, base - DUCK * dk - 6.0 * rl)
    base = 0.0; out = mus; stats = {}
    for it in range(8):
        g = curve(base); _, mdb = wdb(mus.mean(1) * 10 ** (g / 20)); ok = pause & (mdb > -90)
        if not ok.any(): ok = mdb > -90                                                          # no pauses: solve on everything
        med = float(np.median(mdb[ok])) if ok.any() else VL - PAUSE_GAP; base = float(np.clip(base + (VL - PAUSE_GAP) - med, -60, 40))
    # the safety ceiling: any speaking window closer than 9 dB to the speech level comes down (smoothly)
    g = curve(base); _, mdb = wdb(mus.mean(1) * 10 ** (g / 20)); red = np.zeros(n, np.float32)
    for k in np.flatnonzero(speak & (VL - mdb < CLEAR)): r = max(-8.0, (VL - mdb[k]) - CLEAR); i = idx[k]; red[i:i + WIN] = np.minimum(red[i:i + WIN], r)
    red = uniform_filter1d(minimum_filter1d(red, int(0.1 * SR)), int(0.15 * SR)); out = mus * (10 ** ((g + red) / 20)).astype(np.float32)[:, None]
    _, mdb = wdb(out.mean(1)); okp = pause & (mdb > -90); oks = speak & (mdb > -90)
    stats = {'base_db': round(base, 2), 'pause_gap_median': round(VL - float(np.median(mdb[okp])), 2) if okp.any() else None, 'pause_windows': int(okp.sum()),
             'speech_gap_median': round(VL - float(np.median(mdb[oks])), 2) if oks.any() else None, 'speech_gap_min': round(VL - float(mdb[oks].max()), 2) if oks.any() else None,
             'ceiling_pct': round(100 * float(np.mean(red[wmask] < -0.5)), 1) if wmask.any() else 0.0, 'virtual_voice': VIRTUAL}
    return out, stats
def load_stems(d):
    fs = sorted(glob.glob(f'{d}/score_*.wav')); names = [os.path.basename(f)[6:-4] for f in fs]
    if not fs: print('no score stems in', d, '(run tools/score.py first): music left out'); return np.zeros((N, 2), np.float32), []
    return sum(sf.read(f, dtype='float32')[0] for f in fs), names

mus, names = load_stems(ARGS.score or OUTD); mus = np.pad(mus, ((0, max(0, N - len(mus))), (0, 0)))[:N]
if HAS_VOICE or VIRTUAL: music, STT = mix_music(mus)
else: mus_rms = L.rms_db(mus[mus.any(1)]) if mus.any() else -60.0; music = mus * 10 ** ((-20.0 - mus_rms) / 20); STT = {'base_db': None, 'virtual_voice': False}
del mus
print('music', STT, 'stems', names, '| voice compressor 95th pct', round(V_GR, 1), 'dB')
mixd = vstem + music + fx
fo = int(0.05 * SR); mixd[N - fo:] *= np.linspace(1, 0, fo)[:, None]
out, red = L.tp_limit(mixd, -1.65)
tp = L.true_peak_db(out)
if tp > -1.5: out = (out * 10 ** ((-1.5 - tp - 0.02) / 20)).astype(np.float32)
out = np.pad(out, ((0, max(0, N - len(out))), (0, 0)))[:N]
sf.write(f'{OUTD}/mix.wav', out, SR, subtype='PCM_24')
for k, v in (('voice', vstem), ('music', music), ('fx', fx)): sf.write(f'{OUTD}/stem_{k}.wav', v.astype(np.float32), SR, subtype='FLOAT')
json.dump({'speech': PHR, 'pauses': PAUSES, 'real': REAL_SPANS, 'music': STT, 'voice_active_rms_db': round(VL, 2), 'limiter_db': red,
           'sfx': NS, 'sfx_trimmed': TRIM, 'skipped_sfx': SKIP, 'dur': DUR}, open(f'{OUTD}/mix_windows.json', 'w', encoding='utf-8'))
if SKIP: print('WARN unknown SFX kinds (played as a tick):', sorted(set(SKIP)))
print('sfx', NS, '| trimmed to picture:', TRIM)
if STT.get('pause_gap_median') is not None:
    print(f"MUSIC UNDER THE SPEECH LEVEL: pauses median {STT['pause_gap_median']} dB (target {PAUSE_GAP}), while speaking median {STT.get('speech_gap_median')} dB (ducked {DUCK} dB){' [virtual narrator]' if VIRTUAL else ''}")
print(f'mix {len(out) / SR:.3f} s (DUR {DUR})  voice active RMS {VL:.2f} dBFS, limiter {red:.2f} dB, {L.lufs(out):.2f} LUFS, TP {L.true_peak_db(out):.2f} dBTP')
