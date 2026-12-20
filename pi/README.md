# pstack for Pi

Automated Pi port of [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) (upstream `v0.15.51`).

## Usage

- **Short commands (high-frequency entrypoints):** `/poteto-mode`, `/interrogate`, `/arena`, `/architect`, `/blast-radius`, `/correct`, `/unslop`
- **All 60 skills:** `/skill:<name>` (all preserve `disable-model-invocation: true`, so normal chat context stays clean)
- **Subagent & thinking-level split:** Uses `billion-context`'s `acp_delegate` with development/worker roles at `thinkingLevel: "high"` and adversarial review/judge roles at `thinkingLevel: "max"` (configurable in `~/.pi/agent/pstack-models.md`).

See [docs/harness/pi.md](./docs/harness/pi.md) for the complete Cursor-to-Pi mapping and [docs/guide/README.md](./docs/guide/README.md) for the pstack guide.
