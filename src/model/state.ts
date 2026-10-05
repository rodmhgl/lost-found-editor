import { PARAMS, type ParamId, type PresetParamId } from '../midi/map';

// Raw controls only; Mode, Variant and Effect are derived (ADR 0001).
export type WorkingState = Record<PresetParamId, number>;

/** Performance Controls: sent to the pedal but never stored in a Preset. */
export type PerformanceState = { lHold: boolean; rHold: boolean; expression: number; ramping: boolean };

/** Every control the pedal itself holds, whatever its scope. What the Virtual Pedal simulates. */
export type PedalState = Record<ParamId, number>;

export function defaultWorkingState(): WorkingState {
  return Object.fromEntries(
    Object.values(PARAMS)
      .filter((p) => p.scope === 'preset')
      .map((p) => [p.id, p.default]),
  ) as WorkingState;
}

export function defaultPerformanceState(): PerformanceState {
  return { lHold: false, rHold: false, expression: PARAMS.expression.default, ramping: false };
}

export function defaultPedalState(): PedalState {
  return Object.fromEntries(Object.values(PARAMS).map((p) => [p.id, p.default])) as PedalState;
}
