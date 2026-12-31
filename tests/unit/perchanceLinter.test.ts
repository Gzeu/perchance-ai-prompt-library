import { describe, it, expect } from '@jest/globals';
import {
  parsePerchance, lintPerchance, formatPerchance, diffPerchance,
} from '../../src/core/perchance-parser.js';
import { previewRolls, analyzeRolls } from '../../src/core/exporter.js';

describe('perchance-parser — real .perchance linting', () => {
  const good = `$meta
  title = Tartan Weasel
  tags = fantasy, names

output
  {The|Ye Olde} [prefix][suffix] — [mood]

prefix
  Gilded^2
  Rusty

suffix
  Griffin^3
  Anchor

mood
  of the {wandering|weary} traveller
`;

  it('accepts a well-formed generator with $meta, odds and alternations', () => {
    const r = lintPerchance(good);
    expect(r.valid).toBe(true);
    expect(r.diagnostics).toHaveLength(0);
    expect(r.stats.hasOutput).toBe(true);
    expect(r.stats.hasWeighted).toBe(true);
    expect(r.stats.metaKeys).toBeGreaterThan(0);
  });

  it('detects an unclosed [ block (E001)', () => {
    const r = lintPerchance('output\n  [missing = 1');
    expect(r.errors.some(d => d.code === 'E001')).toBe(true);
  });

  it('detects unbalanced inline alternation (E002)', () => {
    const r = lintPerchance('output\n  {one|two');
    expect(r.errors.some(d => d.code === 'E002')).toBe(true);
  });

  it('detects empty lists (E006)', () => {
    const r = lintPerchance('output\n  hi\nemptyList\nother\n  item');
    expect(r.errors.some(d => d.code === 'E006' && d.message.includes('emptyList'))).toBe(true);
  });

  it('detects mixed tabs and spaces (E004)', () => {
    const r = lintPerchance('output\n  one\n\ttwo');
    expect(r.errors.some(d => d.code === 'E004')).toBe(true);
  });

  it('detects odds without a weight (E007)', () => {
    const r = lintPerchance('output\n  item ^');
    expect(r.errors.some(d => d.code === 'E007')).toBe(true);
  });

  it('warns on undefined [references] (W102)', () => {
    const r = lintPerchance('output\n  [ghost]\nreal\n  thing');
    expect(r.warnings.some(d => d.code === 'W102' && d.message.includes('ghost'))).toBe(true);
  });

  it('warns on assignment inside if condition (W106)', () => {
    const r = lintPerchance('output\n  [if (x = 2) {"a"} else {"b"}]');
    expect(r.warnings.some(d => d.code === 'W106')).toBe(true);
  });

  it('respects strict mode and maxWarnings', () => {
    const code = 'output\n  hi   ';
    expect(lintPerchance(code).valid).toBe(true);
    expect(lintPerchance(code, { strict: true }).valid).toBe(false);
    expect(lintPerchance(code, { maxWarnings: 0 }).valid).toBe(false);
  });

  it('exposes structural nodes and parse stats', () => {
    const r = parsePerchance(good);
    expect(r.nodes.some(n => n.name === 'output')).toBe(true);
    expect(r.references).toContain('prefix');
  });
});

describe('formatPerchance', () => {
  it('normalizes indentation, CRLF, trailing whitespace and is idempotent', () => {
    const dirty = 'output\r\n    [greeting]   \r\n\r\ngreeting\r\n  hello   \r\n';
    const first = formatPerchance(dirty);
    expect(first.changed).toBe(true);
    expect(first.code).not.toContain('\r');
    expect(first.code).not.toMatch(/[ \t]+$/m);
    expect(formatPerchance(first.code).changed).toBe(false);
    expect(lintPerchance(first.code).valid).toBe(true);
  });
});

describe('diffPerchance', () => {
  it('reports added/removed lists and odds changes', () => {
    const before = 'output\n  [a]\na\n  old\n  common^2\nb\n  bye\n';
    const after = 'output\n  [a] [newList]\na\n  common^5\nnewList\n  fresh\n';
    const d = diffPerchance(before, after);
    expect(d.addedLists).toContain('newList');
    expect(d.removedLists).toContain('b');
    expect(d.changedLists.find(c => c.name === 'a')?.oddsChanges).toEqual([
      { item: 'common', before: '2', after: '5' },
    ]);
    expect(d.summary).toContain('1 list(s) added');
  });
});

describe('seeded preview & roll analysis', () => {
  const code = `output
  [greeting], [name]!

greeting
  Hello^3
  Greetings

name
  Rowan
  Lyra
`;

  it('produces identical rolls for the same seed', () => {
    expect(previewRolls(code, 10, { seed: 42 })).toEqual(previewRolls(code, 10, { seed: 42 }));
  });

  it('honours static odds and resolves references', () => {
    const rolls = previewRolls(code, 200, { seed: 7 });
    expect(rolls.every(r => /^(Hello|Greetings), (Rowan|Lyra)!$/.test(r))).toBe(true);
    expect(rolls.filter(r => r.startsWith('Hello')).length).toBeGreaterThan(100);
  });

  it('detects unresolved placeholders in roll output', () => {
    const bad = 'output\n  [missing]\n';
    const r = analyzeRolls(bad, { seed: 1, rolls: 10 });
    expect(r.passed).toBe(false);
    expect(r.placeholderCount).toBe(10);
  });
});
