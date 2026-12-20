# pstack in Pi

pstack skills are authored with Cursor names. In Pi, read this file once per session, then map every Cursor name in a skill using the tables below. `<pstack>` means the installed `pi/` directory that holds `skills/`, `agents/`, and `docs/` (typically `~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi`, or your local checkout path if installed locally). If a Cursor field has no row, drop it and note it briefly. Never pass a field or raw Cursor model slug that Pi's tool schema rejects.

## Tools

| Cursor | Pi |
| --- | --- |
| `Task` | `acp_delegate` (paired with `acp_delegate_wait` and `acp_delegate_cancel` from `billion-context`). If no subagent tool is loaded in the current Pi session, execute delegated steps sequentially yourself. |
| `AskQuestion` | `ask_user_question` (`@juicesharp/rpiv-ask-user-question`). In non-interactive print/RPC mode, ask in plain text with numbered options. |
| Open a todolist, or copy steps into the todolist tool | `todo` (`@juicesharp/rpiv-todo`). |
| Run another pstack skill (`/name` or "the **name** skill") | `read` `<pstack>/skills/<name>/SKILL.md` and follow it. All skills are also callable directly via `/skill:<name>`; top entrypoints (`/poteto-mode`, `/interrogate`, `/arena`, `/architect`, `/blast-radius`, `/correct`, `/unslop`) have short prompt aliases. |
| `Grep`, `Glob` | `grep`, `find`, `ls`, plus `pi-lens` (`symbol_search`, `module_report`, `read_symbol`) when available. |

## Subagent fields

`acp_delegate` uses 5 fixed roles: `worker` (read/edit/write/bash), `reviewer` (read-only code review), `researcher` (read-only codebase exploration), `planner` (read-only planning), and `oracle` (read-only design/advice). Delegates run in clean Pi processes with no access to parent chat history, so pass self-contained `task` instructions with absolute paths.

| Cursor | Pi (`acp_delegate`) |
| --- | --- |
| `subagent_type: generalPurpose` | `agent: "worker"` for changes, or `agent: "researcher"` / `"reviewer"` when read-only. |
| `poteto-agent` | `agent: "worker"`. Start `task` with: `Read <pstack>/docs/harness/pi.md, <pstack>/skills/poteto-mode/worker.md, and <pstack>/skills/poteto-mode/SKILL.md in full before any work.` |
| `comment-sicko` | `agent: "reviewer"` (report-only; use `"worker"` only when explicitly applying deletions). Start `task` with: `Read <pstack>/agents/comment-sicko.md and follow it verbatim.` |
| `readonly: true` | `agent: "researcher"` (exploration), `agent: "reviewer"` (review), `agent: "planner"` (planning), or `agent: "oracle"` (advice). |
| `readonly: false` | `agent: "worker"`. |
| `environment: "cloud"` | Create an isolated Git worktree from the parent (`git worktree add -b <branch> <tmp-dir> <base>`), pass `<tmp-dir>` as `cwd` to `acp_delegate`, and remove the worktree (`git worktree remove`) after collecting results. |
| `environment: "local"` | Omit `cwd` (inherits current workspace directory). |
| `cloud_base_branch: <b>` | Create the worktree off `<b>` or instruct the worker in `task` to inspect/checkout `<b>`. |
| `run_in_background: true` | `async: true` (default). Launch independent delegates in parallel; collect via `acp_delegate_wait({ runId })` or completion notifications. Never poll. |
| `resume` | Use `resumeFrom: "<runId>"` to continue a failed or cancelled delegate. For normal follow-up work, spawn a fresh `acp_delegate` and pass the previous result file path in `task`. |
| `file_attachments` | List absolute file paths inside `task`. |

## Models and Thinking Level Policy

Pi's `acp_delegate` accepts real `model: "<provider>/<model-id>"` and `thinkingLevel: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"` per call. Never pass raw Cursor model slugs (`claude-*`, `grok-*`, `gpt-*`, `gemini-*` without a Pi provider prefix, `auto`, or `inherit-parent`) directly to `model`.

At task start, check `~/.pi/agent/pstack-models.md` if it exists; otherwise fall back to role defaults configured in `~/.config/billion-context/billion-context.json` (`pi.subagents.agents`) or the policy below:

