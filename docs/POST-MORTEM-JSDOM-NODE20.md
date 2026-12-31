# Keep an MCP server alive on Node 20: lazy-load `jsdom`

*Incident: v8.1.0 (PR #99), verified on Node 20 in CI (`npm test`, `npm run build`, MCP smoke).*

## What broke

`src/ui/server.ts` imported `jsdom` at the top level. With a modern `jsdom` pulling `undici` 8, startup crashed on Node 20 before `--help` could print. The CLI and 14 MCP tools did not need HTML parsing at all.

## Fix

Make HTML parsing async and load the optional dependency only on the preview path:

```ts
async function parseHtml(html: string): Promise<Document> {
  const { JSDOM } = await import("jsdom");
  return new JSDOM(html).window.document;
}
```

## Two details that mattered

1. Regenerate `package-lock.json` with `npm audit fix --package-lock-only` (25 -> 0 advisories) so `npm ci` reproduces the clean tree.
2. Test the **real entry points**: `node cli.js --help` and `node scripts/mcp-smoke.mjs` in CI. Unit tests passed while the CLI crashed at import time.

## Rule of thumb

Optional heavyweight modules belong behind a dynamic `import()`, never in the top-level graph of a CLI/MCP tool.
