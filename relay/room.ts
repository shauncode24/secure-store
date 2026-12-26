// The rules of one relay room: two peers, and messages passed from one to the other. Nothing is
// stored or logged. See SECURITY.md, section 5.

export const LIMITS = {
  peers: 2,
  messageBytes: 16 * 1024,
  messagesPerSession: 50,
  lifetimeMs: 2 * 60 * 1000,
} as const;

export const CLOSE = { full: 4001, expired: 4002, tooBig: 4003, tooMany: 4004 } as const;

/** Sent to both peers once the second one arrives. */
export const READY = JSON.stringify({ relay: 'ready' });

export interface RoomSocket {
  send(data: string): void;
  close(code: number, reason: string): void;
}

export class Room {
  #peers = new Set<RoomSocket>();
  #messages = 0;
  #expiry: ReturnType<typeof setTimeout> | undefined;

  /** False if the room is full, in which case the socket has been closed. */
  join(socket: RoomSocket): boolean {
    if (this.#peers.size >= LIMITS.peers) {
      socket.close(CLOSE.full, 'Room is full');
      return false;
    }
    if (this.#peers.size === 0) {
      this.#messages = 0;
      this.#expiry = setTimeout(() => {
        this.#closeAll(CLOSE.expired, 'Room expired');
      }, LIMITS.lifetimeMs);
    }
    this.#peers.add(socket);
    if (this.#peers.size === LIMITS.peers) for (const peer of this.#peers) peer.send(READY);
    return true;
  }

  message(from: RoomSocket, data: unknown): void {
    if (!this.#peers.has(from)) return;
    // Only text is relayed. A character is at least one byte, so the length is checked first.
    if (
      typeof data !== 'string' ||
      data.length > LIMITS.messageBytes ||
      new TextEncoder().encode(data).length > LIMITS.messageBytes
    ) {
      this.#drop(from, CLOSE.tooBig, 'Message too large');
      return;
    }
    if (++this.#messages > LIMITS.messagesPerSession) {
      this.#closeAll(CLOSE.tooMany, 'Too many messages');
      return;
    }
    for (const peer of this.#peers) if (peer !== from) peer.send(data);
  }

  leave(socket: RoomSocket): void {
    this.#peers.delete(socket);
    if (this.#peers.size === 0) clearTimeout(this.#expiry);
  }

  #drop(socket: RoomSocket, code: number, reason: string): void {
    this.leave(socket);
    socket.close(code, reason);
  }

  #closeAll(code: number, reason: string): void {
    for (const peer of [...this.#peers]) this.#drop(peer, code, reason);
  }
}
