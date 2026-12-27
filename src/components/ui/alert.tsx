import { CircleAlert } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Inline status alert (used for setup validation messages). */
export function Alert({ className, children, ...props }: ComponentProps<'div'>) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-2 rounded-[calc(var(--radius)-2px)] border border-destructive/45',
        'bg-[color-mix(in_oklab,var(--destructive)_16%,var(--background))] px-3 py-2.5',
        'text-xs leading-[1.45] text-[oklch(0.88_0.08_22)]',
        className,
      )}
      {...props}
    >
      <CircleAlert className="mt-0.5 size-[15px] flex-none" aria-hidden />
      <span>{children}</span>
    </div>
  );
}
