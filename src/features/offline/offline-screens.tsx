import {
  Check,
  ChevronsUp,
  HeartPulse,
  MoonStar,
  Shield,
  Skull,
  SkipForward,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PlayerAvatar } from '@/features/game/player-avatar';
import { RoleCard } from '@/features/game/role-card';
import { cn } from '@/lib/utils';
import {
  ballotForVoter,
  SKIP_VOTE,
  type NightStep,
  type RoleId,
} from '@/party/protocol';
import { offlineNightCandidates, type OfflineState } from '@/offline/useOfflineGame';

const NIGHT_META: Record<
  Exclude<NightStep, 'done'>,
  {
    label: string;
    icon: LucideIcon;
    tone: string;
    confirm: string;
    question: string;
  }
> = {
  killer: {
    label: 'Killer',
    icon: Skull,
    tone: 'text-[oklch(0.68_0.21_22)] border-[oklch(0.68_0.21_22/0.45)] bg-[oklch(0.68_0.21_22/0.1)]',
    confirm: 'Confirm target',
    question: 'Who do you want to eliminate tonight?',
  },
  doctor: {
    label: 'Doctor',
    icon: HeartPulse,
    tone: 'text-[oklch(0.79_0.16_150)] border-[oklch(0.79_0.16_150/0.42)] bg-[oklch(0.79_0.16_150/0.1)]',
    confirm: 'Confirm revive guess',
    question: 'Who do you think the Killer chose? You can choose yourself.',
  },
  police: {
    label: 'Police',
    icon: Shield,
    tone: 'text-[oklch(0.72_0.16_255)] border-[oklch(0.72_0.16_255/0.45)] bg-[oklch(0.72_0.16_255/0.1)]',
    confirm: 'Confirm accusation',
    question: 'Who do you think is the Killer? (Only counts if the Killer did not target you.)',
  },
};

export function OfflineRolesScreen({
  state,
  onDone,
}: {
  state: OfflineState;
  onDone: () => void;
}) {
  const playerIndex = state.roleOrder[state.roleTurn] ?? 0;
  const name = state.players[playerIndex] ?? '';
  const role: RoleId | undefined = state.roles[playerIndex];
  const [peeks, setPeeks] = useState(0);

  useEffect(() => {
    setPeeks(0);
  }, [playerIndex, state.roleTurn]);

  if (!role) return null;
  const locked = peeks >= 2;
  const isLast = state.roleTurn >= state.roleOrder.length - 1;

  return (
    <section
      aria-label="Pass the phone — role"
      data-offline-phase="roles"
      data-current-player={name}
      data-current-role={role}
      className="flex flex-[1_0_auto] flex-col items-center gap-3 text-center"
    >
      <div className="flex flex-col items-center gap-1.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <ChevronsUp className="size-3" aria-hidden />
          Pass the phone
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          Pass to {name}
        </h2>
        <p className="max-w-[300px] text-[13px] leading-snug text-muted-foreground">
          Keep the screen to yourself. Swipe the door up to peek at your role — two looks
          max.
        </p>
      </div>

      <RoleCard
        role={role}
        peeks={peeks}
        locked={locked}
        onPeek={() => {
          if (locked) return;
          setPeeks((current) => Math.min(2, current + 1));
        }}
      />

      <div className="mt-auto flex w-full flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        {peeks === 0 && (
          <p className="text-center text-[11px] font-medium text-muted-foreground">
            Swipe up on the card to reveal your role.
          </p>
        )}
        <Button size="lg" disabled={peeks === 0} onClick={onDone}>
          <Check aria-hidden />
          {isLast ? "I'm ready — start night" : "I'm ready — pass on"}
        </Button>
      </div>
    </section>
  );
}

