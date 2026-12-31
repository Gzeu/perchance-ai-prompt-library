/**
 * Perchance syntax validator — backwards-compatible facade over the real parser.
 *
 * New code should use `lintPerchance` / `parsePerchance` from
 * `./perchance-parser.js` for stable diagnostic codes and hints.
 */

import { parsePerchance, type Diagnostic } from './perchance-parser.js';

export interface ValidationError {
  line: number;
  message: string;
  code: string;
}

export interface ValidationWarning {
  line: number;
  message: string;
}

export interface GeneratorStats {
  listCount: number;
  totalItems: number;
  hasOutput: boolean;
  hasWeighted: boolean;
  hasNested: boolean;
  hasImports: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: GeneratorStats;
}

function withCode(d: Diagnostic): ValidationError {
  return { line: d.line, code: d.code, message: `[${d.code}] ${d.message}` };
}

export function validatePerchance(code: string): ValidationResult {
  const { diagnostics, stats } = parsePerchance(code);
  const errors = diagnostics.filter(d => d.severity === 'error').map(withCode);
  const warnings = diagnostics.filter(d => d.severity === 'warning').map(d => ({
    line: d.line,
    message: `[${d.code}] ${d.message}`,
  }));
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      listCount: stats.listCount,
      totalItems: stats.totalItems,
      hasOutput: stats.hasOutput,
      hasWeighted: stats.hasWeighted,
      hasNested: stats.hasNested,
      hasImports: stats.hasImports,
    },
  };
}
