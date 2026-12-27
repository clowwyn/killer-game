import { Crown, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { iosEase, iosSheetSpring } from '@/lib/motion';
import type { PartyMode } from '@/party/protocol';
import { loadPlayerName } from '@/party/useParty';

interface HostSheetProps {
  mode: PartyMode;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (mode: PartyMode, name: string) => void;
  onDirty: () => void;
}

const MODE_COPY: Record<
  PartyMode,
  { description: string; needsName: boolean }
> = {
  arbiter: {
    description:
      "Create a party, then share the code. You'll run the room as Arbiter — not a player.",
    needsName: false,
  },
  players: {
    description: 'Create a party, then share the code. Web and app players can both join.',
    needsName: true,
  },
  together: {
    description:
      'Create a party, then share the code. Everyone plays together on their own phone — turn cues play on yours.',
    needsName: true,
  },
};

/** Bottom sheet that asks the host for their name and creates a party. */
export function HostSheet({
  mode,
  busy,
  error,
  onClose,
  onCreate,
  onDirty,
}: HostSheetProps) {
  const copy = MODE_COPY[mode];
  const [name, setName] = useState(() => loadPlayerName());
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (copy.needsName) {
      inputRef.current?.focus({ preventScroll: true });
    } else {
      closeRef.current?.focus({ preventScroll: true });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previous?.focus({ preventScroll: true });
    };
  }, [copy.needsName, onClose]);

  const submit = () => {
    if (busy) return;
    if (copy.needsName && !name.trim()) return;
    onCreate(mode, copy.needsName ? name : '');
  };

  return (
    <div
      data-host-sheet-root
      className="absolute inset-0 z-[60] flex touch-none flex-col justify-end overscroll-none"
    >
      <motion.button
        type="button"
        aria-label="Close host a party"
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
        aria-labelledby="host-sheet-title"
        data-host-sheet
        data-host-mode={mode}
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
          <span className="grid size-11 flex-none place-items-center rounded-2xl border border-border bg-secondary text-gold">
            <Crown className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id="host-sheet-title" className="text-lg font-semibold tracking-[-0.025em]">
              Host a party
            </h2>
            <p className="mt-1 text-xs leading-[1.45] text-muted-foreground">{copy.description}</p>
          </div>
        </div>

        {copy.needsName && (
          <div className="flex flex-col gap-2">
            <label htmlFor="host-name" className="text-xs font-medium text-muted-foreground">
              Your name
            </label>
            <Input
              ref={inputRef}
              id="host-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) onDirty();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  submit();
                }
              }}
              maxLength={20}
              placeholder="Your name"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="go"
            />
          </div>
        )}

        {error && <Alert role="alert">{error}</Alert>}

        <Button
          size="lg"
          disabled={busy || (copy.needsName && !name.trim())}
          onClick={submit}
        >
          {busy ? (
            <>
              <Loader2 className="motion-safe:animate-spin" aria-hidden />
              Creating party…
            </>
          ) : (
            <>
              <Crown aria-hidden />
              Create party
            </>
          )}
        </Button>
      </motion.div>
    </div>
  );
}
