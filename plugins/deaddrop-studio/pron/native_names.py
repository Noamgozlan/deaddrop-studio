# Step 2 of the native name targets: how native news speakers say each name, as phoneme classes.
#   python native_names.py footage_words.json map.json out.json
# map.json: {"script word": {"native": "word as Whisper wrote it in the footage", "prefix": "le"}} (prefix optional).
# Each native occurrence is cut from the clip and heard by the same phoneme model the guard uses; the occurrence
# closest to the others (medoid) is the target.
import sys, json, os
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import score as SC
def lev(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]
words, mp, outp = json.load(open(sys.argv[1], encoding='utf-8')), json.load(open(sys.argv[2], encoding='utf-8')), sys.argv[3]
cache = {}; heard = {}
for w in words:
    for k, v in mp.items():
        if w['w'].endswith(v['native']) and len(w['w']) - len(v['native']) <= 1:
            if w['file'] not in cache: cache[w['file']] = SC.frames(SC.load(w['file']))
            F = cache[w['file']]; a, b = int((w['a'] - .02) * 50), int((w['b'] + .03) * 50)
            g = SC.greedy(F, a, b); pre = len(w['w']) - len(v['native'])  # drop a one-letter prefix the native word had
            heard.setdefault(v['native'], []).append((g, w['file'].split('/')[-1], w['a'], pre))
out = {}
for native, L in heard.items():
    seqs = [SC.phones_to_classes(g) for g, *_ in L]
    med = min(seqs, key=lambda s: sum(lev(s, t) for t in seqs))
    print(native, [g for g, *_ in L], '->', ''.join(med))
    for k, v in mp.items():
        if v['native'] == native: out[k] = SC.phones_to_classes(v.get('prefix', '')) + med
json.dump(out, open(outp, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
