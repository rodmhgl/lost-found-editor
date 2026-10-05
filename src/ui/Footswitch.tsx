import { isOn, type ParamDef } from '../midi/map';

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
      title={param.help}
      onClick={() => onChange(on ? param.min : param.max)}
    >
      <span className="led" aria-hidden="true" />
      <span>
        <span className="footswitch-state">{on ? 'On' : 'Bypassed'}</span>
        <span className="footswitch-cc">Footswitch · CC {param.cc}</span>
      </span>
    </button>
  );
}
