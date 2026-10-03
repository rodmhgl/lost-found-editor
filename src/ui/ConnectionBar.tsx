import { useEffect, useState } from 'react';
import { useEditorStore } from '../store/editorStore';

const MIDI_CHANNELS = Array.from({ length: 16 }, (_, i) => i + 1);

/** Output, MIDI channel, connection indicator and Test (SPEC.md §5.1). */
export function ConnectionBar() {
  const { outputs, outputId, midiChannel, webMidiStatus, setOutput, setMidiChannel, test, connectWebMidi } =
    useEditorStore();
  // Subscribing to `outputs` above re-renders this on every hot-plug, which re-reads the connection state.
  const connected = useEditorStore.getState().isOutputConnected();
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    connectWebMidi();
  }, [connectWebMidi]);

  const selectedMissing = !outputs.some((p) => p.id === outputId);

  return (
    <section className="panel connection-bar" aria-label="Connection">
      <label>
        MIDI output
        <select value={outputId} onChange={(e) => setOutput(e.target.value)}>
          {outputs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          {selectedMissing && <option value={outputId}>(unplugged)</option>}
        </select>
      </label>
      <label>
        MIDI channel
        <select value={midiChannel} onChange={(e) => setMidiChannel(Number(e.target.value))}>
          {MIDI_CHANNELS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <output className={`connection-status ${connected ? 'is-connected' : 'is-disconnected'}`} aria-label="Connection status">
        {connected ? 'Connected' : 'Disconnected'}
      </output>
      <button
        type="button"
        disabled={!connected || testing}
        title="Turns the R Footswitch on, then off, so you can see its LED change."
        onClick={async () => {
          setTesting(true);
          await test();
          setTesting(false);
        }}
      >
        Test
      </button>
      {webMidiStatus === 'unavailable' && (
        <p className="connection-note" role="status">
          Web MIDI is unavailable — use Chrome or Edge and allow MIDI access. The Virtual Pedal still works.
        </p>
      )}
    </section>
  );
}
