// The few parts of the Workers runtime the relay uses, so that no extra package is needed.

interface ServerWebSocket extends WebSocket {
  accept(): void;
}

declare const WebSocketPair: new () => { 0: WebSocket; 1: ServerWebSocket };

interface ResponseInit {
  webSocket?: WebSocket;
}

interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStub;
}
