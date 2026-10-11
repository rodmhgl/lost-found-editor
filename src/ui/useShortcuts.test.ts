import { describe, expect, it } from 'vitest';
import { shortcutFor } from './useShortcuts';

type Mods = Partial<Record<'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'repeat', boolean>>;

const key = (key: string, mods: Mods = {}) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  repeat: false,
  ...mods,
});

const MAC = true;
const PC = false;

describe('shortcutFor', () => {
  it('is ⌘Z / ⇧⌘Z on a Mac', () => {
    expect(shortcutFor(key('z', { metaKey: true }), MAC)).toEqual({ type: 'undo' });
    expect(shortcutFor(key('Z', { metaKey: true, shiftKey: true }), MAC)).toEqual({ type: 'redo' });
    expect(shortcutFor(key('z', { ctrlKey: true }), MAC)).toBeNull();
  });

  it('is Ctrl+Z / Ctrl+Shift+Z elsewhere', () => {
    expect(shortcutFor(key('z', { ctrlKey: true }), PC)).toEqual({ type: 'undo' });
    expect(shortcutFor(key('Z', { ctrlKey: true, shiftKey: true }), PC)).toEqual({ type: 'redo' });
    expect(shortcutFor(key('z', { metaKey: true }), PC)).toBeNull();
  });

  it('repeats undo while held', () => {
    expect(shortcutFor(key('z', { ctrlKey: true, repeat: true }), PC)).toEqual({ type: 'undo' });
  });

  it('maps ⌘S, ⌘E, ⌘R and ⌘H (Ctrl elsewhere)', () => {
    expect(shortcutFor(key('s', { metaKey: true }), MAC)).toEqual({ type: 'save' });
    expect(shortcutFor(key('e', { metaKey: true }), MAC)).toEqual({ type: 'sendAll' });
    expect(shortcutFor(key('r', { metaKey: true }), MAC)).toEqual({ type: 'randomBoth' });
    expect(shortcutFor(key('h', { metaKey: true }), MAC)).toEqual({ type: 'hiddenOptions' });
    expect(shortcutFor(key('S', { ctrlKey: true }), PC)).toEqual({ type: 'save' });
    expect(shortcutFor(key('e', { ctrlKey: true }), PC)).toEqual({ type: 'sendAll' });
  });

  it('leaves the shifted and repeated forms of the command shortcuts alone', () => {
    expect(shortcutFor(key('S', { metaKey: true, shiftKey: true }), MAC)).toBeNull();
    expect(shortcutFor(key('r', { ctrlKey: true, repeat: true }), PC)).toBeNull();
  });

  it('sets the L toggle with 1/2/3 and the R toggle with 4/5/6', () => {
    expect(shortcutFor(key('1'), PC)).toEqual({ type: 'toggle', channel: 'L', position: 1 });
    expect(shortcutFor(key('3'), PC)).toEqual({ type: 'toggle', channel: 'L', position: 3 });
    expect(shortcutFor(key('4'), PC)).toEqual({ type: 'toggle', channel: 'R', position: 1 });
    expect(shortcutFor(key('6'), PC)).toEqual({ type: 'toggle', channel: 'R', position: 3 });
    expect(shortcutFor(key('0'), PC)).toBeNull();
    expect(shortcutFor(key('7'), PC)).toBeNull();
  });

  it('leaves 1–6 with a modifier, or held, to the browser', () => {
    expect(shortcutFor(key('1', { ctrlKey: true }), PC)).toBeNull();
    expect(shortcutFor(key('1', { altKey: true }), PC)).toBeNull();
    expect(shortcutFor(key('2', { repeat: true }), PC)).toBeNull();
  });

  it('opens Help with ?', () => {
    expect(shortcutFor(key('?', { shiftKey: true }), PC)).toEqual({ type: 'help' });
    expect(shortcutFor(key('?', { ctrlKey: true }), PC)).toBeNull();
  });

  it('ignores other keys and modifiers', () => {
    expect(shortcutFor(key('z'), PC)).toBeNull();
    expect(shortcutFor(key('s'), PC)).toBeNull();
    expect(shortcutFor(key('y', { ctrlKey: true }), PC)).toBeNull();
    expect(shortcutFor(key('z', { ctrlKey: true, altKey: true }), PC)).toBeNull();
  });
});
