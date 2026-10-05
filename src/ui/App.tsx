import { PARAMS } from '../midi/map';
import { blendMeaning, deriveRouting, spillActive } from '../model/derive';
import { useEditorStore, virtualPedal } from '../store/editorStore';
import { ConnectionBar } from './ConnectionBar';
import { ChannelPanel } from './panels/ChannelPanel';
import { HiddenOptionsPanel } from './panels/HiddenOptionsPanel';
import { Knob } from './Knob';
import { RawMidiPanel } from './RawMidiPanel';
import { RoutingDiagram } from './RoutingDiagram';
import { Toggle3 } from './Toggle3';
import { VirtualPedalView } from './VirtualPedalView';

export function App() {
  const working = useEditorStore((s) => s.working);
  const performance = useEditorStore((s) => s.performance);
  const setParam = useEditorStore((s) => s.setParam);
  const setHold = useEditorStore((s) => s.setHold);
  const channelProps = { state: working, performance, setParam, setHold };

  return (
    <main className="app">
      <h1>Lost+Found Editor</h1>
      <ConnectionBar />
      <RawMidiPanel />
      <section className="panel editor" aria-label="Editor">
        <ChannelPanel channel="L" {...channelProps} />
        <div className="center-controls">
          <Knob param={PARAMS.mix} value={working.mix} onChange={(v) => setParam('mix', v)} />
          <Knob
            param={PARAMS.blend}
            value={working.blend}
            caption={`Blend · ${blendMeaning(working)}`}
            onChange={(v) => setParam('blend', v)}
          />
          <Toggle3
            param={PARAMS.routing}
            value={working.routing}
            named
            caption={<RoutingDiagram routing={deriveRouting(working)} spill={spillActive(working)} />}
            onChange={(v) => setParam('routing', v)}
          />
        </div>
        <ChannelPanel channel="R" {...channelProps} />
      </section>
      <HiddenOptionsPanel state={working} setParam={setParam} />
      <VirtualPedalView pedal={virtualPedal} />
      <footer className="affiliation-notice">
        Unofficial, free and open-source editor for the Lost + Found pedal. Not affiliated with or
        endorsed by the pedal's maker.
      </footer>
    </main>
  );
}
