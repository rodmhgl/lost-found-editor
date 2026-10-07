import { create } from 'zustand';
import { controlChange, programChange, type MidiMessage } from '../midi/encode';
import {
  DEFAULT_MIDI_CHANNEL,
  PARAMS,
  clampToParam,
  isOn,
  LIVE_PROGRAM,
  paramByCc,
  randomTargetOf,
  SAVE_TO_SLOT_CC,
  type PresetParamId,
  type RandomTarget,
} from '../midi/map';
import { createThrottle } from '../midi/throttle';
import { VIRTUAL_PEDAL_PORT, createVirtualPedal, type VirtualPedal } from '../midi/transport/virtual';
import type { MidiPort } from '../midi/transport/types';
import { requestWebMidi, type WebMidi } from '../midi/transport/webmidi';
import {
  applyAction,
  applyExpression,
  applyHold,
  applyRamping,
  encodeDryKill,
  encodeFactoryReset,
  encodeLive,
  encodeMidiChannelSetup,
  encodeParam,
  encodeRandom,
  encodeRecall,
  encodeStore,
  encodeTap,
  sendAllOrder,
} from '../model/core';
import type { Channel } from '../model/derive';
import { EMPTY_SLOT_MAP, forgetSlot, recordStore, type SlotMap, type SlotOrigin } from '../model/slotMap';
import { isSlot } from '../model/slots';
import { INITIAL_TAP_STATE, nextTap, type TapState } from '../model/tempo';
import {
  defaultPerformanceState,
  defaultWorkingState,
  type PerformanceState,
  type WorkingState,
} from '../model/state';
import * as history from './history';
import { logSent, type SentMessage } from './monitor';
import {
  INITIAL_SYNC_STATUS,
  NO_UNKNOWN_MODES,
  nextSync,
  type SyncEvent,
  type SyncStatus,
  type UnknownModes,
} from './sync';

/** How long the Test button holds the R Footswitch on, so the LED change is visible. */
const TEST_HOLD_MS = 600;

/** Gap between Send All messages (SPEC.md §5.1). */
export const DEFAULT_SEND_THROTTLE_MS = 2;

/** Continuous controls send at most one message per this many ms each (SPEC.md §5.11). */
const CONTINUOUS_SEND_MS = 5;

export type RawMessage = { kind: 'cc'; cc: number; value: number } | { kind: 'pc'; program: number };

export type WebMidiStatus = 'pending' | 'available' | 'unavailable';

