import {
  ArrowLeft,
  ArrowRight,
  Crown,
  HeartPulse,
  KeyRound,
  Play,
  Plus,
  Shield,
  Skull,
  UserRound,
  Users,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PlayerAvatar } from '@/features/game/player-avatar';
import { cn } from '@/lib/utils';
import { MIN_PLAYERS, ROLE_INFO } from '@/party/protocol';
import { loadPlayerName } from '@/party/useParty';

interface HomeScreenProps {
  players: string[];
  error: string | null;
  busy: boolean;
  onAddPlayer: (name: string) => void;
  onRemovePlayer: (index: number) => void;
  onClearError: () => void;
  onStartGame: () => void;
  onHost: () => void;
  onHostPlayers: (hostName: string) => void;
  onHostTogether: (hostName: string) => void;
  onJoinClick: () => void;
}

const LEGEND = [
  { role: 'killer' as const, icon: Skull, color: 'text-[oklch(0.68_0.21_22)]' },
  { role: 'doctor' as const, icon: HeartPulse, color: 'text-[oklch(0.79_0.16_150)]' },
  { role: 'police' as const, icon: Shield, color: 'text-[oklch(0.72_0.16_255)]' },
  { role: 'civilian' as const, icon: UserRound, color: 'text-[oklch(0.9_0.15_95)]' },
];

