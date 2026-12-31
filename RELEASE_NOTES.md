# Release Notes

## v8.2.0 — Perchance Check GitHub Action

- Use `Gzeu/perchance-ai-prompt-library@v8.2.0` as a composite GitHub Action to lint `.perchance` files in CI without npm publishing
- New `perchance-gen check-all [target]` command and `checkAllPerchance()` API (batch lint + format gate)
- Publish workflow now supports OIDC Trusted Publishing when `NPM_TOKEN` is unset/placeholder

---

## v8.1.0 — Local-first developer toolchain

### Added
- Real `.perchance` syntax linter (`perchance-gen check`) with stable diagnostic codes and hints
- `fmt`, `diff`, `test`, `pack`, `templates` and `init --from` CLI commands
- 12 curated `.perchance` templates with manifest, CI lint and seeded roll tests
- Seeded deterministic preview with weighted odds and inline alternation
- `format_perchance` and `diff_perchance` MCP tools (14 total) + MCP smoke test
- Local web workbench with live lint and template loading

### Changed
- `validate_syntax` MCP tool now returns structured diagnostics with codes and hints
- Web workbench upgraded to a full lint/edit/preview UI
- CI tightened to tests + strict TypeScript build + MCP smoke test
- Package metadata and published file list cleaned up

### Removed
- Legacy service integrations, legacy CLI/JS file and obsolete deployment configs

## v8.0.0
- Focused rewrite into a Perchance.ai CLI + MCP toolkit with local word banks and jsdom scraping
