import { describe, expect, it } from 'vitest';
import { PARAMS } from '../midi/map';
import { dispatch, encodeSendAll, initialEditorState, sendAllOrder, type EditorAction, type EditorState } from './core';
import { EMPTY_HISTORY } from './history';
import { defaultWorkingState } from './state';

/** Dispatches each action in turn; the messages are every action's, in order. */
function run(state: EditorState, ...actions: EditorAction[]) {
  return actions.reduce(
    (acc, action) => {
      const result = dispatch(acc.state, action);
      return { state: result.state, messages: [...acc.messages, ...result.messages] };
    },
    { state, messages: [] as number[][] },
  );
}

const set = (id: Extract<EditorAction, { type: 'setParam' }>['id'], value: number): EditorAction => ({
  type: 'setParam',
  id,
  value,
});

const fresh = initialEditorState;

describe('the initial Editor State', () => {
  it('holds the default Working State, Performance Controls at rest, MIDI channel 2 and Possibly Stale', () => {
    const state = fresh();

    expect(state.working).toEqual(defaultWorkingState());
    expect(state.performance).toEqual({ lHold: 0, rHold: 0, ramping: 0, expression: 0 });
    expect(state.global).toEqual({ midiChannel: 2, dryKill: 0 });
    expect(state.sync).toEqual({ status: 'possiblyStale', unknownModes: { L: false, R: false } });
    expect(state.slotMap).toEqual({});
    expect(state.history).toEqual(EMPTY_HISTORY);
  });
});

describe('restore', () => {
  const working = { ...defaultWorkingState(), mix: 100 };
  const slotMap = { 5: { slot: 5, snapshot: working, name: 'Untitled', writtenAt: '2026-10-05T12:00:00.000Z' } };

  it('takes up the last session’s Working State, Slot Map and MIDI channel, sending nothing', () => {
    const { state, messages } = dispatch(fresh(), { type: 'restore', working, slotMap, midiChannel: 7 });

    expect(messages).toEqual([]);
    expect(state.working).toEqual(working);
    expect(state.slotMap).toEqual(slotMap);
    expect(state.global.midiChannel).toBe(7);
  });

  it('is Possibly Stale, with no undo history: the pedal may have been changed since', () => {
    const edited = run(fresh(), { type: 'sendAllFinished' }, set('mix', 10)).state;
    const { state } = dispatch(edited, { type: 'restore', working, slotMap, midiChannel: 2 });

    expect(state.sync).toEqual({ status: 'possiblyStale', unknownModes: { L: false, R: false } });
    expect(state.history).toEqual(EMPTY_HISTORY);
  });
});