type EditorStore = {
  working: WorkingState;
  /** A Global Setting: the MIDI channel the editor sends on, which should be the pedal's. */
  midiChannel: number;
  /** A Global Setting: no Preset changes it, and Send All never sends it. */
  dryKill: boolean;
  webMidi: WebMidi | null;
  webMidiStatus: WebMidiStatus;
  /** Virtual Pedal first, then every connected Web MIDI output. */
  outputs: MidiPort[];
  outputId: string;
  performance: PerformanceState;
  syncStatus: SyncStatus;
  /** Channels whose Mode a Random trigger or unknown recall has hidden from the editor. */
  unknownModes: UnknownModes;
  /** Send All whenever an output is connected or reconnected. */
  autoSendAll: boolean;
  /** Gap between Send All messages, in ms. */
  sendThrottleMs: number;
  sendingAll: boolean;
  /** Outgoing messages for the MIDI Monitor, newest first. */
  sent: SentMessage[];
  /** The Slot the Slot controls act on, 1–122. */
  selectedSlot: number;
  /** What the editor believes each Slot holds: what it last stored there. Never confirmed by the pedal. */
  slotMap: SlotMap;
  tapTempo: TapState;
  history: history.History;
  canUndo: boolean;
  canRedo: boolean;
  /** Edits a Working State control and sends it. Undoable unless `undoable: false`. */
  setParam(id: PresetParamId, value: number, options?: { undoable?: boolean }): void;
  /** Starts a knob drag: every edit until `endGesture` undoes as one step. */
  beginGesture(): void;
  endGesture(): void;
  /** Steps the Working State back one edit (or knob drag) and sends what changed. */
  undo(): void;
  redo(): void;
  /**
   * Replaces the whole Working State (a recalled Preset, or New) and sends it with Send All. The Sync Status is
   * Possibly Stale until that finishes, and stays so with no output connected. Resolves like `sendAll`.
   * Clears the undo history: it is cleared whenever the pedal's whole state is replaced in a way the editor can't
   * follow (here, until Send All finishes; also a Slot recall and going Live), and kept when only some controls become
   * uncertain (Random, Factory Reset).
   */
  loadWorking(working: WorkingState): Promise<boolean>;
  /** Engages (on) or releases a Channel's Hold. */
  setHold(channel: Channel, on: boolean): void;
  /** Turns ramping on (127) or off (0). A Performance Control. */
  setRamping(on: boolean): void;
  /** Moves the Expression targets (0–127). A Performance Control, throttled like a knob. */
  setExpression(value: number): void;
  /** Sends Tap Tempo and updates the editor's own BPM. */
  tap(): void;
  /** Fires the pedal's own Random trigger. The editor can't know the result, so the Sync Status becomes Unknown. */
  random(target: RandomTarget): void;
  selectSlot(slot: number): void;
  /**
   * Recalls a Slot with PC n. A Slot the Slot Map knows makes its snapshot the Working State, In Sync; any other
   * Slot could hold anything: Unknown. Clears the undo history, by the rule on `loadWorking`: the recalled Slot
   * replaces the pedal's whole state, so undoing an earlier edit would send one CC into it and leave a mix of two states.
   */
  recallSlot(slot: number): void;
  /**
   * Send All, then Save to Slot (CC 111 = n), and records it in the Slot Map as coming from `origin`. Given
   * `working`, stores that instead: it becomes the Working State first, as with `loadWorking`. The UI confirms first;
   * not undoable. Resolves false, storing nothing, if the Send All was abandoned.
   */
  storeSlot(slot: number, origin: SlotOrigin, working?: WorkingState): Promise<boolean>;
  /** Sends PC 0: the pedal follows its physical controls, which the editor can't read. Clears the undo history. */
  goLive(): void;
  /** Turns Dry Kill on or off (CC 57). */
  setDryKill(on: boolean): void;
  /** Sends Factory Reset (CC 56), erasing every Slot and so the Slot Map. The UI confirms first; not undoable. */
  factoryReset(): void;
  /**
   * The MIDI channel wizard's power-up step is done by hand on a real pedal. The Virtual Pedal has no power
   * lead to pull, so this simulates it there.
   */
  pedalPoweredUpForMidiChannel(): void;
  /**
   * The last step of the MIDI channel wizard, once the pedal has powered up holding both footswitches:
   * PC 0 on the chosen MIDI channel sets the pedal to it, and the editor sends on it from then on.
   */
  setPedalMidiChannel(midiChannel: number): void;
  clearSent(): void;
  /**
   * Raw MIDI for hardware checks. Sent as typed; the editor's state follows as the pedal would: a CC in the MIDI map
   * updates the Working State, and a PC recalls a Slot or goes Live like `recallSlot` or `goLive`, but leaves the Slot
   * selection alone. PC 123–127 reach no Slot and change nothing.
   */
  sendRaw(msg: RawMessage): void;
  /**
   * Transmits the full Working State, throttled; the Sync Status is In Sync once it finishes.
   * Resolves false if it was abandoned (the output changed or another Send All began).
   */
  sendAll(): Promise<boolean>;
  setAutoSendAll(on: boolean): void;
  setMidiChannel(midiChannel: number): void;
  setOutput(id: string): void;
  isOutputConnected(): boolean;
  isOutputVirtual(): boolean;
  test(): Promise<void>;
  connectWebMidi(): Promise<void>;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Monitor times count from when the editor started. */
const startedAt = Date.now();

export type EditorDeps = {
  /** The current time as an ISO string. */
  now(): string;
};

const defaultDeps: EditorDeps = { now: () => new Date().toISOString() };

/** The editor's state and actions, sending to `virtualPedal` whenever it is the selected output. */
export function createEditorStore(virtualPedal: VirtualPedal, deps: EditorDeps = defaultDeps) {
  /** Bumped to abandon a Send All in progress: a newer one started, or the output changed. */
  let sendAllRun = 0;
  /** Shared so React StrictMode's double effect asks the browser only once. */
  let webMidiRequest: Promise<void> | undefined;
  let nextSentId = 1;

  const store = create<EditorStore>((set, get) => {
    const sendToOutput = (bytes: MidiMessage) => {
      const { outputId, webMidi } = get();
      if (outputId === VIRTUAL_PEDAL_PORT.id) virtualPedal.send(bytes);
      else webMidi?.send(bytes);
      set({ sent: logSent(get().sent, { id: nextSentId++, at: Date.now() - startedAt, bytes }) });
    };
    const continuousThrottle = createThrottle(CONTINUOUS_SEND_MS, sendToOutput);
    const syncEvent = (event: SyncEvent) => {
      const { status, unknownModes } = nextSync({ status: get().syncStatus, unknownModes: get().unknownModes }, event);
      set({ syncStatus: status, unknownModes });
    };
    const setHistory = (h: history.History) =>
      set({ history: h, canUndo: history.canUndo(h), canRedo: history.canRedo(h) });
    /** Sets Working State controls and sends them; continuous ones throttled like a knob. */
    const applyParams = (values: Partial<WorkingState>) => {
      let { working } = get();
      const messages: [PresetParamId, MidiMessage][] = [];
      for (const [id, value] of Object.entries(values) as [PresetParamId, number][]) {
        const result = applyAction(working, { type: 'setParam', id, value }, { midiChannel: get().midiChannel });
        working = result.state;
        result.messages.forEach((m) => messages.push([id, m]));
      }
      set({ working });
      syncEvent('edit');
      for (const [id, m] of messages) {
        if (PARAMS[id].kind === 'continuous') continuousThrottle.send(id, m);
        else sendToOutput(m);
      }
    };
    const applyHistoryMove = (step: history.HistoryMove | null) => {
      if (!step) return;
      setHistory(step.history);
      applyParams(step.values);
    };
    /**
     * The pedal has recalled `slot`: the Slot Map's snapshot if it knows one. Earlier steps belong to the state the
     * recalled Slot replaced, so undoing one would send a single CC into it and leave a mix of two states.
     */
    const onRecall = (slot: number) => {
      const entry = get().slotMap[slot];
      if (entry) set({ working: entry.snapshot });
      setHistory(history.EMPTY_HISTORY);
      syncEvent(entry ? 'recallKnown' : 'recallUnknown');
    };
    /** The pedal follows its physical controls, which replace its whole state, so earlier steps no longer apply. */
    const onLive = () => {
      setHistory(history.EMPTY_HISTORY);
      syncEvent('live');
    };
    /** The pedal has erased every Slot. */
    const onFactoryReset = () => {
      set({ slotMap: EMPTY_SLOT_MAP });
      syncEvent('factoryReset');
    };
    const abandonSendAll = () => {
      sendAllRun++;
      set({ sendingAll: false });
    };

    /** The selected output has just become reachable: the pedal may hold anything. */
    const onConnect = () => {
      abandonSendAll();
      syncEvent('reconnect');
      if (get().autoSendAll && get().isOutputConnected()) void get().sendAll();
    };

    const requestAndListen = async () => {
      const webMidi = await requestWebMidi();
      if (!webMidi) {
        set({ webMidiStatus: 'unavailable' });
        return;
      }
      // A new outputs array on every port change also re-renders the connection indicator.
      // Web MIDI has already changed by the time it reports a port change, so compare the outputs list instead.
      const selectedOutputListed = () => get().outputs.some((p) => p.id === get().outputId);
      const refresh = () => {
        const wasConnected = selectedOutputListed();
        set({ outputs: [VIRTUAL_PEDAL_PORT, ...webMidi.listOutputs()] });
        const connected = selectedOutputListed();
        if (connected && !wasConnected) onConnect();
        if (!connected && wasConnected) abandonSendAll();
      };
      webMidi.onPortsChange(refresh);
      set({ webMidi, webMidiStatus: 'available' });
      refresh();
    };

    return {
      working: defaultWorkingState(),
      performance: defaultPerformanceState(),
      midiChannel: DEFAULT_MIDI_CHANNEL,
      dryKill: isOn(PARAMS.dryKill.default),
      webMidi: null,
      webMidiStatus: 'pending',
      outputs: [VIRTUAL_PEDAL_PORT],
      outputId: VIRTUAL_PEDAL_PORT.id,
      syncStatus: INITIAL_SYNC_STATUS,
      unknownModes: NO_UNKNOWN_MODES,
      autoSendAll: true,
      sendThrottleMs: DEFAULT_SEND_THROTTLE_MS,
      sendingAll: false,
      sent: [],
      selectedSlot: 1,
      slotMap: EMPTY_SLOT_MAP,
      tapTempo: INITIAL_TAP_STATE,
      history: history.EMPTY_HISTORY,
      canUndo: false,
      canRedo: false,
      setParam(id, value, { undoable = true } = {}) {
        const before = get().working[id];
        applyParams({ [id]: value });
        if (undoable) setHistory(history.record(get().history, id, before, get().working[id]));
      },
      beginGesture() {
        setHistory(history.beginGesture(get().history));
      },
      endGesture() {
        setHistory(history.endGesture(get().history));
      },
      undo() {
        applyHistoryMove(history.undo(get().history));
      },
      redo() {
        applyHistoryMove(history.redo(get().history));
      },
      loadWorking(working) {
        // Recalling a Preset or New is a Library operation, not undoable; earlier steps belong to another state.
        set({ working });
        setHistory(history.EMPTY_HISTORY);
        // Until Send All finishes, or if it can't run, the pedal still holds some of the old Working State.
        syncEvent('loaded');
        if (get().isOutputConnected()) return get().sendAll();
        abandonSendAll();
        return Promise.resolve(false);
      },
      setHold(channel, on) {
        const { performance, midiChannel } = get();
        const result = applyHold(performance, { channel, on }, { midiChannel });
        set({ performance: result.performance });
        result.messages.forEach((m) => sendToOutput(m));
      },
      setRamping(on) {
        const { performance, midiChannel } = get();
        const result = applyRamping(performance, on, { midiChannel });
        set({ performance: result.performance });
        result.messages.forEach((m) => sendToOutput(m));
      },
      setExpression(value) {
        const { performance, midiChannel } = get();
        const result = applyExpression(performance, value, { midiChannel });
        set({ performance: result.performance });
        result.messages.forEach((m) => continuousThrottle.send(PARAMS.expression.id, m));
      },
      tap() {
        set({ tapTempo: nextTap(get().tapTempo, Date.now()) });
        sendToOutput(encodeTap({ midiChannel: get().midiChannel }));
      },
      random(target) {
        sendToOutput(encodeRandom(target, { midiChannel: get().midiChannel }));
        syncEvent({ random: target });
      },
      selectSlot(selectedSlot) {
        set({ selectedSlot });
      },
      recallSlot(slot) {
        set({ selectedSlot: slot });
        sendToOutput(encodeRecall(slot, { midiChannel: get().midiChannel }));
        onRecall(slot);
      },
      async storeSlot(slot, origin, working) {
        // Abandoned part-way, the pedal may not hold the Working State, so storing it would save the wrong thing.
        if (!(await (working ? get().loadWorking(working) : get().sendAll()))) return false;
        sendToOutput(encodeStore(slot, { midiChannel: get().midiChannel }));
        const entry = {
          slot,
          snapshot: get().working,
          ...(origin.presetId !== null && { presetId: origin.presetId }),
          name: origin.name,
          writtenAt: deps.now(),
        };
        set({ slotMap: recordStore(get().slotMap, entry) });
        return true;
      },
      goLive() {
        sendToOutput(encodeLive({ midiChannel: get().midiChannel }));
        onLive();
      },
      setDryKill(on) {
        set({ dryKill: on });
        sendToOutput(encodeDryKill(on, { midiChannel: get().midiChannel }));
      },
      factoryReset() {
        sendToOutput(encodeFactoryReset({ midiChannel: get().midiChannel }));
        onFactoryReset();
      },
      pedalPoweredUpForMidiChannel() {
        if (get().isOutputVirtual()) virtualPedal.powerUpHoldingBothFootswitches();
      },
      setPedalMidiChannel(midiChannel) {
        sendToOutput(encodeMidiChannelSetup(midiChannel));
        set({ midiChannel });
        onLive();
      },
      clearSent() {
        set({ sent: [] });
      },
      sendRaw(msg) {
        const { working, performance, midiChannel } = get();
        if (msg.kind === 'pc') {
          sendToOutput(programChange(midiChannel, msg.program));
          // Selecting a Slot here would also move where Store in the Slots tab writes, so the selection stays.
          if (msg.program === LIVE_PROGRAM) onLive();
          else if (isSlot(msg.program)) onRecall(msg.program);
          return;
        }
        // Send exactly what was typed; mirror a mapped CC into editor state as the pedal would read it.
        const param = paramByCc(msg.cc);
        const ctx = { midiChannel };
        if (param?.scope === 'preset') set({ working: { ...working, [param.id]: clampToParam(param, msg.value) } });
        else if (param?.id === PARAMS.expression.id) set({ performance: applyExpression(performance, msg.value, ctx).performance });
        else if (param && param.id in performance) set({ performance: { ...performance, [param.id]: isOn(msg.value) } });
        else if (param?.id === PARAMS.dryKill.id) set({ dryKill: isOn(msg.value) });
        sendToOutput(controlChange(midiChannel, msg.cc, msg.value));
        if (param?.id === PARAMS.factoryReset.id) onFactoryReset();
        // The editor can't be sure what the pedal held, so it no longer knows what the Slot does.
        if (msg.cc === SAVE_TO_SLOT_CC) set({ slotMap: forgetSlot(get().slotMap, msg.value) });
        const random = param && randomTargetOf(param.id);
        if (random) syncEvent({ random });
      },
      async sendAll() {
        const run = ++sendAllRun;
        set({ sendingAll: true });
        for (const [i, id] of sendAllOrder().entries()) {
          if (i > 0) await sleep(get().sendThrottleMs);
          if (run !== sendAllRun) return false;
          // Read the latest state each step, so an edit made mid-way isn't overwritten with an older value.
          const { working, midiChannel } = get();
          sendToOutput(encodeParam(working, id, { midiChannel }));
        }
        set({ sendingAll: false });
        syncEvent('sendAll');
        return true;
      },
      setAutoSendAll(autoSendAll) {
        set({ autoSendAll });
      },
      setMidiChannel(midiChannel) {
        set({ midiChannel });
      },
      setOutput(id) {
        get().webMidi?.selectOutput(id === VIRTUAL_PEDAL_PORT.id ? null : id);
        set({ outputId: id });
        onConnect();
      },
      isOutputVirtual() {
        return get().outputId === VIRTUAL_PEDAL_PORT.id;
      },
      isOutputConnected() {
        const { outputId, webMidi } = get();
        return outputId === VIRTUAL_PEDAL_PORT.id || !!webMidi?.isConnected(outputId);
      },
      async test() {
        const { setParam } = get();
        setParam('rFootswitch', 127, { undoable: false });
        await sleep(TEST_HOLD_MS);
        setParam('rFootswitch', 0, { undoable: false });
      },
      connectWebMidi() {
        webMidiRequest ??= requestAndListen();
        return webMidiRequest;
      },
    };
  });
  return store;
}

export const virtualPedal = createVirtualPedal();

export const useEditorStore = createEditorStore(virtualPedal);
