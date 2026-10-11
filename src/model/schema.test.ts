import { describe, expect, it } from 'vitest';
import { defaultWorkingState } from './state';
import { parseLibraryFile, parsePreset, serializeBundle, serializePreset, type Preset } from './schema';

const shimmer: Preset = {
  id: '6f1c2d3e-0000-4000-8000-000000000001',
  name: 'Shimmer Tape',
  notes: 'Big wash',
  createdAt: '2026-10-01T10:00:00.000Z',
  modifiedAt: '2026-10-02T11:30:00.000Z',
  params: { ...defaultWorkingState(), lModify: 90, routing: 2, lSwap: 127, rSubdivision: 3 },
};

describe('serializePreset', () => {
  it('writes the envelope first, then every preset param and nothing global or performance', () => {
    const text = serializePreset(shimmer);
    const file = JSON.parse(text);

    expect(Object.keys(file)).toEqual([
      'format',
      'schemaVersion',
      'appVersion',
      'id',
      'name',
      'notes',
      'createdAt',
      'modifiedAt',
      'params',
    ]);
    expect(file.format).toBe('lost-found-preset');
    expect(file.schemaVersion).toBe(3);
    expect(typeof file.appVersion).toBe('string');
    expect(Object.keys(file.params).slice(0, 5)).toEqual(['lTime', 'mix', 'rTime', 'lModify', 'rModify']);
    expect(file.params).toMatchObject({ lModify: 90, routing: 2, lSwap: 127, rSubdivision: 3, clockListen: 0 });
    for (const excluded of [
      'lHold',
      'rHold',
      'ramping',
      'tap',
      'expression',
      'dryKill',
      'factoryReset',
      'randomBoth',
    ]) {
      expect(file.params, excluded).not.toHaveProperty(excluded);
    }
  });

  it('is 2-space JSON with a trailing newline, so an unchanged Preset writes an identical file', () => {
    const text = serializePreset(shimmer);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).toContain('\n  "format": "lost-found-preset",\n');
    expect(serializePreset(shimmer)).toBe(text);
  });
});

describe('parsePreset', () => {
  it('reads back what serializePreset wrote, without warnings', () => {
    expect(parsePreset(serializePreset(shimmer))).toEqual({ ok: true, preset: shimmer, warnings: [] });
  });
});

describe('parsePreset migrates older files', () => {
  /** A schemaVersion 1 file: it predates Resonator Type. */
  const v1File = () => {
    const file = JSON.parse(serializePreset(shimmer));
    delete file.params.lResonatorType;
    delete file.params.rResonatorType;
    return { ...file, schemaVersion: 1 };
  };

  /** A schemaVersion 2 file: one Resonator Type, sent on CC 33, under its old ID. */
  const v2File = (resonatorType: number) => {
    const file = v1File();
    return { ...file, schemaVersion: 2, params: { ...file.params, resonatorType } };
  };

  it('gives a v1 file Resonator Type Clean on each Channel, without a warning, and saves it as schemaVersion 3', () => {
    const result = parsePreset(JSON.stringify(v1File()));
    if (!result.ok) throw new Error(result.error);

    expect(result.preset.params).toMatchObject({ lResonatorType: 2, rResonatorType: 2 });
    expect(result.warnings).toEqual([]);
    expect(JSON.parse(serializePreset(result.preset)).schemaVersion).toBe(3);
  });

  it('keeps a v2 file’s Resonator Type as the Right Channel’s (CC 33) and gives the Left Channel Clean, without a warning', () => {
    const result = parsePreset(JSON.stringify(v2File(3)));
    if (!result.ok) throw new Error(result.error);

    expect(result.preset.params).toMatchObject({ lResonatorType: 2, rResonatorType: 3 });
    expect(result.preset.params).not.toHaveProperty('resonatorType');
    expect(result.warnings).toEqual([]);
  });

  it('warns about a v2 file missing its Resonator Type, as for any missing param', () => {
    const result = parsePreset(JSON.stringify({ ...v1File(), schemaVersion: 2 }));
    if (!result.ok) throw new Error(result.error);

    expect(result.preset.params).toMatchObject({ lResonatorType: 2, rResonatorType: 2 });
    expect(result.warnings).toEqual(['rResonatorType missing: set to 2']);
  });

  it('migrates each older Preset inside an older Bundle', () => {
    const bundle = {
      ...JSON.parse(serializeBundle('Old', [], '2026-10-07T09:00:00.000Z')),
      schemaVersion: 2,
      presets: [v1File(), v2File(1)],
    };
    const result = parseLibraryFile(JSON.stringify(bundle));
    if (!result.ok) throw new Error(result.error);

    expect(result.presets.map((p) => [p.params.lResonatorType, p.params.rResonatorType])).toEqual([
      [2, 2],
      [2, 1],
    ]);
    expect(result.problems).toEqual([]);
  });
});

