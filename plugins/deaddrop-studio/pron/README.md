# pron: a pronunciation guard for Hebrew AI narration

**This is Hebrew only.** Every part depends on Hebrew:
- the diacritizer;
- the grapheme-to-phoneme rules;
- the phoneme classes;
- the prefix and begadkefat buckets;
- the writing rules in `general.py`.

None of it applies to another language without rebuilding those parts.

A TTS voice reading unpointed Hebrew guesses vowels, so it says *nesi* where the sentence needs *nasi*, *bashuk* for *be-shuk*, or *v* for *b*. The guard checks **every word** of a voiced narration, not a curated list. It works out which reading the context needs, then listens to the take. A word is flagged when a competing reading clearly wins.

## How it works

| Step | What | File |
|---|---|---|
| Context reading | Dicta's `dictabert-large-char-menaked`, as exported to ONNX by the phonikud project (`thewh1teagle/phonikud-onnx`, `phonikud-1.0.onnx`), run on CPU. It gives niqqud per letter with probabilities, plus stress, vocal shva and prefix marks. | `niqqud.py` |
| Competing readings | These are collected as competitors for each word:<ul><li>the model's own second choices on a letter (probability 0.06 or more);</li><li>shin/sin, and vocal shva;</li><li>dagesh on or off in ב כ פ (the voice's b/v, k/kh, p/f slips);</li><li>a↔e on the first and last vowel;</li><li>readings the same word gets elsewhere in the script;</li><li>the text that was actually sent to the voice.</li></ul> | `niqqud.py`, `core.py` |
| Expected sounds | phonikud's rule-based G2P (`phonikud.phonemize`) on every reading. | `niqqud.py` |
| Hearing | `facebook/wav2vec2-lv-60-espeak-cv-ft`, a multilingual phoneme CTC model. Frames are scored in phoneme *classes*: one class sums every token for a Hebrew sound, such as r = ʁ ɣ r ɾ ɹ. | `score.py` |
| Scoring | CTC forced alignment of each reading over the word's audio, with the word cut by the TTS character timings. It is scored at three window widths: the word alone, ±1 word and ±2 words. | `score.py`, `core.py` |
| Open scan | Hill-climbs single-sound edits to find what the audio prefers, without any candidate list. Edits go into buckets: b/v k/kh p/f, prefix vowel, stressed or unstressed vowel, consonant, swallowed or added consonant, or speech reduction (never counted). Each bucket's threshold is the gain that only 1% of *native* news words reach. | `scan.py`, `run_scan.py`, `analyze.py` |
| Second signal | Hebrew Whisper (`ivrit-ai/whisper-large-v3-turbo-ct2`, through faster-whisper) with word times. A word is marked when Whisper spelled another word at that moment. | `whisper_words.py` |
| Names | The target reading of a name comes from native news audio. Whisper finds the word in the footage, then each candidate spelling is scored against every native occurrence. | `footage_words.py`, `native_pick.py`, `native_names.py` |
| The fix side | Writes the text to voice, with niqqud only where it removes a doubt. The same word in the same meaning gets the same form everywhere. The general writing rules in `general.py` cover prefix vowels, begadkefat after a prefix, consonantal vav, homographs, numbers and names. | `build_say.py`, `general.py` |
| False-positive control | Runs the scoring on native speech, where the speaker is right by definition, to see which kinds of "error" are really just speech. | `control.py` |
| Paid voicing test | One text, one model, under a hard credit ceiling, with a ledger. **This spends ElevenLabs credits.** | `voice_test.py` |

A word is **wrong** when a competitor beats every accepted reading by more than 2 nats at all three widths. It is **unstable** when the competitor wins at some widths only; those words are reported, not counted.

These differences never count, because they win often on native news speech too:
- e heard as a;
- a vocal shva dropped or added;
- the article's h dropped;
- prefix ba-/be- and u-/ve- variation.

### What was measured during development (a handful of narrations; not re-measured here)

- **The guard:** it flagged most known misreadings (13 of 16) in one narration's first takes, and the fixed takes of those words all passed.
- **The open scan:** it caught 17 of 17 known slips across several narrations and flagged 0 of 9 fixed takes.
- **False alarms:** on native news speech the scan flags about 6% of words. That is an upper bound, because Whisper's times on footage are looser than TTS times.
- **Stress is not measured.** The most prominent vowel matched phonikud's stress only 63% of the time.

### Limits

- Garbles outside every candidate can pass the guard; the open scan and Whisper help there.
- A diacritizer mistake becomes a false flag until a rule fixes it. Read every flag once: it is either a real misreading or a missing rule.
- Prefix vowels are hard to hear (the phoneme model is biased from e toward a), so rules decide them.

## Setup

These tools need two Python environments.

```sh
python -m venv .venv-pron && .venv-pron/bin/pip install -r requirements.txt        # (Windows: .venv-pron\Scripts\pip)
python -m venv .venv-whisper && .venv-whisper/bin/pip install -r requirements-whisper.txt
```

Also needed:
- **ffmpeg** on PATH;
- roughly **3-4.5 GB** of model downloads from Hugging Face on first use. The cache on the development machine held phonikud ONNX at 294 MB, Whisper large-v3-turbo at 1.6 GB, and wav2vec2 at 2.4 GB (with both the `.bin` and the `.safetensors` weights);
- `HF_HOME` set if you want the models somewhere other than Hugging Face's default cache;
- `HF_HUB_OFFLINE=1` once the models are cached, to run with no network.

