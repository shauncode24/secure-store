// With no STUN or TURN servers, only a device's own addresses are offered. This also drops any of
// those that are public, so a connection can never leave the local network.

const PRIVATE = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^127\./,
  /^f[cd][0-9a-f]{2}:/i,
  /^fe[89ab][0-9a-f]:/i,
  /^::1$/,
];

/** Browsers usually hide local addresses behind random `.local` names, which only the LAN knows. */
export function isLocalAddress(address: string): boolean {
  return address.endsWith('.local') || PRIVATE.some((range) => range.test(address));
}

export function keepLanCandidates(sdp: string): string {
  return sdp
    .split('\r\n')
    .filter((line) => {
      if (!line.startsWith('a=candidate:')) return true;
      // a=candidate:<foundation> <component> <transport> <priority> <address> <port> typ <type>
      const [, , , , address = '', , , type] = line.split(' ');
      return type === 'host' && isLocalAddress(address);
    })
    .join('\r\n');
}
