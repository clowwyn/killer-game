import type { Transition, Variants } from 'motion/react';

/**
 * iOS-style motion primitives, shared by every animated surface.
 * UIKit motion is spring-driven: quick response, soft settle, almost no bounce.
 */

/** Snappy spring for controls and small elements moving into place. */
export const iosSpring: Transition = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 };

/** Softer spring for larger surfaces (screens, cards, sheets). */
export const iosSheetSpring: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 34,
  mass: 0.95,
};

/** Slightly bouncier spring for playful reveals (chips, list rows, result cards). */
export const iosPopSpring: Transition = { type: 'spring', stiffness: 520, damping: 28, mass: 0.7 };

/** UIKit's standard sheet / navigation timing curve: fast start, gentle settle. */
export const iosEase: [number, number, number, number] = [0.32, 0.72, 0, 1];
export const iosTween: Transition = { duration: 0.24, ease: iosEase };

/**
 * Navigation-style screen transition.
 * `custom` is the direction: 1 pushes forward (slides in from the right),
 * -1 pops back (slides in from the left).
 */
export const screenVariants: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 34 : -34,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: iosSheetSpring,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -24 : 24,
    scale: 0.985,
    transition: { duration: 0.16, ease: iosEase },
  }),
};
