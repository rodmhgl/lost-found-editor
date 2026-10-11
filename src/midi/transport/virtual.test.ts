import { describe, expect, it } from 'vitest';
import { dispatch, initialEditorState } from '../../model/core';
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
    const { messages } = dispatch(initialEditorState(), { type: 'setParam', id: 'mix', value: 12 });

    messages.forEach((m) => pedal.send(m));

    expect(pedal.getSnapshot().state.mix).toBe(12);
  });

  it('logs a run of MIDI clock ticks as one row that counts them', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xf8]);
    pedal.send([0xf8]);
    pedal.send([0xb1, 51, 127]);
    pedal.send([0xf8]);
    pedal.send([0xfa]);

    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'MIDI Clock ×2 → ignored (Clock Listen off)',
      'CC 51 = 127 → Clock Listen → on',
      'MIDI Clock ×1 → tempo follows it',
      'MIDI Start → no effect (assumed)',
    ]);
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

describe('Virtual Pedal: Channel Effects', () => {
  it('logs the derived Effect and amount for Modify', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 21, 2]);
    pedal.send([0xb1, 17, 90]);
    pedal.send([0xb1, 19, 64]);

    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'CC 21 = 2 → L Mode toggle → Mode 2',
      'CC 17 = 90 → L Modify → 2B, 36%',
      'CC 19 = 64 → R Modify → No effect',
    ]);
  });

  it('decodes Routing, Blend, footswitches and Hold, logging what each now does', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 22, 2]);
    pedal.send([0xb1, 18, 30]);
    pedal.send([0xb1, 103, 127]);
    pedal.send([0xb1, 102, 1]);
    pedal.send([0xb1, 105, 127]);
    pedal.send([0xb1, 106, 0]);

    const { state, log } = pedal.getSnapshot();
    expect(state).toMatchObject({ routing: 2, blend: 30, lFootswitch: 127, rFootswitch: 127, lHold: 127, rHold: 0 });
    expect(log.map((e) => e.text)).toEqual([
      'CC 22 = 2 → Routing → L+R',
      'CC 18 = 30 → Blend',
      'CC 103 = 127 → L Footswitch → on',
      'CC 102 = 1 → R Footswitch → on',
      'CC 105 = 127 → L Hold → Hold on',
      'CC 106 = 0 → R Hold → Hold off',
    ]);
  });

  it('names Hold after the Channel’s Effect', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 17, 20]);
    pedal.send([0xb1, 105, 127]);

    expect(pedal.getSnapshot().log.at(-1)?.text).toBe('CC 105 = 127 → L Hold → Freeze on');
  });

  it('logs Program Changes as Live or a Slot recall, and ignores other MIDI channels', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xc1, 0]);
    pedal.send([0xc1, 5]);
    pedal.send([0xc1, 1]);
    pedal.send([0xc4, 5]);

    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'PC 0 → Live',
      'PC 5 → recall Slot 5 → empty, nothing changes',
      'PC 1 → recall Slot 1 → factory preset (not simulated), nothing changes',
      'PC 5 on MIDI channel 5 → ignored (pedal listens on MIDI channel 2)',
    ]);
  });
});

