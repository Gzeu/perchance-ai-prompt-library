# Perchance Generator — OpenClaw Skill

This skill gives any OpenClaw agent the ability to create, validate, preview and run [Perchance.ai](https://perchance.org) generators.

## Install

```bash
npm install -g perchance-ai-prompt-library
```

Add to your OpenClaw agent config:
```json
{
  "skills": ["perchance-generator"]
}
```

## What the agent can do

| Action | Description |
|--------|-------------|
| `create-generator` | AI-generate a full `.perchance` generator from a topic |
| `browse-templates` | Browse 12 curated `.perchance` templates and 9 local word-bank categories |
| `validate-generator` | Lint `.perchance` syntax with stable diagnostic codes and hints |
| `format-generator` | Normalize indentation and whitespace |
| `diff-generator` | Compare two generators structurally |
| `preview-generator` | See local sample results |
| `run-on-perchance` | Run on real perchance.org via Playwright |
| `scrape-generator` | Clone a public generator from URL |

## Example agent conversations

> "Create a dungeon loot table generator with rare/common/legendary items"
> "Show me all character templates"
> "Validate this perchance code: output\n  hello\n  world"
> "Run my generator on perchance.org and show me 20 results"
> "Clone this generator: https://perchance.org/fantasy-name-generator"
