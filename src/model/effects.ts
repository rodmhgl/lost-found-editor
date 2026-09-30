// The 12 Effects and what TIME, MODIFY, ALT and Hold mean for each (SPEC.md §3.2).

export type ModeNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type Variant = 'A' | 'B';
export type EffectId = `${ModeNumber}${Variant}`;

export type EffectDef = {
  id: EffectId;
  mode: ModeNumber;
  variant: Variant;
  name: string;
  time: string;
  modify: string;
  alt: string;
  hold: string;
};

export const MODE_NAMES: Record<ModeNumber, string> = {
  1: 'Reverb',
  2: 'Pitch',
  3: 'Warp',
  4: 'Delay',
  5: 'Synth',
  6: 'Bend',
};

const effect = (id: EffectId, name: string, time: string, modify: string, alt: string, hold: string): EffectDef => ({
  id,
  mode: Number(id[0]) as ModeNumber,
  variant: id[1] as Variant,
  name,
  time,
  modify,
  alt,
  hold,
});

export const EFFECTS: Record<EffectId, EffectDef> = {
  '1A': effect('1A', 'Slow-verb', 'Size', 'Decay', 'Diffusion', 'Freeze'),
  '1B': effect('1B', 'Useful Ambience', 'Size', 'Decay', 'Diffusion', 'Freeze'),
  '2A': effect('2A', 'Orchestral Swell', 'Swell time', 'Pitch', 'Feedback', 'Freeze'),
  '2B': effect('2B', 'Pitch Repeater', 'Delay', 'Pitch', 'Number of repeats', 'Freeze'),
  '3A': effect('3A', 'Pinging Phaser', 'Rate', 'Poles', 'Resonance', 'Pause'),
  '3B': effect('3B', 'Spectral Modulator', 'Rate', 'Depth', 'Resonance', 'Pause'),
  '4A': effect('4A', 'Tape Echo', 'Delay time', 'Feedback', 'Stability', 'Infinite'),
  '4B': effect('4B', 'Grain Tumbler', 'Grain size', 'Feedback', 'Grain shape', 'Infinite'),
  '5A': effect('5A', 'Impulse Synthesizer', 'Portamento', 'Texture', 'Attack/Release', 'Infinite'),
  '5B': effect('5B', 'Sympathetic Resonator', 'Onset', 'Feedback', 'Octave', 'Pitch freeze'),
  '6A': effect('6A', 'Ensemble Expander', 'Rate', 'Depth', 'Number of voices', 'Random'),
  '6B': effect('6B', 'Gen Lite', 'Rate', 'Depth', 'Crinkles & snags', 'Tape stop'),
};
