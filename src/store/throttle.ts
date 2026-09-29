/** SPEC.md §5.11: at most one message per 5 ms per parameter while dragging. */
export const SEND_INTERVAL_MS = 5;

export type Clock = {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
};

const realClock: Clock = {
  now: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
};

/**
 * Sends at most one message per key per interval. A message that arrives too soon is held,
 * replaced by any newer one for the same key, and sent when the interval ends, so the final
 * value always goes out.
 */
export function createThrottledSender<K, M>(
  send: (message: M) => void,
  intervalMs = SEND_INTERVAL_MS,
  clock: Clock = realClock,
) {
  const lastSent = new Map<K, number>();
  const pending = new Map<K, M>();

  function flush(key: K) {
    const message = pending.get(key);
    if (message === undefined) return;
    pending.delete(key);
    lastSent.set(key, clock.now());
    send(message);
  }

  return (key: K, message: M) => {
    const last = lastSent.get(key);
    const wait = last === undefined ? 0 : last + intervalMs - clock.now();
    if (wait <= 0 && !pending.has(key)) {
      lastSent.set(key, clock.now());
      send(message);
      return;
    }
    if (!pending.has(key)) clock.setTimeout(() => flush(key), Math.max(wait, 0));
    pending.set(key, message);
  };
}
