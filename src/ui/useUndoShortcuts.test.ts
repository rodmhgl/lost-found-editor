import { describe, expect, it } from 'vitest';
import { undoShortcut } from './useUndoShortcuts';

const key = (key: string, mods: Partial<Record<'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey', boolean>> = {}) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

describe('undoShortcut', () => {
  it('is ⌘Z / ⇧⌘Z on a Mac', () => {
    expect(undoShortcut(key('z', { metaKey: true }), true)).toBe('undo');
    expect(undoShortcut(key('Z', { metaKey: true, shiftKey: true }), true)).toBe('redo');
    expect(undoShortcut(key('z', { ctrlKey: true }), true)).toBeNull();
  });

  it('is Ctrl+Z / Ctrl+Shift+Z elsewhere', () => {
    expect(undoShortcut(key('z', { ctrlKey: true }), false)).toBe('undo');
    expect(undoShortcut(key('Z', { ctrlKey: true, shiftKey: true }), false)).toBe('redo');
    expect(undoShortcut(key('z', { metaKey: true }), false)).toBeNull();
  });

  it('ignores other keys and modifiers', () => {
    expect(undoShortcut(key('z'), false)).toBeNull();
    expect(undoShortcut(key('y', { ctrlKey: true }), false)).toBeNull();
    expect(undoShortcut(key('z', { ctrlKey: true, altKey: true }), false)).toBeNull();
  });
});
