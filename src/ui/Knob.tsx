import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clampToParam, type ParamDef } from '../midi/map';
import { TRACK_PATH, angleFor, arcPath } from './knobGeometry';

const DRAG_UNITS_PER_PX = 0.5;
const FINE_UNITS_PER_PX = 0.05;
const PAGE_STEP = 10;

type Props = {
  param: ParamDef;
  value: number;
  onChange(value: number): void;
  /** What the knob does, shown under its name, e.g. "Dry / Wet". */
  caption?: string;
  /** Labels for the two ends of the sweep, e.g. ["Dry", "Wet"]. */
  ends?: [string, string];
};

/** Spoken value: the raw number plus which end it leans toward. */
export function valueText(param: ParamDef, value: number, ends?: [string, string]): string {
  const base = `${value} of ${param.max}`;
  if (!ends) return base;
  const centre = (param.min + param.max) / 2;
  if (Math.abs(value - centre) < 1) return `${base}, balanced`;
  return `${base}, toward ${(value > centre ? ends[1] : ends[0]).toLowerCase()}`;
}

export function Knob({ param, value, onChange, caption, ends }: Props) {
  const dialRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; position: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState(false);
  const editDone = useRef(false);

  const change = (next: number) => {
    const clamped = clampToParam(param, next);
    if (clamped !== value) onChange(clamped);
  };

  // The wheel listener is attached natively so it can be non-passive and stop the page scrolling.
  const latestChange = useRef({ change, value });
  useEffect(() => {
    latestChange.current = { change, value };
  });
  useEffect(() => {
    const dial = dialRef.current!;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      const { change, value } = latestChange.current;
      change(value + (e.deltaY < 0 ? 1 : -1));
    };
    dial.addEventListener('wheel', onWheel, { passive: false });
    return () => dial.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, position: value };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // Up and right both increase; Shift switches to fine steps without jumping.
    const px = e.clientX - d.x + (d.y - e.clientY);
    const rate = e.shiftKey ? FINE_UNITS_PER_PX : DRAG_UNITS_PER_PX;
    d.position = Math.min(param.max, Math.max(param.min, d.position + px * rate));
    d.x = e.clientX;
    d.y = e.clientY;
    change(d.position);
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = {
      ArrowUp: value + 1,
      ArrowRight: value + 1,
      ArrowDown: value - 1,
      ArrowLeft: value - 1,
      PageUp: value + PAGE_STEP,
      PageDown: value - PAGE_STEP,
      Home: param.min,
      End: param.max,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    change(target);
  };

  const startEditing = () => {
    editDone.current = false;
    setEditing(true);
  };
  const finishEditing = (text: string | null) => {
    if (editDone.current) return;
    editDone.current = true;
    const typed = text === null || text.trim() === '' ? NaN : Number(text);
    if (Number.isFinite(typed)) change(typed);
    setEditing(false);
  };

  const fraction = (value - param.min) / (param.max - param.min);
  const valueArc = arcPath(fraction);

  return (
    <div className="knob">
      <div className="knob-dial-wrap">
        {dragging && (
          <div className="knob-bubble" aria-hidden="true">
            {value} <span className="knob-bubble-hint">⇧ fine</span>
          </div>
        )}
        <div
          ref={dialRef}
          className="knob-dial"
          role="slider"
          tabIndex={0}
          aria-label={param.label}
          aria-valuemin={param.min}
          aria-valuemax={param.max}
          aria-valuenow={value}
          aria-valuetext={valueText(param, value, ends)}
          title={param.help}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={() => change(param.default)}
          onKeyDown={onKeyDown}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path d={TRACK_PATH} className="knob-track" />
            {valueArc && <path d={valueArc} className="knob-arc" />}
            <circle cx="50" cy="50" r="29" className="knob-body" />
            <line
              x1="50"
              y1="25"
              x2="50"
              y2="37"
              className="knob-pointer"
              transform={`rotate(${angleFor(fraction)} 50 50)`}
            />
          </svg>
        </div>
      </div>
      {ends && (
        <div className="knob-ends" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
      <div className="knob-label">{param.label}</div>
      {caption && <div className="knob-caption">{caption}</div>}
      {editing ? (
        <input
          className="knob-value-input"
          type="text"
          inputMode="numeric"
          aria-label={`${param.label} value`}
          defaultValue={value}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => finishEditing(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== 'Escape') return;
            e.preventDefault();
            finishEditing(e.key === 'Enter' ? e.currentTarget.value : null);
            dialRef.current?.focus();
          }}
        />
      ) : (
        <button
          type="button"
          className="knob-value"
          aria-label={`Type ${param.label} value`}
          onClick={startEditing}
        >
          {value}
        </button>
      )}
    </div>
  );
}
