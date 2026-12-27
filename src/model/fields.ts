// The fields of an entry (ARCHITECTURE.md, section 3). Every entry has a title, the fields below,
// and any the user adds.
import type { EntryField, FieldDef } from './types.ts';

export const ENTRY_FIELDS: readonly FieldDef[] = [
  { key: 'username', label: 'Username', type: 'text', hidden: false },
  { key: 'password', label: 'Password', type: 'password', hidden: true },
  { key: 'website', label: 'Website', type: 'url', hidden: false },
  { key: 'notes', label: 'Notes', type: 'note', hidden: false },
];

/**
 * What the editor shows. An entry made from an old template keeps its own fields, and gains any
 * of the standard ones it lacks.
 */
export function editorFields(existing: EntryField[] = []): EntryField[] {
  const missing = ENTRY_FIELDS.filter((def) => !existing.some((f) => f.key === def.key));
  return [...existing, ...missing.map((def) => ({ ...def, value: '' }))];
}

const CUSTOM_PREFIX = 'custom-';

export function newCustomField(label: string, hidden: boolean): EntryField {
  const key = `${CUSTOM_PREFIX}${crypto.randomUUID()}`;
  return { key, label, type: 'text', hidden, value: '' };
}

export const isCustomField = (field: FieldDef) => field.key.startsWith(CUSTOM_PREFIX);
