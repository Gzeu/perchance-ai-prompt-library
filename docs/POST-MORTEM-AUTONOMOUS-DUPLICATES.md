# How an autonomous Studio created 22 duplicate repos — and how we taught it not to

*Incident across GitHub account `Gzeu`, cleaned up in R22/R23 (Dec 2026).*

## What happened

A self-directed Studio loop built 15 complete zero-dependency projects — and also 22 `sql-guard-2` … `sql-guard-23` repositories, each a near-identical copy of `sql-guard`.

## Root cause

1. `Gzeu/sql-guard` had only 7 files on `main`; its Studio PR #1 (20 files) was `mergeable: false` (`dirty`, merge conflict).
2. The name-reservation loop invented new names on every retry:

```js
for (let attempt = 0; attempt < 32; attempt++) {
  const cand = attempt === 0 ? name : (idea.slug + "-" + (attempt + 1));
  if (exists && hasFiles) continue; // skips the real repo -> sql-guard-2, -3, ...
}
```

Every failed merge left another duplicate behind. Meanwhile idle `⚠️ Studio: nu există idei disponibile` warnings were turned into **new** triage issues each cycle because the signature included the timestamp (`studio|at|text`).

## Cleanup

Deleted all 22 duplicates; merged PR #1's tree directly onto `main` as commit `0f6ab40b` (CI `success`); closed PR #1 with an explanation.

## Teaching the system

- **Exact-name-only reservation**: reuse the slug repo (or mark the idea `gata`); never generate `slug-N`.
- **Idle -> maintenance**, not repeated warnings; sync the `built` registry with `status: gata` ideas.
- **Stable triage signatures** so repeated warnings increment a count instead of spawning issues.
- **Quality > volume**: autonomous delay floor 12 s -> 60 s, decision batch capped at 2, CI repair 1/cycle, code evolution every 4th cycle.

## Principle

Autonomous agents must be conservative with irreversible external side effects. Retry the same target, require green CI, and treat repeated warnings as one signal.
