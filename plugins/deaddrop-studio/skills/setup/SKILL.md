---
name: setup
description: Set up DeadDrop Studio on a new machine - check Node.js, ffmpeg, Chrome and Python, create a film project, install the outside renderer it depends on (only after asking), configure optional paid voice and other services, and render a free silent test film. Use on first use, or when a render or tool fails because something is missing.
---

# Setup

## Find the plugin folder

Below, `<plugin>` means the plugin root folder:

- In Claude Code, `<plugin>` is `${CLAUDE_PLUGIN_ROOT}`.
- Elsewhere, when the skill came with the whole repository or plugin, `<plugin>` is two folders above this skill's folder (`../..` from the folder holding this SKILL.md).
- Confirm by checking that `<plugin>/engine/init.mjs` exists. A skills-only install (for example `npx skills add`, which may put skills in a folder such as `.agents/skills/<name>/`) copies only skill folders.
- If it is missing, ask the user whether they already have a clone. If not, explain that the engine lives in the full repository and ask before cloning it, outside their film project: `git clone https://github.com/Noamgozlan/deaddrop-studio`. Then `<plugin>` is `<clone>/plugins/deaddrop-studio`.

## Steps

1. Read `<plugin>/engine/README.md` and `<plugin>/DEPENDENCIES.md`.
2. Ask the user where their film project should live (outside the plugin folder), then create it: `node "<plugin>/engine/init.mjs" <folder>`.
3. In that folder, run `node setup.mjs --check`. It only reports what is missing.
4. Running `node setup.mjs` without `--check` downloads the renderer, another author's project, and installs its npm packages. `--pip` installs Python packages. Tell the user the name, source and licence, and wait for a yes before either. Do the same before any other outside project. Offer to review an installer before running it.
5. Render the free example, following the engine README. Its `make_footage.mjs` renders 3D shots, and the first 3D render runs `npm install` for three.js in the temp folder: say so and wait for a yes. Open frames from the result and confirm they are not blank.
6. Only then ask which optional parts the user wants: paid voice, 3D (`<plugin>/3d/README.md`; `init.mjs` already copied that folder into the project), pronunciation checks (Hebrew, needs extra models), YouTube analytics.

Keys go in environment variables or the project's own `.env` file. Never ask the user to paste a key into the chat, and never print one.
