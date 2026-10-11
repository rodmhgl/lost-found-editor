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
  group: 'knob' | 'hidden' | 'toggle' | 'dipRamp' | 'dipCustom' | 'footswitch' | 'tempo' | 'utility';
  scope: 'preset' | 'global' | 'performance';
  min: number;
  max: number;
  default: number;
  /** A centre the knob marks and snaps back to on double-click (e.g. flat EQ, unity Wet Volume). */
  detent?: number;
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

/** 5B Sympathetic Resonator voicings, the same for both Channels (SPEC.md §3.4). */
export const RESONATOR_TYPE_VALUES = [
  { label: 'Hybrid', value: 1 },
  { label: 'Clean', value: 2 },
  { label: 'Clipped', value: 3 },
] as const;

const SWITCH_VALUES = [
  { label: 'Off', value: 0 },
  { label: 'On', value: 127 },
];

/** Tap subdivisions (SPEC.md §4.6); the pedal reads anything above 11 as double whole, so it sends 12. */
const SUBDIVISIONS = [
  'thirty-second',
  'sixteenth',
  'triplet sixteenth',
  'eighth',
  'triplet eighth',
  'dotted eighth',
  'quarter',
  'triplet quarter',
  'dotted quarter',
  'half',
  'dotted half',
  'whole',
  'double whole',
].map((label, value) => ({ label, value }));

/** The pedal's numbered memory locations; PC n recalls Slot n (SPEC.md §4.7). */
export const SLOT_COUNT = 122;

/** Program Change 0 puts the pedal in Live mode. */
export const LIVE_PROGRAM = 0;

/** Save to Slot: value = Slot number (SPEC.md §4.6). */
export const SAVE_TO_SLOT_CC = 111;

