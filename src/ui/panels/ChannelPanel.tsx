import { CHANNEL_PARAMS, PARAMS, isOn, switchValue, type PresetParamId, type SettableParamId } from '../../midi/map';
import { channelLabels, deriveEffect, deriveMode, deriveVariant, modifyAmount, type Channel } from '../../model/derive';
import { EFFECTS, MODE_NAMES } from '../../model/effects';
import type { PerformanceState, WorkingState } from '../../model/state';
import { Footswitch } from '../Footswitch';
import { HoldButton } from '../HoldButton';
import { Knob } from '../Knob';
import { Toggle3 } from '../Toggle3';

type Props = {
  channel: Channel;
  state: WorkingState;
  performance: PerformanceState;
  /** A Random trigger or unknown recall has hidden this Channel's Mode from the editor. */
  modeUnknown: boolean;
  setParam(id: SettableParamId, value: number): void;
};

const CHANNEL_NAMES = { L: 'Left', R: 'Right' } as const;

/** One Channel: Mode list, Effect readout, TIME/MODIFY, its Hidden Options and footswitches. */
export function ChannelPanel({ channel, state, performance, modeUnknown, setParam }: Props) {
  const ids = CHANNEL_PARAMS[channel];
  const labels = channelLabels(channel, state);
  const effect = deriveEffect(channel, state);
  const modify = state[ids.modify];
  const variant = deriveVariant(modify);
  const headingId = `channel-${channel}-heading`;
  const accent = channel === 'L' ? 'left' : 'ink';

  // The heading reads in full (e.g. "LEFT · 2B Pitch Repeater"); only the Effect name shows.
  const effectName = effect ? EFFECTS[effect].name : labels.modifyReadout;
  const headingPrefix = labels.header.slice(0, labels.header.length - effectName.length);

  const knob = (id: PresetParamId, caption: string, extra: Partial<Parameters<typeof Knob>[0]> = {}) => (
    <Knob param={PARAMS[id]} value={state[id]} caption={caption} accent={accent} onChange={(v) => setParam(id, v)} {...extra} />
  );
  const time = knob(ids.time, labels.time);
  const modifyKnob = knob(ids.modify, labels.modify, { readout: labels.modifyReadout, bipolar: true });

  return (
    <section className={`card channel channel-${channel}`} aria-labelledby={headingId}>
      <div className="channel-head">
        <span className="channel-name">{CHANNEL_NAMES[channel]}</span>
        <span className="channel-engine">{isOn(state[ids.footswitch]) ? 'Engine on' : 'Bypassed'}</span>
      </div>

      <Toggle3
        param={PARAMS[ids.toggle]}
        value={state[ids.toggle]}
        variant="list"
        onChange={(v) => setParam(ids.toggle, v)}
        positionName={(pos) => {
          const mode = deriveMode(channel, { ...state, [ids.toggle]: pos.value });
          return `Position ${pos.value} · Mode ${mode} ${MODE_NAMES[mode]}`;
        }}
        renderPosition={(pos) => {
          const mode = deriveMode(channel, { ...state, [ids.toggle]: pos.value });
          return (
            <>
              <span className="mode-name">{MODE_NAMES[mode]}</span>
              <span className="mode-variants">
                {EFFECTS[`${mode}A`].name} · {EFFECTS[`${mode}B`].name}
              </span>
            </>
          );
        }}
      />

      <div className="effect-readout">
        <div className="effect-modify">
          Modify {variant === 'none' ? '—' : variant} · {variant === 'none' ? 'noon' : `${modifyAmount(modify)}%`}
        </div>
        <h2 id={headingId} className="effect-name">
          <span className="sr-only">{headingPrefix}</span>
          {effectName}
        </h2>
        {modeUnknown && (
          <p className="effect-unknown">Mode: unknown — the pedal may differ. Send All to match it.</p>
        )}
      </div>

      <div className="channel-knobs">
        {channel === 'L' ? time : modifyKnob}
        {channel === 'L' ? modifyKnob : time}
      </div>

      <div className="hidden-strip">
        <span className="strip-label">Hidden</span>
        {knob(ids.alt, effect ? labels.alt : 'Alt', { size: 'small' })}
        {knob(ids.eq, 'EQ', { size: 'small' })}
      </div>

      <div className="footswitch-row">
        <Footswitch param={PARAMS[ids.footswitch]} value={state[ids.footswitch]} onChange={(v) => setParam(ids.footswitch, v)} />
        <HoldButton
          param={PARAMS[ids.hold]}
          on={isOn(performance[ids.hold])}
          name={effect ? labels.hold : null}
          onChange={(on) => setParam(ids.hold, switchValue(PARAMS[ids.hold], on))}
        />
      </div>
    </section>
  );
}
