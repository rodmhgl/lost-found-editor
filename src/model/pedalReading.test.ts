import { describe, expect, it } from 'vitest';
import { readMessage } from './pedalReading';

describe('readMessage', () => {
  it('ignores messages on a MIDI channel other than the pedal’s', () => {
    expect(readMessage([0xb0, 15, 1], 2)).toEqual({ kind: 'ignored', midiChannel: 1 });
    expect(readMessage([0xc4, 5], 2)).toEqual({ kind: 'ignored', midiChannel: 5 });
  });

  it('reads a CC in the MIDI map as that param', () => {
    expect(readMessage([0xb1, 15, 100], 2)).toEqual({ kind: 'param', id: 'mix', value: 100 });
    expect(readMessage([0xb1, 105, 127], 2)).toEqual({ kind: 'param', id: 'lHold', value: 127 });
    expect(readMessage([0xb1, 57, 0], 2)).toEqual({ kind: 'param', id: 'dryKill', value: 0 });
  });

  it('reads a trigger CC as firing it, whatever its value', () => {
    expect(readMessage([0xb1, 112, 9], 2)).toEqual({ kind: 'trigger', id: 'randomL' });
    expect(readMessage([0xb1, 56, 0], 2)).toEqual({ kind: 'trigger', id: 'factoryReset' });
  });

  it('reads toggles the way the pedal does: 0/1 → position 1, ≥3 → position 3', () => {
    expect(readMessage([0xb1, 21, 0], 2)).toMatchObject({ id: 'lModeToggle', value: 1 });
    expect(readMessage([0xb1, 21, 2], 2)).toMatchObject({ id: 'lModeToggle', value: 2 });
    expect(readMessage([0xb1, 21, 100], 2)).toMatchObject({ id: 'lModeToggle', value: 3 });
  });

  it('reads any non-zero switch value as on (127)', () => {
    expect(readMessage([0xb1, 74, 1], 2)).toMatchObject({ id: 'lSwap', value: 127 });
    expect(readMessage([0xb1, 102, 0], 2)).toMatchObject({ id: 'rFootswitch', value: 0 });
    expect(readMessage([0xb1, 52, 40], 2)).toMatchObject({ id: 'ramping', value: 127 });
  });

  it('clamps an enum to the values the pedal reads', () => {
    expect(readMessage([0xb1, 53, 40], 2)).toMatchObject({ id: 'lSubdivision', value: 12 });
  });

  it('reads CC 111 = n as storing into Slot n, and any value that is no Slot as reaching none', () => {
    expect(readMessage([0xb1, 111, 9], 2)).toEqual({ kind: 'store', slot: 9 });
    expect(readMessage([0xb1, 111, 0], 2)).toEqual({ kind: 'noSuchSlot', via: 'store', slot: 0 });
    expect(readMessage([0xb1, 111, 123], 2)).toEqual({ kind: 'noSuchSlot', via: 'store', slot: 123 });
  });

  it('reads a CC outside the MIDI map as unmapped', () => {
    expect(readMessage([0xb1, 1, 7], 2)).toEqual({ kind: 'unmapped', cc: 1, value: 7 });
  });

  it('reads PC 0 as Live, PC n as a Slot recall and PC 123–127 as reaching no Slot', () => {
    expect(readMessage([0xc1, 0], 2)).toEqual({ kind: 'live' });
    expect(readMessage([0xc1, 5], 2)).toEqual({ kind: 'recall', slot: 5 });
    expect(readMessage([0xc1, 122], 2)).toEqual({ kind: 'recall', slot: 122 });
    expect(readMessage([0xc1, 123], 2)).toEqual({ kind: 'noSuchSlot', via: 'recall', slot: 123 });
  });

  it('reads MIDI clock, which has no MIDI channel', () => {
    expect(readMessage([0xf8], 2)).toEqual({ kind: 'clock', message: 'Clock' });
    expect(readMessage([0xfa], 2)).toEqual({ kind: 'clock', message: 'Start' });
    expect(readMessage([0xfc], 5)).toEqual({ kind: 'clock', message: 'Stop' });
  });

  it('reads anything else as unknown, whatever its MIDI channel', () => {
    expect(readMessage([0xfe], 2)).toEqual({ kind: 'unknown' });
    expect(readMessage([0x90, 60, 100], 2)).toEqual({ kind: 'unknown' });
    expect(readMessage([0xb1, 15], 2)).toEqual({ kind: 'unknown' });
  });
});
