import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLEAR_AFTER_MS, createClipboard } from '../../src/state/clipboard.ts';
import { unlockDelayMs } from '../../src/state/throttle.ts';

const write = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  write.mockReset().mockResolvedValue();
});
afterEach(() => vi.useRealTimers());

describe('clipboard', () => {
  it('clears 30 s after the last copy', async () => {
    const clipboard = createClipboard({ write, autoClear: true });
    await clipboard.copy('one');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS - 1);
    await clipboard.copy('two');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS - 1);
    expect(write.mock.calls).toEqual([['one'], ['two']]);
    await vi.advanceTimersByTimeAsync(1);
    expect(write).toHaveBeenLastCalledWith('');
    expect(clipboard.getStatus()).toBe('idle');
  });

  it('retries a refused clear when the app is focused again', async () => {
    const clipboard = createClipboard({ write, autoClear: true });
    await clipboard.copy('secret');
    write.mockRejectedValueOnce(new Error('Document is not focused'));
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS);
    expect(clipboard.getStatus()).toBe('waiting');
    clipboard.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(clipboard.getStatus()).toBe('idle');
    expect(write).toHaveBeenLastCalledWith('');
  });

  it('never clears by itself where that is not allowed', async () => {
    const clipboard = createClipboard({ write, autoClear: false });
    await clipboard.copy('secret');
    await vi.advanceTimersByTimeAsync(CLEAR_AFTER_MS * 2);
    clipboard.retry();
    expect(write).toHaveBeenCalledOnce();
    expect(clipboard.getStatus()).toBe('copied');
    await clipboard.clear();
    expect(write).toHaveBeenLastCalledWith('');
  });

  it('reports a failed copy', async () => {
    write.mockRejectedValue(new Error('denied'));
    const clipboard = createClipboard({ write, autoClear: true });
    const listener = vi.fn();
    clipboard.subscribe(listener);
    await clipboard.copy('secret');
    expect(clipboard.getStatus()).toBe('failed');
    expect(listener).toHaveBeenCalled();
  });
});

describe('unlockDelayMs', () => {
  it('waits longer after each failure, up to 30 s', () => {
    expect([1, 2, 3, 4, 5, 20].map(unlockDelayMs)).toEqual([0, 0, 2000, 4000, 8000, 30_000]);
  });
});
