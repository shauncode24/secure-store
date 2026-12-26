/**
 * How long to hold the Unlock button after `failures` wrong passwords in a row. It only slows
 * casual guessing on this device: it does nothing against an offline attack.
 */
export function unlockDelayMs(failures: number): number {
  return failures < 3 ? 0 : Math.min(2 ** (failures - 2), 30) * 1000;
}
