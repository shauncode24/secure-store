import { useSyncExternalStore } from 'react';

/** The same query as the desktop blocks in the CSS modules. */
const QUERY = '(width >= 900px) and (height >= 601px)';

function subscribe(changed: () => void) {
  const list = window.matchMedia(QUERY);
  list.addEventListener('change', changed);
  return () => {
    list.removeEventListener('change', changed);
  };
}

/** True where the desktop mockups apply (designs/Desktop). */
export function useDesktop(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
