import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { clampToParam, type ParamDef } from '../midi/map';

const DRAG_UNITS_PER_PX = 0.5;
const SWEEP_DEG = 270;

type Props = {
  param: ParamDef;
  value: number;
  onChange(value: number): void;
  /** Visible caption; defaults to the parameter label. Follows the Effect for Channel knobs. */
  caption?: string;
  /** Visible and spoken readout; defaults to the raw value. */
  readout?: string;
  /** Marks noon, with A on the left and B on the right (Modify). */
  bipolar?: boolean;
};

export function Knob({ param, value, onChange, caption, readout, bipolar }: Props) {
  const drag = useRef<{ startY: number; startValue: number } | null>(null);

  const change = (next: number) => {
    const clamped = clampToParam(param, next);
    if (clamped !== value) onChange(clamped);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, startValue: value };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    change(drag.current.startValue + (drag.current.startY - e.clientY) * DRAG_UNITS_PER_PX);
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    change(value + step);
  };

  const angleOf = (v: number) => -SWEEP_DEG / 2 + ((v - param.min) / (param.max - param.min)) * SWEEP_DEG;
  const angle = angleOf(value);

  return (
    <div className="knob">
      <div
        className="knob-dial"
        role="slider"
        tabIndex={0}
        aria-label={param.label}
        aria-valuemin={param.min}
        aria-valuemax={param.max}
        aria-valuenow={value}
        aria-valuetext={readout}
        title={param.help}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => change(param.detent ?? param.default)}
        onKeyDown={onKeyDown}
      >
        <svg viewBox="-50 -50 100 100" aria-hidden="true">
          <circle r="40" className="knob-body" />
          {param.detent !== undefined && !bipolar && (
            <line y1="-42" y2="-49" className="knob-noon" transform={`rotate(${angleOf(param.detent)})`} />
          )}
          {bipolar && (
            <>
              <line y1="-42" y2="-49" className="knob-noon" />
              <text x="-44" y="46" className="knob-side">A</text>
              <text x="36" y="46" className="knob-side">B</text>
            </>
          )}
          <line y1="-12" y2="-36" className="knob-pointer" transform={`rotate(${angle})`} />
        </svg>
      </div>
      <div className="knob-label">{caption ?? param.label}</div>
      <div className="knob-value">{readout ?? value}</div>
    </div>
  );
}
