import { beforeEach, describe, expect, it } from 'vitest';
import { createVirtualPedal, type VirtualPedal } from '../midi/transport/virtual';
import { parsePreset, serializePreset, type Preset } from '../model/schema';
import { defaultWorkingState } from '../model/state';
import { createEditorStore } from './editorStore';
import { createLibraryStore, isModified, type LibraryFolder } from './library';

/** A Library folder held in memory: file name → contents. */
function memoryFolder(files: Record<string, string> = {}) {
  const folder: LibraryFolder = {
    name: 'My Presets',
    list: async () => Object.keys(files),
    read: async (fileName) => files[fileName]!,
    write: async (fileName, text) => {
      files[fileName] = text;
    },
    remove: async (fileName) => {
      delete files[fileName];
    },
  };
  return { folder, files };
}

function preset(name: string, params: Partial<Preset['params']> = {}, id = `id-${name}`): Preset {
  return {
    id,
    name,
    notes: '',
    createdAt: '2026-10-01T10:00:00.000Z',
    modifiedAt: '2026-10-01T10:00:00.000Z',
    params: { ...defaultWorkingState(), ...params },
  };
}

/** The Preset stored in a file, as the editor would read it back. */
function presetIn(files: Record<string, string>, fileName: string): Preset {
  const result = parsePreset(files[fileName]!);
  if (!result.ok) throw new Error(result.error);
  return result.preset;
}

let virtualPedal: VirtualPedal;
let editor: ReturnType<typeof createEditorStore>;
let library: ReturnType<typeof createLibraryStore>;
let clock: number;
let ids: number;

function setup(folder: LibraryFolder) {
  library = createLibraryStore(editor, {
    pickFolder: async () => folder,
    now: () => new Date(clock++ * 60_000 + Date.UTC(2026, 9, 5)).toISOString(),
    newId: () => `new-${++ids}`,
  });
  return library.getState().pickFolder();
}

beforeEach(() => {
  virtualPedal = createVirtualPedal();
  editor = createEditorStore(virtualPedal);
  clock = 0;
  ids = 0;
});

describe('picking a Library folder', () => {
  it('lists its Presets by name and reports files it could not read', async () => {
    const { folder } = memoryFolder({
      'zed.lfpreset.json': serializePreset(preset('Zed')),
      'shimmer-tape.lfpreset.json': serializePreset(preset('Shimmer Tape')),
      'broken.lfpreset.json': '{ nope',
      'notes.txt': 'not json',
    });
    await setup(folder);

    const { folderName, presets, problems } = library.getState();
    expect(folderName).toBe('My Presets');
    expect(presets.map((p) => [p.preset.name, p.fileName])).toEqual([
      ['Shimmer Tape', 'shimmer-tape.lfpreset.json'],
      ['Zed', 'zed.lfpreset.json'],
    ]);
    expect(problems).toEqual(['broken.lfpreset.json: Not a Preset file']);
  });

  it('keeps the first of two files with the same id', async () => {
    const { folder } = memoryFolder({
      'a.lfpreset.json': serializePreset(preset('A', {}, 'same')),
      'b.lfpreset.json': serializePreset(preset('B', {}, 'same')),
    });
    await setup(folder);

    expect(library.getState().presets.map((p) => p.preset.name)).toEqual(['A']);
    expect(library.getState().problems).toEqual(['b.lfpreset.json: same id as a.lfpreset.json, skipped']);
  });

  it('stays as it was if the user cancels the picker', async () => {
    library = createLibraryStore(editor, { pickFolder: async () => null, now: () => '', newId: () => '' });
    await library.getState().pickFolder();
    expect(library.getState().folderName).toBeNull();
  });
});

/** What the editor shows for the Working State: its name, with "•" when modified. */
function workingLabel() {
  const { source } = library.getState();
  return `${source.name}${isModified(editor.getState().working, source) ? ' •' : ''}`;
}

