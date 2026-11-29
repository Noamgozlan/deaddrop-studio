# Descriptions, chapters, links and the end screen

Each film folder holds two text files:
- **`youtube.txt`** holds only text to paste: the title (recommended plus alternatives), the description and the tags.
- **`upload-notes.txt`** holds everything else: the title note, the end-screen plan, upload-day advice, the private-names check and the settings.

**Why two files:** in one case an internal note ("end screen: …, 12 seconds" and "don't upload on the same day as another film") was pasted along with the description. It went live and a viewer noticed. Another live description still carried a placeholder, "[link to the … film]", instead of a real link.

The examples below are invented (fictional agencies, countries and places).

---

## 1. The description, in order

1. **Source line (line 1).** One or two short sentences: who reported it, and what is confirmed or denied. For example: "According to an investigation by The Vessen Ledger. The Corvane government has never confirmed or denied it." This line does the attribution work for a flat title (see `titles.md`).
2. **Hook paragraph.** The cold open in prose, in the present tense: the object and the paradox. For example: "A grey van on the shoulder of a coast road outside Tarrow. Under the tarpaulin, a remote camera rig. No one in the cab."
3. **Context paragraph.** The date, the person and what happened, in two or three sentences, plus the versions ("the ministry gave three versions in a week").
4. **Spine paragraph.** The film's list, named: "The film follows the five obstacles the plan had to clear, one after another: … Four were cleared. The fifth was not, and because of it the story is known."
5. **Optional last-part paragraph.** What the final chapter covers (the versions, the arrests, the silence).
6. **"What you see in the film."** Say plainly which material is real and which is reconstructed. For example: "The road, the van and the cars are a 3D reconstruction, not footage, and are marked as such for their whole length. The photos and videos from the scene, the funeral, the press conference and the news clips are real material. The arrest itself is not shown." Also say what is unknown and therefore schematic (the interior layout), and that moments nobody filmed are shown as animated illustrations marked as such.
7. **Link to the related film,** with one line of what it is. For example: "The previous film, on the forged-passport workshop in Kessa:" followed by the real URL. Put it above the chapters, and as early as the source line allows (line 2 is a good target). Never leave a placeholder.
8. **Business contact line** (if the channel takes sponsors), directly above the chapters: `<business contact line>`, in the film's language and in English.
9. **Chapters.**
10. **Sources.** Outlet, author where useful, headline in its original language, and date. Then the footage credits by outlet, the photo credits with licence ("CC BY 4.0, via Wikimedia Commons"), and the satellite imagery credit. End with "Full list in credits.json". When part of the audience distrusts a named journalist, keep the name here and attribute to the outlet in the narration.
11. **Tags.**

---

## 2. Chapters

- **0:00 is the first chapter,** and timestamps come from the final master, not from the plan.
- **Use 8 to 10 chapters** on a 10 to 15 minute film.
- **Name them as short, concrete nouns or questions,** never "Chapter 3". One to three words from the story work well, for example: 0:00 The empty office, 2:10 Five obstacles, 6:05 The harbour, 11:20 Four of five. Naming them as questions is an untested idea.
- **The last chapter's name can recount the spine** ("four of four", "five of six").

---

## 3. Tags

YouTube calls tags minor, so spend two minutes on them, no more:
- **5 to 8 spellings of the main names** in the film's language and in Latin letters. Transliterations vary, so include the common ones.
- **The place and the event in both languages,** plus the date in words.
- **A few genre tags** ("documentary", "true story") and the channel name.
- **No private people's names.**

---

## 4. The end screen and the handoff

Close to half the viewers reached the last second of the films this method was developed on. Yet end-screen views were close to zero, with no playlists and no description links, until this was fixed.

- **The narrator's last lines name the related film.** Say them before the end card appears, while the viewers are still there.
- **The end card:** one video element pinned to the next film of the series (not "best for viewer"), plus subscribe. Somewhere between 12 and 20 seconds is common; there is no measured winner. Choose one and measure end-screen clicks.
- **The series playlist:** add the film to a playlist of its series and set it as the official series, so "next" is the next episode.
- **Pinned comment:** one question about the film plus the link to the related film. It is cheap, and its effect is unproven.
- **Go back to the previous film of the series** and point its end screen and pinned comment at the new one.

---

## 5. Upload notes (`upload-notes.txt`), never pasted

- **The title note:** what each word of the title rests on, who denies it, and which alternative is the careful one (see `titles.md`).
- **The end-screen plan:** which film, which side, how many seconds.
- **Timing:** never upload within about 24 hours of another film. Same-day pairs hurt one of the two films each time it was tried. Judge a film after 3 to 5 days, not the first evening. Upload day and hour are not proven to matter.
- **Before upload:** check that no private person (bodyguard, detainees, staff) is named in the description, the tags or the image. The film itself does not name them.
- **Settings:** if the film deals with killing or war, answer the platform's sensitive-events questions honestly. Note what is not shown (no bodies, blood or the moment of the hit).
- **The thumbnail test plan** (see `thumbnails.md`).

---

## 6. Template (`youtube.txt`)

The labels below are in English. Write them in the film's language (for a Hebrew film: כותרת, כותרות חלופיות, תיאור, פרקים, מקורות, תגיות).

```
Title (recommended):
<How did … the superlative target …, impossible constraint?>

Alternative titles:
<different hook>
<careful form, attributed or without the actor>

Description:
<Source line: according to <outlet>. <Who> never confirmed / denies it.>

<Hook paragraph: the object and the paradox, present tense.>

<Context: date, person, what happened; the versions.>

<Spine: "The film follows the N <problems/conditions> …: a, b, c … N-1 held.
The last one failed, and because of it the story is known.">

<Optional: what the last part covers.>

What you see in the film: <what is real material>. <What is a 3D
reconstruction or schematic, marked as such for its whole length, and what is
unknown>. <Moments nobody filmed are shown as animated illustrations marked
"illustration">. <What is not shown.>

<Related film, one line>:
<real URL>

<business contact line, film's language>
<business contact line, English>

Chapters:
0:00 <chapter>
<m:ss> <chapter>
…
<m:ss> <spine recount, e.g. "four of five">

Sources:
<Outlet>, <author(s)>, "<headline>", <d.m.yyyy>
<Outlet>, <d.m.yyyy> (via <outlet>, <outlet>)
…
Footage: <outlets>. Photos: <source>, <licence>, via <site>.
Satellite imagery: <provider>. Full list in credits.json.

Tags:
<name spelling 1>, <name spelling 2>, …, <place>, <event + year>,
<genre>, <channel name>, <Latin spellings>, …
```

Before handing it over, search the file for `[`, `<`, "link" and "TODO". A placeholder must never reach a live description.
