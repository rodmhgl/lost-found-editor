import { describe, expect, it } from 'vitest';
import { applyAction } from './core';
import { defaultWorkingState } from './state';

describe('applyAction: setParam', () => {
  it('setting Mix to 100 on MIDI channel 2 sends B1 0F 64', () => {
    const result = applyAction(
      defaultWorkingState(),
      { type: 'setParam', id: 'mix', value: 100 },
      { midiChannel: 2 },
    );

    expect(result.state.mix).toBe(100);
    expect(result.messages).toEqual([[0xb1, 0x0f, 0x64]]);
  });

  it('clamps and rounds values into the range the MIDI map allows', () => {
    const ctx = { midiChannel: 2 };
    const high = applyAction(defaultWorkingState(), { type: 'setParam', id: 'mix', value: 200 }, ctx);
    const low = applyAction(defaultWorkingState(), { type: 'setParam', id: 'mix', value: -5 }, ctx);
    const frac = applyAction(defaultWorkingState(), { type: 'setParam', id: 'mix', value: 63.6 }, ctx);

    expect(high.messages).toEqual([[0xb1, 0x0f, 0x7f]]);
    expect(low.messages).toEqual([[0xb1, 0x0f, 0x00]]);
    expect(frac.state.mix).toBe(64);
  });
});
