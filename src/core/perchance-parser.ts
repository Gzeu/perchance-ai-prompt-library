/**
 * Perchance syntax parser, linter, formatter and differ.
 *
 * Understands the real .perchance / main.pjs syntax: $meta, lists, nested
 * hierarchies, properties, functions, weighted odds (^ / ^[expr]), inline
 * {a|b} alternations, [js] blocks, $output and imports.
 *
 * 100% local, zero runtime dependencies.
 */

export type DiagnosticSeverity = 'error' | 'warning';

export interface Diagnostic {
  code: string;
  severity: DiagnosticSeverity;
  line: number;
  column: number;
  message: string;
  hint?: string;
}

export interface PerchanceStats {
  listCount: number;
  totalItems: number;
  hasOutput: boolean;
  hasWeighted: boolean;
  hasNested: boolean;
  hasImports: boolean;
  functionCount: number;
  referenceCount: number;
  metaKeys: number;
}

export type NodeKind = 'list' | 'property' | 'function' | 'meta' | 'item';

export interface PerchanceNode {
  name: string;
  raw: string;
  line: number;
  indent: number;
  kind: NodeKind;
  items: string[];
  children: PerchanceNode[];
}

export interface ParseResult {
  nodes: PerchanceNode[];
  diagnostics: Diagnostic[];
  references: string[];
  stats: PerchanceStats;
}

export interface LintOptions {
  /** Treat warnings as errors. */
  strict?: boolean;
  /** Fail if warning count exceeds this value. */
  maxWarnings?: number;
}

export interface LintResult {
  valid: boolean;
  diagnostics: Diagnostic[];
  errors: Diagnostic[];
  warnings: Diagnostic[];
  stats: PerchanceStats;
}

export interface FormatOptions {
  indent?: number;
}

export interface FormatResult {
  code: string;
  changed: boolean;
  fixes: number;
}

export interface DiffResult {
  addedLists: string[];
  removedLists: string[];
  changedLists: Array<{
    name: string;
    addedItems: string[];
    removedItems: string[];
    oddsChanges: Array<{ item: string; before: string; after: string }>;
  }>;
  summary: string;
}

const BUILTIN_NAMES = new Set([
  'this', 'root', 'update', 'console', 'Math', 'Number', 'String', 'Boolean',
  'Array', 'Object', 'Date', 'JSON', 'Promise', 'RegExp', 'Map', 'Set',
  'parseInt', 'parseFloat', 'isNaN', 'encodeURIComponent', 'decodeURIComponent',
  'true', 'false', 'null', 'undefined', 'NaN', 'Infinity',
  'if', 'else', 'return', 'await', 'async', 'let', 'const', 'var', 'function',
  'for', 'while', 'switch', 'case', 'break', 'continue', 'new', 'typeof',
  'delete', 'try', 'catch', 'finally', 'throw', 'do', 'in', 'of', 'void',
  'getRawListText', 'createPerchanceTree', 'evaluateItem', 'selectOne',
]);

const HEADER_NAME_RE = /^(\$?[\p{L}_$][\p{L}\p{N}_$]*)\s*=\s*(.*)$/u;
const FUNCTION_RE = /^(\$?[\p{L}_$][\p{L}\p{N}_$]*)\s*\(([^)]*)\)\s*=>\s*$/u;
const LIST_NAME_RE = /^\$?[\p{L}_$][\p{L}\p{N}_$]*$/u;
const BARE_REF_RE = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;

/** Find the matching closing delimiter, respecting strings, escapes and // comments. */
function findClosing(text: string, start: number, open: string, close: string): number {
  let depth = 0;
  let quote = '';
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i);
      if (nl === -1) break;
      i = nl - 1;
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

interface LineBlock {
  start: number;
  end: number;
  inner: string;
}

/** Detect an unterminated JS string inside a [..] block. */
function hasUnclosedQuote(text: string): boolean {
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') break;
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
  }
  return Boolean(quote);
}

