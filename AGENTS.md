# AGENTS.md

Notes for coding agents working in this repository or using its skills.

## Layout

```
.claude-plugin/marketplace.json     marketplace manifest (one plugin)
plugins/deaddrop-studio/
  .claude-plugin/plugin.json        plugin manifest
  skills/<name>/SKILL.md            six skills: documentary-studio, topic-research, packaging, film-3d, improve, setup
  skills/documentary-studio/references/   the ten stage guides the skills read
  engine/                           film engine (Node + headless browser + ffmpeg + Python), checker, tests, example films
  3d/                               Three.js render toolkit and example scenes
  pron/                             Hebrew pronunciation checks (Python)
  analytics/                        read-only YouTube analytics scripts (Python)
  examples/case-file/               every stage's output for the engine's fictional example film
```

Skills use only `name` and `description` in their front matter. Inside a skill, `<plugin>` means the plugin root:
`${CLAUDE_PLUGIN_ROOT}` in Claude Code, otherwise `../..` from the skill's folder when the whole repository is present. A
skills-only install copies just the skill folders; the skills then ask the user before cloning the repository.

## Setup

Requirements: Node.js 20+, ffmpeg and ffprobe on PATH, Google Chrome (or Playwright's headless shell), Python 3 with
`numpy scipy soundfile pillow`.

Never write inside `plugins/deaddrop-studio/` while making a film. Create a project and work there:

```
node plugins/deaddrop-studio/engine/init.mjs <project-dir>
cd <project-dir>
node setup.mjs --check      # reports what is missing, changes nothing
```

`node setup.mjs` (without `--check`) clones a third-party renderer and runs `npm install`; `--pip` installs Python
packages. The first 3D render (`tools/make3d.mjs`, also run by each example's `make_footage.mjs`) runs `npm install` for
three.js in the temp folder. Ask the user before running any of these. Settings and keys go in environment variables (prefix `DDS_`) or the
project's `.env` (see `engine/.env.example`), never in the repository.

## Tests

From `plugins/deaddrop-studio/engine`:

```
node tests/run.mjs
```

The tests need Node, Python (set `DDS_PYTHON` if `python` is not the right one) and ffmpeg, but not the renderer. They
work in a temp folder (`DDS_TMP`) and render nothing. CI (`.github/workflows/ci.yml`) also runs `node --check` on every
`.mjs` file, parses every `.py` file, and parses the two manifests.

Plugin manifests: `claude plugin validate . --strict` from the repository root, and the same on `plugins/deaddrop-studio`.

## Content rules

- Example films, scenes and docs are clearly fictional: invented people, places, organisations and outlets, labelled
  on screen. No claims about real people.
- No third-party footage, photos, map tiles, music or fonts unless their licence allows redistribution; name the source
  and licence. Bundled fonts are Heebo under the SIL Open Font License 1.1.
- Keep third-party notices (`engine/THIRD_PARTY.md`, `DEPENDENCIES.md`) exact.
- No keys, tokens, local paths, or names and emails of contributors or private persons in any file (third-party
  authors in the licence notices stay as they are).
- Nothing in this repository uploads or publishes videos. Paid calls (voice, image or video generation) and downloads
  need the user's yes first.
- Keep every text file under 256 KiB.
