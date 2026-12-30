import { describe, expect, it } from 'vitest';
import {
  assignRoles,
  ballotForVoter,
  countVotes,
  doctorActs,
  evaluateNight,
  emptyNightTargets,
  MIN_PLAYERS,
  nextNightStep,
  nightActionCandidates,
  policeActs,
  resolveVoteRound,
  runoffVoters,
  SKIP_VOTE,
  votersForVote,
  type RoleId,
} from './protocol';

const ROLES: RoleId[] = ['killer', 'doctor', 'police', 'civilian', 'civilian'];
const ALIVE5 = [true, true, true, true, true];

describe('role assignment', () => {
  it('assigns exactly one Killer, Doctor, Police and the rest Civilians', () => {
    for (const count of [5, 6, 9]) {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const roles = assignRoles(count);
        expect(roles).toHaveLength(count);
        expect(roles.filter((role) => role === 'killer')).toHaveLength(1);
        expect(roles.filter((role) => role === 'doctor')).toHaveLength(1);
        expect(roles.filter((role) => role === 'police')).toHaveLength(1);
        expect(roles.filter((role) => role === 'civilian')).toHaveLength(count - 3);
      }
    }
  });

  it('requires at least 5 players', () => {
    expect(MIN_PLAYERS).toBe(5);
    expect(() => assignRoles(4)).toThrow();
  });

  it('shuffles roles again and avoids repeating a special role across games', () => {
    for (let game = 0; game < 60; game += 1) {
      const first = assignRoles(5);
      expect(first.filter((role) => role === 'killer')).toHaveLength(1);
      expect(first.filter((role) => role === 'doctor')).toHaveLength(1);
      expect(first.filter((role) => role === 'police')).toHaveLength(1);
      expect(first.filter((role) => role === 'civilian')).toHaveLength(2);
      const second = assignRoles(5, first);
      expect(second.filter((role) => role === 'killer')).toHaveLength(1);
      expect(second.filter((role) => role === 'doctor')).toHaveLength(1);
      expect(second.filter((role) => role === 'police')).toHaveLength(1);
      first.forEach((role, index) => {
        if (role !== 'civilian') {
          expect(second[index]).not.toBe(role);
        }
      });
    }
  });
});

