# Outside tools

DeadDrop Studio does not copy these projects. Install the ones you need from their authors, and read their licences.

## Needed for 3D and the full production flow

| Project | What it does | Licence | Source |
|---|---|---|---|
| lemo-opuscar (LemoLab) | frame-by-frame renderer and scoring tools | MIT | https://github.com/lemomo-ai/lemo-opuscar |

Tested with commit `bebbbe1`. Check out that commit and review changes before updating. This plugin's own `engine/setup.mjs` stays on the tested commit. lemo-opuscar also ships **its own** setup script (`setup.sh`), which this plugin does not run. Read that one before running it yourself: on the machine this was built on, running it would have moved the checkout to the latest upstream version, and it assumes a Unix-style Python environment.

## Recommended

| Project | What it adds | Licence | Source |
|---|---|---|---|
| video-director (win4r) | direction method and video QA scripts | MIT | https://github.com/win4r/video-director |
| narrated-documentary-video (eddie-fqh) | narration-driven video method | MIT | https://github.com/eddie-fqh/narrated-documentary-video |
| watch (Bradley Bonanno) | lets Claude review a finished video | MIT | https://github.com/bradautomates/claude-video |

One optional installer in the `watch` project downloads a script and runs it in PowerShell. Read it first, or skip it.

## Services and programs

- **Node.js 20+**, **ffmpeg**, **Google Chrome**, **Python 3** with the packages the engine check lists
- **Voice:** the engine supports ElevenLabs (paid) out of the box. The free example does not need it.
- **Image and video generation:** optional, with any provider you choose. Read its terms. Driving a provider's website with browser automation may break its terms, so this repo does not ship such a tool.
- **Maps and satellite imagery:** terms differ between providers and some are unclear for monetized video. Check before you upload.
