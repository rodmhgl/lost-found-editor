import { describe, expect, it } from 'vitest';
import { applyAction, applyHold } from './core';
import { defaultPerformanceState, defaultWorkingState } from './state';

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

describe('applyAction: Channel controls', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    ['lTime', 14, 10],
    ['rTime', 16, 20],
    ['lModify', 17, 90],
    ['rModify', 19, 30],
    ['lModeToggle', 21, 3],
    ['rModeToggle', 23, 2],
    ['lSwap', 74, 127],
    ['rSwap', 75, 0],
  ] as const)('%s sends CC %i = %i on MIDI channel 2', (id, cc, value) => {
    const result = applyAction(defaultWorkingState(), { type: 'setParam', id, value }, ctx);

    expect(result.messages).toEqual([[0xb1, cc, value]]);
    expect(result.state[id]).toBe(value);
  });

  it('sends Mode toggles only as positions 1/2/3', () => {
    const low = applyAction(defaultWorkingState(), { type: 'setParam', id: 'lModeToggle', value: 0 }, ctx);
    const high = applyAction(defaultWorkingState(), { type: 'setParam', id: 'rModeToggle', value: 9 }, ctx);

    expect(low.messages).toEqual([[0xb1, 21, 1]]);
    expect(high.messages).toEqual([[0xb1, 23, 3]]);
  });

  it('sends Swap dips only as 0 or 127', () => {
    const on = applyAction(defaultWorkingState(), { type: 'setParam', id: 'lSwap', value: 1 }, ctx);

    expect(on.messages).toEqual([[0xb1, 74, 127]]);
  });
});

describe('applyAction: Routing, Blend and footswitches', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    ['routing', 22, 1],
    ['routing', 22, 2],
    ['routing', 22, 3],
    ['blend', 18, 100],
    ['lFootswitch', 103, 127],
    ['lFootswitch', 103, 0],
    ['rFootswitch', 102, 127],
    ['rFootswitch', 102, 0],
  ] as const)('%s sends CC %i = %i on MIDI channel 2', (id, cc, value) => {
    const result = applyAction(defaultWorkingState(), { type: 'setParam', id, value }, ctx);

    expect(result.messages).toEqual([[0xb1, cc, value]]);
    expect(result.state[id]).toBe(value);
  });

  it('sends footswitches only as 0 or 127', () => {
    const on = applyAction(defaultWorkingState(), { type: 'setParam', id: 'lFootswitch', value: 1 }, ctx);

    expect(on.messages).toEqual([[0xb1, 103, 127]]);
  });
});

describe('applyHold', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    ['L', true, 105, 127],
    ['L', false, 105, 0],
    ['R', true, 106, 127],
    ['R', false, 106, 0],
  ] as const)('%s Hold on=%s sends CC %i = %i', (channel, on, cc, value) => {
    const result = applyHold(defaultPerformanceState(), { channel, on }, ctx);

    expect(result.messages).toEqual([[0xb1, cc, value]]);
    expect(result.performance[channel === 'L' ? 'lHold' : 'rHold']).toBe(on);
  });

  it('leaves the other Channel’s Hold alone', () => {
    const result = applyHold({ lHold: false, rHold: true }, { channel: 'L', on: true }, ctx);

    expect(result.performance).toEqual({ lHold: true, rHold: true });
  });
});