/** Extract top-level [..] blocks from a line (outside quotes). */
function extractBlocks(line: string, diagnostics: Diagnostic[], lineNum: number): LineBlock[] {
  const blocks: LineBlock[] = [];
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '[') {
      const end = findClosing(line, i, '[', ']');
      if (end === -1) {
        if (hasUnclosedQuote(line.slice(i + 1))) {
          diagnostics.push({
            code: 'E003', severity: 'error', line: lineNum, column: i + 1,
            message: 'Unclosed string literal inside a "[" block.',
            hint: 'Close the quote before the closing "]".',
          });
        } else {
          diagnostics.push({
            code: 'E001', severity: 'error', line: lineNum, column: i + 1,
            message: 'Unclosed "[" block — no matching "]".',
            hint: 'Close the JS/interpolation block or escape it as "\\[" for literal text.',
          });
        }
        break;
      }
      blocks.push({ start: i, end, inner: line.slice(i + 1, end) });
      i = end;
    }
  }
  return blocks;
}

/** Strip a trailing // comment that is not part of a URL or string. */
function stripComment(line: string): string {
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '[') {
      const end = findClosing(line, i, '[', ']');
      if (end === -1) break;
      i = end;
      continue;
    }
    if (ch === '/' && line[i + 1] === '/' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

/** Check balanced {..} alternations outside [..] blocks. */
function checkInlineSyntax(line: string, blocks: LineBlock[], diagnostics: Diagnostic[], lineNum: number): void {
  let braceDepth = 0;
  let blockIdx = 0;
  for (let i = 0; i < line.length; i++) {
    if (blockIdx < blocks.length && i === blocks[blockIdx].start) {
      i = blocks[blockIdx].end;
      blockIdx++;
      continue;
    }
    const ch = line[i];
    if (ch === '\\' && (line[i + 1] === '{' || line[i + 1] === '}' || line[i + 1] === '[')) {
      i++;
      continue;
    }
    if (ch === '{') braceDepth++;
    else if (ch === '}') {
      braceDepth--;
      if (braceDepth < 0) {
        diagnostics.push({
          code: 'E002', severity: 'error', line: lineNum, column: i + 1,
          message: 'Unexpected "}" — unbalanced inline alternation.',
          hint: 'Every "}" needs a matching "{" or an escape "\\}".',
        });
        braceDepth = 0;
      }
    }
  }
  if (braceDepth > 0) {
    diagnostics.push({
      code: 'E002', severity: 'error', line: lineNum, column: 1,
      message: 'Unclosed "{" — unbalanced inline alternation.',
      hint: 'Close the alternation with "}" or escape it as "\\{".',
    });
  }
}

/** Inspect the JavaScript inside a [..] block for known Perchance engine footguns. */
function checkBlockJs(block: LineBlock, diagnostics: Diagnostic[], lineNum: number): void {
  const inner = block.inner;
  // if (x = 1) — assignment instead of comparison
  const assignIf = /\bif\s*\(([^()]*)\)/g;
  let m: RegExpExecArray | null;
  while ((m = assignIf.exec(inner)) !== null) {
    const cond = m[1];
    if (/(?<![=<>!])=(?!=)/.test(cond)) {
      diagnostics.push({
        code: 'W106', severity: 'warning', line: lineNum, column: block.start + 2 + m.index,
        message: 'Assignment "=" inside an if condition — did you mean "=="?',
        hint: 'Perchance/JS treats "if (x = 1)" as an assignment, not a comparison.',
      });
    }
  }
  // Engine bug: nested [..] inside an if/else branch block
  if (/^\s*if\s*\(/.test(inner) && /\{[^}]*\[[^\]]+\][^}]*\}/.test(inner)) {
    diagnostics.push({
      code: 'W107', severity: 'warning', line: lineNum, column: block.start + 1,
      message: 'Nested "[" inside an if/else branch — the engine does not support it.',
      hint: 'Write [if (cond) {listA} else {listB}] without inner square brackets.',
    });
  }
  // Mixed && / || without parentheses
  if (/\|\|/.test(inner) && /&&/.test(inner) && !/\([^)]*(&&|\|\|)[^)]*\)/.test(inner)) {
    diagnostics.push({
      code: 'W109', severity: 'warning', line: lineNum, column: block.start + 1,
      message: 'Mixed "&&" and "||" in a dynamic expression without parentheses.',
      hint: 'Parenthesize mixed boolean operators to make precedence explicit.',
    });
  }
}

