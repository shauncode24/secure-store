// How the desktop lists sections and entries. Not secret, and kept on this device like the theme.
import type { Entry, Section } from '../model/types.ts';

export const SORTS = ['custom', 'nameAsc', 'nameDesc', 'entries'] as const;
export type SectionSort = (typeof SORTS)[number];

export const ENTRY_SORTS = ['nameAsc', 'nameDesc', 'recent'] as const;
export type EntrySort = (typeof ENTRY_SORTS)[number];

export const LAYOUTS = ['grid', 'list'] as const;
export type ListLayout = (typeof LAYOUTS)[number];

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The saved choice, or the first one. */
export function readChoice<T extends string>(
  key: string,
  choices: readonly [T, ...T[]],
  store: () => Store = () => localStorage,
): T {
  try {
    const saved = store().getItem(key);
    return choices.find((choice) => choice === saved) ?? choices[0];
  } catch {
    // Storage is blocked.
    return choices[0];
  }
}

export function writeChoice(
  key: string,
  choice: string,
  store: () => Store = () => localStorage,
): void {
  try {
    store().setItem(key, choice);
  } catch {
    // The choice still applies until the app is closed.
  }
}

/** `sections` come in the user's own order, which also breaks ties. */
export function sortSections(
  sections: Section[],
  sort: SectionSort,
  entryCount: (section: Section) => number,
): Section[] {
  const byName = (a: Section, b: Section) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
  switch (sort) {
    case 'custom':
      return sections;
    case 'nameAsc':
      return sections.toSorted(byName);
    case 'nameDesc':
      return sections.toSorted((a, b) => byName(b, a));
    case 'entries':
      return sections.toSorted((a, b) => entryCount(b) - entryCount(a));
  }
}

/** `entries` come sorted by title. */
export function sortEntries(entries: Entry[], sort: EntrySort): Entry[] {
  switch (sort) {
    case 'nameAsc':
      return entries;
    case 'nameDesc':
      return entries.toReversed();
    case 'recent':
      return entries.toSorted((a, b) => b.updatedAt - a.updatedAt);
  }
}
