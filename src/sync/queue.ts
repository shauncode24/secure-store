// Turns messages that arrive as events into ones that can be awaited, one at a time.
import { SyncError } from './errors.ts';

export interface Queue<T> {
  push(item: T): void;
  /** Ends the queue. Items already in it can still be read. */
  fail(error: Error): void;
  /** Waits for the next item, or throws once the queue has ended. */
  next(timeoutMs?: number, timeoutMessage?: string): Promise<T>;
}

export function createQueue<T>(): Queue<T> {
  const items: T[] = [];
  const waiting: { resolve: (item: T) => void; reject: (error: Error) => void }[] = [];
  let failure: Error | undefined;

  return {
    push(item) {
      if (failure) return;
      const waiter = waiting.shift();
      if (waiter) waiter.resolve(item);
      else items.push(item);
    },

    fail(error) {
      failure ??= error;
      for (const waiter of waiting.splice(0)) waiter.reject(failure);
    },

    next(timeoutMs, timeoutMessage) {
      const [item] = items.splice(0, 1);
      if (item !== undefined) return Promise.resolve(item);
      if (failure) return Promise.reject(failure);
      return new Promise<T>((resolve, reject) => {
        const waiter = {
          resolve: (value: T) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (error: Error) => {
            clearTimeout(timer);
            reject(error);
          },
        };
        waiting.push(waiter);
        const timer =
          timeoutMs === undefined
            ? undefined
            : setTimeout(() => {
                waiting.splice(waiting.indexOf(waiter), 1);
                reject(new SyncError(timeoutMessage ?? 'Timed out.'));
              }, timeoutMs);
      });
    },
  };
}
