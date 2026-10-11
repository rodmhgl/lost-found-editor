import { useEffect } from 'react';
import { DATA_BUTTON_ID, DATA_DRAWER_ID, HIDDEN_OPTIONS_ID, drawerTabId } from './domIds';
import { CHANNEL_PARAMS } from '../midi/map';
import type { Channel } from '../model/derive';
import { useEditorStore } from '../store/editorStore';
import { useLayoutStore } from '../store/layoutStore';
import { libraryReachable, useLibraryStore } from '../store/library';

type KeyLike = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'repeat'>;

type Command = 'save' | 'sendAll' | 'randomBoth' | 'hiddenOptions';

export type Shortcut =
  | { type: 'undo' | 'redo' | 'help' | Command }
  | { type: 'toggle'; channel: Channel; position: 1 | 2 | 3 };

/** ⌘ (Ctrl elsewhere) + key. */
const COMMANDS: Record<string, Command> = { s: 'save', e: 'sendAll', r: 'randomBoth', h: 'hiddenOptions' };

/** Fields whose own text undo ⌘Z should reach instead. */
const TEXT_EDIT = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), textarea, [contenteditable]';

/** Fields where 1–6 and ? are typed (or pick an option) rather than acting as shortcuts. */
const TEXT_ENTRY = `${TEXT_EDIT}, select`;

/** Where a key belongs to the focused field instead. ⌘S, ⌘E, ⌘R and ⌘H mean nothing to a field, so work everywhere. */
const TEXT_OWNS: Partial<Record<Shortcut['type'], string>> = { undo: TEXT_EDIT, redo: TEXT_EDIT, help: TEXT_ENTRY, toggle: TEXT_ENTRY };

/**
 * The editor's keyboard shortcuts (SPEC.md §5.9, §5.11), with ⌘ on a Mac and Ctrl elsewhere. Space taps in
 * `TempoPanel`, which owns the Tap flash. Held keys repeat only undo/redo.
 */
export function shortcutFor(e: KeyLike, mac: boolean): Shortcut | null {
  const key = e.key.toLowerCase();
  const command = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (command) {
    if (e.altKey) return null;
    if (key === 'z') return { type: e.shiftKey ? 'redo' : 'undo' };
    const type = COMMANDS[key];
    return type && !e.shiftKey && !e.repeat ? { type } : null;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return null;
  if (key === '?') return { type: 'help' };
  const digit = Number(key);
  if (key.length !== 1 || !(digit >= 1 && digit <= 6)) return null;
  return { type: 'toggle', channel: digit <= 3 ? 'L' : 'R', position: (((digit - 1) % 3) + 1) as 1 | 2 | 3 };
}

/** ⌘S: writes the Working State back to its Preset, opening the Library only when that needs the user. */
async function save() {
  const library = useLibraryStore.getState();
  const layout = useLayoutStore.getState();
  if (!libraryReachable(library)) return layout.showTab('library');
  try {
    if (!(await library.save())) layout.requestLibrary({ kind: 'saveAs' });
  } catch (e) {
    layout.requestLibrary({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
  }
}

/** ⌘H: moves focus to the Hidden Options panel's first control. */
function focusHiddenOptions() {
  const panel = document.getElementById(HIDDEN_OPTIONS_ID);
  panel?.scrollIntoView({ block: 'nearest' });
  panel?.querySelector<HTMLElement>('[role="slider"]')?.focus();
}

/** ?: opens Help with focus on its tab, or closes it, handing focus back to the Data button if it was inside. */
function toggleHelp() {
  useLayoutStore.getState().toggleHelp();
  if (useLayoutStore.getState().drawerOpen) {
    // The drawer stays inert until React renders it open.
    requestAnimationFrame(() => document.getElementById(drawerTabId('help'))?.focus());
  } else if (document.activeElement?.closest(`#${DATA_DRAWER_ID}`)) {
    document.getElementById(DATA_BUTTON_ID)?.focus();
  }
}

function run(shortcut: Shortcut) {
  const editor = useEditorStore.getState();
  switch (shortcut.type) {
    case 'undo':
    case 'redo':
      return editor[shortcut.type]();
    case 'save':
      return void save();
    case 'sendAll':
      return void editor.sendAll();
    case 'randomBoth':
      return editor.random('both');
    case 'hiddenOptions':
      return focusHiddenOptions();
    case 'help':
      return toggleHelp();
    case 'toggle':
      // Only the toggle: a Swap dip is never changed from here (SPEC.md §5.11).
      return editor.setParam(CHANNEL_PARAMS[shortcut.channel].toggle, shortcut.position);
  }
}

const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/** A ⌘ (Ctrl elsewhere) shortcut, for `aria-keyshortcuts` and to show in a tooltip. */
export function commandKeys(key: string): { aria: string; label: string } {
  return isMac() ? { aria: `Meta+${key}`, label: `⌘${key}` } : { aria: `Control+${key}`, label: `Ctrl+${key}` };
}

/** Listens for the editor's shortcuts anywhere but a text field or an open dialog. */
export function useShortcuts() {
  useEffect(() => {
    const mac = isMac();
    const onKeyDown = (e: KeyboardEvent) => {
      const shortcut = shortcutFor(e, mac);
      if (!shortcut) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('dialog[open]')) return;
      const fieldOwns = TEXT_OWNS[shortcut.type];
      if (fieldOwns && target?.closest(fieldOwns)) return;
      e.preventDefault();
      run(shortcut);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
