# Open pronunciation scan: for EVERY word, what was heard where it departs from what the context wants.
# Unlike guard.py (which only asks "does a listed competitor beat the context reading?"), this searches freely:
#   1. the expected classes come from the context niqqud (or the film's rule), with the neighbours fixed as intended;
#   2. a hill-climb over single-phone edits (substitute any class, delete, insert any class) scored by CTC forced
#      alignment of the word's window (wav2vec2 espeak phoneme model, same frames as the guard) finds the closest
#      sequence the audio prefers; each kept edit's marginal gain (nats) is measured at three window widths;
#   3. a stress measure: the expected phones are force-aligned (CTC Viterbi), and each vowel's duration, peak energy
#      and pitch give a prominence; the most prominent vowel is compared with phonikud's stress mark;
#   4. each edit is classed (begadkefat, prefix vowel, vowel quality, reduction, consonant, ...) by letters and phones.
# Library: scan_take(...) / scan_native(...). CLI: see run_scan.py.
import sys, os, re, json, unicodedata
import numpy as np, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import niqqud as NQ, score as SC, core as C

CL = SC.CL; VOW = set('aeiou'); IDX = {c: 1 + k for k, c in enumerate(CL)}
WIDTHS = (0, 1, 2)
MIN_STEP = 1.0     # an edit is kept in the hill-climb only if it improves the window by more than this (nats)
MAX_EDITS = 4
N = lambda x: unicodedata.normalize('NFC', x)

def batch_nll(F, a, b, seqs):
    a, b = max(0, a), min(b, F.shape[0]); T = b - a
    if T <= 0: return np.full(len(seqs), np.inf)
    lp = F[a:b].unsqueeze(1).expand(T, len(seqs), F.shape[1])
    tg = torch.tensor([IDX[c] for s in seqs for c in s], dtype=torch.long); tl = torch.tensor([len(s) for s in seqs])
    with torch.no_grad():
        out = torch.nn.functional.ctc_loss(lp, tg, torch.full((len(seqs),), T, dtype=torch.long), tl, blank=0, reduction='none', zero_infinity=False)
    return out.numpy().astype(float)

def variants(H):
    out = []; L = len(H)
    for k in range(L):
        for c in CL:
            if c != H[k]: out.append(H[:k] + [c] + H[k + 1:])
        if L > 1: out.append(H[:k] + H[k + 1:])
    for k in range(L + 1):
        for c in CL: out.append(H[:k] + [c] + H[k:])
    return out

def align(E, H):
    """Levenshtein alignment as pairs (e or None, h or None, index in E)."""
    # a vowel never pairs with a consonant (cost 2 = an insertion plus a deletion), so a vowel added or dropped shows
    # as ins/del and not as a chain of fake substitutions (hamkorit -> mekori)
    sc = lambda x, y: 0 if x == y else 1 if (x in VOW) == (y in VOW) else 2
    n, m = len(E), len(H); D = np.zeros((n + 1, m + 1), int); D[:, 0] = range(n + 1); D[0, :] = range(m + 1)
    for i in range(1, n + 1):
        for j in range(1, m + 1): D[i, j] = min(D[i - 1, j] + 1, D[i, j - 1] + 1, D[i - 1, j - 1] + sc(E[i - 1], H[j - 1]))
    P = []; i, j = n, m
    while i or j:
        if i and j and D[i, j] == D[i - 1, j - 1] + sc(E[i - 1], H[j - 1]): P.append((E[i - 1], H[j - 1], i - 1)); i -= 1; j -= 1
        elif i and D[i, j] == D[i - 1, j] + 1: P.append((E[i - 1], None, i - 1)); i -= 1
        else: P.append((None, H[j - 1], i)); j -= 1
    return P[::-1]

def from_pairs(P): return [h for _, h, _ in P if h is not None]

