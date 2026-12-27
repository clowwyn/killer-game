import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import killerMark from '@/assets/killer-mark.png';
import { Button } from '@/components/ui/button';
import { iosEase, iosSheetSpring } from '@/lib/motion';

const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const commitName = typeof __COMMIT_NAME__ !== 'undefined' ? __COMMIT_NAME__ : 'Unknown commit';
const commitHash = typeof __COMMIT_HASH__ !== 'undefined' ? __COMMIT_HASH__ : 'dev';

/** Bottom sheet opened from the app-bar shield: shows app version and commit. */
export function AboutSheet({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previous?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div
      data-about-sheet
      className="absolute inset-0 z-[60] flex touch-none flex-col justify-end overscroll-none"
    >
      <motion.button
        type="button"
        aria-label="Close version info"
        onClick={onClose}
        className="absolute inset-0 cursor-default touch-none bg-black/55 backdrop-blur-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: iosEase }}
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-sheet-title"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={iosSheetSpring}
        className="relative mx-2 mb-2 flex max-h-[calc(100dvh-16px)] touch-pan-y flex-col gap-4 overflow-y-auto overscroll-contain rounded-[28px] border border-border bg-card px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-20px_60px_-20px_#000]"
      >
        <span aria-hidden="true" className="mx-auto h-1 w-9 flex-none rounded-full bg-foreground/20" />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          data-about-close
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-secondary text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>

        <div className="flex items-center gap-3 text-left">
          <div className="size-12 flex-none overflow-hidden rounded-2xl border border-gold/25 shadow-[0_10px_24px_-12px_#000]">
            <img src={killerMark} alt="" draggable={false} className="size-full object-cover" />
          </div>
          <div className="min-w-0 pt-0.5">
            <h2 id="about-sheet-title" className="text-lg font-semibold tracking-[-0.025em]">
              One Night
            </h2>
            <p className="mt-0.5 text-xs leading-[1.45] text-muted-foreground">
              Version &amp; build details
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-foreground/[0.03] px-3.5 py-3 text-left">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Version
            </span>
            <span
              data-app-version
              className="font-mono text-[13px] font-semibold tracking-[-0.01em] text-foreground"
            >
              v{version}
            </span>
          </div>
          <div className="h-px bg-border" />
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Commit
              </span>
              <span
                data-commit-hash
                className="rounded-full border border-gold/30 bg-gold/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-gold"
              >
                {commitHash}
              </span>
            </div>
            <p
              data-commit-name
              className="break-words text-[13px] font-medium leading-snug text-foreground"
            >
              {commitName}
            </p>
          </div>
        </div>

        <Button variant="secondary" size="default" className="w-full" onClick={onClose}>
          Close
        </Button>
      </motion.div>
    </div>
  );
}
