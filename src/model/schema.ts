import { PARAMS, clampToParam, type PresetParamId } from '../midi/map';
import type { WorkingState } from './state';

// The Preset file format (ADR 0002, SPEC.md §5.6): a small envelope and a flat map of raw preset-scoped params.

export const PRESET_FORMAT = 'lost-found-preset';

/** Bump with a migration whenever a param ID is renamed or what a value means changes (ADR 0002). */
export const SCHEMA_VERSION = 1;

export type Preset = {
  /** The Preset's identity: survives Rename; New, Save As and Duplicate make a new one. */
  id: string;
  name: string;
  notes: string;
  createdAt: string;
  modifiedAt: string;
  params: WorkingState;
};

export type ParseResult = { ok: true; preset: Preset; warnings: string[] } | { ok: false; error: string };

/** The params a Preset holds, in `PARAMS` order. */
const PRESET_PARAMS = Object.values(PARAMS).filter((p) => p.scope === 'preset');

/** 2-space JSON, envelope first, params in `PARAMS` order, trailing newline: an unchanged Preset writes an identical file. */
export function serializePreset(preset: Preset): string {
  const file = {
    format: PRESET_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    appVersion: __APP_VERSION__,
    id: preset.id,
    name: preset.name,
    notes: preset.notes,
    createdAt: preset.createdAt,
    modifiedAt: preset.modifiedAt,
    params: Object.fromEntries(PRESET_PARAMS.map((p) => [p.id, preset.params[p.id as PresetParamId]])),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** A Preset name is trimmed, non-empty and at most this long; it need not be unique. */
export const MAX_NAME_LENGTH = 64;

/** The name as stored, or null if it is blank. */
export function presetName(input: string): string | null {
  const name = input.trim().slice(0, MAX_NAME_LENGTH).trim();
  return name || null;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Reads a Preset file. `format` decides what a file is; the extension is ignored. Newer schema versions are
 * refused, so an older editor can't silently drop fields on save (ADR 0002).
 */
export function parsePreset(text: string): ParseResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Not a Preset file' };
  }
  if (!isObject(file) || file.format !== PRESET_FORMAT) return { ok: false, error: 'Not a Preset file' };
  if (typeof file.id !== 'string' || !file.id) return { ok: false, error: 'Missing id' };
  const name = typeof file.name === 'string' ? presetName(file.name) : null;
  if (!name) return { ok: false, error: 'Missing name' };
  const { schemaVersion } = file;
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return { ok: false, error: 'Missing schemaVersion' };
  }
  if (schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'Made by a newer version of the editor, please update' };
  }
  const warnings: string[] = [];
  if ((file.name as string).trim().length > MAX_NAME_LENGTH) {
    warnings.push(`Name longer than ${MAX_NAME_LENGTH} characters: shortened`);
  }
  const params = readParams(isObject(file.params) ? file.params : {}, warnings);
  const date = (v: unknown) => (typeof v === 'string' ? v : new Date(0).toISOString());
  return {
    ok: true,
    preset: {
      id: file.id,
      name,
      notes: typeof file.notes === 'string' ? file.notes : '',
      createdAt: date(file.createdAt),
      modifiedAt: date(file.modifiedAt),
      params,
    },
    warnings,
  };
}

/**
 * Missing params take map defaults, unknown params are dropped, and values are normalised as the pedal
 * decodes them, then clamped. Every change is reported (SPEC.md §5.6).
 */
function readParams(raw: Record<string, unknown>, warnings: string[]): WorkingState {
  const params = {} as WorkingState;
  for (const p of PRESET_PARAMS) {
    const id = p.id as PresetParamId;
    const value = raw[id];
    if (value === undefined) {
      params[id] = p.default;
      warnings.push(`${id} missing: set to ${p.default}`);
      continue;
    }
    params[id] = typeof value === 'number' && Number.isFinite(value) ? clampToParam(p, value) : p.default;
    if (params[id] !== value) warnings.push(`${id} ${JSON.stringify(value)}: set to ${params[id]}`);
  }
  const known = new Set<string>(PRESET_PARAMS.map((p) => p.id));
  for (const id of Object.keys(raw)) if (!known.has(id)) warnings.push(`Unknown param ${id} dropped`);
  return params;
}
