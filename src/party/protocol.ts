import { shuffled } from '@/lib/random';

export type RoleId = 'killer' | 'doctor' | 'police' | 'civilian';
export type PartyMode = 'arbiter' | 'players' | 'together';
export type Phase =
  | 'lobby'
  | 'roles'
  | 'night'
  | 'nightResult'
  | 'vote'
  | 'voteResult'
  | 'gameOver';
export type NightStep = 'killer' | 'doctor' | 'police' | 'done';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 24;
export const SKIP_VOTE = -1;
export const PARTY_CODE_LENGTH = 5;
export const PARTY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PARTY_NAME_MAX = 20;

export const ROLE_INFO: Record<
  RoleId,
  { label: string; tagline: string; instruction: string }
> = {
  killer: {
    label: 'Killer',
    tagline: 'You hunt in the dark.',
    instruction: 'Each night, choose one player to eliminate. By day, blend in and survive the vote.',
  },
  doctor: {
    label: 'Doctor',
    tagline: 'You decide who sees morning.',
    instruction: 'Each night, guess who the Killer targeted. Point to that player to revive them — even yourself.',
  },
  police: {
    label: 'Police',
    tagline: 'One accusation can end the night.',
    instruction: 'Each night, guess who the Killer is. If you name the Killer, the town wins immediately — unless the Killer targeted you that same night.',
  },
  civilian: {
    label: 'Civilian',
    tagline: 'No night action. A sharp voice.',
    instruction: 'You have no night action. Listen, reason, and vote out the Killer by day.',
  },
};

export function normalizePartyCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, PARTY_CODE_LENGTH);
}

export function isValidPartyCode(code: string): boolean {
  return (
    code.length === PARTY_CODE_LENGTH &&
    [...code].every((char) => PARTY_CODE_ALPHABET.includes(char))
  );
}

export function generatePartyCode(): string {
  const bytes = new Uint8Array(PARTY_CODE_LENGTH);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (byte) => PARTY_CODE_ALPHABET[byte % PARTY_CODE_ALPHABET.length]).join(
    '',
  );
}

export function cleanPlayerName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, PARTY_NAME_MAX);
}

export function readPartyCodeFromLocation(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('party') ?? params.get('game') ?? '';
    const code = normalizePartyCode(raw);
    return isValidPartyCode(code) ? code : null;
  } catch {
    return null;
  }
}

export function partyLink(code: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('party', code);
    return url.toString();
  } catch {
    return null;
  }
}

/** Random role assignment: exactly one Killer, Doctor, Police, everyone else Civilian. */
export function assignRoles(
  playerCount: number,
  previousRoles?: readonly (RoleId | null)[] | null,
): RoleId[] {
  if (playerCount < MIN_PLAYERS) {
    throw new Error(`At least ${MIN_PLAYERS} players are required.`);
  }
  const roles: RoleId[] = [
    'killer',
    'doctor',
    'police',
    ...Array.from({ length: playerCount - 3 }, () => 'civilian' as const),
  ];
  const previous =
    previousRoles && previousRoles.length === playerCount
      ? previousRoles.map((role) =>
          role === 'killer' || role === 'doctor' || role === 'police' ? role : null,
        )
      : null;
  if (!previous || previous.every((role) => role === null)) return shuffled(roles);

  // Fairness: avoid handing a player the same special role two games in a row.
  const valid = (candidate: RoleId[]) =>
    candidate.every(
      (role, index) => role === 'civilian' || previous[index] !== role,
    );
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const candidate = shuffled(roles);
    if (valid(candidate)) return candidate;
  }

  // Extremely unlikely fallback: at least make sure the Killer changes player.
  const candidate = shuffled(roles);
  const previousKiller = previous.indexOf('killer');
  if (previousKiller >= 0 && candidate[previousKiller] === 'killer') {
    const swapIndex = candidate.findIndex((_, index) => index !== previousKiller);
    if (swapIndex >= 0) {
      [candidate[previousKiller], candidate[swapIndex]] = [
        candidate[swapIndex] as RoleId,
        candidate[previousKiller] as RoleId,
      ];
    }
  }
  return candidate;
}

