# Film engine: the contracts (read by every tool; keep in sync with README.md)

Every tool takes the FILM DIR as its first argument, e.g. `films/example`.
No tool has a hard-coded path: every path comes from `tools/config.mjs` / `tools/config.py` (environment, then `.env`, then
auto-detection; see `.env.example`). Temp files go under `DDS_TMP` (default `<system temp>/deaddrop-studio`).

## Film dir layout
```
films/<name>/
  brief.md        the film brief (story, spine, signature picture, voice, sources)  - human
  script.txt      narration + holes (format below)                                  - human
  shots.json      the shot list (schema: shots.schema.json)                          - human
  map.json        drawn map data for the map device (optional; format below)         - human or a converter
  footage/        <id>/f_0001.jpg... + <id>/clip.json  (frame sequences, deterministic seeking)
                  <id>/audio.wav (optional: the clip's real sound); stills: footage/<name>.jpg|png
  voice/          voice.json + segNN.wav (+ segNN.json)  - tools/voice.mjs
  index.html, kit/  COPIED from the project's kit/ by tools/build.mjs (never edit here)
  data.json       written by tools/build.mjs
  out/            chunks/, video.mp4, score*.wav, stem_*.wav, mix.wav, mix_windows.json, <name>.mp4
  qa/             report.md/json, sheets, fd/ (flicker test)
```

## footage/<id>/clip.json (tools/clip.mjs, tools/make3d.mjs)
```json
{ "n": 180, "fps": 30, "w": 1920, "h": 1080, "src": "file.mp4", "in": 0, "audio_dur": 0, "kind": "real|3d|generated", "source": "...", "date": "..." }
```
`kind` decides the rail's mark in the film's language (3d -> RECONSTRUCTION / שחזור, generated -> ILLUSTRATION / המחשה) and which
rules apply (R6 labels, R7 counts real clips only).
`source` and `date` fill the evidence frame's tag unless the shot sets its own.

## script.txt
- `# ...` comment line. Blank lines are ignored.
- `[real <clipId>]` a hole the length of `footage/<clipId>/clip.json` `audio_dur`; the clip's audio plays there.
- `[gap <name> <seconds>]` a silent narration hole (the fiction notice, a question card, the end).
- Any other line is narration. Consecutive narration lines between holes form one SEGMENT (voiced as one file).

## voice/voice.json (tools/voice.mjs writes it)
```json
{ "provider": "silent|sapi|say|espeak|eleven", "segs": [ { "file": "seg00.wav", "text": "...", "dur": 4.12,
    "words": [ { "w": "word,", "s": 0.05, "e": 0.41 } ] } ] }
```
Times are seconds inside the segment file. `w` keeps the script's punctuation. `silent` (the default) writes silent files timed
at the film language's narration pace (`kit/lang.mjs` `pace`: about 155 words a minute in English with its pauses, about 125 in
Hebrew; the same clock as `build.mjs --draft`).

## data.json (tools/build.mjs writes it; the page, score.py, mix.py, qa_video.py read it)
```json
{
  "fps": 30, "W": 1920, "H": 1080, "DUR": 69.8, "title": "...", "lang": "en", "subs": true, "fictional": true,
  "VOICE": [ { "file": "voice/seg00.wav", "at": 4.2, "len": 16.1 } ],
  "WD":    [ ["word", 4.25, 4.61] ],
  "SENT":  [ { "text": "...", "s": 4.25, "e": 8.0 } ],
  "HOLES": [ { "id": "notice", "kind": "real|gap", "at": 0.0, "dur": 4.2 } ],
  "REALS": [ { "id": "clip", "file": "footage/clip/audio.wav", "at": 0.0, "dur": 5.8, "gain_db": 0 } ],
  "SHOTS": [ { "id": "s01", "dev": "feed", "kind": "picture|board|doc|card", "start": 0, "end": 6.81,
               "tin": { "type": "cut|whip|flash|dip", "dur": 0.0 }, "music": "dread", "hit": false,
               "plan": { "land": [1.5] }, "beats": [1.5], "opt": {}, "srcs": ["k_e_lock"], "gnd": "k_e_day",
               "rail": { "mark": "RECONSTRUCTION", "source": null, "src": null, "place": "VESSEN", "date": "2025-03-14", "dateAt": 0.15, "top": false, "off": false, "kinds": ["3d"] } } ],
  "SPINE": { "label": "CONDITIONS", "items": [ { "name": "THE PLACE", "named": 42.3, "active": 45.3, "met": 48.1 } ] },
  "SFX":   [ { "t": 12.3, "k": "tick|click|flip|paper|stamp|thud|whoosh|beep|hit|riser", "end": 13.0, "db": 0 } ],
  "FLASH": [ 49.17 ],
  "MUSIC": [ { "a": 4.17, "b": 23.9, "mood": "dread|pulse|operation|fallout|coda|none" } ],
  "REVEAL": [ 20.57 ],
  "CUTS":  [ 4.17, 11.5 ],
  "TRANS": [ { "t": 20.57, "type": "flash", "a": 20.5, "b": 20.64 } ],
  "CUES":  [ { "from": 4.25, "to": 6.1, "text": "..." } ],
  "CL":    { "k_e_lock": { "n": 210, "fps": 30, "w": 1920, "h": 1080, "kind": "3d" } }
}
```
- `SHOTS[].start` is the first word of the sentence that cues it (or a hole start); `end` = the next shot's start.
- `plan.land` = absolute times at which the device's elements land (word marks win); `beats` = those inside the shot.
- `srcs` = the shot's primary sources (the asset rule counts these); `gnd` = the picture a text layout stands on (its `bg`,
  else the last picture before it).
