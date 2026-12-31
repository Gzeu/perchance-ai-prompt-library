import { describe, it, expect, jest } from '@jest/globals';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { checkAllPerchance } from '../../src/core/check-all.js';

// tests/setup.ts mocks fs.readFileSync globally; these tests need real temp files.
const realFs = jest.requireActual('fs') as typeof fs;

function makeTempDir(): string {
  return realFs.mkdtempSync(path.join(os.tmpdir(), 'papl-check-all-'));
}

describe('checkAllPerchance', () => {
  it('passes on clean .perchance files in nested directories', () => {
    const dir = makeTempDir();
    try {
      realFs.mkdirSync(path.join(dir, 'nested'));
      const good = 'output\n  [greeting], traveller!\ngreeting\n  Hello^2\n  Hi\n';
      realFs.writeFileSync(path.join(dir, 'a.perchance'), good);
      realFs.writeFileSync(path.join(dir, 'nested', 'b.perchance'), good);
      realFs.writeFileSync(path.join(dir, 'ignore.txt'), 'not perchance');
      const result = checkAllPerchance(dir, { strict: true, format: true }, realFs);
      expect(result.ok).toBe(true);
      expect(result.summary).toEqual({ files: 2, errors: 0, warnings: 0, unformatted: 0 });
    } finally {
      realFs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports errors and formatting drift with file paths', () => {
    const dir = makeTempDir();
    try {
      realFs.writeFileSync(path.join(dir, 'bad.perchance'), 'output\n  [unclosed\n');
      realFs.writeFileSync(path.join(dir, 'ugly.perchance'), 'output\n      spaced  \n');
      const result = checkAllPerchance(dir, { format: true }, realFs);
      expect(result.ok).toBe(false);
      expect(result.summary.errors).toBeGreaterThanOrEqual(1);
      expect(result.summary.unformatted).toBe(1);
      expect(result.files.find(f => f.file.endsWith('bad.perchance'))?.diagnostics[0].code).toBe('E001');
      expect(result.files.find(f => f.file.endsWith('ugly.perchance'))?.formatted).toBe(false);
    } finally {
      realFs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails on warnings when strict is enabled', () => {
    const dir = makeTempDir();
    try {
      realFs.writeFileSync(path.join(dir, 'warn.perchance'), 'output\n  [missing]\n');
      expect(checkAllPerchance(dir, {}, realFs).ok).toBe(true);
      expect(checkAllPerchance(dir, { strict: true }, realFs).ok).toBe(false);
    } finally {
      realFs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('accepts a single file target', () => {
    const dir = makeTempDir();
    try {
      const file = path.join(dir, 'single.perchance');
      realFs.writeFileSync(file, 'output\n  hello\n');
      const result = checkAllPerchance(file, {}, realFs);
      expect(result.ok).toBe(true);
      expect(result.summary.files).toBe(1);
    } finally {
      realFs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
