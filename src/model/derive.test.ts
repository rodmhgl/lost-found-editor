import { describe, expect, it } from 'vitest';
import { CHANNEL_PARAMS, PARAMS } from '../midi/map';
import {
  blendMeaning,
  channelLabels,
  deriveEffect,
  deriveMode,
  deriveRouting,
  deriveVariant,
  effectSummary,
  usesEffect,
  spillActive,
  type Channel,
} from './derive';
import { EFFECTS } from './effects';
import { defaultPerformanceState, defaultWorkingState, type WorkingState } from './state';

function channelState(channel: Channel, pos: number, swap: boolean, modify: number): WorkingState {
  const c = CHANNEL_PARAMS[channel];
  return { ...defaultWorkingState(), [c.toggle]: pos, [c.swap]: swap ? 127 : 0, [c.modify]: modify };
}

const modifyRegions = [
  { region: 'below noon', modify: 20, variant: 'A' },
  { region: 'noon', modify: 64, variant: 'none' },
  { region: 'above noon', modify: 90, variant: 'B' },
] as const;

const cases = (['L', 'R'] as const).flatMap((channel) =>
  ([1, 2, 3] as const).flatMap((pos) =>
    [false, true].flatMap((swap) =>
      modifyRegions.map(({ region, modify, variant }) => {
        const leftSet = channel === 'L' ? !swap : swap;
        const mode = leftSet ? pos : pos + 3;
        return { channel, pos, swap, region, modify, mode, variant };
      }),
    ),
  ),
);

describe('deriveMode / deriveVariant / deriveEffect', () => {
  it.each(cases)(
    '$channel toggle $pos, Swap $swap, Modify $region → Mode $mode, Variant $variant',
    ({ channel, pos, swap, modify, mode, variant }) => {
      const state = channelState(channel, pos, swap, modify);

      expect(deriveMode(channel, state)).toBe(mode);
      expect(deriveVariant(modify)).toBe(variant);
      expect(deriveEffect(channel, state)).toBe(variant === 'none' ? null : `${mode}${variant}`);
    },
  );

  it('has a noon dead zone of 58–69 measured on hardware: 57 is A, 70 is B', () => {
    expect(deriveVariant(0)).toBe('A');
    expect(deriveVariant(57)).toBe('A');
    expect(deriveVariant(58)).toBe('none');
    expect(deriveVariant(64)).toBe('none');
    expect(deriveVariant(69)).toBe('none');
    expect(deriveVariant(70)).toBe('B');
    expect(deriveVariant(127)).toBe('B');
  });

  it('one Channel’s controls never affect the other Channel', () => {
    const state = { ...channelState('L', 3, true, 100), rModeToggle: 2, rModify: 10 };

    expect(deriveEffect('L', state)).toBe('6B');
    expect(deriveEffect('R', state)).toBe('5A');
  });
});

describe('channelLabels', () => {
  const effectCases = (['L', 'R'] as const).flatMap((channel) =>
    Object.values(EFFECTS).map((effect) => ({ channel, ...effect })),
  );

  it.each(effectCases)('$channel $id $name: header, TIME, MODIFY, ALT and Hold follow the Effect', (effect) => {
    const { channel } = effect;
    const variantModify = effect.variant === 'A' ? 20 : 90;
    const swap = channel === 'L' ? effect.mode > 3 : effect.mode <= 3;
    const state = channelState(channel, ((effect.mode - 1) % 3) + 1, swap, variantModify);

    const labels = channelLabels(channel, state);

    expect(labels.header).toBe(`${channel === 'L' ? 'LEFT' : 'RIGHT'} · ${effect.id} ${effect.name}`);
    expect(labels.time).toBe(effect.time);
    expect(labels.modify).toBe(effect.modify);
    expect(labels.alt).toBe(effect.alt);
    expect(labels.hold).toBe(effect.hold);
  });

  it('reads Variant and amount on the MODIFY readout', () => {
    expect(channelLabels('L', channelState('L', 1, false, 90)).modifyReadout).toBe('B · Decay 36%');
    expect(channelLabels('L', channelState('L', 1, false, 127)).modifyReadout).toBe('B · Decay 100%');
    expect(channelLabels('L', channelState('L', 1, false, 0)).modifyReadout).toBe('A · Decay 100%');
    expect(channelLabels('L', channelState('L', 1, false, 29)).modifyReadout).toBe('A · Decay 50%');
    expect(channelLabels('L', channelState('L', 1, false, 57)).modifyReadout).toBe('A · Decay 2%');
    expect(channelLabels('L', channelState('L', 1, false, 70)).modifyReadout).toBe('B · Decay 2%');
  });

  it('shows the Mode and "No effect" at noon, with generic captions', () => {
    const labels = channelLabels('R', channelState('R', 2, false, 64));

    expect(labels.header).toBe('RIGHT · 5 Synth · No effect');
    expect(labels.modifyReadout).toBe('No effect');
    expect(labels.time).toBe('Time');
    expect(labels.modify).toBe('Modify');
    expect(labels.alt).toBe('Alt');
    expect(labels.hold).toBe('Hold');
  });

  it('relabels when Swap flips', () => {
    const before = channelLabels('L', channelState('L', 3, false, 90));
    const after = channelLabels('L', channelState('L', 3, true, 90));

    expect(before.header).toBe('LEFT · 3B Spectral Modulator');
    expect(after.header).toBe('LEFT · 6B Gen Lite');
  });
});

