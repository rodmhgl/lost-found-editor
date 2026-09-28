import { create } from 'zustand';
import { DEFAULT_MIDI_CHANNEL, type ParamId } from '../midi/map';
import { createVirtualPedal } from '../midi/transport/virtual';
import type { MidiTransport } from '../midi/transport/types';
import { applyAction } from '../model/core';
import { defaultWorkingState, type WorkingState } from '../model/state';

export const virtualPedal = createVirtualPedal();

type EditorStore = {
  working: WorkingState;
  midiChannel: number;
  output: MidiTransport;
  setParam(id: ParamId, value: number): void;
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  working: defaultWorkingState(),
  midiChannel: DEFAULT_MIDI_CHANNEL,
  output: virtualPedal,
  setParam(id, value) {
    const { working, midiChannel, output } = get();
    const result = applyAction(working, { type: 'setParam', id, value }, { midiChannel });
    set({ working: result.state });
    result.messages.forEach((m) => output.send(m));
  },
}));
