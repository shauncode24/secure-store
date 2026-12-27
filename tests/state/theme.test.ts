import { describe, expect, it } from 'vitest';
import { readTheme, resolveTheme, writeTheme } from '../../src/state/theme.ts';

function memory() {
  const values = new Map<string, string>();
  return () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  });
}

const blocked = () => {
  throw new Error('blocked');
};

describe('theme', () => {
  it('follows the device until a theme is chosen', () => {
    expect(readTheme(memory())).toBe('system');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('remembers a choice, which wins over the device', () => {
    const store = memory();
    writeTheme('light', store);
    expect(readTheme(store)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('ignores an unknown value and blocked storage', () => {
    const store = memory();
    store().setItem('theme', 'purple');
    expect(readTheme(store)).toBe('system');
    expect(readTheme(blocked)).toBe('system');
    expect(() => {
      writeTheme('dark', blocked);
    }).not.toThrow();
  });
});
