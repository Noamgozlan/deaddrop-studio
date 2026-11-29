# Visual style: the documentary look

The test for every stretch: **if the sound were off, would something be happening?** A still photo with a slow zoom and a caption is the failure this file exists to prevent. Calm, slide-like films were judged boring again and again. A film is judged by its weakest scene: one cheap map or one blurred clip undoes the good work around it.

---

## 1. The core look (what the best films share)

The films that took off combine:
- **one signature immersive device:** a 3D reconstruction of one real place, seen through an operator's screen, a thermal or drone feed, or a surveillance view;
- **real footage, photos and documents** around it;
- **motion in every shot.**

Films built from document cards, resting maps and stills with a slow push were rejected as static.

### Measured composition of the best-received film

Rounded shares of screen time in the best-received film of the sample, with targets for the next film:

| Share of screen time | Best-received film (about) | Target for the next film |
|---|---|---|
| One real place in 3D on real ground | about a fifth (plus a little schematic 3D) | 25 to 30%. Most of the first minute and almost half of the climax chapter |
| Real footage | about a seventh | 15 to 20% |
| Real photos, documents and typeset citations | about a fifth | 15 to 20% |
| Satellite map moves on real imagery | under a tenth | up to 10% |
| Diagrams, checklists and text | about a third | up to 25%, never on an empty or blurred ground for more than two shots running |
| Schematic 3D (one object taken apart) | a few percent | up to 5% |
| Generated images and clips | none | 0 to 5%, and only for what nobody filmed |

These numbers describe the film. They do not explain its views: the launch came mainly from the topic, the channel's momentum at the time and the packaging. They are the look test audiences liked best.

**A common failure:** twice as much 3D made of untextured boxes in many places with no real ground, plus many generated stills. It reads as pictures rather than real 3D. What matters is the kind of 3D, not the amount. See `3d.md`.

### Rules of the look

- **One look per film.** Don't parade styles, and don't let a drawn scene suddenly turn 3D. A second style is allowed only when the story gives a reason (archive against present, a document against a place), and it then returns consistently.
- **Something new every chapter,** within that one look: a device not seen earlier in the film. Count devices at the shot-list step.
- **Never the same device twice in a row.** Never two document cards or two stills in a row: cards and stills are short accents.
- **No asset in more than 2 shots.** That covers any photo, clip, generated image or prop model. A third use needs a different crop that shows something new. No single real clip may carry more than 5% of the film: one clip carried far more than that in an earlier cut, across many shots, and it read as repetition.
- **Every frame is a full composition.** No empty half-screen, such as a statement on one side of a black frame with the other side waiting for something to open.
- **Something moves in every shot.** A model or card that only holds needs a camera move or a new element.
- **Every diagram moves:** a camera push or track, 3D card flips, elements that land with impact and a sound. A reveal gets a drop: silence, then a hit.
- **Alternate light and dark.** Put bright beats (cream infographic cards, daylight footage) between dark 3D or feed beats. A film that sits in one grey loses the eye.
- **Measure the dark share.** Take one frame every 4 s and count the share of frames where more than 60% of the pixels are below luma 28. Small objects on black are the usual cause. Aim for the low single digits. Run it before any review.
- **Before the film, offer a choice of image style.** Draw one scene of this film in 4 to 6 looks (images are free or cheap) and let the person making the film choose by eye. Don't always use the same look for the generated parts.

---

## 2. Real footage

Real footage inside the film, in an evidence frame, is usually the strongest material. Typical clips are news reports, official presentations, CCTV, and UN and court footage.

- **Never upscale.** Crop at native pixels and show the clip in an evidence frame (for example a 1620x911 box on 1920x1080), with the source line and the source's own time code above it. Real material fills the frame, or sits at 65 to 85% width over a blurred copy of itself. Enlarge at most about 1.5x.
- **No generative upscaling of real faces.** It invents detail, which is unacceptable in a factual film.
- **Native frame rate.** Cut every source at its own frame rate and blend between source frames. Never repeat every 4th or 5th frame to reach 30 fps: that judder read as flicker.
- **Phone video stays vertical,** pillarboxed or over a blurred copy of itself, never blown up to fill the frame. In a panel, use at most 1.4x, next to big type.
- **Keep footage readable.** Blur faces only where they must be hidden, never the whole frame. One film's CCTV was mosaicked to a coarse grid and nobody could follow it. The remake showed the soft SD original unstretched, and it read fine.
- **Crop out broadcaster logos and burned-in names** of private people. Show a short source tag ("Harbor News", "via The Vessen Ledger").
- **Archive with burned-in subtitles:** crop above the subtitle band.
- **The 3D world never plays over real footage,** and real footage never gets the 3D feed's grain or sensor treatment.
- **Headlines:** use the paper's real masthead (or a typeset citation card) with the exact sentence and one key phrase highlighted in yellow. Hold each for 3 to 5 s, and never show two in a row. Every "according to" in the narration gets its citation card.
- **Index your footage.** Detect shots, embed a few frames per shot, attach the shot's transcript, then query each narration line against the index. This matches shots to lines and counts reuse automatically. It is a design that was researched; the tools exist but this exact build was not proven.