describe('Save As', () => {
  it('writes the Working State as a new Preset file, which the Working State then belongs to', async () => {
    const { folder, files } = memoryFolder();
    await setup(folder);
    expect(workingLabel()).toBe('Untitled');
    editor.getState().setParam('lModify', 90);
    expect(workingLabel()).toBe('Untitled •');

    await library.getState().saveAs('  Shimmer Tape ');

    expect(Object.keys(files)).toEqual(['shimmer-tape.lfpreset.json']);
    expect(presetIn(files, 'shimmer-tape.lfpreset.json')).toEqual({
      id: 'new-1',
      name: 'Shimmer Tape',
      notes: '',
      createdAt: '2026-10-05T00:00:00.000Z',
      modifiedAt: '2026-10-05T00:00:00.000Z',
      params: { ...defaultWorkingState(), lModify: 90 },
    });
    expect(library.getState().presets.map((p) => p.preset.name)).toEqual(['Shimmer Tape']);
    expect(workingLabel()).toBe('Shimmer Tape');
  });

  it('numbers the file name when another file already has it', async () => {
    const { folder, files } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(preset('Shimmer Tape')) });
    await setup(folder);

    await library.getState().saveAs('Shimmer tape!');
    await library.getState().saveAs('shimmer TAPE');

    expect(Object.keys(files).sort()).toEqual([
      'shimmer-tape-2.lfpreset.json',
      'shimmer-tape-3.lfpreset.json',
      'shimmer-tape.lfpreset.json',
    ]);
  });

  it('refuses a blank name', async () => {
    const { folder, files } = memoryFolder();
    await setup(folder);
    await expect(library.getState().saveAs('   ')).rejects.toThrow('A Preset needs a name');
    expect(files).toEqual({});
  });
});

describe('the modified marker', () => {
  it('shows after an edit and clears when the edit is put back', async () => {
    await setup(memoryFolder().folder);
    await library.getState().saveAs('Shimmer Tape');
    editor.getState().setParam('mix', 100);
    expect(workingLabel()).toBe('Shimmer Tape •');
    editor.getState().setParam('mix', 64);
    expect(workingLabel()).toBe('Shimmer Tape');
  });

  it('ignores Global Settings and Performance Controls', async () => {
    await setup(memoryFolder().folder);
    editor.getState().setDryKill(true);
    editor.getState().setHold('L', true);
    editor.getState().setExpression(20);
    expect(workingLabel()).toBe('Untitled');
  });
});

describe('recalling a Preset', () => {
  it('makes it the Working State and sends it to the pedal', async () => {
    const shimmer = preset('Shimmer Tape', { lModify: 90, routing: 2, lSwap: 127, rFootswitch: 127 });
    const { folder } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);
    editor.getState().setParam('mix', 10);

    await library.getState().recall(shimmer.id);

    expect(editor.getState().working).toEqual(shimmer.params);
    expect(workingLabel()).toBe('Shimmer Tape');
    const pedal = virtualPedal.getSnapshot().state;
    expect(pedal).toMatchObject({ lModify: 90, routing: 2, lSwap: 127, rFootswitch: 127, mix: 64 });
    expect(editor.getState().syncStatus).toBe('inSync');
  });

  it('is Possibly Stale until its Send All has finished', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 99 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    editor.setState({ syncStatus: 'inSync' });

    const recalled = library.getState().recall(shimmer.id);
    expect(editor.getState().syncStatus).toBe('possiblyStale');
    await recalled;
    expect(editor.getState().syncStatus).toBe('inSync');
  });

  it('leaves the pedal Possibly Stale when the output is unplugged', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 99 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    editor.setState({ outputId: 'gone', syncStatus: 'inSync' });

    await library.getState().recall(shimmer.id);

    expect(editor.getState().working.mix).toBe(99);
    expect(editor.getState().syncStatus).toBe('possiblyStale');
  });
});

describe('New', () => {
  it('starts an Untitled Working State from the defaults and sends it', async () => {
    await setup(memoryFolder().folder);
    await library.getState().saveAs('Shimmer Tape');
    editor.getState().setParam('blend', 3);

    await library.getState().newWorkingState();

    expect(editor.getState().working).toEqual(defaultWorkingState());
    expect(workingLabel()).toBe('Untitled');
    expect(virtualPedal.getSnapshot().state.blend).toBe(defaultWorkingState().blend);
  });
});

