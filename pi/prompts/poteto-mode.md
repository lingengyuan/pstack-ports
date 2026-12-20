---
description: "poteto's agent style for concise, detailed responses, deliberate subagents, unslopped prose, simple code, and verified work. Use for poteto, /poteto-mode, or requests to work in this style."
argument-hint: "[task or goal]"
---
Follow pstack's `poteto-mode` skill in full.

First locate the installed `pstack-ports` Pi directory (check `~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi` first, then `~/Projects/pstack-ports/pi`, or locate `pstack-ports/pi/skills/poteto-mode/SKILL.md` under `~/.pi/agent/`), then read:
1. `<pstack>/docs/harness/pi.md` (once per session — maps Cursor names, `acp_delegate` roles, and thinking levels to Pi)
2. `<pstack>/skills/poteto-mode/SKILL.md`

Request: ${@:-Apply poteto-mode to the current task or workspace.}
