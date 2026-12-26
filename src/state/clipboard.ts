// Copying, and clearing what was copied (PLAN.md, F6 and section 4a). It lives outside the
// unlocked session on purpose: switching away to paste locks the vault, and the clear must
// still happen afterwards.

export const CLEAR_AFTER_MS = 30_000;

/**
 * `copied`: something is on the clipboard. `waiting`: the automatic clear was refused (browsers
 * only allow it while the app has focus), so it is retried when the app is next focused.
 */
export type ClipboardStatus = 'idle' | 'copied' | 'waiting' | 'failed';

export interface ClipboardOptions {
  write: (text: string) => Promise<void>;
  /** False on iOS, where only a tap may write to the clipboard. */
  autoClear: boolean;
}

export function createClipboard({ write, autoClear }: ClipboardOptions) {
  let status: ClipboardStatus = 'idle';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  const set = (next: ClipboardStatus) => {
    status = next;
    for (const listener of listeners) listener();
  };

  async function clear(): Promise<void> {
    clearTimeout(timer);
    try {
      await write('');
      set('idle');
    } catch {
      set('waiting');
    }
  }

  return {
    autoClear,
    clear,

    async copy(text: string): Promise<void> {
      clearTimeout(timer);
      try {
        await write(text);
      } catch {
        set('failed');
        return;
      }
      if (autoClear) timer = setTimeout(() => void clear(), CLEAR_AFTER_MS);
      set('copied');
    },

    /** Call when the app regains focus. */
    retry(): void {
      if (autoClear && status === 'waiting') void clear();
    },

    getStatus: () => status,

    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
