# Turns the open scan (scan.py / run_scan.py rows) into a verdict per word, calibrated on native speech and on known
# misreadings, adds Whisper as a second signal, finds words read two ways in one film, and classes every error.
#   python analyze.py calib                          -> prints thresholds, recall on known slips, flag rates
#   python analyze.py film <film dir> [--top N]      -> <film>/qa/pron_scan.tsv, pron_scan_top.md, pron_scan_incons.tsv
#   python analyze.py classes <film dir> ...         -> class counts across films ($PRONGUARD_WORK/classes.json)
#
# Data it needs (not shipped: it is derived from broadcast audio):
#   PRONGUARD_NATIVE     native-speech scans (run_scan.py native ...), several joined with the OS path separator; used by calib
#                        and when thresholds.json is missing
#   PRONGUARD_POSITIVES  known slips / fixed takes for calib: {"pos": [[film, take, ch, word, note], ...], "neg": [...]}
#   PRONGUARD_FILMS      the folder that holds the film folders named in the positives file
#   PRONGUARD_WORK       where calib and classes write (default: this folder); thresholds.json is read from here
#
# A word's edits (from the hill-climb in scan.py) are put in BUCKETS by what changed and where:
#   bgk      b<->v, k<->kh, p<->f where the word has the letter (dagesh on/off)
#   cons     any other consonant substitution;  cons_end: a consonant edit on the word's first or last sound (bleed from a neighbour, or the cut)
#   v_st     vowel substitution on the stressed vowel (phonikud's mark), or on the last vowel when no mark is known
#   v_un     vowel substitution on an unstressed vowel
#   pfx_ea   be-/le-/ke- said ba-/la-/ka- (indefinite read as definite);  pfx: any other prefix vowel (u-/ve-, she-, me-)
#   del_c / ins_c   a consonant swallowed / added (garbles, swallowed syllables)
#   red      a vowel, the article's h or a glide j dropped or added (vocal shva, hataf): speech, never counted
# An edit COUNTS when its gain (nats, the smallest over the three window widths) is over its bucket's threshold.
# The threshold is the larger of a floor and the gain that only 1% of native news words reach in that bucket
# (news footage: the speaker is right by definition), so each bucket has the same false-alarm rate.
import sys, os, re, json, glob, collections, difflib, unicodedata
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__))
G = os.environ.get('PRONGUARD_FILMS', '.')
WORK = os.environ.get('PRONGUARD_WORK', HERE)
VOW = set('aeiou'); BGK = {('b', 'v'): 'ב', ('v', 'b'): 'ב', ('k', 'x'): 'כ', ('x', 'k'): 'כ', ('p', 'f'): 'פ', ('f', 'p'): 'פ'}
PFX = 'ובכלמשה'
FLOOR = dict(pfx_ea=3.0, bgk=2.0, cons=3.0, cons_end=6.0, v_st=2.5, v_un=4.0, pfx=4.0, del_c=6.0, ins_c=6.0, red=1e9)
Q_NATIVE = 0.01   # share of native words allowed over each bucket's threshold
TOK = re.compile('ts|dʒ|tʃ|.')

def E_of(r): return r.get('E') or TOK.findall(r['exp'])

def stressed_idx(r, E):
    st = r.get('st')
    if st is None and r.get('stress'): st = r['stress'].get('exp')
    if st is None:
        v = [k for k, c in enumerate(E) if c in VOW]; st = v[-1] if v else None
    return st

def bucket(ed, r, E):
    e, h, pos, op, w = ed['e'], ed['h'], ed['pos'], ed['op'], r['w']
    if op == 'sub' and (e, h) in BGK and BGK[(e, h)] in w: return 'bgk'
    if ed.get('cls') == 'prefix vowel':
        # be-/le-/ke- said ba-/la-/ka-: "in a market" became "in the market" (בשוק said bashuk)
        if op == 'sub' and e == 'e' and h == 'a' and w[0] in 'בלכ': return 'pfx_ea'
        return 'pfx'
    if op == 'sub' and e in VOW and h in VOW: return 'v_st' if pos == stressed_idx(r, E) else 'v_un'
    if op in ('del', 'ins') and ((e or h) in VOW or (e or h) in ('h', 'j')): return 'red'   # article h, glide j: speech
    if op == 'sub' and ((e in VOW) != (h in VOW)): return 'red'   # vowel/consonant swap = an alignment shift
    if op == 'sub' and 'h' in (e, h): return 'red'                  # the h, swallowed and its slot taken by a neighbour
    edge = pos == 0 or pos >= len(E) - (0 if op == 'ins' else 1)
    if op == 'sub': return 'cons_end' if edge else 'cons'
    if op == 'del': return 'cons_end' if edge else 'del_c'
    return 'cons_end' if edge else 'ins_c'