describe('setParam', () => {
  it('setting Mix to 100 on MIDI channel 2 sends B1 0F 64', () => {
    const result = dispatch(fresh(), set('mix', 100));

    expect(result.state.working.mix).toBe(100);
    expect(result.messages).toEqual([[0xb1, 0x0f, 0x64]]);
  });

  it('sends on the Editor State’s MIDI channel', () => {
    const { messages } = run(fresh(), { type: 'setMidiChannel', midiChannel: 5 }, set('mix', 1));

    expect(messages).toEqual([[0xb4, 0x0f, 1]]);
  });

  it('clamps and rounds values into the range the MIDI map allows', () => {
    expect(dispatch(fresh(), set('mix', 200)).messages).toEqual([[0xb1, 0x0f, 0x7f]]);
    expect(dispatch(fresh(), set('mix', -5)).messages).toEqual([[0xb1, 0x0f, 0x00]]);
    expect(dispatch(fresh(), set('mix', 63.6)).state.working.mix).toBe(64);
  });

  it.each([
    ['lTime', 14, 10],
    ['rTime', 16, 20],
    ['lModify', 17, 90],
    ['rModify', 19, 30],
    ['lModeToggle', 21, 3],
    ['rModeToggle', 23, 2],
    ['lSwap', 74, 127],
    ['rSwap', 75, 0],
    ['routing', 22, 2],
    ['blend', 18, 100],
    ['lFootswitch', 103, 127],
    ['rFootswitch', 102, 0],
    ['lAlt', 24, 10],
    ['spill', 25, 127],
    ['rAlt', 26, 99],
    ['lEq', 27, 0],
    ['glue', 28, 64],
    ['rEq', 29, 127],
    ['wetVolume', 30, 80],
    ['rampSpeed', 20, 5],
    ['spread', 32, 3],
    ['lResonatorType', 31, 1],
    ['rResonatorType', 33, 3],
    ['lSubdivision', 53, 0],
    ['rSubdivision', 54, 9],
    ['clockListen', 51, 127],
  ] as const)('%s sends CC %i = %i and lands in the Working State', (id, cc, value) => {
    const result = dispatch(fresh(), set(id, value));

    expect(result.messages).toEqual([[0xb1, cc, value]]);
    expect(result.state.working[id]).toBe(value);
  });

  it('sends 3-position toggles only as positions 1/2/3', () => {
    expect(dispatch(fresh(), set('lModeToggle', 0)).messages).toEqual([[0xb1, 21, 1]]);
    expect(dispatch(fresh(), set('rModeToggle', 9)).messages).toEqual([[0xb1, 23, 3]]);
    expect(dispatch(fresh(), set('spread', 7)).messages).toEqual([[0xb1, 32, 3]]);
    expect(dispatch(fresh(), set('lResonatorType', 9)).messages).toEqual([[0xb1, 31, 3]]);
    expect(dispatch(fresh(), set('rResonatorType', 0)).messages).toEqual([[0xb1, 33, 1]]);
  });

  it('sends switches only as 0 or 127', () => {
    expect(dispatch(fresh(), set('lSwap', 1)).messages).toEqual([[0xb1, 74, 127]]);
    expect(dispatch(fresh(), set('lFootswitch', 1)).messages).toEqual([[0xb1, 103, 127]]);
  });

  it('never sends a subdivision above double whole (12)', () => {
    expect(dispatch(fresh(), set('rSubdivision', 40)).messages).toEqual([[0xb1, 54, 12]]);
  });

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
  ] as const)('dip %s sends CC %i = 127 on, 0 off', (id, cc) => {
    const { messages, state } = run(fresh(), set(id, 1), set(id, 0));

    expect(messages).toEqual([
      [0xb1, cc, 127],
      [0xb1, cc, 0],
    ]);
    expect(state.working[id]).toBe(0);
  });

  it.each([
    ['lHold', 105, 127],
    ['lHold', 105, 0],
    ['rHold', 106, 127],
    ['ramping', 52, 127],
    ['ramping', 52, 0],
  ] as const)('Performance Control %s sends CC %i = %i and lands in the Performance Controls', (id, cc, value) => {
    const result = dispatch(fresh(), set(id, value));

    expect(result.messages).toEqual([[0xb1, cc, value]]);
    expect(result.state.performance[id]).toBe(value);
    expect(result.state.working).toEqual(defaultWorkingState());
  });

  it('Hold is a level: any non-zero value engages it (127), and the other Channel’s Hold is left alone', () => {
    const { state, messages } = run(fresh(), set('rHold', 127), set('lHold', 1));

    expect(messages.at(-1)).toEqual([0xb1, 105, 127]);
    expect(state.performance).toMatchObject({ lHold: 127, rHold: 127 });
  });

  it('Expression sends CC 100, clamped and rounded', () => {
    expect(dispatch(fresh(), set('expression', 90))).toMatchObject({
      state: { performance: { expression: 90 } },
      messages: [[0xb1, 100, 90]],
    });
    expect(dispatch(fresh(), set('expression', 300)).messages).toEqual([[0xb1, 100, 127]]);
    expect(dispatch(fresh(), set('expression', 12.4)).state.performance.expression).toBe(12);
  });

  it.each([
    [1, 127],
    [0, 0],
  ])('Dry Kill set to %i sends CC 57 = %i and lands in the Global Settings', (value, sent) => {
    const result = dispatch(fresh(), set('dryKill', value));

    expect(result.messages).toEqual([[0xb1, 57, sent]]);
    expect(result.state.global.dryKill).toBe(sent);
  });

  it('a single edit never changes the Sync Status', () => {
    for (const status of ['inSync', 'possiblyStale', 'unknown'] as const) {
      const start = { ...fresh(), sync: { status, unknownModes: { L: status === 'unknown', R: false } } };

      expect(dispatch(start, set('mix', 3)).state.sync).toEqual(start.sync);
    }
  });
});

