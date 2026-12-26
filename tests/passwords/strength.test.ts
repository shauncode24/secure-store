import { describe, expect, it } from 'vitest';
import { ALL_SETS, generatePassword } from '../../src/passwords/generate.ts';
import { estimateBits, measureStrength, MIN_MASTER_BITS } from '../../src/passwords/strength.ts';

describe('measureStrength', () => {
  it.each([
    '',
    'password',
    'Password123!',
    'P@ssw0rd2026',
    'Elephant123!',
    'qwertyuiop123456',
    'aaaaaaaaaaaaaaaaaaaaaaaa',
    'abcabcabcabcabcabcabcabc',
    'sunshine sunshine sunshine sunshine',
    'my-own-Pass#26',
  ])('does not accept %j as a master password', (password) => {
    expect(estimateBits(password)).toBeLessThan(MIN_MASTER_BITS);
  });

  it.each([
    'correct horse battery staple plane',
    'violet-anchor-meadow-pencil-thunder',
    'kT7#qZ9!mW2@xP4&',
  ])('accepts %j', (password) => {
    expect(estimateBits(password)).toBeGreaterThanOrEqual(MIN_MASTER_BITS);
  });

  it('typically rates generated passwords as very strong', () => {
    const levels = Array.from(
      { length: 100 },
      () => measureStrength(generatePassword(20, ALL_SETS)).level,
    );
    expect(levels.filter((level) => level === 'veryStrong').length).toBeGreaterThan(90);
  });
});
