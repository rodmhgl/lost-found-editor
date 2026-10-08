// The 12 Effects and what TIME, MODIFY, ALT and Hold mean for each (SPEC.md §3.2).

export type ModeNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type Variant = 'A' | 'B';
export type EffectId = `${ModeNumber}${Variant}`;

/** Plain-language help for an Effect: what it is, and what each of its controls does. Original wording. */
export type EffectHelp = {
  about: string;
  time: string;
  modify: string;
  alt: string;
  hold: string;
};

export type EffectDef = {
  id: EffectId;
  mode: ModeNumber;
  variant: Variant;
  name: string;
  time: string;
  modify: string;
  alt: string;
  hold: string;
  help: EffectHelp;
};

export const MODE_NAMES: Record<ModeNumber, string> = {
  1: 'Reverb',
  2: 'Pitch',
  3: 'Warp',
  4: 'Delay',
  5: 'Synth',
  6: 'Bend',
};

const effect = (
  id: EffectId,
  name: string,
  time: string,
  modify: string,
  alt: string,
  hold: string,
  help: EffectHelp,
): EffectDef => ({
  id,
  mode: Number(id[0]) as ModeNumber,
  variant: id[1] as Variant,
  name,
  time,
  modify,
  alt,
  hold,
  help,
});

export const EFFECTS: Record<EffectId, EffectDef> = {
  '1A': effect('1A', 'Slow-verb', 'Size', 'Decay', 'Diffusion', 'Freeze', {
    about: 'A hazy reverb that blooms slowly behind what you play, for washed-out backdrops and soft blurs.',
    time: 'How big the space is; bigger also makes the reverb swell in more slowly.',
    modify: 'How long the reverb tail takes to die away. Further from noon, longer tails.',
    alt: 'How smeared the reverb is: low keeps echoes distinct, high melts them into a cloud.',
    hold: 'Freeze: catches the current tail and sustains it as a steady pad until you let go.',
  }),
  '1B': effect('1B', 'Useful Ambience', 'Size', 'Decay', 'Diffusion', 'Freeze', {
    about: 'A large, general-purpose reverb that adds room around anything, including the other Channel.',
    time: 'How big the space is, from a small room to a huge hall.',
    modify: 'How long the reverb tail takes to die away. Further from noon, longer tails.',
    alt: 'How smeared the reverb is: low keeps reflections distinct, high blurs them together.',
    hold: 'Freeze: catches the current tail and sustains it as a steady pad until you let go.',
  }),
  '2A': effect('2A', 'Orchestral Swell', 'Swell time', 'Pitch', 'Feedback', 'Freeze', {
    about: 'Pitch-shifted copies of your playing that fade in gently, for harmonies that rise up behind you.',
    time: 'How long each pitched copy takes to fade in: short is quick, long is a slow rise.',
    modify: 'The interval of the shifted copies, stepping through octave down, unison, fourth, fifth and octave up.',
    alt: 'How much of the shifted sound is fed back in, building longer, shimmering trails.',
    hold: 'Freeze: sustains the current swell as a pitched pad until you let go.',
  }),
  '2B': effect('2B', 'Pitch Repeater', 'Delay', 'Pitch', 'Number of repeats', 'Freeze', {
    about: 'A pitch shifter that echoes each note a chosen number of times; with few repeats it works as an ordinary pitch shifter.',
    time: 'The gap between repeats. More repeats (ALT) shortens the whole run.',
    modify: 'The interval of the repeats, stepping through octave down, unison, fourth, fifth and octave up.',
    alt: 'How many times each note repeats: few for clean shifting, many for dense clusters.',
    hold: 'Freeze: loops the current run of repeats until you let go.',
  }),
  '3A': effect('3A', 'Pinging Phaser', 'Rate', 'Poles', 'Resonance', 'Pause', {
    about: 'An exaggerated phaser with many stages, from rubbery sweeps to pinging, almost melodic tones.',
    time: 'How fast the phaser sweeps.',
    modify: 'How many stages the phaser has, up to 64: more stages, a more complex sweep. Moving it can play little melodies.',
    alt: 'How much of the phaser is fed back into itself, from subtle to thick and squelchy.',
    hold: 'Pause: stops the sweep where it is, leaving a fixed, ringing filter.',
  }),
  '3B': effect('3B', 'Spectral Modulator', 'Rate', 'Depth', 'Resonance', 'Pause', {
    about: 'Rebuilds your sound digitally and moves it around, for glittering sweeps and grainy digital grit.',
    time: 'How fast the movement is.',
    modify: 'How wide the sweep goes: low for a gentle shimmer, high for big filter-like sweeps.',
    alt: 'How hard individual frequency bands are pushed and clipped, for a sharper, edgier sound.',
    hold: 'Pause: freezes the movement, leaving just its gritty digital edge, which ALT and MODIFY keep shaping.',
  }),
  '4A': effect('4A', 'Tape Echo', 'Delay time', 'Feedback', 'Stability', 'Infinite', {
    about: 'A tape-style echo with up to four seconds of delay and a worn, wobbly character you can dial in.',
    time: 'The time between echoes, up to about four seconds.',
    modify: 'How many echoes you hear before they fade.',
    alt: 'How worn the tape is: low is steady and clean, high wobbles and degrades.',
    hold: 'Infinite: keeps the current echoes repeating as a loop until you let go.',
  }),
  '4B': effect('4B', 'Grain Tumbler', 'Grain size', 'Feedback', 'Grain shape', 'Infinite', {
    about: 'Chops your sound into small grains and shuffles them, for clouds, scrambled echoes and rhythmic patterns.',
    time: 'How long each grain lasts: turn it down for a fast stutter, up for long, lazy grains.',
    modify: 'How much the grains pile up on themselves: low plays them live, high builds echoes and loops.',
    alt: 'How each grain starts and ends: low gives sharp, plucked edges, high gives gentle fades.',
    hold: 'Infinite: keeps the current grains cycling as a pattern. Try moving TIME while holding.',
  }),
  '5A': effect('5A', 'Impulse Synthesizer', 'Portamento', 'Texture', 'Attack/Release', 'Infinite', {
    about: 'A polyphonic synth an octave below your playing, big and cinematic; best with chords and slow lines.',
    time: 'How slowly the synth glides from note to note.',
    modify: 'How rich and complex the synth tone is.',
    alt: 'How fast the synth fades in and out. It only closes fully once your input goes quiet.',
    hold: 'Infinite: sustains the current synth sound as a pad until you let go.',
  }),
  '5B': effect('5B', 'Sympathetic Resonator', 'Onset', 'Feedback', 'Octave', 'Pitch freeze', {
    about: 'A bank of tuned resonators that ring along with your notes, like strings vibrating in sympathy.',
    time: 'How quickly the resonators respond to your playing.',
    modify: 'How much the resonators feed back, for longer sustain and drones.',
    alt: 'Which octave the resonators ring in, from one below to one above.',
    hold: 'Pitch freeze: stops the resonators following you and keeps them on the current pitch.',
  }),
  '6A': effect('6A', 'Ensemble Expander', 'Rate', 'Depth', 'Number of voices', 'Random', {
    about: 'A wide, lush chorus with several moving voices, from a gentle shimmer to a deep, seasick warble.',
    time: 'How fast the modulation moves.',
    modify: 'How deep the modulation is.',
    alt: 'How many modulated voices there are: few for a classic chorus, many for a denser swirl.',
    hold: 'Random: swaps the steady back-and-forth movement for smooth, unpredictable drift.',
  }),
  '6B': effect('6B', 'Gen Lite', 'Rate', 'Depth', 'Crinkles & snags', 'Tape stop', {
    about: 'A worn-tape simulation: wobble, hiss and dropouts that make things sound old and analog.',
    time: 'How fast the tape wobbles; also how quickly a tape stop slows down.',
    modify: 'How strong the wobble and the background noise are.',
    alt: 'How damaged the tape is, and how often it snags.',
    hold: 'Tape stop: the wet sound winds down in pitch and speed until it stops. TIME sets how fast.',
  }),
};
