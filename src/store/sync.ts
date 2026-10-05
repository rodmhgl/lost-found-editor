import type { RandomTarget } from '../midi/map';
import type { Channel } from '../model/derive';

// How far the editor trusts that the Working State matches the pedal (SPEC.md §5.2).
// The pedal sends no MIDI, so these rules are all the editor has.

export type SyncStatus = 'inSync' | 'possiblyStale' | 'unknown';

/** What can move the Sync Status. Going Live joins this with Slots (#15). */
export type SyncEvent = 'sendAll' | 'reconnect' | 'edit' | 'recall' | { random: RandomTarget };

/** Channels whose Mode the editor no longer knows; each shows "Mode: unknown" (SPEC.md §5.2). */
export type UnknownModes = Record<Channel, boolean>;

export const NO_UNKNOWN_MODES: UnknownModes = { L: false, R: false };

export const SYNC_STATUS_LABELS: Record<SyncStatus, string> = {
  inSync: 'In Sync',
  possiblyStale: 'Possibly Stale',
  unknown: 'Unknown',
};

/** On launch the pedal may hold anything. */
export const INITIAL_SYNC_STATUS: SyncStatus = 'possiblyStale';

export function nextSyncStatus(status: SyncStatus, event: SyncEvent): SyncStatus {
  // The pedal picks a Mode the editor can't see.
  if (typeof event === 'object') return 'unknown';
  switch (event) {
    case 'sendAll':
      return 'inSync';
    case 'reconnect':
      return 'possiblyStale';
    case 'edit':
      // A single edit only fixes one control, so it can never earn trust it didn't have.
      return status;
    case 'recall':
      // There is no Slot Map yet, so the editor never knows what a recalled Slot holds (#15 refines this).
      return 'unknown';
  }
}

/** Which Channels show "Mode: unknown": only those a Random trigger hit, or both after an unknown recall. */
export function nextUnknownModes(modes: UnknownModes, event: SyncEvent): UnknownModes {
  if (typeof event === 'object') {
    const { random } = event;
    return { L: modes.L || random !== 'R', R: modes.R || random !== 'L' };
  }
  switch (event) {
    case 'sendAll':
    case 'reconnect':
      // The Sync Status has left Unknown, so no Channel is singled out any more.
      return NO_UNKNOWN_MODES;
    case 'edit':
      return modes;
    case 'recall':
      return { L: true, R: true };
  }
}
