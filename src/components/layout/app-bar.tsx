import { CircleHelp, Download, LogOut, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import killerMark from '@/assets/killer-mark.png';
import { cn } from '@/lib/utils';

interface AppBarProps {
  /** Opens the Android download sheet. Omitted inside the native app (already installed). */
  onDownload?: () => void;
  onHelp: () => void;
  /** Opens the version & commit info sheet. */
  onInfo: () => void;
  onLeave?: () => void;
  /** Together mode only: toggles spoken turn announcements. */
  soundOn?: boolean;
  onToggleSound?: () => void;
  title?: string;
}

export function AppBar({
  onDownload,
  onHelp,
  onInfo,
  onLeave,
  soundOn = true,
  onToggleSound,
  title = 'One Night',
}: AppBarProps) {
  return (
    <header className="relative z-[2] flex items-center justify-between gap-2 px-4 pb-1.5 pt-4 max-[520px]:pt-[calc(14px+env(safe-area-inset-top))]">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="size-9 flex-none overflow-hidden rounded-xl border border-gold/25 shadow-[0_8px_20px_-8px_oklch(0.55_0.2_25/0.8)]">
          <img src={killerMark} alt="" draggable={false} className="size-full object-cover" />
        </div>
        <span className="truncate text-[16px] font-semibold leading-none tracking-[-0.02em]">
          {title}
        </span>
      </div>
      <div className="flex flex-none items-center gap-1.5">
        {onToggleSound && (
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute turn announcements' : 'Enable turn announcements'}
            title={soundOn ? 'Mute turn announcements' : 'Enable turn announcements'}
            aria-pressed={soundOn}
            data-sound-toggle={soundOn ? 'on' : 'off'}
            className={cn(
              'grid size-8 place-items-center rounded-full border transition-colors',
              soundOn
                ? 'border-gold/40 bg-gold/[0.08] text-gold'
                : 'border-border bg-foreground/[0.03] text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground',
            )}
          >
            {soundOn ? (
              <Volume2 className="size-4" aria-hidden />
            ) : (
              <VolumeX className="size-4" aria-hidden />
            )}
          </button>
        )}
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
        {onDownload && (
          <button
            type="button"
            onClick={onDownload}
            aria-label="Download the Android app"
            title="Get the Android app"
            className="grid size-8 place-items-center rounded-full border border-border bg-foreground/[0.03] text-muted-foreground transition-colors hover:bg-foreground/[0.08] hover:text-foreground"
          >
            <Download className="size-4" aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={onInfo}
          aria-label="Version and commit info"
          title="Version & commit info"
          data-version-info
          className="grid size-8 place-items-center rounded-full border border-gold/30 bg-gold/[0.06] text-gold transition-colors hover:bg-gold/[0.12]"
        >
          <ShieldCheck className="size-4" aria-hidden />
        </button>
      </div>
    </header>
  );
}
