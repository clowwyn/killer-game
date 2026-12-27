import { ArrowLeft, Eye, HeartPulse, MoonStar, Play, RefreshCw, Skull, Sunrise } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WaitingPill } from '@/features/game/ui';
import { iosPopSpring } from '@/lib/motion';
import type { NightOutcome, PartyView } from '@/party/protocol';
import { cn } from '@/lib/utils';

interface NightResultScreenProps {
  view: PartyView;
  onContinueToVote: () => void;
  onShowGameOver: () => void;
  onNewGame: () => void;
  onBackToLobby: () => void;
  backLabel?: string;
}

export function NightResultScreen({
  view,
  onContinueToVote,
  onShowGameOver,
  onNewGame,
  onBackToLobby,
  backLabel = 'Back to lobby',
}: NightResultScreenProps) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setAwake(true), 1000);
    return () => window.clearTimeout(timer);
  }, []);

  const outcome = view.lastNight;
  if (!outcome) return null;
  const isHost = view.isHost;
  const isTogether = view.mode === 'together';
  const hostLabel = view.mode === 'arbiter' ? 'arbiter' : 'host';
  const terminal = outcome.kind === 'policeCaught' || outcome.kind === 'killerDied';
  const killerWins = outcome.kind === 'died' && outcome.killerWins;

  if (!awake) {
    return (
      <section
        aria-label="Wake up"
        data-party-phase="nightResult"
        data-party-role={view.transportRole}
        data-night-outcome={outcome.kind}
        data-night-awake="false"
        className="flex flex-[1_0_auto] flex-col items-center justify-center gap-4 text-center"
      >
        <div className="grid size-20 place-items-center rounded-[26px] border border-gold/35 bg-gold/10 text-gold shadow-[0_18px_36px_-16px_#000]">
          <Sunrise className="size-9 animate-pulse" aria-hidden />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-[32px] font-semibold leading-[1.05] tracking-[-0.045em]">
            Wake up.
          </h2>
          <p className="text-[13px] text-muted-foreground">The night is over.</p>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Night verdict"
      data-party-phase="nightResult"
      data-party-role={view.transportRole}
      data-night-outcome={outcome.kind}
      data-night-awake="true"
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <OutcomeBody view={view} outcome={outcome} />
      {isTogether ? (
        terminal ? (
          isHost ? (
            <ArbiterNightResultActions
              outcome={outcome}
              onContinueToVote={onContinueToVote}
              onShowGameOver={onShowGameOver}
              onNewGame={onNewGame}
              onBackToLobby={onBackToLobby}
              backLabel={backLabel}
            />
          ) : (
            <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
              <WaitingPill>Waiting for the host…</WaitingPill>
            </div>
          )
        ) : (
          <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
            <WaitingPill>
              {killerWins
                ? 'Final result coming up…'
                : 'Discussion and voting start automatically…'}
            </WaitingPill>
          </div>
        )
      ) : isHost ? (
        <ArbiterNightResultActions
          outcome={outcome}
          onContinueToVote={onContinueToVote}
          onShowGameOver={onShowGameOver}
          onNewGame={onNewGame}
          onBackToLobby={onBackToLobby}
          backLabel={backLabel}
        />
      ) : (
        <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
          {outcome.kind === 'saved' ||
          (outcome.kind === 'died' && !outcome.killerWins) ? (
            <WaitingPill>Waiting for the {hostLabel} to continue to discussion…</WaitingPill>
          ) : null}
        </div>
      )}
    </section>
  );
}

