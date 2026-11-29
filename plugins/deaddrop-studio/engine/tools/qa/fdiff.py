# Consecutive-frame difference (flicker test): python tools/qa/fdiff.py <dir of t_*.jpg>  -> per pair mean |diff| / share of pixels changed > 24, and <dir>_worstdiff.jpg
import os, sys, re, numpy as np
from PIL import Image
d = sys.argv[1]; fs = sorted(os.listdir(d), key=lambda f: float(re.findall(r'[\d.]+', f)[0].rstrip('.')))
fs = [f for f in fs if f.startswith('t_')]
A = [np.asarray(Image.open(os.path.join(d, f)).convert('L'), np.float32) for f in fs]
out = []; worst = (0, 0)
for i in range(len(A) - 1):
    df = np.abs(A[i + 1] - A[i]); m = df.mean(); sh = (df > 24).mean(); out.append(f'{m:.2f}/{100 * sh:.1f}%')
    if sh > worst[0]: worst = (sh, i)
i = worst[1]; Image.fromarray(np.clip(np.abs(A[i + 1] - A[i]) * 4, 0, 255).astype('uint8')).resize((960, 540)).save(d + '_worstdiff.jpg')
print(os.path.basename(d), ' '.join(out), '| worst pair', i)
