import { describe, expect, it } from 'vitest';
import type { Entry, Section } from '../../src/model/types.ts';
import {
  readChoice,
  SORTS,
  sortEntries,
  sortSections,
  writeChoice,
} from '../../src/state/listView.ts';

const section = (name: string) => ({ id: name, name }) as Section;
const sections = ['Social', 'banking', 'Emails'].map(section);
const counts: Record<string, number> = { Social: 1, banking: 5, Emails: 1 };
const names = (sort: (typeof SORTS)[number]) =>
  sortSections(sections, sort, (s) => counts[s.name] ?? 0).map((s) => s.name);

describe('list order and layout', () => {
  it('sorts without changing the original order', () => {
    expect(names('nameAsc')).toEqual(['banking', 'Emails', 'Social']);
    expect(names('nameDesc')).toEqual(['Social', 'Emails', 'banking']);
    expect(names('entries')).toEqual(['banking', 'Social', 'Emails']);
    expect(names('custom')).toEqual(['Social', 'banking', 'Emails']);
  });

  it('sorts entries by title or by last change', () => {
    const entries = [
      { title: 'A', updatedAt: 1 },
      { title: 'B', updatedAt: 3 },
      { title: 'C', updatedAt: 2 },
    ] as Entry[];
    const titles = (sort: Parameters<typeof sortEntries>[1]) =>
      sortEntries(entries, sort).map((e) => e.title);
    expect(titles('nameAsc')).toEqual(['A', 'B', 'C']);
    expect(titles('nameDesc')).toEqual(['C', 'B', 'A']);
    expect(titles('recent')).toEqual(['B', 'C', 'A']);
  });

  it('remembers a choice, and ignores an unknown or unreadable one', () => {
    const data = new Map<string, string>();
    const store = () => ({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
    expect(readChoice('sort', SORTS, store)).toBe('custom');
    writeChoice('sort', 'entries', store);
    expect(readChoice('sort', SORTS, store)).toBe('entries');
    data.set('sort', 'nonsense');
    expect(readChoice('sort', SORTS, store)).toBe('custom');
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(readChoice('sort', SORTS, blocked)).toBe('custom');
  });
});
