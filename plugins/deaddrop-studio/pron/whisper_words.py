# Hebrew Whisper (ivrit-ai large-v3-turbo, CTranslate2) with word timestamps, as a second signal for scan.py.
#   whisper-venv python whisper_words.py audio.mp3 out.json
# out.json: [{w, a, b, p}] (word, start, end, probability). Whisper writes letters, so it can show a garbled or
# respelled word (בקרסס for בקרסל) but never confirms a vowel, a dagesh or stress.
import sys, os, json, subprocess
import numpy as np, glob, site
for d in glob.glob(os.path.join(os.path.dirname(os.__file__), '..', 'Lib', 'site-packages', 'nvidia', '*', 'bin')) + [x for sp in site.getsitepackages() for x in glob.glob(os.path.join(sp, 'nvidia', '*', 'bin'))]:
    try: os.add_dll_directory(os.path.abspath(d)); os.environ['PATH'] = os.path.abspath(d) + os.pathsep + os.environ['PATH']
    except Exception: pass
from faster_whisper import WhisperModel
def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)
def run(device, ct):
    m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device=device, compute_type=ct)
    segs, _ = m.transcribe(load(sys.argv[1]), language='he', beam_size=5, vad_filter=False, word_timestamps=True)
    return [dict(w=w.word.strip(), a=round(w.start, 2), b=round(w.end, 2), p=round(w.probability, 3)) for s in segs for w in (s.words or [])]
try: out = run('cuda', 'float16')
except Exception as e: print('cuda failed, CPU:', str(e)[:80]); out = run('cpu', 'int8')
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(out), 'words')
