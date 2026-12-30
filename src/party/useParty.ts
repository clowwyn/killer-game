import { useEffect, useRef, useState } from 'react';
import {
  assignRoles,
  cleanPlayerName,
  doctorActs,
  emptyNightTargets,
  evaluateNight,
  generatePartyCode,
  isValidPartyCode,
  MAX_PLAYERS,
  MIN_PLAYERS,
  nightActionCandidates,
  nextNightStep,
  normalizePartyCode,
  partyLink,
  policeActs,
  resolveVoteRound,
  SKIP_VOTE,
  votersForVote,
  type ClientMessage,
  type GameOverInfo,
  type GuestSnapshot,
  type HostMessage,
  type NightOutcome,
  type NightStep,
  type NightTargets,
  type PartyMode,
  type PartyView,
  type Phase,
  type RoleId,
  type VoteOutcome,
} from './protocol';
import { joinPartyRoom, type PartyAction, type PartyRoom, type PartyRoomError } from './transport';

const HOST_STORAGE_KEY = 'killer-game:host';
const GUEST_STORAGE_KEY = 'killer-game:guest';
const CLIENT_ID_KEY = 'killer-game:client-id';
const NAME_KEY = 'killer-game:player-name';
const TOGETHER_ROLES_DELAY_MS = 1400;
const TOGETHER_RESULT_DELAY_MS = 4500;

export type PartyStatus = 'idle' | 'connecting' | 'active' | 'ended';

export interface PartyEndedInfo {
  message: string;
  code: string | null;
}

interface HostPlayer {
  id: string;
  name: string;
  conn: string | null;
  clientId: string;
}

interface HostData {
  mode: PartyMode;
  code: string;
  phase: Phase;
  players: HostPlayer[];
  roles: RoleId[];
  alive: boolean[];
  round: number;
  ready: Set<string>;
  nightStep: NightStep;
  nightTargets: NightTargets;
  lastNight: NightOutcome | null;
  votes: Map<string, number>;
  voteRound: number;
  runoffCandidates: number[] | null;
  lastVote: VoteOutcome | null;
  gameOver: GameOverInfo | null;
  /** Special role each player had last game (for fair, non-repeating role shuffles). */
  previousSpecialRoles: Record<string, RoleId>;
}

interface SavedHost {
  mode?: PartyMode;
  code: string;
  phase: Phase;
  players: { id: string; name: string; clientId?: string }[];
  roles: RoleId[];
  alive: boolean[];
  round: number;
  ready: string[];
  nightStep: NightStep;
  nightTargets: NightTargets;
  lastNight: NightOutcome | null;
  votes: { voterId: string; target: number }[];
  voteRound: number;
  runoffCandidates: number[] | null;
  lastVote: VoteOutcome | null;
  gameOver: GameOverInfo | null;
  previousSpecialRoles?: Record<string, RoleId>;
}

interface SavedGuest {
  code: string;
  name: string;
}

type PartyWire = HostMessage | ClientMessage;

const PHASES: Phase[] = [
  'lobby',
  'roles',
  'night',
  'nightResult',
  'vote',
  'voteResult',
  'gameOver',
];
const ROLES: RoleId[] = ['killer', 'doctor', 'police', 'civilian'];
const NIGHT_STEPS: NightStep[] = ['killer', 'doctor', 'police', 'done'];

function roomIdFor(code: string): string {
  return `killer-${code.toLowerCase()}`;
}

let cachedClientId: string | null = null;
function getClientId(): string {
  if (cachedClientId) return cachedClientId;
  try {
    const saved = window.localStorage.getItem(CLIENT_ID_KEY);
    if (saved) {
      cachedClientId = saved;
      return saved;
    }
  } catch {
    // ignore
  }
  const fresh =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  cachedClientId = fresh;
  try {
    window.localStorage.setItem(CLIENT_ID_KEY, fresh);
  } catch {
    // ignore
  }
  return fresh;
}

export function loadPlayerName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function savePlayerName(name: string): void {
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    // ignore
  }
}

const DBG = (...args: unknown[]) => {
  try {
    if (window.localStorage.getItem('killer-game:debug') === '1') {
      // eslint-disable-next-line no-console
      console.debug('[killer]', ...args);
    }
  } catch {
    // ignore
  }
};

function namesEqual(a: string, b: string): boolean {
  return a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;
}

function readyIndices(data: HostData): number[] {
  return data.players.flatMap((player, index) => (data.ready.has(player.id) ? [index] : []));
}

function votedIndices(data: HostData): number[] {
  return data.players.flatMap((player, index) => (data.votes.has(player.id) ? [index] : []));
}

function yourVoteFor(data: HostData, index: number): number | null {
  const player = data.players[index];
  if (!player) return null;
  const target = data.votes.get(player.id);
  return target !== undefined ? target : null;
}

function previousRolesForPlayers(data: HostData): (RoleId | null)[] {
  return data.players.map((player) => data.previousSpecialRoles[player.id] ?? null);
}

function rememberSpecialRoles(data: HostData, roles: RoleId[]): void {
  const next: Record<string, RoleId> = {};
  data.players.forEach((player, index) => {
    const role = roles[index];
    if (role && role !== 'civilian') next[player.id] = role;
  });
  data.previousSpecialRoles = next;
}

function isNightActor(data: HostData, index: number): boolean {
  if (data.mode === 'arbiter' || data.phase !== 'night') return false;
  if (!data.alive[index]) return false;
  const role = data.roles[index];
  if (!role || role === 'civilian') return false;
  return data.nightStep === role;
}