def g_of(ed): return min(ed['gain'])

def load_native():
    R = []
    for f in [x for x in os.environ.get('PRONGUARD_NATIVE', '').split(os.pathsep) if x]:
        if os.path.exists(f): R += json.load(open(f, encoding='utf-8'))
    return R

def thresholds(native):
    T = {}; N = len(native)
    per = collections.defaultdict(list)
    for r in native:
        E = E_of(r); best = {}
        for ed in r['edits']:
            b = bucket(ed, r, E); best[b] = max(best.get(b, -1e9), g_of(ed))
        for b, g in best.items(): per[b].append(g)
    for b, fl in FLOOR.items():
        gs = sorted(per.get(b, []), reverse=True); k = int(Q_NATIVE * N)
        T[b] = round(max(fl, gs[k] if len(gs) > k else -1e9), 2)
    return T

def verdict(r, T):
    E = E_of(r); cnt = []
    for ed in r['edits']:
        b = bucket(ed, r, E); ed['b'] = b; g = g_of(ed)
        if g > T[b] and b != 'cons_end': cnt.append((g - T[b], g, b, ed))
    return sorted(cnt, key=lambda x: -x[0])

def edge_only(r, T):
    """a consonant at the word's first or last sound over its threshold: the cut or a neighbour may explain it"""
    E = E_of(r); return any(bucket(ed, r, E) == 'cons_end' and g_of(ed) > T['cons_end'] for ed in r['edits'])

# ---------------------------------------------------------------- loading a film
def film_rows(film):
    S = f'{film}/qa/scan'
    for name in ('narration', 'active'):
        p = f'{S}/{name}.json'
        if os.path.exists(p): return json.load(open(p, encoding='utf-8')), name
        parts = sorted(glob.glob(f'{S}/{name}.parts/*.json'))
        if parts: return [r for q in parts for r in json.load(open(q, encoding='utf-8'))], name
    return [], None

def take_rows(film):
    return [r for q in sorted(glob.glob(f'{film}/qa/scan/takes.parts/*.json')) for r in json.load(open(q, encoding='utf-8'))]

# ---------------------------------------------------------------- Whisper
FIN = str.maketrans('ךםןףץ', 'כמנפצ')
def norm(w): return unicodedata.normalize('NFC', re.sub(r'[\u0591-\u05C7"\'׳״\-־.,?!:;]', '', w)).translate(FIN)

def whisper_marks(film, rows, kind):
    """Per row: the Whisper word(s) heard over its time span and whether they spell another word."""
    D = f'{film}/qa/scan/whisper'; cache = {}
    for r in rows:
        f = f'{D}/narration.json' if kind == 'narration' else f'{D}/{r["ch"]}.json'
        if f not in cache: cache[f] = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else None
        W = cache[f]
        if W is None: r['wh'] = None; continue
        t0 = r['t']; t1 = r.get('t1', t0 + .3)
        cand = [x for x in W if x['b'] > t0 + .02 and x['a'] < t1 - .02] or [min(W, key=lambda x: abs(x['a'] - t0))]
        heard = ' '.join(x['w'] for x in cand)
        a, b = norm(r['w']), norm(heard).replace(' ', '')
        sim = max([difflib.SequenceMatcher(None, a, norm(x['w'])).ratio() for x in cand] + [0])
        r['wh'] = heard; r['wh_sim'] = round(sim, 2)
        r['wh_diff'] = bool(sim < .75 and not re.search(r'\d', heard) and a not in b)

# ---------------------------------------------------------------- alternatives (homographs) and classes
_ALT = {}
def alternatives(film):
    """{(ch, i): set of class strings of the diacritizer's other readings of that occurrence}"""
    if film in _ALT: return _ALT[film]
    import core as C
    script = json.load(open(f'{film}/script.json', encoding='utf-8'))
    Rl, _ = C.readings([c['text'] for c in script['chapters']]); out = {}
    for c, W in zip(script['chapters'], Rl):
        for i, (a, w, rd) in enumerate(W): out[(c['id'], i)] = {''.join(C.cls(x)) for _, x in rd[1:]}
    _ALT[film] = out; return out

