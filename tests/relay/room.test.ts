import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE, LIMITS, READY, Room, type RoomSocket } from '../../relay/room.ts';

class FakeSocket implements RoomSocket {
  received: string[] = [];
  closed: number | undefined;
  send(data: string) {
    this.received.push(data);
  }
  close(code: number) {
    this.closed = code;
  }
}

let room: Room;
let a: FakeSocket;
let b: FakeSocket;

beforeEach(() => {
  vi.useFakeTimers();
  room = new Room();
  a = new FakeSocket();
  b = new FakeSocket();
  room.join(a);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('relay room', () => {
  it('tells both peers when the second arrives, then passes messages across', () => {
    expect(a.received).toEqual([]);
    room.join(b);
    room.message(a, 'offer');
    room.message(b, 'answer');
    expect(a.received).toEqual([READY, 'answer']);
    expect(b.received).toEqual([READY, 'offer']);
  });

  it('refuses a third connection', () => {
    room.join(b);
    const c = new FakeSocket();
    expect(room.join(c)).toBe(false);
    expect(c.closed).toBe(CLOSE.full);
    room.message(c, 'intruder');
    expect(a.received).toEqual([READY]);
  });

  it.each([
    'x'.repeat(LIMITS.messageBytes + 1),
    'é'.repeat(LIMITS.messageBytes / 2 + 1),
    new ArrayBuffer(8),
  ])('drops a peer that sends something too big or not text', (data) => {
    room.join(b);
    room.message(a, data);
    expect(a.closed).toBe(CLOSE.tooBig);
    expect(b.received).toEqual([READY]);
  });

  it('closes after too many messages', () => {
    room.join(b);
    for (let i = 0; i <= LIMITS.messagesPerSession; i++) room.message(a, 'm');
    expect(b.received).toHaveLength(LIMITS.messagesPerSession + 1);
    expect([a.closed, b.closed]).toEqual([CLOSE.tooMany, CLOSE.tooMany]);
  });

  it('closes two minutes after opening', () => {
    vi.advanceTimersByTime(LIMITS.lifetimeMs - 1);
    expect(a.closed).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(a.closed).toBe(CLOSE.expired);
  });

  it('starts again once empty', () => {
    vi.advanceTimersByTime(LIMITS.lifetimeMs - 1);
    room.leave(a);
    room.join(b);
    vi.advanceTimersByTime(1000);
    expect(b.closed).toBeUndefined();
  });
});
