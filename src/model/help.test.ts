import { describe, expect, it } from 'vitest';
import { PARAMS, type ParamId } from '../midi/map';
import { initialEditorState, type EditorState } from './core';
import { EFFECTS } from './effects';
import { describeControl } from './help';

function withWorking(working: Partial<EditorState['working']>): EditorState {
  const state = initialEditorState();
  return { ...state, working: { ...state.working, ...working } };
}

describe('describeControl', () => {
  it('gives a Channel knob the Effect’s caption, current value, meaning and description', () => {
    // Left toggle position 1 is Mode 1; Modify above noon is Variant B: 1B Useful Ambience.
    const help = describeControl('lTime', withWorking({ lModeToggle: 1, lModify: 100, lTime: 127 }));
    expect(help).toEqual({
      name: 'L Time · Size',
      cc: 14,
      value: 127,
      meaning: 'Size 100%',
      description: EFFECTS['1B'].help.time,
    });
  });

  it('follows the Effect as Modify crosses noon', () => {
    const a = describeControl('rModify', withWorking({ rModeToggle: 1, rModify: 0 }));
    expect(a.name).toBe('R Modify · Feedback');
    expect(a.meaning).toBe('A · Feedback 100%');
    expect(a.description).toBe(EFFECTS['4A'].help.modify);

    const b = describeControl('rModify', withWorking({ rModeToggle: 1, rModify: 127 }));
    expect(b.description).toBe(EFFECTS['4B'].help.modify);
  });

  it('follows the Effect when Swap moves a Channel to the other Modes', () => {
    const help = describeControl('lAlt', withWorking({ lModeToggle: 3, lSwap: 127, lModify: 0 }));
    expect(help.name).toBe('L Alt · Number of voices');
    expect(help.description).toBe(EFFECTS['6A'].help.alt);
  });

  it('falls back to the general help with Modify at noon, saying the Channel has no Effect', () => {
    const help = describeControl('lTime', withWorking({ lModify: 64 }));
    expect(help.name).toBe('L Time');
    expect(help.meaning).toBe('50%');
    expect(help.description).toBe(`${PARAMS.lTime.help} Modify is at noon, so the Left Channel has no Effect.`);
    expect(describeControl('lModify', withWorking({ lModify: 64 })).meaning).toBe('No effect');
  });

  it('names Hold after the Effect and reads its level from the Performance Controls', () => {
    const state = withWorking({ lModeToggle: 2, lModify: 0 });
    const help = describeControl('lHold', { ...state, performance: { ...state.performance, lHold: 127 } });
    expect(help).toMatchObject({ name: 'L Hold · Freeze', cc: 105, value: 127, meaning: 'On' });
    expect(help.description).toBe(EFFECTS['2A'].help.hold);
  });

  it('says which Mode a Mode toggle position gives', () => {
    expect(describeControl('rModeToggle', withWorking({ rModeToggle: 2 })).meaning).toBe('Position 2 · Mode 5 Synth');
    expect(describeControl('rModeToggle', withWorking({ rModeToggle: 2, rSwap: 127 })).meaning).toBe(
      'Position 2 · Mode 2 Pitch',
    );
  });

  it('says what Blend sets in the current Routing', () => {
    expect(describeControl('blend', withWorking({ routing: 2, blend: 127 })).meaning).toBe('L/R balance 100%');
  });

  it('shows a Routing, switch or subdivision value by its label', () => {
    expect(describeControl('routing', withWorking({ routing: 3 })).meaning).toBe('R→L');
    expect(describeControl('trails', withWorking({ trails: 127 })).meaning).toBe('On');
    expect(describeControl('sweep', withWorking({ sweep: 127 })).meaning).toBe('T');
    expect(describeControl('lSubdivision', withWorking({ lSubdivision: 5 })).meaning).toBe('dotted eighth');
  });

  it('shows centred controls relative to noon', () => {
    expect(describeControl('lEq', withWorking({ lEq: 64 })).meaning).toBe('Noon');
    expect(describeControl('lEq', withWorking({ lEq: 70 })).meaning).toBe('Noon +6');
    expect(describeControl('wetVolume', withWorking({ wetVolume: 54 })).meaning).toBe('Noon −10');
  });

  it('reads Global Settings from the Global Settings', () => {
    const state = initialEditorState();
    const help = describeControl('dryKill', { ...state, global: { ...state.global, dryKill: 127 } });
    expect(help).toMatchObject({ name: 'Dry Kill', cc: 57, value: 127, meaning: 'On', description: PARAMS.dryKill.help });
  });

  it('gives triggers no value', () => {
    expect(describeControl('tap', initialEditorState())).toEqual({
      name: 'Tap Tempo',
      cc: 93,
      value: null,
      meaning: 'Any value fires it',
      description: PARAMS.tap.help,
    });
  });

  it('describes every param', () => {
    const state = initialEditorState();
    for (const id of Object.keys(PARAMS) as ParamId[]) {
      const help = describeControl(id, state);
      expect(help.name, id).not.toBe('');
      expect(help.meaning, id).not.toBe('');
      expect(help.description, id).not.toBe('');
    }
  });
});
