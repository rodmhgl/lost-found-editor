import { SLOTS, isToggleSlot, slotNumber, slotReach, slotReachShort } from '../model/slots';
import { useEditorStore } from '../store/editorStore';

/**
 * Every Slot, Toggle Slots first. Clicking one recalls it on the pedal (PC n).
 * Names arrive with the Slot Map (#15); until then a Slot's contents are unknown.
 */
export function SlotRail() {
  const selectedSlot = useEditorStore((s) => s.selectedSlot);
  const recallSlot = useEditorStore((s) => s.recallSlot);

  const button = (slot: number, className: string, children: React.ReactNode) => (
    <button
      key={slot}
      type="button"
      className={`${className}${slot === selectedSlot ? ' is-active' : ''}`}
      aria-current={slot === selectedSlot ? 'true' : undefined}
      aria-label={`Recall Slot ${slot} · ${slotReach(slot)}`}
      onClick={() => recallSlot(slot)}
    >
      {children}
    </button>
  );

  return (
    <nav className="slot-rail" aria-label="Slots">
      <h2 className="rail-title">Toggle Slots</h2>
      <div className="toggle-slot-tiles">
        {SLOTS.filter(isToggleSlot).map((slot) =>
          button(
            slot,
            'toggle-slot-tile',
            <>
              <span className="tile-reach">
                {slotNumber(slot)} · {slotReachShort(slot)}
              </span>
              <span className="tile-name is-unnamed">—</span>
            </>,
          ),
        )}
      </div>
      <h2 className="rail-title">Slots 5–{SLOTS.length} · PC</h2>
      <div className="slot-list">
        {SLOTS.filter((s) => !isToggleSlot(s)).map((slot) =>
          button(
            slot,
            'slot-row',
            <>
              <span className="slot-row-number">{slotNumber(slot)}</span>
              <span className="slot-row-name is-unnamed">—</span>
            </>,
          ),
        )}
      </div>
    </nav>
  );
}