describe('Virtual Pedal: Slots', () => {
  it('stores its Preset controls with CC 111 = n and brings them back with PC n', () => {
    const pedal = createVirtualPedal();
    pedal.send([0xb1, 15, 100]);
    pedal.send([0xb1, 57, 127]);

    pedal.send([0xb1, 111, 9]);
    pedal.send([0xb1, 15, 10]);
    pedal.send([0xb1, 57, 0]);
    pedal.send([0xc1, 9]);

    // Dry Kill is a Global Setting, so a Slot neither saves nor restores it.
    expect(pedal.getSnapshot().state).toMatchObject({ mix: 100, dryKill: 0 });
    const log = pedal.getSnapshot().log.map((e) => e.text);
    expect(log[2]).toBe('CC 111 = 9 → stored in Slot 9');
    expect(log.at(-1)).toBe('PC 9 → recall Slot 9');
  });

  it('stores nothing for a value that is no Slot', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 111, 0]);
    pedal.send([0xb1, 111, 123]);
    pedal.send([0xc1, 123]);

    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'CC 111 = 0 → no such Slot, nothing stored',
      'CC 111 = 123 → no such Slot, nothing stored',
      'PC 123 → no such Slot, nothing changes',
    ]);
  });

  it('erases every stored Slot on Factory Reset', () => {
    const pedal = createVirtualPedal();
    pedal.send([0xb1, 15, 100]);
    pedal.send([0xb1, 111, 9]);

    pedal.send([0xb1, 56, 127]);
    pedal.send([0xc1, 9]);

    expect(pedal.getSnapshot().state.mix).toBe(64);
    expect(pedal.getSnapshot().log.at(-1)?.text).toBe('PC 9 → recall Slot 9 → empty, nothing changes');
  });
});

describe('Virtual Pedal: Global Settings', () => {
  it('powered up holding both footswitches, adopts the MIDI channel of the first Program Change', () => {
    const pedal = createVirtualPedal();

    pedal.powerUpHoldingBothFootswitches();
    pedal.send([0xb4, 0x0f, 0x01]);
    pedal.send([0xc4, 0]);
    pedal.send([0xb4, 0x0f, 0x10]);
    pedal.send([0xc1, 0]);

    expect(pedal.getSnapshot().midiChannel).toBe(5);
    expect(pedal.getSnapshot().state.mix).toBe(16);
    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'Powered up holding both footswitches → waiting for a Program Change to set the MIDI channel',
      'CC 15 = 1 on MIDI channel 5 → ignored (pedal listens on MIDI channel 2)',
      'PC 0 on MIDI channel 5 → MIDI channel set to 5',
      'CC 15 = 16 → Mix',
      'PC 0 on MIDI channel 2 → ignored (pedal listens on MIDI channel 5)',
    ]);
  });

  it('decodes Dry Kill and Clock Listen as on/off', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 57, 1]);
    pedal.send([0xb1, 51, 127]);

    expect(pedal.getSnapshot().state).toMatchObject({ dryKill: 127, clockListen: 127 });
    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual(['CC 57 = 1 → Dry Kill → on', 'CC 51 = 127 → Clock Listen → on']);
  });

  it('on Factory Reset returns every control to its default, keeping the MIDI channel and Dry Kill (assumed)', () => {
    const pedal = createVirtualPedal(3);

    pedal.send([0xb2, 15, 100]);
    pedal.send([0xb2, 57, 127]);
    pedal.send([0xb2, 56, 127]);

    expect(pedal.getSnapshot()).toMatchObject({ midiChannel: 3, state: { mix: 64, dryKill: 127 } });
    expect(pedal.getSnapshot().log.at(-1)?.text).toBe(
      'CC 56 = 127 → Factory Reset → every Slot erased, controls back to defaults (assumed: MIDI channel and Dry Kill kept)',
    );
  });
});

describe('Virtual Pedal: firmware 2.0', () => {
  it('decodes Resonator Type (CC 33) as a firmware 2.0 pedal, reading 0 and 1 as Hybrid and ≥3 as Clipped', () => {
    const pedal = createVirtualPedal();

    pedal.send([0xb1, 33, 127]);
    expect(pedal.getSnapshot().state.resonatorType).toBe(3);
    pedal.send([0xb1, 33, 0]);

    expect(pedal.getSnapshot().state.resonatorType).toBe(1);
    expect(pedal.getSnapshot().log.map((e) => e.text)).toEqual([
      'CC 33 = 127 → Resonator Type → Clipped (assumed: saved per Slot)',
      'CC 33 = 0 → Resonator Type → Hybrid (assumed: saved per Slot)',
    ]);
  });
});