describe('parsePreset rejects', () => {
  const valid = () => JSON.parse(serializePreset(shimmer));
  const parse = (file: unknown) => parsePreset(JSON.stringify(file));

  it.each([
    ['broken JSON', '{"format": "lost-found-preset",'],
    ['a JSON value that is not an object', '[1, 2]'],
  ])('%s', (_, text) => {
    expect(parsePreset(text)).toEqual({ ok: false, error: 'Not a Preset file' });
  });

  it('a file whose format is not a Preset, whatever its extension', () => {
    expect(parse({ ...valid(), format: 'lost-found-bundle' })).toEqual({ ok: false, error: 'Not a Preset file' });
    expect(parse({ ...valid(), format: undefined })).toEqual({ ok: false, error: 'Not a Preset file' });
  });

  it.each(['id', 'name', 'schemaVersion'])('a file missing its %s', (field) => {
    expect(parse({ ...valid(), [field]: undefined })).toEqual({ ok: false, error: `Missing ${field}` });
  });

  it.each([0, 1.5, '1'])('a schemaVersion of %j', (schemaVersion) => {
    expect(parse({ ...valid(), schemaVersion })).toEqual({ ok: false, error: 'Missing schemaVersion' });
  });

  it('a blank name', () => {
    expect(parse({ ...valid(), name: '   ' })).toEqual({ ok: false, error: 'Missing name' });
  });

  it('a file made by a newer version, rather than loading it best-effort', () => {
    expect(parse({ ...valid(), schemaVersion: 4 })).toEqual({
      ok: false,
      error: 'Made by a newer version of the editor, please update',
    });
  });
});

describe('parsePreset normalises params the way the pedal decodes them, and reports each change', () => {
  const parseParams = (params: Record<string, unknown>) => {
    const file = JSON.parse(serializePreset(shimmer));
    const result = parsePreset(JSON.stringify({ ...file, params: { ...file.params, ...params } }));
    if (!result.ok) throw new Error(result.error);
    return result;
  };

  it('gives missing params their map default', () => {
    const file = JSON.parse(serializePreset(shimmer));
    delete file.params.mix;
    delete file.params.bank;
    const result = parsePreset(JSON.stringify(file));
    if (!result.ok) throw new Error(result.error);
    expect(result.preset.params.mix).toBe(64);
    expect(result.preset.params.bank).toBe(0);
    expect(result.warnings).toEqual(['mix missing: set to 64', 'bank missing: set to 0']);
  });

  it('drops unknown params, including global and performance ones', () => {
    const result = parseParams({ sparkle: 3, dryKill: 127 });
    expect(result.preset.params).not.toHaveProperty('sparkle');
    expect(result.preset.params).not.toHaveProperty('dryKill');
    expect(result.warnings).toEqual(['Unknown param sparkle dropped', 'Unknown param dryKill dropped']);
  });

  it('reads toggles ≤1 as 1 and ≥3 as 3, switches ≥1 as 127, and clamps continuous values to 0–127', () => {
    const result = parseParams({ lModeToggle: 0, rModeToggle: 9, lSwap: 1, mix: 200, blend: -4, lTime: 33.6 });
    expect(result.preset.params).toMatchObject({
      lModeToggle: 1,
      rModeToggle: 3,
      lSwap: 127,
      mix: 127,
      blend: 0,
      lTime: 34,
    });
    expect(result.warnings).toEqual([
      'lTime 33.6: set to 34',
      'mix 200: set to 127',
      'lModeToggle 0: set to 1',
      'rModeToggle 9: set to 3',
      'lSwap 1: set to 127',
      'blend -4: set to 0',
    ]);
  });

  it('replaces non-numbers with the default', () => {
    const result = parseParams({ rModify: '90', routing: null });
    expect(result.preset.params).toMatchObject({ rModify: 64, routing: 1 });
    expect(result.warnings).toEqual(['rModify "90": set to 64', 'routing null: set to 1']);
  });

  it('shortens a name longer than 64 characters', () => {
    const file = { ...JSON.parse(serializePreset(shimmer)), name: 'x'.repeat(70) };
    const result = parsePreset(JSON.stringify(file));
    if (!result.ok) throw new Error(result.error);
    expect(result.preset.name).toBe('x'.repeat(64));
    expect(result.warnings).toEqual(['Name longer than 64 characters: shortened']);
  });

  it('defaults missing notes and dates', () => {
    const file = JSON.parse(serializePreset(shimmer));
    delete file.notes;
    delete file.createdAt;
    const result = parsePreset(JSON.stringify(file));
    if (!result.ok) throw new Error(result.error);
    expect(result.preset.notes).toBe('');
    expect(result.preset.createdAt).toBe('1970-01-01T00:00:00.000Z');
  });
});

