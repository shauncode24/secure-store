import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startAutoLock } from '../../src/state/autoLock.ts';

class FakeDocument extends EventTarget {
  hidden = false;
  fire(type: string) {
    this.dispatchEvent(new Event(type));
  }
}

const IDLE = 60_000;
let target: FakeDocument;
const onLock = vi.fn();

const start = () => startAutoLock({ idleMs: IDLE, onLock, target });

beforeEach(() => {
  vi.useFakeTimers();
  target = new FakeDocument();
  onLock.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('startAutoLock', () => {
  it('locks after the idle time, once', () => {
    start();
    vi.advanceTimersByTime(IDLE - 1);
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(IDLE);
    expect(onLock).toHaveBeenCalledOnce();
  });

  it('starts the idle time again on activity', () => {
    start();
    vi.advanceTimersByTime(IDLE - 1);
    target.fire('pointerdown');
    vi.advanceTimersByTime(IDLE - 1);
    expect(onLock).not.toHaveBeenCalled();
  });

  it('locks at once when hidden', () => {
    start();
    target.hidden = true;
    target.fire('visibilitychange');
    expect(onLock).toHaveBeenCalledOnce();
  });

  it('locks if already hidden when it starts', async () => {
    target.hidden = true;
    start();
    await Promise.resolve();
    expect(onLock).toHaveBeenCalledOnce();
  });

  it('locks on the first activity after the clock jumped, as after sleep', () => {
    start();
    vi.setSystemTime(Date.now() + IDLE * 10);
    target.fire('keydown');
    expect(onLock).toHaveBeenCalledOnce();
  });

  it('does nothing once stopped', () => {
    start()();
    target.hidden = true;
    target.fire('visibilitychange');
    vi.advanceTimersByTime(IDLE * 2);
    expect(onLock).not.toHaveBeenCalled();
  });
});