const dip = <Id extends string>(
  id: Id,
  label: string,
  cc: number,
  group: 'dipRamp' | 'dipCustom',
  help: string,
  values: { label: string; value: number }[] = SWITCH_VALUES,
) => ({ id, label, cc, kind: 'switch', values, group, scope: 'preset', min: 0, max: 127, default: 0, help }) as const;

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
    detent: MODIFY_NOON,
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
    detent: MODIFY_NOON,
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
  // Dip switches (SPEC.md §3.5, §4.5), left to right as seen from above the pedal.
  lTimeTarget: dip('lTimeTarget', 'L Time target', 61, 'dipRamp', 'Lets ramping or an expression pedal move L Time.'),
  lModifyTarget: dip('lModifyTarget', 'L Modify target', 62, 'dipRamp', 'Lets ramping or an expression pedal move L Modify.'),
  blendTarget: dip('blendTarget', 'Blend target', 63, 'dipRamp', 'Lets ramping or an expression pedal move Blend.'),
  rModifyTarget: dip('rModifyTarget', 'R Modify target', 64, 'dipRamp', 'Lets ramping or an expression pedal move R Modify.'),
  rTimeTarget: dip('rTimeTarget', 'R Time target', 65, 'dipRamp', 'Lets ramping or an expression pedal move R Time.'),
  bounce: dip('bounce', 'Bounce', 66, 'dipRamp', 'Ramping moves the targets back and forth continuously, instead of once when the pedal turns on.'),
  sweep: dip(
    'sweep',
    'Sweep',
    67,
    'dipRamp',
    'Where the ramp or expression range sits: below the knob’s position (B) or above it (T).',
    [
      { label: 'B', value: 0 },
      { label: 'T', value: 127 },
    ],
  ),
  polarity: dip(
    'polarity',
    'Polarity',
    68,
    'dipRamp',
    'Which way an expression pedal moves the targets: forward (F) or reversed (R).',
    [
      { label: 'F', value: 0 },
      { label: 'R', value: 127 },
    ],
  ),
  miso: dip('miso', 'Miso', 71, 'dipCustom', 'Mono in, stereo out: spreads a mono input across both outputs.'),
  spreadDip: dip('spreadDip', 'Spread dip', 72, 'dipCustom', 'Turns on stereo processing; each Mode makes its own stereo image. The Spread Hidden Option picks which Channels get it.'),
  latch: dip('latch', 'Latch', 73, 'dipCustom', 'On the pedal, makes footswitch Hold latch instead of acting while held. Makes no difference over MIDI.'),
  lSwap: dip('lSwap', 'L Swap', 74, 'dipCustom', 'Gives the Left Channel the right-hand Modes 4–6.'),
  rSwap: dip('rSwap', 'R Swap', 75, 'dipCustom', 'Gives the Right Channel the left-hand Modes 1–3.'),
  unsync: dip('unsync', 'Unsync', 76, 'dipCustom', 'Gives each Channel its own tempo, for free-running effects and a smoother TIME knob.'),
  trails: dip('trails', 'Trails', 77, 'dipCustom', 'Lets the effects fade out naturally after the pedal is bypassed.'),
  bank: dip('bank', 'Bank', 78, 'dipCustom', 'Moves the preset toggle to Toggle Slots 3 and 4.'),
  blend: {
    id: 'blend',
    label: 'Blend',
    cc: 18,
    kind: 'continuous',
    group: 'knob',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'In series, the level of the second effect; in parallel, the balance between Left and Right.',
  },
  routing: {
    id: 'routing',
    label: 'Routing',
    cc: 22,
    kind: 'toggle3',
    values: [
      { label: 'L→R', value: 1 },
      { label: 'L+R', value: 2 },
      { label: 'R→L', value: 3 },
    ],
    group: 'toggle',
    scope: 'preset',
    min: 1,
    max: 3,
    default: 1,
    help: 'L→R: Left into Right (series). L+R: side by side (parallel). R→L: Right into Left (series).',
  },
  // Hidden Options (SPEC.md §3.4, §4.2). Defaults from the pedal manual's Hidden Options page;
  // the manual gives none for ALT or Ramp Speed, so noon is assumed.
  rampSpeed: {
    id: 'rampSpeed',
    label: 'Ramp Speed',
    cc: 20,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'How fast ramping moves; on the pedal, the MIX knob sets this while ramping.',
  },
  lAlt: {
    id: 'lAlt',
    label: 'L Alt',
    cc: 24,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'A third, Effect-specific control for the Left Channel; its meaning follows the Left Effect.',
  },
  spill: {
    id: 'spill',
    label: 'Spill',
    cc: 25,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Series routing only: feeds the dry signal into the second effect too. None to unity.',
  },
  rAlt: {
    id: 'rAlt',
    label: 'R Alt',
    cc: 26,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    help: 'A third, Effect-specific control for the Right Channel; its meaning follows the Right Effect.',
  },
  lEq: {
    id: 'lEq',
    label: 'L EQ',
    cc: 27,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    detent: 64,
    help: 'Left Channel tone: counter-clockwise darker, clockwise brighter, noon flat.',
  },
  glue: {
    id: 'glue',
    label: 'Glue',
    cc: 28,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'End-of-chain compression that turns to overdrive as it rises. None to max.',
  },
  rEq: {
    id: 'rEq',
    label: 'R EQ',
    cc: 29,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    detent: 64,
    help: 'Right Channel tone: counter-clockwise darker, clockwise brighter, noon flat.',
  },
  wetVolume: {
    id: 'wetVolume',
    label: 'Wet Volume',
    cc: 30,
    kind: 'continuous',
    group: 'hidden',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 64,
    detent: 64,
    help: 'Level of the wet signal; noon is about unity.',
  },
  spread: {
    id: 'spread',
    label: 'Spread',
    cc: 32,
    kind: 'toggle3',
    values: [
      { label: 'L only', value: 1 },
      { label: 'Both', value: 2 },
      { label: 'R only', value: 3 },
    ],
    group: 'hidden',
    scope: 'preset',
    min: 1,
    max: 3,
    default: 2,
    help: 'Which Channels get stereo spread (with the Spread dip on): Left only, both, or Right only.',
  },
  // Firmware 2.0 (SPEC.md §4.3): older firmware ignores CC 31 and CC 33. CC 31 is undocumented but confirmed by hardware check #16.
  lResonatorType: {
    id: 'lResonatorType',
    label: 'L Resonator Type',
    cc: 31,
    kind: 'toggle3',
    values: [...RESONATOR_TYPE_VALUES],
    group: 'hidden',
    scope: 'preset',
    min: 1,
    max: 3,
    default: 2,
    help: 'Voicing of the 5B Sympathetic Resonator on the Left Channel, where L Swap puts it (firmware 2.0+). Hybrid sits between the two; Clean is the original, compressed voicing; Clipped soft-clips the resonators for saturation.',
  },
  rResonatorType: {
    id: 'rResonatorType',
    label: 'R Resonator Type',
    cc: 33,
    kind: 'toggle3',
    values: [...RESONATOR_TYPE_VALUES],
    group: 'hidden',
    scope: 'preset',
    min: 1,
    max: 3,
    default: 2,
    help: 'Voicing of the 5B Sympathetic Resonator on the Right Channel (firmware 2.0+). Hybrid sits between the two; Clean is the original, compressed voicing; Clipped soft-clips the resonators for saturation.',
  },
  rFootswitch: {
    id: 'rFootswitch',
    label: 'R Footswitch',
    cc: 102,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'footswitch',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Turns the Right Channel on or off.',
  },
  lFootswitch: {
    id: 'lFootswitch',
    label: 'L Footswitch',
    cc: 103,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'footswitch',
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Turns the Left Channel on or off.',
  },
  lHold: {
    id: 'lHold',
    label: 'L Hold',
    cc: 105,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'footswitch',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 0,
    help: 'Engages the Left Effect’s Hold while pressed, like holding the left footswitch.',
  },
  rHold: {
    id: 'rHold',
    label: 'R Hold',
    cc: 106,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'footswitch',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 0,
    help: 'Engages the Right Effect’s Hold while pressed, like holding the right footswitch.',
  },
  // Tempo (SPEC.md §3.6, §4.6).
  lSubdivision: {
    id: 'lSubdivision',
    label: 'L Subdivision',
    cc: 53,
    kind: 'enum',
    values: SUBDIVISIONS,
    group: 'tempo',
    scope: 'preset',
    min: 0,
    max: 12,
    default: 6,
    help: 'How the Left Channel divides the tapped tempo.',
  },
  rSubdivision: {
    id: 'rSubdivision',
    label: 'R Subdivision',
    cc: 54,
    kind: 'enum',
    values: SUBDIVISIONS,
    group: 'tempo',
    scope: 'preset',
    min: 0,
    max: 12,
    default: 6,
    help: 'How the Right Channel divides the tapped tempo.',
  },
  ramping: {
    id: 'ramping',
    label: 'Ramping',
    cc: 52,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'tempo',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 0,
    // CC 52 is "Stop Ramping" in the manual: 0 stops the ramp, ≥1 lets it run (hardware check #1).
    help: 'Lets ramping run (On) or stops it (Off).',
  },
  tap: {
    id: 'tap',
    label: 'Tap Tempo',
    cc: 93,
    kind: 'trigger',
    group: 'tempo',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 127,
    help: 'Tap the tempo (or press Space). Ignored while the pedal follows MIDI clock.',
  },
  expression: {
    id: 'expression',
    label: 'Expression',
    cc: 100,
    kind: 'continuous',
    group: 'tempo',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 0,
    help: 'Moves the Ramp / Expression targets like an expression pedal, from heel (0) to toe (127).',
  },
  clockListen: {
    id: 'clockListen',
    label: 'Clock Listen',
    cc: 51,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'tempo',
    // Saved per Slot (hardware check #8), so it belongs to the Preset.
    scope: 'preset',
    min: 0,
    max: 127,
    default: 0,
    help: 'Makes the pedal follow incoming MIDI clock. Saved with the Preset.',
  },
  // Global Settings (SPEC.md §5.5): pedal settings that no Preset changes.
  dryKill: {
    id: 'dryKill',
    label: 'Dry Kill',
    cc: 57,
    kind: 'switch',
    values: SWITCH_VALUES,
    group: 'utility',
    scope: 'global',
    min: 0,
    max: 127,
    default: 0,
    help: 'Removes the dry signal from the output, for wet/dry setups. Not part of any Preset.',
  },
  factoryReset: {
    id: 'factoryReset',
    label: 'Factory Reset',
    cc: 56,
    kind: 'trigger',
    group: 'utility',
    scope: 'global',
    min: 0,
    max: 127,
    default: 127,
    help: 'Erases every Slot and returns the pedal to its factory settings.',
  },
  // The pedal's own Random triggers (SPEC.md §4.6): the editor can't know what they pick.
  randomL: {
    id: 'randomL',
    label: 'Random L Mode',
    cc: 112,
    kind: 'trigger',
    group: 'utility',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 127,
    help: 'The pedal picks a random Left Mode. The editor can no longer tell which.',
  },
  randomR: {
    id: 'randomR',
    label: 'Random R Mode',
    cc: 113,
    kind: 'trigger',
    group: 'utility',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 127,
    help: 'The pedal picks a random Right Mode. The editor can no longer tell which.',
  },
  randomBoth: {
    id: 'randomBoth',
    label: 'Random Both Modes',
    cc: 114,
    kind: 'trigger',
    group: 'utility',
    scope: 'performance',
    min: 0,
    max: 127,
    default: 127,
    help: 'The pedal picks random Modes for both Channels. The editor can no longer tell which.',
  },
} as const satisfies Record<string, ParamDef>;

