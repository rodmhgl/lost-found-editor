import { describe, expect, it } from 'vitest';
import { applyAction } from '../../model/core';
import { defaultWorkingState } from '../../model/state';
import { LOG_LIMIT, VIRTUAL_PEDAL_PORT, createVirtualPedal } from './virtual';

describe('Virtual Pedal transport', () => {
  it('lists itself as an output and has no inputs (the pedal never sends MIDI)', () => {
    const pedal = createVirtualPedal();

    expect(pedal.listOutputs()).toEqual([VIRTUAL_PEDAL_PORT]);
    expect(pedal.listInputs()).toEqual([]);
  });

  it('decodes a Mix CC into its simulated state and message log', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 0x0f, 0x64]);

    expect(pedal.getSnapshot().state.mix).toBe(100);
    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual(['CC 15 = 100 → Mix']);
  });

  it('follows the domain core end to end', () => {
    const pedal = createVirtualPedal();
    const { messages } = applyAction(
      defaultWorkingState(),
      { type: 'setParam', id: 'mix', value: 12 },
      { midiChannel: 2 },
    );

    messages.forEach((m) => pedal.send(m));

    expect(pedal.getSnapshot().state.mix).toBe(12);
  });

  it('notifies subscribers when its state changes', () => {
    const pedal = createVirtualPedal();
    let calls = 0;
    pedal.subscribe(() => calls++);

    pedal.send([0xb1, 0x0f, 0x01]);

    expect(calls).toBe(1);
  });

  it('ignores messages on a MIDI channel other than its own, and logs them', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb0, 0x0f, 0x01]);

    expect(pedal.getSnapshot().state.mix).toBe(64);
    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'CC 15 = 1 on MIDI channel 1 → ignored (pedal listens on MIDI channel 2)',
    ]);
  });

  it('puts the newest log entry first', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 0x0f, 0x01]);
    pedal.send([0xb1, 0x63, 0x01]);

    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'CC 99 = 1 → (not in MIDI map)',
      'CC 15 = 1 → Mix',
    ]);
  });

  it('collapses consecutive messages for the same control into one entry with a count', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 0x0f, 0x41]);
    pedal.send([0xb1, 0x0f, 0x42]);
    pedal.send([0xb1, 0x0f, 0x43]);

    expect(pedal.getSnapshot().log.map(({ text, count }) => ({ text, count }))).toEqual([
      { text: 'CC 15 = 67 → Mix', count: 3 },
    ]);
  });

  it('starts a new entry when another control comes in between', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 0x0f, 0x41]);
    pedal.send([0xb1, 0x63, 0x01]);
    pedal.send([0xb1, 0x0f, 0x42]);

    expect(pedal.getSnapshot().log.map((e) => e.count)).toEqual([1, 1, 1]);
  });

  it('keeps at most LOG_LIMIT entries, dropping the oldest', () => {
    const pedal = createVirtualPedal();

    for (let i = 0; i <= LOG_LIMIT; i++) pedal.send([0xb1, i % 2 ? 0x0f : 0x63, 0x01]);

    const { log } = pedal.getSnapshot();
    expect(log).toHaveLength(LOG_LIMIT);
    expect(log[0]!.text).toBe('CC 99 = 1 → (not in MIDI map)');
  });

  it('clears the log without touching the decoded state', () => {
    const pedal = createVirtualPedal();
    pedal.send([0xb1, 0x0f, 0x64]);

    pedal.clearLog();
    pedal.send([0xb1, 0x0f, 0x65]);

    expect(pedal.getSnapshot().state.mix).toBe(101);
    expect(pedal.getSnapshot().log.map((e) => e.count)).toEqual([1]);
  });
});
