import { useSyncExternalStore } from 'react';
import { CHANNEL_PARAMS, PARAMS, isOn } from '../midi/map';
import { channelLabels, deriveResonatorType, deriveRouting } from '../model/derive';
import type { VirtualPedal } from '../midi/transport/virtual';

const CHANNEL_NAMES = { L: 'Left', R: 'Right' } as const;

export function VirtualPedalView({ pedal }: { pedal: VirtualPedal }) {
  const { state, log } = useSyncExternalStore(pedal.subscribe, pedal.getSnapshot);

  return (
    <section className="card virtual-pedal" aria-labelledby="virtual-pedal-heading">
      <h2 id="virtual-pedal-heading" className="card-title">
        Virtual Pedal
      </h2>
      <dl className="pedal-state">
        <dt>{PARAMS.mix.label}</dt>
        <dd>
          <output aria-label={PARAMS.mix.label}>{state.mix}</output>
        </dd>
        <dt>{PARAMS.blend.label}</dt>
        <dd>
          <output aria-label={PARAMS.blend.label}>{state.blend}</output>
        </dd>
        <dt>{PARAMS.routing.label}</dt>
        <dd>
          <output aria-label={PARAMS.routing.label}>{deriveRouting(state)}</output>
        </dd>
        {(['L', 'R'] as const).map((channel) => {
          const name = CHANNEL_NAMES[channel];
          const c = CHANNEL_PARAMS[channel];
          const lit = isOn(state[c.footswitch]);
          const labels = channelLabels(channel, state);
          return [
            <dt key={`${channel}-channel`}>{name} Channel</dt>,
            <dd key={`${channel}-channel-value`}>
              <output aria-label={`${name} Channel`}>{labels.header}</output>
            </dd>,
            <dt key={`${channel}-led`}>{name} LED</dt>,
            <dd key={`${channel}-led-value`}>
              <span className={`led${lit ? ' is-on' : ''}`} aria-hidden="true" />
              <output aria-label={`${name} LED`}>{lit ? 'On' : 'Off'}</output>
            </dd>,
            <dt key={`${channel}-hold`}>{name} Hold</dt>,
            <dd key={`${channel}-hold-value`}>
              <output aria-label={`${name} Hold`}>
                {labels.hold} {isOn(state[c.hold]) ? 'on' : 'off'}
              </output>
            </dd>,
            <dt key={`${channel}-resonator`}>{name} Resonator Type</dt>,
            <dd key={`${channel}-resonator-value`}>
              <output aria-label={`${name} Resonator Type`}>{deriveResonatorType(channel, state)}</output>
            </dd>,
          ];
        })}
      </dl>
      <h3 className="card-title">Message log</h3>
      <ol className="message-log" role="log" aria-label="Message log">
        {log.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ol>
    </section>
  );
}
