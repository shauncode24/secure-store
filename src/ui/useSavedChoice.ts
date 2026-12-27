import { useState } from 'react';
import { readChoice, writeChoice } from '../state/listView.ts';

/** A choice that this device remembers. The first one is the default. */
export function useSavedChoice<T extends string>(key: string, choices: readonly [T, ...T[]]) {
  const [choice, setChoice] = useState(() => readChoice(key, choices));
  const choose = (next: T) => {
    setChoice(next);
    writeChoice(key, next);
  };
  return [choice, choose] as const;
}
