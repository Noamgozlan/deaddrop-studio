# Drives scan.py over a narration, over takes, or over native footage (the control).
#   python run_scan.py narration <film> <out.json>                 voice/narration.mp3 + voice/words.json
#   python run_scan.py take <film> <ch> <take base> <out.json>     <base>.mp3 + <base>.json (alignment) [+ <base>.words.json]
#   python run_scan.py takes <film> <out.json>                      every take in voice/takes (and voice/<ch> if no takes)
#   python run_scan.py native <film> <out.json>                     qa/footage_words.json (Whisper times on news footage)
#   python run_scan.py test <dir with test.json> <out.json>         a voicing test: [{ch, film, base}] (see voice_test.py)
import sys, os, re, json, glob
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scan as S, core as C, niqqud as NQ

def rules_of(film):
    p = f'{film}/pronguard_rules.json'
    return {k: v for k, v in json.load(open(p, encoding='utf-8')).items() if not k.startswith('_')} if os.path.exists(p) else {}

def take_spans(base, T):
    """Spans and sent forms per script word of one take: from <base>.words.json (offsets into the sent text) when it
    exists, else by matching the sent text's word tokens one to one with the script's words."""
    al = json.load(open(base + '.json', encoding='utf-8'))
    st, en = al['character_start_times_seconds'], al['character_end_times_seconds']; sent = ''.join(al['characters'])
    if os.path.exists(base + '.words.json'):
        Wm = json.load(open(base + '.words.json', encoding='utf-8'))
        if len(Wm) != len(T) or any(x['w'] != t['w'] for x, t in zip(Wm, T)): return None, None
        return [(st[x['a']], en[x['b'] - 1]) for x in Wm], [x['say'] for x in Wm]
    sw = [(m.start(), m.end(), m.group()) for m in C.SENT.finditer(sent)]
    if len(sw) != len(T): return None, None
    return [(st[a], en[b - 1]) for a, b, _ in sw], [s for _, _, s in sw]

def do_take(film, ch, base, TG, tag):
    T = TG[ch]; spans, sent = take_spans(base, T)
    if spans is None: print('skip (word map does not match)', base, flush=True); return []
    meta = [dict(film=os.path.basename(film), ch=ch, take=tag, i=k, t=round(spans[k][0], 2), sent=sent[k]) for k in range(len(T))]
    rows = S.scan_spans(base + '.mp3', spans, T, meta)
    print(tag, len(rows), 'words', flush=True); return rows

def main():
    mode = sys.argv[1]
    if mode == 'native':
        film, out = sys.argv[2], sys.argv[3]
        words = json.load(open(f'{film}/qa/footage_words.json', encoding='utf-8')); heb = re.compile(r'^[א-ת׳]+$')
        sents, cur = [], []
        for w in words:
            if cur and (w['file'] != cur[-1]['file'] or w['a'] - cur[-1]['b'] > .7 or not heb.match(w['w'])):
                if len(cur) >= 3: sents.append(cur)
                cur = []
            if heb.match(w['w']): cur.append(w)
        if len(cur) >= 3: sents.append(cur)
        R, _ = C.readings([' '.join(x['w'] for x in s) for s in sents]); rows = []
        for si, (s, W) in enumerate(zip(sents, R)):
            if len(W) != len(s): continue
            T = []
            for a, w, rd in W:
                ipa = NQ.g2p(rd[0][1]); cl, st = S.ipa_classes_stress(ipa)
                T.append(dict(w=w, acc=[list(C.cls(rd[0][1]))], niq=rd[0][1], ctx=rd[0][1], src='context', rule=None, prefix='|' in rd[0][1][:6], stress=st, stress_cls=cl))
            f = s[0]['file'] if os.path.isabs(s[0]['file']) else f'{film}/{s[0]["file"]}'
            meta = [dict(film=os.path.basename(film), ch='native', take=os.path.basename(f), i=k, t=x['a'], sent=None) for k, x in enumerate(s)]
            rows += S.scan_spans(f, [(x['a'], x['b']) for x in s], T, meta)
            if si % 20 == 0: print('native sentence', si, len(sents), flush=True)
        json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False); print(len(rows), 'native words'); return
    film = sys.argv[2]; TG, script = S.film_targets(film, rules_of(film))
    part = os.path.splitext(sys.argv[-1])[0] + '.parts'; os.makedirs(part, exist_ok=True)  # one file per chapter/take, so a stop loses little
    def cached(name, fn):
        pf = f'{part}/{name}.json'
        if os.path.exists(pf): return json.load(open(pf, encoding='utf-8'))
        R_ = fn(); json.dump(R_, open(pf, 'w', encoding='utf-8'), ensure_ascii=False); return R_
    if mode == 'narration':
        out = sys.argv[3]; WJ = json.load(open(f'{film}/voice/words.json', encoding='utf-8')); rows = []
        for ch in [c['id'] for c in script['chapters']]:
            X = [x for x in WJ if x['ch'] == ch]; T = TG[ch]
            assert len(X) == len(T) and all(x['w'] == t['w'] for x, t in zip(X, T)), ch
            meta = [dict(film=os.path.basename(film), ch=ch, take='narration', i=x['i'], t=x['start'], abs=x['start'], sent=x['sent']) for x in X]
            rows += cached(ch, lambda: S.scan_spans(f'{film}/voice/narration.mp3', [(x['start'], x['end']) for x in X], T, meta))
            print(ch, flush=True)
        json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False); return
    if mode == 'chapters':
        # the active take of every chapter: voice/<ch>.mp3 + voice/<ch>.json; absolute times from timeline.json
        out = sys.argv[3]; rows = []
        tl = json.load(open(f'{film}/timeline.json', encoding='utf-8')) if os.path.exists(f'{film}/timeline.json') else {'chapters': []}
        starts = {c['id']: c.get('start', 0) for c in tl['chapters']}
        for c in script['chapters']:
            ch = c['id']
            def one():
                R_ = do_take(film, ch, f'{film}/voice/{ch}', TG, 'active')
                for r in R_: r['abs'] = round(r['t'] + starts.get(ch, 0), 2)
                return R_
            rows += cached(ch, one)
        json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False); return
    if mode == 'take':
        ch, base, out = sys.argv[3], sys.argv[4], sys.argv[5]
        rows = do_take(film, ch, base, TG, os.path.basename(base)); json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False); return
    if mode == 'takes':
        out = sys.argv[3]; rows = []
        for c in script['chapters']:
            ch = c['id']; bases = sorted({f[:-4] for f in glob.glob(f'{film}/voice/takes/{ch}_*.mp3') if re.search(rf'[\\/]{ch}_\d+\.mp3$', f)})
            if not bases: bases = [f'{film}/voice/{ch}']
            for b in bases:
                b = b.replace('\\', '/'); rows += cached(os.path.basename(b), lambda: do_take(film, ch, b, TG, os.path.basename(b)))
        json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False); return

if __name__ == '__main__': main()
