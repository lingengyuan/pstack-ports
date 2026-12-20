# pstack in omp (oh-my-pi)

pstack skills are authored with Cursor names. In omp, read this file once per session, then map every Cursor name in a skill using the tables below. `<pstack>` means the `omp/` directory that holds `skills/`, `agents/`, and `docs/` (typically `~/Projects/pstack-ports/omp`, or the directory resolved from a symlink in `~/.omp/agent/skills/<name>`). If a Cursor field has no row, drop it and note it briefly. Never pass a field or raw Cursor model slug that omp's tool schema rejects.

## Tools

| Cursor | omp |
| --- | --- |
| `Task` | `task` (takes `context`, `tasks: [{ name?, agent?, task, solutionSpace, wake? }]`, and optional `wake`). Spawn independent tasks in one `tasks[]` batch. |
| `AskQuestion` | `ask` (renders one plain semantic HTML `<form>` natively in the terminal). In non-interactive print mode, ask in plain text with numbered options. |
| Open a todolist, or copy steps into the todolist tool | `todo` (`op`: `"init"`, `"start"`, `"done"`, `"rm"`, `"drop"`, `"append"`, `"view"`). Never emit `todo` as the sole tool call in a turn; batch it with your next real tool call. |
| Run another pstack skill (`/name` or "the **name** skill") | `read` `<pstack>/skills/<name>/SKILL.md` and follow it. Upstream `disable-model-invocation: true` flags are preserved (59 of 60 stay out of the auto-invoked `<skills>` catalog; only `setup-pstack` is listed) and skills are loaded on explicit request or via `read`. |
| `Grep`, `Glob` | `grep`, `glob`, and `read`. |

## Subagent fields

omp's `task` tool ships bundled roles: `task` (default full-access worker, `@task`), `scout` (read-only exploration, `@smol`), `reviewer` (read-only code review, `@slow`), `security-reviewer` (read-only security review), and `sonic` (lightweight mechanical edits, `@smol`). Installing `<pstack>/agents/*.md` into `~/.omp/agent/agents/` adds `poteto-agent` and `comment-sicko` as named agents. Subagents start blank with no access to parent chat history, so pass self-contained `context`/`task` instructions with absolute paths.

| Cursor | omp (`task`) |
| --- | --- |
| `subagent_type: generalPurpose` | Omit `agent` (defaults to `task`) for edits, or pick `scout` / `reviewer` / `security-reviewer` when read-only. |
| `poteto-agent` | `agent: "poteto-agent"` when installed in `~/.omp/agent/agents/`; otherwise omit `agent` (`task`). Start `task` with: `Read <pstack>/docs/harness/omp.md, <pstack>/skills/poteto-mode/worker.md, and <pstack>/skills/poteto-mode/SKILL.md in full before any work.` |
| `comment-sicko` | `agent: "comment-sicko"` when installed in `~/.omp/agent/agents/`; otherwise `agent: "reviewer"` (report-only) or `task` (when applying deletions). Start `task` with: `Read <pstack>/agents/comment-sicko.md and follow it verbatim.` |
| `readonly: true` | `agent: "scout"` (exploration), `agent: "reviewer"` (code review), or `agent: "security-reviewer"` (security review). |
| `readonly: false` | Omit `agent` (`task`), or use `agent: "poteto-agent"` / `agent: "sonic"` for strictly mechanical updates. |
| `environment: "cloud"` | Create an isolated Git worktree (`git worktree add -b <branch> <tmp-dir> <base>`), instruct the subagent in `task` to work strictly inside `<tmp-dir>`, and remove the worktree (`git worktree remove`) after collecting results. |
| `environment: "local"` | Omit (subagent runs in the current workspace cwd). |
| `cloud_base_branch: <b>` | Create the worktree off `<b>` or instruct the subagent in `task` to check out `<b>` first. |
| `run_in_background: true` | Omit. `task` always spawns asynchronously and auto-delivers results; call `wait` only when blocked with nothing else to do. Never poll. |
| `resume` | Use `write agent://<id>` to message or steer a live subagent, or read prior output via `read agent://<id>` / `history://<id>`. For normal follow-up work, spawn a fresh `task` and reference the prior result. |
| `file_attachments` | List absolute file paths inside `context` or `task`. |

## Models and Thinking Level Policy

omp's `task` tool does not take a raw model slug field. Subagent models come from:
1. Custom agent frontmatter (`model: ["@task"]`, `thinkingLevel: high` / `max` / `auto`) in `~/.omp/agent/agents/*.md`, mapped via `modelRoles` in `~/.omp/agent/config.yml` and providers in `~/.omp/agent/models.yml`.
2. Runtime overrides on a live spawned child by writing `agent://<id>/model` (a permitted agent kind) or `agent://<id>/effort` (`low`, `medium`, `high`, `max`, `auto`; unsupported levels snap to the nearest supported effort).