- `rail` = the console's bottom rail (mark, source, place, date tile; place and date carry forward, the tile flips on a change)
  and `top` = whether the top bar shows (a source line, or a spine lamp already named).
- `SPINE` items change state at their cue times: hid -> dark (named) -> amber, blinking (active) -> green (met).
- `SFX.end` = the end of the scene that caused it: every sound effect is trimmed there.
- `FLASH` = designed soft flashes (stamps, flash cuts); the QA does not call them glitches.
- `MUSIC` sections are contiguous and cover 0..DUR. A shot's `music` (default `pulse`) starts a section; a change is a cut.
- `REVEAL` = starts of shots with `hit`: the score puts a riser before, 0.5 s of silence, and a hit on it.
- `CUES` = subtitles, always on: one line per phrase, a long phrase split into balanced lines (`subChars`, default from the language:
  42 in English, 46 in Hebrew). The checker warns (W2) on a cue faster than the language's reading speed (`cps`).
- `lang` = the resolved language (shots.json `lang`, else Hebrew when the script has Hebrew letters, else English).

## map.json (the map device; any name via `opt.geo`)
```json
{ "units": "km", "land": [ [[x, y], ...] ], "lakes": [], "borders": [ [[x, y], ...] ], "roads": [ [[x, y], ...] ],
  "places": { "port": { "at": [0, -120], "name": "Port Aske" } }, "labels": [ { "at": [-110, -10], "text": "PALE SEA", "s": 34 } ] }
```
Kilometres, x east, y north. A GeoJSON FeatureCollection (lon/lat) also works: Polygon/MultiPolygon -> land,
LineString/MultiLineString -> borders, Point with `properties.name` (and `id`) -> places; it is projected equirectangular around
its centre. Use public-domain data (Natural Earth) or your own; never map tiles. The map is drawn as vectors at the current zoom,
so it is never enlarged.

## Audio levels (mix.py; skills/documentary-studio/references/voice-and-sound.md)
- Narration active RMS -18 dBFS; real clips at the narration's loudness - 1 dB, dry.
- Music: the median music level in the pauses = **13 dB under the speech level**; it ducks 6 dB from the voice envelope while the
  narrator speaks (6 dB deeper under real clips); a ceiling keeps every speaking window at least 9 dB clear. With a silent voice
  the same is solved against a virtual narrator at -18 dBFS on the word timings.
- Effects relative to the voice level, trimmed to their scene, 8 dB down under real clips.
- Mix out: out/mix.wav + out/stem_voice.wav, out/stem_music.wav, out/stem_fx.wav (pre-limiter, at mix gain) + out/mix_windows.json.
- master.mjs: two-pass loudnorm to **-14 LUFS**, TP target -2.0 (AAC at or under -1.5), H.264 CRF 18, BT.709, AAC 256k -> out/<name>.mp4.

## The page contract (the renderer: lemo-opuscar, MIT, fetched by setup.mjs)
`index.html` exposes `window.DUR`, `window.READY`, `async window.render(t)`; `?from=&to=` renders a stretch;
`?shot=<id>` one shot; `?dev=<name>` a device with its registry demo; `?nograin=1` for stills.
Renderer: `node <DDS_LEMO_DIR>/core/render/video.mjs <film> --fps 30` (tools/render.mjs runs it in chunks).
Every device is a pure function of time: no Math.random, no state carried between frames, frame 0 finished.

## Language and text direction
- shots.json `"lang"` picks the film's language: `"en"` (left to right) or `"he"` (right to left). Without it, `build.mjs` uses
  Hebrew when the script has Hebrew letters, else English. A region tag (`en-GB`) uses its base; an unknown tag falls back to
  English with a WARN.
- `kit/lang.mjs` is the one table of everything that depends on the language: every word the engine draws by itself (the spine
  label and its count, the reconstruction / illustration marks, the fiction note, the feed's link and delay, the map's km and
  credit), the reading direction, the silent narration clock, the subtitle line length and reading speed, the attribution
  words the checker looks for (W1), the date and number formats, the voice language codes. Add a language by adding an entry.
- The layouts are designed right to left. In a left-to-right language every layout is mirrored: anchors, alignment, reading
  order and growth directions (the console's lamps and date tile, the source line, the rail's mark, the feed's camera name and
  link, name labels, tags, tracking-box labels, wall numbering, spine lamp order, org chart order, the citation's outlet, date
  and highlight, the document's rows, redaction bars and stamp, the quote box and its red bar, title and map titles, side
  shades, the map's scale bar and credit, the whip direction). Never mirrored: timelines (earliest on the left), clocks and
  digits (`num()` draws fixed-width digits, always left to right), map geography (pins label to the east unless `left`) and
  footage.
- `versions`: `left` and `right` are where the two figures stand; the one on the start side lands first (right in Hebrew,
  left in English). `evidence` `side`: default the start side.
- Dates written in ISO form in shots.json (`2025-03-14`, `2025-03`) are drawn in the film's format (`14 MAR 2025` in English,
  `14.03.2025` in Hebrew) on the rail, evidence tags, citations and timelines; other date strings are drawn as written. Counted
  numbers (`versions`) get thousands separators in English.
- Fonts: Heebo 800 for headlines, Heebo 500/700 for everything else (Hebrew and Latin subsets, OFL).
- Text is split by word only (never by letter), so niqqud stays on its letters.
- Cue matching (`tools/match.mjs`) ignores niqqud, cantillation, accents, case, apostrophes, hyphens and punctuation, and falls
  back to a spelling-blind skeleton (without the vowel letters) for Hebrew. Avoid abbreviations with full stops ("Dr.", "U.S.")
  in a script: a full stop ends a sentence, and a shot can only start on a sentence.
- `?audit=1` on the page logs every string drawn with its box (`tests/audit.mjs` checks for stray script and text off the frame).