/** Check item odds syntax (^N, ^[expr]). */
function checkOdds(raw: string, blocks: LineBlock[], lineNum: number, diagnostics: Diagnostic[]): boolean {
  const idx = raw.lastIndexOf('^');
  if (idx === -1) return false;
  if (blocks.some(b => idx >= b.start && idx <= b.end)) return false;
  const tail = raw.slice(idx + 1).trim();
  if (!tail) {
    diagnostics.push({
      code: 'E007', severity: 'error', line: lineNum, column: idx + 1,
      message: 'Odds "^" with no weight after it.',
      hint: 'Use "^2" for static odds or "^[expr]" for dynamic odds.',
    });
    return true;
  }
  if (tail.startsWith('[')) {
    if (!tail.endsWith(']')) {
      diagnostics.push({
        code: 'E001', severity: 'error', line: lineNum, column: idx + 2,
        message: 'Unclosed dynamic odds "^[expr]".',
      });
    }
    return true;
  }
  if (!/^\d*\.?\d+$/.test(tail)) {
    diagnostics.push({
      code: 'W105', severity: 'warning', line: lineNum, column: idx + 1,
      message: `Suspicious odds weight "^${tail}".`,
      hint: 'Static odds must be a number (e.g. ^2, ^0.3); expressions need "^[...]".',
    });
  }
  return true;
}

