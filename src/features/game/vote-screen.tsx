import { Check, Eye, Ghost, SkipForward, Vote } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PlayerAvatar } from '@/features/game/player-avatar';
import { ReadyRow, WaitingPill } from '@/features/game/ui';
import { cn } from '@/lib/utils';
import {
  ballotForVoter,
  SKIP_VOTE,
  votersForVote,
  type PartyView,
} from '@/party/protocol';

interface VoteScreenProps {
  view: PartyView;
  onVote: (target: number) => void;
  onResolve: () => void;
}

export function VoteScreen({ view, onVote, onResolve }: VoteScreenProps) {
  return view.transportRole === 'arbiter' ? (
    <ArbiterVote view={view} onResolve={onResolve} />
  ) : (
    <PlayerVote view={view} onVote={onVote} />
  );
}

function voteCopy(view: PartyView) {
  const isRunoff = view.voteRound > 0 && view.runoffCandidates !== null;
  const aliveIndices = view.alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
  const tiedNames = (view.runoffCandidates ?? [])
    .map((index) => view.players[index] ?? '')
    .filter(Boolean);
  const allTied =
    isRunoff && view.runoffCandidates !== null && view.runoffCandidates.length === aliveIndices.length;
  const voters = votersForVote(view.alive, isRunoff ? view.runoffCandidates : null);
  const allVoted = voters.length > 0 && voters.every((index) => view.voted.includes(index));
  return { isRunoff, aliveIndices, tiedNames, allTied, voters, allVoted };
}

function ArbiterVote({ view, onResolve }: { view: PartyView; onResolve: () => void }) {
  const { isRunoff, aliveIndices, tiedNames, allTied, voters, allVoted } = voteCopy(view);
  const eligible = new Set(voters);

  return (
    <section
      aria-label="Arbiter vote"
      data-party-phase="vote"
      data-party-role="arbiter"
      data-vote-round={view.voteRound}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <Vote className="size-3" aria-hidden />
          {isRunoff ? `Runoff ${view.voteRound}` : 'Discussion & vote'}
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          Who is the Killer?
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {isRunoff
            ? allTied
              ? 'Everyone is tied. Everyone votes again for another player — or skips.'
              : `${tiedNames.join(' & ')} tied. Only the other living players vote again.`
            : 'Let the room discuss. Every living player votes for a suspect — or skips.'}
        </p>
      </div>

      <Card className="w-full text-left">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Waiting for votes</CardTitle>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {voters.filter((index) => view.voted.includes(index)).length}/{voters.length} voted
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <ul aria-label="Alive players" className="flex list-none flex-col gap-1.5 p-0">
            {aliveIndices.map((index) => {
              const name = view.players[index] ?? '';
              const canVote = eligible.has(index);
              const hasVoted = view.voted.includes(index);
              return (
                <li
                  key={`${index}-${name}`}
                  data-voter-row={index}
                  data-voted={hasVoted ? 'true' : 'false'}
                  data-can-vote={canVote ? 'true' : 'false'}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[calc(var(--radius)-3px)] border px-2.5 py-2',
                    hasVoted
                      ? 'border-mint/30 bg-mint/[0.06]'
                      : 'border-border bg-foreground/[0.02]',
                    !canVote && 'opacity-60',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-5 flex-none place-items-center rounded-full border-2',
                      hasVoted
                        ? 'border-mint bg-mint text-[oklch(0.2_0.04_172)]'
                        : 'border-foreground/20 text-transparent',
                    )}
                    aria-hidden="true"
                  >
                    <Check className="size-3" strokeWidth={3.5} />
                  </span>
                  <PlayerAvatar
                    name={name}
                    colorIndex={index}
                    size="sm"
                    className="size-7 text-[11px]"
                  />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{name}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                    {!canVote ? 'Tied · sits out' : hasVoted ? 'Voted' : 'Thinking…'}
                  </span>
                </li>
              );
            })}
          </ul>
          <ReadyRow
            players={view.players}
            ready={view.voted}
            only={voters}
            unitLabel="voted"
            doneTitle="has voted"
            pendingTitle="is still deciding"
          />
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        {!allVoted && <WaitingPill>Waiting for everyone to vote…</WaitingPill>}
        <Button size="lg" disabled={!allVoted} onClick={onResolve}>
          <Eye aria-hidden />
          Continue
        </Button>
      </div>
    </section>
  );
}