/** True once every eligible voter in the current ballot has cast a vote. */
function allVotersHaveVoted(data: HostData): boolean {
  const voters = votersForVote(data.alive, data.runoffCandidates);
  return (
    voters.length > 0 &&
    voters.every((index) => {
      const player = data.players[index];
      return !!player && data.votes.has(player.id);
    })
  );
}

/** Resolve the current ballot if ready. Returns true when state advanced (result or runoff). */
function resolveVotesNow(data: HostData): boolean {
  if (data.phase !== 'vote' || !allVotersHaveVoted(data)) return false;
  const votesByIndex = new Map<number, number>();
  data.players.forEach((player, index) => {
    const target = data.votes.get(player.id);
    if (target !== undefined) votesByIndex.set(index, target);
  });
  const resolution = resolveVoteRound(
    data.alive,
    data.roles,
    data.runoffCandidates,
    votesByIndex,
  );
  if (resolution.kind === 'runoff') {
    data.runoffCandidates = resolution.candidates;
    data.voteRound += 1;
    data.votes = new Map();
    return true;
  }
  const outcome = resolution.outcome;
  data.lastVote = outcome;
  if (outcome.kind === 'innocentOut' || outcome.kind === 'killerOut') {
    const target = outcome.target;
    data.alive = data.alive.map((value, index) => (index === target ? false : value));
  }
  data.phase = 'voteResult';
  return true;
}

function hostToView(data: HostData): PartyView {
  const lastNight =
    data.phase === 'nightResult' || data.phase === 'gameOver' ? data.lastNight : null;
  const lastVote =
    data.phase === 'voteResult' || data.phase === 'gameOver' ? data.lastVote : null;
  if (data.mode !== 'arbiter') {
    const active = isNightActor(data, 0);
    return {
      transportRole: 'player',
      isHost: true,
      mode: data.mode,
      code: data.code,
      phase: data.phase,
      players: data.players.map((player) => player.name),
      you: 0,
      alive: [...data.alive],
      round: data.round,
      ready: readyIndices(data),
      role: data.roles[0] ?? null,
      canAct: active,
      nightStep:
        data.phase === 'night' && (active || data.mode === 'together')
          ? data.nightStep
          : null,
      nightTargets: null,
      nightSkipped: null,
      lastNight,
      lastVote,
      gameOver: data.phase === 'gameOver' ? data.gameOver : null,
      voteRound: data.voteRound,
      runoffCandidates: data.runoffCandidates ? [...data.runoffCandidates] : null,
      voted: votedIndices(data),
      yourVote: yourVoteFor(data, 0),
      link: partyLink(data.code),
    };
  }
  return {
    transportRole: 'arbiter',
    isHost: true,
    mode: 'arbiter',
    code: data.code,
    phase: data.phase,
    players: data.players.map((player) => player.name),
    you: -1,
    alive: [...data.alive],
    round: data.round,
    ready: readyIndices(data),
    role: null,
    canAct: false,
    nightStep: data.phase === 'night' ? data.nightStep : null,
    nightTargets:
      data.phase === 'night'
        ? { ...data.nightTargets }
        : null,
    nightSkipped:
      data.phase === 'night' && data.nightTargets.killer !== null
        ? {
            doctor: !doctorActs(data.roles, data.alive, data.nightTargets),
            police: !policeActs(data.roles, data.alive, data.nightTargets),
          }
        : null,
    lastNight,
    lastVote,
    gameOver: data.phase === 'gameOver' ? data.gameOver : null,
    voteRound: data.voteRound,
    runoffCandidates: data.runoffCandidates ? [...data.runoffCandidates] : null,
    voted: votedIndices(data),
    yourVote: null,
    link: partyLink(data.code),
  };
}

/** Snapshot a specific player may receive (never reveals other players' roles). */
function snapshotFor(data: HostData, index: number): GuestSnapshot {
  const player = data.players[index];
  const base: GuestSnapshot = {
    code: data.code,
    phase: data.phase,
    mode: data.mode,
    players: data.players.map((entry) => entry.name),
    you: index,
    alive: [...data.alive],
    round: data.round,
    role: data.roles[index] ?? null,
    ready: readyIndices(data),
  };
  if (data.mode !== 'arbiter' && data.phase === 'night') {
    const active = isNightActor(data, index);
    base.canAct = active;
    base.nightStep =
      active || data.mode === 'together' ? data.nightStep : null;
  } else {
    base.canAct = false;
    base.nightStep = null;
  }
  if (data.phase === 'nightResult' || data.phase === 'gameOver') {
    base.lastNight = data.lastNight;
  }
  if (data.phase === 'voteResult' || data.phase === 'gameOver') {
    base.lastVote = data.lastVote;
  }
  if (data.phase === 'gameOver') {
    base.gameOver = data.gameOver;
  }
  if (data.phase === 'vote') {
    base.voteRound = data.voteRound;
    base.runoffCandidates = data.runoffCandidates;
    base.voted = votedIndices(data);
    base.yourVote = player ? (data.votes.get(player.id) ?? null) : null;
  }
  return base;
}