describe('night resolution', () => {
  const targets = (killer: number, doctor: number | null, police: number | null) => ({
    killer,
    doctor,
    police,
  });

  it('Killer targets a civilian; Doctor guessing wrong kills the victim', () => {
    const result = evaluateNight(ROLES, ALIVE5, targets(4, 2, 2));
    expect(result.outcome).toEqual({ kind: 'died', victim: 4, killerWins: false });
    expect(result.nextAlive).toEqual([true, true, true, true, false]);
  });

  it('Doctor guessing the victim revives them — nobody dies', () => {
    const result = evaluateNight(ROLES, ALIVE5, targets(4, 4, 2));
    expect(result.outcome).toEqual({ kind: 'saved', victim: 4, doctor: 1 });
    expect(result.nextAlive).toEqual(ALIVE5);
  });

  it('Police guessing the Killer catches them — innocents win', () => {
    const result = evaluateNight(ROLES, ALIVE5, targets(3, 4, 0));
    expect(result.outcome).toEqual({ kind: 'policeCaught', killer: 0 });
    expect(result.nextAlive).toEqual(ALIVE5);
  });

  it('Killer targets the Doctor first-hand: Doctor wakes and can save themself', () => {
    // Killer (0) targets Doctor (1). The Doctor still wakes; choosing themself revives them.
    expect(doctorActs(ROLES, ALIVE5, targets(1, null, 0))).toBe(true);
    const saved = evaluateNight(ROLES, ALIVE5, targets(1, 1, null));
    expect(saved.outcome).toEqual({ kind: 'saved', victim: 1, doctor: 1 });
    expect(saved.nextAlive).toEqual(ALIVE5);
    // Choosing someone else instead fails and the Doctor dies.
    const missed = evaluateNight(ROLES, ALIVE5, targets(1, 4, null));
    expect(missed.outcome).toEqual({ kind: 'died', victim: 1, killerWins: false });
    expect(missed.nextAlive[1]).toBe(false);
    // Police still acts (alive, not targeted) and can catch the Killer that night.
    expect(policeActs(ROLES, ALIVE5, targets(1, null, 0))).toBe(true);
    expect(evaluateNight(ROLES, ALIVE5, targets(1, null, 0)).outcome).toEqual({
      kind: 'policeCaught',
      killer: 0,
    });
  });

  it('Killer targets the Police first-hand: Police still guesses, but the guess does not count', () => {
    // Police (2) is the Killer's victim: they still wake and may accuse the Killer (0).
    expect(policeActs(ROLES, ALIVE5, targets(2, null, 0))).toBe(true);
    const ignored = evaluateNight(ROLES, ALIVE5, targets(2, null, 0));
    expect(ignored.outcome).toEqual({ kind: 'died', victim: 2, killerWins: false });
    expect(ignored.nextAlive[2]).toBe(false);
    // If the Doctor saves the Police, nobody dies and the Police guess still doesn't count.
    expect(policeActs(ROLES, ALIVE5, targets(2, 2, 0))).toBe(true);
    const saved = evaluateNight(ROLES, ALIVE5, targets(2, 2, 0));
    expect(saved.outcome).toEqual({ kind: 'saved', victim: 2, doctor: 1 });
    expect(saved.nextAlive).toEqual(ALIVE5);
    // Doctor missing means the Police dies even though they named the Killer.
    const died = evaluateNight(ROLES, ALIVE5, targets(2, 4, 0));
    expect(died.outcome).toEqual({ kind: 'died', victim: 2, killerWins: false });
  });

  it('Police win can happen alongside a Doctor save', () => {
    const result = evaluateNight(ROLES, ALIVE5, targets(3, 3, 0));
    expect(result.outcome).toEqual({ kind: 'policeCaught', killer: 0, savedVictim: 3 });
  });

  it('skips dead roles and reports Killer wins when only 2 players remain', () => {
    const alive = [true, true, true, false, false]; // killer, doctor, police alive
    expect(doctorActs(ROLES, alive, targets(2, null, null))).toBe(true);
    expect(policeActs(ROLES, alive, targets(2, null, null))).toBe(true);
    const deadRoles = [true, false, false, true, true]; // killer, civilians alive
    expect(doctorActs(ROLES, deadRoles, targets(3, null, null))).toBe(false);
    expect(policeActs(ROLES, deadRoles, targets(3, null, null))).toBe(false);
    // Kill doctor -> alive 2 (killer + police) -> killer wins
    const result = evaluateNight(ROLES, alive, targets(1, 2, 2));
    expect(result.outcome).toEqual({ kind: 'died', victim: 1, killerWins: true });
    expect(result.nextAlive).toEqual([true, false, true, false, false]);
  });

  it('night candidates: Killer and Police cannot target themselves; Doctor can', () => {
    expect(nightActionCandidates('killer', ALIVE5, 0)).toEqual([1, 2, 3, 4]);
    expect(nightActionCandidates('police', ALIVE5, 2)).toEqual([0, 1, 3, 4]);
    expect(nightActionCandidates('doctor', ALIVE5, 1)).toEqual([0, 1, 2, 3, 4]);
  });

  it('nextNightStep walks Killer -> Doctor -> Police -> done and skips unavailable roles', () => {
    const steps = emptyNightTargets();
    expect(nextNightStep(ROLES, ALIVE5, steps)).toBe('killer');
    const t = targets(3, null, null);
    expect(nextNightStep(ROLES, ALIVE5, t)).toBe('doctor');
    expect(nextNightStep(ROLES, ALIVE5, targets(3, 4, null))).toBe('police');
    expect(nextNightStep(ROLES, ALIVE5, targets(3, 4, 0))).toBe('done');
    // Targeting the Doctor still runs the Doctor step first, then Police.
    expect(nextNightStep(ROLES, ALIVE5, targets(1, null, null))).toBe('doctor');
    expect(nextNightStep(ROLES, ALIVE5, targets(1, 1, null))).toBe('police');
    // Targeting the Police still runs Doctor then Police; the guess just won't count.
    expect(nextNightStep(ROLES, ALIVE5, targets(2, null, null))).toBe('doctor');
    expect(nextNightStep(ROLES, ALIVE5, targets(2, 4, null))).toBe('police');
    expect(nextNightStep(ROLES, ALIVE5, targets(2, 4, 0))).toBe('done');
  });
});

