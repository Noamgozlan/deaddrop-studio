# Voice and sound

The narration is the clock of the film. A misread word on an AI voice is what makes a film sound cheap: it annoyed test listeners more than anything else, and viewers noticed it too. This file covers voice direction, the pronunciation workflow (most examples are Hebrew, but the method works for any language), and the music and the mix.

---

## 1. The voice

**What the comments said:** the AI voice was the top complaint, in roughly one comment in seven, and those comments drew many likes. One comment named the stress pattern as the giveaway. Comments are a small, self-selected group, and the films still grew.

**Decisions that held:**
- **One stock library voice, kept across films,** so the films sound like one narrator. A cloned voice was tried on a couple of films and judged the weak part, and the films went back to the library voice. Don't switch voices to answer the complaints: improve pronunciation instead.
- **Never clone a narrator from someone else's audio,** for example a rival channel's narrator.
- **Settings** (ElevenLabs v4, as used on the sample films): stability 0.5, similarity 0.8, style 0.2, speed 1.0.
- **No audio tags** (`[calm]`, `[short pause]` and the like). Tested by hand and in three test takes, they made the pitch jump up and down and sounded fake.
- **Pauses come from punctuation only.**
- **Numbers are written as spoken words** where the test shows that helps (see section 2.4).
- **Model choice (small test):** a newer model (v3) made 3.7 errors per 100 words against 7.4 on v4, but that was one take of 54 hard words each. Try a full chapter before switching.

**Production rules:**
- **Use word timestamps.** The voice API's with-timestamps endpoint gives the word times, and every cut is anchored to a phrase in that alignment, never to a typed number.
- **Voice whole chapters and keep every take,** then let the pronunciation guard pick the best.
- **Length cap:** the v4 model cut a take off at about 2,200 characters, `previous_text` included, and refused `next_text`. Voice long chapters in parts, split at sentence ends.
- **Budget:** read the credit balance before every chapter, and never start one the balance can't finish. Niqqud (vowel marks) count as characters. One film needed four voicing passes because the guard came after the first voicing, so put the pronunciation work before the first voicing.
- **Never run the voicing script as a final "check" step.** It voices the chapter again, and that once wasted about a thousand credits.
- **Splices sound wrong.** Sentences re-voiced alone and sped up about 9% to fit their slots had the right words but an odd cadence. Fix it this way, in order of preference:
  1. Re-voice the whole paragraph or chapter and shift the timeline.
  2. If you must splice, send the sentences around it as `previous_text` and `next_text`, and never speed up by more than about 3%.
  The real fix is upstream: mark every homograph before the first voicing.

---

## 2. The pronunciation workflow

Speech-to-text back-checks (Whisper) cannot catch most slips. They write back the same letters whether the voice said a word right or wrong. That is true of homographs, wrong vowels and broken rhythm. In one film the guard reported 3 slips while a native listener heard many. So the workflow is layered.

### 2.1 Before voicing: list every risky word, in context

Go through the script word by word and write `pronunciation.md`, showing for each risky word:
- the word;
- the sentence it is in;
- the reading chosen for that meaning;
- for a name, the source of its pronunciation.

