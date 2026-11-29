# Worked case file: The Chemist

This folder follows one film through every stage of the `documentary-studio` skill. The film is the engine's English
example, **The Chemist**: a 70-second, **fictional** surveillance story about a man with no name and no face, found
through one car park in the invented city of Vessen. Every name, place, outlet, source and document is invented, and the
film says so on screen.

Use it to see what each stage hands to the next. The files are short because the film is short. A real 12-minute film
has the same files, only longer.

| Stage | Guide | File here |
|---|---|---|
| 0-1. Brief | [improve-loop](../../skills/documentary-studio/references/improve-loop.md), [research](../../skills/documentary-studio/references/research.md) | [brief.md](brief.md) |
| 1. Topic gap check | [research](../../skills/documentary-studio/references/research.md) section 2 | [topic-gap-check.md](topic-gap-check.md) |
| 1. Fact check | [research](../../skills/documentary-studio/references/research.md) section 4 | [factcheck.md](factcheck.md) (format example: the sources are invented) |
| 2. Outline | [script](../../skills/documentary-studio/references/script.md) section 6 | [outline.md](outline.md) |
| 2. Script | [script](../../skills/documentary-studio/references/script.md) | [script.md](script.md) (the engine reads [script.txt](../../engine/films/example/script.txt)) |
| 3. Voice | [voice-and-sound](../../skills/documentary-studio/references/voice-and-sound.md) | none: the example uses the silent voice, so the subtitles carry the narration |
| 4-6. Shots, 3D, build | [visual-style](../../skills/documentary-studio/references/visual-style.md), [3d](../../skills/documentary-studio/references/3d.md), [engine README](../../engine/README.md) | [shots.md](shots.md), a pointer to the engine's [shots.json](../../engine/films/example/shots.json) |
| 7-8. Mix and QA | [voice-and-sound](../../skills/documentary-studio/references/voice-and-sound.md), [qa](../../skills/documentary-studio/references/qa.md) | produced by the build: `films/example/qa/report.md` and `qa/contact.jpg` in your project |
| 9. Packaging | [titles](../../skills/documentary-studio/references/titles.md), [thumbnails](../../skills/documentary-studio/references/thumbnails.md), [descriptions](../../skills/documentary-studio/references/descriptions.md) | [youtube.txt](youtube.txt), [thumbnail-prompt.txt](thumbnail-prompt.txt), [thumbnail.html](thumbnail.html) and [thumbnail.png](thumbnail.png) |
| 10. After upload | [improve-loop](../../skills/documentary-studio/references/improve-loop.md) section 5 | [ledger-entry.md](ledger-entry.md) |

![The thumbnail, drawn in code](thumbnail.png)

## Walking through it

1. **Brief.** One event, one question, a spine of three conditions, the signature picture (the car park in 3D) and what
   the film will not do. No improvement is tested, because it is the first film.
2. **Gap check.** The shape of the search and the checklist. Because the story is invented, the matches are invented too
   and labelled so.
3. **Fact check.** Every line of narration traces to a source and a tag. The two accounts of the night disagree on the
   number of officers, so the film shows both. The five least certain facts tell the voice and review steps where the
   risk is.
4. **Outline.** The title with its word check, the spine table, chapters with character counts, and a check against the
   structure and data rules. It records honestly where the demo breaks a rule: it opens on an hour and a place, and its
   climax is short.
5. **Script.** The narration with each line's source and shot. The engine's `script.txt` holds the same text.
6. **Shots and build.** The engine's own `shots.json` is the shot list. Build it with the engine README (section 2).
7. **Packaging.** Three title options, a description that says plainly what is reconstructed, and chapters. The
   chapter times come from the draft build's shot timings with the silent voice (YouTube needs at least three chapters
   of 10 s or more); a paid voice changes them, so take real ones from your final master. There is no related-film link because there is no earlier film, and a
   placeholder must never reach a live description.
8. **Thumbnail.** `thumbnail-prompt.txt` is the prompt for an image generator. `thumbnail.html` draws the same layout in
   code, over the plugin's own 3D still, with the bundled Heebo font (SIL Open Font License 1.1). The man has no face, so
   the tracking frame stays empty: the layout's face slot carries the story instead of an invented likeness.
9. **Ledger.** The entry form after upload. The build line is filled in; every audience number is a placeholder, since
   the film was never uploaded.

## Rendering the thumbnail

From this folder, with Google Chrome installed (`chrome` below is its path on your system):

```text
chrome --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --window-size=1280,720 --virtual-time-budget=3000 --screenshot=thumb-raw.png "file:///<absolute path to this folder>/thumbnail.html"
```

`--allow-file-access-from-files` lets the page load the bundled font and the still from disk. The raw screenshot is
large; the committed `thumbnail.png` was reduced to 128 colours with Pillow
(`Image.open("thumb-raw.png").convert("RGB").quantize(colors=128, method=Image.Quantize.MEDIANCUT).save("thumbnail.png", optimize=True)`)
to stay under 250 KB. YouTube accepts thumbnails up to 2 MB, so for upload you can keep the full-colour PNG or save a JPEG.