describe('triggers', () => {
  it('Tap sends CC 93 and changes nothing else', () => {
    const result = dispatch(fresh(), { type: 'trigger', id: 'tap' });

    expect(result.messages).toEqual([[0xb1, 93, 127]]);
    expect(result.state).toEqual(fresh());
  });

  it.each([
    ['randomL', 112, { L: true, R: false }],
    ['randomR', 113, { L: false, R: true }],
    ['randomBoth', 114, { L: true, R: true }],
  ] as const)('%s sends CC %i and hides the Mode it picks: Unknown', (id, cc, unknownModes) => {
    const result = dispatch(fresh(), { type: 'trigger', id });

    expect(result.messages).toEqual([[0xb1, cc, 127]]);
    expect(result.state.sync).toEqual({ status: 'unknown', unknownModes });
  });

  it('Factory Reset sends CC 56, empties the Slot Map and makes the Sync Status Possibly Stale', () => {
    const stored = run(
      fresh(),
      { type: 'sendAllFinished' },
      { type: 'store', slot: 9, origin: { presetId: null, name: 'Untitled' }, writtenAt: 'now' },
    ).state;

    const result = dispatch(stored, { type: 'trigger', id: 'factoryReset' });

    expect(result.messages).toEqual([[0xb1, 56, 127]]);
    expect(result.state.slotMap).toEqual({});
    expect(result.state.sync.status).toBe('possiblyStale');
  });

  it('Random and Factory Reset keep the undo history', () => {
    const edited = dispatch(fresh(), set('mix', 1)).state;

    expect(dispatch(edited, { type: 'trigger', id: 'randomL' }).state.history).toEqual(edited.history);
    expect(dispatch(edited, { type: 'trigger', id: 'factoryReset' }).state.history).toEqual(edited.history);
  });
});

describe('undo/redo', () => {
  it('undoes and redoes Working State edits, sending each result', () => {
    const edited = run(fresh(), set('mix', 10), set('glue', 90)).state;

    const undone = run(edited, { type: 'undo' }, { type: 'undo' });
    expect(undone.state.working).toMatchObject({ mix: 64, glue: 0 });
    expect(undone.messages).toEqual([
      [0xb1, 28, 0],
      [0xb1, 15, 64],
    ]);

    const redone = dispatch(undone.state, { type: 'redo' });
    expect(redone.state.working.mix).toBe(10);
    expect(redone.messages).toEqual([[0xb1, 15, 10]]);
  });

  it('records nothing for edits made with undoable: false, or for Performance Controls and Global Settings', () => {
    const { state } = run(
      fresh(),
      { type: 'setParam', id: 'rFootswitch', value: 127, undoable: false },
      set('lHold', 127),
      set('expression', 9),
      set('dryKill', 127),
    );

    expect(state.history).toEqual(EMPTY_HISTORY);
  });

  it('records a gesture as one step', () => {
    const { state } = run(fresh(), { type: 'beginGesture' }, set('mix', 10), set('mix', 20), { type: 'endGesture' });

    expect(dispatch(state, { type: 'undo' }).messages).toEqual([[0xb1, 15, 64]]);
  });

  it('does nothing with nothing to undo or redo', () => {
    expect(dispatch(fresh(), { type: 'undo' })).toEqual({ state: fresh(), messages: [] });
    expect(dispatch(fresh(), { type: 'redo' })).toEqual({ state: fresh(), messages: [] });
  });
});