# ---------------------------------------------------------------- stress
def ipa_classes_stress(ipa):
    """phonikud IPA -> (classes, index of the stressed vowel in the class list or None)."""
    s = ipa.replace('ʔ', '').replace('χ', 'x').replace('ʁ', 'r').replace('ɡ', 'g'); out = []; i = 0; st = None; pend = False
    while i < len(s):
        if s[i] == 'ˈ': pend = True; i += 1; continue
        two = s[i:i + 2]
        if two in ('ts', 'dʒ'): out.append(two); i += 2; continue
        c = s[i]; i += 1
        if c in CL:
            out.append(c)
            if c in VOW and pend and st is None: st = len(out) - 1; pend = False
        elif c == 'w': out.append('v')
    return out, st

def viterbi(F, a, b, labels):
    """CTC Viterbi: first frame (absolute) of each label, or None if it does not fit."""
    a, b = max(0, a), min(b, F.shape[0]); lp = F[a:b].numpy(); T = lp.shape[0]; L = len(labels)
    if T < L or L == 0: return None
    ext = [0]; [ext.extend([IDX[c], 0]) for c in labels]; S = len(ext); ext = np.array(ext)
    dp = np.full((T, S), -np.inf); bk = np.zeros((T, S), int)
    dp[0, 0] = lp[0, 0]; dp[0, 1] = lp[0, ext[1]]
    skip = np.zeros(S, bool); skip[2:] = (ext[2:] != 0) & (ext[2:] != ext[:-2])
    for t in range(1, T):
        p0 = dp[t - 1]; p1 = np.concatenate([[-np.inf], p0[:-1]]); p2 = np.concatenate([[-np.inf, -np.inf], p0[:-2]]); p2[~skip] = -np.inf
        st = np.stack([p0, p1, p2]); k = st.argmax(0); dp[t] = st.max(0) + lp[t, ext]; bk[t] = k
    s = S - 1 if dp[T - 1, S - 1] >= dp[T - 1, S - 2] else S - 2
    path = [0] * T
    for t in range(T - 1, -1, -1): path[t] = s; s -= bk[t, s]
    first = [None] * L
    for t, s in enumerate(path):
        if s % 2 == 1 and first[s // 2] is None: first[s // 2] = a + t
    return first

def f0_track(x, sr=16000, hop=160, win=640, fmin=70, fmax=320):
    """Pitch per 10 ms frame by normalised autocorrelation (0 where unvoiced), and RMS dB."""
    n = max(0, (len(x) - win) // hop + 1); f0 = np.zeros(n); db = np.full(n, -100.0)
    lo, hi = int(sr / fmax), int(sr / fmin)
    for k in range(n):
        s = x[k * hop:k * hop + win]; s = s - s.mean(); e = float((s * s).mean())
        db[k] = 10 * np.log10(e + 1e-10)
        if e < 1e-6: continue
        ac = np.correlate(s, s, 'full')[win - 1:]; ac /= ac[0] + 1e-9
        j = lo + int(np.argmax(ac[lo:hi]))
        if ac[j] > 0.45: f0[k] = sr / j
    return f0, db

def vowel_feats(first, labels, a_fr, b_fr, f0, db):
    """For each vowel label: (duration in 20 ms frames, peak dB, median voiced f0) over its region, the span
    from the midpoint with the previous label's onset to the midpoint with the next one."""
    if first is None or any(x is None for x in first): return None
    on = first + [b_fr]; out = []
    for j, c in enumerate(labels):
        if c not in VOW: continue
        s = (on[j - 1] + on[j]) / 2 if j else on[j] - 1; e = (on[j] + on[j + 1]) / 2
        a10, b10 = int(s * 2), max(int(s * 2) + 1, int(e * 2))
        d = db[a10:b10]; p = f0[a10:b10]; p = p[p > 0]
        out.append((j, e - s, float(d.max()) if len(d) else -100.0, float(np.median(p)) if len(p) else np.nan))
    return out

# ---------------------------------------------------------------- one word
def scan_word(F, spans, i, targets, wav=None):
    """targets[j] = list of accepted class lists for word j (the first is shown). Returns the word's row parts."""
    fr = lambda t: max(0, min(F.shape[0], int(round(t * SC.SR / SC.HOP))))
    def win(k):
        j0, j1 = max(0, i - k), min(len(spans) - 1, i + k)
        pre = [p for q in range(j0, i) for p in targets[q][0]]; post = [p for q in range(i + 1, j1 + 1) for p in targets[q][0]]
        return fr(spans[j0][0] - .04), fr(spans[j1][1] + .06), pre, post
    acc = [list(x) for x in targets[i] if x]
    if not acc: return None
    a1, b1, pre1, post1 = win(1)
    sc = batch_nll(F, a1, b1, [pre1 + x + post1 for x in acc]); E = acc[int(np.argmin(sc))]; cur = float(sc.min())
    H = list(E)
    for _ in range(MAX_EDITS):
        V = variants(H)
        if not V: break
        s = batch_nll(F, a1, b1, [pre1 + v + post1 for v in V]); k = int(np.argmin(s))
        if cur - s[k] <= MIN_STEP: break
        H, cur = V[k], float(s[k])
    P = align(E, H); edits = []
    W = {k: win(k) for k in WIDTHS}
    tot = {}
    for k, (a, b, pre, post) in W.items():
        s = batch_nll(F, a, b, [pre + E + post, pre + H + post]); tot[k] = round(float(s[0] - s[1]), 2)
    for q, (e, h, pos) in enumerate(P):
        if e == h: continue
        P2 = list(P); P2[q] = (e, e, pos); H2 = from_pairs(P2)
        m = []
        for k, (a, b, pre, post) in W.items():
            s = batch_nll(F, a, b, [pre + H2 + post, pre + H + post]); m.append(round(float(s[0] - s[1]), 2))
        op = 'sub' if e and h else 'del' if e else 'ins'
        edits.append(dict(op=op, pos=pos, e=e or '', h=h or '', gain=m))
    return dict(exp=''.join(E), heard=''.join(H), total=[tot[k] for k in WIDTHS], edits=edits, E=E)

def stress_feats(F, spans, i, E, wav, f0db):
    fr = lambda t: max(0, min(F.shape[0], int(round(t * SC.SR / SC.HOP))))
    a, b = fr(spans[i][0] - .04), fr(spans[i][1] + .06)
    first = viterbi(F, a, b, E)
    return vowel_feats(first, E, a, b, *f0db)

# ---------------------------------------------------------------- classes
PFX = 'ובכלמשה'
NUMW = re.compile(r'^(ו|ה|ב|כ|ל|מ|ש|וה|וב|וכ|ול|ומ|כש|שה|מה)?(אחד|אחת|שניים|שתיים|שני|שתי|שלוש|שלושה|שלושת|ארבע|ארבעה|ארבעת|חמש|חמישה|חמשת|שש|שישה|ששת|שבע|שבעה|שבעת|שמונה|שמונת|תשע|תשעה|תשעת|עשר|עשרה|עשרת|עשרים|שלושים|ארבעים|חמישים|שישים|שבעים|שמונים|תשעים|מאה|מאות|מאתיים|אלף|אלפים|אלפי|אלפיים|מיליון|מיליארד|חצי|רבע)$')
BGK = {('b', 'v'): 'ב', ('v', 'b'): 'ב', ('k', 'x'): 'כ', ('x', 'k'): 'כ', ('p', 'f'): 'פ', ('f', 'p'): 'פ'}

def edit_class(ed, word, E, prefix):
    e, h, pos, op = ed['e'], ed['h'], ed['pos'], ed['op']
    if op == 'sub' and (e, h) in BGK and BGK[(e, h)] in word: return 'begadkefat'
    if word[0] == 'ו' and pos == 0 and ((op == 'sub' and {e, h} <= set('uv')) or (op == 'ins' and h == 'v') or (op == 'del' and e == 'u')): return 'prefix vowel'
    early = pos <= 2 if word[0] == 'ו' and len(word) > 2 and word[1] in PFX else pos <= 1
    if prefix and early and ((e in VOW or not e) and (h in VOW or not h)): return 'prefix vowel'
    if (op == 'del' and e in VOW) or (op == 'ins' and h in VOW): return 'reduction (vowel dropped/added)'
    if op == 'sub' and e in VOW and h in VOW: return 'vowel e>a' if (e, h) == ('e', 'a') else 'vowel quality'
    return 'consonant'

def word_kind(w, rule, sent):
    if NUMW.match(w): return 'number'
    if sent and re.search('[A-Za-z]', sent): return 'name/loan (Latin sent)'
    if '׳' in w or "'" in w: return 'name/loan'
    if rule and re.search('name|surname|first name|Latin|loan|English|Persian|Dutch|ipa', rule.get('why', ''), re.I): return 'name/loan'
    if rule and isinstance(rule.get('say'), str) and rule['say'].startswith('ipa:'): return 'name/loan'
    return 'word'

def sent_form(sent, w):
    if not sent: return 'plain'
    if re.search('[A-Za-z]', sent): return 'latin'
    if NQ.MARKS.search(sent): return 'pointed'
    return 'plain' if NQ.plain(sent) == w else 'respelled'

# ---------------------------------------------------------------- targets per film
def film_targets(film, rules):
    """{ch: [dict(w, acc=[class lists], niq, src, rule, prefix, stress, iso)]} from the script's context niqqud."""
    import guard as G
    script = json.load(open(f'{film}/script.json', encoding='utf-8'))
    Rl, best_of = C.readings([c['text'] for c in script['chapters']])
    out = {}
    for c, W in zip(script['chapters'], Rl):
        ch = c['id']; I = G.intended_for(ch, W, rules); occ = {}; L = []
        for k, ((a, w, rd), (src, acc, shown)) in enumerate(zip(W, I)):
            occ[w] = occ.get(w, 0) + 1; nxt = W[k + 1][1] if k + 1 < len(W) else ''
            rule = rules.get(f'{ch}:{w}#{occ[w]}') or rules.get(f'{w}@{nxt}') or rules.get(w)
            ctx = rd[0][1]
            if src == 'rule' and not str(shown).startswith('ipa:'): ipa = NQ.g2p(N(shown))
            elif src == 'rule': ipa = shown[4:]
            else: ipa = NQ.g2p(ctx)
            cls_st, st = ipa_classes_stress(ipa)
            L.append(dict(w=w, acc=[list(x) for x in acc], niq=shown, ctx=ctx, src=src, rule=rule, prefix='|' in ctx[:6], stress=st, stress_cls=cls_st, o=occ[w], at=a))
        out[ch] = L
    return out, script

def iso_reading(w, cache={}):
    """The diacritizer's reading of the word alone (its default, out of context)."""
    if w not in cache:
        t, P = NQ.letters(w); cache[w] = NQ.word_readings(w, P, 0)[0][1]
    return cache[w]

# ---------------------------------------------------------------- what the voice was told to say
PFX_SAY = {'ו': 've', 'ב': 'be', 'ל': 'le', 'כ': 'ke', 'מ': 'me', 'ש': 'ʃe', 'ה': 'ha'}
LAT = [('kh', 'x'), ('ch', 'x'), ('sh', 'ʃ'), ('ts', 'ts'), ('tz', 'ts'), ('zh', 'ʒ'), ('ph', 'f'), ('j', 'dʒ'), ('y', 'j'), ('w', 'v'),
       ('c', 'k'), ('q', 'k'), ('x', 'ks'), ('ou', 'u'), ('ee', 'i'), ('oo', 'u')]
def latin_cls(word):
    """Latin spelling -> rough classes (Rafael -> rafael): the sounds a Latin name was sent to get"""
    w = word.lower(); out = []; i = 0
    while i < len(w):
        for a, b in LAT:
            if w.startswith(a, i): out += [b] if b in CL else list(b); i += len(a); break
        else:
            c = w[i]; i += 1
            if c in CL: out.append(c)
    if len(out) > 1 and out[-1] == 'h' and out[-2] in VOW: out.pop()   # final -eh, -ah
    return out

def sent_targets(t, sent):
    """Accepted readings: the film rule or the context reading; a word sent in Latin is judged against its Latin
    sounds (not the diacritizer's guess at a foreign name); a word sent pointed (a decision by hand or by the planner)
    also accepts the reading it was pointed for, unless a rule decided it."""
    acc = [list(x) for x in (t['acc'] or [[]])]
    if sent and re.search('[A-Za-z]', sent):
        m = re.match(r'^([א-ת֑-ׇ]*?)[־\-]?([A-Za-z].*)$', sent)
        if m:
            lc = prefix_cls(m.group(1)) + latin_cls(m.group(2))
            if t['src'] != 'rule': acc = [lc]
            elif lc not in acc: acc.append(lc)
    elif sent and NQ.MARKS.search(sent) and t['src'] != 'rule':
        sc = list(C.cls(N(sent)))
        if sc and sc not in acc: acc.append(sc)
    return acc

def TOKS(s): return re.findall('ts|dʒ|tʃ|.', s)

PV = {'ְ': 'e', 'ַ': 'a', 'ָ': 'a', 'ִ': 'i', 'ֻ': 'u', 'ֶ': 'e', 'ֵ': 'e', 'ֹ': 'o'}
def prefix_cls(pre):
    """the Hebrew prefix letters before a Latin word (ל־, בְּ־, וּ, הַ־): their consonant and vowel"""
    out = []; pre = pre.replace('־', '')
    for k, ch in enumerate(pre):
        if 'א' <= ch <= 'ת':
            marks = ''
            for c in pre[k + 1:]:
                if 'א' <= c <= 'ת': break
                marks += c
            if ch == 'ו' and ('ּ' in marks and not any(c in PV for c in marks)): out.append('u'); continue
            base = {'ו': 'v', 'ב': 'b', 'ל': 'l', 'כ': 'k', 'מ': 'm', 'ש': 'ʃ', 'ה': 'h'}.get(ch, '')
            v = next((PV[c] for c in marks if c in PV), None) or PFX_SAY.get(ch, 'xe')[-1]
            out += TOKS(base) + [v]
    return out

# ---------------------------------------------------------------- whole takes
_F0 = {}
def _f0_cached(audio):
    if audio not in _F0: _F0.clear(); _F0[audio] = f0_track(SC.load(audio))
    return _F0[audio]

def scan_spans(audio, spans, T, words_meta, film_kind='tts', want_stress=True):
    """audio path, spans [(t0, t1)], T = target dicts aligned with spans. Returns rows."""
    F = SC.frames_cached(audio)
    f0db = _f0_cached(audio) if want_stress else None
    targets = [sent_targets(t, m.get('sent')) for t, m in zip(T, words_meta)]
    rows = []
    for i in range(len(spans)):
        r = scan_word(F, spans, i, targets)
        if r is None: continue
        t = T[i]; meta = words_meta[i]
        edits = r['edits']
        for ed in edits: ed['cls'] = edit_class(ed, t['w'], r['E'], t['prefix'])
        row = dict(meta, w=t['w'], exp=r['exp'], heard=r['heard'], total=r['total'], edits=edits, src=t['src'], niq=t['niq'],
                   prefix=t['prefix'], kind=word_kind(t['w'], t.get('rule'), meta.get('sent')), form=sent_form(meta.get('sent'), t['w']),
                   E=r['E'], st=t.get('stress') if r['E'] == t.get('stress_cls') else None)
        if want_stress and t.get('stress') is not None and r['E'] == t['stress_cls']:
            nxt = spans[i + 1][0] if i + 1 < len(spans) else 1e9
            vf = stress_feats(F, spans, i, r['E'], None, f0db)
            row['stress'] = dict(exp=t['stress'], vf=vf, final=bool(nxt - spans[i][1] > .2))
        rows.append(row)
    return rows
