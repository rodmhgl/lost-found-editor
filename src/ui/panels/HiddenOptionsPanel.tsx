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
  const toggle = (id: 'spread' | 'resonatorType') => (
    <div className="hidden-toggle">
      <Toggle3
        param={PARAMS[id]}
        value={state[id]}
        variant="segmented"
        size="small"
        showLegend
        onChange={(v) => setParam(id, v)}
      />
    </div>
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
      {toggle('spread')}
      {/* Shown whatever the Effects: it only affects 5B, but is set whether or not a Channel is on 5B. */}
      {toggle('resonatorType')}
    </section>
  );
}
