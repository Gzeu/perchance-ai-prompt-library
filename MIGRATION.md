# Migration guide

## From v7.x to v8.x

v8 is a focused, 100% local Perchance toolkit. Legacy integrations and cloud/deployment scaffolding were removed.

| Old workflow | v8.1 replacement |
|--------------|------------------|
| Built-in external AI generation | Local word banks + curated `.perchance` templates (`perchance-gen create`, `init --from`) |
| Legacy REST/Docker deployment | `perchance-gen ui` (local workbench) or `perchance-mcp` (MCP server) |
| Ad-hoc syntax checking | `perchance-gen check <file> --strict --json` |
| Manual roll inspection | `perchance-gen preview <file> --seed 42` and `perchance-gen test <file>` |

### CLI names
- `perchance-gen` — main CLI
- `perchance-mcp` — MCP stdio server

No environment variables or API keys are required.
