// How far the editor trusts that the Working State matches the pedal (SPEC.md §5.2).
// The pedal sends no MIDI, so these rules are all the editor has.

export type SyncStatus = 'inSync' | 'possiblyStale' | 'unknown';

/**
 * What can move the Sync Status. Going Live and Random join this with Slots (#15) and
 * Performance Controls (#9).
 */
export type SyncEvent = 'sendAll' | 'reconnect' | 'edit' | 'recall';

export const SYNC_STATUS_LABELS: Record<SyncStatus, string> = {
  inSync: 'In Sync',
  possiblyStale: 'Possibly Stale',
  unknown: 'Unknown',
};

/** On launch the pedal may hold anything. */
export const INITIAL_SYNC_STATUS: SyncStatus = 'possiblyStale';

export function nextSyncStatus(status: SyncStatus, event: SyncEvent): SyncStatus {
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
