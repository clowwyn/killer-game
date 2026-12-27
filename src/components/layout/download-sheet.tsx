import { Download, ShieldCheck, Smartphone, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { iosEase, iosSheetSpring } from '@/lib/motion';

interface DownloadSheetProps {
  onClose: () => void;
}

/**
 * Bottom sheet with a blurred backdrop for downloading the Android APK.
 * Opened from the small download button in the app bar (web builds only).
 */
export function DownloadSheet({ onClose }: DownloadSheetProps) {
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

  const apkHref = `${import.meta.env.BASE_URL}downloads/OneNight-android-debug.apk`;

  return (
    <div
      data-download-root
      className="absolute inset-0 z-[60] flex touch-none flex-col justify-end overscroll-none"
    >
      <motion.button
        type="button"
        aria-label="Close download sheet"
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
        aria-labelledby="download-sheet-title"
        data-download-sheet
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
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-secondary text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>

        <div className="flex items-start gap-3 text-left">
          <span className="grid size-11 flex-none place-items-center rounded-2xl border border-border bg-secondary text-primary">
            <Smartphone className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id="download-sheet-title" className="text-lg font-semibold tracking-[-0.025em]">
              Install on your phone
            </h2>
            <p className="mt-1 text-xs leading-[1.45] text-muted-foreground">
              Get One Night as an app. Leave it open in Safari to add it to your Home Screen.
            </p>
          </div>
        </div>

        <a
          href={apkHref}
          download="OneNight-android-debug.apk"
          type="application/vnd.android.package-archive"
          className="inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-[var(--radius)] border border-transparent bg-primary px-4 text-[14.5px] font-medium leading-none tracking-[-0.005em] text-primary-foreground shadow-[inset_0_1px_0_oklch(1_0_0/0.28),0_12px_28px_-12px_oklch(0.62_0.21_25/0.85)] transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Download className="size-4" aria-hidden />
          Download Android APK
        </a>
        <p className="-mt-2 text-center font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          OneNight-android-debug.apk · v1.0
        </p>

        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-foreground/[0.03] px-3 py-2.5 text-left text-[11px] leading-[1.55] text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">Android:</span> download the APK, open it,
            and allow <span className="text-foreground">Install unknown apps</span> for your browser
            or file manager.
          </p>
          <p>
            <span className="font-medium text-foreground">iPhone:</span> open this page in Safari →
            Share → Add to Home Screen. It launches like an app and works offline.
          </p>
          <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-gold">
            <ShieldCheck className="size-3" aria-hidden />
            No account · Offline pass-and-play included
          </p>
        </div>
      </motion.div>
    </div>
  );
}
