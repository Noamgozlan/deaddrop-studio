# General pronunciation rules: how a Hebrew word is written for the voice (ElevenLabs v4, one Hebrew voice), decided by its
# letters, its grammar and its word class, never by a word list. Used by build_say.py (default; --legacy turns it off).
#
# Measured during development on a few narrations of one voice (a small sample; re-measure on your own voice):
#   * the voice reads a plain common word right far more often than a fully pointed one: full niqqud flips the dagesh
#     of ב כ פ (hafkuda, sheferka, mefakfekim) and is read letter by letter;
#   * what it gets wrong in plain text is mostly what the letters do not say: the prefix vowel (בשוק said bashuk,
#     במכתב bamikhtav), the ב כ פ right after a prefix (לבית said le-bet, לכמה le-kama, ובגללה u-biglala), the consonantal
#     vav (מוותרת said mevoteret), and homographs.
# So each rule adds the fewest marks that remove one specific doubt, and leaves every other letter plain.
#
#   P  prefix vowel   the prefix letters ב כ ל ו (the diacritizer's '|') keep their vowel: בְּשוק, בַּבית, וּמחפשים.
#                     ש מ ה (she-, me-/mi-, the article) stay plain: they were read right.
#   B  begadkefat     a ב כ פ right after the prefix (or the word's first letter after ו) whose reading is the spirant is
#                     written with the letter of its sound when one exists: כ -> ח (x), ב -> ו (v), with its vowel mark
#                     (לכמה -> לְחַמה, לבית -> לְוֵית, ובכירים -> וּוְכירים); a vocal shva (after the conjunction's shuruk)
#                     becomes a segol so it is said (וּוֶנובמבר), a silent shva after a short prefix vowel stays a shva
#                     (לבדיקה -> לִוְדיקה, liv-di-ka, never li-ve-dika); a פ spirant keeps its vowel and no dagesh; a stop
#                     keeps its dagesh mark (בכנסת -> בַּכּנסת). Inside the word ב כ פ stay plain: the voice knows common words.
#   V  vav letters    a consonantal vav (ו with a vowel, or וו) keeps its vowel mark: מוַותרת, ומוַודאת.
#   H  homograph      a word the diacritizer itself doubts (another vowel at some letter with p >= 0.25), that reads two
#                     ways in the script, or whose reading a film rule decided against the diacritizer, keeps the marks of
#                     the doubted letters only; a ב כ פ inside the word gets its vowel without a dagesh (the voice flips a
#                     written dagesh, but without the vowel it said ha-misper); never on a vowel
#                     letter ו/י or the letter before a vowel-letter vav (the letter already says the vowel).
#   D  doubled word   the same word twice within two words (חלק אחרי חלק, אחת אחת) gets one form, pointed in full,
#                     so both are read alike and right.
#   N  numbers        plain (the voice knows number words; niqqud made them choppy).
#   L  names, loans   by the film's rules (Latin as a last resort, as for יוני -> Yuni), never by these rules.
import re, unicodedata
N = lambda x: unicodedata.normalize('NFC', x)
LET = re.compile('[א-ת]')
DAGESH, RAFE, METEG, STRESS = 'ּ', 'ֿ', 'ֽ', '֫'
VOWELS = set('ְֱֲֳִֵֶַָׇֹֺֻ')
PREFIX_LETTERS = set('בכלמשו')
NUMW = re.compile(r'^(ו|ה|ב|כ|ל|מ|ש|וה|וב|וכ|ול|ומ|כש|שה|מה)?(אחד|אחת|שניים|שתיים|שתים|שני|שתי|שלוש|שלושה|שלושת|ארבע|ארבעה|ארבעת|חמש|חמישה|חמשת|שש|שישה|ששת|שבע|שבעה|שבעת|שמונה|שמונת|תשע|תשעה|תשעת|עשר|עשרה|עשרת|עשרים|שלושים|ארבעים|חמישים|שישים|שבעים|שמונים|תשעים|מאה|מאות|מאתיים|אלף|אלפים|אלפי|אלפיים|מיליון|מיליארד|חצי|רבע)$')

