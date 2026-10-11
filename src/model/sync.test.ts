import { describe, expect, it } from 'vitest';
import { INITIAL_SYNC_STATUS, NO_UNKNOWN_MODES, nextSync, nextSyncStatus, type SyncStatus } from './sync';

const ALL: SyncStatus[] = ['inSync', 'possiblyStale', 'unknown'];

describe('Sync Status', () => {
  it('is Possibly Stale on launch', () => {
    expect(INITIAL_SYNC_STATUS).toBe('possiblyStale');
  });

  it.each(ALL)('becomes Possibly Stale on launch from the last session’s %s', (status) => {
    expect(nextSyncStatus(status, 'launch')).toBe('possiblyStale');
  });

  it.each(ALL)('becomes In Sync after Send All from %s', (status) => {
    expect(nextSyncStatus(status, 'sendAll')).toBe('inSync');
  });

  it.each(ALL)('becomes Possibly Stale on reconnect from %s', (status) => {
    expect(nextSyncStatus(status, 'reconnect')).toBe('possiblyStale');
  });

  it.each(ALL)('becomes Possibly Stale after going Live from %s', (status) => {
    expect(nextSyncStatus(status, 'live')).toBe('possiblyStale');
  });

  it.each(ALL)('becomes Possibly Stale after a Factory Reset from %s', (status) => {
    expect(nextSyncStatus(status, 'factoryReset')).toBe('possiblyStale');
  });

  it.each(ALL)('becomes Possibly Stale when a whole Working State is loaded, until it is sent, from %s', (status) => {
    expect(nextSyncStatus(status, 'loaded')).toBe('possiblyStale');
  });

  it.each(ALL)('stays %s after a single edit', (status) => {
    expect(nextSyncStatus(status, 'edit')).toBe(status);
  });

  it.each(ALL)('becomes In Sync after recalling a Slot the Slot Map knows from %s', (status) => {
    expect(nextSyncStatus(status, 'recallKnown')).toBe('inSync');
  });

  it.each(ALL)('becomes Unknown after recalling a Slot the Slot Map doesn’t know from %s', (status) => {
    expect(nextSyncStatus(status, 'recallUnknown')).toBe('unknown');
  });

  it.each(ALL)('becomes Unknown after a pedal Random trigger from %s', (status) => {
    expect(nextSyncStatus(status, { random: 'L' })).toBe('unknown');
    expect(nextSyncStatus(status, { random: 'both' })).toBe('unknown');
  });
});

describe('Channels whose Mode is unknown', () => {
  const unknown = (L: boolean, R: boolean) => ({ status: 'unknown' as const, unknownModes: { L, R } });

  it('starts with none', () => {
    expect(NO_UNKNOWN_MODES).toEqual({ L: false, R: false });
  });

  it('marks only the Channel a Random trigger affected, or both', () => {
    const inSync = { status: 'inSync' as const, unknownModes: NO_UNKNOWN_MODES };

    expect(nextSync(inSync, { random: 'L' })).toEqual(unknown(true, false));
    expect(nextSync(inSync, { random: 'R' })).toEqual(unknown(false, true));
    expect(nextSync(inSync, { random: 'both' })).toEqual(unknown(true, true));
    expect(nextSync(unknown(true, false), { random: 'R' })).toEqual(unknown(true, true));
  });

  it('marks both after recalling a Slot the Slot Map doesn’t know', () => {
    expect(nextSync(unknown(true, false), 'recallUnknown')).toEqual(unknown(true, true));
  });

  it('keeps them through single edits', () => {
    expect(nextSync(unknown(true, false), 'edit')).toEqual(unknown(true, false));
  });

  it.each(['sendAll', 'reconnect', 'recallKnown'] as const)(
    'clears them on %s, as the Sync Status leaves Unknown',
    (event) => {
      expect(nextSync(unknown(true, true), event).unknownModes).toEqual(NO_UNKNOWN_MODES);
    },
  );
});