/* ------------------------------------------------------------------ */
/* Night phase                                                         */
/* ------------------------------------------------------------------ */

export interface NightTargets {
  killer: number | null;
  doctor: number | null;
  police: number | null;
}

export type NightOutcome =
  | { kind: 'saved'; victim: number; doctor: number }
  | { kind: 'died'; victim: number; killerWins: boolean }
  | { kind: 'policeCaught'; killer: number; savedVictim?: number }
  | { kind: 'killerDied'; killer: number };

export function emptyNightTargets(): NightTargets {
  return { killer: null, doctor: null, police: null };
}

/** Doctor wakes while alive — even if the Killer targeted them, they can save themself. */
export function doctorActs(
  roles: RoleId[],
  alive: boolean[],
  targets: NightTargets,
): boolean {
  const doctor = roles.indexOf('doctor');
  return doctor >= 0 && !!alive[doctor] && targets.killer !== null;
}

/** Players the given night role may target (Killer/Police can't target self; Doctor can). */
export function nightActionCandidates(
  role: RoleId,
  alive: boolean[],
  you: number,
): number[] {
  const aliveIndices = alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
  if (role === 'doctor') return aliveIndices;
  return aliveIndices.filter((index) => index !== you);
}

/** Police wakes whenever alive and the Killer has acted — even if targeted. */
export function policeActs(
  roles: RoleId[],
  alive: boolean[],
  targets: NightTargets,
): boolean {
  const police = roles.indexOf('police');
  return police >= 0 && !!alive[police] && targets.killer !== null;
}

/** The next night step the arbiter has to register from the current targets. */
export function nextNightStep(
  roles: RoleId[],
  alive: boolean[],
  targets: NightTargets,
): NightStep {
  if (targets.killer === null) return 'killer';
  if (doctorActs(roles, alive, targets) && targets.doctor === null) return 'doctor';
  if (policeActs(roles, alive, targets) && targets.police === null) return 'police';
  return 'done';
}

export interface NightEvaluation {
  outcome: NightOutcome;
  nextAlive: boolean[];
}

/**
 * Resolve the night from the three registered targets.
 * - Police guessing the Killer ends the game for the innocents — unless the
 *   Killer targeted the Police first-hand, in which case the guess is recorded
 *   but doesn't count after the verdict.
 * - Doctor guessing the Killer's target revives them (nobody dies) — including
 *   when the Killer targeted the Doctor and the Doctor points to themself.
 * - Otherwise the target dies; if only two players remain with the Killer alive,
 *   the Killer wins.
 * If the Killer targeted themself, the Killer dies.
 */
export function evaluateNight(
  roles: RoleId[],
  alive: boolean[],
  targets: NightTargets,
): NightEvaluation {
  const killer = roles.indexOf('killer');
  const doctor = roles.indexOf('doctor');
  const police = roles.indexOf('police');
  const victim = targets.killer;
  if (victim === null || victim < 0 || victim >= alive.length || !alive[victim]) {
    return {
      outcome: { kind: 'saved', victim: 0, doctor: Math.max(0, doctor) },
      nextAlive: [...alive],
    };
  }

  const doctorActive = doctor >= 0 && alive[doctor];
  const policeActive = police >= 0 && alive[police] && victim !== police;
  const saved = doctorActive && targets.doctor === victim;
  const caught = policeActive && targets.police === killer;

  if (caught) {
    return {
      outcome: {
        kind: 'policeCaught',
        killer,
        ...(saved ? { savedVictim: victim } : {}),
      },
      nextAlive: [...alive],
    };
  }

  if (saved) {
    return {
      outcome: { kind: 'saved', victim, doctor },
      nextAlive: [...alive],
    };
  }

  const nextAlive = [...alive];
  nextAlive[victim] = false;

  if (victim === killer) {
    return { outcome: { kind: 'killerDied', killer }, nextAlive };
  }

  const aliveCount = nextAlive.filter(Boolean).length;
  return {
    outcome: { kind: 'died', victim, killerWins: aliveCount <= 2 },
    nextAlive,
  };
}

