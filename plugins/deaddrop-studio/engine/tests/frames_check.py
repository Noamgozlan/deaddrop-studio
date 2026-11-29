# Called by tests/frames.mjs: python tests/frames_check.py <frames dir> <gallery_data.json>
import sys, json, os, glob
import numpy as np
from PIL import Image, ImageStat
O, DJ = sys.argv[1], sys.argv[2]; d = json.load(open(DJ, encoding='utf-8')); bad = 0
f0 = {round(float(os.path.basename(x)[2:-4]), 3): x for x in glob.glob(O + '/f0/*.jpg')}
for s in d['SHOTS']:
    f = f0.get(round(float(s['start']), 3))
    if not f: print('FAIL frame 0', s['dev'], 'missing'); bad += 1; continue
    sd = ImageStat.Stat(Image.open(f).convert('L').resize((192, 108))).stddev[0]
    ok = sd > 6; bad += not ok; print(('PASS' if ok else 'FAIL'), 'frame 0', s['dev'].ljust(11), f'std {sd:5.1f}')
for n in sorted(os.listdir(O + '/a')):
    A, B = [np.asarray(Image.open(f'{O}/{k}/{n}').convert('RGB')).astype(int) for k in 'ab']; df = abs(A - B)
    # allowed: GPU/JPEG rounding (<= 6 levels) anywhere, plus anti-aliasing jitter on at most 0.01% of the pixels (a 1-px edge);
    # a moved or different element changes far more pixels than that
    off = (df.max(2) > 6).mean(); ok = df.mean() < 0.05 and off <= 1e-4; bad += not ok
    print(('PASS' if ok else 'FAIL'), 'deterministic', n, f'max diff {df.max()}, pixels over 6 levels {100 * off:.4f}% (<= 0.01% allowed), mean {df.mean():.4f}')
for n in sorted(os.listdir(O + '/look')):
    sd = ImageStat.Stat(Image.open(f'{O}/look/{n}').convert('L').resize((192, 108))).stddev[0]
    ok = sd > 6; bad += not ok; print(('PASS' if ok else 'FAIL'), 'mid-shot still', n, f'std {sd:5.1f}')
print('FRAMES', 'FAILED' if bad else 'PASSED'); sys.exit(1 if bad else 0)
