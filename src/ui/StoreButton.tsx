import { slotNumber } from '../model/slots';
import { useEditorStore } from '../store/editorStore';
import { useArmedConfirm } from './useArmedConfirm';

/**
 * Send All, then Save to Slot. Overwrites what the Slot held, so it asks for a second click first
 * (SPEC.md §5.7); with no Slot Map yet, every Slot may hold something.
 */
export function StoreButton({ slot, label, className }: { slot: number; label: string; className?: string }) {
  const storeSlot = useEditorStore((s) => s.storeSlot);
  const sendingAll = useEditorStore((s) => s.sendingAll);
  // Arming is for one Slot only.
  const { armed, click } = useArmedConfirm(() => void storeSlot(slot), slot);

  return (
    <button
      type="button"
      className={`${className ?? ''}${armed ? ' is-armed' : ''}`}
      disabled={sendingAll}
      title={`Sends everything, then stores it in Slot ${slot} (CC 111), replacing what the Slot held.`}
      onClick={click}
    >
      {armed ? `Overwrite Slot ${slotNumber(slot)}? Click again` : label}
    </button>
  );
}
