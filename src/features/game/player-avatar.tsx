import { avatarStyle, initials } from '@/lib/identity';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: 'size-[22px] text-[10px]',
  md: 'size-11 text-[15px]',
  lg: 'size-[58px] text-[19px]',
} as const;

interface PlayerAvatarProps {
  name: string;
  /** Position in the player list — picks a distinct colour per player. */
  colorIndex?: number;
  size?: keyof typeof SIZES;
  className?: string;
}

/** Initial in a circle, tinted deterministically from list position (or name). */
export function PlayerAvatar({ name, colorIndex, size = 'md', className }: PlayerAvatarProps) {
  return (
    <span
      aria-hidden="true"
      style={avatarStyle(name, colorIndex)}
      className={cn(
        'grid flex-none place-items-center rounded-full border border-foreground/10 font-mono font-semibold leading-none',
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
