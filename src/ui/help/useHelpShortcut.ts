import { useEffect } from 'react';
import { useLayoutStore } from '../../store/layoutStore';

/** Fields where ? is typed rather than opening Help. */
const TEXT_ENTRY = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), select, textarea, [contenteditable]';

/** ? opens or closes Help (SPEC.md §5.11). */
export function useHelpShortcut() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest(TEXT_ENTRY)) return;
      e.preventDefault();
      useLayoutStore.getState().toggleHelp();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
