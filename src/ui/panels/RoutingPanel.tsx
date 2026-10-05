import { PARAMS, type PresetParamId } from '../../midi/map';
import { deriveRouting, spillActive, type Routing } from '../../model/derive';
import type { WorkingState } from '../../model/state';
import { RoutingDiagram } from '../RoutingDiagram';
import { Toggle3 } from '../Toggle3';

const DESCRIPTION: Record<Routing, string> = {
  'L→R': 'Series — Left feeds Right · Blend = level of Right',
  'L+R': 'Parallel — side by side · Blend = L/R balance',
  'R→L': 'Series — Right feeds Left · Blend = level of Left',
};

/** Routing between the Channels, and what Blend now does (SPEC.md §3.3). */
export function RoutingPanel({ state, setParam }: { state: WorkingState; setParam(id: PresetParamId, value: number): void }) {
  const routing = deriveRouting(state);
  return (
    <section className="card routing-card" aria-labelledby="routing-heading">
      <h2 id="routing-heading" className="card-title">
        Routing
      </h2>
      <Toggle3 param={PARAMS.routing} value={state.routing} variant="segmented" onChange={(v) => setParam('routing', v)} />
      <RoutingDiagram routing={routing} spill={spillActive(state)} />
      <p className="routing-description">{DESCRIPTION[routing]}</p>
    </section>
  );
}
