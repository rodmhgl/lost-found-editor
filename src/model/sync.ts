import type { RandomTarget } from '../midi/map';
import type { Channel } from './derive';

// How far the editor trusts that the Working State matches the pedal (SPEC.md §5.2).
// The pedal sends no MIDI, so these rules are all the editor has.

export type SyncStatus = 'inSync' | 'possiblyStale' | 'unknown';

/** What can move the Sync Status. */
export type SyncEvent =
  | 'sendAll'
  /** The editor has started, from defaults or the last session. */
  | 'launch'
  | 'reconnect'
  | 'live'
  | 'factoryReset'
  | 'edit'
  /** A Slot recalled whose Slot Map entry the Working State now is. */
  | 'recallKnown'
  /** A Slot recalled that the Slot Map has no entry for. */
  | 'recallUnknown'
  /** A whole new Working State (a recalled Preset, or New): the pedal lags behind it until Send All finishes. */
  | 'loaded'
  | { random: RandomTarget };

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
    // The Slot holds what the editor last stored there, and the Working State is now that snapshot.
    case 'recallKnown':
      return 'inSync';
    case 'launch':
    case 'reconnect':
    // Live follows the physical knobs, a Factory Reset puts back defaults, and a newly loaded Working State
    // hasn't reached the pedal yet: none of them is the Working State.
    case 'live':
    case 'factoryReset':
    case 'loaded':
      return 'possiblyStale';
    case 'edit':
      // A single edit only fixes one control, so it can never earn trust it didn't have.
      return status;
    case 'recallUnknown':
      return 'unknown';
  }
}

export type SyncState = { status: SyncStatus; unknownModes: UnknownModes };

/**
 * The Sync Status and which Channels show "Mode: unknown". A Channel's Mode is only ever unknown while the
 * Sync Status is: whatever makes it leave Unknown makes every Mode known again.
 */
export function nextSync(sync: SyncState, event: SyncEvent): SyncState {
  const status = nextSyncStatus(sync.status, event);
  if (status !== 'unknown') return { status, unknownModes: NO_UNKNOWN_MODES };
  if (typeof event === 'object') {
    // Only the Channel(s) a Random trigger hit; any already unknown stay so.
    const { random } = event;
    return { status, unknownModes: { L: sync.unknownModes.L || random !== 'R', R: sync.unknownModes.R || random !== 'L' } };
  }
  // An unknown recall hides both Modes; an edit fixes one control, not a Mode.
  return { status, unknownModes: event === 'recallUnknown' ? { L: true, R: true } : sync.unknownModes };
}
