import { CircleHelp, LogOut, MoonStar, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AppBarProps {
  onHelp: () => void;
  onLeave?: () => void;
  title?: string;
}

export function AppBar({ onHelp, onLeave, title = 'Killer' }: AppBarProps) {
  return (
    <header className="relative z-[2] flex items-center justify-between gap-2 px-4 pb-1.5 pt-4 max-[520px]:pt-[calc(14px+env(safe-area-inset-top))]">
      <div className="flex min-w-0 items-center gap-2.5">
        <div
          aria-hidden="true"
          className="grid size-9 flex-none place-items-center rounded-xl border border-gold/25 bg-[linear-gradient(140deg,oklch(0.42_0.15_25),oklch(0.18_0.025_25))] text-[oklch(0.88_0.14_85)] shadow-[0_8px_20px_-8px_oklch(0.55_0.2_25/0.8)]"
        >
          <MoonStar className="size-[18px]" />
        </div>
        <span className="truncate text-[16px] font-semibold leading-none tracking-[-0.02em]">
          {title}
        </span>
      </div>
      <div className="flex flex-none items-center gap-1.5">
        <button
          type="button"
          onClick={onHelp}
          aria-label="How to play"
          title="How to play"
          className="grid size-8 place-items-center rounded-full border border-border bg-foreground/[0.03] text-muted-foreground transition-colors hover:bg-foreground/[0.08] hover:text-foreground"
        >
          <CircleHelp className="size-4" aria-hidden />
        </button>
        {onLeave && (
          <button
            type="button"
            onClick={onLeave}
            aria-label="Leave game"
            title="Leave game"
            data-party-leave
            className={cn(
              'grid size-8 place-items-center rounded-full border border-border bg-foreground/[0.03] text-muted-foreground transition-colors',
              'hover:border-destructive/40 hover:bg-destructive/10 hover:text-[oklch(0.86_0.11_22)]',
            )}
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        )}
        <span
          role="img"
          aria-label="Works offline"
          title="Works offline"
          className="grid size-8 place-items-center rounded-full border border-gold/30 bg-gold/[0.06] text-gold"
        >
          <ShieldCheck className="size-4" aria-hidden />
        </span>
      </div>
    </header>
  );
}
