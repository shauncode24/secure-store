// The built-in section templates (ARCHITECTURE.md, section 3).
import type { EntryField, FieldDef } from './types.ts';

export type TemplateId = 'login' | 'wifi' | 'card' | 'blank';

const field = (
  key: string,
  label: string,
  type: FieldDef['type'] = 'text',
  hidden = false,
): FieldDef => ({ key, label, type, hidden });

export const TEMPLATES: Record<TemplateId, { name: string; fields: FieldDef[] }> = {
  login: {
    name: 'Login',
    fields: [
      field('username', 'Username'),
      field('password', 'Password', 'password', true),
      field('website', 'Website', 'url'),
      field('notes', 'Notes', 'note'),
    ],
  },
  wifi: {
    name: 'Wi-Fi',
    fields: [
      field('ssid', 'Network name (SSID)'),
      field('password', 'Password', 'password', true),
      field('security', 'Security type'),
    ],
  },
  card: {
    name: 'Card',
    fields: [
      field('holder', 'Name on card'),
      field('number', 'Number', 'text', true),
      field('expiry', 'Expiry'),
      field('cvv', 'CVV', 'text', true),
    ],
  },
  blank: { name: 'Blank', fields: [field('notes', 'Notes', 'note')] },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

const CUSTOM_PREFIX = 'custom-';

export function newCustomField(label: string, hidden: boolean): EntryField {
  const key = `${CUSTOM_PREFIX}${crypto.randomUUID()}`;
  return { key, label, type: 'text', hidden, value: '' };
}

export const isCustomField = (field: FieldDef) => field.key.startsWith(CUSTOM_PREFIX);
