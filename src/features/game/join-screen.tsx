import { ArrowLeft, KeyRound, LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  cleanPlayerName,
  isValidPartyCode,
  normalizePartyCode,
  PARTY_CODE_LENGTH,
} from '@/party/protocol';
import { loadPlayerName } from '@/party/useParty';

interface JoinPartyScreenProps {
  initialCode: string;
  error: string | null;
  busy: boolean;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
  onClearError: () => void;
}

/** Full-screen "Join a party" page (same layout as One Impostor). */
export function JoinPartyScreen({
  initialCode,
  error,
  busy,
  onJoin,
  onBack,
  onClearError,
}: JoinPartyScreenProps) {
  const [code, setCode] = useState(() => normalizePartyCode(initialCode));
  const [name, setName] = useState(() => loadPlayerName());
  const canJoin = !busy && isValidPartyCode(code) && cleanPlayerName(name).length > 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canJoin) return;
    onJoin(code, name);
  };

  return (
    <section
      aria-label="Join a party"
      data-screen="join"
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
          <KeyRound className="size-3" aria-hidden />
          Party
        </span>
        <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.045em]">
          Join a party
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          Enter the code and your name.
        </p>
      </div>

      {error && (
        <Alert role="alert" className="w-full text-left">
          {error}
        </Alert>
      )}

      <form className="flex flex-col gap-4" onSubmit={submit}>
        <Card className="w-full text-left">
          <CardContent className="flex flex-col gap-3.5 pt-1">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Party code
              <Input
                id="join-code"
                value={code}
                maxLength={PARTY_CODE_LENGTH}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="ABCDE"
                aria-invalid={code.length > 0 && !isValidPartyCode(code)}
                onChange={(event) => {
                  setCode(normalizePartyCode(event.target.value));
                  onClearError();
                }}
                className="h-[58px] text-center font-mono text-[26px] font-semibold uppercase tracking-[0.28em] placeholder:text-[oklch(0.45_0.015_45)]"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Your name
              <Input
                id="join-name"
                value={name}
                maxLength={20}
                autoComplete="nickname"
                placeholder="e.g. Bea"
                onChange={(event) => {
                  setName(event.target.value);
                  onClearError();
                }}
              />
            </label>
          </CardContent>
        </Card>

        <Button size="lg" type="submit" disabled={!canJoin}>
          <LogIn aria-hidden />
          {busy ? 'Joining party…' : 'Join party'}
        </Button>
      </form>

      <Button
        variant="ghost"
        className="mx-auto h-10 w-auto px-3 text-[12.5px] text-muted-foreground"
        onClick={onBack}
      >
        <ArrowLeft aria-hidden />
        Play on this phone instead
      </Button>
    </section>
  );
}
