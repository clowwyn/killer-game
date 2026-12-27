import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        'h-11 w-full min-w-0 rounded-[calc(var(--radius)-5px)] border border-input',
        'bg-[oklch(0.11_0.008_25/0.8)] px-[13px] text-sm text-foreground outline-none',
        'transition-[border-color,box-shadow] duration-150',
        'placeholder:text-[oklch(0.52_0.015_45)]',
        'focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none',
        className,
      )}
      {...props}
    />
  );
}
