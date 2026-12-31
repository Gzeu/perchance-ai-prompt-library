import { describe, it, expect } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { lintPerchance, formatPerchance } from '../../src/core/perchance-parser.js';
import { analyzeRolls } from '../../src/core/exporter.js';

const TEMPLATES_DIR = path.resolve(process.cwd(), 'templates');
const manifest = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, 'manifest.json'), 'utf-8')) as {
  version: string;
  templates: Array<{ name: string; file: string; category: string; description: string; tags: string[] }>;
};

describe('curated template registry', () => {
  it('has at least 12 entries with unique names and valid metadata', () => {
    expect(manifest.templates.length).toBeGreaterThanOrEqual(12);
    const names = manifest.templates.map(t => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of manifest.templates) {
      expect(t.description.length).toBeGreaterThan(10);
      expect(Array.isArray(t.tags)).toBe(true);
      expect(t.category).toBeTruthy();
    }
  });

  it('keeps manifest in sync with .perchance files on disk', () => {
    const onDisk = fs.readdirSync(TEMPLATES_DIR).filter(f => f.endsWith('.perchance')).sort();
    const listed = manifest.templates.map(t => t.file).sort();
    expect(listed).toEqual(onDisk);
  });

  for (const entry of manifest.templates) {
    it(`"${entry.name}" lints cleanly, is formatted and produces clean rolls`, () => {
      const code = fs.readFileSync(path.join(TEMPLATES_DIR, entry.file), 'utf-8');
      const lint = lintPerchance(code, { strict: true });
      const diags = lint.diagnostics.map(d => `${d.code} L${d.line}: ${d.message}`).join('; ');
      expect(lint.valid).toBe(true);
      expect(diags).toBe('');
      expect(formatPerchance(code).changed).toBe(false);
      const rolls = analyzeRolls(code, { seed: 42, rolls: 50 });
      expect(rolls.passed).toBe(true);
    });
  }
});
