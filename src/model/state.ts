import { PARAMS, type ParamId } from '../midi/map';

// Raw controls only; Mode, Variant and Effect are derived (ADR 0001).
export type WorkingState = Record<ParamId, number>;

export function defaultWorkingState(): WorkingState {
  return Object.fromEntries(Object.values(PARAMS).map((p) => [p.id, p.default])) as WorkingState;
}
