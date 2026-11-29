# Shared audio helpers for tools/score.py, tools/mix.py and tools/mixcheck.py.
# Loudness is ITU-R BS.1770-4 (K-weighting, 400 ms blocks, 75% overlap, -70 LUFS absolute and -10 LU relative gates);
# true peak by 4x oversampling (resample_poly), as in the EBU R128 meters. mixcheck cross-checks with ffmpeg's ebur128.
import subprocess
import numpy as np
from scipy.signal import lfilter, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
SR = 48000

def load(path, ss=None, t=None, ch=2):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss is not None else []) + (['-t', str(t)] if t is not None else []) + \
        ['-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-']
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, dtype=np.float32).reshape(-1, ch).copy()

def kweight(x):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    return lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)

def block_power(x, win=0.4, hop=0.1):
    """mean square of the K-weighted signal (summed over channels) per block"""
    y = kweight(x.astype(np.float64)); p = (y ** 2).sum(1) if y.ndim == 2 else y ** 2
    w, h = int(win * SR), int(hop * SR)
    if len(p) < w: return np.array([p.mean()]) if len(p) else np.array([0.0])
    c = np.concatenate([[0.0], np.cumsum(p)]); idx = np.arange(0, len(p) - w + 1, h)
    return np.maximum(c[idx + w] - c[idx], 0.0) / w

def lufs(x):
    z = block_power(x); l = -0.691 + 10 * np.log10(z + 1e-20)
    z1 = z[l > -70]
    if not len(z1): return -120.0
    rel = -0.691 + 10 * np.log10(z1.mean()) - 10
    z2 = z[(l > -70) & (l > rel)]
    return float(-0.691 + 10 * np.log10(z2.mean() + 1e-20))

def short_term(x, win=3.0, hop=0.1):
    return -0.691 + 10 * np.log10(block_power(x, win, hop) + 1e-20)

def momentary(x): return short_term(x, 0.4, 0.1)

def true_peak_db(x):
    up = resample_poly(x, 4, 1, axis=0); return float(20 * np.log10(np.abs(up).max() + 1e-12))

def tp_limit(x, ceil_db=-1.5, hold=0.02, smooth=0.008):
    """a look-ahead brick wall on the 4x oversampled peak: the gain dips smoothly (smooth s) before any peak over the ceiling"""
    ceil = 10 ** (ceil_db / 20)
    up = np.abs(resample_poly(x, 4, 1, axis=0)).max(1); n = len(x)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[:4 * n].reshape(n, 4).max(1)
    need = np.minimum(1.0, ceil / np.maximum(pk, 1e-9))
    if need.min() >= 1.0: return x.astype(np.float32), 0.0
    g = minimum_filter1d(need, size=2 * int(hold * SR) + 1)
    g = uniform_filter1d(g, size=max(1, int(smooth * SR)))
    return (x * g[:, None]).astype(np.float32), float(20 * np.log10(g.min()))

def master(x, target=-14.0, ceil_db=-1.5, iters=4):
    """gain to the target integrated loudness with the true-peak limiter in the loop; returns (y, gain_db, limiter_db)"""
    gdb = target - lufs(x); y, red = x, 0.0
    for _ in range(iters):
        y, red = tp_limit(x * 10 ** (gdb / 20), ceil_db - 0.15)
        d = target - lufs(y)
        if abs(d) < 0.05: break
        gdb += d
    tp = true_peak_db(y)
    if tp > ceil_db: y = (y * 10 ** ((ceil_db - tp - 0.02) / 20)).astype(np.float32)
    return y, gdb, red

def rms_db(x):
    return float(20 * np.log10(np.sqrt(np.mean(np.square(x, dtype=np.float64))) + 1e-12))

def win_db(m, win=0.4, hop=0.2):
    """RMS (dB) of a mono signal in windows; returns (start times, dB)"""
    w, h = int(win * SR), int(hop * SR)
    c = np.concatenate([[0.0], np.cumsum(m.astype(np.float64) ** 2)]); idx = np.arange(0, max(1, len(m) - w + 1), h)
    return idx / SR, 10 * np.log10(np.maximum(c[idx + w] - c[idx], 0.0) / w + 1e-20)

def bands(x, edges=(20, 60, 250, 1000, 4000, 20000)):
    """share of power per band (dB relative to the total) from the averaged spectrum"""
    m = x.mean(1) if x.ndim == 2 else x; nper = 8192
    k = len(m) // nper
    if k < 1: return {}
    f = np.fft.rfftfreq(nper, 1 / SR); w = np.hanning(nper)
    ps = np.mean([np.abs(np.fft.rfft(m[i * nper:(i + 1) * nper] * w)) ** 2 for i in range(k)], 0)
    tot = ps[(f >= edges[0]) & (f < edges[-1])].sum() + 1e-20
    return {f'{edges[i]}-{edges[i + 1]}': round(float(10 * np.log10(ps[(f >= edges[i]) & (f < edges[i + 1])].sum() / tot + 1e-20)), 1) for i in range(len(edges) - 1)}

def onsets(x, thr_db=6.0):
    """musical events: rises of the spectral flux (10 ms frames, 4 bands); returns onset times"""
    m = x.mean(1) if x.ndim == 2 else x; hopn = int(0.01 * SR); nfft = 1024
    nfr = (len(m) - nfft) // hopn
    if nfr < 3: return np.array([])
    idx = np.arange(nfft)[None, :] + hopn * np.arange(nfr)[:, None]
    spec = np.abs(np.fft.rfft(m[idx] * np.hanning(nfft), axis=1)); lg = np.log10(spec + 1e-6)
    flux = np.maximum(0, np.diff(lg, axis=0)).sum(1); flux = flux / (np.median(flux) + 1e-9)
    base = uniform_filter1d(flux, 50); pk = (flux > base * (10 ** (thr_db / 20))) & (flux > np.roll(flux, 1)) & (flux >= np.roll(flux, -1))
    t = (np.flatnonzero(pk) + 1) * 0.01; out = []
    for x_ in t:
        if not out or x_ - out[-1] > 0.05: out.append(x_)
    return np.array(out)

def compress(x, thr_db, ratio=3.0, knee=6.0, win=0.01, look=0.004, rel=0.06):
    """a look-ahead RMS compressor: the gain reduction is held over +-look and smoothed over rel (no pumping on speech)"""
    m = (x.astype(np.float64) ** 2).mean(1) if x.ndim == 2 else x.astype(np.float64) ** 2
    ldb = 10 * np.log10(np.maximum(uniform_filter1d(m, max(1, int(win * SR))), 0.0) + 1e-20)
    o = ldb - thr_db
    over = np.where(o <= -knee / 2, 0.0, np.where(o >= knee / 2, o, (o + knee / 2) ** 2 / (2 * knee)))
    gr = -over * (1 - 1 / ratio)
    g = uniform_filter1d(minimum_filter1d(gr, size=2 * max(1, int(look * SR)) + 1), max(1, int(rel * SR)))
    y = x * (10 ** (g / 20))[:, None] if x.ndim == 2 else x * 10 ** (g / 20)
    return y.astype(np.float32), float(np.percentile(-g[m > 1e-7], 95)) if (m > 1e-7).any() else 0.0
