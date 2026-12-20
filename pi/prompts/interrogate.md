---
description: "Use for \\\"interrogate\\\", \\\"adversarial review\\\", \\\"multi-model review\\\", \\\"challenge this\\\", \\\"stress test this code\\\", \\\"find blind spots\\\", or \\\"tear this apart\\\". Adversaries try to break a change or design, and only findings proven by a run survive."
argument-hint: "[diff, PR, or claim]"
---
Follow pstack's `interrogate` skill in full.

First locate the installed `pstack-ports` Pi directory (check `~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi` first, then `~/Projects/pstack-ports/pi`, or locate `pstack-ports/pi/skills/interrogate/SKILL.md` under `~/.pi/agent/`), then read:
1. `<pstack>/docs/harness/pi.md` (once per session — maps Cursor names, `acp_delegate` roles, and thinking levels to Pi)
2. `<pstack>/skills/interrogate/SKILL.md`

Request: ${@:-Interrogate the current branch diff and prove any bugs or risks.}