def clusters(niq):
    """'בְּֽ|שׁ֫וּק' -> [('ב', 'ְּ', True), ('ש', 'ׁ', False), ...]: letter, its marks (no meteg or stress), in prefix."""
    out, pre = [], '|' in niq
    for ch in niq:
        if ch == '|': out = [(l, m, True) for l, m, _ in out]; pre = False; continue
        if LET.match(ch): out.append([ch, '', False]); continue
        if out and ch not in (METEG, STRESS): out[-1][1] += ch
    return [(l, m, p) for l, m, p in out]

def render(cl, keep, swap=None):
    s = ''
    for k, (l, m, _) in enumerate(cl):
        l2 = (swap or {}).get(k, l)
        s += l2 + (m.replace(DAGESH, '') if l2 != l else m) if k in keep else l2
    return N(s)

def doubted(word, preds, start, p_min=0.25):
    """letters the diacritizer itself doubts: its second choice of vowel at that letter has p >= p_min"""
    import numpy as np
    out = set()
    for k in range(len(word)):
        p = preds.get(start + k)
        if p is None: continue
        q = np.sort(p['nikud'])[::-1]
        if q[1] >= p_min: out.add(k)
    return out

def shva_na(prev):
    """Is the shva on the letter after this prefix letter vocal (na)? Vocal after a long vowel: the conjunction's shuruk
    (וּבְנובמבר = u-ve-november), kamatz, tsere, holam. Silent (nach) after a short vowel, which closes the syllable: the
    hiriq a prefix takes before a shva (לִבְדיקה, בִּכְתב, כִּפְ), patah, segol. Unknown (no vowel written) counts as silent."""
    l, m, _ = prev
    if l == 'ו' and DAGESH in m and not (set(m) & VOWELS): return True   # shuruk
    return bool(set(m) & set('ֵָֹ'))

