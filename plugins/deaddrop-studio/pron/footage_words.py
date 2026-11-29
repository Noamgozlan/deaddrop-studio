# Step 1 of the native name targets (run with a Python that has faster-whisper: requirements-whisper.txt):
#   python footage_words.py out.json clip1.mp4 [clip2.mp4 ...]   -> every Hebrew word with its time in each clip
import sys, json, subprocess, os
import numpy as np
from faster_whisper import WhisperModel
m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8')
out = []
for f in sys.argv[2:]:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
    segs, _ = m.transcribe(np.frombuffer(raw, np.float32).copy(), language='he', word_timestamps=True, beam_size=5)
    for s in segs:
        for w in s.words: out.append({'file': f, 'w': w.word.strip(' .,?!"'), 'a': round(w.start, 2), 'b': round(w.end, 2)})
    print(f, len(out), flush=True)
json.dump(out, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
