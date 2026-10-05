import { describe, expect, it } from 'vitest';
import { INITIAL_TAP_STATE, nextTap, type TapState } from './tempo';

const tapAt = (times: number[], from: TapState = INITIAL_TAP_STATE) => times.reduce(nextTap, from);

describe('tap tempo', () => {
  it('has no BPM until the second tap', () => {
    expect(tapAt([1000]).bpm).toBeNull();
    expect(tapAt([1000, 1500]).bpm).toBe(120);
  });

  it('averages the last four taps', () => {
    // Intervals 600, 500, 500, 500: only the last three count.
    expect(tapAt([0, 600, 1100, 1600, 2100]).bpm).toBe(120);
  });

  it('starts again after a gap of 2.5 s, keeping the old BPM until the next tap', () => {
    const before = tapAt([0, 500]);
    const restarted = tapAt([4000], before);

    expect(restarted).toEqual({ taps: [4000], bpm: 120 });
    expect(tapAt([4750], restarted).bpm).toBe(80);
  });
});
