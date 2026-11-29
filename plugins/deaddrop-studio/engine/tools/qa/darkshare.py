# Share of frames (one every N s) whose pixels are more than 60% near-black (luma < 28): python tools/qa/darkshare.py file.mp4 [every=4] [exclude ranges a-b,...]
import sys, subprocess, numpy as np
f = sys.argv[1]; ev = float(sys.argv[2]) if len(sys.argv) > 2 else 4.0
ex = [tuple(map(float, r.split('-'))) for r in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3] else []
W, H = 320, 180
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps=1/{ev},scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
n = len(raw) // (W * H); dark = []; tot = 0
for k in range(n):
    t = k * ev
    if any(a <= t <= b for a, b in ex): continue
    tot += 1; fr = np.frombuffer(raw[k * W * H:(k + 1) * W * H], np.uint8); sh = (fr < 28).mean()
    if sh > 0.6: dark.append((round(t, 1), round(sh, 2)))
print(f'frames {tot}  dark>60% {len(dark)} = {100 * len(dark) / max(1, tot):.1f}%')
print(' '.join(f'{int(t // 60)}:{t % 60:04.1f}({s})' for t, s in dark))
