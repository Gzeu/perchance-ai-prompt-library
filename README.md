# 🎲 Perchance AI Toolkit

> **Local-first CLI, linter, formatter, MCP server and web workbench for [Perchance.ai](https://perchance.org)**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](package.json)
[![Version](https://img.shields.io/badge/version-8.2.0-blue)](CHANGELOG.md)
[![MCP](https://img.shields.io/badge/MCP-14%20tools-purple)](src/mcp/server.ts)
[![Local-first](https://img.shields.io/badge/100%25-local-0b7285)](README.md)

Build, lint, format, test and preview `.perchance` generators **without an API key or an external AI provider**. Everything runs locally on Node 20+: template word banks, a real `.perchance` syntax linter, deterministic seeded rolls, a curated template registry, a 14-tool MCP server, and a zero-dependency web workbench.

![Local workbench](assets/screenshot.png)

---

## Why this exists

Perchance has hundreds of thousands of public generators, but almost no developer tooling for the `.perchance` language itself. This project is the missing toolchain:

| Stage | Command | What it does |
|-------|---------|--------------|
| Start | `perchance-gen init ./my-gen --from fantasy-tavern` | Scaffold from 12 curated, CI-tested templates |
| Build | `perchance-gen create "fantasy tavern" --style weighted` | Generate `.perchance` from local word banks |
| **Lint** | `perchance-gen check ./gen.perchance --json` | Real syntax diagnostics with stable codes, lines, hints; CI-ready |
| **Lint all** | `perchance-gen check-all ./generators --strict --format` | Batch lint + format gate for a directory of `.perchance` files |
| **Format** | `perchance-gen fmt ./gen.perchance --write` | Deterministic 2-space indentation, LF endings, no trailing spaces |
| **Test** | `perchance-gen test ./gen.perchance --seed 42 --rolls 100` | Deterministic roll health check (unresolved refs, empty output, `NaN`/`undefined`) |
| Preview | `perchance-gen preview ./gen.perchance --seed 42` | Weighted local rolls, `{a|b}` alternations, nested `[refs]` |
| **Diff** | `perchance-gen diff old.perchance new.perchance` | Structural list/item/odds diff |
| **Pack** | `perchance-gen pack ./gen.perchance` | Self-contained offline HTML preview (no server, no CDN) |
| Scrape | `perchance-gen scrape https://perchance.org/name` | Clone a public generator via jsdom (Playwright optional fallback) |
| Run live | `perchance-gen run ./gen.perchance --rolls 10` | Live execution on perchance.org via Playwright |
| Web UI | `perchance-gen ui` | Local workbench at `http://localhost:3000` |
| Agents | `perchance-mcp` | 14 MCP tools for Claude Desktop, OpenClaw or any MCP client |

---

## Install

Requires **Node.js >= 20**.

```bash
npm install -g perchance-ai-prompt-library
```

> **Note:** if npm still serves an older `3.x` release (publishing requires a valid `NPM_TOKEN` or npm Trusted Publisher configured by the maintainer), install directly from GitHub:
> ```bash
> npm install -g github:Gzeu/perchance-ai-prompt-library#v8.2.0
> # or: git clone ... && npm ci && npm run build && npm link
> ```

---

## Quick Start

```bash
# Scaffold a real template and inspect it
perchance-gen init ./my-gen --from fantasy-tavern
perchance-gen check ./my-gen/fantasy-tavern.perchance
perchance-gen preview ./my-gen/fantasy-tavern.perchance --seed 42 --count 5

# Generate a new one from local word banks
perchance-gen create "fantasy tavern name" --style weighted --category names

# Lint in CI (non-zero exit on errors)
perchance-gen check ./my-generator.perchance --strict --json > lint.json
```

### Programmatic API

```typescript
import {
  parsePerchance, lintPerchance, formatPerchance, diffPerchance,
  previewRolls, analyzeRolls, packGenerator, scrapeGenerator,
} from 'perchance-ai-prompt-library';

const lint = lintPerchance('output\n  [missing]\n');
console.log(lint.valid); // false — W102 undefined reference

const rolls = previewRolls('output\n  Hello, [name]!\nname\n  traveller\n  wanderer^3\n', 5, { seed: 42 });
```

---

## The `.perchance` linter (P1)

`src/core/perchance-parser.ts` is a purpose-built parser for the real Perchance DSL: `$meta`, list hierarchies, `key = value` properties, `name() =>` functions, `$output`, `^N` / `^[expr]` odds, `{a|b|c}` alternations, `[js]` blocks and `import` lines.

| Code | Severity | Meaning |
|------|----------|---------|
| `E001` | error | Unclosed `[...]` JS/interpolation block |
| `E002` | error | Unbalanced `{...}` inline alternation |
| `E003` | error | Unclosed string literal |
| `E004` | error | Mixed tabs and spaces |
| `E005` | error | Orphan indented line |
| `E006` | error | Empty list / empty `^` odds |
| `E007` | error | Odds `^` with no weight |
| `E008` | error | Invalid top-level header |
| `W101` | warning | Duplicate list/property definition |
| `W102` | warning | Undefined `[list]` reference |
| `W103` | warning | Missing `output` list / `$output` |
| `W104` | warning | Trailing whitespace (auto-fixable) |
| `W105` | warning | Suspicious static odds weight |
| `W106` | warning | Assignment `=` inside `if (...)` condition |
| `W107` | warning | Nested `[...]` inside an if/else branch (engine limitation) |
| `W109` | warning | Mixed `&&` / `||` without parentheses |

```bash
perchance-gen check ./gen.perchance         # human-readable + hints
perchance-gen check ./gen.perchance --json  # CI / editor integration
perchance-gen check ./gen.perchance --strict --max-warnings 0
perchance-gen fmt ./gen.perchance --check   # formatting gate
```

---

## Curated templates

`templates/manifest.json` lists **12 ready-to-run `.perchance` templates**, each linted with `--strict` and roll-tested with a fixed seed in CI:

`minimal-starter`, `fantasy-tavern`, `hero-character`, `item-loot`, `quest-hook`, `scene-atmosphere`, `dialogue-line`, `image-prompt`, `village-name`, `magic-spell`, `random-encounter`, `world-lore`.

```bash
perchance-gen templates
perchance-gen init ./output --from hero-character
```

---

## MCP Server (Claude Desktop / OpenClaw / any MCP client)

```json
{
  "mcpServers": {
    "perchance": {
      "command": "npx",
      "args": ["perchance-mcp"]
    }
  }
}
```

**14 tools:** `generate_perchance`, `list_templates`, `get_template`, `validate_syntax`, `format_perchance`, `diff_perchance`, `preview_rolls`, `run_on_perchance`, `autonomous_generate`, `batch_generate`, `improve_generator`, `autonomous_test`, `multi_format_generate`, `scrape_generator`.

`validate_syntax` returns structured diagnostics with codes, line/column and fix hints. `scripts/mcp-smoke.mjs` spawns the built server in CI and exercises the protocol end-to-end.

---

## GitHub Action — lint `.perchance` in any repository

Use this repository as a composite action to gate `.perchance` generators in CI. No npm publish required — the action installs and builds from its own checkout.

```yaml
name: Perchance lint
on: [push, pull_request]
jobs:
  perchance:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: Gzeu/perchance-ai-prompt-library@v8.2.0
        with:
          path: generators        # file or directory (default: .)
          strict: 'true'          # fail on warnings
          format: 'true'          # require canonical formatting
```

Inputs: `path` (`.`), `strict` (`false`), `format` (`false`), `max-warnings` (`''`), `node-version` (`20.x`). This project dogfoods the action on its own `templates/` directory in `.github/workflows/ci.yml`.

---

## Scraping

The scraper uses `https://perchance.org/api/downloadGenerator?generatorName=<name>` and extracts `modelText` from `#preloaded-generator-data` with **jsdom** — no browser required. Playwright is an optional fallback.

```bash
perchance-gen scrape https://perchance.org/fdqirttayk
```

---

## Web workbench

```bash
perchance-gen ui   # http://localhost:3000
```

Scrape a generator or load a curated template, edit the `.perchance` source, run the live linter, format with one click, and preview local rolls. Built on Node's `http` module with no frontend framework or CDN.

---

## Development

```bash
npm ci
npm test            # jest (unit, integration, e2e, template CI checks)
npm run build       # tsc --strict -> dist/
node scripts/mcp-smoke.mjs
```

CI runs `npm ci`, `npm test`, `npm run build`, the MCP smoke test and the Perchance Check action on every push and PR.

---

## Related local-first tools

- [commit-guard](https://github.com/Gzeu/commit-guard) — scan diffs for secrets before committing
- [json-lens](https://github.com/Gzeu/json-lens) — query and inspect JSON from the CLI
- [ci-lint](https://github.com/Gzeu/ci-lint) — lint GitHub Actions workflows
- [redact-logs](https://github.com/Gzeu/redact-logs) — scrub secrets from logs

---

MIT License © [Gzeu](https://github.com/Gzeu)
