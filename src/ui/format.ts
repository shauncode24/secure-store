export const possessive = (name: string) => (name.endsWith('s') ? `${name}’` : `${name}’s`);

export function count(n: number, one: string, many = `${one}s`): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}
