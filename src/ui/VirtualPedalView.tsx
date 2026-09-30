import { useSyncExternalStore } from 'react';
import { PARAMS } from '../midi/map';
import { channelLabels } from '../model/derive';
import type { VirtualPedal } from '../midi/transport/virtual';

export function VirtualPedalView({ pedal }: { pedal: VirtualPedal }) {
  const { state, log } = useSyncExternalStore(pedal.subscribe, pedal.getSnapshot);

  return (
    <section className="panel virtual-pedal" aria-labelledby="virtual-pedal-heading">
      <h2 id="virtual-pedal-heading">Virtual Pedal</h2>
      <dl className="pedal-state">
        <dt>{PARAMS.mix.label}</dt>
        <dd>
          <output aria-label={PARAMS.mix.label}>{state.mix}</output>
        </dd>
        <dt>Left Channel</dt>
        <dd>
          <output aria-label="Left Channel">{channelLabels('L', state).header}</output>
        </dd>
        <dt>Right Channel</dt>
        <dd>
          <output aria-label="Right Channel">{channelLabels('R', state).header}</output>
        </dd>
      </dl>
      <h3>Message log</h3>
      <ol className="message-log" role="log" aria-label="Message log">
        {log.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ol>
    </section>
  );
}
