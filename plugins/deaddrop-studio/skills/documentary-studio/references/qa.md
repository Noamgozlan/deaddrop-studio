# QA: the pre-delivery checklist

A film is done when the measured checks pass and a hostile viewing finds nothing to fix. It is not done when it renders. Many of the mistakes in this file passed an automatic checker first.

**Before delivery, write your own hostile list:** what was weak in this film and in the last one. Fix it before anyone else sees the film. Judge the film by its weakest scene.

---

## 1. Before the build (plan and shot list)

- [ ] **The topic passes the topic test,** and the gap check was run (`research.md`).
- [ ] **The outline passes every structure rule** (`script.md`). Background before the operation and time after the climax are measured against the targets in `script.md`.
- [ ] **Every fact, number, name and date in the script** has a source in `factcheck.md`. The "must not say" list was checked line by line against the narration.
- [ ] **Every beat is marked** as real footage, a diagram or animation, or "nothing exists". Generated images are used only for "nothing exists".
- [ ] **Devices are counted.** No device appears twice in a row, every chapter gets something new, and no asset is planned for more than 2 shots.
- [ ] **The cold open is designed first** and judged against a real trailer. It contains no black-screen-plus-boom, and no transition in the film does either.
- [ ] **`pronunciation.md` is complete:** every homograph, name, number, year, time and loanword is listed, the hook first, and the test file is voiced and phoneme-checked.
- [ ] **The voice cost estimate** is under the balance, with a reserve for one re-voiced chapter.

---

## 2. Picture

### 2.1 The consecutive-frame flicker test (required)

Contact sheets and 0.5 s strips cannot see flicker. One film had a flickering tracking box and a shimmering interior floor that both passed the strips.

- **Take 15 to 20 consecutive frames** of every tracking-box shot, every HUD shot and every 3D shot (interiors and building windows above all). Difference each frame against the next (n against n+1).
- **Look for:**
  - per-frame state or smoothing that breaks under seek-based rendering;
  - thin strokes at sub-pixel positions;
  - floor and wall textures without mipmaps or anisotropic filtering;
  - shadow acne;
  - lights that change from frame to frame;
  - window aliasing;
  - z-fighting.
- **A flicker of alternating single frames** is flagged as a flash by measuring tools. If a flash is wanted, use a smooth dip instead.
- **Footage judder:** a source forced to 30 fps by repeating frames reads as flicker. Check that footage plays at its native rate (`visual-style.md`).

### 2.2 First frames and edges

- [ ] **The first frame of every shot is a finished composition.** No shot opens mid-animation, and the film itself starts without a fade from black: frame 0 is a finished frame.
- [ ] **Paper cards don't read blank** at the start of a scene. Draw lines that are still to come as faint bars.
- [ ] **Counters don't start at 0** unless that is the point.
- [ ] **No gaps along the four edges or between stacked layers.** Every layer reaches the frame edge or rests on the one below it, with no sliver of background showing. In one shot a building, a tree strip and a label bar left slivers at the bottom. Check the first and last frame of every layered shot.
- [ ] **No panel covers a map label,** and no title or stamp covers what it should not. Check positions on a real frame, not by arithmetic.
- [ ] **Keep bright discs (sun, moon) in a corner,** never behind words.

### 2.3 Motion and sameness

- [ ] **Something moves in every shot.** Measuring tools flag "frozen stretches", which also fire on slow pushes. Compare two frames a few seconds apart: if they differ, it is a designed hold. Say so in the report.
- [ ] **Every map or globe move** starts where the story is, lands on the named place, has a visible reason, and is smooth frame to frame.
- [ ] **No asset in more than 2 shots.** Count it from the scene table with a script, not by eye. No single real clip is over 5% of the film.
- [ ] **No device twice in a row,** and no two document cards or stills in a row.
- [ ] **No empty half-screens.**
- [ ] **Dark share:** take one frame every 4 s and count the share of frames where more than 60% of the pixels are below luma 28. Fix any long dark stretch. Aim for the low single digits. Also check that night grades are not too dark to read.
- [ ] **Light and dark alternate.** The film doesn't sit in one grey.

### 2.4 3D

- [ ] **Each 3D shot passes the in-motion check in `3d.md` section 6:** frames at the start, middle and end, a strip, and the consecutive-frame test.
- [ ] **No toy-like model is held close.** Cut away or move the camera back.

