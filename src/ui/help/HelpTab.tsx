import { useState } from 'react';
import { EffectBrowser } from './EffectBrowser';
import { HelpGuide } from './HelpGuide';

const SECTIONS = [
  { id: 'effects', label: 'Effects' },
  { id: 'connect', label: 'Getting connected' },
] as const;

type Section = (typeof SECTIONS)[number]['id'];

/** Help (SPEC.md §5.10): the Effect browser and the Getting connected guide. Hovering a control shows its own help. */
export function HelpTab() {
  const [section, setSection] = useState<Section>('effects');
  return (
    <div className="help-tab">
      <p className="help-hint">Point at any control, or move to it with Tab, to see what it does. Press ? to open or close Help.</p>
      <div className="help-sections" role="group" aria-label="Help topics">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="help-section-button"
            aria-pressed={section === s.id}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {section === 'effects' ? <EffectBrowser /> : <HelpGuide />}
    </div>
  );
}
