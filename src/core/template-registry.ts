/**
 * Curated .perchance template registry shipped with the package.
 * Every template is validated by CI (lint + deterministic preview).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export interface TemplateEntry {
  name: string;
  file: string;
  category: string;
  description: string;
  tags: string[];
}

interface Manifest {
  version: string;
  templates: TemplateEntry[];
}

const TEMPLATES_DIR = fileURLToPath(new URL('../../templates/', import.meta.url));

function loadManifest(): Manifest {
  const raw = fs.readFileSync(path.join(TEMPLATES_DIR, 'manifest.json'), 'utf-8');
  return JSON.parse(raw) as Manifest;
}

export function listTemplatesRegistry(category?: string): TemplateEntry[] {
  const all = loadManifest().templates;
  return category ? all.filter(t => t.category === category) : all;
}

export function getTemplateEntry(name: string): TemplateEntry | undefined {
  return listTemplatesRegistry().find(t => t.name === name || t.file === name);
}

export function readTemplate(name: string): { entry: TemplateEntry; code: string } | undefined {
  const entry = getTemplateEntry(name);
  if (!entry) return undefined;
  return { entry, code: fs.readFileSync(path.join(TEMPLATES_DIR, entry.file), 'utf-8') };
}

export function initTemplate(name: string, targetDir: string, filename?: string): string {
  const tpl = readTemplate(name);
  if (!tpl) throw new Error(`Unknown template "${name}". Run "perchance-gen templates" to list available templates.`);
  fs.mkdirSync(targetDir, { recursive: true });
  const out = path.join(targetDir, filename || tpl.entry.file);
  fs.writeFileSync(out, tpl.code, 'utf-8');
  return out;
}
