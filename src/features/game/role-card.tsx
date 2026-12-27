import { ChevronsUp, EyeOff, Lock, RefreshCw, type LucideIcon } from 'lucide-react';
import { HeartPulse, Shield, Skull, UserRound } from 'lucide-react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { iosEase, iosSheetSpring, iosSpring } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { ROLE_INFO, type RoleId } from '@/party/protocol';

const OPEN_THRESHOLD_RATIO = 0.7;

const ROLE_ICON: Record<RoleId, LucideIcon> = {
  killer: Skull,
  doctor: HeartPulse,
  police: Shield,
  civilian: UserRound,
};

type Phase = 'idle' | 'peeking' | 'locking';

interface DragState {
  pointerId: number;
  startY: number;
  doorHeight: number;
}

interface RoleCardProps {
  role: RoleId;
  /** Number of completed swipe peeks (0..2). */
  peeks: number;
  /** Locked once the player confirms their role (or used both peeks). */
  locked: boolean;
  onPeek: () => void;
}

/**
 * Sliding-door role card (two peeks max). Drag/swipe the door up to reveal
 * your role; releasing lets it fall shut. After the second peek the card locks.
 * Keyboard: focus and press Enter / Space / ArrowUp to open, then again to close.
 */
export function RoleCard({ role, peeks, locked, onPeek }: RoleCardProps) {
  const reduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const doorY = useMotionValue(0);
  const drag = useRef<DragState | null>(null);
  const phase = useRef<Phase>('idle');
  const [armed, setArmed] = useState(false);

  const info = ROLE_INFO[role];
  const Icon = ROLE_ICON[role];
  const face = locked ? 'locked' : peeks === 0 ? 'ready' : 'again';
  const showContentToAssistiveTech = locked || peeks > 0;

  const closeAndCommit = () => {
    phase.current = 'locking';
    setArmed(false);
    const finish = () => {
      phase.current = 'idle';
      onPeek();
    };
    if (reduceMotion) {
      doorY.set(0);
      finish();
      return;
    }
    animate(doorY, 0, {
      type: 'spring',
      stiffness: 420,
      damping: 42,
      mass: 0.9,
      onComplete: finish,
    });
  };

  const closeDoor = () => {
    setArmed(false);
    animate(doorY, 0, iosSpring);
  };

  const settleDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    if (cancelled) {
      closeDoor();
      return;
    }
    const openedFarEnough = doorY.get() <= -state.doorHeight * OPEN_THRESHOLD_RATIO;
    if (openedFarEnough) closeAndCommit();
    else closeDoor();
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (locked || phase.current !== 'idle') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const doorHeight = containerRef.current?.getBoundingClientRect().height ?? 0;
    if (doorHeight <= 0) return;
    doorY.stop();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    drag.current = { pointerId: event.pointerId, startY: event.clientY, doorHeight };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - state.startY;
    const y = Math.min(0, Math.max(-state.doorHeight, deltaY));
    doorY.set(y);
    setArmed(y <= -state.doorHeight * OPEN_THRESHOLD_RATIO);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (locked) return;
    const doorHeight = containerRef.current?.getBoundingClientRect().height ?? 0;
    if (doorHeight <= 0) return;
    const isOpenKey = event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowUp';
    const isCloseKey =
      event.key === 'Enter' ||
      event.key === ' ' ||
      event.key === 'Escape' ||
      event.key === 'ArrowDown';
    if (phase.current === 'idle' && isOpenKey) {
      event.preventDefault();
      phase.current = 'peeking';
      setArmed(true);
      if (reduceMotion) doorY.set(-doorHeight);
      else animate(doorY, -doorHeight, { type: 'spring', stiffness: 360, damping: 38, mass: 0.9 });
      return;
    }
    if (phase.current === 'peeking' && isCloseKey) {
      event.preventDefault();
      closeAndCommit();
    }
  };

  const label = locked
    ? `Role locked — ${info.label}`
    : peeks === 0
      ? 'Swipe up to reveal your role'
      : 'Peek 1 of 2 done — swipe up for one last look at your role';

  return (
    <div
      ref={containerRef}
      data-state={locked ? 'revealed' : 'hidden'}
      data-peeks={peeks}
      data-role={locked ? role : undefined}
      role={locked ? 'group' : 'button'}
      tabIndex={locked ? -1 : 0}
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => settleDrag(event, false)}
      onPointerCancel={(event) => settleDrag(event, true)}
      onKeyDown={handleKeyDown}
      className="relative mt-[14px] w-full select-none overflow-hidden rounded-[calc(var(--radius)+10px)] border border-border"
    >
      <div
        data-layer="content"
        aria-hidden={!showContentToAssistiveTech}
        inert={!showContentToAssistiveTech}
        data-role={role}
        className="secret-card flex min-h-[330px] w-full flex-col items-center justify-center gap-2 px-5 py-[22px] text-center"
      >
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-foreground/[0.04] px-3 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-muted-foreground">
          Your role
        </span>
        <div
          className={cn(
            'my-1.5 flex flex-col items-center gap-1',
            role === 'killer' && 'text-[oklch(0.68_0.21_22)]',
            role === 'doctor' && 'text-[oklch(0.79_0.16_150)]',
            role === 'police' && 'text-[oklch(0.72_0.16_255)]',
            role === 'civilian' && 'text-[oklch(0.9_0.15_95)]',
          )}
        >
          <Icon className="size-8" aria-hidden />
          <div className="break-words text-[clamp(32px,10vw,42px)] font-bold leading-none tracking-[-0.04em]">
            {info.label}
          </div>
        </div>
        <p className="text-[13px] font-medium text-foreground">{info.tagline}</p>
        <p className="max-w-[280px] text-xs leading-[1.5] text-muted-foreground">
          {info.instruction}
        </p>
        <div
          aria-hidden="true"
          className="mt-2 flex h-14 w-full max-w-[220px] items-center justify-center rounded-xl border border-dashed border-border bg-foreground/[0.02] font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground/70"
        >
          Role art placeholder
        </div>
      </div>

      <motion.div
        data-layer="door"
        style={{ y: doorY }}
        className={cn(
          'secret-card absolute inset-0 z-10',
          locked ? 'cursor-default' : 'cursor-grab touch-none active:cursor-grabbing',
        )}
      >
        <AnimatePresence initial={false}>
          {locked ? (
            <motion.div
              key="locked"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14, transition: { duration: 0.16, ease: iosEase } }}
              transition={iosSheetSpring}
              className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-4 py-[22px] text-center"
            >
              <span className="mb-2 grid size-[54px] place-items-center rounded-[17px] border border-border bg-secondary text-muted-foreground shadow-[0_8px_20px_-10px_#000]">
                <EyeOff className="size-6" aria-hidden />
              </span>
              <span className="text-lg font-semibold tracking-[-0.02em]">Got it?</span>
              <span className="max-w-[240px] text-xs leading-[1.45] text-muted-foreground">
                Role hidden again
              </span>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-foreground/[0.04] px-3 py-1.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.14em] text-muted-foreground">
                <Lock className="size-3" aria-hidden />
                Locked
              </span>
            </motion.div>
          ) : (
            <motion.div
              key={face}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14, transition: { duration: 0.16, ease: iosEase } }}
              transition={iosSheetSpring}
              className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-4 py-[22px] text-center"
            >
              <span className="mb-2 grid size-[54px] place-items-center rounded-[17px] border border-border bg-secondary text-muted-foreground shadow-[0_8px_20px_-10px_#000]">
                {face === 'ready' ? (
                  <Lock className="size-6" aria-hidden />
                ) : (
                  <RefreshCw className="size-6" aria-hidden />
                )}
              </span>
              <span className="text-lg font-semibold tracking-[-0.02em]">
                {face === 'ready' ? 'Ready?' : 'Peek again?'}
              </span>
              <span className="max-w-[240px] text-xs leading-[1.45] text-muted-foreground">
                {face === 'ready'
                  ? 'Swipe up to reveal your role'
                  : 'One more swipe if you need it'}
              </span>
              <span
                className={cn(
                  'mt-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.14em] transition-colors duration-200',
                  armed
                    ? 'border-primary/60 bg-primary/15 text-foreground'
                    : 'border-border bg-foreground/[0.04] text-muted-foreground',
                )}
              >
                <motion.span
                  className="inline-flex"
                  animate={armed ? { y: -2, scale: 1.1 } : { y: [0, -4, 0], scale: 1 }}
                  transition={
                    armed ? iosSpring : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }
                  }
                >
                  <ChevronsUp className="size-3.5 text-primary" aria-hidden />
                </motion.span>
                {armed
                  ? 'Release when done'
                  : face === 'ready'
                    ? 'Swipe up · 1 of 2'
                    : 'Swipe up · 2 of 2'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
