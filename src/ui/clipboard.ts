import { useSyncExternalStore } from 'react';
import { createClipboard } from '../state/clipboard.ts';
import { isIOS } from '../state/platform.ts';

export const clipboard = createClipboard({
  write: (text) => navigator.clipboard.writeText(text),
  autoClear: !isIOS,
});

window.addEventListener('focus', () => {
  clipboard.retry();
});

export const useClipboardStatus = () =>
  useSyncExternalStore(clipboard.subscribe, clipboard.getStatus);
