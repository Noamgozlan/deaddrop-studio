"""The film's grades as 3D LUTs (.cube, 33^3): used by the 3D pipeline (LUTPass, after tone mapping) and by ffmpeg's
lut3d filter on footage and generated images, so every source in a film shares one look.

A grade = saturation, then per-channel lift / gamma / gain, a split tone (shadow and highlight tints), and contrast.
Edit the numbers in P (or pass --params a JSON file with the same shape) and run:

    python tools/lut.py                       # writes grade/night.cube and grade/day.cube next to this tools/ folder
    python tools/lut.py --out path/to/grade   # anywhere else
    python tools/lut.py --match match.json    # optional: per-look offsets {"night": {"ma": [..], "gain_m": [..], "off": [..]}}

On footage:  ffmpeg -i in.mp4 -vf lut3d=grade/night.cube out.mp4
Needs numpy only.
"""
import argparse, json, os
import numpy as np

N = 33
P = {
    'night': {'sat': 0.86, 'lift': [0.0, 0.002, 0.008], 'gamma': [0.98, 1.0, 1.03], 'gain': [0.98, 1.0, 1.03], 'shadow': [-0.004, 0.0, 0.012], 'high': [0.01, 0.0, -0.012], 'contrast': 1.04},
    'day':   {'sat': 0.84, 'lift': [0.012, 0.01, 0.008], 'gamma': [1.0, 1.0, 0.99], 'gain': [0.98, 0.98, 0.97], 'shadow': [0.004, 0.002, 0.004], 'high': [0.006, 0.002, -0.01], 'contrast': 1.02},
}
LUMA = np.array([0.2126, 0.7152, 0.0722])


def grade(rgb, p):
    x = rgb.copy()
    l = x @ LUMA
    x = l[..., None] + (x - l[..., None]) * p['sat']
    lift, gamma, gain = np.array(p['lift']), np.array(p['gamma']), np.array(p['gain'])
    x = np.clip(x * gain + lift * (1 - x), 0, 1) ** (1 / gamma)
    l = (x @ LUMA)[..., None]
    x = x + np.array(p['shadow']) * (1 - l) ** 2 + np.array(p['high']) * l ** 2
    c = p.get('contrast', 1.0)
    if c != 1:
        x = 0.5 + (x - 0.5) * c
    m = p.get('match')
    if m:
        ma = np.array(m['ma']); x = (x - ma) * np.array(m['gain_m']) + ma + np.array(m['off'])
    return np.clip(x, 0, 1)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description='Write the film grades as .cube 3D LUTs.')
    ap.add_argument('--out', default=os.path.join(here, '..', 'grade'), help='output folder (default: ../grade)')
    ap.add_argument('--params', help='JSON file replacing the built-in looks (same keys as P)')
    ap.add_argument('--match', help='JSON file with per-look match offsets')
    ap.add_argument('--size', type=int, default=N, help='LUT size per axis (default 33)')
    a = ap.parse_args()
    looks = json.load(open(a.params, encoding='utf-8')) if a.params else P
    if a.match:
        for k, v in json.load(open(a.match, encoding='utf-8')).items():
            if k in looks: looks[k]['match'] = v
    os.makedirs(a.out, exist_ok=True)
    g = np.linspace(0, 1, a.size)
    b, gg, r = np.meshgrid(g, g, g, indexing='ij')   # .cube order: red changes fastest
    rgb = np.stack([r, gg, b], -1).reshape(-1, 3)
    for name, p in looks.items():
        out = grade(rgb, p)
        path = os.path.join(a.out, f'{name}.cube')
        with open(path, 'w', encoding='ascii', newline='\n') as f:
            f.write(f'TITLE "{name}"\nLUT_3D_SIZE {a.size}\nDOMAIN_MIN 0 0 0\nDOMAIN_MAX 1 1 1\n')
            for v in out: f.write(f'{v[0]:.6f} {v[1]:.6f} {v[2]:.6f}\n')
        print('written', os.path.normpath(path))


if __name__ == '__main__':
    main()
