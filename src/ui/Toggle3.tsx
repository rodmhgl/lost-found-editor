import type { ReactNode } from 'react';
import type { ParamDef } from '../midi/map';

type Props = {
  param: ParamDef;
  value: number;
  onChange(value: number): void;
  /** What the current position selects, e.g. "Mode 3 · Warp" or a routing diagram. */
  caption: ReactNode;
  /** Name each position by its label (e.g. "L+R") instead of its number. */
  named?: boolean;
};

/** A 3-position toggle; sends positions 1/2/3. */
export function Toggle3({ param, value, onChange, caption, named }: Props) {
  return (
    <fieldset className="toggle3" title={param.help}>
      <legend>{param.label}</legend>
      <div className="toggle3-positions">
        {(param.values ?? []).map((pos) => (
          <label key={pos.value}>
            <input
              type="radio"
              name={param.id}
              value={pos.value}
              checked={value === pos.value}
              onChange={() => onChange(pos.value)}
            />
            {named ? pos.label : pos.value}
          </label>
        ))}
      </div>
      <div className="toggle3-caption">{caption}</div>
    </fieldset>
  );
}
