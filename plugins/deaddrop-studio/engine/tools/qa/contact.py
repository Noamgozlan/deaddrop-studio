# Contact sheets, 8 x 6 frames per sheet: python tools/qa/contact.py in.mp4 outprefix [every_s=4]
import sys, subprocess
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; ev = float(sys.argv[3]) if len(sys.argv) > 3 else 4
TW, TH = 320, 180
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'fps=1/{ev},scale={TW}:{TH}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
n = len(raw) // (TW * TH * 3)
for s in range(0, n, 48):
    sh = Image.new('RGB', (TW * 8, TH * 6), '#000'); d = ImageDraw.Draw(sh)
    for k in range(s, min(n, s + 48)):
        im = Image.frombytes('RGB', (TW, TH), raw[k * TW * TH * 3:(k + 1) * TW * TH * 3]); x, y = ((k - s) % 8) * TW, ((k - s) // 8) * TH; sh.paste(im, (x, y)); t = k * ev; d.rectangle([x, y, x + 52, y + 12], fill='#000'); d.text((x + 2, y), f'{int(t // 60)}:{t % 60:04.1f}', fill='#ff0')
    sh.save(f'{out}_{s // 48}.jpg', quality=80); print(f'{out}_{s // 48}.jpg')
