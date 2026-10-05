import { CHANNEL_PARAMS, PARAMS, type PresetParamId } from '../../midi/map';
import { channelLabels, deriveEffect, type Channel } from '../../model/derive';
import type { WorkingState } from '../../model/state';
import { Knob } from '../Knob';
import { Toggle3 } from '../Toggle3';

type Props = {
  state: WorkingState;
  setParam(id: PresetParamId, value: number): void;
};

/** Every Hidden Option, reached directly instead of by holding both footswitches (SPEC.md §5.5). */
export function HiddenOptionsPanel({ state, setParam }: Props) {
  const knob = (id: PresetParamId, caption?: string) => (
    <Knob param={PARAMS[id]} value={state[id]} caption={caption} onChange={(v) => setParam(id, v)} />
  );
  /** ALT means something different for each Effect, and nothing at noon. */
  const alt = (channel: Channel) => {
    const id = CHANNEL_PARAMS[channel].alt;
    return knob(id, deriveEffect(channel, state) ? `${PARAMS[id].label} · ${channelLabels(channel, state).alt}` : undefined);
  };

  return (
    <section className="panel hidden-options" aria-labelledby="hidden-options-heading">
      <h2 id="hidden-options-heading">Hidden Options</h2>
      <div className="hidden-options-grid">
        {alt('L')}
        {knob('spill')}
        {alt('R')}
        {knob('lEq')}
        {knob('glue')}
        {knob('rEq')}
        {knob('wetVolume')}
        {knob('rampSpeed')}
        <Toggle3
          param={PARAMS.spread}
          value={state.spread}
          named
          caption="Stereo spread"
          onChange={(v) => setParam('spread', v)}
        />
      </div>
    </section>
  );
}
