// The relay Worker. It has no public route: only the Pages Function reaches its rooms.
import { Room } from './room.ts';

export class RelayRoom {
  #room = new Room();

  fetch(request: Request): Response {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    const room = this.#room;
    if (room.join(server)) {
      server.addEventListener('message', (event) => {
        room.message(server, event.data);
      });
      const leave = () => {
        room.leave(server);
      };
      server.addEventListener('close', (event) => {
        leave();
        // Completes the closing handshake.
        try {
          server.close(event.code === 1005 ? 1000 : event.code);
        } catch {
          // Already closed.
        }
      });
      server.addEventListener('error', leave);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  fetch: () => new Response('Not found', { status: 404 }),
};
