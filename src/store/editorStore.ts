import { create } from 'zustand';
import { controlChange, programChange, type MidiMessage } from '../midi/encode';
import { DEFAULT_MIDI_CHANNEL, clampToParam, isOn, paramByCc, type PresetParamId } from '../midi/map';
import { VIRTUAL_PEDAL_PORT, createVirtualPedal } from '../midi/transport/virtual';
import type { MidiPort } from '../midi/transport/types';
import { requestWebMidi, type WebMidi } from '../midi/transport/webmidi';
import { applyAction, applyHold } from '../model/core';
import type { Channel } from '../model/derive';
import {
  defaultPerformanceState,
  defaultWorkingState,
  type PerformanceState,
  type WorkingState,
} from '../model/state';

export const virtualPedal = createVirtualPedal();

/** How long the Test button holds the R Footswitch on, so the LED change is visible. */
const TEST_HOLD_MS = 600;

export type RawMessage = { kind: 'cc'; cc: number; value: number } | { kind: 'pc'; program: number };

export type WebMidiStatus = 'pending' | 'available' | 'unavailable';

type EditorStore = {
  working: WorkingState;
  midiChannel: number;
  webMidi: WebMidi | null;
  webMidiStatus: WebMidiStatus;
  /** Virtual Pedal first, then every connected Web MIDI output. */
  outputs: MidiPort[];
  outputId: string;
  performance: PerformanceState;
  setParam(id: PresetParamId, value: number): void;
  /** Engages (on) or releases a Channel's Hold. */
  setHold(channel: Channel, on: boolean): void;
  /** Raw MIDI for hardware checks. Sent as typed; a CC in the MIDI map also updates the Working State. */
  sendRaw(msg: RawMessage): void;
  setMidiChannel(midiChannel: number): void;
  setOutput(id: string): void;
  isOutputConnected(): boolean;
  test(): Promise<void>;
  connectWebMidi(): Promise<void>;
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  working: defaultWorkingState(),
  performance: defaultPerformanceState(),
  midiChannel: DEFAULT_MIDI_CHANNEL,
  webMidi: null,
  webMidiStatus: 'pending',
  outputs: [VIRTUAL_PEDAL_PORT],
  outputId: VIRTUAL_PEDAL_PORT.id,
  setParam(id, value) {
    const { working, midiChannel } = get();
    const result = applyAction(working, { type: 'setParam', id, value }, { midiChannel });
    set({ working: result.state });
    result.messages.forEach((m) => sendToOutput(m));
  },
  setHold(channel, on) {
    const { performance, midiChannel } = get();
    const result = applyHold(performance, { channel, on }, { midiChannel });
    set({ performance: result.performance });
    result.messages.forEach((m) => sendToOutput(m));
  },
  sendRaw(msg) {
    const { working, performance, midiChannel } = get();
    if (msg.kind === 'pc') return sendToOutput(programChange(midiChannel, msg.program));
    // Send exactly what was typed; mirror a mapped CC into editor state as the pedal would read it.
    const param = paramByCc(msg.cc);
    if (param?.scope === 'preset') set({ working: { ...working, [param.id]: clampToParam(param, msg.value) } });
    else if (param && param.id in performance) set({ performance: { ...performance, [param.id]: isOn(msg.value) } });
    sendToOutput(controlChange(midiChannel, msg.cc, msg.value));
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

function sendToOutput(bytes: MidiMessage) {
  const { outputId, webMidi } = useEditorStore.getState();
  if (outputId === VIRTUAL_PEDAL_PORT.id) virtualPedal.send(bytes);
  else webMidi?.send(bytes);
}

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