The risky words are:
- **every homograph,** decided per occurrence by its meaning in that sentence, never by one global replace. The same spelling reads differently in different sentences;
- **every name:** find the real pronunciation (a national-language encyclopaedia with vowel marks, the person's own usage, news broadcasts);
- **every loanword, number, year, time of day, flight or model number, and acronym.**

**The hook first.** The first 30 seconds are heard most closely. In one opening voiced with marks only on names, a listener heard ha-ktavim for הכתבים (the correspondents, which should be ha-katavim), and ba-at (kicked) for בעט, which should be be-et (with a pen). Mark every homograph in every chapter, the hook above all.

**Recommended, not yet proven in production:** have an LLM read each chapter in context and decide the reading of every doubtful word, including stress, from a list of doubtful words. A published benchmark put frontier LLMs at about 14 to 20% word error on Hebrew homographs, against about 35% for the open diacritizer the films used.

### 2.2 General rules beat word lists (Hebrew, measured)

After a film full of slips, per-word fixes were replaced by general rules: the fewest marks that remove one doubt, keyed on letters and grammar.

| Rule | What it does |
|---|---|
| **P** | Point the prefix letters ב כ ל ו (בְּשקט "quietly", וּמחכים "and waiting"). Leave ש, מ and the article plain |
| **B** | A ב/כ that must be soft right after a prefix is written with the letter of its sound (לכמה "to how many" → לְחַמה, said le-khama; לבית "to the house" → לְוֵית, said le-veit). A stop keeps its dagesh |
| **V** | A consonantal vav keeps its vowel mark |
| **H** | A homograph gets marks only on the doubted letters, and a ב כ פ inside the word gets its vowel with no dagesh |
| **D** | A doubled word is pointed in full, the same way both times |
| **N** | Numbers stay plain |
| **L** | Names follow the film's name rules, with Latin letters as the last resort |

**Evidence** (from a phoneme recogniser plus Whisper; nobody listened):
- Full vowel marks inside words made ב כ פ flip in 2.0 to 2.8% of words, against 0 to 0.4% plain. Pointing inside words hurts.
- A pointed prefix was misread in 0 to 0.5% of words, against 1.7 to 7.0% plain. Pointing the prefix helps.
- On a test of 54 hard words: the old text gave 11.1 errors per 100 words, the new rules 7.4 on v4 and 3.7 on v3. That is one take each.
- Full spelling with a vowel letter beats a rare vowel mark. צהריים (noon) pointed with a kamatz-type vowel was read "tsaharayim", so use the full spelling with vav (צוֹהֳרַיִם).

**For any language:** find the equivalent rules. Mark only what is ambiguous, prefer spelling that the engine reads natively over diacritics it handles badly, and measure the error rate of each rule on test voicings.

### 2.3 Foreign and brand names

- **Write English and brand names in Latin letters** inside the Hebrew text, with the Hebrew prefix joined by a maqaf (ל־Telegram, "to Telegram"). The voice then says them in their own pronunciation. This was needed for software and model names, product names, and names with an F sound, where marks gave P. Some short foreign place names and words needed a phonetic respelling when marks alone failed.
- **Map them back to the native script in the subtitles.** Latin words inside right-to-left lines break the bidi order.
- **Check every occurrence of the hero's name in the full takes,** not only in a test file. One name passed short tests and then drifted in more than half of the chapter takes. Marks on every occurrence fixed it. When Whisper spells a name differently in one chapter, that is a real warning.
- **Watch acronyms:** a station name such as "K9 News" can come out as "Kay-nine" in one take and "K-nine" in the next. Test them.

### 2.4 Numbers, years, times

- **Read times as the news says them:** "four fifty-five", not "five to five".
- **Say flight and model numbers as one continuous phrase.** Vowel marks broke "four hundred and twelve" into choppy separate digits.
- **Test every year in both forms,** written as digits and as words. Years were often misread, and a hundreds word was swallowed.
- **Don't add marks to plain numbers** unless a test shows it helps. A text normaliser can write numbers out in words with the right gender (Hebrew).

### 2.5 Test before the first voicing

Voice a short test file of every number, year, name, loanword and risky word in two or three spellings. Read the result with a **phoneme recogniser that writes the sounds out as IPA** (for example a wav2vec2 espeak model). Unlike Whisper, it hears wrong vowels. Keep the spelling whose phones are right. On one film the recogniser showed exactly the slips a listener had heard: a wrong first vowel in a common word, a number read as separate digits, and a swallowed hundreds word in a year.

### 2.6 After voicing

1. **Run the guard:** context marks, plus the expected phonemes of the intended reading and of the competing readings, plus the recognised phones. A word is flagged when a competitor wins.
2. **Run the open scan:** a free search over sound edits per word (dagesh, prefix vowel, vowel, swallowed consonant), with each bucket's threshold set at a 1% false-alarm rate on native news audio. It caught every known slip in its test set, including one a viewer had named, and flagged none of the fixed takes. It writes:
   - the 30 most confident slips with their seconds, for a native listener;
   - a list of words read two different ways in the same film (in one film the same word, נשיא (president), came out right in one place and wrong in another).
3. **Run the phoneme recogniser on every occurrence** of every listed homograph and name.
4. **Ask a native listener specifically about stress.** No tool in this chain can hear or write stress (Hebrew segolates such as חֵלֶק "part" and סֵפֶר "book", stressed on the first syllable). The recogniser's weakest call is e against a on the first syllable. A stress-aware IPA recogniser (renikud/whisper-he-ipa) exists and was recommended, but it was not yet in use.
5. **Fix flagged words by re-voicing whole chapters,** never by splicing single sentences.

**Stale-scan trap:** if the analysis step reads a cached scan file, it may analyse the old voice after a re-voice. On one film a whole fix round was chosen from the previous voice's table. Before analysing a new narration, move the old scan aside, and check that the table's "sent as" text matches the current voice input.

**Not errors:** letters that sound the same (Hebrew ט/ת, ס/שׂ, כ/ח, א/ע) are not misreadings when the back-check spells them differently.

**Final error rates measured** by the open scan: about 0.8 to 2.1 errors per 100 words on fixed films, against 3.1 on a film voiced from plain text.

---

## 3. Music

**Character:**
- **Score operation and action stretches as an action thriller:** a driving ostinato, pulses, percussion, low brass hits, risers, all building to the climax. A synth score at 112 to 132 bpm made of pads still read as calm, so judge the score against a real film trailer, not against your earlier films.
- **Use sad cues only where innocents or your own side die.** A film scored sad overall was judged not tense enough.
- **Use a cue per situation** (dread, pulse, operation, reveal, fallout, coda), changing with what is on screen.
- **At a reveal:** the music builds with a riser, drops to silence for about half a second, then a hit lands with the reveal.

**Source:**
- **Don't use a paid generator's music credits.** Music was by far the costliest part when generated (about three times the voice on one early film). Build an original score in code from CC0 sample libraries (orchestral and percussion sample sets exist under CC0), or use a properly licensed library.
- **Offer two or three short samples** of the score to choose by ear before mixing.

**Level, measured:**

| Music level under the voice | Result |
|---|---|
| About 3.9 dB under | Far too loud |
| 21.5 dB under, low-passed while the voice spoke | Heard as silent |
| 13.6 dB under, pads only | Heard as calm (a character problem, not a level problem) |
| **About 13 dB under, full band, a continuous bed plus a melodic line** | **The current target** |

A calm reference documentary measured about 14.5 dB under. Duck the music about 6 dB from the voice envelope. Measure the level as the median music level in the pauses against the speech level.

---

## 4. Ambience and effects

- **Ambience never loops audibly.** A short file tiled over a stretch could be heard restarting every 15 s (self-correlation 0.8). A seamless granular bed, or crossfaded loops with random offsets, brought that to 0.15.
- **One bed per stretch, not per shot.** A bed runs across the whole run of shots that share a place, and fades in and out once. Within that stretch it may carry on under a shot that doesn't show its cause.
- **A bed ends when its cause leaves the story.** An alarm ran on under unrelated cards, and crowd and static beds ran into scenes that had nothing to do with them. It fades out at the cut.
- **Ambience sits far under the voice:** about 22 to 26 dB under it, ducked further when someone speaks.
- **Effects come only on a visible cause:** the stamp lands, the word lands, the cut whips. Trim every one-shot to its visible action. A keyboard sound played on long after the typing was off screen.
- **Real-voice holes keep their own sound:** the hall, the crowd, the anchor.

---

## 5. Mix and master

- **Voice:** compressed, active RMS about -18 dBFS, or about -16 LUFS.
- **Music** about 13 dB under, ducked. **Ambience** 22 to 26 dB under.
- **Headroom:** mix into the limiter with about 5 dB of room.
- **Master:** -14 LUFS integrated, true peak at -1.5 dB or lower after AAC encoding. Two chains measured on released films:
  - `loudnorm=I=-14:TP=-2.5`, then `volume=1.1dB,alimiter=limit=0.75` gave -14.4 LUFS with a true peak of -1.6;
  - `loudnorm=I=-15:TP=-3,volume=2dB,alimiter=limit=0.72:level=false` gave -14.6 LUFS with a true peak of -2.6 after AAC.
  Mux with libx264 at crf 18, BT.709 tags and AAC 256k.
- **Keep the pauses quiet.** The calm reference had a momentary loudness spread of 9.3 LU, with quiet pauses and a clear voice. An early film of ours had 5.6 LU because the bed filled every pause.
- **Cut clips with input seeking** (`-ss` before `-i`). Otherwise a fade's start time can silence the clip. A news anchor was silent in one first master, and the QA silence check caught it.
- **Compute the ducking envelope with a cumulative-sum moving average.** A naive convolution was far too slow on a long film.
- **Have a human judge the music and the voice by ear.** The tools above measure levels; they can't hear taste. Say so in the delivery report.
