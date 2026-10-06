import { useEffect } from 'react';
import { useEditorStore } from '../store/editorStore';

type KeyLike = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

/** Fields whose own text undo ⌘Z should reach instead. */
const TEXT_EDIT = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), textarea, [contenteditable]';

/** ⌘Z / ⇧⌘Z on a Mac, Ctrl elsewhere (SPEC.md §5.9). */
export function undoShortcut(e: KeyLike, mac: boolean): 'undo' | 'redo' | null {
  const command = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!command || e.altKey || e.key.toLowerCase() !== 'z') return null;
  return e.shiftKey ? 'redo' : 'undo';
}

/** Undo/redo the Working State from anywhere but a text field. */
export function useUndoShortcuts() {
  useEffect(() => {
    const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
    const onKeyDown = (e: KeyboardEvent) => {
      const action = undoShortcut(e, mac);
      if (!action) return;
      if (e.target instanceof Element && e.target.closest(TEXT_EDIT)) return;
      e.preventDefault();
      useEditorStore.getState()[action]();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