describe('load', () => {
  it('replaces the Working State and clears the history, Possibly Stale until Send All finishes; sends nothing itself', () => {
    const working = { ...defaultWorkingState(), mix: 3 };
    const start = run(fresh(), { type: 'sendAllFinished' }, set('glue', 5)).state;

    const result = dispatch(start, { type: 'load', working });

    expect(result).toMatchObject({ state: { working, history: EMPTY_HISTORY, sync: { status: 'possiblyStale' } }, messages: [] });
  });
});

describe('Slots', () => {
  const origin = { presetId: 'p1', name: 'Shimmer' };
  /** Slot 9 stored with Mix at 100, then Mix moved on to 5. */
  const withSlot9 = () =>
    run(
      fresh(),
      set('mix', 100),
      { type: 'sendAllFinished' },
      { type: 'store', slot: 9, origin, writtenAt: '2026-10-07T00:00:00.000Z' },
      set('mix', 5),
    ).state;

  it('storing sends CC 111 = n and records the Working State in the Slot Map', () => {
    const start = run(fresh(), set('mix', 100)).state;
    const result = dispatch(start, { type: 'store', slot: 9, origin, writtenAt: 'when' });

    expect(result.messages).toEqual([[0xb1, 111, 9]]);
    expect(result.state.slotMap[9]).toEqual({ slot: 9, snapshot: start.working, presetId: 'p1', name: 'Shimmer', writtenAt: 'when' });
  });

  it('records a store with no source Preset under its name only', () => {
    const result = dispatch(fresh(), { type: 'store', slot: 3, origin: { presetId: null, name: 'Untitled' }, writtenAt: 'when' });

    expect(result.state.slotMap[3]).not.toHaveProperty('presetId');
  });

  it('recalling a Slot the Slot Map knows sends PC n and makes its snapshot the Working State, In Sync', () => {
    const result = dispatch({ ...withSlot9(), sync: { status: 'unknown', unknownModes: { L: true, R: true } } }, {
      type: 'recall',
      slot: 9,
    });

    expect(result.messages).toEqual([[0xc1, 9]]);
    expect(result.state.working.mix).toBe(100);
    expect(result.state.sync).toEqual({ status: 'inSync', unknownModes: { L: false, R: false } });
    expect(result.state.history).toEqual(EMPTY_HISTORY);
  });

  it('recalling a Slot the Slot Map doesn’t know leaves the Working State, Unknown with both Modes hidden', () => {
    const start = withSlot9();
    const result = dispatch(start, { type: 'recall', slot: 10 });

    expect(result.messages).toEqual([[0xc1, 10]]);
    expect(result.state.working).toEqual(start.working);
    expect(result.state.sync).toEqual({ status: 'unknown', unknownModes: { L: true, R: true } });
    expect(result.state.history).toEqual(EMPTY_HISTORY);
  });

  it('Live sends PC 0, clears the history and makes the Sync Status Possibly Stale', () => {
    const result = dispatch(withSlot9(), { type: 'live' });

    expect(result.messages).toEqual([[0xc1, 0]]);
    expect(result.state.sync.status).toBe('possiblyStale');
    expect(result.state.history).toEqual(EMPTY_HISTORY);
  });

  it('a recall leaves Global Settings alone', () => {
    const start = dispatch(withSlot9(), set('dryKill', 127)).state;

    expect(dispatch(start, { type: 'recall', slot: 9 }).state.global.dryKill).toBe(127);
  });
});