---

## 3. Maps

Maps were blurry in several films, and reviewers judged them cheap. The cause, once measured: one small image (about 260 m per pixel) was stretched 1.6 to 1.8 times, desaturated and washed grey, and it ran out before the frame edge.

- **Never enlarge map imagery.** Fetch tiles one zoom level above the shot, so the picture is only ever reduced on screen.
- **Cover the whole frame** for the entire camera move.
- **No grey wash or blur over a map,** and never a blurred or opacity-washed map behind narration that is about something else.
- **Use two kinds of map,** chosen per shot:
  - a clean drawn map (public-domain vector data such as Natural Earth) to explain where things are;
  - sharp satellite imagery only to show a real place.
- **Keep one map palette for the whole film.**
- **Labels:** large white heavy sans with a soft shadow and no black box.
- **Every globe or map move starts where the story is and lands on the place the voice names,** with a visible reason (an arc, a route). No arbitrary orbit start, and no dive that suddenly swings somewhere else.
- **Moves are smooth.** Shaking maps are easy to miss. Check map moves frame by frame.
- **Low cameras over draped satellite imagery** looked like a video game. Avoid them.
- **High-resolution, public-domain globe imagery** (NASA Blue Marble) with clear labels was likely behind the good-looking globe shots.
- **Licences:** credit the imagery provider on screen. Some satellite basemaps are of unclear licence for monetised video, so check them before relying on one for hero shots. Photoreal 3D map tiles from the big map APIs are generally not licensed for documentary video (one allows only a 30 s promotional clip). Google Earth Studio was found to allow monetised educational use with its attribution on screen throughout. Its FAQ also says it offers no licence for commercial applications. Treat it as a grey zone.

---

## 4. On-screen text and typography

- **Display font:** one heavy sans, held for the whole film. For Hebrew, Heebo 800 for titles and Heebo 500 to 700 for everything else. Don't switch to another heavy face in the middle of a film. Rubik Black is fine on thumbnails.
- **Subtitles:** burned in, always on, white, centred at the bottom, on a black translucent box. This was chosen after a box-free experiment; the box came back.
- **Name labels, source tags and lower thirds:** keep them box-free. Use a soft gradient at the bottom of the frame and larger white type with a soft shadow. Name labels get a thin amber line and no box, and cards are dark text on cream. Flat black rectangles behind every label looked cheap.
- **Text is big and short.** A large share of viewers watch on TV. The screen shows the one word that matters, not a transcript. It lands on the spoken word, holds, and leaves faster than it came.
- **Never text on an empty field.** Use kinetic type over moving pictures, real faces or dossier photos, and stamps and ticks with sound. A paper note on black, or name tiles on dark fields, read as weak.
- **Small date, time and place captions,** bottom left, all through. A persistent place-and-date chip anchors every scene. Check every one against `credits.json`.
- **Marks sit exactly on the measured text box,** or are left out. A ring or strike-through that misses its word looks wrong.
- **The highlighter goes under one line, drawn once,** landing just after the text appears. Never text over text. Use one highlighter per scene, and the accent colour only on what is being narrated.
- **Right-to-left pitfalls:**
  - A flex container inherits right-to-left direction and reversed a flag's colours. Set left-to-right on anything whose order is a fact: flags, dates, digits.
  - Splitting Hebrew by character detaches the vowel marks, so split by word.
  - Latin words inside a right-to-left subtitle line break the bidi order. Map them back to the film's script in the subtitles even when the voice needed them in Latin (see `voice-and-sound.md`).
  - Some monospace fonts render Hebrew with wide spacing. That can read as a typewriter, so use it on purpose or not at all.
- **Label every reconstruction** with המחשה (illustration) or שחזור (reconstruction) for its whole length.

---

## 5. Colour

