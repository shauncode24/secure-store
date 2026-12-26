/** A pairing or sync that did not finish. The message is shown to the user as it is. */
export class SyncError extends Error {
  override name = 'SyncError';
}

export const MESSAGES = {
  noPeer: (name: string) => `Your ${name} didn’t respond in 2 minutes.`,
  noConnection:
    'Couldn’t connect. Are both devices on the same Wi-Fi? Guest networks usually block this.',
  lost: 'The connection was lost. Nothing was changed on this device.',
  relay: 'Couldn’t reach the relay. Check this device’s internet connection.',
  signedOut: 'Sign-in expired. Reload the app to sign in again.',
  busy: 'Too many devices are using this pairing. Wait two minutes and try again.',
  invalid: 'The other device sent something unexpected, so nothing was changed.',
} as const;
