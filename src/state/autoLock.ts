// Locks when the app is hidden, and after a spell of inactivity (SECURITY.md, section 4).

const ACTIVITY = ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'];

export interface AutoLockOptions {
  idleMs: number;
  onLock: () => void;
  /** The document. A parameter so that tests can pass their own. */
  target?: EventTarget & { readonly hidden: boolean };
}

/** Starts watching. Returns the function that stops it. */
export function startAutoLock({ idleMs, onLock, target = document }: AutoLockOptions): () => void {
  let last = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    target.removeEventListener('visibilitychange', onVisibility);
    for (const type of ACTIVITY) target.removeEventListener(type, onActivity, true);
  };
  const lock = () => {
    if (stopped) return;
    stop();
    onLock();
  };
  const arm = () => {
    last = Date.now();
    clearTimeout(timer);
    timer = setTimeout(lock, idleMs);
  };
  // Timers pause while a computer sleeps, so the clock is checked before the timer is renewed.
  const onActivity = () => {
    if (Date.now() - last >= idleMs) lock();
    else arm();
  };
  const onVisibility = () => {
    if (target.hidden) lock();
  };

  target.addEventListener('visibilitychange', onVisibility);
  for (const type of ACTIVITY) target.addEventListener(type, onActivity, true);
  arm();
  // The app may have been hidden while the password was still being checked.
  if (target.hidden) queueMicrotask(lock);
  return stop;
}
