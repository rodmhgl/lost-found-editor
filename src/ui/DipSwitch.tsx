import { isOn, type ParamDef } from '../midi/map';

type Props = {
  param: ParamDef;
  value: number;
  onChange(value: number): void;
};

/** An on/off dip; sends 0 / 127. */
export function DipSwitch({ param, value, onChange }: Props) {
  const on = isOn(value);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="dip-switch"
      title={param.help}
      onClick={() => onChange(on ? param.min : param.max)}
    >
      <span className="dip-switch-track" aria-hidden="true" />
      {param.label}
    </button>
  );
}
