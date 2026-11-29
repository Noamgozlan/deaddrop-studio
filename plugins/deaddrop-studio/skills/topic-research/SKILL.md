---
name: topic-research
description: Pick and research a documentary topic - run a topic gap check on what rival YouTube channels already covered, judge the topic class, gather primary and press sources, and build a factcheck.md with a source for every claim, what must not be said and the least certain facts. Use when the user asks what film to make next, wants a topic checked, or wants research or fact-checking for a video.
---

# Topic research

## Find the files

- The method: `research.md` in the `documentary-studio` skill's `references/` folder. Next to this skill that is `../documentary-studio/references/research.md`; in Claude Code it is `${CLAUDE_PLUGIN_ROOT}/skills/documentary-studio/references/research.md`.
- Optional analytics scripts: `<plugin>/analytics/README.md`, where `<plugin>` is `${CLAUDE_PLUGIN_ROOT}` in Claude Code, and otherwise two folders above this skill's folder (`../..` from the folder holding this SKILL.md).
- A skills-only install (for example `npx skills add`) copies only skill folders. If the reference is missing, ask the user to install the `documentary-studio` skill as well, or ask before cloning the full repository: `git clone https://github.com/Noamgozlan/deaddrop-studio`. Without the analytics scripts, do the gap check by searching YouTube and the web yourself and say what you could not see.

## Steps

Read `research.md` and follow it.

1. If the user has analytics set up, look at their own numbers first.
2. Run the gap check before recommending a topic. Say how you searched and what you could not see.
3. Deliver a `factcheck.md` with a source for every claim, what must not be said, and the least certain facts.

A format example (with invented sources) is in the plugin's `examples/case-file/` folder.
