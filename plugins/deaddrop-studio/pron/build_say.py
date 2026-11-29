# Builds the text to voice (say.json) with niqqud by context on every word that needs it, the same form for the same
# word in the same meaning across the whole script.
# DEFAULT: the general rules of general.py (P prefix vowel, B begadkefat after a prefix, V consonantal vav,
# H homograph letters only, D doubled words, N numbers plain, L names by the film's rules): the fewest marks that remove
# one doubt, every other letter plain. The film's rules still decide readings ('say') and names ('send').
# --legacy: the behaviour described below.
#   python build_say.py <film dir> --rules rules.json [--prev say.json] [--flags guard_dir] [--out say.json]
# For each word occurrence, in this order:
#   1. a rule with 'send' (names whose spelling was tested on the voice, Latin names) -> that;
#      a rule whose reading is a pointed form -> that form;
#   2. a word flagged by the guard in a take, a homograph (its context readings differ within the script), or a word
#      the previous text had pointed differently from its context reading -> the diacritizer's context niqqud, cleaned;
#   3. a word the previous text had pointed the same way -> kept (proven on the voice); otherwise plain.
# Writes say.json ({ch: {text, words: [{w, say, a, b, oa, ob}]}}) and prints what changed and the consistency check.
import sys, os, re, json, argparse, collections, unicodedata
N = lambda x: unicodedata.normalize('NFC', x)
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import niqqud as NQ, score as SC, core as C, general as GN

def clean(n):
    """Diacritizer output -> text the voice reads well: no prefix bars, stress or meteg marks; kamatz katan and holam or
    kubutz written before a vowel letter vav moved onto the vav (full spelling)."""
    n = n.replace('|', '').replace('֫', '').replace('ֽ', '')
    n = re.sub('([א-ת]ּ?)[ֳׇֹ]ו(?![֑-ׇ])', '\\1וֹ', n)   # Xׇו / Xֳו / Xֹו -> Xוֹ
    n = re.sub('([א-ת]ּ?)ֻו(?![֑-ׇ])', '\\1וּ', n)               # Xֻו -> Xוּ
    n = n.replace('ׇ', 'ֹ')                                                       # remaining kamatz katan -> holam
    return n