def general_form(word, rd, kind='word', homograph=False, doubled=False, dz=(), overrides=None):
    """word: plain script word; rd: the diacritizer's readings [(label, niqqud)], best first. Returns (form, tags)."""
    if kind in ('number', 'function') or NUMW.match(word): return word, ['N']
    best = rd[0][1]; cl = clusters(best)
    if len(cl) != len(word) or ''.join(l for l, _, _ in cl) != word: return word, ['plain (letters differ)']
    keep, swap, full, tags = set(), {}, {}, []; nodag = set()
    npre = sum(1 for _, _, p in cl if p)
    if not npre and overrides and '|' in overrides:   # a rule's reading has no prefix bar: take the diacritizer's
        npre = sum(1 for _, _, p in clusters(overrides) if p); cl = [(l, m, k < npre) for k, (l, m, _) in enumerate(cl)]
    if not npre and word[0] == 'ו' and len(word) > 2 and (DAGESH in cl[0][1] or 'ְ' in cl[0][1]): npre = 1   # the conjunction
    # P: prefix vowel (ב כ ל: be-/ba-, le-/la-, ke-/ka-; the conjunction ו: ve-/u-). ש מ ה keep their fixed vowel plain.
    if npre:
        for k in range(npre):
            if cl[k][0] in 'בכלו' and (any(c in VOWELS for c in cl[k][1]) or (cl[k][0] == 'ו' and DAGESH in cl[k][1])): keep.add(k)
        if keep: tags.append('P')
    # B: a ב כ פ right after a prefix letter (a prefix ב itself after ו, or the first letter of the stem)
    pos = [k for k in range(1, npre + 1) if k < len(cl) and cl[k][0] in 'בכפ' and cl[k - 1][2] and not (k == 1 and cl[0][0] == 'ה')]
    for k in pos[:1]:
        l, m, _ = cl[k]
        if DAGESH not in m:   # the reading wants the spirant: v, x, f -> the letter of the sound
            if l == 'כ': swap[k] = 'ח'
            elif l == 'ב': swap[k] = 'ו'
            # a sound letter with a VOCAL shva (shva na) gets a segol, so it is said (וּוְ was swallowed: u-november).
            # A shva after a short prefix vowel is silent (shva nach, a closed syllable: לִבְדיקה = liv-di-ka): the sound
            # letter keeps its shva and no vowel is added (the segol gave li-ve-dika, in a listening test).
            if l in 'בכ' and 'ְ' in m and shva_na(cl[k - 1]): full[k] = 'ֶ'
            # two shvas cannot open a word: a prefix ב כ ל with a shva before this shva takes a hiriq (the diacritizer's
            # בְּכְלום is bikh-lum, בִּחְלום)
            pl, pm, pp = cl[k - 1]
            if 'ְ' in m and 'ְ' in pm and pl in 'בכל' and k - 1 == 0: cl[k - 1] = (pl, pm.replace('ְ', 'ִ'), pp)
        keep.add(k); keep |= {j for j in range(npre) if cl[j][0] in 'בכלוש'}; tags.append('B')   # a stop keeps its dagesh: בַּכּנסת
    # V: consonantal vav with a vowel inside the word
    for k, (l, m, p) in enumerate(cl):
        if l == 'ו' and k > 0 and not p and any(c in VOWELS - {'ֹ'} for c in m) and DAGESH not in m:
            keep.add(k); tags.append('V')
    # H: the diacritizer doubts a letter, or the script reads the word two ways
    dz = set(dz)
    if overrides:   # a film rule decided the reading against the diacritizer: mark the letters where they differ
        oc = clusters(overrides)
        if len(oc) == len(cl): dz |= {k for k in range(len(cl)) if cl[k][1].replace(DAGESH, '') != oc[k][1].replace(DAGESH, '') or (DAGESH in cl[k][1]) != (DAGESH in oc[k][1]) and cl[k][0] in 'בכפ'}
    if homograph or dz:
        ks = dz if dz else {k for k, (l, m, _) in enumerate(cl) if m}
        # a vowel letter (ו as o/u, י as i) already says its vowel: its marks are never added
        mater = {k for k, (l, m, _) in enumerate(cl) if l in 'וי' and k > 0 and not (set(m) & (VOWELS - {'ֹ'}))}
        before_mater = {k - 1 for k in mater if cl[k][0] == 'ו' and set(cl[k - 1][1]) <= set('ׇָֹֻ')}
        bgk = {k for k, (l, m, _) in enumerate(cl) if l in 'בכפ' and k > 0}   # measured: marks on ב כ פ inside a word flip their dagesh
        keep |= ks - mater - before_mater; tags.append('H')
        # a doubted ב כ פ inside the word keeps its vowel but no dagesh mark: the voice flips a written dagesh
        # (hafkuda, sheferka), yet without the vowel it said ha-misper for המספר (measured in a listening test)
        nodag = (ks & bgk)
    # D: doubled word, one full form
    if doubled: keep = {k for k, (l, m, _) in enumerate(cl) if m}; tags.append('D')
    if not keep: return word, ['plain']
    if full: cl = [(l, (m.replace('ְ', full[k]) if k in full else m), p) for k, (l, m, p) in enumerate(cl)]
    if nodag: cl = [(l, (m.replace(DAGESH, '') if k in nodag else m), p) for k, (l, m, p) in enumerate(cl)]
    return vav_vowels(render(cl, keep, swap)), tags

def vav_vowels(n):
    """a holam, kubutz or kamatz katan written before a vowel letter vav goes onto the vav (full spelling), as in
    build_say.clean: וְכֻולן -> וְכוּלן"""
    # NFC puts a dagesh AFTER a kubutz or holam (פֻּ is פ + kubutz + dagesh), so the dagesh may stand on either side
    n = re.sub('([א-ת])(ּ?)[ֳׇֹ](ּ?)ו(?![֑-ׇ])', '\\1\\2\\3וֹ', n)
    n = re.sub('([א-ת])(ּ?)ֻ(ּ?)ו(?![֑-ׇ])', '\\1\\2\\3וּ', n)
    return N(n.replace('ׇ', 'ֹ'))