describe('forward', () => {
  const forward = (state: EditorState, bytes: number[]) => dispatch(state, { type: 'forward', bytes });

  it.each([
    ['a mapped CC', [0xb1, 15, 3]],
    ['a toggle out of range', [0xb1, 21, 0]],
    ['a CC on another MIDI channel', [0xb4, 15, 3]],
    ['an unmapped CC', [0xb1, 1, 3]],
    ['PC 0', [0xc1, 0]],
    ['PC n', [0xc1, 9]],
    ['PC 123', [0xc1, 123]],
    ['Save to Slot', [0xb1, 111, 9]],
    ['MIDI clock', [0xf8]],
  ])('sends %s unchanged', (_, bytes) => {
    expect(forward(fresh(), bytes).messages).toEqual([bytes]);
  });

  it('puts a forwarded CC in the slice its scope picks, as the pedal decodes it', () => {
    let state = fresh();
    state = forward(state, [0xb1, 21, 0]).state;
    state = forward(state, [0xb1, 105, 1]).state;
    state = forward(state, [0xb1, 100, 70]).state;
    state = forward(state, [0xb1, 57, 9]).state;

    expect(state.working.lModeToggle).toBe(1);
    expect(state.performance).toMatchObject({ lHold: 127, expression: 70 });
    expect(state.global.dryKill).toBe(127);
  });

  it('does not record a forwarded CC for undo', () => {
    expect(forward(fresh(), [0xb1, 15, 3]).state.history).toEqual(EMPTY_HISTORY);
  });

  it('changes nothing for messages the pedal ignores or can’t place', () => {
    for (const bytes of [[0xb4, 15, 3], [0xb1, 1, 3], [0xc1, 123], [0xb1, 111, 0], [0xf8]]) {
      expect(forward(fresh(), bytes).state, String(bytes)).toEqual(fresh());
    }
  });

  it('PC 0 goes Live: Possibly Stale, history cleared', () => {
    const start = run(fresh(), { type: 'sendAllFinished' }, set('mix', 1)).state;
    const { state } = forward(start, [0xc1, 0]);

    expect(state.sync.status).toBe('possiblyStale');
    expect(state.history).toEqual(EMPTY_HISTORY);
  });

  it('PC n recalls a Slot by the Slot Map: Unknown when it has no entry, its snapshot In Sync when it has', () => {
    expect(forward(fresh(), [0xc1, 9]).state.sync.status).toBe('unknown');

    const stored = run(
      fresh(),
      set('mix', 100),
      { type: 'store', slot: 9, origin: { presetId: null, name: 'Untitled' }, writtenAt: 'when' },
      set('mix', 5),
    ).state;
    const { state } = forward(stored, [0xc1, 9]);
    expect(state.working.mix).toBe(100);
    expect(state.sync.status).toBe('inSync');
  });

  it('a Random CC makes the Sync Status Unknown', () => {
    expect(forward(fresh(), [0xb1, 113, 1]).state.sync).toEqual({ status: 'unknown', unknownModes: { L: false, R: true } });
  });

  it('Factory Reset empties the Slot Map', () => {
    const stored = dispatch(fresh(), { type: 'store', slot: 9, origin: { presetId: null, name: 'x' }, writtenAt: 'when' }).state;

    expect(forward(stored, [0xb1, 56, 1]).state.slotMap).toEqual({});
  });

  it('Save to Slot forgets that Slot, as the editor can’t know what the pedal held', () => {
    const stored = dispatch(fresh(), { type: 'store', slot: 9, origin: { presetId: null, name: 'x' }, writtenAt: 'when' }).state;

    expect(forward(stored, [0xb1, 111, 9]).state.slotMap).toEqual({});
  });

  it('reads on the Editor State’s MIDI channel', () => {
    const start = dispatch(fresh(), { type: 'setMidiChannel', midiChannel: 5 }).state;

    expect(forward(start, [0xb1, 15, 3]).state.working.mix).toBe(64);
    expect(forward(start, [0xb4, 15, 3]).state.working.mix).toBe(3);
  });
});

