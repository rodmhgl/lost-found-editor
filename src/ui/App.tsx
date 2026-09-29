import { PARAMS } from '../midi/map';
import { useEditorStore, virtualPedal } from '../store/editorStore';
import { Knob } from './Knob';
import { VirtualPedalView } from './VirtualPedalView';

export function App() {
  const mix = useEditorStore((s) => s.working.mix);
  const setParam = useEditorStore((s) => s.setParam);

  return (
    <main className="app">
      <h1>Lost+Found Editor</h1>
      <section className="panel editor" aria-label="Editor">
        <Knob
          param={PARAMS.mix}
          value={mix}
          onChange={(v) => setParam('mix', v)}
          caption="Dry / Wet"
          ends={['Dry', 'Wet']}
        />
      </section>
      <VirtualPedalView pedal={virtualPedal} />
    </main>
  );
}
