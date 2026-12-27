// GET /api/relay/<64 hex characters>, upgraded to a WebSocket in that relay room. It sits on the
// app's own origin, so Cloudflare Access protects it. Nothing is logged.

interface Context {
  request: Request;
  params: Record<string, string | string[]>;
  env: { RELAY: DurableObjectNamespace };
}

export function onRequest({ request, params, env }: Context): Response | Promise<Response> {
  const { room } = params;
  if (typeof room !== 'string' || !/^[0-9a-f]{64}$/.test(room)) {
    return new Response('Not found', { status: 404 });
  }
  if (request.method !== 'GET' || request.headers.get('Upgrade') !== 'websocket') {
    return new Response('Expected a WebSocket', { status: 426 });
  }
  // Another website must not be able to use this login to open rooms.
  const origin = request.headers.get('Origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host) {
    return new Response('Forbidden', { status: 403 });
  }
  return env.RELAY.get(env.RELAY.idFromName(room)).fetch(request);
}
