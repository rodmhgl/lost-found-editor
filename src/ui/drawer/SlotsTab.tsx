import { SLOTS, isToggleSlot, slotNumber, slotReach } from '../../model/slots';
import { useEditorStore } from '../../store/editorStore';
import { StoreButton } from '../StoreButton';

/** The selected Slot's actions, and a map of all 122 Slots (SPEC.md §5.7). */
export function SlotsTab() {
  const selectedSlot = useEditorStore((s) => s.selectedSlot);
  const selectSlot = useEditorStore((s) => s.selectSlot);
  const recallSlot = useEditorStore((s) => s.recallSlot);

  return (
    <div className="slots-tab">
      <section className="slot-card" aria-label="Selected Slot">
        <div className="slot-card-reach">
          Slot {slotNumber(selectedSlot)} · {slotReach(selectedSlot)}
        </div>
        <div className="slot-card-name is-unnamed">Contents unknown</div>
        <div className="slot-card-summary">Not in the Slot Map yet — the editor hasn’t stored anything here.</div>
        <div className="slot-card-actions">
          <button type="button" className="outline-button" onClick={() => recallSlot(selectedSlot)}>
            Recall · PC {selectedSlot}
          </button>
          <StoreButton slot={selectedSlot} label="Send All + Store · CC 111" className="solid-button" />
        </div>
      </section>
      <div className="slot-map-head">
        <span>Slot Map · PC 1–{SLOTS.length}</span>
        <span>
          <span className="slot-key" aria-hidden="true" /> Toggle Slots 1–4
        </span>
      </div>
      <div className="slot-grid" role="group" aria-label="Slot Map">
        {SLOTS.map((slot) => (
          <button
            key={slot}
            type="button"
            className={`slot-cell${isToggleSlot(slot) ? ' is-toggle' : ''}${slot === selectedSlot ? ' is-active' : ''}`}
            aria-pressed={slot === selectedSlot}
            aria-label={`Slot ${slot} · ${slotReach(slot)}`}
            onClick={() => selectSlot(slot)}
          >
            {slotNumber(slot)}
          </button>
        ))}
      </div>
    </div>
  );
}