Never pass raw Cursor model slugs (`claude-*`, `grok-*`, `gpt-*`, `gemini-*`, `auto`, or `inherit-parent`) into the `task` tool schema.

At task start, check `~/.omp/agent/pstack-models.md` if it exists (omp does **not** auto-load it like `AGENTS.md`). Otherwise follow this default split:

- **Development, implementation, planning, exploration, prose (`task`, `poteto-agent`, `scout`, `sonic`):** Use the default role binding (`@task` / `@smol`) at effort `high`.
- **Adversarial review, interrogation, cross-judging (`reviewer`, `interrogate`, `arena` judge):** Escalate to `@slow` and effort `max` (via `agent://<id>/effort` when the spawned model supports `max`). When multiple providers or models are configured in `~/.omp/agent/models.yml`, spread panel seats across distinct configured models while keeping effort `max`.

| Cursor | omp (`task` + `agent://`) |
| --- | --- |
| `claude-*`, `grok-*`, `gpt-*` model slugs | Map via `~/.omp/agent/pstack-models.md` (real `<provider>/<model-id>` + effort) or omp role aliases (`@task`, `@slow`, `@smol`), adjusting a live child via `agent://<id>/model` and `agent://<id>/effort`. |
| `inherit-parent` or `auto` | Omit model override (keeps parent/configured role model); set effort via `agent://<id>/effort` only when escalating (`high` for dev, `max` for review). |
| `~/.cursor/rules/pstack-models.mdc` | `~/.omp/agent/pstack-models.md`. Read it explicitly at task start if it exists. |

## setup-pstack

When `setup-pstack` is invoked in omp:

- Inspect `~/.omp/agent/models.yml` and `~/.omp/agent/config.yml` (`modelRoles`, `defaultThinkingLevel`) to discover available `<provider>/<model-id>` entries and supported `thinking.efforts` values.
- Recommended default split (development at `high`, review/judging at `max`, using your configured `<provider>/<model-id>`):
  - `feature, refactoring`: `<provider>/<model-id> high`
  - `bug-fix`: `<provider>/<model-id> high`
  - `perf-issue`: `<provider>/<model-id> high`
  - `hillclimb`: `<provider>/<model-id> high`
  - `judgment and prose`: `<provider>/<model-id> high`
  - `swarm workers`: `<provider>/<model-id> high`
  - `arena runners`: `<provider>/<model-id> high, <provider>/<model-id> max`
  - `arena cross-judge pool`: `<provider>/<model-id> max`
  - `interrogate reviewers`: `<provider>/<model-id> max, <provider>/<model-id> max`
- Write `~/.omp/agent/pstack-models.md` (with `# defaults: 3` and `# budget:` header lines). Overwrite the whole file. Never write role lines into project `AGENTS.md`.

## Paths

| Cursor | omp |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.omp/skills/`, `.agents/skills/`, `~/.omp/agent/skills/`, `~/.agents/skills/` |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `<pstack>` (`~/Projects/pstack-ports/omp` or symlink target from `~/.omp/agent/skills/`), `plugin.json` |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` in workspace or `~/.omp/agent/AGENTS.md` globally. omp does not auto-load `~/.omp/agent/pstack-models.md` or `.mdc` files. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists locally. Read the local copy and never fetch it. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.omp/agent/sessions/-<slug>/*.jsonl` (where `<slug>` is the workspace path relative to `$HOME` or root with `/` replaced by `-`). |

## Cursor-only features

omp has no Cursor Automations, Bugbot, Cursor cloud agent dashboard, `cursor-team-kit` (`/deslop`, `control-ui`, `control-cli`), or Cursor's built-in PR tool. When a step requires one:

| Cursor | omp |
| --- | --- |
| Cursor Automations (`update_state`, `api2.cursor.sh/automations`, routine wakes, `SendToUser`) | Skip with one line: `Skipped in omp: <step>. Cursor Automation is unavailable.` |
| Bugbot | Triage existing Bugbot PR comments as ordinary GitHub review threads via `gh`. Skip steps that start or configure Bugbot with a one-line skip note. |
| Cursor cloud agents | `environment: "cloud"` maps to a local `git worktree` instructed in `task`. Skip cloud-dashboard-only steps with a one-line note. |
| `cursor-team-kit` (`/deslop`, `control-ui`, `control-cli`) | For `/deslop`, run a focused cleanup pass on the branch diff against main before commit: remove unnecessary or style-inconsistent comments, abnormal defensive checks or `try/catch` blocks on trusted paths, `as any` casts used to bypass types, and deep nesting simplifiable via early returns (keep behavior unchanged and edits minimal), then follow with `no-comments` / `comment-sicko` when applicable. For UI/CLI verification, use `ego-browser` / `terminal-browser` or CLI verification commands. |
| Built-in PR tool | Use `gh pr create` / `gh pr view` / `gh pr edit` as the playbook specifies (not a skip). |
