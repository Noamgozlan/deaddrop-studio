# The guard's core: one word, its intended readings and its competitors, scored against the audio.
import re
import niqqud as NQ, score as SC

WORD = re.compile(r'[א-ת׳]+')
SENT = re.compile(r'[א-ת׳֑-ׇA-Za-z־\-]+')
WINDOWS = (0, 1, 2)  # neighbours on each side: the verdict must hold at every width, or it is reported as unstable

def ops(a, b):
    """Edit operations turning class list a (intended) into b (competitor): ['sub a>e', 'del h', ...]."""
    n, m = len(a), len(b); D = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1): D[i][0] = i
    for j in range(m + 1): D[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1): D[i][j] = min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] != b[j - 1]))
    out = []; i, j = n, m
    while i or j:
        if i and j and D[i][j] == D[i - 1][j - 1] + (a[i - 1] != b[j - 1]):
            if a[i - 1] != b[j - 1]: out.append(f'sub {a[i - 1]}>{b[j - 1]}')
            i, j = i - 1, j - 1
        elif i and D[i][j] == D[i - 1][j] + 1: out.append(f'del {a[i - 1]}'); i -= 1
        else: out.append(f'ins {b[j - 1]}'); j -= 1
    return sorted(out)

# Kinds of difference that do NOT count as a misreading. Measured on native news speech (control.py): there the
# speaker is right, yet these win often, because the phoneme model hears a reduced vowel or schwa as "a" (sub e>a),
# and because fluent speech drops or adds a vocal shva (del/ins e), the article's h and its vowel (del h, del a after h).
NOISE = {'sub e>a', 'del e', 'ins e', 'del h', 'ins h',
         # calibration: an 'a' added or dropped is a vocal shva or a hataf said or swallowed; on the
         # native-speech control these were the two most frequent wins (del a 18, ins a 7 of 477 native words)
         'ins a', 'del a'}
def counts(ops_, intended=None, prefix=False):
    """True when a competitor's differences include at least one that is not speech variation. prefix: the word starts
    with a prefix letter (the diacritizer's '|'), whose vowel (ba-/be-, la-/le-) is reduced in fluent speech."""
    rest = [o for o in ops_ if o not in NOISE]
    if prefix and rest == ['sub a>e']: rest = []
    if sorted(rest) in (['ins v', 'sub u>e'], ['del v', 'sub e>u']): rest = []  # the conjunction said u- or ve-
    if intended and intended[:2] == ('h', 'a'): rest = [o for o in rest if o != 'del a'] if 'del a' in rest and rest.count('del a') == 1 else rest
    return bool(rest)

def _prefix_vowel(a, b):
    """the single a>e substitution is the second sound of the word (the prefix's vowel)"""
    return len(a) > 1 and len(a) == len(b) and a[1] == 'a' and b[1] == 'e' and a[:1] == b[:1] and a[2:] == b[2:]

def readings(texts):
    """Context niqqud for a list of texts -> per text [(start, word, [(label, niqqud)])] and {word: set(best readings)}."""
    R, best = [], {}
    for t in texts:
        text, P = NQ.letters(t); L = []
        for m in WORD.finditer(text):
            rd = NQ.word_readings(m.group(), P, m.start()); L.append((m.start(), m.group(), rd)); best.setdefault(m.group(), set()).add(rd[0][1])
        R.append(L)
    return R, best

def cls(niq): return tuple(SC.phones_to_classes(NQ.g2p(niq)))

def check(F, spans, W, intended, best_of, sent=None, accept=None):
    """F: frame class log-scores of the take; spans: [(t0, t1)] per word; W: [(start, word, readings)];
    intended: [(source, [class tuples accepted], niqqud shown)] per word; best_of: {word: readings elsewhere};
    sent: the text sent per word (or None). Returns one row per word."""
    T = F.shape[0]; fr = lambda t: max(0, min(T, int(round(t * SC.SR / SC.HOP))))
    rows = []
    for i, (a, w, rd) in enumerate(W):
        src, acc, shown = intended[i]; acc = [tuple(x) for x in acc if x]
        cands = {}
        for lab, r in rd: cands.setdefault(cls(r), (lab, r))
        for r in best_of.get(w, ()): cands.setdefault(cls(r), ('elsewhere', r))
        if sent and sent[i] and NQ.MARKS.search(sent[i]) and not re.search('[A-Za-z]', sent[i]): cands.setdefault(cls(sent[i]), ('sent', sent[i]))
        for x in acc: cands.pop(x, None)
        pfx = '|' in (rd[0][1][:4])
        if acc: cands = {c: v for c, v in cands.items() if counts(ops(list(acc[0]), list(c)), acc[0], pfx and ops(list(acc[0]), list(c)) == ['sub a>e'] and _prefix_vowel(list(acc[0]), list(c)))}
        cands.pop((), None)
        verdicts = []
        for k in WINDOWS:
            j0, j1 = max(0, i - k), min(len(W) - 1, i + k)
            f0, f1 = fr(spans[j0][0] - .04), fr(spans[j1][1] + .06)
            pre = [p for q in range(j0, i) for p in intended[q][1][0]]; post = [p for q in range(i + 1, j1 + 1) for p in intended[q][1][0]]
            n_int = min(SC.nll(F, f0, f1, pre + list(x) + post) for x in acc) if acc else float('inf')
            sc = sorted((SC.nll(F, f0, f1, pre + list(c) + post), c) for c in cands)
            verdicts.append((n_int, sc))
        # the decision uses the widest window; the others say whether it is stable
        n_int, sc = verdicts[-1]
        # open check: how far the intended reading is from what the word sounds like with nothing imposed (garbles that
        # no listed competitor covers); word frames only, neighbours excluded
        g0, g1 = fr(spans[i][0] - .02), fr(spans[i][1] + .04)
        free = SC.greedy(F, g0, g1, as_list=True)
        n_w = min(SC.nll(F, g0, g1, list(x)) for x in acc) if acc else float('inf')
        n_free = SC.nll(F, g0, g1, free) if free else float('inf')
        far = round(n_w - n_free, 2) if acc and free and counts(ops(list(acc[0]), free), acc[0]) else 0.0
        best = sc[0] if sc else (float('inf'), None)
        deltas = [v[0] - (v[1][0][0] if v[1] else float('inf')) for v in verdicts]
        c = best[1]
        rows.append(dict(i=i, w=w, t=round(spans[i][0], 2), src=src, intended=shown, want=''.join(acc[0]) if acc else '',
                         heard=SC.greedy(F, fr(spans[i][0] - .02), fr(spans[i][1] + .04)), sent=sent[i] if sent else None,
                         delta=round(deltas[-1], 2) if c else None, far=far, deltas=[round(d, 2) for d in deltas] if c else [],
                         comp=dict(how=cands[c][0], niq=cands[c][1], cls=''.join(c), ops=ops(list(acc[0]), list(c)) if acc else []) if c else None))
    return rows
