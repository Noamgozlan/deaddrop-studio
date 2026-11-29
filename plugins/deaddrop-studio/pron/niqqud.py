# Context niqqud with competing readings.
# The diacritizer is Dicta's dictabert-large-char-menaked as exported by the phonikud project (phonikud-onnx, ONNX,
# CPU), which also predicts stress and vocal shva. Unlike phonikud_onnx.Phonikud.add_diacritics, this keeps the
# per-letter probabilities, so every word also gets the readings the model itself found plausible (second-best mark on
# a letter, shin/sin, vocal shva), plus the confusions a TTS voice makes (b/v, k/kh, p/f: dagesh on/off).
# Every reading is turned into phonemes with phonikud's rule-based G2P.
import os, re, unicodedata
import numpy as np
os.environ.setdefault('HF_HUB_DISABLE_SYMLINKS_WARNING', '1')
from huggingface_hub import hf_hub_download
from phonikud_onnx.model import OnnxModel, NIKUD_CLASSES, SHIN_CLASSES, MAT_LECT_TOKEN, STRESS_CHAR, VOCAL_SHVA_CHAR, PREFIX_CHAR, is_hebrew_letter
from phonikud import phonemize

_model = None
def model():
    global _model
    if _model is None: _model = OnnxModel(hf_hub_download('thewh1teagle/phonikud-onnx', 'phonikud-1.0.onnx'))
    return _model

MARKS = re.compile(r'[\u0591-\u05C7|]')
def plain(s): return MARKS.sub('', s)
def softmax(x): e = np.exp(x - x.max(-1, keepdims=True)); return e / e.sum(-1, keepdims=True)

def letters(text):
    """Per-letter predictions for a plain text: {char index: dict(nikud=probs, shin=probs, stress, shva, prefix)}."""
    m = model(); text = plain(text)
    enc = m.tokenizer.encode(text)
    inputs = {'input_ids': np.array([enc.ids], np.int64), 'attention_mask': np.ones((1, len(enc.ids)), np.int64), 'token_type_ids': np.zeros((1, len(enc.ids)), np.int64)}
    out = dict(zip(m.output_names, m.session.run(m.output_names, inputs)))
    nk, sh, ad = softmax(out['nikud_logits'][0]), softmax(out['shin_logits'][0]), 1 / (1 + np.exp(-out['additional_logits'][0]))
    res = {}
    for i, (a, b) in enumerate(enc.offsets):
        if b - a == 1 and is_hebrew_letter(text[a]): res[a] = dict(nikud=nk[i], shin=sh[i], stress=ad[i][0], shva=ad[i][1], prefix=ad[i][2])
    return text, res

def render(ch, nik, shin, stress, shva, prefix):
    if nik == MAT_LECT_TOKEN: nik = '' if ch not in 'אוי' else None
    if nik is None: return ch  # mater lectionis: the letter alone
    return ch + (SHIN_CLASSES[shin] if ch == 'ש' else '') + nik + (STRESS_CHAR if stress else '') + (VOCAL_SHVA_CHAR if shva else '') + (PREFIX_CHAR if prefix else '')

def word_readings(word, preds, start, p_alt=0.06, max_alts=12):
    """word: plain letters; preds from letters(); start: char index of the word in the text.
    Returns [(label, niqqud text)] with the model's best first ('best'), then alternatives."""
    L = []
    for k, ch in enumerate(word):
        p = preds.get(start + k)
        if p is None: L.append(None); continue
        L.append(dict(ch=ch, nik=int(p['nikud'].argmax()), shin=int(p['shin'].argmax()), stress=p['stress'] > .5, shva=p['shva'] > .5, prefix=p['prefix'] > .5, p=p))
    def build(over=None):
        s = ''
        for k, x in enumerate(L):
            if x is None: s += word[k]; continue
            y = dict(x); y.update((over or {}).get(k, {}))
            s += render(y['ch'], NIKUD_CLASSES[y['nik']], y['shin'], y['stress'], y['shva'], y['prefix'])
        return s
    out = [('best', build())]
    alts = []
    for k, x in enumerate(L):
        if x is None: continue
        pr = x['p']['nikud']
        for c in np.argsort(-pr)[1:4]:
            if pr[c] >= p_alt: alts.append((float(pr[c]), f'{k}:{NIKUD_CLASSES[c] or "-"}', {k: {'nik': int(c)}}))
        if x['ch'] == 'ש' and x['p']['shin'].min() >= p_alt: alts.append((float(x['p']['shin'].min()), f'{k}:shin/sin', {k: {'shin': 1 - x['shin']}}))
        if .15 < x['p']['shva'] < .85: alts.append((.5, f'{k}:shva', {k: {'shva': not x['shva']}}))
        # the voice's usual slips: dagesh on/off in ב כ פ (b/v, k/kh, p/f)
        if x['ch'] in 'בכפ':
            nk = NIKUD_CLASSES[x['nik']]; tog = nk[1:] if nk.startswith('\u05bc') else '\u05bc' + nk
            if tog in NIKUD_CLASSES: alts.append((.05, f'{k}:dagesh', {k: {'nik': NIKUD_CLASSES.index(tog)}}))
    # generic vowel swaps on the first and the last vowelled letter: a<->e and shva<->kamatz (nasi/nesi, yashen/yashan, toda/tode)
    A, E = ['ַ', 'ָ', 'ֲ'], ['ֵ', 'ֶ', 'ֱ']
    vl = [k for k, x in enumerate(L) if x is not None and NIKUD_CLASSES[x['nik']].replace('ּ', '') in A + E + ['ְ']]
    for k in dict.fromkeys(vl[:1] + vl[-1:]):
        nk = NIKUD_CLASSES[L[k]['nik']]; dg = 'ּ' if nk.startswith('ּ') else ''; v = nk.replace('ּ', '')
        for w in ([E[0], E[1]] if v in A else [A[1], A[0]] if v in E else [A[1]]) + (['ְ'] if v == A[1] else []):
            if dg + w in NIKUD_CLASSES: alts.append((.04, f'{k}:{v}>{w}', {k: {'nik': NIKUD_CLASSES.index(dg + w), 'shva': False}}))
    for _, lab, ov in sorted(alts, key=lambda a: -a[0])[:max_alts]: out.append((lab, build(ov)))
    return out

def g2p(niqqud_word):
    try: return phonemize(niqqud_word)
    except Exception: return ''
