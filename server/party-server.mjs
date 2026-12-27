import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

/**
 * Killer party relay — the Kahoot-style connection layer.
 *
 * Each party code maps to a WebSocket "room" on this server. Devices connect
 * once to /party-<code>?role=host|guest and the server relays messages between
 * them (targeted or broadcast). There is no peer discovery, WebRTC, STUN or
 * public relay involved — the same tiny messages the app already uses
 * (hello / snapshot / vote / ping …) just travel over one WebSocket.
 *
 * The server is stateless between restarts; the host device still owns the
 * game state (same protocol as before).
 *
 * Run:    npm run party:server
 * Health: GET /health
 * Env:    PORT (default 8787), NO_HOST_GRACE_MS (default 2500),
 *         MAX_ROOM_CONNECTIONS (default 64)
 */

const PORT = Number(process.env.PORT || 8787);
const NO_HOST_GRACE_MS = Number(process.env.NO_HOST_GRACE_MS || 2500);
const MAX_ROOM_CONNECTIONS = Number(process.env.MAX_ROOM_CONNECTIONS || 64);
const MAX_PAYLOAD_BYTES = 64 * 1024;
const HEARTBEAT_MS = 30_000;

/** roomId -> Map<peerId, { ws, role }> */
const rooms = new Map();

function send(ws, payload) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // The close handler will clean this connection up.
  }
}

function hasHost(room) {
  for (const peer of room.values()) {
    if (peer.role === 'host') return true;
  }
  return false;
}

function peerCount() {
  let count = 0;
  for (const room of rooms.values()) count += room.size;
  return count;
}

const server = createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url ?? '/', 'http://localhost');
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  if (url.pathname === '/health') {
    res.writeHead(200, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, peers: peerCount() }));
    return;
  }
  res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
  res.end('Killer party relay is running.\n');
});

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });

server.on('upgrade', (req, socket, head) => {
  let url;
  try {
    url = new URL(req.url ?? '/', 'http://localhost');
  } catch {
    socket.destroy();
    return;
  }
  // Room ids look like "party-abcde" (see roomIdFor() in the client).
  const match = /^\/([A-Za-z0-9_-]{1,64})$/.exec(url.pathname);
  if (!match) {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const roomId = match[1];
  const role = url.searchParams.get('role') === 'host' ? 'host' : 'guest';
  wss.handleUpgrade(req, socket, head, (ws) => {
    emitConnection(ws, roomId, role);
  });
});

function emitConnection(ws, roomId, role) {
  wss.emit('connection', ws, roomId, role);
}

wss.on('connection', (ws, roomId, role) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  let room = rooms.get(roomId);
  if (!room) {
    room = new Map();
    rooms.set(roomId, room);
  }
  if (room.size >= MAX_ROOM_CONNECTIONS) {
    try {
      ws.close(1013, 'Room is full');
    } catch {
      // ignore
    }
    return;
  }

  const peerId = randomBytes(9).toString('base64url');
  const existingPeers = [...room.keys()];
  room.set(peerId, { ws, role });
  console.log(
    `[party] ${role} ${peerId} joined ${roomId} (${room.size} in room)`,
  );

  send(ws, { type: 'welcome', peerId, peers: existingPeers });
  for (const [id, client] of room) {
    if (id === peerId) continue;
    send(client.ws, { type: 'peer-join', peerId });
  }

  // A guest joining a room with no host gets a quick "no party found" instead of
  // waiting out the full join timeout. If the host is only reloading, its
  // reconnect usually arrives well inside this grace window.
  if (role === 'guest' && !hasHost(room)) {
    const timer = setTimeout(() => {
      const current = rooms.get(roomId);
      const self = current?.get(peerId);
      if (!current || !self || self.ws !== ws) return;
      if (!hasHost(current)) send(ws, { type: 'no-host' });
    }, NO_HOST_GRACE_MS);
    ws.once('close', () => clearTimeout(timer));
  }

  let closed = false;
  const gone = () => {
    if (closed) return;
    closed = true;
    const current = rooms.get(roomId);
    if (!current) return;
    const self = current.get(peerId);
    if (!self || self.ws !== ws) return;
    current.delete(peerId);
    if (current.size === 0) {
      rooms.delete(roomId);
      console.log(`[party] room ${roomId} closed`);
    } else {
      for (const client of current.values()) {
        send(client.ws, { type: 'peer-leave', peerId });
      }
    }
  };

  ws.on('close', gone);
  ws.on('error', () => {
    try {
      ws.terminate();
    } catch {
      // ignore
    }
  });

  ws.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!message || typeof message !== 'object' || typeof message.type !== 'string') return;
    const current = rooms.get(roomId);
    if (!current) return;

    if (message.type === 'data') {
      const action =
        typeof message.action === 'string' ? message.action.slice(0, 32) : 'party';
      const out = { type: 'data', from: peerId, action, data: message.data };
      if (message.to !== undefined) {
        const targets = Array.isArray(message.to)
          ? message.to.slice(0, 32)
          : [message.to];
        for (const target of targets) {
          if (typeof target !== 'string') continue;
          const client = current.get(target);
          if (client) send(client.ws, out);
        }
      } else {
        for (const [id, client] of current) {
          if (id !== peerId) send(client.ws, out);
        }
      }
      return;
    }

    if (message.type === 'ping') {
      const id = typeof message.id === 'string' ? message.id : '';
      const target = current.get(String(message.to ?? ''));
      if (target) {
        send(target.ws, { type: 'ping', from: peerId, id });
      } else {
        send(ws, { type: 'ping-error', id });
      }
      return;
    }

    if (message.type === 'pong') {
      const id = typeof message.id === 'string' ? message.id : '';
      const target = current.get(String(message.to ?? ''));
      if (target) send(target.ws, { type: 'pong', from: peerId, id });
    }
  });
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      try {
        ws.terminate();
      } catch {
        // ignore
      }
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      // ignore
    }
  }
}, HEARTBEAT_MS);
heartbeat.unref?.();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[party] Killer party relay listening on :${PORT}`);
});

function shutdown() {
  clearInterval(heartbeat);
  for (const ws of wss.clients) {
    try {
      ws.close(1001, 'Server shutting down');
    } catch {
      // ignore
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