describe('receive (Pass-through)', () => {
  const receive = (state: EditorState, bytes: number[]) => dispatch(state, { type: 'receive', bytes });

  it('forwards a message on the pedal’s MIDI channel unchanged and follows it', () => {
    const result = receive(fresh(), [0xb1, 17, 90]);

    expect(result.messages).toEqual([[0xb1, 17, 90]]);
    expect(result.state.working.lModify).toBe(90);
  });

  it('does not record a passed-through CC for undo', () => {
    expect(receive(fresh(), [0xb1, 15, 3]).state.history).toEqual(EMPTY_HISTORY);
  });

  it('never promotes Unknown to In Sync', () => {
    const unknown = receive(fresh(), [0xc1, 9]).state;

    expect(unknown.sync.status).toBe('unknown');
    expect(receive(unknown, [0xb1, 15, 3]).state.sync.status).toBe('unknown');
  });

  it('follows the Slot recall rules for Program Changes', () => {
    expect(receive(fresh(), [0xc1, 9]).state.sync.status).toBe('unknown');
    expect(receive(fresh(), [0xc1, 0]).state.sync.status).toBe('possiblyStale');

    const stored = run(
      fresh(),
      set('mix', 100),
      { type: 'store', slot: 9, origin: { presetId: null, name: 'Untitled' }, writtenAt: 'when' },
      set('mix', 5),
    ).state;
    const { state, messages } = receive(stored, [0xc1, 9]);
    expect(messages).toEqual([[0xc1, 9]]);
    expect(state.working.mix).toBe(100);
    expect(state.sync.status).toBe('inSync');
  });

  it('always passes MIDI clock through, changing nothing', () => {
    for (const bytes of [[0xf8], [0xfa], [0xfb], [0xfc]]) {
      expect(receive(fresh(), bytes)).toEqual({ state: fresh(), messages: [bytes] });
    }
  });

  it('forwards nothing, and changes nothing, on another MIDI channel', () => {
    for (const bytes of [[0xb4, 15, 3], [0xc0, 9], [0x90, 60, 100]]) {
      expect(receive(fresh(), bytes), String(bytes)).toEqual({ state: fresh(), messages: [] });
    }
  });

  it('drops SysEx and other system messages', () => {
    expect(receive(fresh(), [0xf0, 0x7e, 0xf7])).toEqual({ state: fresh(), messages: [] });
    expect(receive(fresh(), [0xfe])).toEqual({ state: fresh(), messages: [] });
  });

  it('routes by the Editor State’s MIDI channel', () => {
    const start = dispatch(fresh(), { type: 'setMidiChannel', midiChannel: 5 }).state;

    expect(receive(start, [0xb4, 15, 3]).messages).toEqual([[0xb4, 15, 3]]);
    expect(receive(start, [0xb1, 15, 3]).messages).toEqual([]);
  });
});

describe('MIDI channel', () => {
  it('setMidiChannel sends nothing', () => {
    const result = dispatch(fresh(), { type: 'setMidiChannel', midiChannel: 7 });

    expect(result).toEqual({ state: { ...fresh(), global: { midiChannel: 7, dryKill: 0 } }, messages: [] });
  });

  it.each([
    [1, 0xc0],
    [5, 0xc4],
    [16, 0xcf],
  ])('the MIDI channel wizard sends PC 0 on MIDI channel %i, goes Live, and sends on it from then on', (midiChannel, status) => {
    const start = run(fresh(), { type: 'sendAllFinished' }, set('mix', 1)).state;
    const result = dispatch(start, { type: 'setPedalMidiChannel', midiChannel });

    expect(result.messages).toEqual([[status, 0]]);
    expect(result.state.global.midiChannel).toBe(midiChannel);
    expect(result.state.sync.status).toBe('possiblyStale');
    expect(result.state.history).toEqual(EMPTY_HISTORY);
  });
});