/** Compute breadth-first list map for diffing. */
function listMap(nodes: PerchanceNode[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const visit = (list: PerchanceNode[], prefix: string): void => {
    for (const node of list) {
      if (node.kind === 'list' || node.kind === 'property' || node.kind === 'meta') {
        const key = prefix ? `${prefix}.${node.name}` : node.name;
        map.set(key, node.items);
        visit(node.children, key);
      } else {
        visit(node.children, prefix);
      }
    }
  };
  visit(nodes, '');
  return map;
}

export function parsePerchance(code: string): ParseResult {
  const diagnostics: Diagnostic[] = [];
  const references: string[] = [];
  const definedNames = new Set<string>(BUILTIN_NAMES);
  const seenHeadersByParent = new WeakMap<object, Set<string>>();
  const assignedVars = new Set<string>();
  const rootNodes: PerchanceNode[] = [];
  let metaKeys = 0;
  let functionCount = 0;
  let listCount = 0;
  let totalItems = 0;
  let hasOutput = false;
  let hasWeighted = false;
  let hasNested = false;
  let hasImports = false;
  let usesTabs = false;
  let usesSpaces = false;

  const rawLines = code.replace(/^\uFEFF/, '').split('\n');
  // Stack holds the nesting chain of open nodes; every entry is {indent, node}.
  const stack: Array<{ indent: number; node: PerchanceNode }> = [];
  let inFunctionBody = false;
  let functionBodyIndent = -1;

  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i].replace(/\r$/, '');
    const lineNum = i + 1;
    const leading = rawLine.match(/^[ \t]*/)?.[0] ?? '';
    if (leading.includes('\t')) usesTabs = true;
    if (leading.includes(' ')) usesSpaces = true;

    if (/[ \t]+$/.test(rawLine)) {
      diagnostics.push({
        code: 'W104', severity: 'warning', line: lineNum, column: leading.length + 1,
        message: 'Trailing whitespace.', hint: 'Run "perchance fmt --write" to clean it up.',
      });
    }

    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const indent = leading.includes('\t') ? leading.length * 2 : leading.length;

    if (inFunctionBody) {
      if (indent <= functionBodyIndent && !trimmed.startsWith('//')) {
        inFunctionBody = false;
      } else {
        continue; // JS body inside a function: not Perchance list syntax
      }
    }

    if (trimmed.startsWith('//')) continue;
    if (trimmed.startsWith('import ') || /^\{import:/.test(trimmed)) hasImports = true;

    const clean = stripComment(trimmed);
    const cleanTrimmed = clean.trimEnd();
    if (!cleanTrimmed) continue;

    // Attach to the nearest open parent with a smaller indent.
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack.length ? stack[stack.length - 1].node : null;

    let kind: NodeKind = 'item';
    let name = cleanTrimmed;

    if (indent === 0) {
      if (cleanTrimmed === '$meta' || cleanTrimmed.startsWith('$meta ')) {
        kind = 'meta';
        name = '$meta';
      } else {
        const fn = cleanTrimmed.match(FUNCTION_RE);
        const prop = cleanTrimmed.match(HEADER_NAME_RE);
        if (fn) {
          kind = 'function';
          name = fn[1];
          functionCount++;
        } else if (prop) {
          kind = 'property';
          name = prop[1];
        } else if (LIST_NAME_RE.test(cleanTrimmed)) {
          kind = 'list';
          name = cleanTrimmed;
        } else {
          diagnostics.push({
            code: 'E008', severity: 'error', line: lineNum, column: leading.length + 1,
            message: `Invalid top-level list/property header "${cleanTrimmed}".`,
            hint: 'List names must be single identifiers; properties use "name = value"; functions use "name() =>".',
          });
          continue;
        }
      }
    } else if (!parent) {
      diagnostics.push({
        code: 'E005', severity: 'error', line: lineNum, column: leading.length + 1,
        message: 'Indented line with no parent list.',
        hint: 'Start a top-level list (column 0) before indenting items.',
      });
      continue;
    } else if (cleanTrimmed === '$meta' || cleanTrimmed.startsWith('$meta ')) {
      kind = 'meta';
      name = '$meta';
    } else if (FUNCTION_RE.test(cleanTrimmed)) {
      kind = 'function';
      name = cleanTrimmed.match(FUNCTION_RE)![1];
      functionCount++;
    } else {
      const prop = cleanTrimmed.match(HEADER_NAME_RE);
      if (prop) {
        kind = 'property';
        name = prop[1];
      } else if (LIST_NAME_RE.test(cleanTrimmed) && parent.kind === 'list' && parent.line === lineNum - 1) {
        // A bare identifier directly under a list header may be a nested list;
        // it becomes a list only if it has children, otherwise it is an item.
        kind = 'item';
      }
    }

    const node: PerchanceNode = {
      name, raw: cleanTrimmed, line: lineNum, indent, kind, items: [], children: [],
    };

    if (parent) {
      parent.children.push(node);
      if (parent.kind === 'list' || parent.kind === 'property' || parent.kind === 'meta') {
        parent.items.push(cleanTrimmed);
      }
      if (parent.children.length > 0) hasNested = true;
    } else {
      rootNodes.push(node);
    }

    if (kind === 'meta') metaKeys++;
    if (kind === 'list') {
      listCount++;
      if (name === '$output' || name === 'output' || name === 'generate') hasOutput = true;
    }
    if (kind === 'property' && name === '$output') hasOutput = true;
    if (kind !== 'item') {
      const scope = (parent ?? rootNodes) as object;
      const siblings = seenHeadersByParent.get(scope) ?? new Set<string>();
      if (siblings.has(name)) {
        diagnostics.push({
          code: 'W101', severity: 'warning', line: lineNum, column: leading.length + 1,
          message: `Duplicate definition "${name}".`,
          hint: 'Two lists/properties share this name; the last one wins at runtime.',
        });
      }
      siblings.add(name);
      seenHeadersByParent.set(scope, siblings);
      if (!parent) definedNames.add(name);
    }
    // Syntax checks on the line content.
    const blocks = extractBlocks(cleanTrimmed, diagnostics, lineNum);
    if (kind === 'item') {
      totalItems++;
      if (checkOdds(cleanTrimmed, blocks, lineNum, diagnostics)) hasWeighted = true;
    }
    if (kind !== 'function') checkInlineSyntax(cleanTrimmed, blocks, diagnostics, lineNum);
    for (const block of blocks) {
      checkBlockJs(block, diagnostics, lineNum);
      // Collect variable assignments like [x = foo.selectOne, ""]
      const assigns = block.inner.matchAll(/(?:^|[,;])\s*([\p{L}_$][\p{L}\p{N}_$]*)\s*=/gu);
      for (const a of assigns) assignedVars.add(a[1]);
      const ref = block.inner.trim();
      if (BARE_REF_RE.test(ref) && !definedNames.has(ref) && !assignedVars.has(ref)) {
        references.push(ref);
      }
    }
    // ${...} template literal references inside [..] are skipped (JS scope).

    stack.push({ indent, node });
    if (kind === 'function') {
      inFunctionBody = true;
      functionBodyIndent = indent;
    }
  }

  if (usesTabs && usesSpaces) {
    diagnostics.push({
      code: 'E004', severity: 'error', line: 1, column: 1,
      message: 'Mixed tabs and spaces for indentation.',
      hint: 'Perchance uses indentation to nest lists; use spaces consistently (2 recommended).',
    });
  }

  for (const ref of new Set(references)) {
    if (!definedNames.has(ref) && !assignedVars.has(ref)) {
      diagnostics.push({
        code: 'W102', severity: 'warning', line: 1, column: 1,
        message: `Undefined reference "[${ref}]".`,
        hint: `Define a list, property or variable named "${ref}", or use a JS expression.`,
      });
    }
  }

  if (!hasOutput) {
    diagnostics.push({
      code: 'W103', severity: 'warning', line: 1, column: 1,
      message: 'No "output" list or "$output" property found.',
      hint: 'Add an "output" list (or $output) so perchance.org knows what to display.',
    });
  }

  // Empty top-level lists
  for (const node of rootNodes) {
    if (node.kind === 'list' && node.children.length === 0) {
      diagnostics.push({
        code: 'E006', severity: 'error', line: node.line, column: 1,
        message: `List "${node.name}" is empty.`,
        hint: 'Add at least one indented item, or remove the empty list header.',
      });
    }
  }

  diagnostics.sort((a, b) => a.line - b.line || a.column - b.column || a.code.localeCompare(b.code));

  return {
    nodes: rootNodes,
    diagnostics,
    references,
    stats: {
      listCount, totalItems, hasOutput, hasWeighted, hasNested, hasImports,
      functionCount, referenceCount: new Set(references).size, metaKeys,
    },
  };
}