export type ParamId = keyof typeof PARAMS;

/** Params saved in a Preset, and so held in the Working State. */
export type PresetParamId = {
  [K in ParamId]: (typeof PARAMS)[K]['scope'] extends 'preset' ? K : never;
}[ParamId];

/** Params with a value the editor holds: every one but the triggers, which only fire. */
export type SettableParamId = {
  [K in ParamId]: (typeof PARAMS)[K]['kind'] extends 'trigger' ? never : K;
}[ParamId];

/** Params any value fires (Tap, Random, Factory Reset): they hold no value. */
export type TriggerParamId = Exclude<ParamId, SettableParamId>;

/** Performance Controls with a value: Hold, Ramping and Expression. */
export type PerformanceParamId = {
  [K in SettableParamId]: (typeof PARAMS)[K]['scope'] extends 'performance' ? K : never;
}[SettableParamId];

/** Global Settings sent as a CC: Dry Kill. */
export type GlobalParamId = {
  [K in SettableParamId]: (typeof PARAMS)[K]['scope'] extends 'global' ? K : never;
}[SettableParamId];

const byCc = new Map<number, ParamDef>(Object.values(PARAMS).map((p) => [p.cc, p]));

/** The raw controls belonging to each Channel. */
export const CHANNEL_PARAMS = {
  L: { time: 'lTime', modify: 'lModify', toggle: 'lModeToggle', swap: 'lSwap', footswitch: 'lFootswitch', hold: 'lHold', alt: 'lAlt', eq: 'lEq', resonatorType: 'lResonatorType' },
  R: { time: 'rTime', modify: 'rModify', toggle: 'rModeToggle', swap: 'rSwap', footswitch: 'rFootswitch', hold: 'rHold', alt: 'rAlt', eq: 'rEq', resonatorType: 'rResonatorType' },
} as const satisfies Record<'L' | 'R', Record<string, ParamId>>;

/** What a pedal Random trigger affects: one Channel or both. */
export type RandomTarget = 'L' | 'R' | 'both';

/** The Random trigger for each target (CC 112–114). */
export const RANDOM_PARAMS = { L: 'randomL', R: 'randomR', both: 'randomBoth' } as const satisfies Record<RandomTarget, ParamId>;

/** The target a Random trigger param fires, or undefined for any other param. */
export function randomTargetOf(id: string): RandomTarget | undefined {
  return (Object.keys(RANDOM_PARAMS) as RandomTarget[]).find((t) => RANDOM_PARAMS[t] === id);
}

/** How the pedal reads an on/off control: 0 = off, ≥1 = on. */
export function isOn(value: number): boolean {
  return value >= 1;
}

/** The value that turns an on/off control on (its max) or off (its min). */
export function switchValue(param: ParamDef, on: boolean): number {
  return on ? param.max : param.min;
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
