# Third-party parts of the film engine

| What | Where | Licence | Notes |
|---|---|---|---|
| lemo-opuscar (the renderer: headless-browser frame capture, still/video scripts, optional sample player) | not in this folder; `setup.mjs` clones https://github.com/lemomo-ai/lemo-opuscar at commit `bebbbe1aa92a3cb4bb6f83500e61b23a17d1aa00` | MIT, Copyright (c) 2026 LemoLab | Its own `npm install` brings playwright-core (Apache-2.0). Its optional sample library (`setup.mjs --samples`: VSCO 2 CE, VCSL) is CC0; without it the score uses `tools/minisynth.py`. |
| three.js (used by the plugin's `3d/` toolkit, which `tools/make3d.mjs` renders) | not in this folder; `npm install` in a temp copy of `3d/` | MIT | See `3d/README.md`. |
| Heebo (Hebrew and Latin subsets, weights 500, 700, 800) | `kit/fonts/heebo-*.woff2` | SIL OFL 1.1 | Copyright line and full licence text in `kit/fonts/OFL.txt`. No Reserved Font Name. |
| `tools/qa_video.py` | adapted from `qa_video.py` in video-director | MIT, Copyright (c) 2026 win4r | Changed to read this engine's `data.json`. The MIT notice is kept below. |
| espeak-ng (optional, `--voice espeak`) | not in this folder; only used if you installed it yourself | GPL-3.0 | Run as a separate program; nothing of it is shipped here. |

Everything else in this folder (the page, devices, builder, checker, score and mix synthesis, QA tools, the example films and
their invented maps) is original code of this project. The example films' pictures are rendered at run time from the plugin's
own `3d/` toolkit; no footage, photos, map tiles, music or sound effects from anyone else are used or stored.

## MIT licence text (video-director, applies to tools/qa_video.py)

```text
MIT License

Copyright (c) 2026 win4r

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
