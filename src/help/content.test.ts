import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARAMS } from '../midi/map';
import { EFFECTS } from '../model/effects';
import { parseHelp } from './markdown';

const HELP_FILES = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.md'));
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

/** The maker's name and product names: help text is the project's own, about the pedal, not its maker. */
const MANUFACTURER_NAMES = /chase\s*bliss|midibox|generation\s*loss/i;

describe('help content', () => {
  it('names no manufacturer or its products', () => {
    const texts = [
      ...HELP_FILES.map(read),
      ...Object.values(EFFECTS).flatMap((e) => Object.values(e.help)),
      ...Object.values(PARAMS).map((p) => p.help),
    ];
    for (const text of texts) expect(text).not.toMatch(MANUFACTURER_NAMES);
  });

  it('describes TIME, MODIFY, ALT and Hold for all 12 Effects', () => {
    expect(Object.keys(EFFECTS)).toHaveLength(12);
    for (const effect of Object.values(EFFECTS)) {
      for (const key of ['about', 'time', 'modify', 'alt', 'hold'] as const) {
        expect(effect.help[key].length, `${effect.id} ${key}`).toBeGreaterThan(10);
      }
    }
  });

  it('has a Getting connected guide whose actions the Help tab offers', () => {
    const blocks = parseHelp(read('getting-connected.md'));
    const actions = blocks.flatMap((b) => (b.type === 'action' ? [b.id] : []));
    expect(actions.sort()).toEqual(['midi-channel-wizard', 'use-virtual-pedal']);
  });
});
