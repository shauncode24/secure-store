import { describe, expect, it } from 'vitest';
import { estimateBits, MIN_MASTER_BITS } from '../../src/passwords/strength.ts';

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
  ])('does not rate %j as strong', (password) => {
    expect(estimateBits(password)).toBeLessThan(MIN_MASTER_BITS);
  });

  it.each([
    'correct horse battery staple plane',
    'violet-anchor-meadow-pencil-thunder',
    'kT7#qZ9!mW2@xP4&',
  ])('rates %j as strong', (password) => {
    expect(estimateBits(password)).toBeGreaterThanOrEqual(MIN_MASTER_BITS);
  });
});
