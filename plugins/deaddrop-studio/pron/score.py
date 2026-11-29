# Hears a take and scores competing phoneme readings of a word against it.
# Acoustic model: facebook/wav2vec2-lv-60-espeak-cv-ft (multilingual phoneme CTC). Its vocabulary has many spellings of
# the same Hebrew sound (r: ʁ ɣ r ɾ ɹ ...; kh: x χ ħ; e: e ɛ ə eː ...), so frames are scored in phoneme CLASSES: the
# probability of a class is the sum over its tokens. A reading is scored by CTC forced alignment (negative log
# likelihood) over a window that holds the word and its neighbours; the neighbours carry the same phones in every
# candidate, so only the word decides which reading wins. Lower is better.
import os, re, subprocess
import numpy as np
import torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2FeatureExtractor, Wav2Vec2CTCTokenizer
M = 'facebook/wav2vec2-lv-60-espeak-cv-ft'
SR, HOP = 16000, 320  # 20 ms frames
_fe = _tok = _model = None
def _load():
    global _fe, _tok, _model
    if _model is None:
        _fe = Wav2Vec2FeatureExtractor.from_pretrained(M); _tok = Wav2Vec2CTCTokenizer.from_pretrained(M); _model = Wav2Vec2ForCTC.from_pretrained(M).eval()
    return _fe, _tok, _model

# phoneme classes and the vocabulary tokens that count for each (a token may count for two, e.g. a diphthong)
CLASSES = {
 'a': 'a ɐ ɑ ʌ æ aː ɑː a5 ɑ5 a2 ä aɪ aʊ ɐ̃ ɑ̃ a. ɑɜ aɜ',
 'e': 'e ɛ ə eː e̞ ɛː ɜ ɜː ᵻ ə5 ə1 ə2 eɪ ɛɪ eə ei5 ɛ̃ œ',
 'i': 'i ɪ iː ɨ i5 i.5 i̪5 y ɪː iə iɛ5 i2 ᵻ ɪɹ',
 'o': 'o ɔ oː ɔː o̞ ɵ ø oʊ ɔɪ oɪ o5 ɔ̃ ou5 øː',
 'u': 'u ʊ uː ʉ ɯ u5 y ʊɹ uɜ ou5 oʊ aʊ',
 'p': 'p ph pʰ pː', 'b': 'b bʲ bː β', 'v': 'v w β ʋ vʲ ð', 'f': 'f ɸ fʲ',
 'k': 'k kh kʰ q c kʲ kː ɡ', 'g': 'ɡ ɣ k dʒ', 'x': 'x χ ħ ç xʲ h', 'h': 'h ɦ x ħ',
 'd': 'd ð dʲ ɾ t', 't': 't th tʰ θ tʲ t̪ tː d', 's': 's s. sʲ s̪ z ts', 'z': 'z s ʒ ʑ',
 'ʃ': 'ʃ ɕ ʂ tʃ ʒ s. ç', 'ʒ': 'ʒ dʒ ʃ', 'ts': 'ts ts. tsh s tʃ tɕ', 'tʃ': 'tʃ ts ʃ', 'dʒ': 'dʒ ʒ ɡ',
 'r': 'ʁ ɣ r ɾ ɹ ʀ ʎ l χ ɚ', 'l': 'l ɭ ʎ ɫ ɾ əl l̩ ɭʲ', 'm': 'm mʲ', 'n': 'n ŋ ɲ nʲ n̩ m', 'j': 'j aɪ eɪ ɔɪ oɪ ja ju i',
}
CL = list(CLASSES)
_mat = None
def _matrix():
    global _mat
    if _mat is None:
        _, tok, _ = _load(); v = tok.get_vocab(); W = np.zeros((len(v), len(CL)), np.float32)
        for c, toks in CLASSES.items():
            for t in toks.split():
                if t in v: W[v[t], CL.index(c)] = 1
        _mat = torch.tensor(W)
    return _mat

def load(path, a=None, b=None):
    cmd = ['ffmpeg', '-v', 'error'] + (['-ss', str(a)] if a is not None else []) + (['-t', str(b - a)] if b is not None else []) + ['-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, dtype=np.float32)

def frames(x, chunk=30.0, over=2.0):
    """Frame-level class log-scores for a whole take: [T, 1 + classes] (column 0 = CTC blank)."""
    fe, tok, model = _load(); W = _matrix(); n = int(chunk * SR); o = int(over * SR); outs = []; pos = 0
    while pos < len(x):
        seg = x[max(0, pos - o):pos + n + o]
        with torch.no_grad(): lp = model(torch.tensor(fe(seg, sampling_rate=SR, return_tensors='pt').input_values)).logits[0].log_softmax(-1)
        skip = (pos - max(0, pos - o)) // HOP; keep = min(n // HOP, lp.shape[0] - skip)
        outs.append(lp[skip:skip + keep]); pos += n
    lp = torch.cat(outs); p = lp.exp()
    cls = torch.log(p @ W[:p.shape[1]] + 1e-8)  # the head has one logit fewer than the tokenizer lists
    return torch.cat([lp[:, :1], cls], 1)  # blank = <pad> (id 0)

def phones_to_classes(ipa):
    """phonikud IPA -> class labels. Stress and the glottal stop are dropped (speech often has none)."""
    s = ipa.replace('ˈ', '').replace('ʔ', '').replace('χ', 'x').replace('ʁ', 'r').replace('ɡ', 'g'); out = []; i = 0
    while i < len(s):
        two = s[i:i + 2]
        if two in ('ts', 'dʒ'): out.append(two); i += 2; continue  # t+ʃ stays two sounds: Hebrew has t-sh clusters (תשובה), not tʃ
        c = s[i]; i += 1
        if c in CL: out.append(c)
        elif c == 'w': out.append('v')
    return out

def nll(F, a, b, labels):
    """CTC negative log likelihood of the class labels over frames [a, b)."""
    a, b = max(0, a), min(b, F.shape[0])
    lp = F[a:b].unsqueeze(1); tg = torch.tensor([[1 + CL.index(c) for c in labels]])
    if len(labels) == 0 or b - a < len(labels): return float('inf')
    return float(torch.nn.functional.ctc_loss(lp, tg, torch.tensor([b - a]), torch.tensor([len(labels)]), blank=0, reduction='sum', zero_infinity=False))

def greedy(F, a, b, as_list=False):
    """What the take sounds like, as classes (best path, no reading imposed)."""
    ids = F[a:b].argmax(-1).tolist(); out = []; prev = -1
    for i in ids:
        if i != prev and i != 0: out.append(CL[i - 1])
        prev = i
    return out if as_list else ''.join(out)

def frames_cached(path, cache_dir=None):
    """frames() of an audio file, kept on disk by path, size and time, so a re-run with new rules costs seconds."""
    import hashlib
    cache_dir = cache_dir or os.environ.get('PRONGUARD_CACHE') or os.path.join(os.path.expanduser('~'), '.cache', 'pronguard')
    os.makedirs(cache_dir, exist_ok=True); st = os.stat(path)
    key = hashlib.md5(f'{os.path.abspath(path)}|{st.st_size}|{st.st_mtime_ns}'.encode()).hexdigest()
    f = f'{cache_dir}/{key}.pt'
    if os.path.exists(f): return torch.load(f)
    F = frames(load(path)); torch.save(F, f); return F
