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

/** Modify's default and knob reset value: the middle of the noon dead zone. */
export const MODIFY_NOON = 64;

/**
 * Modify's noon dead zone, inclusive: no effect. Below it is Variant A, above it Variant B.
 * Measured on hardware (docs/hardware-checks.md #2): 57 is A, 58–69 no effect, 70 is B.
 */
export const MODIFY_NOON_MIN = 58;
export const MODIFY_NOON_MAX = 69;

const TOGGLE_POSITIONS = [
  { label: 'Position 1', value: 1 },
  { label: 'Position 2', value: 2 },
  { label: 'Position 3', value: 3 },
];

const SWITCH_VALUES = [
  { label: 'Off', value: 0 },
  { label: 'On', value: 127 },
];

export const PARAMS = {
  lTime: {
    id: 'lTime',
    label: 'L Time',
    cc: 14,
    kind: 'continuous',
    group: 'knob',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'Left Channel TIME; its meaning follows the Left Effect.',
  },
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
  rTime: {
    id: 'rTime',
    label: 'R Time',
    cc: 16,
    kind: 'continuous',
    group: 'knob',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'Right Channel TIME; its meaning follows the Right Effect.',
  },
  lModify: {
    id: 'lModify',
    label: 'L Modify',
    cc: 17,
    kind: 'continuous',
    group: 'knob',
    scope: 'preset',
    min: 0,
    max: 127,
    default: MODIFY_NOON,
    help: 'Bipolar: below noon selects Variant A, above noon Variant B; distance past the noon dead zone is the amount.',
  },
  rModify: {
    id: 'rModify',
    label: 'R Modify',
    cc: 19,
    kind: 'continuous',
    group: 'knob',
    scope: 'preset',
    min: 0,
    max: 127,
    default: MODIFY_NOON,
    help: 'Bipolar: below noon selects Variant A, above noon Variant B; distance past the noon dead zone is the amount.',
  },
  lModeToggle: {
    id: 'lModeToggle',
    label: 'L Mode toggle',
    cc: 21,
    kind: 'toggle3',
    values: TOGGLE_POSITIONS,
    group: 'toggle',
    scope: 'preset',
    min: 1,
    max: 3,
    default: 1,
    help: 'Selects Mode 1/2/3 for the Left Channel, or 4/5/6 with L Swap on.',
  },
  rModeToggle: {
    id: 'rModeToggle',
    label: 'R Mode toggle',
    cc: 23,
    kind: 'toggle3',
    values: TOGGLE_POSITIONS,
    group: 'toggle',
    scope: 'preset',
    min: 1,
    max: 3,
    default: 1,
    help: 'Selects Mode 4/5/6 for the Right Channel, or 1/2/3 with R Swap on.',
  },
  lSwap: {
    id: 'lSwap',
    label: 'L Swap',
    cc: 74,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'dipCustom',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Gives the Left Channel the right-hand Modes 4–6.',
  },
  rSwap: {
    id: 'rSwap',
    label: 'R Swap',
    cc: 75,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'dipCustom',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Gives the Right Channel the left-hand Modes 1–3.',
  },
  rFootswitch: {
    id: 'rFootswitch',
    label: 'R Footswitch',
    cc: 102,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'footswitch',
    // Whether footswitch states are saved per Slot is unverified (docs/hardware-checks.md #7).
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Turns the Right Channel on or off.',
  },
} as const satisfies Record<string, ParamDef>;

export type ParamId = keyof typeof PARAMS;

const byCc = new Map<number, ParamDef>(Object.values(PARAMS).map((p) => [p.cc, p]));

/** The raw controls belonging to each Channel. */
export const CHANNEL_PARAMS = {
  L: { time: 'lTime', modify: 'lModify', toggle: 'lModeToggle', swap: 'lSwap' },
  R: { time: 'rTime', modify: 'rModify', toggle: 'rModeToggle', swap: 'rSwap' },
} as const satisfies Record<'L' | 'R', Record<string, ParamId>>;

/** How the pedal reads an on/off control: 0 = off, ≥1 = on. */
export function isOn(value: number): boolean {
  return value >= 1;
}

/**
 * Rounds and clamps a value into the range the parameter accepts. Matches the pedal's own decoding:
 * toggles read 0/1 as position 1 and ≥3 as position 3; switches read ≥1 as on (sent as 127).
 */
export function clampToParam(param: ParamDef, value: number): number {
  if (param.kind === 'switch') return isOn(value) ? param.max : param.min;
  return Math.min(param.max, Math.max(param.min, Math.round(value)));
}

export function paramByCc(cc: number): ParamDef | undefined {
  return byCc.get(cc);
}
