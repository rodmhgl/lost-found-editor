import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createThrottledSender } from './throttle';

describe('createThrottledSender', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const clock = { now: () => Date.now(), setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms) };

  it('sends the first message for a key at once', () => {
    const sent: number[] = [];
    const send = createThrottledSender<string, number>((m) => sent.push(m), 5, clock);

    send('mix', 1);

    expect(sent).toEqual([1]);
  });

  it('holds messages that arrive within the interval and sends only the latest', () => {
    const sent: number[] = [];
    const send = createThrottledSender<string, number>((m) => sent.push(m), 5, clock);

    send('mix', 1);
    send('mix', 2);
    send('mix', 3);
    expect(sent).toEqual([1]);

    vi.advanceTimersByTime(5);
    expect(sent).toEqual([1, 3]);
  });

  it('always sends the final value', () => {
    const sent: number[] = [];
    const send = createThrottledSender<string, number>((m) => sent.push(m), 5, clock);

    for (let v = 0; v < 20; v++) {
      send('mix', v);
      vi.advanceTimersByTime(1);
    }
    vi.runAllTimers();

    expect(sent.at(-1)).toBe(19);
    expect(sent.length).toBeLessThanOrEqual(5);
  });

  it('throttles each key separately', () => {
    const sent: string[] = [];
    const send = createThrottledSender<string, string>((m) => sent.push(m), 5, clock);

    send('mix', 'mix 1');
    send('blend', 'blend 1');

    expect(sent).toEqual(['mix 1', 'blend 1']);
  });

  it('sends at once again after the interval has passed', () => {
    const sent: number[] = [];
    const send = createThrottledSender<string, number>((m) => sent.push(m), 5, clock);

    send('mix', 1);
    vi.advanceTimersByTime(10);
    send('mix', 2);

    expect(sent).toEqual([1, 2]);
  });
});
