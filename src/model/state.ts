import { PARAMS } from '../midi/map';

// Raw controls only; Mode, Variant and Effect are derived (ADR 0001).
export type WorkingState = {
  mix: number;
};

export function defaultWorkingState(): WorkingState {
  return { mix: PARAMS.mix.default };
}
