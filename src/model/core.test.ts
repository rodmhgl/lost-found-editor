import { describe, expect, it } from 'vitest';
import { PARAMS } from '../midi/map';
import {
  applyAction,
  applyExpression,
  applyHold,
  applyRamping,
  encodeDryKill,
  encodeFactoryReset,
  encodeMidiChannelSetup,
  encodeRandom,
  encodeRecall,
  encodeSendAll,
  encodeStore,
  encodeTap,
  sendAllOrder,
} from './core';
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

describe('applyAction: Hidden Options', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    ['lAlt', 24, 10],
    ['spill', 25, 127],
    ['rAlt', 26, 99],
    ['lEq', 27, 0],
    ['glue', 28, 64],
    ['rEq', 29, 127],
    ['wetVolume', 30, 80],
    ['rampSpeed', 20, 5],
    ['spread', 32, 1],
    ['spread', 32, 2],
    ['spread', 32, 3],
  ] as const)('%s sends CC %i = %i on MIDI channel 2', (id, cc, value) => {
    const result = applyAction(defaultWorkingState(), { type: 'setParam', id, value }, ctx);

    expect(result.messages).toEqual([[0xb1, cc, value]]);
    expect(result.state[id]).toBe(value);
  });

  it('sends Spread only as positions 1/2/3', () => {
    const low = applyAction(defaultWorkingState(), { type: 'setParam', id: 'spread', value: 0 }, ctx);
    const high = applyAction(defaultWorkingState(), { type: 'setParam', id: 'spread', value: 7 }, ctx);

    expect(low.messages).toEqual([[0xb1, 32, 1]]);
    expect(high.messages).toEqual([[0xb1, 32, 3]]);
  });

  it('starts from the pedal defaults: Spill and Glue off, EQ and Wet Volume at noon, Spread on Both', () => {
    const state = defaultWorkingState();

    expect([state.spill, state.glue]).toEqual([0, 0]);
    expect([state.lEq, state.rEq, state.wetVolume]).toEqual([64, 64, 64]);
    expect(state.spread).toBe(2);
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
    const result = applyHold({ ...defaultPerformanceState(), rHold: true }, { channel: 'L', on: true }, ctx);

    expect(result.performance).toMatchObject({ lHold: true, rHold: true });
  });
});

describe('tempo and Performance Controls', () => {
  const ctx = { midiChannel: 2 };

  it('Tap sends CC 93', () => {
    expect(encodeTap(ctx)).toEqual([0xb1, 93, 127]);
  });

  it.each([
    ['lSubdivision', 53, 0],
    ['rSubdivision', 54, 9],
    ['lSubdivision', 53, 12],
  ] as const)('%s sends CC %i = %i', (id, cc, value) => {
    expect(applyAction(defaultWorkingState(), { type: 'setParam', id, value }, ctx).messages).toEqual([[0xb1, cc, value]]);
  });

  it('has 13 subdivisions, double whole sending 12, and never sends above it', () => {
    expect(PARAMS.lSubdivision.values).toHaveLength(13);
    expect(PARAMS.lSubdivision.values.at(-1)).toEqual({ label: 'double whole', value: 12 });
    expect(applyAction(defaultWorkingState(), { type: 'setParam', id: 'rSubdivision', value: 40 }, ctx).messages).toEqual([
      [0xb1, 54, 12],
    ]);
  });

  it.each([
    [true, 127],
    [false, 0],
  ])('Ramping on=%s sends CC 52 = %i', (on, value) => {
    const result = applyRamping(defaultPerformanceState(), on, ctx);

    expect(result.messages).toEqual([[0xb1, 52, value]]);
    expect(result.performance.ramping).toBe(on);
  });

  it('Expression sends CC 100, clamped and rounded, and stays out of the Working State', () => {
    expect(applyExpression(defaultPerformanceState(), 90, ctx)).toEqual({
      performance: { ...defaultPerformanceState(), expression: 90 },
      messages: [[0xb1, 100, 90]],
    });
    expect(applyExpression(defaultPerformanceState(), 300, ctx).messages).toEqual([[0xb1, 100, 127]]);
    expect(applyExpression(defaultPerformanceState(), 12.4, ctx).performance.expression).toBe(12);
  });

  it.each([
    ['L', 112],
    ['R', 113],
    ['both', 114],
  ] as const)('Random %s sends CC %i', (target, cc) => {
    expect(encodeRandom(target, ctx)).toEqual([0xb1, cc, 127]);
  });

  it('keeps Hold, Expression, Ramping and Tap out of Presets; subdivisions are saved', () => {
    for (const id of ['lHold', 'rHold', 'expression', 'ramping', 'tap', 'randomL', 'randomR', 'randomBoth'] as const) {
      expect(PARAMS[id].scope, id).toBe('performance');
    }
    expect([PARAMS.lSubdivision.scope, PARAMS.rSubdivision.scope]).toEqual(['preset', 'preset']);
    expect(Object.keys(defaultWorkingState())).not.toContain('expression');
  });
});

