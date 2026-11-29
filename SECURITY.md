# Security

## Reporting a problem

Please do not open a public issue for a security problem. Use **Security > Report a vulnerability** on this repository. Say what you found, how to reproduce it and what it could affect.

## What this project does on your machine

- Runs local scripts (Node and Python), ffmpeg and a headless browser.
- Setup can download the renderer ([lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar), at a pinned commit) and install packages. The setup skill asks first.
- Optional tools call outside services with **your** keys: a voice service, and Google's YouTube APIs with read-only scopes. The `check` command of the analytics tool also creates a YouTube reporting job on your account; `--no-job` skips it. See [analytics/README.md](plugins/deaddrop-studio/analytics/README.md).
- Nothing in this project uploads or publishes videos.

Keys belong in environment variables or a local `.env` file. Never commit them.
