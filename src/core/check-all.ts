/**
 * Batch .perchance checker for CI, the CLI and the GitHub Action.
 * Scans a file or directory recursively for *.perchance generators.
 */
import fs from 'fs';
import path from 'path';
import { lintPerchance, formatPerchance, type Diagnostic } from './perchance-parser.js';

export interface CheckAllOptions {
  strict?: boolean;
  maxWarnings?: number;
  format?: boolean;
}

export interface FileCheckResult {
  file: string;
  valid: boolean;
  errors: number;
  warnings: number;
  formatted: boolean;
  diagnostics: Diagnostic[];
}

export interface CheckAllResult {
  files: FileCheckResult[];
  ok: boolean;
  summary: {
    files: number;
    errors: number;
    warnings: number;
    unformatted: number;
  };
}

type FsLike = Pick<typeof fs, 'statSync' | 'readdirSync' | 'readFileSync'>;

function collectFiles(target: string, io: FsLike): string[] {
  const stat = io.statSync(target);
  if (stat.isFile()) return [target];
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of io.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.perchance')) {
        out.push(full);
      }
    }
  };
  walk(target);
  return out.sort();
}

/**
 * Lint (and optionally format-check) every .perchance file under `target`.
 * `io` is injectable for unit tests when a global fs mock is active.
 */
export function checkAllPerchance(
  target: string,
  opts: CheckAllOptions = {},
  io: FsLike = fs,
): CheckAllResult {
  const files = collectFiles(target, io);
  const results: FileCheckResult[] = files.map(file => {
    const code = io.readFileSync(file, 'utf-8');
    const lint = lintPerchance(code, {
      strict: Boolean(opts.strict),
      maxWarnings: opts.maxWarnings,
    });
    const formatted = opts.format ? !formatPerchance(code).changed : true;
    return {
      file,
      valid: lint.valid && formatted,
      errors: lint.errors.length,
      warnings: lint.warnings.length,
      formatted,
      diagnostics: lint.diagnostics,
    };
  });
  const summary = {
    files: results.length,
    errors: results.reduce((n, r) => n + r.errors, 0),
    warnings: results.reduce((n, r) => n + r.warnings, 0),
    unformatted: results.filter(r => !r.formatted).length,
  };
  return {
    files: results,
    ok: results.every(r => r.valid),
    summary,
  };
}
