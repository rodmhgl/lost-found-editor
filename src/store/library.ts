import { create } from 'zustand';
import type { PresetParamId } from '../midi/map';
import { parsePreset, presetName, serializePreset, type Preset } from '../model/schema';
import { defaultWorkingState, type WorkingState } from '../model/state';
import { useEditorStore, type createEditorStore } from './editorStore';

// The Library: Presets kept as real files in a folder the user picks (SPEC.md §5.6).
// Library file operations write straight to disk and are never undoable (SPEC.md §5.9).

/** A folder of files. The browser's File System Access API in the app; in memory in tests. */
export type LibraryFolder = {
  name: string;
  list(): Promise<string[]>;
  read(fileName: string): Promise<string>;
  write(fileName: string, text: string): Promise<void>;
  remove(fileName: string): Promise<void>;
};

/** A Preset and the file that holds it. */
export type LibraryEntry = { preset: Preset; fileName: string };

export type LibraryDeps = {
  /** Asks the user for a folder; null if they cancel. */
  pickFolder(): Promise<LibraryFolder | null>;
  /** The current time as an ISO string. */
  now(): string;
  /** A fresh Preset id (UUID). */
  newId(): string;
};

/**
 * What the Working State was recalled from or last saved as. `presetId` is null for a Working State that
 * has no Preset (at launch, after New, or once its Preset is deleted).
 */
export type WorkingSource = { presetId: string | null; name: string; params: WorkingState };

/** The name a Working State with no Preset shows. */
export const UNTITLED = 'Untitled';

/** Whether the Working State has been edited since it was recalled or saved: shown as "•". */
export function isModified(working: WorkingState, source: WorkingSource): boolean {
  return (Object.keys(source.params) as PresetParamId[]).some((id) => working[id] !== source.params[id]);
}

/** Explains the "•" after the Working State's name. */
export const MODIFIED_HELP = 'Edited since it was recalled or saved';

/** A Working State that belongs to this Preset. */
const sourceOf = (preset: Preset): WorkingSource => ({ presetId: preset.id, name: preset.name, params: preset.params });

type LibraryStore = {
  folderName: string | null;
  /** By name. */
  presets: LibraryEntry[];
  /** Files skipped or changed on load, one line each. */
  problems: string[];
  source: WorkingSource;
  pickFolder(): Promise<void>;
  /** Writes the Working State as a new Preset, which the Working State then belongs to. */
  saveAs(name: string): Promise<void>;
  /** Makes a Preset the Working State and sends it. */
  recall(id: string): Promise<void>;
  /** Starts an Untitled Working State from the defaults and sends it. Nothing is written until it is saved. */
  newWorkingState(): Promise<void>;
  /** Writes the Working State back to its Preset. Resolves false, writing nothing, if it has no Preset yet. */
  save(): Promise<boolean>;
  /** Renames a Preset and, where the name slugs differently, its file. Its id is kept. */
  rename(id: string, name: string): Promise<void>;
  /** Writes a copy of a Preset as a new Preset. */
  duplicate(id: string): Promise<void>;
  /**
   * Deletes a Preset's file. The File System Access API has no trash, so this is permanent: the UI confirms
   * first (SPEC.md §5.6).
   */
  deletePreset(id: string): Promise<void>;
};

type EditorStoreApi = ReturnType<typeof createEditorStore>;

/**
 * Only JSON files are read, so the scan never opens audio or other large files in the folder; each file's
 * `format` then decides whether it is a Preset.
 */
const isJson = (fileName: string) => fileName.toLowerCase().endsWith('.json');

/** `shimmer-tape.lfpreset.json` for "Shimmer Tape", then `-2`, `-3`… if a file already has that name. */
function presetFileName(name: string, taken: string[]): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'preset';
  const used = new Set(taken.map((t) => t.toLowerCase()));
  for (let n = 1; ; n++) {
    const fileName = `${slug}${n > 1 ? `-${n}` : ''}.lfpreset.json`;
    if (!used.has(fileName)) return fileName;
  }
}

const byName = (a: LibraryEntry, b: LibraryEntry) => a.preset.name.localeCompare(b.preset.name);

async function readFolder(folder: LibraryFolder) {
  const presets: LibraryEntry[] = [];
  const problems: string[] = [];
  for (const fileName of (await folder.list()).filter(isJson).sort()) {
    const result = parsePreset(await folder.read(fileName));
    if (!result.ok) {
      problems.push(`${fileName}: ${result.error}`);
      continue;
    }
    const twin = presets.find((p) => p.preset.id === result.preset.id);
    if (twin) {
      problems.push(`${fileName}: same id as ${twin.fileName}, skipped`);
      continue;
    }
    problems.push(...result.warnings.map((w) => `${fileName}: ${w}`));
    presets.push({ preset: result.preset, fileName });
  }
  return { presets: presets.sort(byName), problems };
}

