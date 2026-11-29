# Name targets from native speech: for each name, score its candidate spellings against every native occurrence
# (news footage, cut by Whisper word times) and keep the spelling the native audio prefers.
#   python native_pick.py footage_words.json candidates.json out.json
# candidates.json: {"name as Whisper writes it in the footage": ["pointed form 1", "ipa:...", ...]}
import sys, json, os
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import score as SC, niqqud as NQ
words, cand = json.load(open(sys.argv[1], encoding='utf-8')), json.load(open(sys.argv[2], encoding='utf-8'))
cache, out = {}, {}
for name, forms in cand.items():
    occ = [w for w in words if w['w'] == name or (w['w'].endswith(name) and len(w['w']) == len(name) + 1)]
    tot = {f: 0.0 for f in forms}; per = []
    for w in occ:
        if w['file'] not in cache: cache[w['file']] = SC.frames(SC.load(w['file']))
        F = cache[w['file']]; a, b = int((w['a'] - .03) * 50), int((w['b'] + .05) * 50)
        pre = SC.phones_to_classes({'ב': 'b', 'ו': 'v', 'ל': 'l', 'ה': 'h'}.get(w['w'][0], '')) if w['w'] != name else []
        s = {f: SC.nll(F, a, b, pre + SC.phones_to_classes(f[4:] if f.startswith('ipa:') else NQ.g2p(f))) for f in forms}
        for f in forms: tot[f] += s[f]
        per.append((w['file'].split('/')[-1], w['a'], min(s, key=s.get)))
    if not occ: continue
    best = min(tot, key=tot.get)
    out[name] = {'say': best, 'native': per, 'scores': {f: round(v, 1) for f, v in sorted(tot.items(), key=lambda x: x[1])}}
    print(name, '->', best, out[name]['scores'], per)
json.dump(out, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
