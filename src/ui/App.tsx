import { PARAMS } from '../midi/map';
import { useEditorStore, virtualPedal } from '../store/editorStore';
import { ConnectionBar } from './ConnectionBar';
import { ChannelPanel } from './panels/ChannelPanel';
import { Knob } from './Knob';
import { RawMidiPanel } from './RawMidiPanel';
import { VirtualPedalView } from './VirtualPedalView';

export function App() {
  const working = useEditorStore((s) => s.working);
  const setParam = useEditorStore((s) => s.setParam);

  return (
    <main className="app">
      <h1>Lost+Found Editor</h1>
      <ConnectionBar />
      <RawMidiPanel />
      <section className="panel editor" aria-label="Editor">
        <ChannelPanel channel="L" state={working} setParam={setParam} />
        <div className="center-controls">
          <Knob param={PARAMS.mix} value={working.mix} onChange={(v) => setParam('mix', v)} />
        </div>
        <ChannelPanel channel="R" state={working} setParam={setParam} />
      </section>
      <VirtualPedalView pedal={virtualPedal} />
      <footer className="affiliation-notice">
        Unofficial, free and open-source editor for the Lost + Found pedal. Not affiliated with or
        endorsed by the pedal's maker.
      </footer>
    </main>
  );
}