export function createLibraryStore(editor: EditorStoreApi, deps: LibraryDeps) {
  let folder: LibraryFolder | null = null;

  const openFolder = () => {
    if (!folder) throw new Error('Pick a Library folder first');
    return folder;
  };
  const validName = (input: string) => {
    const name = presetName(input);
    if (!name) throw new Error('A Preset needs a name');
    return name;
  };

  return create<LibraryStore>((set, get) => {
    /** Writes a Preset into a new file and adds it to the list. */
    const addFile = async (preset: Preset) => {
      const target = openFolder();
      const fileName = presetFileName(preset.name, await target.list());
      await target.write(fileName, serializePreset(preset));
      set({ presets: [...get().presets, { preset, fileName }].sort(byName) });
    };

    /** Writes a changed Preset over its file, or into a new one, and updates the list. */
    const rewrite = async (old: LibraryEntry, preset: Preset, fileName = old.fileName) => {
      const target = openFolder();
      await target.write(fileName, serializePreset(preset));
      if (fileName !== old.fileName) await target.remove(old.fileName);
      set({
        presets: get()
          .presets.map((p) => (p === old ? { preset, fileName } : p))
          .sort(byName),
      });
    };
    const entry = (id: string) => {
      const found = get().presets.find((p) => p.preset.id === id);
      if (!found) throw new Error('That Preset is no longer in the Library');
      return found;
    };

    return {
      folderName: null,
      presets: [],
      problems: [],
      source: { presetId: null, name: UNTITLED, params: editor.getState().working },
      async pickFolder() {
        const picked = await deps.pickFolder();
        if (!picked) return;
        folder = picked;
        set({ folderName: folder.name, ...(await readFolder(folder)) });
      },
      async saveAs(input) {
        const name = validName(input);
        const now = deps.now();
        const params = editor.getState().working;
        const preset: Preset = { id: deps.newId(), name, notes: '', createdAt: now, modifiedAt: now, params };
        await addFile(preset);
        set({ source: sourceOf(preset) });
      },
      async recall(id) {
        const { preset } = entry(id);
        set({ source: sourceOf(preset) });
        await editor.getState().loadWorking(preset.params);
      },
      async newWorkingState() {
        const params = defaultWorkingState();
        set({ source: { presetId: null, name: UNTITLED, params } });
        await editor.getState().loadWorking(params);
      },
      async save() {
        const { presetId } = get().source;
        const old = get().presets.find((p) => p.preset.id === presetId);
        if (!old) return false;
        const params = editor.getState().working;
        await rewrite(old, { ...old.preset, params, modifiedAt: deps.now() });
        set({ source: { ...get().source, params } });
        return true;
      },
      async rename(id, input) {
        const name = validName(input);
        const old = entry(id);
        let fileName = presetFileName(
          name,
          (await openFolder().list()).filter((f) => f !== old.fileName),
        );
        // On a case-insensitive disk (Windows, macOS) these are one file: writing one, then removing the other, loses it.
        if (fileName === old.fileName.toLowerCase()) fileName = old.fileName;
        await rewrite(old, { ...old.preset, name, modifiedAt: deps.now() }, fileName);
        if (get().source.presetId === id) set({ source: { ...get().source, name } });
      },
      async duplicate(id) {
        const { preset } = entry(id);
        const now = deps.now();
        const name = presetName(`${preset.name} copy`) ?? preset.name;
        await addFile({ ...preset, id: deps.newId(), name, createdAt: now, modifiedAt: now });
      },
      async deletePreset(id) {
        const old = entry(id);
        await openFolder().remove(old.fileName);
        set({ presets: get().presets.filter((p) => p !== old) });
        if (get().source.presetId === id) set({ source: { ...get().source, presetId: null } });
      },
    };
  });
}

/** The browser lets the user pick a folder (File System Access API: Chrome, Edge). Otherwise see #14. */
export const folderAccessAvailable = typeof window !== 'undefined' && 'showDirectoryPicker' in window;

/** A folder on disk, through the File System Access API. */
export function directoryFolder(dir: FileSystemDirectoryHandle): LibraryFolder {
  return {
    name: dir.name,
    async list() {
      const names: string[] = [];
      for await (const handle of dir.values()) if (handle.kind === 'file') names.push(handle.name);
      return names;
    },
    async read(fileName) {
      return (await (await dir.getFileHandle(fileName)).getFile()).text();
    },
    async write(fileName, text) {
      const writable = await (await dir.getFileHandle(fileName, { create: true })).createWritable();
      await writable.write(text);
      await writable.close();
    },
    async remove(fileName) {
      await dir.removeEntry(fileName);
    },
  };
}

async function pickDirectory(): Promise<LibraryFolder | null> {
  try {
    return directoryFolder(await window.showDirectoryPicker({ id: 'lost-found-library', mode: 'readwrite' }));
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null;
    throw e;
  }
}

export const useLibraryStore = createLibraryStore(useEditorStore, {
  pickFolder: pickDirectory,
  now: () => new Date().toISOString(),
  newId: () => crypto.randomUUID(),
});

/** Whether the app's Working State has been edited since it was recalled or saved. */
export function useWorkingStateModified(): boolean {
  const source = useLibraryStore((s) => s.source);
  return useEditorStore((s) => isModified(s.working, source));
}
