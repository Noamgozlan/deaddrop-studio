# Checks a film's sound from the written files, not the mixer's variables.
#   python tools/mixcheck.py <film>
#     out/mix.wav          length = DUR, 48 kHz stereo, true peak <= -1.0 dBTP (own 4x-oversampled meter)
#     stem_voice/music     the guide's measure (voice-and-sound.md 3): the median music level in the pauses against the speech level,
#                          12-14 dB (target 13); the gap while the narrator speaks is printed too (the music ducks about 6 dB more).
#                          A silent voice is measured against the virtual narrator at -18 dBFS on its word timings (marked as such).
#     music silences       stretches over 0.5 s under -55 dBFS (INFO: cards are silent on purpose in score.py's 'none' mood)
#     out/<film>.mp4       integrated loudness -14 +-1 LUFS and true peak <= -1.0 dBTP (ffmpeg ebur128), when it exists
# Exit code 1 if a rule fails.
import os, sys, json, re, subprocess
import numpy as np
import soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sndlib as L
SR = L.SR
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
if len(sys.argv) < 2: sys.exit('usage: python tools/mixcheck.py <film>')
P = os.path.abspath(sys.argv[1]).replace('\\', '/'); NAME = os.path.basename(P)
D = json.load(open(f'{P}/data.json', encoding='utf-8')); DUR = float(D['DUR'])

def ffmeter(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, errors='replace')
    tail = r.stderr[r.stderr.rfind('Summary:'):]
    g = lambda k: (re.search(k + r':\s+(-?[\d.]+|-inf)', tail) or [None, 'nan'])[1]
    return float(g('I')), float(g('LRA')), float(g('Peak'))

def mask(spans, n):
    m = np.zeros(n, bool)
    for a, b in spans: m[max(0, int(a * SR)):max(0, min(n, int(b * SR)))] = True
    return m

def silences(x, thr=-55.0, minlen=0.5, fr=0.05):
    m = x.mean(1) if x.ndim == 2 else x; h = int(fr * SR); n = len(m) // h
    e = 10 * np.log10(np.mean(m[:n * h].reshape(n, h).astype(np.float64) ** 2, 1) + 1e-20); out = []; s = None
    for i, q in enumerate(list(e) + [0.0]):
        if q < thr and s is None: s = i
        if q >= thr and s is not None:
            if (i - s) * fr > minlen: out.append((round(s * fr, 2), round(i * fr, 2)))
            s = None
    return out

ok = True
def res(good, msg):
    global ok; ok &= bool(good); print(('PASS ' if good else 'FAIL ') + msg)
mix, sr = sf.read(f'{P}/out/mix.wav', dtype='float32')
res(abs(len(mix) / sr - DUR) < 0.02 and sr == SR and mix.ndim == 2 and mix.shape[1] == 2, f'mix.wav {len(mix) / sr:.3f} s (DUR {DUR}), {sr} Hz, {mix.shape[1] if mix.ndim == 2 else 1} ch')
tp = L.true_peak_db(mix); res(tp <= -1.0, f'mix.wav true peak {tp:.2f} dBTP (<= -1.0)')
sv, sm = f'{P}/out/stem_voice.wav', f'{P}/out/stem_music.wav'
if os.path.exists(sv) and os.path.exists(sm):
    v = sf.read(sv, dtype='float32')[0].mean(1); m = sf.read(sm, dtype='float32')[0].mean(1); n = min(len(v), len(m)); v, m = v[:n], m[:n]
    words = mask([(w[1], w[2]) for w in D.get('WD', [])], n) & ~mask([(r['at'], r['at'] + r['dur']) for r in D.get('REALS', [])], n)
    virtual = words.any() and np.abs(v[words]).max() <= 1e-6
    if words.any():
        VL = -18.0 if virtual else L.rms_db(v[words]); w, h = int(0.4 * SR), int(0.2 * SR); idx = np.arange(0, n - w, h)
        PZ = json.load(open(f'{P}/out/mix_windows.json', encoding='utf-8')).get('pauses', []) if os.path.exists(f'{P}/out/mix_windows.json') else []
        pz = mask(PZ, n); cs = np.concatenate([[0], np.cumsum(words.astype(np.int64))]); cp = np.concatenate([[0], np.cumsum(pz.astype(np.int64))]); cm = np.concatenate([[0.0], np.cumsum(m.astype(np.float64) ** 2)])
        md = 10 * np.log10(np.maximum(cm[idx + w] - cm[idx], 0) / w + 1e-20); spk = ((cs[idx + w] - cs[idx]) >= 0.5 * w) & (md > -90); pse = ((cp[idx + w] - cp[idx]) >= w) & (md > -90)
        tagv = ' (virtual narrator at -18 dBFS: the voice is silent)' if virtual else ''
        if pse.any(): gp = VL - md[pse]; res(12.0 <= np.median(gp) <= 14.0, f'music in the pauses: median {np.median(gp):.1f} dB under the speech level (12..14, target 13), {int(pse.sum())} windows{tagv}')
        else: print('INFO no pause long enough to measure the music in')
        if spk.any(): gs = VL - md[spk]; print(f'INFO music while the narrator speaks: median {np.median(gs):.1f} dB under, min {gs.min():.1f}; windows under 9 dB: {int((gs < 9).sum())}/{len(gs)}{tagv}')
    else: print('INFO no narration words: gap not measured')
    sl = silences(sf.read(sm, dtype='float32')[0]); print(f'INFO music silent over 0.5 s at: {sl if sl else "nowhere"}')
mp4 = f'{P}/out/{NAME}.mp4'
if os.path.exists(mp4):
    I, LRA, PK = ffmeter(mp4)
    if np.isnan(I) or I < -69: print(f'INFO {NAME}.mp4 has no measurable loudness (silent film)')
    else: res(abs(I + 14.0) <= 1.0, f'{NAME}.mp4 integrated {I:.1f} LUFS (-14 +-1), LRA {LRA:.1f} LU'); res(PK <= -1.0, f'{NAME}.mp4 true peak {PK:.1f} dBTP (<= -1.0)')
print('MIXCHECK', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