function guestToView(snapshot: GuestSnapshot): PartyView {
  return {
    transportRole: 'player',
    isHost: false,
    mode: snapshot.mode ?? 'arbiter',
    code: snapshot.code,
    phase: snapshot.phase,
    players: snapshot.players,
    you: snapshot.you,
    alive: snapshot.alive,
    round: snapshot.round,
    ready: snapshot.ready ?? [],
    role: snapshot.role ?? null,
    canAct: snapshot.canAct ?? false,
    nightStep: snapshot.nightStep ?? null,
    nightTargets: null,
    nightSkipped: null,
    lastNight: snapshot.lastNight ?? null,
    lastVote: snapshot.lastVote ?? null,
    gameOver: snapshot.gameOver ?? null,
    voteRound: snapshot.voteRound ?? 0,
    runoffCandidates: snapshot.runoffCandidates ?? null,
    voted: snapshot.voted ?? [],
    yourVote: snapshot.yourVote ?? null,
    link: null,
  };
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

function saveHostSession(data: HostData): void {
  try {
    const saved: SavedHost = {
      mode: data.mode,
      code: data.code,
      phase: data.phase,
      players: data.players.map((player) => ({
        id: player.id,
        name: player.name,
        clientId: player.clientId,
      })),
      roles: data.roles,
      alive: data.alive,
      round: data.round,
      ready: [...data.ready],
      nightStep: data.nightStep,
      nightTargets: data.nightTargets,
      lastNight: data.lastNight,
      votes: [...data.votes.entries()].map(([voterId, target]) => ({ voterId, target })),
      voteRound: data.voteRound,
      runoffCandidates: data.runoffCandidates,
      lastVote: data.lastVote,
      gameOver: data.gameOver,
      previousSpecialRoles: data.previousSpecialRoles,
    };
    window.localStorage.setItem(HOST_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // ignore storage failures
  }
}

function loadHostSession(): HostData | null {
  try {
    const raw = window.localStorage.getItem(HOST_STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedHost>;
    const code = normalizePartyCode(String(saved.code ?? ''));
    const mode: PartyMode =
      saved.mode === 'players' || saved.mode === 'together' ? saved.mode : 'arbiter';
    const phase = saved.phase as Phase;
    if (!isValidPartyCode(code) || !PHASES.includes(phase)) return null;
    if (!Array.isArray(saved.players) || !Array.isArray(saved.roles)) return null;
    const players: HostPlayer[] = saved.players
      .filter(
        (player): player is { id: string; name: string; clientId?: string } =>
          !!player && typeof player.id === 'string' && typeof player.name === 'string',
      )
      .map((player) => ({
        id: player.id,
        name: cleanPlayerName(player.name),
        conn: null,
        clientId: typeof player.clientId === 'string' ? player.clientId : '',
      }));
    if (players.length === 0) return null;
    const roles: RoleId[] = [];
    for (let index = 0; index < players.length; index += 1) {
      const role = saved.roles[index];
      roles.push(ROLES.includes(role as RoleId) ? (role as RoleId) : 'civilian');
    }
    const alive =
      Array.isArray(saved.alive) && saved.alive.length === players.length
        ? saved.alive.map((value) => value !== false)
        : players.map(() => true);
    const ready = new Set(
      Array.isArray(saved.ready)
        ? saved.ready.filter((id): id is string => players.some((player) => player.id === id))
        : [],
    );
    const nightStep = NIGHT_STEPS.includes(saved.nightStep as NightStep)
      ? (saved.nightStep as NightStep)
      : 'killer';
    const nt = saved.nightTargets;
    const nightTargets: NightTargets = {
      killer:
        typeof nt?.killer === 'number' && nt.killer >= 0 && nt.killer < players.length
          ? nt.killer
          : null,
      doctor:
        typeof nt?.doctor === 'number' && nt.doctor >= 0 && nt.doctor < players.length
          ? nt.doctor
          : null,
      police:
        typeof nt?.police === 'number' && nt.police >= 0 && nt.police < players.length
          ? nt.police
          : null,
    };
    const votes = new Map<string, number>(
      Array.isArray(saved.votes)
        ? saved.votes
            .filter(
              (vote): vote is { voterId: string; target: number } =>
                !!vote &&
                typeof vote.voterId === 'string' &&
                typeof vote.target === 'number' &&
                Number.isInteger(vote.target),
            )
            .map((vote) => [vote.voterId, vote.target])
        : [],
    );
    const runoffCandidates = Array.isArray(saved.runoffCandidates)
      ? saved.runoffCandidates.filter(
          (index): index is number =>
            Number.isInteger(index) && index >= 0 && index < players.length,
        )
      : null;
    const previousSpecialRoles: Record<string, RoleId> = {};
    // Fallback for older saves: the current roles are the last assigned special roles.
    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      const role = roles[index];
      if (player && (role === 'killer' || role === 'doctor' || role === 'police')) {
        previousSpecialRoles[player.id] = role;
      }
    }
    if (saved.previousSpecialRoles && typeof saved.previousSpecialRoles === 'object') {
      for (const player of players) {
        const role = saved.previousSpecialRoles[player.id];
        if (role === 'killer' || role === 'doctor' || role === 'police') {
          previousSpecialRoles[player.id] = role;
        }
      }
    }

    return {
      mode,
      code,
      phase,
      players,
      roles,
      alive,
      round: typeof saved.round === 'number' && saved.round >= 0 ? saved.round : 1,
      ready,
      nightStep,
      nightTargets,
      lastNight: saved.lastNight ?? null,
      votes,
      voteRound: typeof saved.voteRound === 'number' ? saved.voteRound : 0,
      runoffCandidates: runoffCandidates && runoffCandidates.length > 1 ? runoffCandidates : null,
      lastVote: saved.lastVote ?? null,
      gameOver: saved.gameOver ?? null,
      previousSpecialRoles,
    };
  } catch {
    return null;
  }
}

function clearHostSession(): void {
  try {
    window.localStorage.removeItem(HOST_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function saveGuestSession(code: string, name: string): void {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ code, name }));
  } catch {
    // ignore
  }
}

function loadGuestSession(): SavedGuest | null {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedGuest>;
    const code = normalizePartyCode(String(saved.code ?? ''));
    const name = cleanPlayerName(String(saved.name ?? ''));
    return isValidPartyCode(code) && name ? { code, name } : null;
  } catch {
    return null;
  }
}