### 2.5 Text, marks, captions

- [ ] **The display font is the film's single font** throughout. For Hebrew, Heebo 800 for titles. A switch mid-film is noticeable.
- [ ] **Subtitles sit on the translucent box,** and labels are box-free (`visual-style.md`).
- [ ] **Every ring, strike-through and highlighter sits exactly on its measured text box,** drawn once. Never text over text.
- [ ] **Every date, time and place caption matches `credits.json` and the source.** A last review pass found an empty date tile and a wrong place caption on a photo, and a scan fixed several more.
- [ ] **Every catalogue caption is checked on the image itself.** File names and catalogue captions were wrong several times.
- [ ] **On-screen credits come from `credits.json` only,** and no invented detail (a month, a place) appears in a credit.
- [ ] **No empty name box or empty label.**
- [ ] **Right-to-left text renders right:**
  - no mirrored flags or reversed digits;
  - vowel marks attached;
  - no Latin word breaking a right-to-left subtitle line.
- [ ] **Every reconstruction and generated moment is labelled** (illustration or reconstruction).
- [ ] **On-screen text is big enough to read on a TV from a sofa.** Measure its size and contrast. As a reference, an opening line near 100 px tall with a contrast ratio of 10:1 or better read well.

### 2.6 Script against picture

- [ ] **The picture shows what the voice is saying** at every sentence.
- [ ] **Nothing drawn contradicts the script,** such as weapons the voice says were absent, a bow pointing against the direction of travel, or a ship starting on land.
- [ ] **No word lands before its shot starts.** Phrase matching can hit an earlier occurrence of the same word; read the build's warnings.
- [ ] **Things the voice mentions are visible.** One film said "with a case in his hand" while the case was unclear in the surveillance footage.
- [ ] **Generated assets all exist.** Check the batch counts, and grep the stills for placeholder frames.

---

## 3. Sound

- [ ] **The pronunciation guard and the open scan have run on the final narration** (`voice-and-sound.md` section 2.6). The top-30 list with seconds goes to a native listener, who is asked about stress specifically.
- [ ] **The scan analysed the current voice,** not a cached scan from an earlier take.
- [ ] **Every occurrence of the hero's name and of each listed homograph** was phoneme-checked in the full takes.
- [ ] **No audible ambience loop.** Beds end with their stretch, and one-shots end with their visible action.
- [ ] **Measured levels:**
  - music about 13 dB under the voice;
  - ambience 22 to 26 dB under;
  - master -14 LUFS;
  - true peak -1.5 dB or lower after AAC.
- [ ] **No unintended silences.** A silence check caught a muted news clip, cut with the wrong seek order.
- [ ] **Every real-voice hole plays,** with its caption.
- [ ] **Music and voice need a human ear.** If nobody has listened at real speed, say so in the report.

---

## 4. Automatic QA plus a viewing pass

1. **Run a measuring QA on the render:** contrast, text size, flashes, freezes, loudness, silences. Fix every FAIL, or explain it.
2. **Run a viewing pass:** frames plus your own transcript (the word-timing file), watched like a viewer, giving a ranked list of defects.
3. **Fix in one round, worst first,** each by whoever owns that part (script, look, sound). Then run QA and the viewing pass again.
4. **Re-render only the broken stretches** and splice them back. Watch the splice points.

---

## 5. Delivery

- [ ] **Master:** 1080p, burned-in subtitles, -14 LUFS.
- [ ] **`youtube.txt`** contains only text to paste. No placeholder and no internal note is left in it: search it for `[`, `<`, "link", "TODO". See `descriptions.md`.
- [ ] **`upload-notes.txt`:** the title note, the end-screen plan, the private-names check, the settings, and timing advice.
- [ ] **`thumbnail-prompt.txt`** is pasted into the delivery message as well (`thumbnails.md`).
- [ ] **`credits.json`** covers every asset: its source, licence and what it shows.
- [ ] **`plan.md`** names the one improvement this film tests, with its metric and target (`improve-loop.md`).
- [ ] **The report states:**
  - the time taken (and how much was render);
  - the credits spent, against the balance;
  - how many generated images and clips were used, and why;
  - the measured composition (real share, 3D share, generated share, median shot, dark share, loudness);
  - what was not checked, stated plainly.
- [ ] **Never upload, publish or schedule.** The person who publishes the film decides.
