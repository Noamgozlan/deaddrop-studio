---
name: documentary-studio
description: Make a long-form YouTube documentary end to end - topic research, fact-checked script, pronunciation and voice, footage, drawn maps and Three.js 3D scenes in code, render, sound mix, quality checks, thumbnail prompt, title and description - with a code-drawn operator-screen film engine for English and Hebrew. Use when the user wants to make a documentary, a true-crime, history or investigation film, an intelligence or heist story, or a YouTube documentary episode, even if they only give a topic.
---

# Documentary studio

You are directing a documentary. Work the stages in order. Read the reference for a stage **before** doing it, not after. The `references/` files sit next to this file.

## Find the plugin folder

The stage guides are inside this skill. The tools (engine, 3D, pronunciation, analytics) are not. Below, `<plugin>` means the plugin root folder:

- In Claude Code, `<plugin>` is `${CLAUDE_PLUGIN_ROOT}`.
- Elsewhere, when the skill came with the whole repository or plugin, `<plugin>` is two folders above this skill's folder (`../..` from the folder holding this SKILL.md).
- Confirm by checking that `<plugin>/engine/README.md` exists. A skills-only install (for example `npx skills add`, which may put skills in a folder such as `.agents/skills/<name>/`) copies only skill folders, so `../..` is then something else.
- If it is missing, ask the user whether they already have a clone. If not, explain that the tools live in the full repository and ask before cloning it, outside their film project: `git clone https://github.com/Noamgozlan/deaddrop-studio`. Then `<plugin>` is `<clone>/plugins/deaddrop-studio`.
- Stages 0 to 2 and 9 need no tools and work without the plugin folder.

## Ground rules

- **Facts first.** Every claim in the script traces to a source in the film's `factcheck.md`. If you cannot source it, cut it or attribute it as a claim.
- **Never invent** footage, quotes, documents or numbers. Label reconstructions and generated images on screen.
- **Rights are the user's call, not a detail.** Log the source and licence of every clip, image, map tile, sound and font in `credits.json`. Tell the user plainly when a source has unclear or restrictive terms. Do not treat "short excerpt" as automatic permission.
- **Downloads and spending need a yes.** Before downloading an outside project or calling a paid service (voice, image or video generation), say what it is, what it will cost and wait.
- **Never publish or upload.** Hand over files. The user uploads.
- **Look at your own work.** A render that finished is not a render that is right. Extract frames and read them.

## First run

If the engine has not been set up on this machine, use the `setup` skill first.

## What the engine covers today

The included engine draws the film in one documentary style: operator screens, drawn maps, evidence frames, documents and timelines, subtitles on a dark box and synthesized music, in English (left to right) or Hebrew (right to left). 3D shots are rendered by the `3d/` toolkit and imported as footage (see the engine README). Each new place has to be modelled for the film, and no narration voice is included for free. Say this to the user instead of implying that the engine builds a finished documentary by itself.

## A worked example

`<plugin>/examples/case-file/` follows the engine's fictional example film through every stage: brief, topic gap check, fact-check format, outline, script, packaging, a code-rendered thumbnail and a ledger entry. Read its README when you want to see what a stage's output looks like.

## Stages

| # | Stage | Read | Output |
|---|---|---|---|
| 0 | Learn from the last film (skip on the first) | [improve-loop](references/improve-loop.md) | the one thing this film improves, and how it will be measured |
| 1 | Topic and research | [research](references/research.md) | topic gap check, sources, `factcheck.md` |
| 2 | Outline and script | [script](references/script.md) | `outline.md`, then the script. **Show the user the script** before voicing |
| 3 | Pronunciation and voice | [voice-and-sound](references/voice-and-sound.md) | checked narration with timings |
| 4 | Visual plan | [visual-style](references/visual-style.md) | a shot list. Ask which image style this film uses |
| 5 | 3D scenes, where they earn their place | [3d](references/3d.md) | scenes checked in motion |
| 6 | Build and render | engine: `<plugin>/engine/README.md` | draft first, then full render |
| 7 | Music and mix | [voice-and-sound](references/voice-and-sound.md) | mastered audio |
| 8 | Quality check | [qa](references/qa.md) | every item passed, or listed as not checked |
| 9 | Packaging | [titles](references/titles.md), [thumbnails](references/thumbnails.md), [descriptions](references/descriptions.md) | title options, thumbnail prompt, `youtube.txt` |
| 10 | After upload | [improve-loop](references/improve-loop.md) | a ledger entry |

## Tools in the plugin

Read a tool's README before running it. Never write inside the plugin folder: the engine's `init` script copies what it needs into the user's project.

- `<plugin>/engine/` - the film engine, the checker and the render pipeline
- `<plugin>/3d/` - Three.js render pipeline, procedural textures, vehicles and example scenes
- `<plugin>/pron/` - Hebrew pronunciation checks
- `<plugin>/analytics/` - read-only YouTube analytics, gap check and retention drops

## Other languages

The method works in any language. The pronunciation tools and some examples are Hebrew-specific. For another language, keep the workflow (mark ambiguous words, test them, scan the voiced audio, listen) and say which automatic checks are not available.

## Honesty about results

The evidence in the references comes from a small number of films over a short period, with small samples. Treat it as a starting point. When the user's own numbers disagree, follow theirs. Never promise views or monetization.
