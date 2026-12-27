import { Check, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { PlayerAvatar } from '@/features/game/player-avatar';
import { cn } from '@/lib/utils';

export function WaitingPill({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex w-full items-center justify-center gap-2 rounded-[var(--radius)] border border-border bg-foreground/[0.02] px-4 py-3 text-xs font-medium text-muted-foreground"
    >
      <Loader2 className="size-3.5 flex-none text-primary motion-safe:animate-spin" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

/**
 * Check-validation row: coloured avatars with check badges once done.
 * Used for role confirmations and to show who has voted.
 */
export function ReadyRow({
  players,
  ready,
  only,
  unitLabel = 'ready',
  doneTitle = 'has seen their role',
  pendingTitle = 'is still looking',
}: {
  players: string[];
  ready: number[];
  only?: number[];
  unitLabel?: string;
  doneTitle?: string;
  pendingTitle?: string;
}) {
  const indices = only ?? players.map((_, index) => index);
  const readyCount = indices.filter((index) => ready.includes(index)).length;
  return (
    <div
      data-check-row
      className="flex w-full items-center gap-2 rounded-[var(--radius)] border border-border bg-foreground/[0.02] px-3 py-2"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {indices.map((index) => {
          const name = players[index] ?? '';
          const isReady = ready.includes(index);
          return (
            <span
              key={`${index}-${name}`}
              className={cn('relative', !isReady && 'opacity-35 grayscale')}
              title={`${name} ${isReady ? doneTitle : pendingTitle}`}
              data-ready={isReady ? 'true' : 'false'}
            >
              <PlayerAvatar
                name={name}
                colorIndex={index}
                size="sm"
                className="size-6 text-[10px]"
              />
              {isReady && (
                <span className="absolute -bottom-0.5 -right-0.5 grid size-3 place-items-center rounded-full bg-mint text-[oklch(0.2_0.04_172)] ring-2 ring-background">
                  <Check className="size-2" strokeWidth={3.5} aria-hidden />
                </span>
              )}
            </span>
          );
        })}
      </div>
      <span className="flex-none font-mono text-[10px] font-medium uppercase leading-none tracking-[0.1em] text-muted-foreground">
        {readyCount}/{indices.length} {unitLabel}
      </span>
    </div>
  );
}

export function StatChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-border bg-foreground/[0.03] px-2.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-muted-foreground',
        className,
      )}
    >
      {children}
    </span>
  );
}
