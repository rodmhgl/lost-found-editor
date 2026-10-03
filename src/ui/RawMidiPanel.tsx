import { useState } from 'react';
import { paramByCc } from '../midi/map';
import { useEditorStore, type RawMessage } from '../store/editorStore';

/** CC 56 wipes every Slot; the panel refuses it unless explicitly allowed. */
const FACTORY_RESET_CC = 56;

type Sent = { id: number; text: string };

function describe(msg: RawMessage, midiChannel: number): string {
  if (msg.kind === 'pc') return `PC ${msg.program} (MIDI channel ${midiChannel})`;
  const label = paramByCc(msg.cc)?.label;
  return `CC ${msg.cc} = ${msg.value}${label ? ` · ${label}` : ''} (MIDI channel ${midiChannel})`;
}

function byteInput(value: string, onChange: (v: string) => void, label: string) {
  return (
    <label>
      {label}
      <input type="number" min={0} max={127} required value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Sends any CC or Program Change as typed, for hardware checks (docs/hardware-checks.md). */
export function RawMidiPanel() {
  const sendRaw = useEditorStore((s) => s.sendRaw);
  const midiChannel = useEditorStore((s) => s.midiChannel);
  const [cc, setCc] = useState('52');
  const [value, setValue] = useState('127');
  const [program, setProgram] = useState('0');
  const [allowReset, setAllowReset] = useState(false);
  const [sent, setSent] = useState<Sent[]>([]);

  function send(msg: RawMessage) {
    sendRaw(msg);
    setSent((s) => [{ id: (s[0]?.id ?? 0) + 1, text: describe(msg, midiChannel) }, ...s].slice(0, 20));
  }

  const ccBlocked = Number(cc) === FACTORY_RESET_CC && !allowReset;

  return (
    <details className="panel raw-midi">
      <summary>Raw MIDI (hardware checks)</summary>
      <form
        aria-label="Send CC"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ccBlocked) send({ kind: 'cc', cc: Number(cc), value: Number(value) });
        }}
      >
        {byteInput(cc, setCc, 'CC')}
        {byteInput(value, setValue, 'Value')}
        <button type="submit" disabled={ccBlocked}>
          Send CC
        </button>
        {Number(cc) === FACTORY_RESET_CC && (
          <label className="raw-midi-danger">
            <input type="checkbox" checked={allowReset} onChange={(e) => setAllowReset(e.target.checked)} />
            CC 56 is Factory Reset and erases every Slot. Allow it.
          </label>
        )}
      </form>
      <form
        aria-label="Send Program Change"
        onSubmit={(e) => {
          e.preventDefault();
          send({ kind: 'pc', program: Number(program) });
        }}
      >
        {byteInput(program, setProgram, 'Program')}
        <button type="submit">Send PC</button>
        <span className="raw-midi-hint">PC 0 = Live, PC n = recall Slot n</span>
      </form>
      <ol className="message-log" aria-label="Sent raw MIDI">
        {sent.map((s) => (
          <li key={s.id}>{s.text}</li>
        ))}
      </ol>
    </details>
  );
}
