# Project Status

**Project:** Perchance AI Prompt Library
**Version:** 8.1.0
**Status:** Active development — local-first CLI, linter & MCP toolkit

---

## v8.1.0 Highlights

- **Real `.perchance` parser & linter** — stable diagnostic codes (E001–E008, W101–W109), line/column positions, fix hints, `--json` / `--strict` CI gates
- **Formatter** — `perchance fmt` with deterministic 2-space indentation and `--check` mode
- **Deterministic preview & roll tests** — `--seed`, weighted odds, `{a|b}` alternation, `perchance test` health checks
- **Structural diff & offline pack** — `perchance diff`, `perchance pack`
- **12 curated `.perchance` templates** — `templates/manifest.json`, `perchance templates`, `perchance init --from`, all linted and roll-tested in CI
- **14 MCP tools** — added `format_perchance` and `diff_perchance`, upgraded `validate_syntax`, MCP smoke test in CI
- **Local web workbench** — scrape, lint, format and preview in the browser (`perchance-gen ui`)
- **Front-door cleanup** — removed legacy integrations, Docker files and obsolete configs; accurate description/topics; strict CI (tests + tsc build + MCP smoke)

## Requirements
- Node.js >= 20
- Playwright (optional, for `run` and scrape fallback)
- **No API keys or external AI providers** — 100% local generation

## CI Gate
`npm ci` → `npm test` → `npm run build` → `node scripts/mcp-smoke.mjs`
