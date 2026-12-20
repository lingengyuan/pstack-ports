# pstack-ports

Automated multi-harness ports of [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) (by Lauren Tan / poteto) with daily upstream sync:

- **Pi** (`pi/`, exposed as a native Pi package via root `package.json`)
- **Antigravity (AGY)** (`agy/`, usable across both Antigravity Desktop and `agy` CLI)
- **omp (oh-my-pi)** (`omp/`, symlinked into `~/.omp/agent/skills/` and optionally `~/.omp/agent/agents/`)

Upstream changes in `cursor/plugins/pstack` are checked daily via GitHub Actions. Whenever upstream updates, one workflow rebuilds [`agy/`](./agy), [`pi/`](./pi), and [`omp/`](./omp), validates all adapters against every Cursor-specific term, and opens (or updates) a single **Pull Request** on `sync/upstream-pstack`. If validation fails, it opens a **`sync-failure` Issue** instead.

## Install

### Pi

```bash
pi install git:github.com/lingengyuan/pstack-ports
```

Update after merging an upstream sync PR:

```bash
pi update --extensions
```

**What you get in Pi:**
- **60 skills** callable via `/skill:<name>` (all preserve `disable-model-invocation: true`, keeping normal context clean).
- **7 short-command prompts** (`pi/prompts/`): `/poteto-mode`, `/interrogate`, `/arena`, `/architect`, `/blast-radius`, `/correct`, `/unslop`.
- **Pi Adapter** ([`adapter/pi.md`](./adapter/pi.md) → `pi/docs/harness/pi.md`): maps Cursor tools, worktree isolation, `/deslop` diff cleanup, and subagents to `billion-context`'s `acp_delegate`, `@juicesharp/rpiv-todo`, `@juicesharp/rpiv-ask-user-question`, and `pi-lens`.
- **Thinking-level policy:** development/worker roles at `thinkingLevel: "high"`, adversarial review/judge roles at `thinkingLevel: "max"` (configurable in `~/.pi/agent/pstack-models.md` or `~/.config/billion-context/billion-context.json`).

### Antigravity (AGY)

```bash
agy plugin install https://github.com/lingengyuan/pstack-ports/tree/main/agy
```

**What you get in Antigravity:**
- **60 skills** (upstream `swarm` renamed to `pstack-swarm` so AGY's built-in `/swarm` stays untouched).
- **3 Antigravity agents**: `poteto` (`mainAgent: true`), `poteto-agent` (`subagent: true`, `model: flash`), and `comment-sicko` (`subagent: true`, `model: flash`).
- **Antigravity Adapter** ([`adapter/antigravity.md`](./adapter/antigravity.md) → `agy/docs/harness/antigravity.md`): maps Cursor names and model slugs to native AGY tools and tiers (`flash_lite`, `flash`, `inherit`, `pro`).

### omp (oh-my-pi)

```bash
git clone https://github.com/lingengyuan/pstack-ports.git ~/Projects/pstack-ports
mkdir -p ~/.omp/agent/skills ~/.omp/agent/agents
for d in ~/Projects/pstack-ports/omp/skills/*/; do
  ln -sfn "$d" ~/.omp/agent/skills/"$(basename "$d")"
done
for f in ~/Projects/pstack-ports/omp/agents/*.md; do
  ln -sfn "$f" ~/.omp/agent/agents/"$(basename "$f")"
done
```

**What you get in omp:**
- **60 skills** (upstream `disable-model-invocation: true` flags preserved, keeping 59 of 60 out of the auto-invoked catalog while `setup-pstack` remains discoverable; `poteto-help`, `poteto-mode`, and all `principle-*` leaf skills are available via explicit invocation or `read`).
- **2 custom agents** (`poteto-agent`, `comment-sicko`) following omp's agent frontmatter (`model: ["@task"]` / `["@smol"]`, `thinkingLevel: high`).
- **omp Adapter** ([`adapter/omp.md`](./adapter/omp.md) → `omp/docs/harness/omp.md`): maps Cursor tools, worktree isolation, `/deslop` diff cleanup, and subagents to omp's `task`, `ask`, `todo`, `grep`, `glob`, `agent://` steering/effort controls, and `~/.omp/agent/pstack-models.md`.

## Repository Layout

```text
├── package.json                  # Pi package manifest (exposes pi/skills & pi/prompts)
├── .github/workflows/sync.yml    # Daily upstream check + rebuild AGY, Pi & omp + PR / failure Issue
├── .upstream-sha                 # Last synced cursor/plugins commit SHA for pstack/
├── adapter/
│   ├── antigravity.md            # Cursor -> Antigravity mapping table (source of truth)
│   ├── agents/poteto.md          # Antigravity persistent primary agent template
│   ├── omp.md                    # Cursor -> omp mapping table (source of truth)
│   └── pi.md                     # Cursor -> Pi mapping table (source of truth)
├── scripts/
│   └── build.mjs                 # Unified deterministic generator & validator (--target all|agy|pi|omp)
├── agy/                          # Generated Antigravity plugin (validated with `agy plugin validate --strict ./agy`)
├── omp/                          # Generated omp skills, agents, and adapter
└── pi/                           # Generated Pi package assets
```

## Rebuild & Validate Locally

```bash
node scripts/build.mjs --fetch
node scripts/build.mjs --upstream .tmp/upstream-cursor-plugins/pstack --check
agy plugin validate --strict ./agy
```

## License

Upstream `pstack` is MIT-licensed (see [`agy/LICENSE`](./agy/LICENSE), [`omp/LICENSE`](./omp/LICENSE), and [`pi/LICENSE`](./pi/LICENSE)).
