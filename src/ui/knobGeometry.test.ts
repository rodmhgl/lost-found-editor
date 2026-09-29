import { describe, expect, it } from 'vitest';
import { TRACK_PATH, angleFor, arcPath } from './knobGeometry';

describe('knob geometry', () => {
  it('sweeps 270° centred on 12 o’clock', () => {
    expect(angleFor(0)).toBe(-135);
    expect(angleFor(0.5)).toBe(0);
    expect(angleFor(1)).toBe(135);
  });

  it('draws no value arc at the minimum', () => {
    expect(arcPath(0)).toBe('');
  });

  it('uses the short arc up to 180° and the long arc beyond', () => {
    expect(arcPath(0.5)).toBe('M21.72 78.28 A40 40 0 0 1 50 10');
    expect(TRACK_PATH).toBe('M21.72 78.28 A40 40 0 1 1 78.28 78.28');
  });
});
