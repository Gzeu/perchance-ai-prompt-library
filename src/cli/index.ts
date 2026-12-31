#!/usr/bin/env node
/** Perchance AI Toolkit CLI — perchance-gen */
import { Command } from 'commander';
import fs from 'fs';
import { createGeneratorWorkflow } from '../agent/workflows/create-generator.js';
import { exportGenerator, previewRolls, analyzeRolls, packGenerator } from '../core/exporter.js';
import { validatePerchance } from '../core/validator.js';
import { lintPerchance, formatPerchance, diffPerchance } from '../core/perchance-parser.js';
import { checkAllPerchance } from '../core/check-all.js';
import { listTemplatesRegistry, readTemplate, initTemplate } from '../core/template-registry.js';

const program = new Command();

program
  .name('perchance-gen')
  .description('🎲 Perchance.ai Generator Toolkit — build, check, lint, test and preview .perchance generators locally')
  .version('8.2.0');

function handleError(error: unknown, context: string): void {
  console.error(`\n❌ Error in ${context}:`);
  if (error instanceof Error) {
    console.error(`   ${error.message}`);
    if (/ENOENT|file not found/i.test(error.message)) {
      console.error('\n💡 Solution: check the file path and try an absolute path.');
    }
  } else {
    console.error('   Unknown error occurred');
  }
  console.error('\n📚 For help, run: perchance-gen --help');
  // eslint-disable-next-line no-process-exit
  process.exit(1);
}

function readFile(file: string): string {
  return fs.readFileSync(file, 'utf-8');
}

// CREATE
program
  .command('create <topic>')
  .description('Create a .perchance generator from local word banks')
  .option('-c, --category <category>', 'Category: names|characters|scenes|items|dialogue|images|loot|quests|custom', 'custom')
  .option('-s, --style <style>', 'Style: simple|weighted|nested|complex', 'nested')
  .option('-n, --count <number>', 'Items per list', '15')
  .option('-o, --output <dir>', 'Output directory', './output')
  .option('--clipboard', 'Copy to clipboard')
  .option('--run', 'Run on perchance.org after generating (requires Playwright)')
  .action(async (topic, opts) => {
    try {
      console.log(`\n🎲 Generating: "${topic}"\n`);
      const result = await createGeneratorWorkflow(topic, {
        category: opts.category,
        style: opts.style,
        itemCount: parseInt(opts.count),
      });
      await exportGenerator(result.code, {
        filename: result.filename,
        outputDir: opts.output,
        clipboard: opts.clipboard,
      });
      console.log('\n✅ Generator created!');
      console.log(`📁 Saved to: ${opts.output}/${result.filename}`);
      console.log('\n🎯 Preview rolls:');
      result.previewRolls?.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
      console.log('\n🌐 Paste at: https://perchance.org/minimal#edit');
      if (opts.run) {
        console.log('\n🚀 Running on perchance.org...');
        const { runOnPerchance } = await import('../playwright/roller.js');
        const run = await runOnPerchance({ code: result.code, rolls: 10 });
        console.log('\n🎲 Live results:');
        run.results.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
      }
    } catch (error) {
      handleError(error, 'create command');
    }
  });

// PREVIEW (with optional deterministic seed)
program
  .command('preview <file>')
  .description('Preview rolls from a .perchance file (supports weighted odds, {a|b} and --seed)')
  .option('-n, --count <number>', 'Number of rolls', '10')
  .option('--seed <number>', 'Deterministic PRNG seed')
  .action((file, opts) => {
    try {
      const results = previewRolls(readFile(file), parseInt(opts.count), {
        seed: opts.seed === undefined ? undefined : Number(opts.seed),
      });
      console.log(`\n🎲 Preview (${results.length} rolls${opts.seed !== undefined ? `, seed ${opts.seed}` : ''}):`);
      results.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
    } catch (error) {
      handleError(error, 'preview command');
    }
  });

// VALIDATE (legacy alias)
program
  .command('validate <file>')
  .description('Validate .perchance syntax (legacy alias for "check")')
  .action((file) => {
    try {
      const result = validatePerchance(readFile(file));
      console.log(`\n${result.valid ? '✅ Valid' : '❌ Invalid'}`);
      result.errors.forEach(e => console.log(`  Error line ${e.line}: ${e.message}`));
      result.warnings.forEach(w => console.log(`  Warning line ${w.line}: ${w.message}`));
      console.log(`\nStats: ${result.stats.listCount} lists, ${result.stats.totalItems} items`);
      process.exitCode = result.valid ? 0 : 1;
    } catch (error) {
      handleError(error, 'validate command');
    }
  });