/* ------------------------------------------------------------------ */
/* Discussion + voting                                                 */
/* ------------------------------------------------------------------ */

export type VoteOutcome =
  | { kind: 'none'; reason: 'skipped' | 'no-majority' }
  | { kind: 'innocentOut'; target: number; role: RoleId; killerWins: boolean }
  | { kind: 'killerOut'; target: number };

export type VoteResolution =
  | { kind: 'runoff'; candidates: number[] }
  | { kind: 'result'; outcome: VoteOutcome };

export interface Tally {
  tally: number[];
  skip: number;
  total: number;
}

/** Count valid votes from `voters` into player indices or SKIP_VOTE. */
export function countVotes(
  playerCount: number,
  alive: boolean[],
  voters: number[],
  votes: ReadonlyMap<number, number>,
  candidates: number[] | null,
): Tally {
  const tally = Array.from({ length: playerCount }, () => 0);
  let skip = 0;
  let total = 0;
  for (const voter of voters) {
    const target = votes.get(voter);
    if (target === undefined) continue;
    if (target === SKIP_VOTE) {
      skip += 1;
      total += 1;
      continue;
    }
    if (
      !Number.isInteger(target) ||
      target < 0 ||
      target >= playerCount ||
      !alive[target] ||
      target === voter
    ) {
      continue;
    }
    if (candidates && !candidates.includes(target)) continue;
    tally[target] = (tally[target] ?? 0) + 1;
    total += 1;
  }
  return { tally, skip, total };
}

/**
 * Who may vote in the current ballot:
 * - first vote: every alive player;
 * - runoff: alive players who are NOT tied for the top vote, or everyone alive
 *   if every alive player is tied (each then votes for someone else).
 */
export function runoffVoters(aliveIndices: number[], candidates: number[]): number[] {
  const others = aliveIndices.filter((index) => !candidates.includes(index));
  return others.length > 0 ? others : aliveIndices;
}

export function votersForVote(
  alive: boolean[],
  candidates: number[] | null,
): number[] {
  const aliveIndices = alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
  if (!candidates || candidates.length === 0) return aliveIndices;
  return runoffVoters(aliveIndices, candidates);
}

export function isVoterInVote(
  alive: boolean[],
  candidates: number[] | null,
  playerIndex: number,
): boolean {
  return votersForVote(alive, candidates).includes(playerIndex);
}

/** Ballot choices for one voter: other alive players, or tied candidates in a runoff. */
export function ballotForVoter(
  alive: boolean[],
  candidates: number[] | null,
  you: number,
): number[] {
  if (candidates && candidates.length > 0) {
    return candidates.filter((index) => index !== you);
  }
  return alive.flatMap((isAlive, index) =>
    isAlive && index !== you ? [index] : [],
  );
}

/**
 * Decide a voting round from the votes cast.
 * A player is voted out only with a strict majority of all votes cast (skip
 * votes count toward the total, and count as a "no elimination" choice).
 * If the highest player vote is tied and beats the skip vote, only the tied
 * players stay on the ballot and the other alive players vote again (skip is
 * still available). A plurality without a strict majority does not eject.
 */
export function resolveVoteRound(
  alive: boolean[],
  roles: RoleId[],
  candidates: number[] | null,
  votes: ReadonlyMap<number, number>,
): VoteResolution {
  const aliveIndices = alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
  const runoff = candidates && candidates.length > 0 ? candidates : null;
  const voters = runoff ? runoffVoters(aliveIndices, runoff) : aliveIndices;
  const { tally, skip, total } = countVotes(
    alive.length,
    alive,
    voters,
    votes,
    runoff,
  );

  if (total === 0) {
    return { kind: 'result', outcome: { kind: 'none', reason: 'no-majority' } };
  }

  const majority = aliveIndices.find(
    (index) => (tally[index] ?? 0) * 2 > total,
  );
  if (majority !== undefined) {
    return { kind: 'result', outcome: eliminateOutcome(majority, alive, roles) };
  }

  const playerMax = Math.max(0, ...aliveIndices.map((index) => tally[index] ?? 0));
  const tiedPlayers = aliveIndices.filter(
    (index) => (tally[index] ?? 0) === playerMax && playerMax > 0,
  );
  if (tiedPlayers.length > 1 && playerMax > skip) {
    return { kind: 'runoff', candidates: tiedPlayers };
  }

  return {
    kind: 'result',
    outcome: {
      kind: 'none',
      reason: skip > 0 && skip >= playerMax ? 'skipped' : 'no-majority',
    },
  };
}

