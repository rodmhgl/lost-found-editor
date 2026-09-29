import { create } from 'zustand';
import { DEFAULT_MIDI_CHANNEL, type ParamId } from '../midi/map';
import type { MidiMessage } from '../midi/encode';
import { createVirtualPedal } from '../midi/transport/virtual';
import type { MidiTransport } from '../midi/transport/types';
import { applyAction } from '../model/core';
import { defaultWorkingState, type WorkingState } from '../model/state';
import { createThrottledSender } from './throttle';

export const virtualPedal = createVirtualPedal();

type EditorStore = {
  working: WorkingState;
  midiChannel: number;
  output: MidiTransport;
  setParam(id: ParamId, value: number): void;
  setOutput(output: MidiTransport): void;
};

export const useEditorStore = create<EditorStore>((set, get) => {
  // Reads the output at send time, so a held message follows an output change.
  const sendThrottled = createThrottledSender<ParamId, MidiMessage>((m) => get().output.send(m));

  return {
    working: defaultWorkingState(),
    midiChannel: DEFAULT_MIDI_CHANNEL,
    output: virtualPedal,
    setParam(id, value) {
      const { working, midiChannel } = get();
      const result = applyAction(working, { type: 'setParam', id, value }, { midiChannel });
      set({ working: result.state });
      result.messages.forEach((m) => sendThrottled(id, m));
    },
    setOutput(output) {
      set({ output });
    },
  };
});
