import { useEffect, useState } from 'react';
import { shuffled } from '@/lib/random';
import {
  assignRoles,
  ballotForVoter,
  cleanPlayerName,
  emptyNightTargets,
  evaluateNight,
  MAX_PLAYERS,
  MIN_PLAYERS,
  nextNightStep,
  resolveVoteRound,
  SKIP_VOTE,
  votersForVote,
  type GameOverInfo,
  type NightOutcome,
  type NightStep,
  type NightTargets,
  type PartyView,
  type RoleId,
  type VoteOutcome,
} from '@/party/protocol';

export type OfflinePhase =
  | 'setup'
  | 'roles'
  | 'night'
  | 'nightResult'
  | 'vote'
  | 'voteResult'
  | 'gameOver';

export interface OfflineState {
  phase: OfflinePhase;
  players: string[];
  setupError: string | null;
  roles: RoleId[];
  alive: boolean[];
  round: number;
  roleOrder: number[];
  roleTurn: number;
  nightStep: NightStep;
  nightTargets: NightTargets;
  nightReady: boolean;
  lastNight: NightOutcome | null;
  voteRound: number;
  runoffCandidates: number[] | null;
  votes: Map<number, number>;
  voterQueue: number[];
  voterPos: number;
  lastVote: VoteOutcome | null;
  gameOver: GameOverInfo | null;
  /** Special role each player had last game (for fair, non-repeating role shuffles). */
  previousSpecialRoles: Record<string, RoleId>;
}

function specialRoleMap(
  players: readonly string[],
  roles: readonly RoleId[],
): Record<string, RoleId> {
  const map: Record<string, RoleId> = {};
  players.forEach((name, index) => {
    const role = roles[index];
    if (role && role !== 'civilian') map[name] = role;
  });
  return map;
}

const OFFLINE_ROLES_KEY = 'killer-game:offline-special-roles';