NUMW = re.compile(r'^(ו|ה|ב|כ|ל|מ|ש|וה|וב|וכ|ול|ומ|כש|שה|מה)?(אחד|אחת|שניים|שתיים|שתים|שני|שתי|שלוש|שלושה|שלושת|ארבע|ארבעה|ארבעת|חמש|חמישה|חמשת|שש|שישה|ששת|שבע|שבעה|שבעת|שמונה|שמונת|תשע|תשעה|תשעת|עשר|עשרה|עשרת|עשרים|שלושים|ארבעים|חמישים|שישים|שבעים|שמונים|תשעים|מאה|מאות|מאתיים|אלף|אלפים|אלפי|אלפיים|מיליון|מיליארד|חצי|רבע)$')

def doubled(rows, k):
    """the word repeats within the next or previous two words (חלק אחרי חלק, אחת אחת, שוב ושוב)"""
    w = norm(rows[k]['w']).lstrip('ו')
    for j in (k - 2, k - 1, k + 1, k + 2):
        if 0 <= j < len(rows) and rows[j]['ch'] == rows[k]['ch'] and rows[j].get('take') == rows[k].get('take') and norm(rows[j]['w']).lstrip('ו') == w: return True
    return False

def error_class(r, cnt, alts, dbl):
    """The one class an error is counted under (first match wins), by word kind, letters and grammar."""
    w = r['w']; top = cnt[0][3]; b = cnt[0][2]; E = E_of(r)
    if NUMW.match(w): return 'number'
    if r.get('kind', '').startswith('name') or r.get('form') == 'latin': return 'name/loanword'
    if dbl: return 'doubled word'
    if b == 'bgk':
        letter = BGK[(top['e'], top['h'])]; at = w.find(letter)
        if at == 0 or (at > 0 and all(c in PFX for c in w[:at])): return 'begadkefat after a prefix' if at > 0 else 'begadkefat word-initial'
        return 'begadkefat inside the word'
    if b == 'pfx': return 'prefix vowel'
    if r.get('heard') in alts: return 'homograph: another valid reading'
    if b in ('v_st', 'v_un'):
        e, h = top['e'], top['h']
        last = max([k for k, c in enumerate(E) if c in VOW] or [0])
        first = min([k for k, c in enumerate(E) if c in VOW] or [0])
        if {e, h} <= {'a', 'e'} and top['pos'] in (first, last) and len(w) >= 3: return 'construct/absolute vowel (a<->e)'
        if ({e, h} & {'o', 'u'}) and 'ו' in w[1:]: return 'vav as vowel letter (o/u/v)'
        if ({e, h} & {'i'}) and 'י' in w[1:]: return 'yod as vowel letter (i/e/y)'
        if not re.search('[וי]', w[1:]): return 'defective spelling (no vowel letter)'
        return 'other vowel'
    if b in ('del_c', 'ins_c'): return 'garble (sound swallowed or added)'
    if b == 'cons':
        if {top['e'], top['h']} <= {'s', 'ʃ'}: return 'shin/sin'
        return 'other consonant'
    return 'word edge (next-word bleed)'

def stress_guess(r):
    """the most prominent vowel by duration, energy and pitch (z-scored within the word); None if not measurable"""
    s = r.get('stress')
    if not s or not s.get('vf') or len(s['vf']) < 2: return None
    import math
    vf = s['vf']; z = lambda xs: [(x - sum(xs) / len(xs)) / ((sum((y - sum(xs) / len(xs)) ** 2 for y in xs) / len(xs)) ** .5 + 1e-6) for x in xs]
    d = z([v[1] for v in vf]); e = z([v[2] for v in vf]); p = [v[3] if v[3] == v[3] else 0 for v in vf]; p = z(p)
    sc = [d[k] + e[k] + .5 * p[k] for k in range(len(vf))]
    if s.get('final'): sc[-1] -= 0.8   # phrase-final lengthening
    return vf[max(range(len(vf)), key=lambda k: sc[k])][0]

