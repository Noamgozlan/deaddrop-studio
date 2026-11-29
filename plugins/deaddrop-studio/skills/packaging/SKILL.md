---
name: packaging
description: Write YouTube packaging for a documentary or long video - title options, a complete thumbnail image-generator prompt (exact on-image text, left-to-right or right-to-left), the description with a source line, chapters, and an end-screen plan in a youtube.txt file. Use when the user asks for a title, thumbnail, description, chapters or youtube.txt.
---

# Packaging

## Find the files

Read the three references before writing: `titles.md`, `thumbnails.md` and `descriptions.md` in the `documentary-studio` skill's `references/` folder. Next to this skill that is `../documentary-studio/references/`; in Claude Code it is `${CLAUDE_PLUGIN_ROOT}/skills/documentary-studio/references/`. If that folder is missing (a skills-only install of this skill alone), ask the user to install the `documentary-studio` skill as well, or ask before cloning the full repository: `git clone https://github.com/Noamgozlan/deaddrop-studio`.

A finished example of every packaging file is in the plugin's `examples/case-file/` folder (`youtube.txt`, `thumbnail-prompt.txt` and a thumbnail drawn in code).

## Rules

- Base every promise in the title and thumbnail on something the film actually shows.
- Offer several title options and say which you would test first and why.
- Write the thumbnail as a complete image-generator prompt. Spell out any on-image text exactly, with its reading direction.
- Check names, numbers and attributions against the film's `factcheck.md`.
- Never upload or publish. Hand over the text and files.
