# pstack for omp (oh-my-pi)

Automated omp port of [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) (upstream `v0.15.51`).

## Usage

- **All 60 skills:** Symlink `omp/skills/*` into `~/.omp/agent/skills/` (upstream `disable-model-invocation: true` flags are preserved, keeping 59 of 60 out of the auto-invoked catalog; invoke explicitly or ask the agent to read `SKILL.md`).
- **Custom agents (optional):** Symlink `omp/agents/*.md` into `~/.omp/agent/agents/` to expose `poteto-agent` and `comment-sicko` to the `task` tool.
- **Model & effort policy:** Uses omp's `task` tool with role aliases (`@task`, `@slow`, `@smol`) from `~/.omp/agent/config.yml` and optional per-role overrides read from `~/.omp/agent/pstack-models.md` (adjust live subagents via `agent://<id>/model` and `agent://<id>/effort`).

See [docs/harness/omp.md](./docs/harness/omp.md) for the complete Cursor-to-omp mapping and [docs/guide/README.md](./docs/guide/README.md) for the pstack guide.
