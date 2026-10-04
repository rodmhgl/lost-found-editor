import { CHANNEL_PARAMS, PARAMS, type PresetParamId } from '../../midi/map';
import { channelLabels, deriveEffect, deriveMode, type Channel } from '../../model/derive';
import { MODE_NAMES } from '../../model/effects';
import type { PerformanceState, WorkingState } from '../../model/state';
import { DipSwitch } from '../DipSwitch';
import { Footswitch } from '../Footswitch';
import { HoldButton } from '../HoldButton';
import { Knob } from '../Knob';
import { Toggle3 } from '../Toggle3';

type Props = {
  channel: Channel;
  state: WorkingState;
  performance: PerformanceState;
  setParam(id: PresetParamId, value: number): void;
  setHold(channel: Channel, on: boolean): void;
};

/** One Channel's controls, captioned by its derived Effect. */
export function ChannelPanel({ channel, state, performance, setParam, setHold }: Props) {
  const ids = CHANNEL_PARAMS[channel];
  const c = {
    time: PARAMS[ids.time],
    modify: PARAMS[ids.modify],
    toggle: PARAMS[ids.toggle],
    swap: PARAMS[ids.swap],
    footswitch: PARAMS[ids.footswitch],
    hold: PARAMS[ids.hold],
  };
  const labels = channelLabels(channel, state);
  const mode = deriveMode(channel, state);
  const headingId = `channel-${channel}-heading`;

  return (
    <section className="channel" aria-labelledby={headingId}>
      <h2 id={headingId} className="channel-effect">
        {labels.header}
      </h2>
      <p className="channel-secondary">
        ALT: <span>{labels.alt}</span> · Hold: <span>{labels.hold}</span>
      </p>
      <Knob
        param={c.time}
        value={state[c.time.id]}
        caption={labels.time}
        onChange={(v) => setParam(c.time.id, v)}
      />
      <Knob
        param={c.modify}
        value={state[c.modify.id]}
        caption={labels.modify}
        readout={labels.modifyReadout}
        bipolar
        onChange={(v) => setParam(c.modify.id, v)}
      />
      <Toggle3
        param={c.toggle}
        value={state[c.toggle.id]}
        caption={`Mode ${mode} · ${MODE_NAMES[mode]}`}
        onChange={(v) => setParam(c.toggle.id, v)}
      />
      <DipSwitch param={c.swap} value={state[c.swap.id]} onChange={(v) => setParam(c.swap.id, v)} />
      <div className="footswitches">
        <Footswitch
          param={c.footswitch}
          value={state[c.footswitch.id]}
          onChange={(v) => setParam(c.footswitch.id, v)}
        />
        <HoldButton
          param={c.hold}
          on={performance[c.hold.id]}
          name={deriveEffect(channel, state) ? labels.hold : null}
          onChange={(on) => setHold(channel, on)}
        />
      </div>
    </section>
  );
}
