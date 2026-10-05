import type { Routing } from '../model/derive';

const DESCRIPTION: Record<Routing, string> = {
  'L→R': 'L→R (series)',
  'L+R': 'L+R (parallel)',
  'R→L': 'R→L (series)',
};

/** Signal flow between the Channels: in → effects → out, with Spill's dry feed into the second effect. */
export function RoutingDiagram({ routing, spill }: { routing: Routing; spill: boolean }) {
  const box = (x: number, y: number, label: string) => (
    <g>
      <rect x={x} y={y} width="24" height="16" rx="3" className="routing-box" />
      <text x={x + 12} y={y + 12} className="routing-label">
        {label}
      </text>
    </g>
  );
  const [first, second] = routing === 'R→L' ? ['R', 'L'] : ['L', 'R'];

  return (
    <svg
      viewBox="0 0 120 44"
      className="routing-diagram"
      role="img"
      aria-label={`Routing: ${DESCRIPTION[routing]}${spill ? ', Spill on' : ''}`}
    >
      {routing === 'L+R' ? (
        <>
          <path d="M4 22 H16 V10 H36 M16 22 V34 H36 M60 10 H82 V22 M60 34 H82 V22 H116" className="routing-wire" />
          {box(36, 2, 'L')}
          {box(36, 26, 'R')}
        </>
      ) : (
        <>
          <path d="M4 22 H24 M48 22 H72 M96 22 H116" className="routing-wire" />
          {box(24, 14, first)}
          {box(72, 14, second)}
          {spill && (
            <>
              <path d="M14 22 V5 H60 V22" className="routing-wire routing-spill" />
              <text x="84" y="10" className="routing-label routing-spill-label">
                Spill
              </text>
            </>
          )}
        </>
      )}
    </svg>
  );
}
