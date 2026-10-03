import { create } from 'zustand';
import { DEFAULT_MIDI_CHANNEL, type ParamId } from '../midi/map';
import { VIRTUAL_PEDAL_PORT, createVirtualPedal } from '../midi/transport/virtual';
import type { MidiPort } from '../midi/transport/types';
import { requestWebMidi, type WebMidi } from '../midi/transport/webmidi';
import { applyAction } from '../model/core';
import { defaultWorkingState, type WorkingState } from '../model/state';

export const virtualPedal = createVirtualPedal();

/** How long the Test button holds the R Footswitch on, so the LED change is visible. */
const TEST_HOLD_MS = 600;

export type WebMidiStatus = 'pending' | 'available' | 'unavailable';

type EditorStore = {
  working: WorkingState;
  midiChannel: number;
  webMidi: WebMidi | null;
  webMidiStatus: WebMidiStatus;
  /** Virtual Pedal first, then every connected Web MIDI output. */
  outputs: MidiPort[];
  outputId: string;
  setParam(id: ParamId, value: number): void;
  setMidiChannel(midiChannel: number): void;
  setOutput(id: string): void;
  isOutputConnected(): boolean;
  test(): Promise<void>;
  connectWebMidi(): Promise<void>;
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  working: defaultWorkingState(),
  midiChannel: DEFAULT_MIDI_CHANNEL,
  webMidi: null,
  webMidiStatus: 'pending',
  outputs: [VIRTUAL_PEDAL_PORT],
  outputId: VIRTUAL_PEDAL_PORT.id,
  setParam(id, value) {
    const { working, midiChannel, outputId, webMidi } = get();
    const result = applyAction(working, { type: 'setParam', id, value }, { midiChannel });
    set({ working: result.state });
    const send = outputId === VIRTUAL_PEDAL_PORT.id ? virtualPedal.send : webMidi?.send;
    result.messages.forEach((m) => send?.(m));
  },
  setMidiChannel(midiChannel) {
    set({ midiChannel });
  },
  setOutput(id) {
    get().webMidi?.selectOutput(id === VIRTUAL_PEDAL_PORT.id ? null : id);
    set({ outputId: id });
  },
  isOutputConnected() {
    const { outputId, webMidi } = get();
    return outputId === VIRTUAL_PEDAL_PORT.id || !!webMidi?.isConnected(outputId);
  },
  async test() {
    const { setParam } = get();
    setParam('rFootswitch', 127);
    await new Promise((resolve) => setTimeout(resolve, TEST_HOLD_MS));
    setParam('rFootswitch', 0);
  },
  connectWebMidi() {
    webMidiRequest ??= requestAndListen();
    return webMidiRequest;
  },
}));

/** Shared so React StrictMode's double effect asks the browser only once. */
let webMidiRequest: Promise<void> | undefined;

async function requestAndListen() {
  const set = useEditorStore.setState;
  const webMidi = await requestWebMidi();
  if (!webMidi) {
    set({ webMidiStatus: 'unavailable' });
    return;
  }
  // A new outputs array on every port change also re-renders the connection indicator.
  const refresh = () => set({ outputs: [VIRTUAL_PEDAL_PORT, ...webMidi.listOutputs()] });
  webMidi.onPortsChange(refresh);
  set({ webMidi, webMidiStatus: 'available' });
  refresh();
}
