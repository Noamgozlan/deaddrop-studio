# Per-shot frame strips from a render: for every chosen shot, frames at its start, every 0.5 s, and its end, ten to a row,
# one sheet per 60 tiles. Good for checking 3D or camera shots for shimmer, pops and dead holds without watching the film.
#   python tools/qa/shotframes.py <film> <video.mp4> [--dev feed,map | --ids s03,s04] [--out <film>/qa/shots]
import sys, os, json, subprocess, argparse
from PIL import Image, ImageDraw
ap = argparse.ArgumentParser(); ap.add_argument('film'); ap.add_argument('video'); ap.add_argument('--dev'); ap.add_argument('--ids'); ap.add_argument('--out')
A = ap.parse_args(); F = os.path.abspath(A.film); out = A.out or os.path.join(F, 'qa', 'shots'); os.makedirs(out, exist_ok=True)
D = json.load(open(os.path.join(F, 'data.json'), encoding='utf8')); SH = D.get('SHOTS') or D.get('SCENES') or []
if A.ids: SH = [s for s in SH if s['id'] in A.ids.split(',')]
if A.dev: SH = [s for s in SH if s.get('dev') in A.dev.split(',')]
TW, TH = 320, 180
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', A.video, '-vf', f'fps=2,scale={TW}:{TH}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
NF = len(raw) // (TW * TH * 3)
def fr(t): k = min(NF - 1, max(0, int(round(t * 2)))); return Image.frombytes('RGB', (TW, TH), raw[k * TW * TH * 3:(k + 1) * TW * TH * 3])
tiles = []
for s in SH:
    ts = [s['start'] + 0.05]; t = s['start'] + 0.5
    while t < s['end'] - 0.1: ts.append(t); t += 0.5
    ts.append(s['end'] - 0.05)
    tiles += [(fr(t), f"{s['id']} {s.get('dev', '')} {t:.1f}") for t in ts]
for p in range(0, len(tiles), 60):
    part = tiles[p:p + 60]; sh = Image.new('RGB', (TW * 10, TH * ((len(part) + 9) // 10))); d = ImageDraw.Draw(sh)
    for i, (im, lab) in enumerate(part):
        x, y = (i % 10) * TW, (i // 10) * TH; sh.paste(im, (x, y)); d.rectangle([x, y, x + 150, y + 12], fill='#000'); d.text((x + 2, y), lab, fill='#ff0')
    f = os.path.join(out, f'shots_{p // 60}.jpg'); sh.save(f, quality=82); print(f)
print(len(SH), 'shots,', len(tiles), 'tiles')
