# pronguard: checks EVERY word of a voiced narration against its reading by context.
#   python guard.py <film dir> [chapter ...] [--take ch=path.mp3 ...] [--rules rules.json] [--out dir] [--margin M]
# Film dir: script.json {chapters: [{id, text}]}, voice/<ch>.mp3 and voice/<ch>.json (ElevenLabs character alignment of
# the text sent; the text sent is read from the alignment itself). --take checks another take of a chapter (its .json
# next to it). rules.json holds the readings decided by hand where the diacritizer is wrong, and the names (see README).
# Writes <out>/<ch>.json (every word) and prints the flagged words with their times in the joined narration.
import sys, os, re, json, argparse
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import niqqud as NQ, score as SC, core as C

MARGIN = 2.0

def load_rules(path):
    if not path: return {}
    R = json.load(open(path, encoding='utf-8')); return {k: v for k, v in R.items() if not k.startswith('_')}

def intended_for(ch, W, rules):
    """Intended readings per word: a rule (by chapter and occurrence, by the next word, or for the word anywhere) or
    the diacritizer's reading. A rule lists every reading accepted there, with a reason."""
    out, occ = [], {}
    for i, (a, w, rd) in enumerate(W):
        occ[w] = occ.get(w, 0) + 1; nxt = W[i + 1][1] if i + 1 < len(W) else ''
        r = rules.get(f'{ch}:{w}#{occ[w]}') or rules.get(f'{w}@{nxt}') or rules.get(w)
        if r:
            forms = r['say'] if isinstance(r['say'], list) else [r['say']]
            acc = [tuple(SC.phones_to_classes(f[4:])) if f.startswith('ipa:') else C.cls(f) for f in forms]
            out.append(('rule', acc, forms[0]))
        else: out.append(('context', [C.cls(rd[0][1])], rd[0][1]))
    return out

def run_take(ch, audio, align, rules, R, best_of):
    al = json.load(open(align, encoding='utf-8')); sent = ''.join(al['characters'])
    sw = [(m.start(), m.end(), m.group()) for m in C.SENT.finditer(sent)]
    W = R[ch]; assert len(sw) == len(W), f'{ch}: {len(sw)} words sent, {len(W)} in the script'
    st, en = al['character_start_times_seconds'], al['character_end_times_seconds']
    spans = [(st[a], en[b - 1]) for a, b, _ in sw]
    F = SC.frames_cached(audio)
    return C.check(F, spans, W, intended_for(ch, W, rules), best_of, sent=[s for _, _, s in sw])

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('film'); ap.add_argument('chapters', nargs='*')
    ap.add_argument('--take', action='append', default=[]); ap.add_argument('--rules'); ap.add_argument('--out')
    ap.add_argument('--margin', type=float, default=MARGIN)
    A = ap.parse_args(); Fd = A.film; out = A.out or f'{Fd}/qa/guard'; os.makedirs(out, exist_ok=True)
    script = json.load(open(f'{Fd}/script.json', encoding='utf-8')); rules = load_rules(A.rules)
    tl = json.load(open(f'{Fd}/timeline.json', encoding='utf-8')) if os.path.exists(f'{Fd}/timeline.json') else None
    starts = {c['id']: c['start'] for c in tl['chapters']} if tl else {}
    Rl, best_of = C.readings([c['text'] for c in script['chapters']]); R = {c['id']: Rl[k] for k, c in enumerate(script['chapters'])}
    takes = [t.split('=', 1) for t in A.take]
    jobs = takes or [(c['id'], f'{Fd}/voice/{c["id"]}.mp3') for c in script['chapters'] if not A.chapters or c['id'] in A.chapters]
    total = 0
    for ch, audio in jobs:
        align = os.path.splitext(audio)[0] + '.json'
        rows = run_take(ch, audio, align, rules, R, best_of)
        for r in rows:
            r['abs'] = round(r['t'] + (0 if takes else starts.get(ch, 0)), 2)
            d = r['deltas']; r['flag'] = 'wrong' if d and min(d) > A.margin else 'unstable' if d and max(d) > A.margin else ''
        tag = (os.path.basename(os.path.dirname(audio)) + '__' + os.path.splitext(os.path.basename(audio))[0]) if takes else ch
        json.dump(rows, open(f'{out}/{tag}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        fl = [r for r in rows if r['flag']]; total += sum(1 for r in fl if r['flag'] == 'wrong')
        print(f'== {ch} ({tag}): {len(rows)} words, {sum(r["flag"] == "wrong" for r in fl)} wrong, {sum(r["flag"] == "unstable" for r in fl)} unstable', flush=True)
        for r in fl:
            m, s = divmod(r['abs'], 60); cp = r['comp']
            print(f"  {int(m)}:{s:05.2f} {r['w']:<12} {r['flag']:<8} want {r['intended']} [{r['want']}] heard [{r['heard']}] <- {cp['how']} {cp['niq']} [{cp['cls']}] {' '.join(cp['ops'])}  deltas {r['deltas']}", flush=True)
    print('wrong total', total)

if __name__ == '__main__': main()
