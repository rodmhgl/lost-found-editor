import { describe, expect, it } from 'vitest';
import { INITIAL_SYNC_STATUS, NO_UNKNOWN_MODES, nextSyncStatus, nextUnknownModes, type SyncStatus } from './sync';

const ALL: SyncStatus[] = ['inSync', 'possiblyStale', 'unknown'];

describe('Sync Status', () => {
  it('is Possibly Stale on launch', () => {
    expect(INITIAL_SYNC_STATUS).toBe('possiblyStale');
  });

  it.each(ALL)('becomes In Sync after Send All from %s', (status) => {
    expect(nextSyncStatus(status, 'sendAll')).toBe('inSync');
  });

  it.each(ALL)('becomes Possibly Stale on reconnect from %s', (status) => {
    expect(nextSyncStatus(status, 'reconnect')).toBe('possiblyStale');
  });

  it.each(ALL)('stays %s after a single edit', (status) => {
    expect(nextSyncStatus(status, 'edit')).toBe(status);
  });

  it.each(ALL)('becomes Unknown after recalling a Slot from %s, as no Slot Map knows it yet', (status) => {
    expect(nextSyncStatus(status, 'recall')).toBe('unknown');
  });

  it.each(ALL)('becomes Unknown after a pedal Random trigger from %s', (status) => {
    expect(nextSyncStatus(status, { random: 'L' })).toBe('unknown');
    expect(nextSyncStatus(status, { random: 'both' })).toBe('unknown');
  });
});

describe('Channels whose Mode is unknown', () => {
  it('starts with none', () => {
    expect(NO_UNKNOWN_MODES).toEqual({ L: false, R: false });
  });

  it('marks only the Channel a Random trigger affected, or both', () => {
    expect(nextUnknownModes(NO_UNKNOWN_MODES, { random: 'L' })).toEqual({ L: true, R: false });
    expect(nextUnknownModes(NO_UNKNOWN_MODES, { random: 'R' })).toEqual({ L: false, R: true });
    expect(nextUnknownModes(NO_UNKNOWN_MODES, { random: 'both' })).toEqual({ L: true, R: true });
    expect(nextUnknownModes({ L: true, R: false }, { random: 'R' })).toEqual({ L: true, R: true });
  });

  it('marks both after recalling a Slot no Slot Map knows', () => {
    expect(nextUnknownModes(NO_UNKNOWN_MODES, 'recall')).toEqual({ L: true, R: true });
  });

  it('keeps them through single edits', () => {
    expect(nextUnknownModes({ L: true, R: false }, 'edit')).toEqual({ L: true, R: false });
  });

  it.each(['sendAll', 'reconnect'] as const)('clears them on %s, as the Sync Status leaves Unknown', (event) => {
    expect(nextUnknownModes({ L: true, R: true }, event)).toEqual(NO_UNKNOWN_MODES);
  });
});