export function HomeScreen({
  players,
  error,
  busy,
  onAddPlayer,
  onRemovePlayer,
  onClearError,
  onStartGame,
  onHost,
  onHostPlayers,
  onHostTogether,
  onJoinClick,
}: HomeScreenProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [hostName, setHostName] = useState(() => loadPlayerName());
  const enough = players.length >= MIN_PLAYERS;

  const add = (event?: FormEvent) => {
    event?.preventDefault();
    if (!name.trim()) {
      onAddPlayer('');
      return;
    }
    onAddPlayer(name);
    setName('');
  };

  if (step === 2) {
    return (
      <section
        aria-label="Ready to play"
        data-screen="ready"
        className="flex flex-[1_0_auto] flex-col gap-3.5"
      >
        <ProgressDots step={2} />
        <div className="flex flex-col gap-2 px-0.5">
          <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.045em]">
            Ready to play
          </h2>
          <p className="text-[13px] leading-snug text-muted-foreground">
            One phone, passed around. Every player peeks at their role in secret.
          </p>
        </div>

        <Card className="w-full text-left">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>
                <span className="icon-chip">
                  <Users className="size-4" aria-hidden />
                </span>
                {players.length} players
              </CardTitle>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-border bg-foreground/[0.04] px-1.5 font-mono text-[10px] font-semibold text-muted-foreground">
                min {MIN_PLAYERS}
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <ul aria-label="Players" className="flex list-none flex-col gap-1.5 p-0">
              {players.map((player, index) => (
                <li
                  key={`${index}-${player}`}
                  className="flex items-center gap-2.5 rounded-[calc(var(--radius)-3px)] border border-border bg-foreground/[0.02] px-2.5 py-2"
                >
                  <PlayerAvatar name={player} colorIndex={index} size="sm" className="size-7 text-[11px]" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{player}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="w-full text-left">
          <CardHeader>
            <CardTitle>Roles in this game</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex list-none flex-col gap-2 p-0">
              {LEGEND.map(({ role, icon: Icon, color }) => (
                <li key={role} className="flex items-start gap-2.5">
                  <Icon className={`mt-0.5 size-4 flex-none ${color}`} aria-hidden />
                  <div className="min-w-0">
                    <span className={`text-[13px] font-semibold ${color}`}>
                      {ROLE_INFO[role].label}
                    </span>
                    <p className="text-[11.5px] leading-snug text-muted-foreground">
                      {ROLE_INFO[role].instruction}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="mt-auto flex flex-col gap-2 pt-4 pb-[env(safe-area-inset-bottom)]">
          <Button size="lg" disabled={!enough} onClick={onStartGame}>
            <Play aria-hidden />
            Start game
          </Button>
          <Button
            variant="ghost"
            className="h-[42px] w-full text-[13px]"
            onClick={() => setStep(1)}
          >
            <ArrowLeft aria-hidden />
            Back to players
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Killer setup"
      data-screen="home"
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <ProgressDots step={1} />
      <div className="flex flex-col gap-1.5 px-0.5">
        <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.045em]">
          Who&apos;s playing?
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          Add at least 5 players, then proceed.
        </p>
      </div>

      {error && (
        <Alert className="w-full text-left" role="alert">
          {error}
        </Alert>
      )}

      <Card className="w-full text-left">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>
              <span className="icon-chip">
                <Users className="size-4" aria-hidden />
              </span>
              Players
            </CardTitle>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-border bg-foreground/[0.04] px-1.5 font-mono text-[10px] font-semibold text-muted-foreground">
              {players.length}
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <form className="flex items-center gap-2" onSubmit={add}>
            <Input
              id="setup-player-name"
              value={name}
              maxLength={20}
              autoComplete="off"
              placeholder="Player name"
              onChange={(event) => {
                setName(event.target.value);
                onClearError();
              }}
            />
            <button
              type="submit"
              aria-label="Add player"
              className="grid size-11 flex-none place-items-center rounded-[calc(var(--radius)-5px)] border border-border bg-secondary text-foreground transition-colors hover:bg-accent"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </form>
          {players.length > 0 && (
            <ul aria-label="Players" className="flex list-none flex-col gap-1.5 p-0">
              {players.map((player, index) => (
                <li
                  key={`${index}-${player}`}
                  className="flex items-center gap-2.5 rounded-[calc(var(--radius)-3px)] border border-border bg-foreground/[0.02] px-2.5 py-2"
                >
                  <PlayerAvatar name={player} colorIndex={index} size="sm" className="size-7 text-[11px]" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{player}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${player}`}
                    onClick={() => onRemovePlayer(index)}
                    className="grid size-7 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="w-full text-left">
        <CardHeader>
          <CardTitle>
            <span className="icon-chip">
              <Wifi className="size-4" aria-hidden />
            </span>
            Play with other devices
          </CardTitle>
          <CardDescription>
            Everyone uses their own phone. Host as Arbiter runs the room. Host &amp; Play
            (Online) gives you a role too. Play Together (in-person) adds turn audio and
            auto-advance.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <Input
            id="setup-host-name"
            value={hostName}
            maxLength={20}
            autoComplete="off"
            placeholder="Your name (to host & play)"
            onChange={(event) => {
              setHostName(event.target.value);
              onClearError();
            }}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="default"
              className="h-11 min-w-0 gap-1 px-1.5 text-[10.5px]"
              disabled={busy}
              onClick={() => {
                onClearError();
                onHostTogether(hostName);
              }}
            >
              <Volume2 aria-hidden />
              <span className="truncate">{busy ? 'Openingâ€¦' : 'Play Together (in-person)'}</span>
            </Button>
            <Button
              variant="outline"
              size="default"
              className="h-11 min-w-0 gap-1 px-1.5 text-[10.5px]"
              disabled={busy}
              onClick={() => {
                onClearError();
                onHostPlayers(hostName);
              }}
            >
              <Crown aria-hidden />
              <span className="truncate">{busy ? 'Openingâ€¦' : 'Host & Play (Online)'}</span>
            </Button>
            <Button
              variant="outline"
              size="default"
              className="h-11 min-w-0 gap-1 px-1.5 text-[10.5px]"
              disabled={busy}
              onClick={() => {
                onClearError();
                onHost();
              }}
            >
              <Crown aria-hidden />
              <span className="truncate">{busy ? 'Openingâ€¦' : 'Host as Arbiter'}</span>
            </Button>
            <Button
              variant="outline"
              size="default"
              className="h-11 min-w-0 gap-1 px-1.5 text-[10.5px]"
              disabled={busy}
              onClick={() => {
                onClearError();
                onJoinClick();
              }}
            >
              <KeyRound aria-hidden />
              <span className="truncate">Join with code</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="mt-auto pt-4 pb-[env(safe-area-inset-bottom)]">
        <Button
          size="lg"
          disabled={!enough}
          onClick={() => {
            onClearError();
            setStep(2);
          }}
        >
          Proceed
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}

function ProgressDots({ step }: { step: 1 | 2 }) {
  return (
    <div className="flex items-center gap-1.5 px-0.5 pt-1" aria-hidden="true">
      <span
        className={cn(
          'h-1.5 rounded-full transition-all',
          step === 1 ? 'w-5 bg-primary' : 'w-1.5 bg-foreground/20',
        )}
      />
      <span
        className={cn(
          'h-1.5 rounded-full transition-all',
          step === 2 ? 'w-5 bg-primary' : 'w-1.5 bg-foreground/20',
        )}
      />
    </div>
  );
}