export function OfflineNightScreen({
  state,
  onReadyUp,
  onChoose,
}: {
  state: OfflineState;
  onReadyUp: () => void;
  onChoose: (target: number) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const step = state.nightStep;
  useEffect(() => {
    setSelected(null);
  }, [step, state.round]);

  if (step === 'done') return null;
  const meta = NIGHT_META[step];
  const Icon = meta.icon;

  if (!state.nightReady) {
    return (
      <section
        aria-label="Pass the phone — night"
        data-offline-phase="night"
        data-offline-night-step={step}
        data-night-ready="false"
        className="flex flex-[1_0_auto] flex-col items-center justify-center gap-4 text-center"
      >
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <MoonStar className="size-3" aria-hidden />
          Night {state.round}
        </span>
        <div
          className={cn(
            'grid size-20 place-items-center rounded-[26px] border shadow-[0_18px_36px_-16px_#000]',
            meta.tone,
          )}
        >
          <Icon className="size-9" aria-hidden />
        </div>
        <div className="flex flex-col gap-2 px-3">
          <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em]">
            Pass the phone to the {meta.label}
          </h2>
          <p className="max-w-[300px] text-[13px] leading-snug text-muted-foreground">
            Everyone else, close your eyes. Hand the phone only to the {meta.label}.
          </p>
        </div>
        <Button size="lg" className="mt-2" onClick={onReadyUp}>
          {meta.label}, I&apos;m ready
        </Button>
      </section>
    );
  }

  const candidates = offlineNightCandidates(state);
  return (
    <section
      aria-label={`${meta.label} night action`}
      data-offline-phase="night"
      data-offline-night-step={step}
      data-night-ready="true"
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span
          className={cn(
            'inline-flex h-6 w-fit items-center gap-1.5 rounded-full border px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em]',
            meta.tone,
          )}
        >
          <Icon className="size-3" aria-hidden />
          {meta.label} · Night {state.round}
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          {meta.label} wakes
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">{meta.question}</p>
      </div>

      <Card className="w-full text-left">
        <CardHeader>
          <CardTitle>Pick a player</CardTitle>
        </CardHeader>
        <CardContent>
          <ul aria-label="Choose a player" className="flex list-none flex-col gap-1.5 p-0">
            {candidates.map((index) => {
              const name = state.players[index] ?? '';
              const isSelected = selected === index;
              return (
                <li key={`${index}-${name}`}>
                  <button
                    type="button"
                    data-night-target={index}
                    aria-pressed={isSelected}
                    onClick={() => setSelected(index)}
                    className={cn(
                      'flex min-h-[48px] w-full items-center gap-2.5 rounded-[calc(var(--radius)-2px)] border px-2.5 py-2 text-left transition-colors duration-150',
                      isSelected
                        ? 'border-primary/70 bg-primary/15'
                        : 'border-border bg-foreground/[0.02] hover:bg-foreground/[0.05]',
                    )}
                  >
                    <PlayerAvatar
                      name={name}
                      colorIndex={index}
                      size="sm"
                      className="size-8 text-[11px]"
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                      {name}
                    </span>
                    <span
                      className={cn(
                        'grid size-[18px] flex-none place-items-center rounded-full border-[1.5px]',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-foreground/20 text-transparent',
                      )}
                    >
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        <Button
          size="lg"
          disabled={selected === null}
          onClick={() => {
            if (selected !== null) onChoose(selected);
          }}
        >
          <Check aria-hidden />
          {meta.confirm}
        </Button>
      </div>
    </section>
  );
}

export function OfflineVoteScreen({
  state,
  onVote,
}: {
  state: OfflineState;
  onVote: (target: number) => void;
}) {
  const voter = state.voterQueue[state.voterPos];
  const name = voter !== undefined ? (state.players[voter] ?? '') : '';
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const isRunoff = state.voteRound > 0 && state.runoffCandidates !== null;

  useEffect(() => {
    setReady(false);
    setSelected(null);
  }, [voter, state.voterPos, state.voteRound, state.round]);

  if (voter === undefined) return null;

  if (!ready) {
    return (
      <section
        aria-label="Pass the phone — vote"
        data-offline-phase="vote"
        data-offline-vote-ready="false"
        data-voter-name={name}
        data-vote-round={state.voteRound}
        className="flex flex-[1_0_auto] flex-col items-center justify-center gap-4 text-center"
      >
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <Vote className="size-3" aria-hidden />
          {isRunoff ? `Runoff ${state.voteRound}` : 'Vote'} · Round {state.round}
        </span>
        <div className="grid size-20 place-items-center rounded-[26px] border border-border bg-secondary text-primary shadow-[0_18px_36px_-16px_#000]">
          <Vote className="size-9" aria-hidden />
        </div>
        <div className="flex flex-col gap-2 px-3">
          <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em]">
            Pass the phone to {name}
          </h2>
          <p className="max-w-[300px] text-[13px] leading-snug text-muted-foreground">
            Everyone else, look away. {name} casts their vote in secret.
          </p>
        </div>
        <Button size="lg" className="mt-2" onClick={() => setReady(true)}>
          {name}, I&apos;m ready
        </Button>
      </section>
    );
  }

  const candidates = isRunoff && state.runoffCandidates
    ? ballotForVoter(state.alive, state.runoffCandidates, voter)
    : ballotForVoter(state.alive, null, voter);
  const tiedNames = (state.runoffCandidates ?? [])
    .map((index) => state.players[index] ?? '')
    .filter(Boolean);
  const aliveCount = state.alive.filter(Boolean).length;
  const allTied =
    isRunoff &&
    state.runoffCandidates !== null &&
    state.runoffCandidates.length === aliveCount;

  return (
    <section
      aria-label="Vote"
      data-offline-phase="vote"
      data-offline-vote-ready="true"
      data-voter-name={name}
      data-vote-round={state.voteRound}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <Vote className="size-3" aria-hidden />
          {isRunoff ? `Runoff ${state.voteRound}` : 'Discussion & vote'} · {name}
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          Who is the Killer?
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {isRunoff
            ? allTied
              ? 'Everyone is tied. Vote for another living player, or skip.'
              : `Tie between ${tiedNames.join(' & ')} — pick who gets voted out, or skip.`
            : 'Vote for who you think is the Killer, or skip.'}
        </p>
      </div>

      <Card className="w-full text-left">
        <CardHeader>
          <CardTitle>{isRunoff ? 'Pick a tied player' : 'Pick a suspect'}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <ul aria-label="Vote for a player" className="flex list-none flex-col gap-1.5 p-0">
            {candidates.map((index) => {
              const candidateName = state.players[index] ?? '';
              const isSelected = selected === index;
              return (
                <li key={`${index}-${candidateName}`}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelected(index)}
                    className={cn(
                      'flex min-h-[48px] w-full items-center gap-2.5 rounded-[calc(var(--radius)-2px)] border px-2.5 py-2 text-left transition-colors duration-150',
                      isSelected
                        ? 'border-primary/70 bg-primary/15'
                        : 'border-border bg-foreground/[0.02] hover:bg-foreground/[0.05]',
                    )}
                  >
                    <PlayerAvatar
                      name={candidateName}
                      colorIndex={index}
                      size="sm"
                      className="size-8 text-[11px]"
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                      {candidateName}
                    </span>
                    <span
                      className={cn(
                        'grid size-[18px] flex-none place-items-center rounded-full border-[1.5px]',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-foreground/20 text-transparent',
                      )}
                    >
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            data-vote-skip
            aria-pressed={selected === SKIP_VOTE}
            onClick={() => setSelected(SKIP_VOTE)}
            className={cn(
              'flex min-h-[46px] w-full items-center gap-2.5 rounded-[calc(var(--radius)-2px)] border border-dashed px-2.5 py-2 text-left transition-colors duration-150',
              selected === SKIP_VOTE
                ? 'border-primary/70 bg-primary/15'
                : 'border-border bg-foreground/[0.015] hover:bg-foreground/[0.05]',
            )}
          >
            <span
              className={cn(
                'grid size-8 flex-none place-items-center rounded-full border',
                selected === SKIP_VOTE
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-secondary text-muted-foreground',
              )}
            >
              <SkipForward className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-[13px] font-medium">
              Skip vote
              <span className="block text-[10.5px] font-normal text-muted-foreground">
                Not enough evidence — nobody gets voted out
              </span>
            </span>
            <span
              className={cn(
                'grid size-[18px] flex-none place-items-center rounded-full border-[1.5px]',
                selected === SKIP_VOTE
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-foreground/20 text-transparent',
              )}
            >
              <Check className="size-3" strokeWidth={3} aria-hidden />
            </span>
          </button>
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        <Button
          size="lg"
          disabled={selected === null}
          onClick={() => {
            if (selected !== null) onVote(selected);
          }}
        >
          <Vote aria-hidden />
          Submit vote
        </Button>
      </div>
    </section>
  );
}
