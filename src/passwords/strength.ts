// A rough, dictionary-free estimate of how hard a typed password is to guess. It aims to be
// pessimistic about words, common passwords, runs and repeats, which a plain
// "length × alphabet" sum rates far too highly. It is a guide, not a guarantee.

export type StrengthLevel = 'weak' | 'fair' | 'strong' | 'veryStrong';

export interface Strength {
  bits: number;
  level: StrengthLevel;
}

/** Where a master password counts as strong. Advice only: any password is accepted. */
export const MIN_MASTER_BITS = 60;

const FAIR_BITS = 40;
const VERY_STRONG_BITS = 80;

const COMMON = [
  'password',
  'passw0rd',
  'p@ssword',
  'p@ssw0rd',
  'qwerty',
  'azerty',
  'letmein',
  'welcome',
  'iloveyou',
  'admin',
  'monkey',
  'dragon',
  'football',
  'sunshine',
  'princess',
  'master',
  'secret',
  'login',
];

const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

const LETTER_BITS = Math.log2(26);

/** Roughly pronounceable, so probably a word or name rather than random letters. */
function looksLikeWord(word: string): boolean {
  if (word.length < 3 || !/^\p{Lu}?(\p{Ll}+|\p{Lu}+)$/u.test(word)) return false;
  const lower = word.toLowerCase();
  const vowels = lower.match(/[aeiouy]/g)?.length ?? 0;
  return vowels / lower.length >= 0.2 && !/[^aeiouy]{5}/.test(lower);
}

function isRun(text: string): boolean {
  const lower = text.toLowerCase();
  const reversed = Array.from(lower).reverse().join('');
  return lower.length >= 3 && RUNS.some((run) => run.includes(lower) || run.includes(reversed));
}

function tokenBits(token: string): number {
  if (/^\p{L}+$/u.test(token)) {
    if (isRun(token)) return 5;
    const full = token.length * LETTER_BITS;
    if (!looksLikeWord(token)) return full + (/\p{Ll}\p{Lu}|\p{Lu}\p{Ll}/u.test(token) ? 2 : 0);
    const word = Math.min(full, 13 + Math.max(0, token.length - 6) * 1.5);
    return word + (/\p{Lu}/u.test(token) ? 1 : 0);
  }
  if (/^\d+$/.test(token)) {
    if (isRun(token)) return 4;
    if (/^(19|20)\d\d$/.test(token)) return 7;
    return token.length * Math.log2(10);
  }
  return token.length * 5;
}

export function estimateBits(password: string): number {
  let rest = password;
  let bits = 0;

  for (const common of COMMON) {
    const at = rest.toLowerCase().indexOf(common);
    if (at === -1) continue;
    bits += 6;
    rest = `${rest.slice(0, at)} ${rest.slice(at + common.length)}`;
  }

  // Three or more of the same character add little beyond the first.
  rest = rest.replace(/(.)\1{2,}/gu, (match, char: string) => {
    bits += Math.log2(match.length);
    return char;
  });

  const seen = new Set<string>();
  for (const token of rest.match(/\p{Lu}?\p{Ll}+|\p{Lu}+|\p{L}+|\d+|[^\p{L}\d]+/gu) ?? []) {
    // A repeated word or separator costs a guesser almost nothing extra. Single letters and
    // digits repeat by chance in random passwords, so they are not discounted.
    const repeatable = token.length >= 3 || /^[ _.-]+$/.test(token);
    bits += repeatable && seen.has(token.toLowerCase()) ? 1.5 : tokenBits(token);
    seen.add(token.toLowerCase());
  }
  return bits;
}

export function measureStrength(password: string): Strength {
  const bits = estimateBits(password.normalize('NFC'));
  const level =
    bits >= VERY_STRONG_BITS
      ? 'veryStrong'
      : bits >= MIN_MASTER_BITS
        ? 'strong'
        : bits >= FAIR_BITS
          ? 'fair'
          : 'weak';
  return { bits, level };
}

/** The bold word and the advice shown beside the meter. */
export const STRENGTH_TEXT: Record<StrengthLevel, { word: string; advice: string }> = {
  weak: { word: 'Weak.', advice: 'Try five random words.' },
  fair: { word: 'Fair.', advice: 'Make it longer to strengthen it.' },
  strong: { word: 'Strong.', advice: 'One more word makes it very strong.' },
  veryStrong: { word: 'Very strong.', advice: '' },
};
