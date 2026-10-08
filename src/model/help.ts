import { CHANNEL_PARAMS, PARAMS, type ParamDef, type ParamId, type SettableParamId } from '../midi/map';
import { valueOf, type EditorState } from './core';
import { blendMeaning, channelLabels, deriveEffect, deriveMode, type Channel } from './derive';
import { EFFECTS, MODE_NAMES } from './effects';

// What the help shows for a control (SPEC.md §5.10): its name, CC, current value and meaning, and a
// plain-language description. A Channel's TIME, MODIFY, ALT and Hold follow its derived Effect.

export type ControlHelp = {
  /** The param's label, plus the Effect's caption for a Channel's TIME, MODIFY, ALT or Hold. */
  name: string;
  cc: number;
  /** The raw value the editor holds; null for a trigger, which holds none. */
  value: number | null;
  /** What that value means, e.g. "B · Decay 41%", "Position 2 · Mode 5 Synth", "On". */
  meaning: string;
  description: string;
};

/** The Channel controls whose meaning the Effect decides. */
type EffectRole = 'time' | 'modify' | 'alt' | 'hold';
const EFFECT_ROLES: EffectRole[] = ['time', 'modify', 'alt', 'hold'];

const CHANNEL_NAMES: Record<Channel, string> = { L: 'Left', R: 'Right' };

/** The Channel and role of a param the Effect decides, if it is one. */
function effectRole(id: ParamId): { channel: Channel; role: EffectRole } | undefined {
  for (const channel of ['L', 'R'] as const) {
    const role = EFFECT_ROLES.find((r) => CHANNEL_PARAMS[channel][r] === id);
    if (role) return { channel, role };
  }
  return undefined;
}

const percent = (param: ParamDef, value: number) => `${Math.round(((value - param.min) / (param.max - param.min)) * 100)}%`;

/** A value's meaning, before any Effect is considered. */
function plainMeaning(param: ParamDef, value: number, state: EditorState): string {
  if (param.kind === 'continuous') {
    if (param.id === 'blend') return `${blendMeaning(state.working)} ${percent(param, value)}`;
    if (param.detent !== undefined) {
      const offset = value - param.detent;
      return offset === 0 ? 'Noon' : `Noon ${offset > 0 ? '+' : '−'}${Math.abs(offset)}`;
    }
    return percent(param, value);
  }
  return param.values?.find((v) => v.value === value)?.label ?? String(value);
}

/** Help for a control, read against the editor's current state. */
export function describeControl(id: ParamId, state: EditorState): ControlHelp {
  const param: ParamDef = PARAMS[id];
  if (param.kind === 'trigger') {
    return { name: param.label, cc: param.cc, value: null, meaning: 'Any value fires it', description: param.help };
  }
  const value = valueOf(state, id as SettableParamId);
  const base = { name: param.label, cc: param.cc, value, meaning: plainMeaning(param, value, state), description: param.help };

  const toggleOf = (['L', 'R'] as const).find((c) => CHANNEL_PARAMS[c].toggle === id);
  if (toggleOf) {
    const mode = deriveMode(toggleOf, state.working);
    return { ...base, meaning: `Position ${value} · Mode ${mode} ${MODE_NAMES[mode]}` };
  }

  const owner = effectRole(id);
  if (!owner) return base;
  const { channel, role } = owner;
  const effectId = deriveEffect(channel, state.working);
  if (!effectId) {
    return {
      ...base,
      meaning: role === 'modify' ? 'No effect' : base.meaning,
      description: `${param.help} Modify is at noon, so the ${CHANNEL_NAMES[channel]} Channel has no Effect.`,
    };
  }
  const effect = EFFECTS[effectId];
  const meaning = {
    time: `${effect.time} ${base.meaning}`,
    modify: channelLabels(channel, state.working).modifyReadout,
    alt: `${effect.alt} ${base.meaning}`,
    hold: base.meaning,
  }[role];
  return { ...base, name: `${param.label} · ${effect[role]}`, meaning, description: effect.help[role] };
}
