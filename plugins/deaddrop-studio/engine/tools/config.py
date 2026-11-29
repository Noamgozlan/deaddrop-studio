# Python side of tools/config.mjs: the same keys, read from the environment (the node tools export them), then the
# project's .env, then the same defaults. Import with:  sys.path.insert(0, tools_dir); import config as CFG
import os, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def _env_file():
    out = {}
    for p in [os.environ.get('DDS_ENV_FILE'), os.path.join(ROOT, '.env'), os.path.join(os.getcwd(), '.env')]:
        if p and os.path.exists(p):
            for raw in open(p, encoding='utf-8'):
                l = raw.strip()
                if not l or l.startswith('#') or '=' not in l: continue
                k, v = l.split('=', 1); k = k.replace('export ', '').strip(); v = v.strip().strip('"').strip("'")
                out[k] = v
            break
    return out

_FILE = _env_file()

def get(k, d=None):
    v = os.environ.get(k)
    if v: return v
    v = _FILE.get(k)
    return v if v else d

LEMO_DIR = os.path.abspath(os.path.expanduser(get('DDS_LEMO_DIR', os.path.join(os.path.expanduser('~'), '.deaddrop-studio', 'lemo-opuscar'))))
TMP = os.path.abspath(os.path.expanduser(get('DDS_TMP', os.path.join(tempfile.gettempdir(), 'deaddrop-studio'))))
os.makedirs(TMP, exist_ok=True)