# ---------------------------------------------------------------- one film
def analyse(film, T, rows=None, kind=None, alts=None):
    if rows is None: rows, kind = film_rows(film)
    if alts is None: alts = alternatives(film)
    # end time of each word = start of the next word in the same take (rows do not keep the end)
    for k, r in enumerate(rows):
        nx = rows[k + 1] if k + 1 < len(rows) else None
        r['t1'] = nx['t'] if nx and nx['ch'] == r['ch'] and nx.get('take') == r.get('take') and nx['t'] > r['t'] else r['t'] + .5
    whisper_marks(film, rows, kind)
    for k, r in enumerate(rows):
        cnt = verdict(r, T); r['cnt'] = cnt
        A = alts.get((r['ch'], r['i']), set()) if kind in ('narration', 'active') or r.get('take') else set()
        r['is_alt'] = bool(cnt) and r['heard'] in A
        r['dbl'] = doubled(rows, k)
        r['cls'] = error_class(r, cnt, A, r['dbl']) if cnt else ''
        sg = stress_guess(r); st = r.get('st') if r.get('st') is not None else (r.get('stress') or {}).get('exp')
        r['stress_heard'] = sg; r['stress_ok'] = None if sg is None or st is None else sg == st
        conf = (cnt[0][0] + 0.5 * sum(c[0] for c in cnt[1:])) if cnt else 0.0
        if cnt and cnt[0][2] == 'cons_end': conf *= .4
        conf += (3.0 if r['is_alt'] else 0) + (2.5 if r.get('wh_diff') and cnt else 0)
        r['conf'] = round(conf, 2)
    return rows

def inconsistent(rows, T):
    """same word, same expected reading, read in two ways: one occurrence has a counting edit, another has none, or
    two occurrences have different counting edits"""
    groups = collections.defaultdict(list)
    for r in rows: groups[(r['w'], r['exp'])].append(r)
    out = []
    for (w, exp), L in groups.items():
        if len(L) < 2: continue
        sig = lambda r: tuple(sorted(f"{c[3]['op']} {c[3]['e']}>{c[3]['h']}@{c[3]['pos']}" for c in r['cnt'] if c[2] not in ('cons_end',)))
        S = collections.defaultdict(list)
        for r in L: S[sig(r)].append(r)
        if len(S) > 1 and any(k for k in S):
            out.append(dict(w=w, exp=exp, n=len(L), ways=[dict(edits=list(k) or ['as expected'], heard=sorted({x['heard'] for x in v}), at=[x.get('abs', x['t']) for x in v]) for k, v in S.items()]))
    return out

def fmt_t(s): m, x = divmod(float(s), 60); return f'{int(m)}:{x:05.2f}'

