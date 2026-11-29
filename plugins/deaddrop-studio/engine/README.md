# The film engine

This engine makes documentary films about intelligence operations in one documentary operator-screen style: a night-shift
operator's console (a top bar with the operation's conditions, a bottom rail with the reconstruction mark, the place and the
date), 3D reconstructions seen through an operator's screen, sources at native size in an evidence frame, drawn maps, Heebo type
(800 for headlines) and subtitles always on. Films are made in **English** (left to right) or **Hebrew** (right to left, every
layout mirrored), and more languages are one table away (section 7). It takes a script, a shot list, a voice (silent by default)
and your footage or 3D renders. Every picture is drawn in code on an HTML canvas and rendered frame by frame in a headless
browser. The score and the sound effects are synthesized. A checker enforces the variety rules of the documentary guides before
anything is rendered.

![](docs/example_feed.jpg)

## 1. Install into your own project

The plugin folder stays read-only. `init.mjs` copies the engine (and the plugin's 3D toolkit) into a project folder, and all
films, renders and settings live there.

```sh
node <plugin>/engine/init.mjs ~/my-films          # copies kit/ tools/ tests/ films/ 3d/ setup.mjs ...
cd ~/my-films
cp .env.example .env                               # optional: every value is auto-detected
node setup.mjs                                     # checks the tools, fetches the renderer
```

`setup.mjs` checks for:
- Node 20 or newer
- git
- ffmpeg and ffprobe, with libx264
- Python 3 with numpy, scipy, soundfile and pillow (`node setup.mjs --pip` installs these)
- a browser

It then clones the renderer, **lemo-opuscar** (MIT), from `https://github.com/lemomo-ai/lemo-opuscar` at the pinned
commit `bebbbe1`, into `~/.deaddrop-studio/lemo-opuscar` (`DDS_LEMO_DIR`), and runs `npm install` there. If no
Chrome, Chromium or Edge is found, it also installs playwright's headless shell.

Every missing item is printed with the command that fixes it. `node setup.mjs --check` only reports and changes nothing.

## 2. Render the example films (free: no paid service, no third-party assets)

```sh
node films/example/make_footage.mjs                # renders six 3D shots of a fictional car park (3d/examples/vessen)
node tools/make.mjs films/example                  # silent voice by default: the subtitles carry the narration
```

The example, **The Chemist**, is a 70-second **fictional** story in English (an invented codename, unit, city, port, newspaper
and coast; "FICTIONAL STORY" is on screen from the first frame). It opens cold on the moment a camera locks onto a car, asks its
question, goes back six years, and returns to the lock. It uses eleven devices: feed, wall, title, map, timeline, evidence,
citation, spine, document, versions and clock.

The second example, `films/example-he` (**הרוקח**), tells a version of the same story in Hebrew, right to left:

```sh
node films/example-he/make_footage.mjs             # five shots from 3d/examples/stakeout
node tools/make.mjs films/example-he
```

`make_footage.mjs` runs `tools/make3d.mjs`: the 3D toolkit is copied to the temp dir, `npm install` (three r186) and
`tools/lut.py` run there once, each shot renders at 30 fps (about a minute per shot on a desktop GPU), and `tools/clip.mjs`
imports it as footage with `"kind": "3d"`. The result is `films/example/out/example.mp4` (1920x1080, 30 fps, -14 LUFS) with
`films/example/qa/report.md` and `qa/contact.jpg`.

`make.mjs` runs the steps in this order and stops at the first one that fails:
**voice → build → check → render (30 s chunks) → score → mix → master → qa_video → mixcheck**

| | |
|---|---|
| ![](docs/example_map.jpg) | ![](docs/example_document.jpg) |

## 3. Make your own film

```sh
cp -r films/_template films/myfilm                 # fill in brief.md, script.txt, shots.json
node tools/clip.mjs films/myfilm clip1 source.mp4 12.5 4 --kind real --source "ARCHIVE" --date 2024-07-30   # footage you may use
node tools/make3d.mjs films/myfilm --scene <name> --shots a,b     # 3D shots from 3d/examples/<name>/ (see 3d/README.md)
node tools/build.mjs films/myfilm --draft          # words timed at a narration pace: fix the shot list before voicing
node tools/check.mjs films/myfilm                  # the variety rules R1-R8
node tools/still.mjs films/myfilm 12.4 --q "nograin=1"       # look at one moment without rendering
node tools/voice.mjs films/myfilm --eleven --dry   # paid voice: shows characters and credits, reads no key
node tools/make.mjs films/myfilm --voice eleven    # needs ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID in .env
```

The film-dir layout, the `script.txt` holes (`[real id]`, `[gap name s]`), the map file and the formats of `voice.json` and
`data.json` are in **SPEC.md**. The shot-list schema is `shots.schema.json`. Each device's options are in `kit/registry.mjs`
(`DEV[name].opts`). To preview one device alone with its demo options, run
`node tools/still.mjs films/example 2 --q "dev=orgchart&nograin=1"` after a build.

How cues work:
- Every shot starts on the first word of a sentence. `"at"` quotes any words of that sentence.
- `"marks": [...]` land elements on words: mark i is box i, pin i, row i, X i, and so on.
- `"@hole"` cues a `[real]` or `[gap]` hole.
- `"in"` sets the transition into the shot: `cut`, `whip` (the camera moving), `flash` (something lit up) or `dip` (a short fade
  through black). There is no crossfade and no black-plus-boom.
- `"src"` puts a source line ("ACCORDING TO ...") in the top bar; `"place"` and `"date"` set the rail (they carry forward, the date
  tile flips; an ISO date such as `2025-03-14` is drawn in the film's format).
- `"music"` names the situation from this shot on; `"hit": true` puts a reveal on it.
- shots.json `"spine"` lists the operation's conditions; their lamps light in the top bar and on the spine board as the
  narration names them, works on them (amber, blinking) and meets them (green).
- shots.json `"fictional"` writes a fiction note on every shot's rail (`true`: the language's own words).
- shots.json `"lang"` sets the film's language (section 7).

## 4. The devices

Every text layout stands on a moving picture: its `bg`, or the last picture before it, blurred and drifting (never an empty field).

| Device | Kind | What it shows |
|---|---|---|
| `feed` | picture | An operator's screen over a clip (a 3D render or footage): corner brackets, camera name and state chip, link light, delay, a running clock; tracking boxes that turn amber when they lock; an optional two-line head |
| `evidence` | picture | A source at native size (never past 1.5x) in a 1 px frame over a blurred copy of itself, its source tag, an optional name label (big name, thin amber line, no box) |
| `map` | picture | A drawn vector map: land, coast, borders, roads, place pins, amber routes with a travelling dot, an area ring, a smooth eased camera; sharp at any zoom (no tiles) |
| `wall` | picture | A screen wall of clips or stills with numbers and an amber clock; one screen lights up |
| `spine` | board | The operation's conditions as lamps across the lower third (dark, amber, green) |
| `timeline` | board | Dates drop in along a line; an amber head runs to the latest |
| `clock` | board | A big time tile that flips (or counts), with a line under it; sharp over its picture with `sharp` |
| `versions` | board | Two sources disagree: two figures count up under their source pills, one red |
| `orgchart` | board | The red-X chart on cream: portraits or initials in rows; a red X lands on each name |
| `citation` | doc | The "according to" card: outlet, date, the sentence, one phrase highlighted once |
| `document` | doc | A paper file: classification line, typed rows, redaction bars, a stamp |
| `quote` | doc | A statement screen: lead line, the quote (second line amber), who said it, a red bar |
| `title` | card | A question or chapter in Heebo 800 over a picture (second line amber), or the opening fiction notice |

The console and the subtitles are drawn by the page over every shot: subtitles in Heebo 700 on a black box at 62% opacity,
the top bar (spine lamps, the count, the source line) and the bottom rail (RECONSTRUCTION / ILLUSTRATION from the source's kind,
the source, the fiction note, the place, the date tile). In English the lamps and the date tile sit on the left; in Hebrew, on
the right.

## 5. Variety rules (tools/check.mjs, enforced before render)

From `skills/documentary-studio/references/visual-style.md`:

| Rule | Requires |
|---|---|
| R1 | Never the same device twice in a row. |
| R2 | No asset (clip, still, 3D render) is the picture of more than 2 shots. |
| R3 | Never two document cards in a row, never two stills in a row. |
| R4 | At most 2 shots running without a picture (text stands on moving pictures). |
| R5 | On boards, documents and cards, something new lands at least every 7 s (pictures move by themselves). |
| R6 | Every reconstruction (3D) or illustration (generated) carries its mark (RECONSTRUCTION / ILLUSTRATION, in Hebrew שחזור / המחשה) for its whole shot. |
| R7 | No single real clip carries more than 5% of the film. |
| R8 | Subtitles are burned in, always on. |
| W1 (warning) | A sentence that attributes a claim ("according to", "reportedly", "sources say"; in Hebrew "לפי") gets a source line or a citation card. |
| W2 (warning) | A subtitle faster than the language's reading speed (English 20, Hebrew 17 characters a second). |

The screen-time shares by kind and the median shot length are printed as INFO next to the guide's targets. Loosen limits per
film with `"rules"` in shots.json (`maxUses`, `maxText`, `maxHold`, `realShare`).

## 6. Sound

- **Score** (`tools/score.py`): an original score in E minor, one cue per situation: `dread` (drone, far tone, slow heartbeat,
  a three-note harp figure that asks), `pulse` (the watch: a low pulse, a pad, a dry pizzicato tick), `operation` (an action
  thriller at 120 bpm: string ostinato in sixteenths, octave bass, toms and a big drum, low brass stabs, a climbing tremolo, a
  long violin melody), `fallout` (only where innocents die), `coda` (the figure resolved) and `none`. A reveal is a riser,
  half a second of silence, then a hit. Instruments come from the renderer's CC0 sample library when it is installed
  (`node setup.mjs --samples`), otherwise from the built-in synth (`tools/minisynth.py`).
- **Mix** (`tools/mix.py`): voice at -18 dBFS active RMS; the music's median level in the pauses 13 dB under the speech level,
  ducking 6 dB while the narrator speaks; effects only on visible causes, each trimmed to its scene. With the silent voice the
  music is placed against a virtual narrator on the word timings, so a voice can be added later without remixing by hand.
- **Master** (`tools/master.mjs`): -14 LUFS, true peak at or under -1.5 dBTP after AAC.
- The tools measure levels; they cannot judge taste. Have a person listen.

## 7. Languages and voices

shots.json `"lang"` picks the film's language: `"en"` or `"he"` (without it: Hebrew when the script has Hebrew letters, else
English). Everything that depends on it lives in one table, `kit/lang.mjs`:
- every word the engine draws by itself (CONDITIONS 2 OF 3, RECONSTRUCTION, FICTIONAL STORY, LINK: ACTIVE, DELAY, km, Drawn map);
- the reading direction: Hebrew layouts run right to left, English ones are mirrored (anchors, alignment, reading order, growth
  directions, the whip). Timelines, clocks, digits, map geography and footage are never mirrored;