function OutcomeBody({ view, outcome }: { view: PartyView; outcome: NightOutcome }) {
  if (outcome.kind === 'saved') {
    const victimName = view.players[outcome.victim] ?? '';
    return (
      <div
        data-night-message="saved"
        className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center"
      >
        <div className="grid size-18 place-items-center rounded-[24px] border border-[oklch(0.79_0.16_150/0.4)] bg-[oklch(0.79_0.16_150/0.1)] text-[oklch(0.79_0.16_150)]">
          <HeartPulse className="size-8" aria-hidden />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em]">
            No one died this round.
          </h2>
          <p className="text-[14px] font-medium text-[oklch(0.79_0.16_150)]">
            Doctor revived {victimName}.
          </p>
        </div>
        <p className="max-w-[290px] text-xs leading-snug text-muted-foreground">
          The town wakes with everyone still in the game.
        </p>
      </div>
    );
  }

  if (outcome.kind === 'died') {
    const victimName = view.players[outcome.victim] ?? '';
    const isVictim = view.transportRole === 'player' && view.you === outcome.victim;
    return (
      <motion.div
        data-night-message={isVictim ? 'you-died' : 'died'}
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={iosPopSpring}
        className={cn(
          'flex flex-1 flex-col items-center justify-center gap-3 rounded-[calc(var(--radius)+6px)] border border-[oklch(0.68_0.21_22/0.55)] bg-[#050506] px-5 py-8 text-center shadow-[0_24px_50px_-26px_#000]',
        )}
      >
        <Skull className="size-10 text-[oklch(0.68_0.21_22)]" aria-hidden />
        {isVictim ? (
          <>
            <h2 className="text-[32px] font-bold leading-[1.02] tracking-[-0.04em] text-[oklch(0.7_0.22_22)]">
              You died!
            </h2>
            <p className="text-[13px] font-medium text-[oklch(0.86_0.11_22)]">
              You are now a spectator.
            </p>
            <p className="max-w-[270px] text-xs leading-snug text-muted-foreground">
              Stay quiet and watch the rest of the game unfold. You still win if the
              town wins.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-[32px] font-bold leading-[1.02] tracking-[-0.04em] text-[oklch(0.7_0.22_22)]">
              {victimName} is dead.
            </h2>
            <p className="text-[13px] font-medium text-[oklch(0.86_0.11_22)]">
              The Killer struck in the night.
            </p>
            <p className="max-w-[270px] text-xs leading-snug text-muted-foreground">
              {victimName} is out of the game and now a spectator.
            </p>
          </>
        )}
      </motion.div>
    );
  }

  if (outcome.kind === 'policeCaught') {
    const killerName = view.players[outcome.killer] ?? '';
    const isKiller = view.transportRole === 'player' && view.you === outcome.killer;
    return (
      <div
        data-night-message={isKiller ? 'killer-caught-self' : 'police-caught'}
        className="flex flex-1 flex-col items-center justify-center gap-4 rounded-[calc(var(--radius)+6px)] border border-[oklch(0.72_0.16_255/0.45)] bg-[radial-gradient(circle_at_50%_0%,oklch(0.35_0.12_255/0.35),transparent_70%),#08080d] px-5 py-8 text-center"
      >
        <div className="grid size-18 place-items-center rounded-[24px] border border-[oklch(0.72_0.16_255/0.45)] bg-[oklch(0.72_0.16_255/0.12)] text-[oklch(0.72_0.16_255)]">
          <Eye className="size-8" aria-hidden />
        </div>
        <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em] text-[oklch(0.8_0.14_255)]">
          {isKiller ? 'You got Caught by the police!' : `Killer ${killerName} caught by the police!`}
        </h2>
        <p className="text-[13px] font-medium text-muted-foreground">
          {isKiller ? 'You lose.' : 'Innocents win.'}
        </p>
        {outcome.savedVictim !== undefined && (
          <p className="max-w-[280px] text-xs leading-snug text-muted-foreground">
            No one else was hurt.
          </p>
        )}
      </div>
    );
  }

  // Fallback: the Killer somehow died at night.
  const killerName = view.players[outcome.killer] ?? '';
  const isKiller = view.transportRole === 'player' && view.you === outcome.killer;
  return (
    <div
      data-night-message={isKiller ? 'killer-died-self' : 'killer-died'}
      className="flex flex-1 flex-col items-center justify-center gap-4 px-5 py-8 text-center"
    >
      <Skull className="size-10 text-[oklch(0.68_0.21_22)]" aria-hidden />
      <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em]">
        {isKiller ? 'The Killer is dead.' : `${killerName} was the Killer.`}
      </h2>
      <p className="text-[13px] text-muted-foreground">
        {isKiller ? 'You lose. Innocents win.' : 'Innocents win.'}
      </p>
    </div>
  );
}

function ArbiterNightResultActions({
  outcome,
  onContinueToVote,
  onShowGameOver,
  onNewGame,
  onBackToLobby,
  backLabel,
}: {
  outcome: NightOutcome;
  onContinueToVote: () => void;
  onShowGameOver: () => void;
  onNewGame: () => void;
  onBackToLobby: () => void;
  backLabel: string;
}) {
  const terminal = outcome.kind === 'policeCaught' || outcome.kind === 'killerDied';
  const killerWins = outcome.kind === 'died' && outcome.killerWins;

  return (
    <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
      {terminal ? (
        <>
          <Button size="lg" onClick={onNewGame}>
            <RefreshCw aria-hidden />
            New game
          </Button>
          <Button variant="ghost" className="h-[42px] w-full text-[13px]" onClick={onBackToLobby}>
            <ArrowLeft aria-hidden />
            {backLabel}
          </Button>
        </>
      ) : killerWins ? (
        <Button size="lg" onClick={onShowGameOver}>
          <Play aria-hidden />
          See final result
        </Button>
      ) : (
        <>
          <Card className="w-full text-left">
            <CardHeader>
              <CardTitle>
                <span className="icon-chip">
                  <MoonStar className="size-4" aria-hidden />
                </span>
                Next
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-snug text-muted-foreground">
              Once everyone has seen the verdict, move the room to discussion and voting.
            </CardContent>
          </Card>
          <Button size="lg" onClick={onContinueToVote}>
            <Play aria-hidden />
            Continue to discussion
          </Button>
        </>
      )}
    </div>
  );
}
