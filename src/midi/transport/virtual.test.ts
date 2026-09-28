import { describe, expect, it } from 'vitest';
import { applyAction } from '../../model/core';
import { defaultWorkingState } from '../../model/state';
import { VIRTUAL_PEDAL_PORT, createVirtualPedal } from './virtual';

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
});
