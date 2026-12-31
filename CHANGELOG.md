# Changelog

## [8.2.0] — 2026-12-31

### Added
- `action.yml` — composite GitHub Action (`Perchance Check`) for linting/format-checking `.perchance` files in any repo
- `perchance-gen check-all [target]` + `checkAllPerchance()` API for batch directory linting (`--strict`, `--format`, `--json`, `--max-warnings`)
- `tests/unit/checkAll.test.ts` covering nested dirs, error/warning/format failures and single-file targets
- `npm-publish.yml` OIDC Trusted Publisher fallback when `NPM_TOKEN` is a placeholder; idempotent release creation

### Changed
- CI dogfoods the new action on `templates/` (`strict` + `format`)
- README documents the GitHub Action and related local-first tools

---

## [8.1.0] — 2026-12-31

### Added
- `src/core/perchance-parser.ts` — real `.perchance` parser/linter with stable diagnostic codes, hints, formatter and structural differ
- `perchance-gen check|fmt|diff|test|pack|templates|init` CLI commands; seeded preview with weighted odds and inline alternation
- 12 curated `.perchance` templates with manifest and strict CI lint + roll tests
- `format_perchance` and `diff_perchance` MCP tools; `scripts/mcp-smoke.mjs` in CI
- Local web workbench with live lint, formatting and template loading

### Changed
- `validate_syntax` now uses the full linter and returns structured diagnostics
- `package.json` version, description, keywords and `files` allowlist; CI gate strict
- Documentation and config cleanup

### Removed
- Legacy service integrations, legacy CLI entry point and obsolete deployment scaffolding

---
# Changelog

## [8.0.0] — 2026-07-20

### 💥 Complete rewrite — Perchance.ai Dedicated Toolkit

Transformed from a generic full-stack platform into a focused **Perchance.ai toolkit** with MCP server, agent layer, Playwright automation, and OpenClaw skill support.

#### Added
- `src/core/` — syntax builder, weighted-list roller, validator, exporter
- `src/mcp/` — MCP server (`npx perchance-mcp`) with 6 tools:
   - `generate_perchance` — generate via local templates (no external AI)
  - `list_templates` / `get_template` — browse 150+ built-in templates
  - `validate_syntax` — syntax errors + warnings + stats
  - `preview_rolls` — local preview without browser
  - `run_on_perchance` — Playwright live run on perchance.org
- `src/playwright/` — Chromium controller, loader, roller, scraper, exporter
- `src/agent/` — OpenClaw skill manifest, Claude system prompt, 3 workflows
- `src/cli/` — CLI: `perchance-gen create|preview|validate|run|scrape`
- `src/types/perchance.d.ts` — full TypeScript types
- `skills/perchance-skill/` — OpenClaw skill package
- `mcp-config/` — Claude Desktop + OpenClaw MCP configs
- `tsconfig.json`, `.gitignore`, `CHANGELOG.md`

#### Changed
- `package.json` — v8.0.0, dual bin (`perchance-gen` + `perchance-mcp`), ESM module
- `README.md` — complete rewrite focused on Perchance.ai toolkit

#### Removed
- Legacy service integrations removed
- Express REST API + web studio
- Docker configs
- Multi-agent brainstorm system (replaced by focused agent workflows)

---

## [7.0.0] — 2026-05-01

- Ultra Agentic Multi-Agent Brainstorm System
- REST API with Swagger docs
- Multi-platform bot scaffolding
- Web Studio (Vite + React)
- Container scaffolding
