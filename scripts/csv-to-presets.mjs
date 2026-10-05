#!/usr/bin/env node
// Converts a bulk-import CSV into Preset files (*.lfpreset.json, ADR 0002).
//
// CSV shape: a header row of `Name` followed by CC numbers, then one row per Preset holding the raw value
// sent on each CC; values are normalised the way the editor stores them. Preset params the CSV leaves out take their map defaults. Columns for CCs that aren't
// preset-scoped in the MIDI map are skipped with a warning.
//
// Usage: npm run csv-to-presets -- <input.csv> [outDir] [--force]

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
globalThis.__APP_VERSION__ = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const { module: map } = await runnerImport(join(root, 'src/midi/map.ts'));
const { module: schema } = await runnerImport(join(root, 'src/model/schema.ts'));

const args = process.argv.slice(2);
const force = args.includes('--force');
const [input, outDir = '.'] = args.filter((a) => a !== '--force');
if (!input) {
  console.error('Usage: npm run csv-to-presets -- <input.csv> [outDir] [--force]');
  process.exit(2);
}

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, CRLF, and Excel's BOM. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[++i];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (row.push(field), (field = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows.filter((r) => r.some((f) => f.trim()));
}

const [header, ...rows] = parseCsv(readFileSync(input, 'utf8').replace(/^﻿/, ''));
if (!header || header[0].trim().toLowerCase() !== 'name') {
  console.error('First column of the header must be "Name"');
  process.exit(1);
}

// Column index → preset param, or null for a column to skip.
const columns = header.slice(1).map((cell) => {
  const cc = Number(cell.trim());
  const param = Number.isInteger(cc) ? map.paramByCc(cc) : undefined;
  if (param?.scope === 'preset') return param;
  console.warn(`Skipping column ${cell.trim()}: ${param ? `${param.id} is not saved in a Preset` : 'not a known CC'}`);
  return null;
});

const presetParams = Object.values(map.PARAMS).filter((p) => p.scope === 'preset');
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'preset';

mkdirSync(outDir, { recursive: true });
let failed = 0;
for (const [line, row] of rows.entries()) {
  const where = `Row ${line + 2}`;
  const name = schema.presetName(row[0] ?? '');
  if (!name) {
    console.error(`${where}: missing name, skipped`);
    failed++;
    continue;
  }
  const params = Object.fromEntries(presetParams.map((p) => [p.id, p.default]));
  const errors = [];
  columns.forEach((param, i) => {
    const cell = (row[i + 1] ?? '').trim();
    if (!param || cell === '') return;
    const value = Number(cell);
    if (!Number.isInteger(value) || value < 0 || value > 127) errors.push(`${param.id} ${JSON.stringify(cell)} is not 0–127`);
    // Normalise as the pedal decodes (switches ≥1 → 127, toggle 0 → 1), so the app loads it without warnings.
    else params[param.id] = map.clampToParam(param, value);
  });
  if (errors.length) {
    console.error(`${where} (${name}): ${errors.join('; ')}, skipped`);
    failed++;
    continue;
  }
  const now = new Date().toISOString();
  const file = join(outDir, `${slug(name)}.lfpreset.json`);
  if (existsSync(file) && !force) {
    console.error(`${where} (${name}): ${file} exists, skipped (use --force to overwrite)`);
    failed++;
    continue;
  }
  writeFileSync(file, schema.serializePreset({ id: randomUUID(), name, notes: '', createdAt: now, modifiedAt: now, params }));
  console.log(`${name} → ${resolve(file)}`);
}
process.exit(failed ? 1 : 0);
