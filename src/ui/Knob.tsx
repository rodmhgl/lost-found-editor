import type { CSSProperties } from 'react';
import type { ParamDef } from '../midi/map';
import { helpFor } from './help/ControlHelpTip';
import { useValueDrag } from './useValueDrag';
import { CcNumber } from './CcNumber';

const SWEEP_DEG = 270;

/** 92 px Channel knobs, 84 px Mix/Blend, 44 px Hidden Options. */
export type KnobSize = 'large' | 'medium' | 'small';

type Props = {
  param: ParamDef;
  value: number;
  onChange(value: number): void;
  /** Visible caption; defaults to the parameter label. Follows the Effect for Channel knobs. */
  caption?: string;
  /** Spoken readout; defaults to the raw value. */
  readout?: string;
  /** Marks noon, with A on the left and B on the right (Modify). */
  bipolar?: boolean;
  size?: KnobSize;
  /** Left Channel knobs are amber; Right and master are ink. */
  accent?: 'left' | 'ink';
};

export function Knob({ param, value, onChange, caption, readout, bipolar, size = 'large', accent = 'ink' }: Props) {
  const input = useValueDrag<HTMLDivElement>(param, value, onChange);
  const deg = ((value - param.min) / (param.max - param.min)) * SWEEP_DEG;
  const style = { '--knob-deg': `${deg}deg`, '--knob-angle': `${deg - SWEEP_DEG / 2}deg` } as CSSProperties;

  return (
    <div className={`knob knob-${size} knob-accent-${accent}`} style={style} {...helpFor(param)}>
      <div
        {...input}
        className="knob-dial"
        role="slider"
        tabIndex={0}
        aria-label={param.label}
        aria-valuemin={param.min}
        aria-valuemax={param.max}
        aria-valuenow={value}
        aria-valuetext={readout}
      >
        {param.detent !== undefined && <span className="knob-noon" aria-hidden="true" />}
        <span className="knob-disc" aria-hidden="true">
          <span className="knob-pointer" />
        </span>
        {bipolar && (
          <>
            <span className="knob-side knob-side-a" aria-hidden="true">A</span>
            <span className="knob-side knob-side-b" aria-hidden="true">B</span>
          </>
        )}
      </div>
      <div className="knob-text">
        <div className="knob-label">{caption ?? param.label}</div>
        <div className="knob-value">
          {value}
          <CcNumber>
            <span className="knob-cc">CC {param.cc}</span>
          </CcNumber>
        </div>
      </div>
    </div>
  );
}
