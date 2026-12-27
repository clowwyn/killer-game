import { Check, Copy, LogOut, Play, Users } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PlayerAvatar } from '@/features/game/player-avatar';
import { StatChip } from '@/features/game/ui';
import { MIN_PLAYERS, type PartyView } from '@/party/protocol';

interface LobbyScreenProps {
  view: PartyView;
  onStartGame: () => void;
  onLeave: () => void;
}

export function LobbyScreen({ view, onStartGame, onLeave }: LobbyScreenProps) {
  const isArbiter = view.transportRole === 'arbiter';
  const isHost = view.isHost;
  const isPlayersMode = view.mode !== 'arbiter';
  const isTogether = view.mode === 'together';
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const missing = Math.max(0, MIN_PLAYERS - view.players.length);

  const copy = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 1500);
    } catch {
      // Clipboard may be unavailable in tests / some webviews.
    }
  };

  return (
    <section
      aria-label="Game lobby"
      data-party-phase="lobby"
      data-party-role={view.transportRole}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-primary">
          <Users className="size-3" aria-hidden />
          Lobby
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          {isHost ? 'Your room is open' : "You're in!"}
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {isHost
            ? isArbiter
              ? 'Share the code. Players join from their own phones.'
              : isTogether
                ? 'Everyone is together — share the code or link. Turn cues play on the host’s phone.'
                : 'You host and play. Share the code or link so others can join.'
            : `Wait for the ${isPlayersMode ? 'host' : 'Arbiter'} to start the game. Need at least 5 players.`}
        </p>
      </div>

      <Card className="w-full text-left">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Game code</CardTitle>
            <StatChip>{view.players.length} joined</StatChip>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div
            data-game-code
            className="rounded-[var(--radius)] border border-border bg-foreground/[0.03] px-4 py-3 text-center font-mono text-[34px] font-bold leading-none tracking-[0.22em] text-foreground"
          >
            {view.code}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="default"
              className="flex-1"
              onClick={() => copy(view.code, 'code')}
            >
              {copied === 'code' ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied === 'code' ? 'Copied' : 'Copy code'}
            </Button>
            {isHost && view.link && (
              <Button
                variant="outline"
                size="default"
                className="flex-1"
                onClick={() => copy(view.link!, 'link')}
              >
                {copied === 'link' ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied === 'link' ? 'Copied' : 'Copy link'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="w-full text-left">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Players</CardTitle>
            <StatChip>min {MIN_PLAYERS}</StatChip>
          </div>
        </CardHeader>
        <CardContent>
          {view.players.length === 0 ? (
            <p className="text-xs leading-snug text-muted-foreground">
              No players yet. Share the code to get started.
            </p>
          ) : (
            <ul aria-label="Players" className="flex list-none flex-col gap-1.5 p-0">
              {view.players.map((name, index) => (
                <li
                  key={`${index}-${name}`}
                  className="flex items-center gap-2.5 rounded-[calc(var(--radius)-3px)] border border-border bg-foreground/[0.02] px-2.5 py-2"
                >
                  <PlayerAvatar name={name} colorIndex={index} size="sm" className="size-7 text-[11px]" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{name}</span>
                  {isPlayersMode && index === 0 && (
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-gold">
                      Host
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        {isHost ? (
          <>
            <p
              role="status"
              className="text-center text-xs font-medium text-muted-foreground"
            >
              {missing > 0
                ? `Waiting for ${missing} more player${missing === 1 ? '' : 's'} (minimum 5)…`
                : 'Everyone is here. Start when the room is ready.'}
            </p>
            <Button size="lg" disabled={missing > 0} onClick={onStartGame}>
              <Play aria-hidden />
              Start game
            </Button>
            <Button
              variant="ghost"
              className="h-[42px] w-full text-[13px]"
              onClick={onLeave}
            >
              <LogOut aria-hidden />
              Close room
            </Button>
          </>
        ) : (
          <>
            <div
              role="status"
              className="rounded-[var(--radius)] border border-border bg-foreground/[0.02] px-4 py-3 text-center text-xs font-medium text-muted-foreground"
            >
              {missing > 0
                ? `Waiting for ${missing} more player${missing === 1 ? '' : 's'}…`
                : `Waiting for the ${isPlayersMode ? 'host' : 'arbiter'} to start the game…`}
            </div>
            <Button
              variant="ghost"
              className="h-[42px] w-full text-[13px]"
              onClick={onLeave}
            >
              <LogOut aria-hidden />
              Leave room
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
