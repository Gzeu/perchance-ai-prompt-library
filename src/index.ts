// src/index.ts — Perchance AI Toolkit public API

export { validatePerchance } from './core/validator.js';
export {
  parsePerchance, lintPerchance, formatPerchance, diffPerchance,
  type Diagnostic, type PerchanceNode, type PerchanceStats,
  type ParseResult, type LintResult, type FormatResult, type DiffResult,
} from './core/perchance-parser.js';
export { previewRolls, analyzeRolls, exportGenerator, packGenerator } from './core/exporter.js';
export { checkAllPerchance, type CheckAllOptions, type CheckAllResult, type FileCheckResult } from './core/check-all.js';
export { listTemplatesRegistry, getTemplateEntry, readTemplate, initTemplate } from './core/template-registry.js';
export type * from './types/perchance.js';

// Scraping API — lightweight jsdom-based generator scraping
export {
  scrapeGenerator,
  scrapeGeneratorWithJsdom,
  scrapeGeneratorWithPlaywright,
  scrapeMultiple,
  type ScrapedGenerator,
} from './playwright/scraper.js';
export {
  fetchHtml,
  parseHtml,
  fetchAndParseHtml,
  fetchPerchanceGeneratorHtml,
  fetchAndParsePerchanceGenerator,
  extractGeneratorNameFromUrl,
  extractGeneratorFromDocument,
  extractDescriptionFromDocument,
} from './utils/html-scraper.js';

// Perchance-native generation (no external AI)
export { TemplateLibrary, improveGeneratorLocally } from './agent/template-library.js';

export const VERSION = '8.2.0';