describe('Save', () => {
  it('writes the Working State back to the Preset it came from, keeping its identity', async () => {
    const shimmer = { ...preset('Shimmer Tape'), notes: 'Big wash' };
    const { folder, files } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);
    await library.getState().recall(shimmer.id);
    editor.getState().setParam('glue', 100);

    expect(await library.getState().save()).toBe(true);

    expect(Object.keys(files)).toEqual(['shimmer-tape.lfpreset.json']);
    expect(presetIn(files, 'shimmer-tape.lfpreset.json')).toEqual({
      ...shimmer,
      modifiedAt: '2026-10-05T00:00:00.000Z',
      params: { ...shimmer.params, glue: 100 },
    });
    expect(library.getState().presets[0]!.preset.params.glue).toBe(100);
    expect(workingLabel()).toBe('Shimmer Tape');
  });

  it('asks for a name instead when the Working State has no Preset', async () => {
    const { folder, files } = memoryFolder();
    await setup(folder);
    editor.getState().setParam('glue', 100);

    expect(await library.getState().save()).toBe(false);
    expect(files).toEqual({});
    expect(workingLabel()).toBe('Untitled •');
  });
});

describe('Rename', () => {
  it('renames the Preset and its file, keeping its id', async () => {
    const shimmer = preset('Shimmer Tape');
    const { folder, files } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);
    await library.getState().recall(shimmer.id);

    await library.getState().rename(shimmer.id, 'Glass Choir');

    expect(Object.keys(files)).toEqual(['glass-choir.lfpreset.json']);
    expect(presetIn(files, 'glass-choir.lfpreset.json')).toEqual({
      ...shimmer,
      name: 'Glass Choir',
      modifiedAt: '2026-10-05T00:00:00.000Z',
    });
    expect(library.getState().presets.map((p) => [p.preset.name, p.fileName])).toEqual([
      ['Glass Choir', 'glass-choir.lfpreset.json'],
    ]);
    expect(workingLabel()).toBe('Glass Choir');
  });

  it('keeps the file name when the name still slugs the same', async () => {
    const shimmer = preset('Shimmer Tape');
    const { folder, files } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);

    await library.getState().rename(shimmer.id, 'Shimmer tape');

    expect(Object.keys(files)).toEqual(['shimmer-tape.lfpreset.json']);
    expect(presetIn(files, 'shimmer-tape.lfpreset.json').name).toBe('Shimmer tape');
  });

  it('keeps a file whose name differs only in case, as on a case-insensitive disk it is the same file', async () => {
    const shimmer = preset('Shimmer Tape');
    const { folder, files } = memoryFolder({ 'Shimmer-Tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);

    await library.getState().rename(shimmer.id, 'Shimmer tape');

    expect(Object.keys(files)).toEqual(['Shimmer-Tape.lfpreset.json']);
    expect(presetIn(files, 'Shimmer-Tape.lfpreset.json').name).toBe('Shimmer tape');
  });
});

describe('Duplicate', () => {
  it('writes a copy as a new Preset and leaves the Working State alone', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    const { folder, files } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);
    await library.getState().recall(shimmer.id);

    await library.getState().duplicate(shimmer.id);

    expect(presetIn(files, 'shimmer-tape-copy.lfpreset.json')).toEqual({
      ...shimmer,
      id: 'new-1',
      name: 'Shimmer Tape copy',
      createdAt: '2026-10-05T00:00:00.000Z',
      modifiedAt: '2026-10-05T00:00:00.000Z',
    });
    expect(library.getState().presets.map((p) => p.preset.name)).toEqual(['Shimmer Tape', 'Shimmer Tape copy']);
    expect(library.getState().source.presetId).toBe(shimmer.id);
  });
});