describe('connection and Send All', () => {
  it('connecting makes the Sync Status Possibly Stale; a finished Send All makes it In Sync', () => {
    const inSync = dispatch(fresh(), { type: 'sendAllFinished' });
    expect(inSync).toMatchObject({ state: { sync: { status: 'inSync' } }, messages: [] });

    expect(dispatch(inSync.state, { type: 'connected' })).toMatchObject({ state: { sync: { status: 'possiblyStale' } }, messages: [] });
  });

  it('a finished Send All makes the Modes known again', () => {
    const { state } = run(fresh(), { type: 'trigger', id: 'randomBoth' }, { type: 'sendAllFinished' });

    expect(state.sync.unknownModes).toEqual({ L: false, R: false });
  });

  it('sends every Working State control once, in order dips → toggles → Hidden Options → knobs → footswitches → subdivisions', () => {
    const groups = sendAllOrder().map((id) => PARAMS[id].group);
    const rank = (g: string) => ['dipRamp', 'dipCustom', 'toggle', 'hidden', 'knob', 'footswitch', 'tempo'].indexOf(g);

    expect(groups.map(rank)).toEqual([...groups.map(rank)].sort((a, b) => a - b));
    expect(new Set(sendAllOrder())).toEqual(new Set(Object.keys(defaultWorkingState())));
    expect(sendAllOrder()).toHaveLength(Object.keys(defaultWorkingState()).length);
  });

  it('encodes the Working State as CCs on the MIDI channel, in Send All order', () => {
    const working = { ...defaultWorkingState(), mix: 100, lSwap: 127, routing: 2, lFootswitch: 127, glue: 90, spread: 3 };
    const state = { ...fresh(), working, global: { midiChannel: 2, dryKill: 0 } };

    expect(encodeSendAll(state)).toEqual([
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
      [0xb1, 31, 2], // L Resonator Type: Clean
      [0xb1, 33, 2], // R Resonator Type: Clean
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

describe('the MIDI map', () => {
  it('starts from the pedal defaults: Spill and Glue off, EQ and Wet Volume at noon, Spread on Both, Resonator Type Clean on each Channel', () => {
    const state = defaultWorkingState();

    expect([state.spill, state.glue]).toEqual([0, 0]);
    expect([state.lEq, state.rEq, state.wetVolume]).toEqual([64, 64, 64]);
    expect(state.spread).toBe(2);
    expect([state.lResonatorType, state.rResonatorType]).toEqual([2, 2]);
  });

  it('has 13 subdivisions, double whole sending 12', () => {
    expect(PARAMS.lSubdivision.values).toHaveLength(13);
    expect(PARAMS.lSubdivision.values.at(-1)).toEqual({ label: 'double whole', value: 12 });
  });

  it('keeps Performance Controls and Global Settings out of Presets; subdivisions and Clock Listen are saved', () => {
    for (const id of ['lHold', 'rHold', 'expression', 'ramping', 'tap', 'randomL', 'randomR', 'randomBoth'] as const) {
      expect(PARAMS[id].scope, id).toBe('performance');
    }
    expect([PARAMS.dryKill.scope, PARAMS.factoryReset.scope]).toEqual(['global', 'global']);
    expect([PARAMS.lSubdivision.scope, PARAMS.rSubdivision.scope, PARAMS.clockListen.scope]).toEqual(['preset', 'preset', 'preset']);
    for (const id of ['expression', 'ramping', 'dryKill']) expect(Object.keys(defaultWorkingState())).not.toContain(id);
  });

  it('names Sweep B/T and Polarity F/R', () => {
    expect(PARAMS.sweep.values.map((v) => v.label)).toEqual(['B', 'T']);
    expect(PARAMS.polarity.values.map((v) => v.label)).toEqual(['F', 'R']);
  });
});
