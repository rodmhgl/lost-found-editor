import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PARAMS } from '../midi/map';
import { VIRTUAL_PEDAL_PORT, createVirtualPedal, type VirtualPedal } from '../midi/transport/virtual';
import { sendAllOrder } from '../model/core';
import { createEditorStore } from './editorStore';

let virtualPedal: VirtualPedal;
let useEditorStore: ReturnType<typeof createEditorStore>;

/** A minimal MIDIAccess with one output that can be unplugged and plugged back in. */
function fakeMidiAccess() {
  const output = { id: 'out-1', name: 'MIDIBox', type: 'output', state: 'connected', send: vi.fn() };
  const access = {
    inputs: new Map(),
    outputs: new Map([[output.id, output]]),
    onstatechange: null as ((e: unknown) => void) | null,
  };
  const setState = (state: 'connected' | 'disconnected') => {
    output.state = state;
    access.onstatechange?.({ port: output });
  };
  return { access, output, unplug: () => setState('disconnected'), plugIn: () => setState('connected') };
}

/** Bytes the Virtual Pedal has logged since `from`, as `CC n` labels. */
function loggedCcs(from: number) {
  return virtualPedal
    .getSnapshot()
    .log.slice(from)
    .map((e) => e.text.match(/^CC (\d+)/)?.[1]);
}

beforeEach(() => {
  vi.useFakeTimers();
  virtualPedal = createVirtualPedal();
  useEditorStore = createEditorStore(virtualPedal);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Send All', () => {
  it('reproduces the Working State on the Virtual Pedal and makes the Sync Status In Sync', async () => {
    const { setMidiChannel, setParam } = useEditorStore.getState();
    // Edits on MIDI channel 5 never reach the Virtual Pedal (it listens on 2), so it drifts.
    setMidiChannel(5);
    setParam('lSwap', 127);
    setParam('rModeToggle', 3);
    setParam('routing', 2);
    setParam('lModify', 90);
    setParam('rFootswitch', 127);
    setMidiChannel(2);
    await vi.runAllTimersAsync();
    expect(virtualPedal.getSnapshot().state.lSwap).toBe(0);
    expect(useEditorStore.getState().syncStatus).toBe('possiblyStale');

    const before = virtualPedal.getSnapshot().log.length;
    const done = useEditorStore.getState().sendAll();
    expect(useEditorStore.getState().sendingAll).toBe(true);
    await vi.runAllTimersAsync();
    await done;

    const { working, syncStatus, sendingAll } = useEditorStore.getState();
    const pedal = virtualPedal.getSnapshot().state;
    for (const id of sendAllOrder()) expect(pedal[id], id).toBe(working[id]);
    expect(loggedCcs(before)).toEqual(sendAllOrder().map((id) => String(PARAMS[id].cc)));
    expect(syncStatus).toBe('inSync');
    expect(sendingAll).toBe(false);
  });

  it('waits the send throttle between messages', async () => {
    const before = virtualPedal.getSnapshot().log.length;
    void useEditorStore.getState().sendAll();

    expect(virtualPedal.getSnapshot().log.length - before).toBe(1);
    await vi.advanceTimersByTimeAsync(2);
    expect(virtualPedal.getSnapshot().log.length - before).toBe(2);
    await vi.runAllTimersAsync();
    expect(virtualPedal.getSnapshot().log.length - before).toBe(sendAllOrder().length);
  });

  it('sends values edited while it is under way, not the ones it started with', async () => {
    const done = useEditorStore.getState().sendAll();
    useEditorStore.getState().setParam('rFootswitch', 127);
    await vi.runAllTimersAsync();
    await done;

    expect(virtualPedal.getSnapshot().state.rFootswitch).toBe(127);
  });
});

