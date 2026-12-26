// Reads the colour tokens out of src/styles/colors.css, for the few places that cannot use CSS
// variables: the manifest, the theme-color tags and the icons (CLAUDE.md, rule 1).

export type Tokens = Record<string, string>;

function tokens(css: string): Tokens {
  return Object.fromEntries(
    [...css.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2]?.trim() ?? '']),
  );
}

export function readColors(css: string): { light: Tokens; dark: Tokens } {
  const [light = '', dark = ''] = css.split('@media (prefers-color-scheme: dark)');
  return { light: tokens(light), dark: { ...tokens(light), ...tokens(dark) } };
}

export function token(set: Tokens, name: string): string {
  const value = set[name];
  if (!value) throw new Error(`colors.css has no --color-${name}`);
  return value;
}
