---
name: film-3d
description: Model and render 3D documentary scenes in code with Three.js - reconstructed places, procedural textures, vehicles, figures, lighting, camera moves and surveillance or CCTV looks - and check them for flicker and shimmer. Use when the user wants a 3D reconstruction, a 3D scene or establishing shot for a video, or wants a render to look less fake.
---

# 3D for documentaries

## Find the files

- The rules: `3d.md` in the `documentary-studio` skill's `references/` folder. Next to this skill that is `../documentary-studio/references/3d.md`; in Claude Code it is `${CLAUDE_PLUGIN_ROOT}/skills/documentary-studio/references/3d.md`.
- The toolkit: `<plugin>/3d/`, where `<plugin>` is `${CLAUDE_PLUGIN_ROOT}` in Claude Code, and otherwise two folders above this skill's folder (`../..` from the folder holding this SKILL.md). Confirm that `<plugin>/3d/README.md` exists.
- A skills-only install (for example `npx skills add`) copies only skill folders. If the toolkit or the reference is missing, ask the user whether they have a clone. If not, explain that it lives in the full repository and ask before cloning it, outside their project: `git clone https://github.com/Noamgozlan/deaddrop-studio`. Then `<plugin>` is `<clone>/plugins/deaddrop-studio`.

## Steps

1. Read `3d.md` (the rules and what looked fake).
2. Read `<plugin>/3d/README.md` and start from one of its example scenes.
3. Work in a copy inside the user's project, never inside the plugin folder. The toolkit's `npm install` downloads packages: say so and wait for a yes.
4. Check stills, then motion: compare consecutive frames for flicker and shimmer.
5. Say which parts of a scene are reconstruction or guesswork, and label them on screen.
