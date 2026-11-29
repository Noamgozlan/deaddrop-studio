# DeadDrop Studio (plugin)

A documentary production system for AI coding agents: topic research, fact-checked scripts, pronunciation and voice, a film engine that draws operator-screen documentaries in code (English left to right, Hebrew right to left), a 3D toolkit, titles, thumbnails, descriptions and a loop that improves each video from the last one's numbers.

In Claude Code, start with `/deaddrop-studio:setup`. It checks your machine and renders a free test film. Then use `/deaddrop-studio:documentary-studio` with your topic. In other agents, ask for the `setup` skill, then the `documentary-studio` skill.

Setup downloads outside tools only after asking you. They are listed with their licences in [DEPENDENCIES.md](DEPENDENCIES.md). A worked example of every stage is in [examples/case-file](examples/case-file/README.md). The full description and limits are in the repository README.

## Install

Claude Code:

```text
/plugin marketplace add Noamgozlan/deaddrop-studio
/plugin install deaddrop-studio@deaddrop-studio
```

Other agents (OpenAI Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode and others supported by the skills CLI):

```text
npx skills add Noamgozlan/deaddrop-studio
```

A skills-only install copies the skill folders, not the engine, 3D, analytics or pronunciation tools. The skills that need those tools say how to find them, and ask before cloning the full repository.