function PlayerVote({ view, onVote }: { view: PartyView; onVote: (target: number) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const { isRunoff, tiedNames, allTied, voters, allVoted } = voteCopy(view);
  const isAlive = view.you >= 0 && view.alive[view.you];
  const tiedOut =
    isRunoff &&
    view.runoffCandidates !== null &&
    view.runoffCandidates.includes(view.you) &&
    !allTied;
  const eligible = isAlive && !tiedOut;
  const alreadyVoted = view.voted.includes(view.you);
  const ballot = eligible
    ? ballotForVoter(view.alive, isRunoff ? view.runoffCandidates : null, view.you)
    : [];
  const myVote = view.yourVote;
  const myVoteName =
    myVote === SKIP_VOTE ? 'Skip' : myVote !== null ? (view.players[myVote] ?? '') : '';

  return (
    <section
      aria-label="Vote"
      data-party-phase="vote"
      data-party-role="player"
      data-vote-round={view.voteRound}
      data-player-alive={isAlive ? 'true' : 'false'}
      data-runoff={isRunoff ? 'true' : 'false'}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <Vote className="size-3" aria-hidden />
          {isRunoff ? `Runoff ${view.voteRound}` : 'Discussion & vote'}
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          Who is the Killer?
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {!isAlive
            ? 'You are out of the game. Watch the living players decide.'
            : tiedOut
              ? `${tiedNames.join(' & ')} tied. You sit this vote out while the others decide.`
              : !alreadyVoted
                ? isRunoff
                  ? allTied
                    ? 'Everyone is tied. Vote for another living player, or skip.'
                    : `Tie between ${tiedNames.join(' & ')} — pick who gets voted out, or skip.`
                  : 'Talk it out. Vote for who you think is the Killer, or skip.'
                : 'Your vote is locked in.'}
        </p>
      </div>

      {!isAlive ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-5 text-center">
            <Ghost className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-[15px] font-semibold">You are dead — spectating.</p>
            <p className="max-w-[260px] text-xs leading-snug text-muted-foreground">
              You can&apos;t vote anymore, but your side still wins or loses with the
              town.
            </p>
          </CardContent>
        </Card>
      ) : tiedOut ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="icon-chip">
                <Vote className="size-4" aria-hidden />
              </span>
              Tied for the vote
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            <p className="text-xs leading-snug text-muted-foreground">
              You are one of the tied candidates this runoff, so you don&apos;t vote.
            </p>
            <ul className="flex list-none flex-wrap gap-2 p-0" aria-label="Tied candidates">
              {view.runoffCandidates!.map((index) => {
                const name = view.players[index] ?? '';
                return (
                  <li
                    key={index}
                    className="flex items-center gap-2 rounded-full border border-border bg-foreground/[0.03] py-1 pr-3 pl-1"
                  >
                    <PlayerAvatar name={name} colorIndex={index} size="sm" className="size-6 text-[10px]" />
                    <span className="text-[12.5px] font-medium">{name}</span>
                    {index === view.you && (
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-primary">
                        You
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ) : alreadyVoted ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-4 text-center">
            <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Your vote
            </span>
            <div className="flex items-center gap-3">
              {myVote === SKIP_VOTE ? (
                <span className="grid size-11 place-items-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <SkipForward className="size-5" aria-hidden />
                </span>
              ) : (
                <PlayerAvatar name={myVoteName} colorIndex={myVote ?? 0} size="md" />
              )}
              <span className="break-words text-[24px] font-semibold leading-tight tracking-[-0.03em]">
                {myVoteName}
              </span>
            </div>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-mint/30 bg-mint/15 px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-mint">
              <Check className="size-3.5" aria-hidden />
              Locked in
            </span>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="icon-chip">
                <Vote className="size-4" aria-hidden />
              </span>
              {isRunoff ? 'Pick a tied player' : 'Pick a suspect'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <ul
              aria-label="Vote for a player"
              className="flex list-none flex-col gap-1.5 p-0"
            >
              {ballot.map((index) => {
                const name = view.players[index] ?? '';
                const isSelected = selected === index;
                return (
                  <li key={`${index}-${name}`}>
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
                          'grid size-[18px] flex-none place-items-center rounded-full border-[1.5px] transition-colors',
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
      )}

      <div className="mt-auto flex flex-col gap-2.5 pt-3 pb-[env(safe-area-inset-bottom)]">
        {eligible && !alreadyVoted ? (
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
        ) : (
          <>
            <ReadyRow
              players={view.players}
              ready={view.voted}
              only={voters}
              unitLabel="voted"
              doneTitle="has voted"
              pendingTitle="is still deciding"
            />
            {allVoted ? (
              <WaitingPill>
                {view.mode !== 'arbiter'
                  ? 'Resolving the vote…'
                  : 'Waiting for the arbiter to continue…'}
              </WaitingPill>
            ) : (
              <WaitingPill>Waiting for the other votes…</WaitingPill>
            )}
          </>
        )}
      </div>
    </section>
  );
}
