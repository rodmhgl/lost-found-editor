import { useState, useSyncExternalStore } from 'react';
import { PARAMS } from '../midi/map';
import type { VirtualPedal } from '../midi/transport/virtual';
import { useEditorStore } from '../store/editorStore';

export function VirtualPedalView({ pedal }: { pedal: VirtualPedal }) {
  const { state, log } = useSyncExternalStore(pedal.subscribe, pedal.getSnapshot);
  const isOutput = useEditorStore((s) => s.output === pedal);

  // Open while it is the output, collapsed while real hardware is; the user can override
  // until the output changes again.
  const [open, setOpen] = useState(isOutput);
  const [openFor, setOpenFor] = useState(isOutput);
  if (openFor !== isOutput) {
    setOpenFor(isOutput);
    setOpen(isOutput);
  }

  return (
    <section
      className={open ? 'panel virtual-pedal' : 'panel virtual-pedal collapsed'}
      aria-labelledby="virtual-pedal-heading"
    >
      <div className="panel-header">
        <h2 id="virtual-pedal-heading">Virtual Pedal</h2>
        <button
          type="button"
          className="panel-button"
          aria-expanded={open}
          aria-controls="virtual-pedal-body"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      <div id="virtual-pedal-body" className="virtual-pedal-body" hidden={!open}>
        {!isOutput && <p className="panel-note">Not the current output, so it receives nothing.</p>}
        <dl className="pedal-state">
          <dt>{PARAMS.mix.label}</dt>
          <dd>
            <output aria-label={PARAMS.mix.label}>{state.mix}</output>
          </dd>
        </dl>
        <div className="log-header">
          <h3>Message log · newest first</h3>
          <button
            type="button"
            className="panel-button"
            onClick={() => pedal.clearLog()}
            disabled={log.length === 0}
          >
            Clear
          </button>
        </div>
        <ol className="message-log" role="log" aria-label="Message log">
          {log.map((entry) => (
            <li key={entry.id}>
              <span className="log-text">{entry.text}</span>
              {entry.count > 1 && (
                <span className="log-count" aria-label={`${entry.count} messages`}>
                  ×{entry.count}
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