describe('Bundles', () => {
  const tape: Preset = { ...shimmer, id: '6f1c2d3e-0000-4000-8000-000000000002', name: 'Tape', notes: '' };

  it('writes the envelope first, then each Preset as a full Preset object keeping its id', () => {
    const file = JSON.parse(serializeBundle('My Presets', [shimmer, tape], '2026-10-07T09:00:00.000Z'));

    expect(Object.keys(file)).toEqual(['format', 'schemaVersion', 'appVersion', 'name', 'exportedAt', 'presets']);
    expect(file).toMatchObject({ format: 'lost-found-bundle', schemaVersion: 3, name: 'My Presets' });
    expect(file.exportedAt).toBe('2026-10-07T09:00:00.000Z');
    expect(file.presets).toEqual([JSON.parse(serializePreset(shimmer)), JSON.parse(serializePreset(tape))]);
    expect(file).not.toHaveProperty('id');
  });

  it('reads back every Preset in a Bundle, without problems', () => {
    expect(parseLibraryFile(serializeBundle('My Presets', [shimmer, tape], '2026-10-07T09:00:00.000Z'))).toEqual({
      ok: true,
      presets: [shimmer, tape],
      problems: [],
    });
  });

  it('reads a single Preset file as one Preset', () => {
    expect(parseLibraryFile(serializePreset(shimmer))).toEqual({ ok: true, presets: [shimmer], problems: [] });
  });

  it('skips a broken Preset inside a Bundle and reports it and any warnings by name or position', () => {
    const file = JSON.parse(serializeBundle('My Presets', [shimmer, tape], '2026-10-07T09:00:00.000Z'));
    delete file.presets[0].params.mix;
    file.presets[1].id = '';
    file.presets.push('nope');

    expect(parseLibraryFile(JSON.stringify(file))).toEqual({
      ok: true,
      presets: [shimmer],
      problems: ['Shimmer Tape: mix missing: set to 64', 'Preset 2: Missing id', 'Preset 3: Not a Preset file'],
    });
  });

  it.each([
    ['broken JSON', '{', 'Not a Preset or Bundle file'],
    ['another format', JSON.stringify({ format: 'something-else' }), 'Not a Preset or Bundle file'],
    ['a Bundle with no presets list', JSON.stringify({ format: 'lost-found-bundle', schemaVersion: 1 }), 'Missing presets'],
    [
      'a Bundle made by a newer version',
      JSON.stringify({ format: 'lost-found-bundle', schemaVersion: 4, presets: [] }),
      'Made by a newer version of the editor, please update',
    ],
    ['a broken Preset file', JSON.stringify({ format: 'lost-found-preset', schemaVersion: 1 }), 'Missing id'],
  ])('rejects %s', (_, text, error) => {
    expect(parseLibraryFile(text)).toEqual({ ok: false, error });
  });
});