function eliminateOutcome(
  target: number,
  alive: boolean[],
  roles: RoleId[],
): VoteOutcome {
  const role = roles[target] ?? 'civilian';
  if (role === 'killer') {
    return { kind: 'killerOut', target };
  }
  const remaining = alive.filter(Boolean).length - 1;
  return {
    kind: 'innocentOut',
    target,
    role,
    killerWins: remaining <= 2,
  };
}

/* ------------------------------------------------------------------ */
/* Wire protocol                                                       */
/* ------------------------------------------------------------------ */

export interface GameOverInfo {
  kind: 'killerWins';
  killer: number;
}

/** Host → player snapshot, tailored to that player. */
export interface GuestSnapshot {
  code: string;
  phase: Phase;
  /** Hosting mode: arbiter-hosted, online Host & Play, or in-person Together. */
  mode?: PartyMode;
  players: string[];
  you: number;
  alive: boolean[];
  round: number;
  /** The recipient's own role (never other players' roles). */
  role?: RoleId | null;
  /** Player-run night: true when this recipient is the role whose turn it is. */
  canAct?: boolean;
  ready?: number[];
  /**
   * Player-run night: which role is currently acting (step). In Online Host & Play
   * only the active role receives this; in Together it is public for audio cues.
   */
  nightStep?: NightStep | null;
  /** Only after night results / at game over. */
  lastNight?: NightOutcome | null;
  /** Only after vote results / at game over. */
  lastVote?: VoteOutcome | null;
  gameOver?: GameOverInfo | null;
  /** Only during `vote`. */
  voteRound?: number;
  runoffCandidates?: number[] | null;
  voted?: number[];
  yourVote?: number | null;
}

/** Normalized view driving the screens for both the arbiter and players. */
export interface PartyView {
  transportRole: 'arbiter' | 'player';
  /** True on the host device (arbiter, or the player-host in `players` mode). */
  isHost: boolean;
  mode: PartyMode;
  code: string;
  phase: Phase;
  players: string[];
  /** Player index, or -1 for the arbiter. */
  you: number;
  alive: boolean[];
  round: number;
  ready: number[];
  /** Player's own role; null for the arbiter. */
  role: RoleId | null;
  /** Player-run night: true when this player must choose a night target now. */
  canAct: boolean;
  /** Arbiter night wizard state (null for players / outside night). */
  nightStep: NightStep | null;
  nightTargets: NightTargets | null;
  /** Arbiter-only: roles whose night action is skipped this night. */
  nightSkipped: { doctor: boolean; police: boolean } | null;
  lastNight: NightOutcome | null;
  lastVote: VoteOutcome | null;
  gameOver: GameOverInfo | null;
  voteRound: number;
  runoffCandidates: number[] | null;
  voted: number[];
  yourVote: number | null;
  link: string | null;
}

export type ClientMessage =
  | { t: 'hello'; name: string; clientId: string }
  | { t: 'ready' }
  | { t: 'nightAction'; target: number }
  | { t: 'vote'; target: number }
  | { t: 'leave' }
  | { t: 'ping' };

export type HostMessage =
  | { t: 'snapshot'; snapshot: GuestSnapshot }
  | { t: 'denied'; reason: string }
  | { t: 'ended'; reason: string }
  | { t: 'host-online' }
  | { t: 'pong' };