**GPU:**

| Part | Device | Notes |
|---|---|---|
| Guard, scan and diacritizer | CPU | `score.py` runs torch on CPU and `niqqud.py` runs onnxruntime on CPU. A first run on a long narration takes minutes, mostly loading wav2vec2 and computing frames. |
| `whisper_words.py` | CUDA first, then CPU | It tries CUDA float16 and falls back to CPU int8 (much slower). |
| `footage_words.py` | CPU | Always runs CPU int8. |

Frames are cached by file path, size and mtime in `$PRONGUARD_CACHE` (default `~/.cache/pronguard`). A re-run after a rules change takes seconds per chapter.

## Film folder layout

```
<film>/script.json                {chapters: [{id, text}]}
<film>/voice/<ch>.mp3             the take
<film>/voice/<ch>.json            the TTS character alignment of the text sent (ElevenLabs "with-timestamps" format:
                                  characters, character_start_times_seconds, character_end_times_seconds)
<film>/timeline.json              optional, for absolute times
<film>/pronguard_rules.json       your rules (start from rules.example.json)
```

## Use

```sh
# check every word of every chapter (or some chapters, or another take)
python guard.py <film> [ch ...] --rules <film>/pronguard_rules.json [--take ch=path.mp3]    # -> <film>/qa/guard/<ch>.json

# open scan + verdicts
python run_scan.py narration|takes|native <film> <out.json>
python analyze.py film <film>                     # -> <film>/qa/pron_scan.tsv, pron_scan_top.md, pron_scan_incons.tsv

# second signal (whisper environment)
python whisper_words.py <audio.mp3> <out.json>

# names from native audio (whisper env for step 1)
python footage_words.py words.json clip1.mp4 [clip2.mp4 ...]
python native_pick.py words.json candidates.json out.json

# the text to voice
python build_say.py <film> --rules <film>/pronguard_rules.json [--prev old_say.json] [--flags <film>/qa/guard] --out <film>/say.json
```

Rules (`rules.example.json`) have three kinds of key:
- `word` applies everywhere;
- `word@next` applies only before a given word;
- `chapter:word#n` applies to one occurrence.

Each rule has three fields:
- `say` is a pointed form or `ipa:...`; a list accepts several readings.
- `send` is the spelling given to the voice when it differs.
- `why` records the reason or source.

**Thresholds:** `thresholds.json` holds per-bucket thresholds, calibrated on native news speech.
- **Shipped:** the thresholds only.
- **Not shipped:** the data they came from, because it is derived from broadcast audio.
- **To recalibrate on your own native-speech scans:** set the variables listed at the top of `analyze.py` (`PRONGUARD_NATIVE`, `PRONGUARD_POSITIVES`, `PRONGUARD_FILMS`, `PRONGUARD_WORK`) and run `python analyze.py calib`. Point `PRONGUARD_WORK` at your own folder first: by default `calib` writes `thresholds.json` into this folder and overwrites the shipped one.

**`voice_test.py`:**
- It needs `ELEVENLABS_VOICE_ID` (your own voice).
- It needs `ELEVENLABS_API_KEY`, or `ELEVENLABS_API_KEY_FILE` pointing to a file outside the repository.
- It refuses to run past the credit ceiling in `<dir>/ledger.json`.

## Licences: check them yourself

These tools download and run third-party models and libraries. **You must check each licence for your own use, including commercial use on a monetised channel.**

**Models.** Their licences are not verified by this project. Before using any of them, read the model card on Hugging Face:
- `thewh1teagle/phonikud-onnx` (from Dicta's `dicta-il/dictabert-large-char-menaked`, so check both cards);
- `facebook/wav2vec2-lv-60-espeak-cv-ft`;
- `ivrit-ai/whisper-large-v3-turbo-ct2`.

**Python packages.** These licences were read from the installed package metadata:

| Package | Licence |
|---|---|
| `phonikud` 0.4.1 | Creative Commons Attribution 4.0 (CC BY 4.0). Attribution is required. |
| `phonikud-onnx` 1.0.6 | No licence field in its metadata. Check its repository. |
| `onnxruntime` | MIT |
| `transformers` | Apache 2.0 |
| `huggingface_hub` | Apache 2.0 |
| `torch` | BSD-style, with bundled components under Apache-2.0, MIT and others |
| `faster-whisper` | MIT |
| `ctranslate2` | MIT |
| `numpy` | BSD-3-Clause, with bundled components under other licences |

## What was verified when this was packaged

These checks were run in existing development environments, offline, with models already cached:

- **Compile:** all 15 `.py` files compile.
- **Diacritizer:** `niqqud.letters` and `word_readings` on one sentence ran in about 5 s on CPU. They returned context readings with alternatives, for example ספר → סֵ֫פֶר /sˈefeʁ/ with סָ֫פֶר among the alternatives.
- **Phoneme model:** `score.frames` on a 1 s synthetic tone loaded wav2vec2 and returned 49 frames over 28 classes, in about 57 s including the model load, on CPU.
- **Whisper:** `whisper_words.py` on a 2 s tone loaded the ivrit-ai model and returned 0 words, with no CUDA fallback message, in about 40 s.

**Not run:**
- `guard.py`, `run_scan.py`, `analyze.py` and `build_say.py` on a real film. There was no narration with its alignment in the packaging test.
- `calib`, because the native data is not shipped.
- `voice_test.py`, because it is a paid API call.
