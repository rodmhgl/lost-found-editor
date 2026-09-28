// Single source of truth for the pedal's MIDI implementation (SPEC.md §4).
// UI code must never read CC numbers directly; it goes through this map.

export const MIDI_MAP_VERSION = 1;

/** The pedal's factory MIDI channel (SPEC.md §4). */
export const DEFAULT_MIDI_CHANNEL = 2;

export type ParamDef = {
  id: string;
  label: string;
  cc: number;
  kind: 'continuous' | 'toggle3' | 'switch' | 'trigger' | 'enum';
  values?: { label: string; value: number }[];
  group: 'knob' | 'hidden' | 'toggle' | 'dipRamp' | 'dipCustom' | 'footswitch' | 'utility';
  scope: 'preset' | 'global' | 'performance';
  min: number;
  max: number;
  default: number;
  help: string;
};

export const PARAMS = {
  mix: {
    id: 'mix',
    label: 'Mix',
    cc: 15,
    kind: 'continuous',
    group: 'knob',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'Balance between the dry signal and the total wet signal.',
  },
} as const satisfies Record<string, ParamDef>;

export type ParamId = keyof typeof PARAMS;

const byCc = new Map<number, ParamDef>(Object.values(PARAMS).map((p) => [p.cc, p]));

/** Rounds and clamps a value into the range the parameter accepts. */
export function clampToParam(param: ParamDef, value: number): number {
  return Math.min(param.max, Math.max(param.min, Math.round(value)));
}

export function paramByCc(cc: number): ParamDef | undefined {
  return byCc.get(cc);
}
