import { MoonStar } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { iosEase, iosPopSpring, iosSheetSpring } from '@/lib/motion';

interface SplashScreenProps {
  /** Called on tap (skip) or when the launch animation has had its time. */
  onDismiss: () => void;
}

/**
 * Launch splash: the placeholder logo springs in over pulsing rings, the
 * wordmark rises underneath, and a slim loader sweeps near the bottom. Tap
 * anywhere to skip. Same launch choreography as One Impostor, recoloured to
 * black / crimson / gold with placeholder artwork.
 */
export function SplashScreen({ onDismiss }: SplashScreenProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      data-splash
      role="presentation"
      onPointerDown={onDismiss}
      className="absolute inset-0 z-50 flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden bg-background"
      initial={{ opacity: 1 }}
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0.18, ease: iosEase } }
          : {
              opacity: 0,
              scale: 1.07,
              filter: 'blur(8px)',
              transition: { duration: 0.45, ease: iosEase },
            }
      }
    >
      {/* Ambient launch glow */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(70% 55% at 50% 36%, oklch(0.5 0.2 25 / 0.36), transparent 70%), radial-gradient(60% 45% at 50% 100%, oklch(0.55 0.13 82 / 0.12), transparent 70%)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      />

      <div className="relative flex flex-col items-center">
        <motion.div
          className="relative mb-7 grid place-items-center"
          initial={{ opacity: 0, scale: 0.62, y: 26, rotate: -5 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
          transition={{ ...iosPopSpring, stiffness: 300, damping: 22, mass: 0.85, delay: 0.08 }}
        >
          {!reduceMotion &&
            [0, 1].map((index) => (
              <motion.span
                key={index}
                aria-hidden="true"
                className="pointer-events-none absolute inset-[-14px] rounded-[40px] border border-primary/45"
                initial={{ opacity: 0, scale: 0.86 }}
                animate={{ opacity: [0, 0.55, 0], scale: [0.9, 1.5, 1.75] }}
                transition={{
                  duration: 2.2,
                  delay: 0.4 + index * 0.7,
                  repeat: Infinity,
                  repeatDelay: 0.2,
                  ease: 'easeOut',
                }}
              />
            ))}

          {/* Placeholder logo tile — swap for real artwork later */}
          <div
            data-splash-logo
            className="relative grid size-[140px] place-items-center rounded-[32px] border border-gold/30 bg-[linear-gradient(145deg,oklch(0.46_0.18_25),oklch(0.16_0.025_25))] shadow-[0_34px_80px_-24px_oklch(0.58_0.21_25/0.85),0_12px_30px_-12px_#000]"
          >
            <MoonStar className="size-16 text-[oklch(0.88_0.14_85)]" aria-hidden />
            <span className="absolute bottom-4 font-mono text-[8px] font-semibold uppercase tracking-[0.18em] text-gold/70">
              Art placeholder
            </span>
          </div>
        </motion.div>

        <motion.h1
          className="text-[34px] font-bold leading-none tracking-[-0.045em]"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...iosSheetSpring, delay: 0.24 }}
        >
          Killer
        </motion.h1>

        <motion.p
          className="mt-3 font-mono text-[10.5px] font-medium uppercase leading-none tracking-[0.22em] text-gold"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...iosSheetSpring, delay: 0.36 }}
        >
          Pass &amp; play party game
        </motion.p>
      </div>

      {/* Slim loader + status near the bottom, like a launch progress indicator */}
      <motion.div
        className="absolute bottom-[calc(56px+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.4 }}
      >
        <span className="block h-[3px] w-28 overflow-hidden rounded-full bg-foreground/10">
          {reduceMotion ? (
            <span className="block h-full w-1/2 rounded-full bg-primary" />
          ) : (
            <motion.span
              className="block h-full w-1/2 rounded-full bg-primary"
              animate={{ x: ['-110%', '210%'] }}
              transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </span>
        <motion.span
          className="font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted-foreground"
          animate={reduceMotion ? undefined : { opacity: [0.45, 0.95, 0.45] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          Shuffling the roles
        </motion.span>
      </motion.div>

      {/* Home-indicator style bar */}
      <span
        aria-hidden="true"
        className="absolute bottom-2.5 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-foreground/25"
      />
    </motion.div>
  );
}
