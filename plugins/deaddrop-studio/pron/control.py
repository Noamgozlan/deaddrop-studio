# False-positive control: run the guard's scoring on native speech (news footage + Whisper word times), where the
# speaker is right by definition, and count which kinds of competitor still beat the context reading, and by how much.
#   python control.py footage_words.json out.json
import sys, json, os, re, collections
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import score as SC, core as C
words = json.load(open(sys.argv[1], encoding='utf-8'))
heb = re.compile(r'^[א-ת׳]+$')
# sentences: runs of Hebrew words in one file without a pause over 0.7 s
sents, cur = [], []
for w in words:
    if cur and (w['file'] != cur[-1]['file'] or w['a'] - cur[-1]['b'] > .7 or not heb.match(w['w'])):
        if len(cur) >= 3: sents.append(cur)
        cur = []
    if heb.match(w['w']): cur.append(w)
if len(cur) >= 3: sents.append(cur)
R, best = C.readings([' '.join(x['w'] for x in s) for s in sents])
cache, rows = {}, []
for s, W in zip(sents, R):
    if len(W) != len(s): continue
    f = s[0]['file']
    if f not in cache: cache[f] = SC.frames_cached(f)
    intended = [('context', [C.cls(rd[0][1])], rd[0][1]) for _, _, rd in W]
    for r in C.check(cache[f], [(x['a'], x['b']) for x in s], W, intended, best):
        r['file'] = os.path.basename(f); rows.append(r)
json.dump(rows, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
n = len(rows); print('native words checked', n)
for M in (0, 1, 2, 3, 4, 5, 6):
    print(f'competitor wins by > {M} at every width: {sum(1 for r in rows if r["deltas"] and min(r["deltas"]) > M)} ({100 * sum(1 for r in rows if r["deltas"] and min(r["deltas"]) > M) / n:.1f}%)')
cnt = collections.Counter(); big = collections.Counter()
for r in rows:
    if r['deltas'] and min(r['deltas']) > 2:
        key = ' + '.join(r['comp']['ops']) or '(same classes)'; cnt[key] += 1
print('kinds of competitor that win by > 2 on native speech:')
for k, v in cnt.most_common(40): print(f'  {v:3d}  {k}')
