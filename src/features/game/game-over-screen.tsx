import { ArrowLeft, MoonStar, RefreshCw, Skull, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { WaitingPill } from '@/features/game/ui';
import { iosPopSpring } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { PartyView } from '@/party/protocol';

interface GameOverScreenProps {
  view: PartyView;
  onNewGame: () => void;
  onBackToLobby: () => void;
  backLabel?: string;
}

export function GameOverScreen({
  view,
  onNewGame,
  onBackToLobby,
  backLabel = 'Back to lobby',
}: GameOverScreenProps) {
  const info = view.gameOver;
  if (!info) return null;
  const killerName = view.players[info.killer] ?? 'The Killer';
  const isArbiter = view.transportRole === 'arbiter';
  const isHost = view.isHost;
  const hostLabel = view.mode === 'players' ? 'host' : 'arbiter';
  const isKiller = view.transportRole === 'player' && view.you === info.killer;

  return (
    <section
      aria-label="Game over"
      data-party-phase="gameOver"
      data-party-role={view.transportRole}
      data-game-over={info.kind}
      data-player-won={isKiller ? 'true' : 'false'}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={iosPopSpring}
        className={cn(
          'flex flex-1 flex-col items-center justify-center gap-3 rounded-[calc(var(--radius)+6px)] border px-5 py-9 text-center',
          isKiller
            ? 'border-[oklch(0.68_0.21_22/0.5)] bg-[radial-gradient(circle_at_50%_0%,oklch(0.32_0.12_22/0.45),transparent_70%),#050506]'
            : 'border-border bg-[#08080d]',
        )}
      >
        <div
          className={cn(
            'grid size-20 place-items-center rounded-[26px] border',
            isKiller
              ? 'border-[oklch(0.68_0.21_22/0.45)] bg-[oklch(0.68_0.21_22/0.12)] text-[oklch(0.7_0.22_22)]'
              : 'border-border bg-secondary text-primary',
          )}
        >
          {isKiller ? <Skull className="size-9" aria-hidden /> : <MoonStar className="size-9" aria-hidden />}
        </div>

        {isArbiter ? (
          <>
            <h2 className="text-[32px] font-semibold leading-[1.04] tracking-[-0.045em]">
              The Killer wins.
            </h2>
            <p className="text-[14px] font-medium text-foreground">
              {killerName} survived to the final two.
            </p>
            <p className="max-w-[280px] text-xs leading-snug text-muted-foreground">
              Only two players remained with the Killer alive — that&apos;s the end of the
              game.
            </p>
          </>
        ) : isKiller ? (
          <>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">
              <Trophy className="size-3.5" aria-hidden />
              You win
            </span>
            <h2 className="text-[34px] font-bold leading-[1.02] tracking-[-0.045em] text-[oklch(0.7_0.22_22)]">
              You Win!
            </h2>
            <p className="text-[14px] font-medium text-foreground">
              The Killer survives.
            </p>
            <p className="max-w-[280px] text-xs leading-snug text-muted-foreground">
              Only two players remain — and you are the last one standing.
            </p>
          </>
        ) : (
          <>
            <span className="inline-flex h-7 items-center rounded-full border border-destructive/40 bg-destructive/10 px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[oklch(0.86_0.11_22)]">
              The Killer wins
            </span>
            <h2 className="text-[32px] font-semibold leading-[1.04] tracking-[-0.045em]">
              The Killer wins.
            </h2>
            <p className="text-[14px] font-medium text-foreground">
              <span className="font-semibold text-[oklch(0.68_0.21_22)]">{killerName}</span>{' '}
              was the Killer.
            </p>
            <p className="max-w-[280px] text-xs leading-snug text-muted-foreground">
              Only two players remained, so the Killer takes the game.
            </p>
          </>
        )}
      </motion.div>

      {isHost ? (
        <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
          <Button size="lg" onClick={onNewGame}>
            <RefreshCw aria-hidden />
            New game
          </Button>
          <Button variant="ghost" className="h-[42px] w-full text-[13px]" onClick={onBackToLobby}>
            <ArrowLeft aria-hidden />
            {backLabel}
          </Button>
        </div>
      ) : (
        <div className="mt-auto pt-3 pb-[env(safe-area-inset-bottom)]">
          <WaitingPill>Waiting for the {hostLabel} to start a new game…</WaitingPill>
        </div>
      )}
    </section>
  );
}
