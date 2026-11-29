# Thumbnails

For every film, write `thumbnail-prompt.txt` in the film folder and paste it into the delivery message. The user generates the real thumbnail in an image generator that handles non-Latin text and fonts well. The weak point is rarely the generator but a vague prompt that breaks the text. An HTML or PIL composite (`thumb.html`) is the fallback.

---

## 1. The layout of the top launches

In the films this method was developed on, the thumbnails of the best launches shared one layout:

- **A real, sharp, recognisable face on the left,** about a third of the width, as a photographic cutout from the chest up. For an operation story, add four corner brackets around it, like a tracking frame on a surveillance screen, with nothing inside the frame.
- **A tilted red brush-stroke banner** with two or three huge words that name the method or the constraint, for example "zero witnesses" or "six weeks inside". Not the question.
- **One object on the right** that is the method: the vehicle, the building, the device. Make it the brightest thing in the image.
- **A small inset:** a map fragment with a red circle, or a counter ("40 days").
- **At most about six words in all,** readable at phone size and on a TV (a large minority of views can come from TV screens; check your own device report).
- **A saturated teal-and-orange grade,** deep blacks and glowing highlights. Three elements at most, with one clear focal point.
- **The same banner, font and corner tag on every film,** so the channel reads as a series.

**How sure we are:** this layout matches the winners, but click rate does not prove the face. The highest click rate in the sample went to a film with no face (a dark building, three words, a red circle). Weaker launches carried three or four lines of question text beside the face, or no face. Test it (section 5).

**Craft points that were checked:**
- **A real photo with real people beats a drawn poster.** The drawn version looked like clip art beside it.
- **Say the shocking thing, leave out the how.** Add one curiosity mark (a circle or an arrow) only when it adds something.
- **Grade the photo dark toward the text side** so the words sit on calm ground.
- **Point eye lines at the title or the object.** Faces should carry a strong expression that is documented in the photo.
- **Keep the claim on the thumbnail inside what the film sources.** A round number ("40") for "about six weeks" is acceptable if the film says "about six weeks". Offer a stricter word ("about") as an option.

---

## 2. Real people

- **Real people appear only in their documented role,** never in an invented act. Public officials appear as they do in published photos.
- **Use the real face, not an invented one.** Upload the published photo as a reference image. Tell the generator not to beautify the face, change the age, or add clothing, symbols or flags. If it can't hold the likeness, paste the real photo in by hand and generate only the rest.
- **For a news photo that isn't free** (a building after a blast, from a broadcaster), use it as a shape reference only. Ask the generator to redraw it, with no broadcaster logo.

---

## 3. Wording that gets past content filters

One prompt was refused as a policy breach because it combined three things: an explosive charge, a device over a named real city, and a target frame around people. Write every prompt so it cannot read as an attack:
- no weapons, explosives, charges or missiles drawn;
- no cross-hair or target on a person (corner brackets only, with nothing inside them);
- no fire, smoke column, explosion, blood, wound or body;
- no named real city as a target.

Describe neutral objects ("a small consumer quadcopter with red LED lights") and let the reference photo carry the story.

---

## 4. The prompt template

Write the instructions in English and quote the text exactly in the film's language. Replace everything in `<…>`.

