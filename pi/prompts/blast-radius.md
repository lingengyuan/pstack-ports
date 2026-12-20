---
description: "Find what a change could break somewhere else before it ships, beyond the diff, and prove the one fact it's safe because of by running real code instead of writing it up. Use for 'blast radius of X', 'what could this break', or reviewing a small diff you don't trust."
argument-hint: "[change or target]"
---
Follow pstack's `blast-radius` skill in full.

First locate the installed `pstack-ports` Pi directory (check `~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi` first, then `~/Projects/pstack-ports/pi`, or locate `pstack-ports/pi/skills/blast-radius/SKILL.md` under `~/.pi/agent/`), then read:
1. `<pstack>/docs/harness/pi.md` (once per session — maps Cursor names, `acp_delegate` roles, and thinking levels to Pi)
2. `<pstack>/skills/blast-radius/SKILL.md`

Request: ${@:-Analyze the blast radius of the current or planned changes.}