NUMBERS = set('אחד אחת שניים שתיים שלוש שלושה ארבע ארבעה חמש חמישה שש שישה שבע שבעה שמונה תשע תשעה עשר עשרה עשרים שלושים שמונים מאתיים אלפיים ושבע ושש וארבע וחצי ושלושה תשעה כשבעה כארבע כמאתיים בשבע בשלושה באחד בתשעה לשלושים משמונים מעשרים העשרים'.split())
FUNCTION = set('את של על זה זו הוא היא הם לא גם כל אם או כי מה מי רק עוד כך כמו אבל אז ואז עם'.split())

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('film'); ap.add_argument('--rules', required=True); ap.add_argument('--prev')
    ap.add_argument('--flags'); ap.add_argument('--out'); ap.add_argument('--point', help='json list of words to point by context (e.g. a planner homograph list)')
    ap.add_argument('--legacy', action='store_true', help='the old behaviour (before the general rules): whole words pointed by context when flagged or homographs, else plain or kept. Default: the general rules of general.py')
    A = ap.parse_args(); F = A.film
    script = json.load(open(f'{F}/script.json', encoding='utf-8'))
    rules = {k: v for k, v in json.load(open(A.rules, encoding='utf-8')).items() if not k.startswith('_')}
    prev = json.load(open(A.prev, encoding='utf-8')) if A.prev else {}
    Rl, best_of = C.readings([c['text'] for c in script['chapters']])
    homog = {w for w, rs in best_of.items() if len({C.cls(r) for r in rs}) > 1}
    if A.point: homog |= set(json.load(open(A.point, encoding='utf-8')))
    # flagged = words the guard found read wrong (a counting difference), in any chapter
    flagged = set()
    if A.flags:
        for c in script['chapters']:
            p = f'{A.flags}/{c["id"]}.json'
            if os.path.exists(p): flagged |= {r['w'] for r in json.load(open(p, encoding='utf-8')) if r.get('flag') == 'wrong'}
    PREFIX = set('בלכומשה')
    def same_but_prefix(w, x, y):
        """x and y differ only in the prefix vowel (definite/indefinite: ba-/be-), which the guard cannot hear."""
        o = C.ops(list(C.cls(x)), list(C.cls(y)))
        V = 'aeiou'
        return w[0] in PREFIX and len(o) <= 1 and all((q[:3] == 'sub' and q[4] in V and q[6] in V) or (q[:3] in ('del', 'ins') and q[4] in V) for q in o)
    # pass 1: every occurrence's reading (its context classes) and what was sent before
    occs = []
    for c, W in zip(script['chapters'], Rl):
        ch = c['id']; occ = {}; pw = prev.get(ch, {}).get('words')
        _, Pl = NQ.letters(c['text']) if not A.legacy else (None, None)
        for i, (a, w, rd) in enumerate(W):
            occ[w] = occ.get(w, 0) + 1; nxt = W[i + 1][1] if i + 1 < len(W) else ''
            r = rules.get(f'{ch}:{w}#{occ[w]}') or rules.get(f'{w}@{nxt}') or rules.get(w)
            dbl = any(0 <= j < len(W) and W[j][1] == w for j in (i - 2, i - 1, i + 1, i + 2))
            occs.append(dict(ch=ch, i=i, a=a, w=w, o=occ[w], r=r, old=N(pw[i]['say']) if pw else w, dia=N(clean(rd[0][1])), rd=rd, dbl=dbl,
                             dz=GN.doubted(w, Pl, a) if Pl is not None else set()))
    # pass 2: one decision per word and reading, the same for every occurrence (consistency)
    groups = collections.defaultdict(list)
    for x in occs:
        rk = x['r'] and ('send' in x['r'] or not str(x['r']['say'] if not isinstance(x['r']['say'], list) else x['r']['say'][0]).startswith('ipa:'))
        x['form'] = N(x['r']['send']) if x['r'] and 'send' in x['r'] else N(x['r']['say'] if not isinstance(x['r']['say'], list) else x['r']['say'][0]) if rk else None
        groups[(x['w'], x['form'] or C.cls(x['dia']))].append(x)
    if not A.legacy:
        groups = collections.defaultdict(list)
        for x in occs: groups[(x['w'], x['form'] or C.cls(x['dia']), x['dbl'])].append(x)
    for key, G in groups.items():
        w = key[0]
        if not A.legacy:
            x0 = G[0]; r = x0['r']
            if x0['form'] is not None and r and 'send' in r: form, why = x0['form'], 'rule (send)'
            else:
                rd, ov = x0['rd'], None
                if x0['form'] is not None:   # a film rule decided the reading: write it by the general rules
                    ov = rd[0][1]; rd = [('rule', x0['form'])] + rd[1:]
                    if C.cls(ov) == C.cls(x0['form']): ov = None
                kind = 'number' if w in NUMBERS else 'function' if w in FUNCTION else 'word'
                form, tags = GN.general_form(w, rd, kind=kind, homograph=w in homog or w in flagged, doubled=x0['dbl'], dz=x0['dz'] if ov is None else set(), overrides=ov)
                why = 'general ' + '+'.join(tags)
            for x in G: x['s'], x['why'] = form, why
            continue
        if G[0]['form'] is not None: form, why = G[0]['form'], 'rule'
        else:
            olds = [x['old'] for x in G if x['old'] != w]
            proven = [o for o in olds if C.cls(o) == C.cls(G[0]['dia']) or same_but_prefix(w, o, G[0]['dia'])]
        if G[0]['form'] is not None: pass
        elif w in NUMBERS or w in FUNCTION: form, why = (collections.Counter(proven).most_common(1)[0][0], 'kept (proven form)') if proven else (w, 'plain (number / function word)')
        else:
            need = w in flagged or w in homog or bool(olds)
            if not need: form, why = w, 'plain'
            elif proven: form, why = collections.Counter(proven).most_common(1)[0][0], 'kept (proven form, same reading)'
            else: form, why = G[0]['dia'], 'context niqqud' + (' (flagged)' if w in flagged else ' (homograph)' if w in homog else ' (previous form read differently)')
        for x in G: x['s'], x['why'] = form, why
    out, changes, forms = {}, [], collections.defaultdict(set)
    for c, W in zip(script['chapters'], Rl):
        ch, text = c['id'], c['text']; say, words, last = '', [], 0
        for x in [o for o in occs if o['ch'] == ch]:
            a, w, s = x['a'], x['w'], x['s']; forms[w].add(s)
            if s != x['old']: changes.append((ch, w, x['o'], x['old'], s, x['why']))
            say += text[last:a]; sa = len(say); say += s; words.append({'w': w, 'say': s, 'a': sa, 'b': len(say), 'oa': a, 'ob': a + len(w)}); last = a + len(w)
        say += text[last:]; out[ch] = {'text': say, 'words': words}
    json.dump(out, open(A.out or f'{F}/say.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'{len(changes)} word occurrences changed from the previous text')
    for ch, w, o, old, s, why in changes: print(f'  {ch:<10} {w}#{o:<2} {old} -> {s}  ({why})')
    multi = {w: f for w, f in forms.items() if len(f) > 1}
    print(f'{len(multi)} words written in more than one way (each way is a different reading):')
    for w, f in sorted(multi.items()): print(f'  {w}: ' + ' | '.join(f'{x} [{"".join(C.cls(x)) if not re.search("[A-Za-z]", x) else x}]' for x in sorted(f)))
    print({k: (len(v['text']), len(NQ.plain(v['text']))) for k, v in out.items()})

if __name__ == '__main__': main()