describe('Sync Status in the editor', () => {
  it('starts Possibly Stale', () => {
    expect(useEditorStore.getState().syncStatus).toBe('possiblyStale');
  });

  it('is not changed by single edits', () => {
    useEditorStore.setState({ syncStatus: 'inSync' });
    useEditorStore.getState().setParam('mix', 3);
    expect(useEditorStore.getState().syncStatus).toBe('inSync');

    useEditorStore.setState({ syncStatus: 'unknown' });
    useEditorStore.getState().setParam('routing', 3);
    expect(useEditorStore.getState().syncStatus).toBe('unknown');
  });
});

describe('connecting an output', () => {
  async function connectFakeWebMidi() {
    const fake = fakeMidiAccess();
    vi.stubGlobal('navigator', { requestMIDIAccess: async () => fake.access });
    await useEditorStore.getState().connectWebMidi();
    return fake;
  }

  it('Sends All on connect by default, ending In Sync', async () => {
    const fake = await connectFakeWebMidi();

    useEditorStore.getState().setOutput('out-1');
    await vi.runAllTimersAsync();

    expect(fake.output.send).toHaveBeenCalledTimes(sendAllOrder().length);
    expect(useEditorStore.getState().syncStatus).toBe('inSync');
  });

  it('only marks the Sync Status Possibly Stale when auto Send All is off', async () => {
    const fake = await connectFakeWebMidi();
    useEditorStore.setState({ syncStatus: 'inSync' });
    useEditorStore.getState().setAutoSendAll(false);

    useEditorStore.getState().setOutput('out-1');
    await vi.runAllTimersAsync();

    expect(fake.output.send).not.toHaveBeenCalled();
    expect(useEditorStore.getState().syncStatus).toBe('possiblyStale');
  });

  it('treats the selected output coming back as a reconnect', async () => {
    const fake = await connectFakeWebMidi();
    useEditorStore.getState().setOutput('out-1');
    await vi.runAllTimersAsync();
    fake.output.send.mockClear();

    fake.unplug();
    useEditorStore.getState().setAutoSendAll(false);
    fake.plugIn();
    expect(useEditorStore.getState().syncStatus).toBe('possiblyStale');

    useEditorStore.getState().setAutoSendAll(true);
    fake.unplug();
    fake.plugIn();
    await vi.runAllTimersAsync();
    expect(fake.output.send).toHaveBeenCalledTimes(sendAllOrder().length);
    expect(useEditorStore.getState().syncStatus).toBe('inSync');
  });

  it('abandons a Send All when the output changes mid-way', async () => {
    const fake = await connectFakeWebMidi();
    useEditorStore.getState().setAutoSendAll(false);
    useEditorStore.getState().setOutput('out-1');
    const done = useEditorStore.getState().sendAll();
    await vi.advanceTimersByTimeAsync(2);

    useEditorStore.getState().setOutput(VIRTUAL_PEDAL_PORT.id);
    await vi.runAllTimersAsync();
    await done;

    expect(fake.output.send.mock.calls.length).toBeLessThan(sendAllOrder().length);
    expect(useEditorStore.getState().syncStatus).toBe('possiblyStale');
    expect(useEditorStore.getState().sendingAll).toBe(false);
  });
});

describe('continuous sends', () => {
  it('send at most one message per 5 ms per knob and always the final value', async () => {
    const before = virtualPedal.getSnapshot().log.length;
    const { setParam } = useEditorStore.getState();

    for (let v = 10; v < 20; v++) setParam('mix', v);
    setParam('blend', 1);
    expect(loggedCcs(before)).toEqual(['15', '18']);

    await vi.advanceTimersByTimeAsync(5);
    expect(virtualPedal.getSnapshot().log.slice(before).map((e) => e.text)).toEqual([
      'CC 15 = 10 → Mix',
      'CC 18 = 1 → Blend',
      'CC 15 = 19 → Mix',
    ]);
  });

  it('never hold back toggles or switches', () => {
    const before = virtualPedal.getSnapshot().log.length;
    const { setParam } = useEditorStore.getState();

    setParam('lFootswitch', 127);
    setParam('lFootswitch', 0);

    expect(loggedCcs(before)).toEqual(['103', '103']);
  });
});
