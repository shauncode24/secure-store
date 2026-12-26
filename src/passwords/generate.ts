// Random passwords. Randomness comes only from crypto.getRandomValues.

export const CHARACTER_SETS = {
  upper: { label: 'A–Z', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  lower: { label: 'a–z', chars: 'abcdefghijklmnopqrstuvwxyz' },
  digits: { label: '0–9', chars: '0123456789' },
  symbols: { label: 'symbols', chars: '!@#$%^&*()-_=+[]{};:,.?' },
} as const;

export type CharacterSet = keyof typeof CHARACTER_SETS;

export const ALL_SETS = Object.keys(CHARACTER_SETS) as CharacterSet[];
export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;
export const DEFAULT_LENGTH = 20;

/** A uniform integer in [0, bound). Rejects the values that would bias a plain remainder. */
function randomBelow(bound: number): number {
  const limit = Math.floor(0x1_0000_0000 / bound) * bound;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    value = crypto.getRandomValues(buffer)[0] ?? 0;
  } while (value >= limit);
  return value % bound;
}

/** Every chosen set appears at least once in the result. */
export function generatePassword(length: number, sets: readonly CharacterSet[]): string {
  if (sets.length === 0) throw new RangeError('Choose at least one kind of character.');
  if (!Number.isInteger(length) || length < sets.length || length > MAX_LENGTH) {
    throw new RangeError('Invalid password length.');
  }
  const groups = sets.map((set) => CHARACTER_SETS[set].chars);
  const alphabet = groups.join('');

  // Retrying whole passwords, rather than patching one, keeps every valid result equally likely.
  for (;;) {
    let password = '';
    for (let i = 0; i < length; i++) password += alphabet.charAt(randomBelow(alphabet.length));
    if (groups.every((group) => Array.from(password).some((c) => group.includes(c))))
      return password;
  }
}