def write_film(film, T, top=30):
    rows = analyse(film, T); name = os.path.basename(film); Q = f'{film}/qa'
    cols = ['abs', 'ch', 'i', 'w', 'sent', 'exp', 'heard', 'flag', 'conf', 'class', 'buckets', 'gain_min', 'whisper', 'wh_diff', 'is_alt', 'stress_exp', 'stress_heard', 'kind', 'form']
    with open(f'{Q}/pron_scan.tsv', 'w', encoding='utf-8') as f:
        f.write('\t'.join(cols) + '\n')
        for r in rows:
            c = r['cnt']; st = r.get('st') if r.get('st') is not None else (r.get('stress') or {}).get('exp')
            f.write('\t'.join(str(x) for x in [r.get('abs', r['t']), r['ch'], r['i'], r['w'], r.get('sent') or '', r['exp'], r['heard'], 'ERR' if c else 'edge?' if edge_only(r, T) else '', r['conf'], r['cls'],
                    ' '.join(f"{x[2]}:{x[3]['op']} {x[3]['e'] or '-'}>{x[3]['h'] or '-'}" for x in c), ' '.join(str(round(x[1], 1)) for x in c), r.get('wh') or '', int(bool(r.get('wh_diff'))),
                    int(r['is_alt']), '' if st is None else st, '' if r['stress_heard'] is None else r['stress_heard'], r.get('kind', ''), r.get('form', '')]) + '\n')
    inc = inconsistent(rows, T)
    with open(f'{Q}/pron_scan_incons.tsv', 'w', encoding='utf-8') as f:
        f.write('word\texpected\toccurrences\tways (edits: heard @ seconds)\n')
        for x in sorted(inc, key=lambda x: -x['n']):
            f.write(f"{x['w']}\t{x['exp']}\t{x['n']}\t" + ' | '.join(f"{','.join(y['edits'])}: {'/'.join(y['heard'])} @ {', '.join(str(round(a, 1)) for a in y['at'])}" for y in x['ways']) + '\n')
    E = [r for r in rows if r['cnt']]; E.sort(key=lambda r: -r['conf'])
    with open(f'{Q}/pron_scan_top.md', 'w', encoding='utf-8') as f:
        f.write(f'# {name}: the {min(top, len(E))} most confident pronunciation errors (open scan, {len(E)} flagged of {len(rows)} words)\n\n')
        f.write('Heard by the phoneme recogniser only (wav2vec2 espeak, CTC). No person has listened. Seconds are in the final narration. '
                'Expected = the context niqqud (or the film rule), heard = the closest sound sequence the audio prefers. '
                'Whisper = what the Hebrew Whisper wrote at that moment; "other word" means it spelled something else.\n\n')
        f.write('| # | Second | Time | Word | Sent as | Expected | Heard | Class | Why | Whisper |\n|---|---|---|---|---|---|---|---|---|---|\n')
        for k, r in enumerate(E[:top], 1):
            why = ', '.join(f"{x[3]['e'] or '-'}→{x[3]['h'] or '-'} (+{x[1]:.1f})" for x in r['cnt'][:3]) + (', = another reading' if r['is_alt'] else '')
            f.write(f"| {k} | {float(r.get('abs', r['t'])):.1f} | {fmt_t(r.get('abs', r['t']))} | {r['w']} | {r.get('sent') or ''} | {r['exp']} | {r['heard']} | {r['cls']} | {why} | {(r.get('wh') or '')}{' (other word)' if r.get('wh_diff') else ''} |\n")
        if len(E) < top:   # fill to the list's length with the strongest edits under the line, marked as weaker
            W_ = []
            for r in rows:
                if r['cnt']: continue
                Er = E_of(r)
                cand = [(g_of(ed) - T[bucket(ed, r, Er)], ed, bucket(ed, r, Er)) for ed in r['edits'] if bucket(ed, r, Er) != 'red']
                if cand:
                    best = max(cand, key=lambda x: x[0])
                    if g_of(best[1]) > 2: W_.append((best, r))
            W_.sort(key=lambda x: -x[0][0])
            f.write(f'\n**Under the line** (not counted as errors: the strongest remaining departures, filling the list to {top}; "edge" = the first or last sound, which the cut or a neighbouring word can explain):\n\n')
            f.write('| # | Second | Time | Word | Sent as | Expected | Heard | Bucket | Edit | Whisper |\n|---|---|---|---|---|---|---|---|---|---|\n')
            for k, ((d, ed, b), r) in enumerate(W_[:top - len(E)], len(E) + 1):
                f.write(f"| {k} | {float(r.get('abs', r['t'])):.1f} | {fmt_t(r.get('abs', r['t']))} | {r['w']} | {r.get('sent') or ''} | {r['exp']} | {r['heard']} | {'edge' if b == 'cons_end' else b} | {ed['e'] or '-'}→{ed['h'] or '-'} (+{g_of(ed):.1f}, line {T[b]}) | {(r.get('wh') or '')}{' (other word)' if r.get('wh_diff') else ''} |\n")
        f.write(f'\nRead two ways in this film: {len(inc)} words (full list: pron_scan_incons.tsv).\n\n')
        for x in sorted(inc, key=lambda x: -x['n'])[:15]:
            f.write(f"- **{x['w']}** ({x['n']}×): " + '; '.join(f"{'/'.join(y['heard'])} at {', '.join(fmt_t(a) for a in y['at'][:4])}" for y in x['ways']) + '\n')
    return rows, inc

