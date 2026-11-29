# Film brief: <TITLE>

Fill this in first. A fresh session reads this file, README.md and SPEC.md.

- **Story in one line:**
- **The one question the film answers:**
- **Shape:** a tense cold open on the moment, the question, the story from the start, back to the moment
- **Spine:** the 3-5 conditions the operation needed (shots.json "spine")
- **Signature picture:** the one place in 3D (tools/make3d.mjs) or an operator's screen over real footage
- **Footage list:** id, source, in/out, rights note, kind (real / 3d / generated). Use only footage you have the right to use.
  Import with tools/clip.mjs (`--kind`, `--source`, `--date`).
- **Maps:** drawn (map JSON or GeoJSON of public-domain data such as Natural Earth); no third-party tiles
- **Voice:** silent first (`--voice silent`, the subtitles carry the words), then ElevenLabs (`--voice eleven`; run
  `node tools/voice.mjs films/<name> --eleven --dry` first to see the cost)
- **Music:** the situation per stretch (dread, pulse, operation, fallout only where innocents die, coda) and the reveals ("hit")
- **Language:** shots.json "lang" ("en" left to right, "he" right to left); see films/example and films/example-he
- **Facts:** every claim with its source (factcheck.md next to this file); every "according to" gets a source line or a citation card
