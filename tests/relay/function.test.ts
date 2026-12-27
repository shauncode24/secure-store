import { describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../functions/api/relay/[room].ts';

const ROOM = 'a'.repeat(64);
const APP = 'https://app.example';

function call(options: { room?: string; origin?: string; headers?: Record<string, string> } = {}) {
  const { room = ROOM, origin = APP, headers = { Upgrade: 'websocket' } } = options;
  const fetch = vi.fn(() => Promise.resolve(new Response('forwarded')));
  const response = onRequest({
    request: new Request(`${APP}/api/relay/${room}`, { headers: { ...headers, Origin: origin } }),
    params: { room },
    env: { RELAY: { idFromName: (name) => name, get: () => ({ fetch }) } },
  });
  return { response: Promise.resolve(response), fetch };
}

describe('relay Pages Function', () => {
  it('passes a WebSocket from the app to its room', async () => {
    const { response, fetch } = call();
    expect((await response).status).toBe(200);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it.each([
    ['a room name of the wrong shape', { room: 'check' }, 404],
    ['a request that is not a WebSocket', { headers: {} }, 426],
    ['another website', { origin: 'https://evil.example' }, 403],
    ['a sandboxed page, whose origin is "null"', { origin: 'null' }, 403],
    ['an empty origin', { origin: '' }, 403],
  ])('refuses %s', async (_name, options, status) => {
    const { response, fetch } = call(options);
    expect((await response).status).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });
});