describe('Delete', () => {
  it('removes the Preset file; a Working State recalled from it keeps going without a Preset', async () => {
    const shimmer = preset('Shimmer Tape');
    const { folder, files } = memoryFolder({ 'shimmer-tape.lfpreset.json': serializePreset(shimmer) });
    await setup(folder);
    await library.getState().recall(shimmer.id);

    await library.getState().deletePreset(shimmer.id);

    expect(files).toEqual({});
    expect(library.getState().presets).toEqual([]);
    expect(library.getState().source.presetId).toBeNull();
    expect(workingLabel()).toBe('Shimmer Tape');
    expect(await library.getState().save()).toBe(false);
  });
});

describe('Slots', () => {
  it('stores the Working State linked to the Preset it came from', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);

    expect(await library.getState().storeSlot(9)).toBe(true);

    expect(editor.getState().slotMap[9]).toMatchObject({
      presetId: shimmer.id,
      name: 'Shimmer Tape',
      snapshot: shimmer.params,
    });
  });

  it('stores an Untitled Working State with no link', async () => {
    await setup(memoryFolder().folder);

    await library.getState().storeSlot(9);

    expect(editor.getState().slotMap[9]).toMatchObject({ name: 'Untitled' });
    expect(editor.getState().slotMap[9]).not.toHaveProperty('presetId');
  });

  it('recalling a known Slot makes the Working State belong to its Preset, unmodified', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);
    await library.getState().storeSlot(9);
    await library.getState().newWorkingState();

    library.getState().recallSlot(9);

    expect(library.getState().source).toEqual({ presetId: shimmer.id, name: 'Shimmer Tape', params: shimmer.params });
    expect(isModified(editor.getState().working, library.getState().source)).toBe(false);
    expect(editor.getState().syncStatus).toBe('inSync');
  });

  it('recalling a Slot whose Preset has changed since shows the Working State as modified from it', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);
    await library.getState().storeSlot(9);
    editor.getState().setParam('mix', 99);
    await library.getState().save();

    library.getState().recallSlot(9);

    expect(editor.getState().working.mix).toBe(20);
    expect(library.getState().source).toMatchObject({ presetId: shimmer.id, params: { mix: 99 } });
    expect(isModified(editor.getState().working, library.getState().source)).toBe(true);
  });

  it('recalling an unknown Slot leaves the Working State and its Preset alone', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);
    const source = library.getState().source;

    library.getState().recallSlot(9);

    expect(library.getState().source).toBe(source);
    expect(editor.getState().syncStatus).toBe('unknown');
  });

  it('a stored Slot outlives its Preset, keeping the name it was stored with', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);
    await library.getState().storeSlot(9);
    await library.getState().deletePreset(shimmer.id);
    await library.getState().newWorkingState();

    library.getState().recallSlot(9);

    expect(editor.getState().working.mix).toBe(20);
    expect(editor.getState().syncStatus).toBe('inSync');
    expect(library.getState().source).toMatchObject({ presetId: null, name: 'Shimmer Tape' });
  });

  it('re-stores a Slot whose Preset changed since: the Preset becomes the Working State and the snapshot', async () => {
    const shimmer = preset('Shimmer Tape', { mix: 20 });
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);
    await library.getState().storeSlot(9);
    editor.getState().setParam('mix', 99);
    await library.getState().save();
    await library.getState().newWorkingState();

    expect(await library.getState().reStoreSlot(9)).toBe(true);

    expect(editor.getState().working.mix).toBe(99);
    expect(editor.getState().slotMap[9]?.snapshot.mix).toBe(99);
    expect(library.getState().source).toMatchObject({ presetId: shimmer.id, name: 'Shimmer Tape' });
    expect(virtualPedal.getSnapshot().log.at(-1)?.text).toBe('CC 111 = 9 → stored in Slot 9');
  });

  it('can’t re-store a Slot whose Preset is gone', async () => {
    const shimmer = preset('Shimmer Tape');
    await setup(memoryFolder({ 's.lfpreset.json': serializePreset(shimmer) }).folder);
    await library.getState().recall(shimmer.id);
    await library.getState().storeSlot(9);
    await library.getState().deletePreset(shimmer.id);

    await expect(library.getState().reStoreSlot(9)).rejects.toThrow('That Preset is no longer in the Library');
  });
});
