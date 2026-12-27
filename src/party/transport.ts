/**
 * Party transport for Killer.
 *
 * One WebSocket per device to the hosted party relay (same Kahoot-style
 * infrastructure as One Impostor's Render relay). Rooms are keyed by
 * `killer-<CODE>` so they never collide with other games using the relay.
 */

export interface PartyPeerContext {
  peerId: string;
}

export interface PartyActionSendOptions {
  target?: string | string[];
}

export interface PartyAction<T> {
  send(data: T, options?: PartyActionSendOptions): Promise<void>;
  onMessage(handler: (data: T, context: PartyPeerContext) => void): () => void;
}

export interface PartyRoomError {
  code: string;
  message?: string;
}

export interface PartyRoom {
  ready: Promise<void>;
  leave(): Promise<void>;
  ping(peerId: string): Promise<number>;
  getPeers(): Record<string, unknown>;
  onPeerJoin(handler: (context: PartyPeerContext) => void): () => void;
  onPeerLeave(handler: (context: PartyPeerContext) => void): () => void;
  onError(handler: (error: PartyRoomError) => void): () => void;
  makeAction<T>(name: string): PartyAction<T>;
}

export type PartyRoomRole = 'host' | 'guest';

const DEFAULT_WS_URL = 'wss://impostor-why5.onrender.com';
const PING_TIMEOUT_MS = 900;
const RECONNECT_MIN_MS = 250;
const RECONNECT_MAX_MS = 3000;
interface WelcomeMessage {
  type: 'welcome';
  peerId: string;
  peers?: string[];
}

interface DataMessage {
  type: 'data';
  from: string;
  action?: string;
  data: unknown;
}

type ServerMessage =
  | WelcomeMessage
  | DataMessage
  | { type: 'peer-join'; peerId: string }
  | { type: 'peer-leave'; peerId: string }
  | { type: 'ping'; from: string; id: string }
  | { type: 'pong'; from: string; id: string }
  | { type: 'ping-error'; id: string }
  | { type: 'no-host' };

interface PendingPing {
  resolve: (latency: number) => void;
  reject: (error: Error) => void;
  timer: number;
  sentAt: number;
}

function makeId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}


