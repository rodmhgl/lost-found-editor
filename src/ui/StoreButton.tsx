import { useEffect, useRef, useState } from 'react';
import { slotNumber } from '../model/slots';
import { useEditorStore } from '../store/editorStore';

/** An armed Store waits this long for its confirming click. */
const CONFIRM_MS = 5000;

/**
 * Send All, then Save to Slot. Overwrites what the Slot held, so it asks for a second click first
 * (SPEC.md §5.7); with no Slot Map yet, every Slot may hold something.
 */
export function StoreButton({ slot, label, className }: { slot: number; label: string; className?: string }) {
  const storeSlot = useEditorStore((s) => s.storeSlot);
  const sendingAll = useEditorStore((s) => s.sendingAll);
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Arming is for one Slot only.
  useEffect(() => setArmed(false), [slot]);

  return (
    <button
      type="button"
      className={`${className ?? ''}${armed ? ' is-armed' : ''}`}
      disabled={sendingAll}
      title={`Sends everything, then stores it in Slot ${slot} (CC 111), replacing what the Slot held.`}
      onClick={() => {
        clearTimeout(timer.current);
        if (!armed) {
          setArmed(true);
          timer.current = setTimeout(() => setArmed(false), CONFIRM_MS);
          return;
        }
        setArmed(false);
        void storeSlot(slot);
      }}
    >
      {armed ? `Overwrite Slot ${slotNumber(slot)}? Click again` : label}
    </button>
  );
}
