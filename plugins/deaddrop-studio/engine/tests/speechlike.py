# Called by tests/run.mjs: python tests/speechlike.py <film>
# Replaces the silent voice files with a speech-like test signal on the same word timings (band-limited noise with a syllable
# envelope and a voiced buzz), so the mix level can be measured without any voice engine. Writes voice/segNN.wav and updates voice.json.
import sys, json, os
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
F = sys.argv[1]; V = json.load(open(f'{F}/voice/voice.json', encoding='utf-8')); SR = 48000; rng = np.random.default_rng(5)
for sg in V['segs']:
    n = int(sg['dur'] * SR); y = np.zeros(n, np.float32); t = np.arange(n) / SR
    buzz = np.sign(np.sin(2 * np.pi * 125 * t + 0.4 * np.sin(2 * np.pi * 3 * t))) * 0.5
    noise = rng.standard_normal(n); src = sosfilt(butter(2, [250, 3500], 'band', fs=SR, output='sos'), buzz + 0.6 * noise).astype(np.float32)
    for w in sg['words']:
        a, b = int(w['s'] * SR), int(w['e'] * SR); m = b - a
        if m <= 0: continue
        syl = max(1, int((w['e'] - w['s']) / 0.18)); u = np.arange(m) / m
        env = np.abs(np.sin(np.pi * u * syl)) ** 0.6 * np.minimum(1, np.minimum(u, 1 - u) * 20)
        y[a:b] += src[a:b] * env.astype(np.float32)
    sf.write(f'{F}/voice/{sg["file"]}', 0.25 * y / (np.abs(y).max() + 1e-9), SR, subtype='PCM_16')
V['provider'] = 'test'; json.dump(V, open(f'{F}/voice/voice.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('speech-like test voice written for', len(V['segs']), 'segments')