describe('Working State', () => {
  it('holds raw controls only: no mode or variant field', () => {
    const keys = Object.keys(defaultWorkingState()).map((k) => k.toLowerCase());

    expect(keys.filter((k) => k.endsWith('mode') || k.includes('variant'))).toEqual([]);
    expect(Object.keys(defaultWorkingState()).sort()).toEqual(
      Object.values(PARAMS)
        .filter((p) => p.scope === 'preset')
        .map((p) => p.id)
        .sort(),
    );
  });

  it('keeps Hold out: it is a Performance Control', () => {
    expect(Object.keys(defaultWorkingState())).not.toContain('lHold');
    expect(Object.keys(defaultWorkingState())).not.toContain('rHold');
    expect(defaultPerformanceState()).toEqual({ lHold: false, rHold: false, expression: 0, ramping: false });
  });
});

describe('Routing and Blend', () => {
  it.each([
    [1, 'L→R'],
    [2, 'L+R'],
    [3, 'R→L'],
  ] as const)('Routing position %i is %s', (position, routing) => {
    expect(deriveRouting({ ...defaultWorkingState(), routing: position })).toBe(routing);
  });

  it.each([
    [1, 'R level'],
    [2, 'L/R balance'],
    [3, 'L level'],
  ] as const)('with Routing at position %i, Blend sets the %s', (position, meaning) => {
    expect(blendMeaning({ ...defaultWorkingState(), routing: position })).toBe(meaning);
  });
});

describe('spillActive', () => {
  it.each([
    [1, 1, true],
    [3, 127, true],
    [2, 127, false],
    [1, 0, false],
  ])('routing %i with Spill %i → %s (Spill applies in series only)', (routing, spill, active) => {
    expect(spillActive({ ...defaultWorkingState(), routing, spill })).toBe(active);
  });
});

describe('effectSummary', () => {
  const both = (routing: number, lModify = 90, rModify = 20): WorkingState => ({
    ...defaultWorkingState(),
    lModeToggle: 1,
    lModify,
    rModeToggle: 2,
    rModify,
    routing,
  });

  it('names both Effects in signal order, joined by the routing', () => {
    expect(effectSummary(both(1))).toBe('1B Useful Ambience → 5A Impulse Synthesizer');
    expect(effectSummary(both(3))).toBe('5A Impulse Synthesizer → 1B Useful Ambience');
    expect(effectSummary(both(2))).toBe('1B Useful Ambience + 5A Impulse Synthesizer');
  });

  it('says No effect for a Channel whose Modify sits at noon', () => {
    expect(effectSummary(both(1, 64))).toBe('No effect → 5A Impulse Synthesizer');
  });
});

describe('usesEffect', () => {
  it('is true when either Channel derives the Effect', () => {
    const state = { ...defaultWorkingState(), lModeToggle: 1, lModify: 90, rModeToggle: 2, rModify: 20 };
    expect(usesEffect(state, '1B')).toBe(true);
    expect(usesEffect(state, '5A')).toBe(true);
    expect(usesEffect(state, '1A')).toBe(false);
  });
});
