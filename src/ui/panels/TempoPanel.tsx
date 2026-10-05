import { useEffect, useRef, useState } from 'react';
import { PARAMS, RANDOM_PARAMS, isOn, type RandomTarget } from '../../midi/map';
import { useEditorStore } from '../../store/editorStore';

/** How long the Tap button flashes per tap. */
const TAP_FLASH_MS = 120;

const RANDOM_BUTTONS: { target: RandomTarget; label: string }[] = [
  { target: 'L', label: 'L' },
  { target: 'both', label: 'Both' },
  { target: 'R', label: 'R' },
];

/** Space would type, press or toggle in these, so it only taps elsewhere. */
const SPACE_HANDLED_BY = 'input, select, textarea, button, [contenteditable], [role="slider"], [role="switch"], [role="tab"]';

/** Tap tempo, per-Channel subdivisions, Ramping, Expression and the pedal's Random triggers (SPEC.md §3.6, §5.5). */
export function TempoPanel() {
  const working = useEditorStore((s) => s.working);
  const ramping = useEditorStore((s) => s.performance.ramping);
  const expression = useEditorStore((s) => s.performance.expression);
  const bpm = useEditorStore((s) => s.tapTempo.bpm);
  const { setParam, setRamping, setExpression, random } = useEditorStore.getState();
  const [flash, setFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(flashTimer.current), []);

  const tap = () => {
    useEditorStore.getState().tap();
    setFlash(true);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(false), TAP_FLASH_MS);
  };

  // Spacebar taps (SPEC.md §5.11), unless focus is on a control that uses Space itself.
  const tapRef = useRef(tap);
  tapRef.current = tap;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest(SPACE_HANDLED_BY)) return;
      e.preventDefault();
      tapRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const subdivision = (id: 'lSubdivision' | 'rSubdivision', side: string) => (
    <label className="subdivision" title={PARAMS[id].help}>
      <span aria-hidden="true">{side} ·</span>
      <select aria-label={PARAMS[id].label} value={working[id]} onChange={(e) => setParam(id, Number(e.target.value))}>
        {PARAMS[id].values.map((v) => (
          <option key={v.value} value={v.value}>
            {v.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="card tempo-card" aria-labelledby="tempo-heading">
      <div className="card-head">
        <h2 id="tempo-heading" className="card-title">
          Tempo &amp; Performance
        </h2>
        <span className="card-note">{isOn(working.unsync) ? 'L/R unsynced' : 'shared tempo'}</span>
      </div>
      <div className="tempo-main">
        <button
          type="button"
          className={`tap-button${flash ? ' is-flashing' : ''}`}
          title={`${PARAMS.tap.help} Shortcut: Space.`}
          onClick={tap}
        >
          <span className="tap-label">Tap</span>
          <span className="tap-cc">CC {PARAMS.tap.cc}</span>
        </button>
        <div className="tempo-readouts">
          <output className="bpm" aria-label="BPM">
            {bpm ? bpm.toFixed(1) : '—'}
            <span className="bpm-unit"> BPM</span>
          </output>
          {subdivision('lSubdivision', 'L')}
          {subdivision('rSubdivision', 'R')}
        </div>
      </div>
      <button
        type="button"
        className="ramping-button"
        aria-pressed={ramping}
        title={PARAMS.ramping.help}
        onClick={() => setRamping(!ramping)}
      >
        <span className="ramping-label">Ramping · CC {PARAMS.ramping.cc}</span>
        <span className="ramping-state">{ramping ? 'On' : 'Off'}</span>
      </button>
      <label className="expression" title={`${PARAMS.expression.help} CC ${PARAMS.expression.cc}.`}>
        <span className="expression-label">Expression</span>
        <input
          type="range"
          aria-label={PARAMS.expression.label}
          min={PARAMS.expression.min}
          max={PARAMS.expression.max}
          value={expression}
          onChange={(e) => setExpression(Number(e.target.value))}
        />
        <output className="expression-value">{expression}</output>
      </label>
      <div className="random-row" role="group" aria-label="Pedal Random">
        <span className="random-label" title={`The pedal's own Random Mode triggers, CC ${PARAMS.randomL.cc}–${PARAMS.randomBoth.cc}.`}>
          Random
        </span>
        {RANDOM_BUTTONS.map(({ target, label }) => {
          const param = PARAMS[RANDOM_PARAMS[target]];
          return (
            <button
              key={target}
              type="button"
              className="random-button"
              aria-label={param.label}
              title={`${param.help} CC ${param.cc}.`}
              onClick={() => random(target)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
