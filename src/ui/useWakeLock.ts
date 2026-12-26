import { useEffect } from 'react';

/** Keeps the screen on while a sync or pairing is under way, where the browser allows it. */
export function useWakeLock(): void {
  useEffect(() => {
    let done = false;
    let lock: WakeLockSentinel | undefined;
    const wakeLock = (navigator as Partial<Navigator>).wakeLock;
    void wakeLock?.request('screen').then(
      (sentinel) => {
        if (done) void sentinel.release();
        else lock = sentinel;
      },
      () => undefined,
    );
    return () => {
      done = true;
      void lock?.release();
    };
  }, []);
}
