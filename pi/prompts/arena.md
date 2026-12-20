---
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
argument-hint: "[problem or design question]"
---
Follow pstack's `arena` skill in full.

First locate the installed `pstack-ports` Pi directory (check `~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi` first, then `~/Projects/pstack-ports/pi`, or locate `pstack-ports/pi/skills/arena/SKILL.md` under `~/.pi/agent/`), then read:
1. `<pstack>/docs/harness/pi.md` (once per session — maps Cursor names, `acp_delegate` roles, and thinking levels to Pi)
2. `<pstack>/skills/arena/SKILL.md`

Request: ${@:-Run an arena comparison for the current design problem.}
