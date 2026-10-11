import { PARAMS, type PresetParamId } from '../../midi/map';
import type { WorkingState } from '../../model/state';
import { HIDDEN_OPTIONS_ID } from '../domIds';
import { Knob } from '../Knob';
import { Toggle3 } from '../Toggle3';

type Props = {
  state: WorkingState;
  setParam(id: PresetParamId, value: number): void;
};

/**
 * The master Hidden Options, reached directly instead of by holding both footswitches (SPEC.md §5.5).
 * Each Channel's ALT and EQ sit in its own panel.
 */
export function HiddenOptionsPanel({ state, setParam }: Props) {
  const knob = (id: PresetParamId) => (
    <Knob param={PARAMS[id]} value={state[id]} size="small" onChange={(v) => setParam(id, v)} />
  );

  return (
    <section id={HIDDEN_OPTIONS_ID} className="hidden-strip hidden-master" aria-labelledby="hidden-options-heading">
      <h2 id="hidden-options-heading" className="strip-label">
        Hidden · Master
      </h2>
      {knob('spill')}
      {knob('glue')}
      {knob('wetVolume')}
      {knob('rampSpeed')}
      <div className="hidden-spread">
        <Toggle3
          param={PARAMS.spread}
          value={state.spread}
          variant="segmented"
          size="small"
          showLegend
          onChange={(v) => setParam('spread', v)}
        />
      </div>
    </section>
  );
}