function clearGuestSession(): void {
  try {
    window.localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */

export interface PartyApi {
  view: PartyView | null;
  status: PartyStatus;
  /** True while silently restoring a saved host/guest session on launch. */
  resuming: boolean;
  error: string | null;
  ended: PartyEndedInfo | null;
  createParty(mode?: PartyMode, hostName?: string): void;
  joinParty(code: string, name: string): void;
  leaveParty(): void;
  dismissEnded(): void;
  clearError(): void;

  /* Player actions */
  markReady(): void;
  castNightAction(target: number): void;
  castVote(target: number): void;

  /* Arbiter actions */
  hostStartGame(): void;
  hostStartFirstNight(): void;
  hostSubmitNightAction(step: Exclude<NightStep, 'done'>, target: number): void;
  hostCompleteNight(): void;
  hostContinueToVote(): void;
  hostResolveVote(): void;
  hostStartNextNight(): void;
  hostShowGameOver(): void;
  hostNewGame(): void;
  hostBackToLobby(): void;
}

export function useParty(): PartyApi {
  const [view, setView] = useState<PartyView | null>(null);
  const [status, setStatus] = useState<PartyStatus>('idle');
  const [resuming, setResuming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState<PartyEndedInfo | null>(null);

  const mountedRef = useRef(true);
  const roomRef = useRef<PartyRoom | null>(null);
  const actionRef = useRef<PartyAction<PartyWire> | null>(null);
  const hostRef = useRef<HostData | null>(null);
  const hostRunRef = useRef(0);
  const guestRunRef = useRef(0);
  const pendingSeenRef = useRef(false);

  const publishHost = () => {
    const data = hostRef.current;
    if (!data) return;
    saveHostSession(data);
    if (mountedRef.current) setView(hostToView(data));
    const action = actionRef.current;
    if (!action) return;
    data.players.forEach((player, index) => {
      if (!player.conn) return;
      const message: HostMessage = { t: 'snapshot', snapshot: snapshotFor(data, index) };
      action.send(message, { target: player.conn }).catch(() => {});
    });
  };

  const sendDenied = (peerId: string, reason: string) => {
    actionRef.current
      ?.send({ t: 'denied', reason } satisfies HostMessage, { target: peerId })
      .catch(() => {});
  };

  const sendSnapshotTo = (peerId: string, index: number) => {
    const data = hostRef.current;
    if (!data) return;
    actionRef.current
      ?.send(
        { t: 'snapshot', snapshot: snapshotFor(data, index) } satisfies HostMessage,
        { target: peerId },
      )
      .catch(() => {});
  };

  const handleGuestGone = (peerId: string) => {
    const data = hostRef.current;
    if (!data) return;
    const player = data.players.find((entry) => entry.conn === peerId);
    if (!player) return;
    player.conn = null;
    if (data.phase === 'lobby') {
      data.players = data.players.filter((entry) => entry !== player);
    }
    publishHost();
  };

  const handleHostWire = (peerId: string, raw: ClientMessage) => {
    const data = hostRef.current;
    if (!data || !raw || typeof raw !== 'object') return;
    const message = raw;

    if (message.t === 'ping') {
      actionRef.current
        ?.send({ t: 'pong' } satisfies HostMessage, { target: peerId })
        .catch(() => {});
      return;
    }

    if (message.t === 'leave') {
      handleGuestGone(peerId);
      return;
    }

    if (message.t === 'hello') {
      const name = cleanPlayerName(String(message.name ?? ''));
      const clientId = typeof message.clientId === 'string' ? message.clientId : '';
      if (!name) {
        sendDenied(peerId, 'Type your name first.');
        return;
      }
      const existingIndex = data.players.findIndex((player) => namesEqual(player.name, name));
      if (existingIndex >= 0) {
        if (data.mode !== 'arbiter' && existingIndex === 0) {
          sendDenied(peerId, 'That name is already taken.');
          return;
        }
        const existing = data.players[existingIndex];
        if (!existing) return;
        const livePeers = roomRef.current?.getPeers() ?? {};
        const oldLive = !!existing.conn && !!livePeers[existing.conn];
        const sameDevice =
          !!clientId && !!existing.clientId && existing.clientId === clientId;
        if (oldLive && existing.conn !== peerId && !sameDevice) {
          sendDenied(peerId, 'That name is already taken.');
          return;
        }
        existing.conn = peerId;
        if (clientId) existing.clientId = clientId;
        saveHostSession(data);
        sendSnapshotTo(peerId, existingIndex);
        return;
      }

      if (data.phase !== 'lobby') {
        sendDenied(peerId, 'The game has already started.');
        return;
      }
      if (data.players.length >= MAX_PLAYERS) {
        sendDenied(peerId, 'The room is full.');
        return;
      }
      let id = clientId || peerId;
      if (data.players.some((player) => player.id === id)) id = peerId;
      data.players.push({ id, name, conn: peerId, clientId });
      publishHost();
      return;
    }

    if (message.t === 'ready') {
      if (data.phase !== 'roles') return;
      const player = data.players.find((entry) => entry.conn === peerId);
      if (!player || data.ready.has(player.id)) return;
      data.ready.add(player.id);
      publishHost();
      return;
    }

    if (message.t === 'nightAction') {
      if (data.mode === 'arbiter' || data.phase !== 'night') return;
      const actorIndex = data.players.findIndex((entry) => entry.conn === peerId);
      if (actorIndex < 0 || !isNightActor(data, actorIndex)) return;
      const role = data.roles[actorIndex];
      if (!role || role === 'civilian') return;
      if (!nightActionCandidates(role, data.alive, actorIndex).includes(message.target)) return;
      applyNightAction(data, role, message.target);
      publishHost();
      return;
    }

    if (message.t === 'vote') {
      if (data.phase !== 'vote') return;
      const voterIndex = data.players.findIndex((entry) => entry.conn === peerId);
      if (voterIndex < 0) return;
      const voter = data.players[voterIndex];
      if (!voter || data.votes.has(voter.id)) return;
      const voters = votersForVote(data.alive, data.runoffCandidates);
      if (!voters.includes(voterIndex)) return;
      const target = message.target;
      if (target !== SKIP_VOTE) {
        if (
          !Number.isInteger(target) ||
          target < 0 ||
          target >= data.players.length ||
          target === voterIndex ||
          !data.alive[target]
        ) {
          return;
        }
        if (data.runoffCandidates && !data.runoffCandidates.includes(target)) return;
      }
      data.votes.set(voter.id, target);
      if (data.mode !== 'arbiter') resolveVotesNow(data);
      publishHost();
    }
  };

  /* ---------------- Host room ---------------- */

  const openHostRoom = (
    code: string,
    saved: HostData | null,
    mode: PartyMode = 'arbiter',
    hostName = '',
  ) => {
    if (!mountedRef.current) return;
    const runId = ++hostRunRef.current;
    teardownRoomOnly();
    setError(null);
    setEnded(null);
    setStatus('connecting');
    if (saved) setResuming(true);

    let room: PartyRoom;
    try {
      room = joinPartyRoom(roomIdFor(code), 'host');
    } catch {
      setStatus('idle');
      setResuming(false);
      setError("Couldn't start a party room. Check your internet and try again.");
      return;
    }
    roomRef.current = room;
    const action = room.makeAction<PartyWire>('party');
    actionRef.current = action;
    let ready = false;

    action.onMessage((raw, context) => {
      if (roomRef.current !== room || !ready || !raw || typeof raw !== 'object') return;
      handleHostWire(context.peerId, raw as ClientMessage);
    });

    room.onPeerJoin(({ peerId }) => {
      if (roomRef.current !== room || !ready) return;
      action.send({ t: 'host-online' } satisfies HostMessage, { target: peerId }).catch(() => {});
    });

    room.onPeerLeave(({ peerId }) => {
      if (roomRef.current !== room || !ready) return;
      handleGuestGone(peerId);
    });

    room.onError((err: PartyRoomError) => {
      if (roomRef.current !== room) return;
      DBG('host room error', err.code, err.message);
    });

    room.ready
      .then(() => {
        if (roomRef.current !== room || hostRunRef.current !== runId || !mountedRef.current) {
          return;
        }
        ready = true;
        const data: HostData = saved ?? {
          mode,
          code,
          phase: 'lobby',
          players:
            mode !== 'arbiter'
              ? [{ id: 'host', name: cleanPlayerName(hostName) || 'Host', conn: null, clientId: '' }]
              : [],
          roles: [],
          alive: [],
          round: 0,
          ready: new Set(),
          nightStep: 'killer',
          nightTargets: emptyNightTargets(),
          lastNight: null,
          votes: new Map(),
          voteRound: 0,
          runoffCandidates: null,
          lastVote: null,
          gameOver: null,
          previousSpecialRoles: {},
        };
        // Reconnecting players must send a fresh hello; no stale peer conns.
        data.players.forEach((player) => {
          player.conn = null;
        });
        hostRef.current = data;
        setView(hostToView(data));
        setStatus('active');
        setResuming(false);
        setError(null);
        saveHostSession(data);
        DBG('host room ready', code, saved ? 'resume' : 'new');
      })
      .catch(() => {
        if (roomRef.current !== room || hostRunRef.current !== runId) return;
        teardownRoomOnly();
        setStatus('idle');
        setResuming(false);
        if (saved) clearHostSession();
        setError(
          saved
            ? "Couldn't resume your game. Check your internet and try again."
            : "Couldn't start a party room. Check your internet and try again.",
        );
      });
  };

  const teardownRoomOnly = () => {
    const room = roomRef.current;
    roomRef.current = null;
    actionRef.current = null;
    if (room) {
      window.setTimeout(() => {
        room.leave().catch(() => {});
      }, 40);
    }
  };

  const createParty = (mode: PartyMode = 'arbiter', hostName = '') => {
    if (status === 'connecting' || hostRef.current) return;
    const cleanHost = cleanPlayerName(hostName);
    if (mode !== 'arbiter' && !cleanHost) {
      setError('Type your name first.');
      return;
    }
    if (mode !== 'arbiter') savePlayerName(cleanHost);
    clearHostSession();
    clearGuestSession();
    const code = generatePartyCode();
    openHostRoom(code, null, mode, cleanHost);
  };

  /* ---------------- Guest room ---------------- */

  const connectGuest = (codeRaw: string, name: string, isResume = false) => {
    const code = normalizePartyCode(codeRaw);
    const cleanName = cleanPlayerName(name);
    if (!isValidPartyCode(code)) {
      setError('Enter the 5-character game code.');
      return;
    }
    if (!cleanName) {
      setError('Type your name first.');
      return;
    }
    const runId = ++guestRunRef.current;
    teardownRoomOnly();
    setError(null);
    setEnded(null);
    setStatus('connecting');
    setResuming(isResume);
    pendingSeenRef.current = false;
    savePlayerName(cleanName);

    let room: PartyRoom;
    try {
      room = joinPartyRoom(roomIdFor(code), 'guest');
    } catch {
      setStatus('idle');
      setResuming(false);
      setError("Couldn't connect. Check your internet and try again.");
      return;
    }
    roomRef.current = room;
    const action = room.makeAction<PartyWire>('party');
    actionRef.current = action;
    const clientId = getClientId();

    let settled = false;
    let finished = false;
    let helloInterval: number | null = null;
    let overallTimer: number | null = null;
    let sawNoHost = false;
    let lastHelloAt = 0;

    const stopTimers = () => {
      if (helloInterval !== null) window.clearInterval(helloInterval);
      helloInterval = null;
      if (overallTimer !== null) window.clearTimeout(overallTimer);
      overallTimer = null;
    };

    const sendHello = (force = false) => {
      if (finished || roomRef.current !== room) return;
      const now = Date.now();
      if (!force && now - lastHelloAt < 600) return;
      lastHelloAt = now;
      action.send({ t: 'hello', name: cleanName, clientId } satisfies ClientMessage).catch(() => {});
    };

    const currentRoom = () => roomRef.current === room && !finished && guestRunRef.current === runId;

    const fail = (message: string) => {
      if (finished) return;
      finished = true;
      guestRunRef.current += 1;
      stopTimers();
      teardownRoomOnly();
      if (!mountedRef.current) return;
      setStatus('idle');
      setResuming(false);
      setView(null);
      setError(message);
      if (isResume) clearGuestSession();
    };

    const settle = (snapshot: GuestSnapshot) => {
      if (!currentRoom()) return;
      settled = true;
      stopTimers();
      saveGuestSession(code, cleanName);
      if (!mountedRef.current) return;
      setView(guestToView(snapshot));
      setStatus('active');
      setResuming(false);
      setError(null);
      setEnded(null);
      if (pendingSeenRef.current) {
        pendingSeenRef.current = false;
      }
    };

    action.onMessage((raw, context) => {
      if (!currentRoom() || !raw || typeof raw !== 'object') return;
      const message = raw as HostMessage;
      if (message.t === 'host-online') {
        DBG('guest host-online', context.peerId);
        sendHello(true);
        return;
      }
      if (message.t === 'pong') return;
      if (message.t === 'snapshot') {
        settle(message.snapshot);
        return;
      }
      if (message.t === 'denied') {
        if (settled) return;
        fail(message.reason || 'Could not join this game.');
        return;
      }
      if (message.t === 'ended') {
        const reason = message.reason || 'The arbiter closed the game.';
        if (!settled) {
          fail(reason);
          return;
        }
        finished = true;
        guestRunRef.current += 1;
        stopTimers();
        teardownRoomOnly();
        clearGuestSession();
        if (!mountedRef.current) return;
        setView(null);
        setStatus('ended');
        setResuming(false);
        setError(null);
        setEnded({ message: reason, code });
      }
    });

    room.onPeerJoin(({ peerId }) => {
      if (!currentRoom()) return;
      DBG('guest peer join', peerId);
      sendHello(true);
    });

    room.onError((err) => {
      if (!currentRoom()) return;
      DBG('guest room error', err.code);
      if (err.code === 'no-host') {
        sawNoHost = true;
        if (!settled) fail('No game found with that code. Check the code and try again.');
      }
    });

    room.ready
      .then(() => {
        if (!currentRoom() || settled) return;
        sendHello(true);
        helloInterval = window.setInterval(() => {
          if (!currentRoom() || settled) return;
          sendHello(true);
        }, 1500);
      })
      .catch(() => {
        if (!currentRoom()) return;
        fail("Couldn't connect. Check your internet and try again.");
      });

    overallTimer = window.setTimeout(() => {
      if (!currentRoom() || settled) return;
      fail(
        sawNoHost
          ? 'No game found with that code. Check the code and try again.'
          : 'No game found with that code. Check the code and try again.',
      );
    }, 14000);
  };

  const joinParty = (code: string, name: string) => {
    clearHostSession();
    connectGuest(code, name, false);
  };

  const leaveParty = () => {
    const data = hostRef.current;
    const action = actionRef.current;
    if (data && action) {
      const endedMessage: HostMessage = {
        t: 'ended',
        reason:
          data.mode !== 'arbiter'
            ? 'The host closed the game.'
            : 'The arbiter closed the game.',
      };
      data.players.forEach((player) => {
        if (player.conn) {
          action.send(endedMessage, { target: player.conn }).catch(() => {});
        }
      });
    } else if (action) {
      action.send({ t: 'leave' } satisfies ClientMessage).catch(() => {});
    }
    clearHostSession();
    clearGuestSession();
    const room = roomRef.current;
    roomRef.current = null;
    actionRef.current = null;
    hostRef.current = null;
    hostRunRef.current += 1;
    guestRunRef.current += 1;
    if (room) {
      window.setTimeout(() => {
        room.leave().catch(() => {});
      }, 80);
    }
    if (mountedRef.current) {
      setView(null);
      setStatus('idle');
      setResuming(false);
      setError(null);
      setEnded(null);
    }
  };

  /* ---------------- Player actions ---------------- */

  const applyNightAction = (data: HostData, role: Exclude<NightStep, 'done'>, target: number) => {
    if (role === 'killer') data.nightTargets.killer = target;
    else if (role === 'doctor') data.nightTargets.doctor = target;
    else data.nightTargets.police = target;
    const next = nextNightStep(data.roles, data.alive, data.nightTargets);
    if (next !== 'done') {
      data.nightStep = next;
      return;
    }
    const evaluation = evaluateNight(data.roles, data.alive, data.nightTargets);
    data.alive = evaluation.nextAlive;
    data.lastNight = evaluation.outcome;
    data.lastVote = null;
    data.nightStep = 'done';
    data.phase = 'nightResult';
  };

  const markReady = () => {
    const hostData = hostRef.current;
    if (hostData) {
      if (hostData.mode === 'arbiter' || hostData.phase !== 'roles') return;
      const host = hostData.players[0];
      if (!host || hostData.ready.has(host.id)) return;
      hostData.ready.add(host.id);
      publishHost();
      return;
    }
    setView((previous) => {
      if (!previous || previous.transportRole !== 'player' || previous.phase !== 'roles') {
        return previous;
      }
      if (previous.ready.includes(previous.you)) return previous;
      return { ...previous, ready: [...previous.ready, previous.you].sort((a, b) => a - b) };
    });
    actionRef.current?.send({ t: 'ready' } satisfies ClientMessage).catch(() => {});
  };

  const castNightAction = (target: number) => {
    const data = hostRef.current;
    if (data) {
      if (data.mode === 'arbiter' || data.phase !== 'night') return;
      const role = data.roles[0];
      if (!role || role === 'civilian' || !isNightActor(data, 0)) return;
      if (!nightActionCandidates(role, data.alive, 0).includes(target)) return;
      applyNightAction(data, role, target);
      publishHost();
      return;
    }
    actionRef.current?.send({ t: 'nightAction', target } satisfies ClientMessage).catch(() => {});
  };

  const castVote = (target: number) => {
    const hostData = hostRef.current;
    if (hostData) {
      if (hostData.mode === 'arbiter' || hostData.phase !== 'vote') return;
      const host = hostData.players[0];
      if (!host || hostData.votes.has(host.id)) return;
      const voters = votersForVote(hostData.alive, hostData.runoffCandidates);
      if (!voters.includes(0)) return;
      if (target !== SKIP_VOTE) {
        if (
          !Number.isInteger(target) ||
          target < 0 ||
          target >= hostData.players.length ||
          target === 0 ||
          !hostData.alive[target]
        ) {
          return;
        }
        if (hostData.runoffCandidates && !hostData.runoffCandidates.includes(target)) return;
      }
      hostData.votes.set(host.id, target);
      resolveVotesNow(hostData);
      publishHost();
      return;
    }
    setView((previous) => {
      if (!previous || previous.transportRole !== 'player' || previous.phase !== 'vote') {
        return previous;
      }
      if (!previous.alive[previous.you]) return previous;
      if (previous.voted.includes(previous.you)) return previous;
      return {
        ...previous,
        voted: [...previous.voted, previous.you].sort((a, b) => a - b),
        yourVote: target,
      };
    });
    actionRef.current?.send({ t: 'vote', target } satisfies ClientMessage).catch(() => {});
  };

  /* ---------------- Arbiter actions ---------------- */

  const setAllReady = (data: HostData) => {
    return data.players.every((player) => data.ready.has(player.id));
  };

  const hostStartGame = () => {
    const data = hostRef.current;
    if (!data || data.phase !== 'lobby' || data.players.length < MIN_PLAYERS) return;
    const previous = previousRolesForPlayers(data);
    data.roles = assignRoles(data.players.length, previous);
    rememberSpecialRoles(data, data.roles);
    data.alive = data.players.map(() => true);
    data.round = 1;
    data.ready = new Set();
    data.nightStep = 'killer';
    data.nightTargets = emptyNightTargets();
    data.lastNight = null;
    data.votes = new Map();
    data.voteRound = 0;
    data.runoffCandidates = null;
    data.lastVote = null;
    data.gameOver = null;
    data.phase = 'roles';
    publishHost();
  };

  const hostStartFirstNight = () => {
    const data = hostRef.current;
    if (!data || data.phase !== 'roles' || data.players.length < MIN_PLAYERS) return;
    if (!setAllReady(data)) return;
    data.phase = 'night';
    data.round = Math.max(1, data.round);
    data.nightStep = 'killer';
    data.nightTargets = emptyNightTargets();
    data.lastNight = null;
    data.lastVote = null;
    data.votes = new Map();
    data.runoffCandidates = null;
    data.voteRound = 0;
    publishHost();
  };

  const hostSubmitNightAction = (
    step: Exclude<NightStep, 'done'>,
    target: number,
  ) => {
    const data = hostRef.current;
    if (!data || data.mode !== 'arbiter' || data.phase !== 'night' || data.nightStep !== step) return;
    if (!Number.isInteger(target) || target < 0 || target >= data.players.length) return;
    if (!data.alive[target]) return;

    if (step === 'killer') {
      data.nightTargets.killer = target;
    } else if (step === 'doctor') {
      data.nightTargets.doctor = target;
    } else {
      data.nightTargets.police = target;
    }
    data.nightStep = nextNightStep(data.roles, data.alive, data.nightTargets);
    publishHost();
  };

  const hostCompleteNight = () => {
    const data = hostRef.current;
    if (!data || data.mode !== 'arbiter' || data.phase !== 'night' || data.nightStep !== 'done') return;
    if (data.nightTargets.killer === null) return;
    const evaluation = evaluateNight(data.roles, data.alive, data.nightTargets);
    data.alive = evaluation.nextAlive;
    data.lastNight = evaluation.outcome;
    data.lastVote = null;
    data.phase = 'nightResult';
    publishHost();
  };

  const hostContinueToVote = () => {
    const data = hostRef.current;
    if (!data || data.phase !== 'nightResult' || !data.lastNight) return;
    if (data.lastNight.kind === 'policeCaught' || data.lastNight.kind === 'killerDied') return;
    if (data.lastNight.kind === 'died' && data.lastNight.killerWins) return;
    data.phase = 'vote';
    data.voteRound = 0;
    data.runoffCandidates = null;
    data.votes = new Map();
    data.lastVote = null;
    publishHost();
  };

  const hostResolveVote = () => {
    const data = hostRef.current;
    if (!data || data.phase !== 'vote') return;
    if (!resolveVotesNow(data)) return;
    publishHost();
  };

  const hostStartNextNight = () => {
    const data = hostRef.current;
    if (!data || data.phase !== 'voteResult' || !data.lastVote) return;
    if (data.lastVote.kind === 'killerOut') return;
    if (data.lastVote.kind === 'innocentOut' && data.lastVote.killerWins) return;
    data.phase = 'night';
    data.round += 1;
    data.nightStep = 'killer';
    data.nightTargets = emptyNightTargets();
    data.lastNight = null;
    data.lastVote = null;
    data.votes = new Map();
    data.voteRound = 0;
    data.runoffCandidates = null;
    publishHost();
  };

  const hostShowGameOver = () => {
    const data = hostRef.current;
    if (!data) return;
    const nightWin =
      data.phase === 'nightResult' &&
      data.lastNight?.kind === 'died' &&
      data.lastNight.killerWins;
    const voteWin =
      data.phase === 'voteResult' &&
      data.lastVote?.kind === 'innocentOut' &&
      data.lastVote.killerWins;
    if (!nightWin && !voteWin) return;
    const killer = data.roles.indexOf('killer');
    if (killer < 0) return;
    data.gameOver = { kind: 'killerWins', killer };
    data.phase = 'gameOver';
    publishHost();
  };

  const hostNewGame = () => {
    const data = hostRef.current;
    if (!data || data.players.length < MIN_PLAYERS) return;
    const allowed =
      data.phase === 'gameOver' ||
      (data.phase === 'nightResult' &&
        (data.lastNight?.kind === 'policeCaught' || data.lastNight?.kind === 'killerDied')) ||
      (data.phase === 'voteResult' && data.lastVote?.kind === 'killerOut');
    if (!allowed) return;
    const previous = previousRolesForPlayers(data);
    data.roles = assignRoles(data.players.length, previous);
    rememberSpecialRoles(data, data.roles);
    data.alive = data.players.map(() => true);
    data.round = 1;
    data.ready = new Set();
    data.nightStep = 'killer';
    data.nightTargets = emptyNightTargets();
    data.lastNight = null;
    data.votes = new Map();
    data.voteRound = 0;
    data.runoffCandidates = null;
    data.lastVote = null;
    data.gameOver = null;
    data.phase = 'roles';
    publishHost();
  };

  const hostBackToLobby = () => {
    const data = hostRef.current;
    if (!data) return;
    const allowed =
      data.phase === 'gameOver' ||
      data.phase === 'nightResult' ||
      data.phase === 'voteResult';
    if (!allowed) return;
    data.phase = 'lobby';
    data.roles = [];
    data.alive = [];
    data.round = 0;
    data.ready = new Set();
    data.nightStep = 'killer';
    data.nightTargets = emptyNightTargets();
    data.lastNight = null;
    data.votes = new Map();
    data.voteRound = 0;
    data.runoffCandidates = null;
    data.lastVote = null;
    data.gameOver = null;
    publishHost();
  };

  /* ---------------- Together mode: automatic progression ---------------- */

  useEffect(() => {
    if (!view || !view.isHost || view.mode !== 'together') return;
    let delay = 0;
    let action: (() => void) | null = null;

    if (view.phase === 'roles') {
      const allReady =
        view.players.length > 0 &&
        view.players.every((_, index) => view.ready.includes(index));
      if (allReady) {
        delay = TOGETHER_ROLES_DELAY_MS;
        action = hostStartFirstNight;
      }
    } else if (view.phase === 'nightResult' && view.lastNight) {
      const outcome = view.lastNight;
      if (outcome.kind === 'died' && outcome.killerWins) {
        delay = TOGETHER_RESULT_DELAY_MS;
        action = hostShowGameOver;
      } else if (outcome.kind === 'saved' || outcome.kind === 'died') {
        delay = TOGETHER_RESULT_DELAY_MS;
        action = hostContinueToVote;
      }
    } else if (view.phase === 'voteResult' && view.lastVote) {
      const outcome = view.lastVote;
      if (outcome.kind === 'innocentOut' && outcome.killerWins) {
        delay = TOGETHER_RESULT_DELAY_MS;
        action = hostShowGameOver;
      } else if (outcome.kind === 'none' || outcome.kind === 'innocentOut') {
        delay = TOGETHER_RESULT_DELAY_MS;
        action = hostStartNextNight;
      }
    }

    if (!delay || !action) return;
    const run = action;
    const timer = window.setTimeout(() => run(), delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  /* ---------------- Mount: resume saved session ---------------- */

  useEffect(() => {
    mountedRef.current = true;
    const savedHost = loadHostSession();
    if (savedHost) {
      setResuming(true);
      openHostRoom(savedHost.code, savedHost);
    } else {
      const savedGuest = loadGuestSession();
      if (savedGuest) {
        setResuming(true);
        connectGuest(savedGuest.code, savedGuest.name, true);
      }
    }
    return () => {
      mountedRef.current = false;
      hostRunRef.current += 1;
      guestRunRef.current += 1;
      const room = roomRef.current;
      roomRef.current = null;
      actionRef.current = null;
      if (room) room.leave().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    view,
    status,
    resuming,
    error,
    ended,
    createParty,
    joinParty,
    leaveParty,
    dismissEnded: () => {
      clearGuestSession();
      setEnded(null);
      setStatus('idle');
      setError(null);
    },
    clearError: () => setError((current) => (current === null ? current : null)),
    markReady,
    castNightAction,
    castVote,
    hostStartGame,
    hostStartFirstNight,
    hostSubmitNightAction,
    hostCompleteNight,
    hostContinueToVote,
    hostResolveVote,
    hostStartNextNight,
    hostShowGameOver,
    hostNewGame,
    hostBackToLobby,
  };
}