describe('voting + runoff', () => {
  const votes = (entries: [number, number][]) => new Map<number, number>(entries);
  const roles: RoleId[] = ['killer', 'doctor', 'police', 'civilian', 'civilian'];

  it('counts valid votes, skip votes, and ignores self-votes', () => {
    const tally = countVotes(
      5,
      ALIVE5,
      [0, 1, 2, 3, 4],
      votes([
        [0, 1],
        [1, SKIP_VOTE],
        [2, 0],
        [3, 1],
        [4, 4],
      ]),
      null,
    );
    expect(tally).toEqual({ tally: [1, 2, 0, 0, 0], skip: 1, total: 4 });
  });

  it('strict majority votes out the Killer and innocents win', () => {
    const result = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, 1],
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
      ]),
    );
    expect(result).toEqual({
      kind: 'result',
      outcome: { kind: 'killerOut', target: 0 },
    });
  });

  it('strict majority votes out an innocent and reveals their role', () => {
    const result = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, 1],
        [1, 2],
        [2, 1],
        [3, 1],
        [4, 1],
      ]),
    );
    expect(result).toEqual({
      kind: 'result',
      outcome: { kind: 'innocentOut', target: 1, role: 'doctor', killerWins: false },
    });
  });

  it('skip majority / no majority means nobody is voted out', () => {
    const skipped = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, SKIP_VOTE],
        [1, SKIP_VOTE],
        [2, SKIP_VOTE],
        [3, 1],
        [4, 2],
      ]),
    );
    expect(skipped).toEqual({ kind: 'result', outcome: { kind: 'none', reason: 'skipped' } });
    const noMajority = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, 1],
        [1, 2],
        [2, 1],
        [3, 2],
        [4, SKIP_VOTE],
      ]),
    );
    // 2-2-1: top two tied (2 > skip 1) -> runoff, not no-majority.
    expect(noMajority).toEqual({ kind: 'runoff', candidates: [1, 2] });
  });

  it('2-2-1-0-0 goes to runoff: only the 3 non-tied players vote (skip still available)', () => {
    const first = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, 1],
        [1, 2],
        [2, 1],
        [3, 2],
        [4, 0],
      ]),
    );
    expect(first).toEqual({ kind: 'runoff', candidates: [1, 2] });
    expect(runoffVoters([0, 1, 2, 3, 4], [1, 2])).toEqual([0, 3, 4]);
    expect(votersForVote(ALIVE5, [1, 2])).toEqual([0, 3, 4]);
    expect(ballotForVoter(ALIVE5, [1, 2], 0)).toEqual([1, 2]);

    // Tied candidates 1 and 2 don't vote; voters 0, 3, 4 choose between 1 and 2.
    const verdict = resolveVoteRound(
      ALIVE5,
      roles,
      [1, 2],
      votes([
        [0, 1],
        [3, 2],
        [4, 2],
      ]),
    );
    expect(verdict).toEqual({
      kind: 'result',
      outcome: { kind: 'innocentOut', target: 2, role: 'police', killerWins: false },
    });
  });

  it('a runoff can tie again and repeat with the same tied candidates', () => {
    const alive = [true, true, true, true, false];
    const r2 = resolveVoteRound(
      alive,
      roles,
      [1, 2],
      votes([
        [0, 1],
        [3, 2],
      ]),
    );
    expect(r2).toEqual({ kind: 'runoff', candidates: [1, 2] });
    const r3 = resolveVoteRound(
      alive,
      roles,
      [1, 2],
      votes([
        [0, 1],
        [3, 1],
      ]),
    );
    expect(r3).toEqual({
      kind: 'result',
      outcome: { kind: 'innocentOut', target: 1, role: 'doctor', killerWins: false },
    });
  });

  it('skip can end a runoff; plurality without a strict majority does not eject', () => {
    const skipped = resolveVoteRound(
      ALIVE5,
      roles,
      [1, 2],
      votes([
        [0, 1],
        [3, SKIP_VOTE],
        [4, SKIP_VOTE],
      ]),
    );
    expect(skipped).toEqual({ kind: 'result', outcome: { kind: 'none', reason: 'skipped' } });

    const plurality = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, 3],
        [1, 2],
        [2, 3],
        [3, 1],
        [4, SKIP_VOTE],
      ]),
    );
    // 2-1-1-1 (incl. 1 skip): top is unique but only 2/5, not a strict majority.
    expect(plurality).toEqual({
      kind: 'result',
      outcome: { kind: 'none', reason: 'no-majority' },
    });
  });

  it('everyone tied re-opens the ballot to everyone voting for someone else', () => {
    const first = resolveVoteRound(
      ALIVE5,
      roles,
      null,
      votes([
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 0],
      ]),
    );
    expect(first).toEqual({ kind: 'runoff', candidates: [0, 1, 2, 3, 4] });
    expect(runoffVoters([0, 1, 2, 3, 4], [0, 1, 2, 3, 4])).toEqual([0, 1, 2, 3, 4]);
    expect(ballotForVoter(ALIVE5, [0, 1, 2, 3, 4], 0)).toEqual([1, 2, 3, 4]);
  });

  it('voting out an innocent when 2 players remain marks killerWins', () => {
    const alive = [true, true, true, false, false];
    const roles3: RoleId[] = ['killer', 'civilian', 'civilian', 'civilian', 'civilian'];
    const result = resolveVoteRound(
      alive,
      roles3,
      null,
      votes([
        [0, 1],
        [1, 2],
        [2, 1],
      ]),
    );
    expect(result).toEqual({
      kind: 'result',
      outcome: { kind: 'innocentOut', target: 1, role: 'civilian', killerWins: true },
    });
  });
});