```
YouTube thumbnail, 16:9, 1280x720. A bold documentary-thriller collage, the same
family as the channel's other thumbnails and one level above them: hyper-real,
razor sharp, saturated teal-and-orange grade, deep blacks, glowing highlights.
Three elements only, one clear focal point, readable at phone size and on a
television.

REFERENCE IMAGES (upload them with the prompt)
1. THE FACE: <file> (<who>, <event>, <date>; photograph by <author>, <licence>).
   His/her face must be this face, not an invented one: <hair, beard, clothing,
   expression, direction of gaze>. Do not beautify, do not change the age, do not
   add <headwear / tie / uniform / flag>. If the generator cannot keep the
   likeness, paste the real photograph in by hand and generate only the rest.
2. THE OBJECT: <file> (<what it is, source>). Use it as the model for the shape.
   <If not free:> It is a news picture and is not free: redraw it, do not copy
   the frame, and no broadcaster logo may appear.

ELEMENT 1, THE FACE (left 36% of the frame, a large cutout from the chest up):
<pose and gaze toward the object>. Photographic cutout with a thin white outer
glow and a cool teal rim light from the right. Around head and shoulders a thin
amber tracking frame: four corner brackets only, nothing inside it: no
cross-hair, no dot on the skin, no wound, no damage of any kind. No gesture, no
weapon near him/her.

ELEMENT 2, THE OBJECT (centre and right, the brightest thing in the image):
<the place or object, time of day, the one detail that tells the story>. A thick
hand-drawn red circle rings <the detail>. A thin amber line, like a link drawn
on a screen, runs from the tracking frame to that circle. <Optional: faint
surveillance-monitor grain and scan lines.> No people, no fire, no smoke, no
explosion, no missile, no aircraft.

ELEMENT 3, <THE INSET> (bottom right corner):
<a small map fragment with a red circle / a black counter panel with amber
seven-segment digits reading <N> and one word under it>. Digits stay left to
right.

TEXT (top right, the first thing you read):
The text is <language>, written <left to right / right to left>. Do not mirror,
flip, reverse or invent letters. Render exactly these lines and nothing else:

Main title, huge, white #FFFFFF letters with a thick black outline, on a slanted
(about -6 degrees) bright red #D9162B brush-stroke banner with rough painted
edges:  <2-3 WORDS>
Small tag above the banner, black #111111 letters in a small white box tilted the
other way:  <2 WORDS>

- Letters, in reading order: <word> = <letter> <letter> … (name every final
  letter form and every doubled letter) / <word> = …
- Word order: <first word> sits on the <RIGHT/LEFT>, <second word> on the <LEFT/RIGHT>.
- Font: an extra heavy condensed sans serif in the style of <font>, no serif, no
  italics, tight spacing, a strong drop shadow.
- The main title spans about 52% of the frame width. The red banner is the only
  large red area (plus the thin red circle). The amber of the frame, the line and
  the counter is #F7A928.

DO NOT: add any other words, other-language titles, other numbers, watermarks,
logos, a channel name, flags, emblems or a broadcaster's bug; show any other
recognisable person; show blood, a wound, a body, a weapon, a missile, flames or
an explosion; put a cross-hair or a target on a face; change the face from the
reference.

If the generator cannot hold the text, generate without text and set
<MAIN TITLE> in <font> by hand on the red banner.
Second option for the words: main title <…>, tag <…>.
Third option: main title <…>, tag <…>.

The claim on the thumbnail stays within what the film sources: <which source
says it, and who denies it>.
```

### Rules for right-to-left scripts (Hebrew, Arabic, Persian)

- **Say it plainly** that the text runs right to left, must not be mirrored or reversed, and that digits stay left to right.
- **Spell every word letter by letter,** naming every final form (Hebrew ן ם ך ף ץ) and every doubled letter. For example: שבועיים ("two weeks") = ש ב ו ע י י ם (two yods, a final mem at the end).
- **Say which word sits on the right** and which on the left.
- **Name the font style.** For Hebrew: a very heavy sans in the style of Rubik Black or Heebo Black. Give colours in hex, and the size and place of every line.
- **If you build a fallback image in PIL,** note that PIL without raqm does not shape right-to-left text. Reverse the string by hand, and check the result by eye.

---

## 5. Testing thumbnails

- **Use YouTube Studio's A/B test:** three clearly different ideas, all at least 1280x720, with the winner picked by watch-time share. Very similar variants end "inconclusive". For example:
  - (A) the standard layout with the face;
  - (B) the object alone, large, with the banner;
  - (C) a real frame of the event with a two-word banner.
- **Start on older films.** YouTube advises it, and a test at upload splits the launch impressions. Move to testing at upload only after the tool has given clear winners on your channel.
- **Keep the title fixed** while thumbnails are tested. Record each result in the ledger (see `improve-loop.md`).
- **Check the thumbnail at small size** before delivery: a phone feed tile and a TV row.
