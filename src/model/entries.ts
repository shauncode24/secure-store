// What the lists and search show of an entry.
import type { Entry, EntryField } from './types.ts';

/** The line under the title: the first field, such as the username or SSID, unless it is secret. */
export function subtitleField(entry: Entry): EntryField | undefined {
  const [first] = entry.fields;
  return first && !first.hidden && first.type !== 'note' && first.value !== '' ? first : undefined;
}

/** The secret offered on the list card. */
export function secretField(entry: Entry): EntryField | undefined {
  const filled = entry.fields.filter((f) => f.value !== '');
  return filled.find((f) => f.type === 'password') ?? filled.find((f) => f.hidden);
}

const fold = (text: string) => text.normalize('NFC').toLocaleLowerCase();

/** Matches the title and the visible fields. Hidden values are never searched. */
export function matchesQuery(entry: Entry, query: string): boolean {
  const wanted = fold(query.trim());
  if (wanted === '') return true;
  const texts = [entry.title, ...entry.fields.filter((f) => !f.hidden).map((f) => f.value)];
  return texts.some((text) => fold(text).includes(wanted));
}
