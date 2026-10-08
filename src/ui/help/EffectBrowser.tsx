import { deriveEffect } from '../../model/derive';
import { EFFECTS, MODE_NAMES, type ModeNumber } from '../../model/effects';
import { useEditorStore } from '../../store/editorStore';

const MODES: ModeNumber[] = [1, 2, 3, 4, 5, 6];

const CONTROLS = [
  { key: 'time', label: 'TIME' },
  { key: 'modify', label: 'MODIFY' },
  { key: 'alt', label: 'ALT' },
  { key: 'hold', label: 'Hold' },
] as const;

/** All 12 Effects with what TIME, MODIFY, ALT and Hold do in each (SPEC.md §5.10); marks the ones in use. */
export function EffectBrowser() {
  const working = useEditorStore((s) => s.editor.working);
  const inUse = { L: deriveEffect('L', working), R: deriveEffect('R', working) };

  return (
    <section className="effect-browser" aria-label="Effect browser">
      <p className="help-lead">
        Each Mode has two Effects, its Variants A and B. Modify picks the Variant: below noon is A, above noon is B, and
        the further from noon, the stronger it gets.
      </p>
      {MODES.map((mode) => (
        <section key={mode} className="effect-mode" aria-labelledby={`effect-mode-${mode}`}>
          <h3 id={`effect-mode-${mode}`} className="effect-mode-title">
            Mode {mode} · {MODE_NAMES[mode]}
          </h3>
          {(['A', 'B'] as const).map((variant) => {
            const effect = EFFECTS[`${mode}${variant}`];
            const channels = (['L', 'R'] as const).filter((c) => inUse[c] === effect.id);
            return (
              <article key={effect.id} className="effect-entry" aria-labelledby={`effect-${effect.id}`}>
                <h4 id={`effect-${effect.id}`} className="effect-entry-title">
                  {effect.id} {effect.name}
                  {channels.map((c) => (
                    <span key={c} className="effect-in-use">
                      {c === 'L' ? 'Left' : 'Right'} Channel
                    </span>
                  ))}
                </h4>
                <p className="effect-about">{effect.help.about}</p>
                <dl className="effect-controls">
                  {CONTROLS.map(({ key, label }) => [
                    <dt key={`${key}-term`}>
                      {label} · {effect[key]}
                    </dt>,
                    <dd key={`${key}-desc`}>{effect.help[key]}</dd>,
                  ])}
                </dl>
              </article>
            );
          })}
        </section>
      ))}
    </section>
  );
}
