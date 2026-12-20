---
description: "Find the mistakes agents keep repeating in this repo and make each one impossible. Try architecture first, then types, then a lint whose error names the fix, then a test, and write docs last. Prove each check fails on a real past mistake. Repeat this each time the operator corrects you. Use for /correct."
argument-hint: "[bug or recurring failure]"
---
Follow pstack's `correct` skill in full.

First locate the installed `pstack-ports` Pi directory (check `~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi` first, then `~/Projects/pstack-ports/pi`, or locate `pstack-ports/pi/skills/correct/SKILL.md` under `~/.pi/agent/`), then read:
1. `<pstack>/docs/harness/pi.md` (once per session — maps Cursor names, `acp_delegate` roles, and thinking levels to Pi)
2. `<pstack>/skills/correct/SKILL.md`

Request: ${@:-Trace the root cause and fix it at the highest structural lever.}
