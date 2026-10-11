import { isOn, type ParamDef } from '../midi/map';
import { helpFor } from './help/ControlHelpTip';
import { CcNumber } from './CcNumber';

type Props = {
  param: ParamDef;
  value: number;
  onChange(value: number): void;
};

/** A Channel's bypass footswitch; sends 0 / 127 and lights while engaged. */
export function Footswitch({ param, value, onChange }: Props) {
  const on = isOn(value);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={param.label}
      className="footswitch"
      {...helpFor(param)}
      onClick={() => onChange(on ? param.min : param.max)}
    >
      <span className="led" aria-hidden="true" />
      <span>
        <span className="footswitch-state">{on ? 'On' : 'Bypassed'}</span>
        <span className="footswitch-cc">
          Footswitch
          <CcNumber> · CC {param.cc}</CcNumber>
        </span>
      </span>
    </button>
  );
}
