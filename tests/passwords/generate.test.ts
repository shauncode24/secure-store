import { describe, expect, it } from 'vitest';
import {
  ALL_SETS,
  CHARACTER_SETS,
  generatePassword,
  MAX_LENGTH,
} from '../../src/passwords/generate.ts';

describe('generatePassword', () => {
  it('has the asked length and every chosen kind of character', () => {
    for (let i = 0; i < 200; i++) {
      const password = generatePassword(8, ALL_SETS);
      expect(password).toHaveLength(8);
      for (const set of ALL_SETS) {
        expect(Array.from(password).some((c) => CHARACTER_SETS[set].chars.includes(c))).toBe(true);
      }
    }
  });

  it('uses only the chosen kinds', () => {
    expect(generatePassword(64, ['digits'])).toMatch(/^\d{64}$/);
    expect(generatePassword(32, ['upper', 'lower'])).toMatch(/^[A-Za-z]{32}$/);
  });

  it('does not repeat itself', () => {
    const made = new Set(Array.from({ length: 100 }, () => generatePassword(20, ALL_SETS)));
    expect(made.size).toBe(100);
  });

  it('rejects impossible requests', () => {
    expect(() => generatePassword(20, [])).toThrow(RangeError);
    expect(() => generatePassword(3, ALL_SETS)).toThrow(RangeError);
    expect(() => generatePassword(MAX_LENGTH + 1, ALL_SETS)).toThrow(RangeError);
  });
});