function loadOfflineSpecialRoles(): Record<string, RoleId> {
  try {
    const raw = window.localStorage.getItem(OFFLINE_ROLES_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    const roles: Record<string, RoleId> = {};
    for (const [name, role] of Object.entries(parsed)) {
      if (role === 'killer' || role === 'doctor' || role === 'police') {
        roles[name] = role;
      }
    }
    return roles;
  } catch {
    return {};
  }
}

function saveOfflineSpecialRoles(roles: Record<string, RoleId>): void {
  try {
    window.localStorage.setItem(OFFLINE_ROLES_KEY, JSON.stringify(roles));
  } catch {
    // ignore storage failures
  }
}

function initialOfflineState(): OfflineState {
  return {
    phase: 'setup',
    players: [],
    setupError: null,
    roles: [],
    alive: [],
    round: 0,
    roleOrder: [],
    roleTurn: 0,
    nightStep: 'killer',
    nightTargets: emptyNightTargets(),
    nightReady: false,
    lastNight: null,
    voteRound: 0,
    runoffCandidates: null,
    votes: new Map(),
    voterQueue: [],
    voterPos: 0,
    lastVote: null,
    gameOver: null,
    previousSpecialRoles: {},
  };
}

/** View shape reused by the shared result/game-over screens in offline mode. */
export function offlineToPartyView(state: OfflineState): PartyView {
  return {
    transportRole: 'arbiter',
    isHost: true,
    mode: 'arbiter',
    code: 'LOCAL',
    phase: state.phase as PartyView['phase'],
    players: state.players,
    you: -1,
    alive: state.alive,
    round: state.round,
    ready: [],
    role: null,
    canAct: false,
    nightStep: null,
    nightTargets: null,
    nightSkipped: null,
    lastNight: state.lastNight,
    lastVote: state.lastVote,
    gameOver: state.gameOver,
    voteRound: state.voteRound,
    runoffCandidates: state.runoffCandidates,
    voted: [],
    yourVote: null,
    link: null,
  };
}

/** Candidates the current night role may choose from in pass-and-play. */
export function offlineNightCandidates(state: OfflineState): number[] {
  const alive = state.alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
  if (state.nightStep === 'killer') {
    const killer = state.roles.indexOf('killer');
    return alive.filter((index) => index !== killer);
  }
  if (state.nightStep === 'police') {
    const police = state.roles.indexOf('police');
    return alive.filter((index) => index !== police);
  }
  return alive;
}

function beginNight(state: OfflineState, round: number): OfflineState {
  return {
    ...state,
    phase: 'night',
    round,
    nightStep: 'killer',
    nightTargets: emptyNightTargets(),
    nightReady: false,
    lastNight: null,
    lastVote: null,
    votes: new Map(),
    voterQueue: [],
    voterPos: 0,
    voteRound: 0,
    runoffCandidates: null,
  };
}

function beginVote(state: OfflineState): OfflineState {
  return {
    ...state,
    phase: 'vote',
    voteRound: 0,
    runoffCandidates: null,
    votes: new Map(),
    voterQueue: votersForVote(state.alive, null),
    voterPos: 0,
    lastVote: null,
  };
}

export function useOfflineGame() {
  const [state, setState] = useState<OfflineState>(() => ({
    ...initialOfflineState(),
    previousSpecialRoles: loadOfflineSpecialRoles(),
  }));

  useEffect(() => {
    saveOfflineSpecialRoles(state.previousSpecialRoles);
  }, [state.previousSpecialRoles]);

  const addPlayer = (raw: string) => {
    setState((current) => {
      const name = cleanPlayerName(raw);
      if (!name) return { ...current, setupError: 'Type a player name first.' };
      if (
        current.players.some(
          (player) => player.localeCompare(name, undefined, { sensitivity: 'accent' }) === 0,
        )
      ) {
        return { ...current, setupError: 'That player is already on the list.' };
      }
      if (current.players.length >= MAX_PLAYERS) {
        return { ...current, setupError: 'That is plenty of players for one phone!' };
      }
      return { ...current, players: [...current.players, name], setupError: null };
    });
  };

  const removePlayer = (index: number) => {
    setState((current) => ({
      ...current,
      players: current.players.filter((_, i) => i !== index),
      setupError: null,
    }));
  };

  const clearSetupError = () => {
    setState((current) =>
      current.setupError === null ? current : { ...current, setupError: null },
    );
  };

  const startGame = () => {
    setState((current) => {
      if (current.players.length < MIN_PLAYERS) return current;
      const count = current.players.length;
      const roleOrder = shuffled(Array.from({ length: count }, (_, index) => index));
      const previous = current.players.map((name) => current.previousSpecialRoles[name] ?? null);
      const roles = assignRoles(count, previous);
      return {
        ...initialOfflineState(),
        players: current.players,
        phase: 'roles',
        roles,
        previousSpecialRoles: specialRoleMap(current.players, roles),
        alive: Array.from({ length: count }, () => true),
        round: 1,
        roleOrder,
        roleTurn: 0,
      };
    });
  };

  const completeRole = () => {
    setState((current) => {
      if (current.phase !== 'roles') return current;
      if (current.roleTurn + 1 < current.roleOrder.length) {
        return { ...current, roleTurn: current.roleTurn + 1 };
      }
      return beginNight(current, current.round || 1);
    });
  };

  const nightReadyUp = () => {
    setState((current) =>
      current.phase === 'night' ? { ...current, nightReady: true } : current,
    );
  };

  const chooseNightTarget = (target: number) => {
    setState((current) => {
      if (current.phase !== 'night' || !current.nightReady) return current;
      if (current.nightStep === 'done') return current;
      if (!offlineNightCandidates(current).includes(target)) return current;
      const targets: NightTargets = { ...current.nightTargets, [current.nightStep]: target };
      const nextStep = nextNightStep(current.roles, current.alive, targets);
      if (nextStep !== 'done') {
        return { ...current, nightTargets: targets, nightStep: nextStep, nightReady: false };
      }
      const evaluation = evaluateNight(current.roles, current.alive, targets);
      return {
        ...current,
        nightTargets: targets,
        nightStep: 'done',
        nightReady: false,
        alive: evaluation.nextAlive,
        lastNight: evaluation.outcome,
        phase: 'nightResult',
      };
    });
  };

  const continueToVote = () => {
    setState((current) => {
      if (current.phase !== 'nightResult' || !current.lastNight) return current;
      if (current.lastNight.kind === 'policeCaught' || current.lastNight.kind === 'killerDied') {
        return current;
      }
      if (current.lastNight.kind === 'died' && current.lastNight.killerWins) return current;
      return beginVote(current);
    });
  };

  const castVote = (target: number) => {
    setState((current) => {
      if (current.phase !== 'vote') return current;
      const voter = current.voterQueue[current.voterPos];
      if (voter === undefined) return current;
      const candidates = current.runoffCandidates;
      if (target !== SKIP_VOTE) {
        const allowed = ballotForVoter(current.alive, candidates, voter);
        if (!allowed.includes(target)) return current;
      }
      const votes = new Map(current.votes);
      votes.set(voter, target);
      if (current.voterPos + 1 < current.voterQueue.length) {
        return { ...current, votes, voterPos: current.voterPos + 1 };
      }
      const resolution = resolveVoteRound(current.alive, current.roles, candidates, votes);
      if (resolution.kind === 'runoff') {
        return {
          ...current,
          votes: new Map(),
          runoffCandidates: resolution.candidates,
          voteRound: current.voteRound + 1,
          voterQueue: votersForVote(current.alive, resolution.candidates),
          voterPos: 0,
        };
      }
      const outcome = resolution.outcome;
      const alive = [...current.alive];
      if (outcome.kind === 'innocentOut' || outcome.kind === 'killerOut') {
        alive[outcome.target] = false;
      }
      return {
        ...current,
        votes,
        alive,
        lastVote: outcome,
        phase: 'voteResult',
        voterQueue: [],
        voterPos: 0,
      };
    });
  };

  const startNextNight = () => {
    setState((current) => {
      if (current.phase !== 'voteResult' || !current.lastVote) return current;
      if (current.lastVote.kind === 'killerOut') return current;
      if (current.lastVote.kind === 'innocentOut' && current.lastVote.killerWins) return current;
      return beginNight(current, current.round + 1);
    });
  };

  const showGameOver = () => {
    setState((current) => {
      const nightWin =
        current.phase === 'nightResult' &&
        current.lastNight?.kind === 'died' &&
        current.lastNight.killerWins;
      const voteWin =
        current.phase === 'voteResult' &&
        current.lastVote?.kind === 'innocentOut' &&
        current.lastVote.killerWins;
      if (!nightWin && !voteWin) return current;
      const killer = current.roles.indexOf('killer');
      if (killer < 0) return current;
      return {
        ...current,
        gameOver: { kind: 'killerWins', killer },
        phase: 'gameOver',
      };
    });
  };

  const newGame = () => {
    setState((current) => {
      if (current.players.length < MIN_PLAYERS) return current;
      const allowed =
        current.phase === 'gameOver' ||
        (current.phase === 'nightResult' &&
          (current.lastNight?.kind === 'policeCaught' ||
            current.lastNight?.kind === 'killerDied')) ||
        (current.phase === 'voteResult' && current.lastVote?.kind === 'killerOut');
      if (!allowed) return current;
      const count = current.players.length;
      const previous = current.players.map((name) => current.previousSpecialRoles[name] ?? null);
      const roles = assignRoles(count, previous);
      return {
        ...initialOfflineState(),
        players: current.players,
        phase: 'roles',
        roles,
        previousSpecialRoles: specialRoleMap(current.players, roles),
        alive: Array.from({ length: count }, () => true),
        round: 1,
        roleOrder: shuffled(Array.from({ length: count }, (_, index) => index)),
        roleTurn: 0,
      };
    });
  };

  const backToSetup = () => {
    setState((current) => ({
      ...initialOfflineState(),
      players: current.players,
      previousSpecialRoles: current.previousSpecialRoles,
    }));
  };

  return {
    state,
    addPlayer,
    removePlayer,
    clearSetupError,
    startGame,
    completeRole,
    nightReadyUp,
    chooseNightTarget,
    continueToVote,
    castVote,
    startNextNight,
    showGameOver,
    newGame,
    backToSetup,
  };
}
