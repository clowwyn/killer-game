import type { LucideIcon } from 'lucide-react';
import type { RoleId } from '@/party/protocol';
import { cn } from '@/lib/utils';

export const ROLE_TEXT: Record<RoleId, string> = {
  killer: 'text-[oklch(0.68_0.21_22)]',
  doctor: 'text-[oklch(0.79_0.16_150)]',
  police: 'text-[oklch(0.72_0.16_255)]',
  civilian: 'text-[oklch(0.9_0.15_95)]',
};

export const ROLE_BORDER: Record<RoleId, string> = {
  killer: 'border-[oklch(0.68_0.21_22/0.45)] bg-[oklch(0.68_0.21_22/0.1)]',
  doctor: 'border-[oklch(0.79_0.16_150/0.42)] bg-[oklch(0.79_0.16_150/0.1)]',
  police: 'border-[oklch(0.72_0.16_255/0.45)] bg-[oklch(0.72_0.16_255/0.1)]',
  civilian: 'border-[oklch(0.9_0.15_95/0.4)] bg-[oklch(0.9_0.15_95/0.09)]',
};

export const ROLE_DOT: Record<RoleId, string> = {
  killer: 'bg-[oklch(0.68_0.21_22)]',
  doctor: 'bg-[oklch(0.79_0.16_150)]',
  police: 'bg-[oklch(0.72_0.16_255)]',
  civilian: 'bg-[oklch(0.9_0.15_95)]',
};

/** Dashed placeholder for future artwork (no images are bundled yet). */
export function ArtPlaceholder({
  icon: Icon,
  label = 'Art placeholder',
  className,
}: {
  icon: LucideIcon;
  label?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-[calc(var(--radius)+4px)] border border-dashed border-border bg-[linear-gradient(135deg,oklch(0.28_0.06_25/0.55),oklch(0.16_0.02_25/0.85))] px-4 py-5 text-center',
        className,
      )}
    >
      <span className="grid size-12 place-items-center rounded-2xl border border-foreground/10 bg-foreground/[0.04] text-primary">
        <Icon className="size-6" />
      </span>
      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
        {label}
      </span>
    </div>
  );
}