// CHECK / LINT — real syntax linter with machine-readable output
program
  .command('check <file>')
  .alias('lint')
  .description('Lint .perchance syntax with stable diagnostic codes (CI-ready)')
  .option('--json', 'Output JSON')
  .option('--strict', 'Treat warnings as failures')
  .option('--max-warnings <number>', 'Maximum allowed warnings')
  .action((file, opts) => {
    try {
      const result = lintPerchance(readFile(file), {
        strict: Boolean(opts.strict),
        maxWarnings: opts.maxWarnings === undefined ? undefined : Number(opts.maxWarnings),
      });
      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`\n${result.valid ? '✅ No lint errors' : '❌ Lint failed'}`);
        for (const d of result.diagnostics) {
          console.log(`  ${d.severity.toUpperCase().padEnd(7)} ${d.code}  ${file}:${d.line}:${d.column}  ${d.message}`);
          if (d.hint) console.log(`           ↳ ${d.hint}`);
        }
        console.log(`\n${result.stats.listCount} lists, ${result.stats.totalItems} items, ` +
          `${result.errors.length} error(s), ${result.warnings.length} warning(s)`);
      }
      if (!result.valid) process.exitCode = 1;
    } catch (error) {
      handleError(error, 'check command');
    }
  });

// CHECK-ALL — batch lint/format gate for CI and the GitHub Action
program
  .command('check-all [target]')
  .description('Lint every .perchance file in a file or directory (CI-ready)')
  .option('--json', 'Output JSON')
  .option('--strict', 'Treat warnings as failures')
  .option('--format', 'Also check that files are formatted')
  .option('--max-warnings <number>', 'Maximum allowed warnings per file')
  .action((target = '.', opts) => {
    try {
      const result = checkAllPerchance(target, {
        strict: Boolean(opts.strict),
        format: Boolean(opts.format),
        maxWarnings: opts.maxWarnings === undefined ? undefined : Number(opts.maxWarnings),
      });
      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        for (const f of result.files) {
          for (const d of f.diagnostics) {
            console.log(`${d.severity.toUpperCase().padEnd(7)} ${d.code}  ${f.file}:${d.line}:${d.column}  ${d.message}`);
          }
          if (opts.format && !f.formatted) console.log(`FORMAT  ${f.file} needs formatting`);
        }
        console.log(`${result.ok ? '✅' : '❌'} ${result.summary.files} file(s), ` +
          `${result.summary.errors} error(s), ${result.summary.warnings} warning(s), ` +
          `${result.summary.unformatted} unformatted`);
      }
      if (!result.ok) process.exitCode = 1;
    } catch (error) {
      handleError(error, 'check-all command');
    }
  });

// FMT — deterministic formatter
program
  .command('fmt <file>')
  .description('Normalize indentation, line endings and trailing whitespace')
  .option('--write', 'Write the formatted file in place')
  .option('--check', 'Exit 1 if formatting changes are needed')
  .option('--indent <number>', 'Spaces per indent level', '2')
  .action((file, opts) => {
    try {
      const code = readFile(file);
      const result = formatPerchance(code, { indent: Number(opts.indent) });
      if (opts.check) {
        console.log(result.changed ? `❌ ${file} needs formatting` : `✅ ${file} is formatted`);
        if (result.changed) process.exitCode = 1;
        return;
      }
      if (opts.write) {
        if (result.changed) fs.writeFileSync(file, result.code, 'utf-8');
        console.log(`${result.changed ? '✅ Formatted' : '✅ Already formatted'} ${file} (${result.fixes} fix(es))`);
      } else {
        process.stdout.write(result.code);
      }
    } catch (error) {
      handleError(error, 'fmt command');
    }
  });

// DIFF — compare two .perchance generators
program
  .command('diff <before> <after>')
  .description('Compare lists, items and odds between two .perchance files')
  .option('--json', 'Output JSON')
  .action((before, after, opts) => {
    try {
      const result = diffPerchance(readFile(before), readFile(after));
      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`\n${result.summary}`);
        result.addedLists.forEach(l => console.log(`  + list ${l}`));
        result.removedLists.forEach(l => console.log(`  - list ${l}`));
        for (const c of result.changedLists) {
          console.log(`  ~ ${c.name}: +${c.addedItems.length} -${c.removedItems.length}, ${c.oddsChanges.length} odds change(s)`);
          c.addedItems.forEach(i => console.log(`      + ${i}`));
          c.removedItems.forEach(i => console.log(`      - ${i}`));
          c.oddsChanges.forEach(o => console.log(`      ^ ${o.item}: ${o.before} → ${o.after}`));
        }
      }
    } catch (error) {
      handleError(error, 'diff command');
    }
  });