describe('Global Settings', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    [true, 127],
    [false, 0],
  ])('Dry Kill on=%s sends CC 57 = %i', (on, value) => {
    expect(encodeDryKill(on, ctx)).toEqual([0xb1, 57, value]);
  });

  it('Factory Reset sends CC 56 = 127', () => {
    expect(encodeFactoryReset(ctx)).toEqual([0xb1, 56, 127]);
  });

  it.each([
    [1, 0xc0],
    [5, 0xc4],
    [16, 0xcf],
  ])('the MIDI channel wizard sends PC 0 on MIDI channel %i', (midiChannel, status) => {
    expect(encodeMidiChannelSetup(midiChannel)).toEqual([status, 0]);
  });

  it('keeps Dry Kill and Factory Reset out of Presets; Clock Listen is saved per Slot (hardware check #8)', () => {
    expect([PARAMS.dryKill.scope, PARAMS.factoryReset.scope]).toEqual(['global', 'global']);
    expect(Object.keys(defaultWorkingState())).not.toContain('dryKill');
    expect(PARAMS.clockListen.scope).toBe('preset');
  });

  it.each([
    [127, 127],
    [1, 127],
    [0, 0],
  ])('Clock Listen set to %i sends CC 51 = %i', (value, sent) => {
    expect(applyAction(defaultWorkingState(), { type: 'setParam', id: 'clockListen', value }, ctx).messages).toEqual([
      [0xb1, 51, sent],
    ]);
  });
});

describe('Send All', () => {
  const ctx = { midiChannel: 2 };

  it('sends every Working State control once, in order dips → toggles → Hidden Options → knobs → footswitches → subdivisions', () => {
    const groups = sendAllOrder().map((id) => PARAMS[id].group);
    const rank = (g: string) => ['dipRamp', 'dipCustom', 'toggle', 'hidden', 'knob', 'footswitch', 'tempo'].indexOf(g);

    expect(groups.map(rank)).toEqual([...groups.map(rank)].sort((a, b) => a - b));
    expect(new Set(sendAllOrder())).toEqual(new Set(Object.keys(defaultWorkingState())));
    expect(sendAllOrder()).toHaveLength(Object.keys(defaultWorkingState()).length);
  });

  it('encodes the Working State as CCs on the MIDI channel, in Send All order', () => {
    const state = { ...defaultWorkingState(), mix: 100, lSwap: 127, routing: 2, lFootswitch: 127, glue: 90, spread: 3 };

    expect(encodeSendAll(state, ctx)).toEqual([
      ...[61, 62, 63, 64, 65, 66, 67, 68].map((cc) => [0xb1, cc, 0]), // Ramp / Expression targets
      [0xb1, 71, 0], // Miso
      [0xb1, 72, 0], // Spread dip
      [0xb1, 73, 0], // Latch
      [0xb1, 74, 127], // L Swap
      [0xb1, 75, 0], // R Swap
      [0xb1, 76, 0], // Unsync
      [0xb1, 77, 0], // Trails
      [0xb1, 78, 0], // Bank
      [0xb1, 21, 1], // L Mode toggle
      [0xb1, 23, 1], // R Mode toggle
      [0xb1, 22, 2], // Routing
      [0xb1, 20, 64], // Ramp Speed
      [0xb1, 24, 64], // L Alt
      [0xb1, 25, 0], // Spill
      [0xb1, 26, 64], // R Alt
      [0xb1, 27, 64], // L EQ
      [0xb1, 28, 90], // Glue
      [0xb1, 29, 64], // R EQ
      [0xb1, 30, 64], // Wet Volume
      [0xb1, 32, 3], // Spread
      [0xb1, 14, 64], // L Time
      [0xb1, 15, 100], // Mix
      [0xb1, 16, 64], // R Time
      [0xb1, 17, 64], // L Modify
      [0xb1, 19, 64], // R Modify
      [0xb1, 18, 64], // Blend
      [0xb1, 102, 0], // R Footswitch
      [0xb1, 103, 127], // L Footswitch
      [0xb1, 53, 6], // L Subdivision: quarter
      [0xb1, 54, 6], // R Subdivision: quarter
      [0xb1, 51, 0], // Clock Listen
    ]);
  });

  it('never sends Performance Controls or Global Settings', () => {
    for (const id of ['lHold', 'rHold', 'ramping', 'tap', 'dryKill', 'factoryReset']) expect(sendAllOrder()).not.toContain(id);
  });
});