- **Development, implementation, planning, exploration, prose (`worker`, `researcher`, `planner`):** Run on `magpie/auto/deepseek-v4.1-flash` (or omit `model` to inherit the active Pi session model) with `thinkingLevel: "high"`.
- **Adversarial review, interrogation, cross-judging (`reviewer`, `oracle`, `interrogate`, `arena` judge):** Escalate to `thinkingLevel: "max"` (e.g. `model: "magpie/auto/deepseek-v4.1-flash", thinkingLevel: "max"`). When additional providers/models are configured in `~/.pi/agent/models.json` or `~/.pi/agent/pstack-models.md`, spread panel seats across distinct models for diversity while keeping `thinkingLevel: "max"`.

| Cursor | Pi (`acp_delegate`) |
| --- | --- |
| `claude-*`, `grok-*`, `gpt-*` model slugs | Map via `~/.pi/agent/pstack-models.md` (real `<provider>/<model-id>` + `thinkingLevel`), or omit `model` to inherit the configured role default (`high` for dev/worker roles, `max` for review/judge roles). |
| `inherit-parent` or `auto` | Omit `model` (inherits active Pi session model), and set `thinkingLevel` (`high` for dev, `max` for review). |
| `~/.cursor/rules/pstack-models.mdc` | `~/.pi/agent/pstack-models.md`. Read it at task start if it exists. |

## setup-pstack

When `/skill:setup-pstack` is invoked in Pi:

- Inspect `~/.pi/agent/models.json`, `~/.pi/agent/settings.json`, and `~/.config/billion-context/billion-context.json` to discover available `<provider>/<model-id>` entries and supported `thinkingLevel` values.
- Recommended default split (development at `high`, review/judging at `max`):
  - `feature, refactoring`: `magpie/auto/deepseek-v4.1-flash high`
  - `bug-fix`: `magpie/auto/deepseek-v4.1-flash high`
  - `perf-issue`: `magpie/auto/deepseek-v4.1-flash high`
  - `hillclimb`: `magpie/auto/deepseek-v4.1-flash high`
  - `judgment and prose`: `magpie/auto/deepseek-v4.1-flash high`
  - `swarm workers`: `magpie/auto/deepseek-v4.1-flash high`
  - `arena runners`: `magpie/auto/deepseek-v4.1-flash high, magpie/auto/deepseek-v4.1-flash max`
  - `arena cross-judge pool`: `magpie/auto/deepseek-v4.1-flash max`
  - `interrogate reviewers`: `magpie/auto/deepseek-v4.1-flash max, magpie/auto/deepseek-v4.1-flash max`
- Write `~/.pi/agent/pstack-models.md` (with `# defaults: 3` and `# budget:` header lines). Overwrite the whole file. Never write role lines into project `AGENTS.md` or `CLAUDE.md`.

## Paths

| Cursor | Pi |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/`, `.pi/skills/`, `~/.agents/skills/`, `~/.pi/agent/skills/` |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `<pstack>` (`~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi`), `package.json` |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` or `CLAUDE.md` in workspace, `~/.pi/agent/AGENTS.md` globally, plus `.claude/rules/*.md` when loaded via extension. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists locally. Read the local copy and never fetch it. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.pi/agent/sessions/--<slug>--/*.jsonl` (where `<slug>` drops the leading `/` from the workspace path and replaces `/` with `-`). |

## Cursor-only features

Pi has no Cursor Automations, Bugbot, Cursor cloud agent dashboard, `cursor-team-kit` (`/deslop`, `control-ui`, `control-cli`), or Cursor's built-in PR tool. When a step requires one:

| Cursor | Pi |
| --- | --- |
| Cursor Automations (`update_state`, `api2.cursor.sh/automations`, routine wakes, `SendToUser`) | Skip with one line: `Skipped in Pi: <step>. Cursor Automation is unavailable.` |
| Bugbot | Triage existing Bugbot PR comments as ordinary GitHub review threads via `gh`. Skip steps that start or configure Bugbot with a one-line skip note. |
| Cursor cloud agents | `environment: "cloud"` maps to a local `git worktree` passed via `cwd` to `acp_delegate`. Skip cloud-dashboard-only steps with a one-line note. |
| `cursor-team-kit` (`/deslop`, `control-ui`, `control-cli`) | For `/deslop`, run a focused cleanup pass on the branch diff against main before commit: remove unnecessary or style-inconsistent comments, abnormal defensive checks or `try/catch` blocks on trusted paths, `as any` casts used to bypass types, and deep nesting simplifiable via early returns (keep behavior unchanged and edits minimal), then follow with `no-comments` / `comment-sicko` when applicable. For UI/CLI verification, use the `ego-browser` skill / CDP browser or CLI verification commands. |
| Built-in PR tool | Use `gh pr create` / `gh pr view` / `gh pr edit` as the playbook specifies (not a skip). |
