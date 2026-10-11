import { CHANNEL_PARAMS, MODIFY_NOON_MAX, MODIFY_NOON_MIN, PARAMS, RESONATOR_TYPE_VALUES, isOn } from '../midi/map';
import { EFFECTS, MODE_NAMES, type EffectId, type ModeNumber, type Variant } from './effects';
import type { WorkingState } from './state';

// Pure derivations from raw controls (ADR 0001). Nothing here is ever stored.

export type Channel = keyof typeof CHANNEL_PARAMS;

const CHANNEL_NAMES: Record<Channel, string> = { L: 'LEFT', R: 'RIGHT' };

/** Toggle position picks Mode 1–3 (left set) or 4–6 (right set); Swap moves a Channel to the other set. */
export function deriveMode(channel: Channel, state: WorkingState): ModeNumber {
  const c = CHANNEL_PARAMS[channel];
  const swapped = isOn(state[c.swap]);
  const leftSet = channel === 'L' ? !swapped : swapped;
  return (state[c.toggle] + (leftSet ? 0 : 3)) as ModeNumber;
}

export function deriveVariant(modify: number): Variant | 'none' {
  if (modify < MODIFY_NOON_MIN) return 'A';
  if (modify > MODIFY_NOON_MAX) return 'B';
  return 'none';
}

/** The Channel's Effect, or null when Modify sits at noon (no effect). */
export function deriveEffect(channel: Channel, state: WorkingState): EffectId | null {
  const variant = deriveVariant(state[CHANNEL_PARAMS[channel].modify]);
  return variant === 'none' ? null : `${deriveMode(channel, state)}${variant}`;
}

/** Distance of Modify past the noon dead zone as a whole percentage of that side's travel; 0 inside it. */
export function modifyAmount(modify: number): number {
  if (modify < MODIFY_NOON_MIN) {
    return Math.round(((MODIFY_NOON_MIN - modify) / (MODIFY_NOON_MIN - PARAMS.lModify.min)) * 100);
  }
  if (modify > MODIFY_NOON_MAX) {
    return Math.round(((modify - MODIFY_NOON_MAX) / (PARAMS.lModify.max - MODIFY_NOON_MAX)) * 100);
  }
  return 0;
}

export type Routing = (typeof PARAMS.routing.values)[number]['label'];

export function deriveRouting(state: Pick<WorkingState, 'routing'>): Routing {
  const { values } = PARAMS.routing;
  return (values.find((v) => v.value === state.routing) ?? values.find((v) => v.value === PARAMS.routing.default)!).label;
}

export type ResonatorType = (typeof RESONATOR_TYPE_VALUES)[number]['label'];

/** The voicing of a Channel's 5B Sympathetic Resonator: Hybrid, Clean or Clipped (SPEC.md §3.4). */
export function deriveResonatorType(channel: Channel, state: Pick<WorkingState, 'lResonatorType' | 'rResonatorType'>): ResonatorType {
  const param = PARAMS[CHANNEL_PARAMS[channel].resonatorType];
  return (param.values.find((v) => v.value === state[param.id]) ?? param.values.find((v) => v.value === param.default)!).label;
}

/** Spill feeds the dry signal into the second effect, so it only acts in series (SPEC.md §3.4). */
export function spillActive(state: Pick<WorkingState, 'routing' | 'spill'>): boolean {
  return deriveRouting(state) !== 'L+R' && state.spill > 0;
}

/** What Blend sets: in series the second effect's level, in parallel the L/R balance (SPEC.md §3.3). */
export function blendMeaning(state: Pick<WorkingState, 'routing'>): string {
  return { 'L→R': 'R level', 'L+R': 'L/R balance', 'R→L': 'L level' }[deriveRouting(state)];
}

export type ChannelLabels = {
  header: string;
  time: string;
  modify: string;
  modifyReadout: string;
  alt: string;
  hold: string;
};

/** Captions for a Channel's controls, following its derived Effect. */
export function channelLabels(channel: Channel, state: WorkingState): ChannelLabels {
  const name = CHANNEL_NAMES[channel];
  const effectId = deriveEffect(channel, state);
  if (!effectId) {
    const mode = deriveMode(channel, state);
    return {
      header: `${name} · ${mode} ${MODE_NAMES[mode]} · No effect`,
      time: 'Time',
      modify: 'Modify',
      modifyReadout: 'No effect',
      alt: 'Alt',
      hold: 'Hold',
    };
  }
  const effect = EFFECTS[effectId];
  const modify = state[CHANNEL_PARAMS[channel].modify];
  return {
    header: `${name} · ${effect.id} ${effect.name}`,
    time: effect.time,
    modify: effect.modify,
    modifyReadout: `${effect.variant} · ${effect.modify} ${modifyAmount(modify)}%`,
    alt: effect.alt,
    hold: effect.hold,
  };
}

/** A Channel's Effect as "1B Useful Ambience", or "No effect" with Modify at noon. */
function effectName(channel: Channel, state: WorkingState): string {
  const effectId = deriveEffect(channel, state);
  return effectId ? `${effectId} ${EFFECTS[effectId].name}` : 'No effect';
}

/** Both Channels' Effects in signal order, e.g. "1B Useful Ambience → 5A Impulse Synthesizer"; "+" in parallel. */
export function effectSummary(state: WorkingState): string {
  const l = effectName('L', state);
  const r = effectName('R', state);
  return { 'L→R': `${l} → ${r}`, 'L+R': `${l} + ${r}`, 'R→L': `${r} → ${l}` }[deriveRouting(state)];
}

/** Whether either Channel derives this Effect. */
export function usesEffect(state: WorkingState, effectId: EffectId): boolean {
  return deriveEffect('L', state) === effectId || deriveEffect('R', state) === effectId;
}
