// The little the app needs to know about the device it is on.

/** iPadOS reports itself as a Mac, but a Mac has no touch screen. */
export const isIOS =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** True in a Safari tab on iOS, where the vault must not be created (PLAN.md, section 4a). */
export const needsInstall =
  isIOS && (navigator as Navigator & { standalone?: boolean }).standalone !== true;

export const deviceName = !isIOS
  ? 'laptop'
  : /iPhone/.test(navigator.userAgent)
    ? 'iPhone'
    : 'iPad';