- the silent narration clock (about 155 words a minute in English, about 125 in Hebrew, with pauses at commas and full stops),
  the subtitle line length (42 / 46 characters) and the reading speed the checker warns over;
- the attribution words for W1, date formats for ISO dates (`14 MAR 2025` / `14.03.2025`), number formats, voice language codes.

To add a language, copy the `en` entry, translate its words, set `dir`, and measure its narration pace. Device demos
(`kit/registry.mjs` `demo`) are per language too.

Write the script in natural spoken language for its listeners, not a translation. Avoid abbreviations with full stops ("Dr.",
"U.S."): a full stop ends a sentence, and a shot can only start on a sentence. Give marks two or more distinctive words, since a
mark lands on the first match after the shot starts.

The default voice is `--voice silent`: silent segments on the language's narration clock, with the words on screen as
subtitles, so the film works with the sound off. Options:
- `--voice eleven`: ElevenLabs (paid; `--dry` shows the cost first). The film's language is passed as the language code.
- `--voice sapi` (Windows) picks an installed system voice of the film's language (English voices come with Windows; a Hebrew
  one must be installed) and times the words from the engine's progress events. `--voice say` (macOS) and `--voice espeak`
  (espeak-ng you installed yourself, GPL-3.0) spread the words over the speech. All three are timing placeholders, not narration.

