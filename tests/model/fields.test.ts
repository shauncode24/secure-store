import { describe, expect, it } from 'vitest';
import { editorFields } from '../../src/model/fields.ts';

const keys = (fields: { key: string }[]) => fields.map((f) => f.key);

describe('editorFields', () => {
  it('gives a new entry the standard fields, all empty', () => {
    const fields = editorFields();
    expect(keys(fields)).toEqual(['username', 'password', 'website', 'notes']);
    expect(fields.every((f) => f.value === '')).toBe(true);
  });

  it('keeps what an older entry has, and adds what it lacks', () => {
    const ssid = {
      key: 'ssid',
      label: 'SSID',
      type: 'text' as const,
      hidden: false,
      value: 'home',
    };
    const password = { ...ssid, key: 'password', type: 'password' as const, value: 'secret' };
    const fields = editorFields([ssid, password]);
    expect(keys(fields)).toEqual(['ssid', 'password', 'username', 'website', 'notes']);
    expect(fields.slice(0, 2)).toEqual([ssid, password]);
  });
});
