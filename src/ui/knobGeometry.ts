// Dial drawn in a 100×100 viewBox: a 270° track, open at the bottom, centred on (50, 50).

export const SWEEP_DEG = 270;
export const TRACK_RADIUS = 40;

/** Angle in degrees clockwise from 12 o'clock for a 0–1 position along the sweep. */
export function angleFor(fraction: number): number {
  return -SWEEP_DEG / 2 + fraction * SWEEP_DEG;
}

function point(angleDeg: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  const x = 50 + TRACK_RADIUS * Math.sin(rad);
  const y = 50 - TRACK_RADIUS * Math.cos(rad);
  return `${+x.toFixed(2)} ${+y.toFixed(2)}`;
}

/** SVG path for the arc from the start of the sweep to `fraction`; empty at 0. */
export function arcPath(fraction: number): string {
  if (fraction <= 0) return '';
  const end = angleFor(Math.min(fraction, 1));
  const largeArc = end - angleFor(0) > 180 ? 1 : 0;
  return `M${point(angleFor(0))} A${TRACK_RADIUS} ${TRACK_RADIUS} 0 ${largeArc} 1 ${point(end)}`;
}

export const TRACK_PATH = arcPath(1);