describe('dip switches', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    ['lTimeTarget', 61],
    ['lModifyTarget', 62],
    ['blendTarget', 63],
    ['rModifyTarget', 64],
    ['rTimeTarget', 65],
    ['bounce', 66],
    ['sweep', 67],
    ['polarity', 68],
    ['miso', 71],
    ['spreadDip', 72],
    ['latch', 73],
    ['lSwap', 74],
    ['rSwap', 75],
    ['unsync', 76],
    ['trails', 77],
    ['bank', 78],
  ] as const)('%s sends CC %i = 127 on, 0 off, and is saved with Presets', (id, cc) => {
    const on = applyAction(defaultWorkingState(), { type: 'setParam', id, value: 1 }, ctx);
    const off = applyAction(on.state, { type: 'setParam', id, value: 0 }, ctx);

    expect(on.messages).toEqual([[0xb1, cc, 127]]);
    expect(off.messages).toEqual([[0xb1, cc, 0]]);
    expect(PARAMS[id].scope).toBe('preset');
  });

  it('names Sweep B/T and Polarity F/R', () => {
    expect(PARAMS.sweep.values.map((v) => v.label)).toEqual(['B', 'T']);
    expect(PARAMS.polarity.values.map((v) => v.label)).toEqual(['F', 'R']);
  });
});

describe('tempo, Slots and Performance Controls', () => {
  const ctx = { midiChannel: 2 };

  it.each([
    ['lSubdivision', 53],
    ['rSubdivision', 54],
  ] as const)('%s sends CC %i with the 13-value enum, double whole as 12', (id, cc) => {
    expect(applyAction(defaultWorkingState(), { type: 'setParam', id, value: 0 }, ctx).messages).toEqual([[0xb1, cc, 0]]);
    expect(applyAction(defaultWorkingState(), { type: 'setParam', id, value: 40 }, ctx).messages).toEqual([[0xb1, cc, 12]]);
    expect(PARAMS[id].values.at(12)?.label).toBe('double whole');
  });

  it('Ramping On sends CC 52 = 127 and Off sends 0, outside the Working State', () => {
    const on = applyRamping(defaultPerformanceState(), true, ctx);

    expect(on.messages).toEqual([[0xb1, 52, 127]]);
    expect(on.performance.ramping).toBe(true);
    expect(applyRamping(on.performance, false, ctx).messages).toEqual([[0xb1, 52, 0]]);
    expect(Object.keys(defaultWorkingState())).not.toContain('ramping');
  });

  it('Tap sends CC 93', () => {
    expect(encodeTap(ctx)).toEqual([0xb1, 93, 127]);
  });

  it('recalls Slot n with PC n and stores it with CC 111 = n', () => {
    expect(encodeRecall(5, ctx)).toEqual([0xc1, 5]);
    expect(encodeStore(122, ctx)).toEqual([0xb1, 111, 122]);
  });
});
