import { PARAMS } from '../midi/map';
import { useEditorStore, virtualPedal } from '../store/editorStore';
import { ConnectionBar, WebMidiNote } from './ConnectionBar';
import { DataDrawer } from './drawer/DataDrawer';
import { ControlHelpTip } from './help/ControlHelpTip';
import { useHelpShortcut } from './help/useHelpShortcut';
import { Knob } from './Knob';
import { ChannelPanel } from './panels/ChannelPanel';
import { DipPanel } from './panels/DipPanel';
import { GlobalSettingsPanel } from './panels/GlobalSettingsPanel';
import { HiddenOptionsPanel } from './panels/HiddenOptionsPanel';
import { RoutingPanel } from './panels/RoutingPanel';
import { TempoPanel } from './panels/TempoPanel';
import { SlotRail } from './SlotRail';
import { useUndoShortcuts } from './useUndoShortcuts';
import { VirtualPedalView } from './VirtualPedalView';

/** The console: Left Channel, centre controls and Right Channel, as on the pedal (SPEC.md §5.4). */
export function App() {
  const working = useEditorStore((s) => s.editor.working);
  const performance = useEditorStore((s) => s.editor.performance);
  const unknownModes = useEditorStore((s) => s.editor.sync.unknownModes);
  const setParam = useEditorStore((s) => s.setParam);
  const channelProps = { state: working, performance, setParam };
  useUndoShortcuts();
  useHelpShortcut();

  return (
    <div className="app">
      <ConnectionBar />
      <div className="workspace">
        <SlotRail />
        <main className="main-column">
          <WebMidiNote />
          <section className="console" aria-label="Editor">
            <ChannelPanel channel="L" modeUnknown={unknownModes.L} {...channelProps} />
            <div className="centre-column">
              <RoutingPanel state={working} setParam={setParam} />
              <div className="card mix-card">
                <Knob param={PARAMS.mix} value={working.mix} size="medium" onChange={(v) => setParam('mix', v)} />
                <Knob param={PARAMS.blend} value={working.blend} size="medium" onChange={(v) => setParam('blend', v)} />
              </div>
              <HiddenOptionsPanel state={working} setParam={setParam} />
              <TempoPanel />
            </div>
            <ChannelPanel channel="R" modeUnknown={unknownModes.R} {...channelProps} />
          </section>
          <DipPanel state={working} setParam={setParam} />
          <GlobalSettingsPanel />
          <VirtualPedalView pedal={virtualPedal} />
          <footer className="affiliation-notice">
            Unofficial, free and open-source editor for the Lost + Found pedal. Not affiliated with or endorsed by the
            pedal's maker.
          </footer>
        </main>
      </div>
      <DataDrawer />
      <ControlHelpTip />
    </div>
  );
}
