# Tiles a folder of stills into 4 x 4 sheets, labelled with the file names: python tools/qa/tile.py <stills dir> <out prefix>
import sys, os, re
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; fs = sorted([f for f in os.listdir(src) if f.lower().endswith(('.png', '.jpg'))], key=lambda f: float(re.findall(r'[\d.]+', f.rsplit('.', 1)[0])[-1]) if re.findall(r'[\d.]+', f) else 0)
K, R, TW, TH = 4, 4, 600, 338
for s in range(0, len(fs), K * R):
    part = fs[s:s + K * R]; sh = Image.new('RGB', (TW * K, TH * ((len(part) + K - 1) // K)), '#000'); d = ImageDraw.Draw(sh)
    for i, f in enumerate(part):
        im = Image.open(os.path.join(src, f)).convert('RGB').resize((TW, TH), Image.LANCZOS); sh.paste(im, ((i % K) * TW, (i // K) * TH)); d.text(((i % K) * TW + 6, (i // K) * TH + 4), f, fill='#ff0')
    sh.save(f'{out}_{s // (K * R)}.jpg', quality=80); print(f'{out}_{s // (K * R)}.jpg')