- **One palette per film,** held start to end. A calm reference documentary used crumpled beige paper, charcoal around #2a2a2a, one red around #d32f2f, white and black, with no second accent colour. Our early films changed palette every scene. The rule now is to pick one palette and keep it.
- **One map palette** for the whole film (section 3), and no grey wash on any map.
- **Fixed colour roles:**
  - amber (about #FFB020) for tracking frames, name-label lines, the clock and the HUD;
  - red for marks only: circles, X marks, stamps and the thumbnail banner.
  Accent colour goes only on what is being narrated.
- **Generated looks keep one saturated colour:**
  - night scenes in cold blue moonlight or screen light, with deep blacks and one small red glow;
  - day scenes in soft daylight, muted beige and grey, with one red object.
- **One LUT (colour grade) for the whole 3D world,** so every return to the place matches (`3d.md`).
- **Film-wide grain and a vignette** tie drawings and photos into one world. The 3D feed's sensor grain never goes on real footage.
- **Real footage in the painted style** is graded down a little: less saturation, a touch of warmth, a vignette.
- **Alternate light and dark beats** (section 1).
- **Keep night grades readable.** The dark-share check (section 1, and `qa.md`) catches grades that went too dark.

---

## 6. Devices that worked

- **An operator's screen or tracking feed** over a 3D place, with tracking boxes computed from the 3D bounds, a satellite delay, and a numbered checklist as the spine.
- **A red-X org chart** whenever several people are killed or caught: round photos on a cream card, and a red X lands on each one as the story reaches him. Return to it as the toll grows.
- **A spine counter:** lamps, pips or ticks that change state as each condition is met, red when introduced and green when beaten.
- **A blueprint of the key place** (a vault door, a floor plan), drawn in code.
- **A statement or quote screen** with a red accent, used sparingly.
- **Photo cards:** the photo in a frame over a blurred dark copy of itself, the name big with a red bar, and age, place and year small.
- **Documents and papers** with redaction bars, stamps landing with a sound, and a clock face with the time big beside it.
- **A CCTV wall** or running camera clock for surveillance stories.
- **A stamp:** scale 2.6 to 1 in 0.16 s, then a 0.05 s white flash and a few small camera shakes on impact, with the hit sound on that frame.

---

## 7. Generated images and clips (only for what nobody filmed)

- **Mark each beat at the shot-list step:** real footage, diagram or animation, or "nothing exists". Generate only the "nothing exists" beats, and only if a diagram can't tell them better. A film with a rich real trail (leaked recordings, posts, news, court papers) needs no generated images at all.
- **A still either starts a video clip, or fills the frame with a straight camera move** (push or pan). Never:
  - depth or layered parallax on a single still: it bends straight lines, and houses lean and bulge;
  - a still pasted into a 3D room as a plane or box: its edges show and it reads as a photo on a wall;
  - generated images standing in for the 3D world, or drawn in the same look as the 3D, so the two blur together.
- **Clip prompts:** one simple, continuous, one-directional action. Use a start frame, and an end frame when the motion must arrive somewhere. Write "no reversing, no cuts, no morphing". Watch every clip at 2 fps, note its clean seconds, and use only those.
- **One figure with a gentle camera move holds** a whole 8 s clip. A sideways dolly along three figures lost two of them after about 2 s, and a push down a long table melted the table into the floor. Use clips for single figures and small moves. Groups stay stills, moved straight in code.
- **People in reconstructions are faceless sculptures,** never generated faces and never crude mannequins. Two directions were tried:
  - polished ivory statues on an empty amber stage;
  - matte plaster statues inside photoreal rooms (night noir with one small red glow, or day scenes in muted beige with one red object).
  The plaster look was preferred once. Neither look is fixed: the image style is chosen fresh before each film. Wherever statues are used, keep them to where no footage exists, about 15% of a film at most. Put the real photo of the person as an inset beside the statue. Dark painted figures in period clothing looked like toys, so avoid them.
- **Look consistency across a whole film** was not tested for the sculpture looks.
- **After every batch, check the count.** A generation can fail silently, or a list of available images can be frozen before all have arrived, so shots rendered as placeholders. Grep a contact sheet for the placeholder before the final render.
- **Label every generated moment** as an illustration.
- **Keep a slow, human pace** when driving an image service. Fast automated sending tripped "unusual activity" blocks. Never try to get around them.

---

## 8. Cuts, transitions, rhythm

- **A cut has a cause on screen:**
  - a whip because the camera is moving;
  - a flash because something lit up;
  - a stamp slamming;
  - footage carrying across;
  - a match cut;
  - a sound bridge.
  Never plain crossfades by default, and never black-screen-plus-boom.
- **The reference channels sit at opposite ends.** One calm reference measured about one hard cut every 20 s, with a visible change every 7 to 8 s and continuous motion inside each scene. A fast true-crime reference cut montages at a median of about 1.5 s, while its boards never stood still. Measurements of the best films in the sample put the median shot somewhere between about 4 and 7 s. Faster cutting was tried once together with a new look, so the result can't be read. Don't change look and cut rate in the same film.
- **Restraint.** Use fewer effects and the right rhythm. It must feel like the work of one director.
