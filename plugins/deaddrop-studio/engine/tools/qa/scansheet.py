# Labels a folder of stills (t_<seconds>.jpg, e.g. from tools/still.mjs --range) with the shot each one falls in, 9 x 6 per sheet.
#   python tools/qa/scansheet.py <film> <stills dir> <out prefix>
import os, re, json, sys
from PIL import Image, ImageDraw
if len(sys.argv) < 4: sys.exit('usage: python tools/qa/scansheet.py <film> <stills dir> <out prefix>')
F, src, out = sys.argv[1:4]
D = json.load(open(os.path.join(F, 'data.json'), encoding='utf8')); SH = D.get('SHOTS') or D.get('SCENES') or []
num = lambda f: float(re.findall(r'[\d.]+', f)[0].rstrip('.'))
fs = sorted([f for f in os.listdir(src) if f.lower().endswith(('.jpg', '.png')) and re.findall(r'[\d.]+', f)], key=num)
lab = lambda t: next((s['id'] + ' ' + s.get('dev', '') for s in SH if s['start'] <= t < s['end']), '?')
TW, TH, K = 320, 180, 9
for p in range(0, len(fs), K * 6):
    part = fs[p:p + K * 6]; sh = Image.new('RGB', (TW * K, TH * ((len(part) + K - 1) // K))); d = ImageDraw.Draw(sh)
    for i, f in enumerate(part):
        t = num(f); im = Image.open(os.path.join(src, f)).convert('RGB').resize((TW, TH)); x, y = (i % K) * TW, (i // K) * TH
        sh.paste(im, (x, y)); d.rectangle([x, y, x + 150, y + 12], fill='#000'); d.text((x + 2, y), f'{lab(t)} {t:.1f}', fill='#ff0')
    sh.save(f'{out}_{p // (K * 6)}.jpg', quality=80); print(f'{out}_{p // (K * 6)}.jpg')
