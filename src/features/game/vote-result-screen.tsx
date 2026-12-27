import {
  ArrowLeft,
  HeartPulse,
  Play,
  RefreshCw,
  Shield,
  Skull,
  UserRound,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WaitingPill } from '@/features/game/ui';
import { iosPopSpring } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { ROLE_INFO, type PartyView, type RoleId } from '@/party/protocol';

interface VoteResultScreenProps {
  view: PartyView;
  onStartNextNight: () => void;
  onShowGameOver: () => void;
  onNewGame: () => void;
  onBackToLobby: () => void;
  backLabel?: string;
}

const ROLE_ICON: Record<RoleId, LucideIcon> = {
  killer: Skull,
  doctor: HeartPulse,
  police: Shield,
  civilian: UserRound,
};

const ROLE_TEXT: Record<RoleId, string> = {
  killer: 'text-[oklch(0.68_0.21_22)]',
  doctor: 'text-[oklch(0.79_0.16_150)]',
  police: 'text-[oklch(0.72_0.16_255)]',
  civilian: 'text-[oklch(0.9_0.15_95)]',
};

export function VoteResultScreen({
  view,
  onStartNextNight,
  onShowGameOver,
  onNewGame,
  onBackToLobby,
  backLabel = 'Back to lobby',
}: VoteResultScreenProps) {
  const outcome = view.lastVote;
  if (!outcome) return null;
  const isHost = view.isHost;
  const isTogether = view.mode === 'together';
  const hostLabel = view.mode === 'arbiter' ? 'arbiter' : 'host';

  if (outcome.kind === 'none') {
    return (
      <section
        aria-label="Vote result"
        data-party-phase="voteResult"
        data-party-role={view.transportRole}
        data-vote-outcome="none"
        className="flex flex-[1_0_auto] flex-col gap-3.5"
      >
        <div
          data-vote-message="none"
          className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[calc(var(--radius)+6px)] border border-border bg-[#08080d] px-5 py-9 text-center"
        >
          <div className="grid size-16 place-items-center rounded-[22px] border border-border bg-secondary text-muted-foreground">
            <Vote className="size-8" aria-hidden />
          </div>
          <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em]">
            No one was voted out.
          </h2>
          <p className="text-[13px] leading-snug text-muted-foreground">
            {outcome.reason === 'skipped'
              ? 'The group chose to skip the vote.'
              : 'There was no clear majority.'}
          </p>
          <p className="max-w-[280px] text-xs leading-snug text-muted-foreground">
            Night falls again. The game continues.
          </p>
        </div>
        {isTogether ? (
          <div className="mt-auto pt-3 pb-[env(safe-area-inset-bottom)]">
            <WaitingPill>Next night starts automatically…</WaitingPill>
          </div>
        ) : isHost ? (
          <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
            <Button size="lg" onClick={onStartNextNight}>
              <Play aria-hidden />
              Start next night
            </Button>
          </div>
        ) : (
          <div className="mt-auto pt-3 pb-[env(safe-area-inset-bottom)]">
            <WaitingPill>Waiting for the {hostLabel} to start the next night…</WaitingPill>
          </div>
        )}
      </section>
    );
  }

  if (outcome.kind === 'killerOut') {
    const targetName = view.players[outcome.target] ?? '';
    const isKiller = view.transportRole === 'player' && view.you === outcome.target;
    return (
      <section
        aria-label="Vote result"
        data-party-phase="voteResult"
        data-party-role={view.transportRole}
        data-vote-outcome="killerOut"
        className="flex flex-[1_0_auto] flex-col gap-3.5"
      >
        <div
          data-vote-message="killerOut"
          className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[calc(var(--radius)+6px)] border border-[oklch(0.68_0.21_22/0.5)] bg-[radial-gradient(circle_at_50%_0%,oklch(0.32_0.12_22/0.45),transparent_70%),#050506] px-5 py-9 text-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={iosPopSpring}
            className="grid size-16 place-items-center rounded-[22px] border border-[oklch(0.68_0.21_22/0.45)] bg-[oklch(0.68_0.21_22/0.12)] text-[oklch(0.68_0.21_22)]"
          >
            <Skull className="size-8" aria-hidden />
          </motion.div>
          <h2 className="text-[31px] font-bold leading-[1.04] tracking-[-0.04em] text-[oklch(0.7_0.22_22)]">
            {isKiller ? 'You Lose! You got voted out.' : `${targetName} is the killer.`}
          </h2>
          <div
            data-vote-role="killer"
            className={cn(
              'text-[26px] font-bold leading-none tracking-[-0.03em]',
              ROLE_TEXT.killer,
            )}
          >
            Killer
          </div>
          <p className="text-[13px] font-medium text-muted-foreground">
            {isKiller ? 'You were the Killer.' : 'Innocents win.'}
          </p>
        </div>
        {isHost ? (
          <TerminalActions onNewGame={onNewGame} onBackToLobby={onBackToLobby} backLabel={backLabel} />
        ) : (
          <div className="mt-auto pt-3 pb-[env(safe-area-inset-bottom)]">
            <WaitingPill>Waiting for the {hostLabel}…</WaitingPill>
          </div>
        )}
      </section>
    );
  }

  // Innocent player voted out: reveal their role slowly-but-not-too-slowly.
  const targetName = view.players[outcome.target] ?? '';
  const role = outcome.role;
  const info = ROLE_INFO[role];
  const Icon = ROLE_ICON[role];
  return (
    <section
      aria-label="Vote result"
      data-party-phase="voteResult"
      data-party-role={view.transportRole}
      data-vote-outcome="innocentOut"
      data-vote-role={role}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div
        data-vote-message="innocentOut"
        className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[calc(var(--radius)+6px)] border border-border bg-[#08080d] px-5 py-8 text-center"
      >
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          {targetName} is not the killer
        </h2>
        <motion.div
          data-vote-reveal-role={role}
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...iosPopSpring, delay: 0.35 }}
          className="flex flex-col items-center gap-2 pt-1"
        >
          <Icon className={cn('size-9', ROLE_TEXT[role])} aria-hidden />
          <div
            className={cn(
              'text-[clamp(34px,11vw,44px)] font-bold leading-none tracking-[-0.045em]',
              ROLE_TEXT[role],
            )}
          >
            {info.label}
          </div>
          <p className="max-w-[260px] text-xs leading-snug text-muted-foreground">
            {info.tagline}
          </p>
        </motion.div>
        <p className="text-[12px] text-muted-foreground">
          They are out of the game and now a spectator.
        </p>
      </div>
      {isTogether ? (
        <div className="mt-auto pt-3 pb-[env(safe-area-inset-bottom)]">
          <WaitingPill>
            {outcome.killerWins
              ? 'Final result coming up…'
              : 'Next night starts automatically…'}
          </WaitingPill>
        </div>
      ) : isHost ? (
        outcome.killerWins ? (
          <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
            <Button size="lg" onClick={onShowGameOver}>
              <Play aria-hidden />
              See final result
            </Button>
          </div>
        ) : (
          <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
            <Button size="lg" onClick={onStartNextNight}>
              <Play aria-hidden />
              Start next night
            </Button>
          </div>
        )
      ) : (
        <div className="mt-auto pt-3 pb-[env(safe-area-inset-bottom)]">
          <WaitingPill>
            {outcome.killerWins
              ? 'Waiting for the final result…'
              : `Waiting for the ${hostLabel} to start the next night…`}
          </WaitingPill>
        </div>
      )}
    </section>
  );
}

function TerminalActions({
  onNewGame,
  onBackToLobby,
  backLabel,
}: {
  onNewGame: () => void;
  onBackToLobby: () => void;
  backLabel: string;
}) {
  return (
    <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
      <Card className="w-full text-left">
        <CardHeader>
          <CardTitle>Game over</CardTitle>
        </CardHeader>
        <CardContent className="text-xs leading-snug text-muted-foreground">
          The town caught the Killer. Start fresh with the same room or head back to the
          lobby.
        </CardContent>
      </Card>
      <Button size="lg" onClick={onNewGame}>
        <RefreshCw aria-hidden />
        New game
      </Button>
      <Button variant="ghost" className="h-[42px] w-full text-[13px]" onClick={onBackToLobby}>
        <ArrowLeft aria-hidden />
        {backLabel}
      </Button>
    </div>
  );
}