export function lintPerchance(code: string, opts: LintOptions = {}): LintResult {
  const { diagnostics, stats } = parsePerchance(code);
  const errors = diagnostics.filter(d => d.severity === 'error');
  const warnings = diagnostics.filter(d => d.severity === 'warning');
  const maxWarnings = opts.maxWarnings ?? Number.MAX_SAFE_INTEGER;
  return {
    valid: errors.length === 0 && (!opts.strict || warnings.length === 0) && warnings.length <= maxWarnings,
    diagnostics, errors, warnings, stats,
  };
}

export function formatPerchance(code: string, opts: FormatOptions = {}): FormatResult {
  const step = opts.indent && opts.indent > 0 ? opts.indent : 2;
  const rawLines = code.replace(/^\uFEFF/, '').split(/\r?\n/);
  const out: string[] = [];
  const depthStack: number[] = [];
  let fixes = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      if (rawLine !== '') fixes++;
      continue;
    }
    const leading = rawLine.match(/^[ \t]*/)?.[0] ?? '';
    const spaces = leading.includes('\t') ? leading.length * 2 : leading.length;
    const depth = Math.round(spaces / step);
    while (depthStack.length && depthStack[depthStack.length - 1] >= depth) depthStack.pop();
    const level = depthStack.length;
    depthStack.push(depth);
    const formatted = ' '.repeat(level * step) + trimmed;
    if (formatted !== rawLine) fixes++;
    out.push(formatted);
  }
  const result = out.join('\n').replace(/\n+$/, '') + '\n';
  if (result !== code) fixes++;
  return { code: result, changed: result !== code, fixes };
}

export function diffPerchance(before: string, after: string): DiffResult {
  const a = listMap(parsePerchance(before).nodes);
  const b = listMap(parsePerchance(after).nodes);
  const addedLists: string[] = [];
  const removedLists: string[] = [];
  const changedLists: DiffResult['changedLists'] = [];

  for (const key of b.keys()) {
    if (!a.has(key)) addedLists.push(key);
  }
  for (const key of a.keys()) {
    if (!b.has(key)) { removedLists.push(key); continue; }
    const beforeItems = a.get(key)!;
    const afterItems = b.get(key)!;
    const addedItems = afterItems.filter(x => !beforeItems.includes(x));
    const removedItems = beforeItems.filter(x => !afterItems.includes(x));
    const oddsChanges: DiffResult['changedLists'][number]['oddsChanges'] = [];
    const stripOdds = (s: string) => s.replace(/\s*\^\s*(\d*\.?\d+|\[[^\]]*\])\s*$/, '').trim();
    const oddsOf = (s: string) => s.match(/\^\s*(\d*\.?\d+|\[[^\]]*\])\s*$/)?.[1] ?? '1';
    for (const bi of beforeItems) {
      const match = afterItems.find(ai => stripOdds(ai) === stripOdds(bi) && oddsOf(ai) !== oddsOf(bi));
      if (match) oddsChanges.push({ item: stripOdds(bi), before: oddsOf(bi), after: oddsOf(match) });
    }
    if (addedItems.length || removedItems.length || oddsChanges.length) {
      changedLists.push({ name: key, addedItems, removedItems, oddsChanges });
    }
  }

  const summary = `${addedLists.length} list(s) added, ${removedLists.length} removed, ${changedLists.length} changed`;
  return { addedLists, removedLists, changedLists, summary };
}