function configuredWsBase(): string {
  const raw = String(import.meta.env.VITE_PARTY_WS_URL ?? '').trim();
  let value = raw || DEFAULT_WS_URL;
  value = value.replace(/\/+$/, '');
  if (/^http:\/\//i.test(value)) value = `ws://${value.slice(7)}`;
  if (/^https:\/\//i.test(value)) value = `wss://${value.slice(8)}`;
  if (!/^wss?:\/\//i.test(value)) {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(value);
    value = `${local ? 'ws' : 'wss'}://${value}`;
  }
  return value;
}

function createWebSocketRoom(
  wsBase: string,
  roomId: string,
  role: PartyRoomRole,
): PartyRoom {
  const url = `${wsBase}/${encodeURIComponent(roomId)}?role=${role}`;
  const joinHandlers = new Set<(context: PartyPeerContext) => void>();
  const leaveHandlers = new Set<(context: PartyPeerContext) => void>();
  const errorHandlers = new Set<(error: PartyRoomError) => void>();
  const actionHandlers = new Map<
    string,
    Set<(data: unknown, context: PartyPeerContext) => void>
  >();
  const peers = new Set<string>();
  const pendingPings = new Map<string, PendingPing>();

  let socket: WebSocket | null = null;
  let selfId = '';
  let opened = false;
  let readySettled = false;
  let closedByUser = false;
  let reconnectTimer: number | null = null;
  let reconnectAttempt = 0;

  let resolveReady!: () => void;
  let rejectReady!: (error: Error) => void;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  // Prevent an unhandled rejection when a caller ignores `ready` on teardown.
  ready.catch(() => {});

  const emitJoin = (peerId: string) => {
    for (const handler of joinHandlers) handler({ peerId });
  };
  const emitLeave = (peerId: string) => {
    for (const handler of leaveHandlers) handler({ peerId });
  };
  const emitError = (error: PartyRoomError) => {
    for (const handler of errorHandlers) handler(error);
  };

  const sendRaw = (payload: unknown): boolean => {
    const ws = socket;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  };

  const rejectPings = (reason: string) => {
    for (const pending of pendingPings.values()) {
      window.clearTimeout(pending.timer);
      pending.reject(new Error(reason));
    }
    pendingPings.clear();
  };

  const scheduleReconnect = () => {
    if (closedByUser || reconnectTimer !== null) return;
    const delay = Math.min(
      RECONNECT_MAX_MS,
      RECONNECT_MIN_MS * 2 ** Math.min(reconnectAttempt, 4),
    );
    reconnectAttempt += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  const handleClose = () => {
    socket = null;
    opened = false;
    rejectPings('disconnected');
    if (closedByUser) return;
    if (!readySettled) {
      readySettled = true;
      rejectReady(new Error('Could not connect to the party server.'));
      return;
    }
    scheduleReconnect();
  };

  const handleWelcome = (message: WelcomeMessage) => {
    const first = !readySettled;
    readySettled = true;
    opened = true;
    reconnectAttempt = 0;
    selfId = typeof message.peerId === 'string' ? message.peerId : '';
    const incoming = Array.isArray(message.peers)
      ? message.peers.filter(
          (peerId): peerId is string => typeof peerId === 'string' && peerId !== selfId,
        )
      : [];

    if (!first) {
      for (const peerId of [...peers]) {
        if (!incoming.includes(peerId)) {
          peers.delete(peerId);
          emitLeave(peerId);
        }
      }
    }
    for (const peerId of incoming) peers.add(peerId);

    if (first) resolveReady();
    // Let room.ready.then handlers run first (the host flips its `opened` flag
    // there), then replay the peers already in the room.
    queueMicrotask(() => {
      if (closedByUser) return;
      for (const peerId of incoming) emitJoin(peerId);
    });
  };

  const handleServerMessage = (message: ServerMessage) => {
    switch (message.type) {
      case 'welcome':
        handleWelcome(message);
        return;
      case 'peer-join': {
        if (typeof message.peerId !== 'string' || message.peerId === selfId) return;
        if (!peers.has(message.peerId)) peers.add(message.peerId);
        emitJoin(message.peerId);
        return;
      }
      case 'peer-leave': {
        if (typeof message.peerId !== 'string') return;
        if (peers.delete(message.peerId)) emitLeave(message.peerId);
        return;
      }
      case 'data': {
        if (typeof message.from !== 'string') return;
        const action = typeof message.action === 'string' ? message.action : '';
        const handlers = actionHandlers.get(action);
        if (!handlers) return;
        for (const handler of handlers) {
          handler(message.data, { peerId: message.from });
        }
        return;
      }
      case 'ping': {
        if (typeof message.from === 'string' && typeof message.id === 'string') {
          sendRaw({ type: 'pong', to: message.from, id: message.id });
        }
        return;
      }
      case 'pong': {
        const pending = pendingPings.get(message.id);
        if (!pending) return;
        pendingPings.delete(message.id);
        window.clearTimeout(pending.timer);
        pending.resolve(Math.max(0, Date.now() - pending.sentAt));
        return;
      }
      case 'ping-error': {
        const pending = pendingPings.get(message.id);
        if (!pending) return;
        pendingPings.delete(message.id);
        window.clearTimeout(pending.timer);
        pending.reject(new Error('Peer is not connected.'));
        return;
      }
      case 'no-host':
        emitError({
          code: 'no-host',
          message: 'No party found with that code. Check the code and try again.',
        });
        return;
    }
  };

  const connect = () => {
    if (closedByUser) return;
    let next: WebSocket;
    try {
      next = new WebSocket(url);
    } catch {
      handleClose();
      return;
    }
    socket = next;
    next.onmessage = (event) => {
      if (socket !== next) return;
      let message: ServerMessage;
      try {
        message = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      if (!message || typeof message !== 'object') return;
      handleServerMessage(message);
    };
    next.onclose = () => {
      if (socket !== next) return;
      handleClose();
    };
    next.onerror = () => {
      // onclose fires after onerror in browsers; closing here covers edge cases.
      try {
        next.close();
      } catch {
        // ignore
      }
    };
  };

  connect();

  const sendData = (
    action: string,
    data: unknown,
    options?: PartyActionSendOptions,
  ): Promise<void> => {
    const payload: Record<string, unknown> = { type: 'data', action, data };
    if (options?.target !== undefined) payload.to = options.target;
    if (!sendRaw(payload)) {
      return Promise.reject(new Error('Party connection is not open.'));
    }
    return Promise.resolve();
  };

  return {
    ready,
    leave: () => {
      closedByUser = true;
      opened = false;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      rejectPings('left');
      const ws = socket;
      socket = null;
      if (ws) {
        ws.onmessage = null;
        ws.onclose = null;
        ws.onerror = null;
        try {
          ws.close(1000, 'leave');
        } catch {
          // ignore
        }
      }
      peers.clear();
      return Promise.resolve();
    },
    ping: (peerId) => {
      if (!opened || !socket || socket.readyState !== WebSocket.OPEN) {
        return Promise.reject(new Error('Party connection is not open.'));
      }
      return new Promise<number>((resolve, reject) => {
        const id = makeId();
        const sentAt = Date.now();
        const timer = window.setTimeout(() => {
          const pending = pendingPings.get(id);
          if (!pending) return;
          pendingPings.delete(id);
          pending.reject(new Error('Ping timed out.'));
        }, PING_TIMEOUT_MS);
        pendingPings.set(id, { resolve, reject, timer, sentAt });
        if (!sendRaw({ type: 'ping', to: peerId, id })) {
          window.clearTimeout(timer);
          pendingPings.delete(id);
          reject(new Error('Could not send ping.'));
        }
      });
    },
    getPeers: () => Object.fromEntries([...peers].map((peerId) => [peerId, {}])),
    onPeerJoin: (handler) => {
      joinHandlers.add(handler);
      return () => joinHandlers.delete(handler);
    },
    onPeerLeave: (handler) => {
      leaveHandlers.add(handler);
      return () => leaveHandlers.delete(handler);
    },
    onError: (handler) => {
      errorHandlers.add(handler);
      return () => errorHandlers.delete(handler);
    },
    makeAction: <T,>(action: string): PartyAction<T> => ({
      send: (data, options) => sendData(action, data, options),
      onMessage: (handler) => {
        let handlers = actionHandlers.get(action);
        if (!handlers) {
          handlers = new Set();
          actionHandlers.set(action, handlers);
        }
        const wrapped = handler as (data: unknown, context: PartyPeerContext) => void;
        handlers.add(wrapped);
        return () => {
          handlers?.delete(wrapped);
        };
      },
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Factory: WebSocket relay when configured, Trystero otherwise        */
/* ------------------------------------------------------------------ */

export function joinPartyRoom(roomId: string, role: PartyRoomRole): PartyRoom {
  return createWebSocketRoom(configuredWsBase(), roomId, role);
}