// TEST — deterministic roll health check
program
  .command('test <file>')
  .description('Run deterministic roll checks (unresolved refs, empty outputs, NaN/undefined)')
  .option('--seed <number>', 'Deterministic PRNG seed', '42')
  .option('-n, --rolls <number>', 'Number of rolls', '100')
  .option('--json', 'Output JSON')
  .action((file, opts) => {
    try {
      const result = analyzeRolls(readFile(file), {
        seed: Number(opts.seed),
        rolls: Number(opts.rolls),
      });
      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`\n${result.passed ? '✅ Roll test passed' : '❌ Roll test failed'} (seed ${result.seed}, ${result.rolls} rolls)`);
        console.log(`Unique outputs: ${result.uniqueCount} | empty: ${result.emptyCount} | unresolved: ${result.placeholderCount} | suspicious: ${result.suspiciousCount}`);
        result.samples.slice(0, 5).forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
      }
      if (!result.passed) process.exitCode = 1;
    } catch (error) {
      handleError(error, 'test command');
    }
  });

// PACK — offline HTML bundle
program
  .command('pack <file>')
  .description('Export a self-contained HTML preview file (no server, no CDN)')
  .option('-o, --output <file>', 'Output HTML path')
  .action((file, opts) => {
    try {
      const html = packGenerator(readFile(file));
      const out = opts.output || file.replace(/\.perchance$/i, '') + '.html';
      fs.writeFileSync(out, html, 'utf-8');
      console.log(`\n✅ Packed offline preview: ${out}`);
    } catch (error) {
      handleError(error, 'pack command');
    }
  });

// TEMPLATES & INIT
program
  .command('templates')
  .description('List curated .perchance templates bundled with the toolkit')
  .option('-c, --category <category>', 'Filter by category')
  .option('--json', 'Output JSON')
  .action((opts) => {
    const list = listTemplatesRegistry(opts.category);
    if (opts.json) console.log(JSON.stringify(list, null, 2));
    else {
      console.log(`\n📚 ${list.length} bundled templates:\n`);
      list.forEach(t => console.log(`  ${t.name.padEnd(22)} ${t.category.padEnd(12)} ${t.description}`));
    }
  });

program
  .command('init <dir>')
  .description('Scaffold a generator from a curated template')
  .option('-f, --from <template>', 'Template name (see "templates")', 'minimal-starter')
  .option('--name <file>', 'Output filename')
  .action((dir, opts) => {
    try {
      const out = initTemplate(opts.from, dir, opts.name);
      const tpl = readTemplate(opts.from);
      console.log(`\n✅ Created ${out}`);
      if (tpl) {
        const lint = lintPerchance(tpl.code);
        console.log(`   Template "${tpl.entry.description}" — ${lint.stats.listCount} lists, ${lint.stats.totalItems} items`);
      }
    } catch (error) {
      handleError(error, 'init command');
    }
  });

// RUN (Playwright)
program
  .command('run <file>')
  .description('Run .perchance file on perchance.org via Playwright')
  .option('-n, --rolls <number>', 'Number of rolls', '10')
  .option('--screenshot', 'Save screenshot')
  .action(async (file, opts) => {
    try {
      const code = readFile(file);
      console.log('\n🚀 Running on perchance.org...');
      const { runOnPerchance } = await import('../playwright/roller.js');
      const result = await runOnPerchance({
        code, rolls: parseInt(opts.rolls), screenshot: opts.screenshot
      });
      if (result.error) {
        console.error(`\n❌ Error: ${result.error}`);
        return;
      }
      console.log(`\n🎲 Results (${result.results.length}):`);
      result.results.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
    } catch (error) {
      handleError(error, 'run command');
    }
  });

// SCRAPE
program
  .command('scrape <url>')
  .description('Scrape a public perchance.org generator (jsdom-first)')
  .option('-o, --output <dir>', 'Output directory', './output/cloned')
  .action(async (url, _opts) => {
    try {
      console.log(`\n🔍 Scraping: ${url}`);
      const { scrapeAndCloneWorkflow } = await import('../agent/workflows/scrape-and-clone.js');
      const result = await scrapeAndCloneWorkflow(url);
      console.log(`\n✅ Scraped! Saved to: ${result.savedTo}`);
      console.log('\n🎲 Preview:');
      result.preview.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
    } catch (error) {
      handleError(error, 'scrape command');
    }
  });

// UI
program
  .command('ui')
  .description('Launch local web UI for scraping perchance.org generators')
  .option('-p, --port <number>', 'Port to listen on', '3000')
  .action(async (opts) => {
    const { createUiServer } = await import('../ui/server.js');
    await createUiServer(parseInt(opts.port, 10));
  });

process.on('unhandledRejection', (error) => {
  handleError(error, 'unhandled promise rejection');
});

const mainPath = fs.realpathSync(process.argv[1]);
if (import.meta.url === `file://${mainPath}`) {
  program.parseAsync(process.argv);
}
