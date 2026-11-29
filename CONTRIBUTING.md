# Contributing

Thanks for helping. Small, focused pull requests are the easiest to review.

## Good first contributions

- **A new device** for the film engine (a chart, a phone screen, a chain-of-command view)
- **A new 3D scene** in `plugins/deaddrop-studio/3d/examples/`
- **A language**: add its labels to the engine's language table, with an example film
- **A pronunciation module** for another language
- **A test report** from macOS or Linux, or from an agent other than Claude Code (Codex, Cursor, Gemini CLI, Copilot, OpenCode), with what broke and what worked

Agents working in this repository should read [AGENTS.md](AGENTS.md) first.

## Before you open a pull request

1. From `plugins/deaddrop-studio/engine`, run `node tests/run.mjs`.
2. If you changed how something looks, render it, look at frames in the middle of animations, and attach two or three stills.
3. Say what you did not test.

## Content rules

These are not negotiable, because people publish what they make with this tool.

- No news footage, archive clips, photos, map tiles, music or fonts unless their license allows redistribution. Name the source and license in the pull request.
- Example films are **clearly fictional**: invented people, places and organisations, labelled on screen.
- No real people's private details, and no claims about real people.
- No tools that bypass a service's terms, bot protection or rate limits.
- No keys, tokens or personal paths.

By contributing you agree that your work is released under the [MIT License](LICENSE).
