import { useEffect, useRef, useState } from 'react';
import { PARAMS, isOn } from '../../midi/map';
import { useEditorStore } from '../../store/editorStore';

/** How long the Tap button flashes per tap. */
const TAP_FLASH_MS = 120;

/** Tap tempo, per-Channel subdivisions and Ramping (SPEC.md §3.6, §5.5). */
export function TempoPanel() {
  const working = useEditorStore((s) => s.working);
  const ramping = useEditorStore((s) => s.performance.ramping);
  const bpm = useEditorStore((s) => s.tapTempo.bpm);
  const { tap, setParam, setRamping } = useEditorStore.getState();
  const [flash, setFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(flashTimer.current), []);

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
          Tempo
        </h2>
        <span className="card-note">{isOn(working.unsync) ? 'L/R unsynced' : 'shared tempo'}</span>
      </div>
      <div className="tempo-main">
        <button
          type="button"
          className={`tap-button${flash ? ' is-flashing' : ''}`}
          title={PARAMS.tap.help}
          onClick={() => {
            tap();
            setFlash(true);
            clearTimeout(flashTimer.current);
            flashTimer.current = setTimeout(() => setFlash(false), TAP_FLASH_MS);
          }}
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
    </section>
  );
}