def calib():
    nat = load_native(); T = thresholds(nat)
    print('native words', len(nat)); print('thresholds', T)
    fl = sum(1 for r in nat if verdict(r, T)); print(f'native flag rate {fl}/{len(nat)} = {fl / max(1, len(nat)):.3f}')
    pp = os.environ.get('PRONGUARD_POSITIVES')
    if not nat: raise SystemExit('calib needs native-speech scans: set PRONGUARD_NATIVE (see the top of analyze.py)')
    if not pp or not os.path.exists(pp): raise SystemExit('calib needs a positives file: set PRONGUARD_POSITIVES (see the top of analyze.py)')
    P = json.load(open(pp, encoding='utf-8'))
    films = {}
    for grp in ('pos', 'neg'):
        hit = 0
        for film, take, ch, w, _ in P[grp]:
            fd = f'{G}/{film}'
            if fd not in films:
                rows, kind = film_rows(fd); films[fd] = (rows, kind, take_rows(fd))
            rows, kind, tk = films[fd]
            src = rows if take in ('narration', 'active') else [r for r in tk if r.get('take') == take]
            M = [r for r in src if r['ch'] == ch and r['w'] == w]
            if not M: print(f'  {grp} {film} {take} {w}: not scanned'); continue
            V = [(verdict(r, T), r) for r in M]; caught = any(v for v, _ in V); hit += caught
            for v, r in V:
                print(f"  {grp} {'CAUGHT' if v else 'missed'} {film} {take} {w} t={r['t']} exp={r['exp']} heard={r['heard']} edits={[(e['op'], e['e'], e['h'], e['gain'], bucket(e, r, E_of(r))) for e in r['edits']]}")
        print(grp, hit, '/', len(P[grp]))
    for fd, (rows, kind, tk) in films.items():
        if rows: f = sum(1 for r in rows if verdict(r, T)); print(os.path.basename(fd), kind, f'{f}/{len(rows)} = {f / len(rows):.3f} flagged')
    json.dump(T, open(f'{WORK}/thresholds.json', 'w'), indent=1)
    return T

def get_T():
    p = f'{WORK}/thresholds.json'
    if os.path.exists(p): return json.load(open(p))
    nat = load_native()
    if not nat: raise SystemExit(f'no thresholds.json in {WORK} and no PRONGUARD_NATIVE scans to compute them from')
    return thresholds(nat)

if __name__ == '__main__':
    m = sys.argv[1]
    if m == 'calib': calib()
    elif m == 'film':
        rows, inc = write_film(sys.argv[2], get_T())
        e = sum(1 for r in rows if r['cnt']); print(sys.argv[2], len(rows), 'words', e, 'errors', round(100 * e / max(1, len(rows)), 1), 'per 100;', len(inc), 'inconsistent')

# ---------------------------------------------------------------- classes across films
def has_bgk(w): return bool(re.search('[בכפ]', w))

def classes(films, T):
    out = dict(films={}, total=collections.Counter(), by_form={}, bgk_by_form={}, pfx_by_form={})
    form_n = collections.Counter(); form_e = collections.Counter(); bg_n = collections.Counter(); bg_e = collections.Counter()
    pf_n = collections.Counter(); pf_e = collections.Counter()
    for fd in films:
        rows = analyse(fd, T); c = collections.Counter(r['cls'] for r in rows if r['cnt'])
        inc = inconsistent(rows, T)
        out['films'][os.path.basename(fd)] = dict(words=len(rows), errors=sum(c.values()), per100=round(100 * sum(c.values()) / len(rows), 2),
                                                  classes=dict(c.most_common()), inconsistent=len(inc))
        out['total'].update(c)
        for r in rows:
            f = r.get('form', 'plain'); e = bool(r['cnt'])
            form_n[f] += 1; form_e[f] += e
            if has_bgk(r['w'][1:] if r['w'][0] in PFX else r['w']): bg_n[f] += 1; bg_e[f] += any(x[2] == 'bgk' for x in r['cnt'])
            if r.get('prefix') and r['w'][0] in 'בלכ': pf_n[f] += 1; pf_e[f] += any(x[2] in ('pfx_ea', 'pfx') for x in r['cnt'])
    rate = lambda e, n: {k: f'{e[k]}/{n[k]} = {100 * e[k] / n[k]:.1f}%' for k in n}
    out['by_form'] = rate(form_e, form_n); out['bgk_by_form'] = rate(bg_e, bg_n); out['pfx_by_form'] = rate(pf_e, pf_n)
    out['total'] = dict(out['total'].most_common())
    return out

if __name__ == '__main__' and sys.argv[1] == 'classes':
    res = classes(sys.argv[2:], get_T())
    json.dump(res, open(f'{WORK}/classes.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps(res, ensure_ascii=False, indent=1))
