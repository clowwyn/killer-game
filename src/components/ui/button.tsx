import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * shadcn/ui style button with the ReUI "luma/maia" feel: rounded corners,
 * one primary action per screen, ghost utilities for secondary actions.
 */
export const buttonVariants = cva(
  [
    'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap',
    'rounded-[calc(var(--radius)-5px)] border border-transparent text-[13.5px] font-medium leading-none tracking-[-0.005em]',
    'transition-[background-color,border-color,color,transform,opacity,box-shadow] duration-150',
    'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[inset_0_1px_0_oklch(1_0_0/0.28),0_12px_28px_-12px_oklch(0.62_0.21_25/0.85)] hover:bg-primary/90',
        secondary: 'border-border bg-secondary text-secondary-foreground hover:bg-accent',
        ghost: 'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
        outline:
          'border-input bg-foreground/[0.02] text-foreground hover:bg-foreground/[0.07]',
      },
      size: {
        default: 'h-11 px-4',
        sm: 'h-[34px] rounded-[calc(var(--radius)-8px)] px-2 text-xs',
        lg: 'h-[50px] w-full rounded-[var(--radius)] text-[14.5px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
