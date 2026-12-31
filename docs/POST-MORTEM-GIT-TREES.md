# When base64 becomes base64: debugging a GitHub Git Trees API push that broke CI

*Incident: v8.1.0 (PR #99, commit `e1df6157`).*

## Symptom

A batch push created a PR with 26 files (parser, linter, formatter, CLI, MCP server, tests). CI failed immediately with a TypeScript syntax error in `src/core/validator.ts`. The branch file contained a wall of `ZXhwb3J0IGZ1bmN0aW9u...` — the base64 representation of the source, stored as source.

## Root cause

The push used the Git Trees API shortcut with `content: base64String`:

```js
POST /repos/{owner}/{repo}/git/trees
{ base_tree, tree: [{ path, mode: "100644", type: "blob", content: base64String }] }
```

`content` on the **trees** endpoint expects raw UTF-8 text, not base64. GitHub stores those exact characters, so the commit succeeds and the repository breaks.

## Fix

Blobs are the endpoint that accepts base64:

```js
// 1. Create blobs
POST /repos/{owner}/{repo}/git/blobs
{ content: b64Utf8(source), encoding: "base64" }  // -> { sha }
// 2. Build tree from blob SHAs
POST /repos/{owner}/{repo}/git/trees
{ base_tree, tree: [{ path, mode: "100644", type: "blob", sha }] }
// 3. Commit + advance ref
POST /repos/{owner}/{repo}/git/commits
PATCH /repos/{owner}/{repo}/git/refs/heads/{branch}
```

Encode bytes (`TextEncoder` -> chunked `String.fromCharCode` -> `btoa`) rather than characters to be UTF-8 safe.

## Lesson

A `201 Created` API response is not a passing build. Require a green CI gate before merge; never weaken it to land a patch.
