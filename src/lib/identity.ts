import type { CSSProperties } from 'react';

/** Up to two initials, e.g. "Alex" -> "A", "Bea Cruz" -> "BC". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
}

/** Stable hue (0–359) derived from the player's name. */
export function hueFor(name: string): number {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  }
  return hash;
}

/**
 * Avatar palette, ordered so neighbours in the player list always get colors
 * far apart on the hue wheel. Players cycle through it by list position, which
 * guarantees everyone in the same round looks different.
 */
export const AVATAR_HUES = [
  262, 168, 30, 205, 328, 88, 240, 4, 184, 300, 52, 218,
] as const;

export const AVATAR_COLOR_COUNT = AVATAR_HUES.length;

/** Hue for a player. Prefer the list position; the name hash is a fallback. */
export function avatarHue(index: number | undefined, name: string): number {
  if (typeof index === 'number' && Number.isFinite(index)) {
    const slot = ((Math.trunc(index) % AVATAR_COLOR_COUNT) + AVATAR_COLOR_COUNT) % AVATAR_COLOR_COUNT;
    return AVATAR_HUES[slot] ?? hueFor(name);
  }
  return hueFor(name);
}

/** Deterministic avatar colour so each player keeps the same tint all game. */
export function avatarStyle(name: string, colorIndex?: number): CSSProperties {
  const hue = avatarHue(colorIndex, name);
  return {
    backgroundColor: `oklch(0.46 0.135 ${hue})`,
    color: `oklch(0.96 0.045 ${hue})`,
    boxShadow: `inset 0 0 0 1px oklch(0.86 0.09 ${hue} / 0.28)`,
  };
}