## 8. Tests and QA

```sh
node tests/run.mjs       # no renderer needed: matching and cues in English and Hebrew, subtitles, the language table,
                         #   both examples and the R1-R8 fixtures through the checker, the mix level
node tests/frames.mjs    # needs setup: a gallery of every device in English and in Hebrew: frame 0 finished, frames deterministic,
                         #   tests/audit.mjs on every string drawn (no Hebrew left in English, nothing off the frame)
node tests/audit.mjs films/example    # the same text audit on a built film (overlaps are listed for a person to judge)
```

Both work in the temp dir (`DDS_TMP`), never in your project. QA helpers in `tools/qa/`:
- `fdiff.mjs <film> <shotId>...`: the consecutive-frame flicker test (18 frames in a row; one pair that jumps is a flicker)
- `shotframes.py <film> <mp4> --dev feed,map`: per-shot frame strips
- `contact.py`, `darkshare.py`, `scansheet.py`, `tile.py`

`qa_video.py` also reports the dark share (frames more than 60% under luma 28; aim for a few percent).

## 9. Configuration and platforms

The engine's settings resolve in this order: environment, then `.env`, then auto-detection. Run
`node tools/config.mjs` to see what it found. Keys and their defaults are in `.env.example`. The ElevenLabs key is
read only by `voice.mjs`, only when credits are about to be spent, and is never printed.

Everything is cross-platform node and Python, except `--voice sapi` (Windows) and `--voice say` (macOS). The page draws only with
the bundled Heebo, so a film renders the same on every system. WebGL for the 3D
shots wants a GPU; on software rendering it works, much more slowly. The sample library (`node setup.mjs --samples`) needs `sh`
(Git Bash on Windows) and a large download.

House rules carried by the engine:
- No third-party footage, photos, map tiles, music or sound effects in the engine or the example.
- Maps are drawn; imagery is never enlarged past 1.5x.
- The fonts are OFL (`kit/fonts/OFL.txt`).
- Temp files go to `DDS_TMP`. Nothing is uploaded.

Third-party notices are in `THIRD_PARTY.md`.
