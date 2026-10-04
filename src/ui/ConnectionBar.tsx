import { useEffect, useState } from 'react';
import { useEditorStore } from '../store/editorStore';
import { SYNC_STATUS_LABELS } from '../store/sync';

const MIDI_CHANNELS = Array.from({ length: 16 }, (_, i) => i + 1);

/** Output, MIDI channel, connection indicator, Test, Send All and Sync Status (SPEC.md §5.1, §5.2). */
export function ConnectionBar() {
  const {
    outputs,
    outputId,
    midiChannel,
    webMidiStatus,
    syncStatus,
    autoSendAll,
    sendingAll,
    setOutput,
    setMidiChannel,
    setAutoSendAll,
    sendAll,
    test,
    connectWebMidi,
  } = useEditorStore();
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
      <button
        type="button"
        disabled={!connected || sendingAll}
        title="Sends every control in the editor to the pedal, so the two match."
        onClick={() => sendAll()}
      >
        Send All
      </button>
      <label>
        <input type="checkbox" checked={autoSendAll} onChange={(e) => setAutoSendAll(e.target.checked)} />
        Send All on connect
      </label>
      <output
        className={`sync-status is-${syncStatus}`}
        aria-label="Sync Status"
        title="How far the editor trusts that the pedal matches the screen. Touching the pedal's own controls isn't detected."
      >
        {SYNC_STATUS_LABELS[syncStatus]}
      </output>
      {webMidiStatus === 'unavailable' && (
        <p className="connection-note" role="status">
          Web MIDI is unavailable — use Chrome or Edge and allow MIDI access. The Virtual Pedal still works.
        </p>
      )}
    </section>
  );
}
