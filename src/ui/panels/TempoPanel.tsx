import { useEffect, useRef, useState } from 'react';
import { PARAMS, RANDOM_PARAMS, isOn, switchValue, type RandomTarget } from '../../midi/map';
import { useEditorStore } from '../../store/editorStore';
import { helpFor } from '../help/ControlHelpTip';
import { SwitchButton } from '../SwitchButton';
import { commandKeys } from '../useShortcuts';
import { CcNumber } from '../CcNumber';

/** How long the Tap button flashes per tap. */
const TAP_FLASH_MS = 120;

/** Laid out as on the pedal: Left, both, Right. */
const RANDOM_TARGETS: RandomTarget[] = ['L', 'both', 'R'];

/** Space types or opens in these, so it never taps there. */
const TEXT_ENTRY = 'input:not([type="range"]), select, textarea, [contenteditable]';

/** Space presses these, but only when reached from the keyboard: a button left focused by a mouse click still lets Space tap. */
const SPACE_PRESSES = 'button, input[type="range"], [role="slider"], [role="switch"], [role="tab"]';

/** Whether Space belongs to the focused control rather than to Tap. */
function spaceBelongsTo(target: EventTarget | null, mouseFocused: Element | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(TEXT_ENTRY)) return true;
  const control = target.closest(SPACE_PRESSES);
  return !!control && control !== mouseFocused;
}

/** Tap tempo, per-Channel subdivisions, Ramping, Clock Listen, Expression and the pedal's Random triggers (SPEC.md §3.6, §5.5). */
export function TempoPanel() {
  const working = useEditorStore((s) => s.editor.working);
  const ramping = useEditorStore((s) => isOn(s.editor.performance.ramping));
  const expression = useEditorStore((s) => s.editor.performance.expression);
  const bpm = useEditorStore((s) => s.tapTempo.bpm);
  const { setParam, random } = useEditorStore.getState();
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
    // :focus-visible can't tell: Chrome turns it on for any focused control as soon as a key is pressed.
    let mouseFocused: Element | null = null;
    const onPointerDown = (e: PointerEvent) => {
      mouseFocused = e.target instanceof Element ? e.target.closest(SPACE_PRESSES) : null;
    };
    const onFocusIn = (e: FocusEvent) => {
      if (e.target !== mouseFocused) mouseFocused = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (spaceBelongsTo(e.target, mouseFocused)) return;
      // Also stops a mouse-focused button from being pressed again.
      e.preventDefault();
      tapRef.current();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const subdivision = (id: 'lSubdivision' | 'rSubdivision', side: string) => (
    <label className="subdivision" {...helpFor(PARAMS[id])}>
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
          aria-keyshortcuts="Space"
          {...helpFor(PARAMS.tap)}
          onClick={tap}
        >
          <span className="tap-label">Tap</span>
          <CcNumber>
            <span className="tap-cc">CC {PARAMS.tap.cc}</span>
          </CcNumber>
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
      <SwitchButton param={PARAMS.ramping} on={ramping} onToggle={() => setParam(PARAMS.ramping.id, switchValue(PARAMS.ramping, !ramping))} />
      <SwitchButton
        param={PARAMS.clockListen}
        on={isOn(working.clockListen)}
        onToggle={() => setParam('clockListen', switchValue(PARAMS.clockListen, !isOn(working.clockListen)))}
      />
      <label className="expression" {...helpFor(PARAMS.expression)}>
        <span className="expression-label">Expression</span>
        <input
          type="range"
          aria-label={PARAMS.expression.label}
          min={PARAMS.expression.min}
          max={PARAMS.expression.max}
          value={expression}
          onChange={(e) => setParam(PARAMS.expression.id, Number(e.target.value))}
        />
        <output className="expression-value">{expression}</output>
      </label>
      <div className="random-row" role="group" aria-label="Pedal Random">
        <span className="random-label" title={`The pedal's own Random Mode triggers, CC ${PARAMS.randomL.cc}–${PARAMS.randomBoth.cc}.`}>
          Random
        </span>
        {RANDOM_TARGETS.map((target) => {
          const param = PARAMS[RANDOM_PARAMS[target]];
          return (
            <button
              key={target}
              type="button"
              className="random-button"
              aria-label={param.label}
              aria-keyshortcuts={target === 'both' ? commandKeys('R').aria : undefined}
              {...helpFor(param)}
              onClick={() => random(target)}
            >
              {target === 'both' ? 'Both' : target}
            </button>
          );
        })}
      </div>
    </section>
  );
}
