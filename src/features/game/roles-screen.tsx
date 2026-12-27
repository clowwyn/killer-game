import { Check, Eye, Play } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RoleCard } from '@/features/game/role-card';
import { ReadyRow, WaitingPill } from '@/features/game/ui';
import { ROLE_INFO, type PartyView } from '@/party/protocol';

interface RolesScreenProps {
  view: PartyView;
  onReady: () => void;
  onContinue: () => void;
}

export function RolesScreen({ view, onReady, onContinue }: RolesScreenProps) {
  return view.transportRole === 'arbiter' ? (
    <ArbiterRoles view={view} onContinue={onContinue} />
  ) : (
    <PlayerRoles view={view} onReady={onReady} onContinue={onContinue} />
  );
}

function ArbiterRoles({ view, onContinue }: { view: PartyView; onContinue: () => void }) {
  const allReady =
    view.players.length > 0 && view.players.every((_, index) => view.ready.includes(index));

  return (
    <section
      aria-label="Roles assigned"
      data-party-phase="roles"
      data-party-role="arbiter"
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-primary">
          <Eye className="size-3" aria-hidden />
          Role check
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          Roles are in
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          Each player peeks at their role in private. Watch the check marks — then
          send everyone to sleep.
        </p>
      </div>

      <Card className="w-full text-left">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Role confirmations</CardTitle>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {view.ready.length}/{view.players.length} ready
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <ul aria-label="Players" className="flex list-none flex-col gap-1.5 p-0">
            {view.players.map((name, index) => {
              const ready = view.ready.includes(index);
              return (
                <li
                  key={`${index}-${name}`}
                  className="flex items-center gap-2.5 rounded-[calc(var(--radius)-3px)] border border-border bg-foreground/[0.02] px-2.5 py-2"
                >
                  <span
                    className={
                      ready
                        ? 'grid size-5 flex-none place-items-center rounded-full bg-mint text-[oklch(0.2_0.04_172)]'
                        : 'size-5 flex-none rounded-full border-2 border-foreground/20'
                    }
                    aria-hidden="true"
                  >
                    {ready && <Check className="size-3" strokeWidth={3.5} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{name}</span>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">
                    {ready ? 'Ready' : 'Looking'}
                  </span>
                </li>
              );
            })}
          </ul>
          <ReadyRow
            players={view.players}
            ready={view.ready}
            unitLabel="ready"
            doneTitle="has seen their role"
            pendingTitle="is still looking"
          />
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        {!allReady && <WaitingPill>Waiting for everyone to see their role…</WaitingPill>}
        <Button size="lg" disabled={!allReady} onClick={onContinue}>
          <Play aria-hidden />
          Continue to night {view.round}
        </Button>
      </div>
    </section>
  );
}

function PlayerRoles({
  view,
  onReady,
  onContinue,
}: {
  view: PartyView;
  onReady: () => void;
  onContinue: () => void;
}) {
  const [peeks, setPeeks] = useState(0);
  const ready = view.ready.includes(view.you);
  const allReady =
    view.players.length > 0 && view.players.every((_, index) => view.ready.includes(index));
  const role = view.role;
  if (!role) return null;
  const locked = ready || peeks >= 2;
  const info = ROLE_INFO[role];
  const hostLabel = view.mode === 'arbiter' ? 'arbiter' : 'host';

  return (
    <section
      aria-label="Your role"
      data-party-phase="roles"
      data-party-role="player"
      className="flex flex-[1_0_auto] flex-col items-center gap-3 text-center"
    >
      <div className="flex flex-col items-center gap-1.5 pt-1">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Keep it secret
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          Your role
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {ready
            ? "You're ready."
            : peeks === 0
              ? 'Swipe the door up to peek. You get two looks.'
              : peeks === 1
                ? 'One more peek left — or lock it in when ready.'
                : 'That was your last peek. Lock it in when ready.'}
        </p>
      </div>

      <RoleCard
        role={role}
        peeks={peeks}
        locked={locked}
        onPeek={() => {
          if (locked) return;
          setPeeks((current) => Math.min(2, current + 1));
        }}
      />

      <div className="mt-auto flex w-full flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        {!ready ? (
          <>
            {peeks === 0 && (
              <p className="text-center text-[11px] font-medium text-muted-foreground">
                Swipe up on the card to reveal {info.label.toLowerCase()}.
              </p>
            )}
            <Button size="lg" disabled={peeks === 0} onClick={onReady}>
              <Check aria-hidden />
              Got it — I&apos;m ready
            </Button>
          </>
        ) : view.mode === 'players' && view.isHost && allReady ? (
          <Button size="lg" onClick={onContinue}>
            <Play aria-hidden />
            Start night {view.round}
          </Button>
        ) : (
          <WaitingPill>
            {view.mode === 'together' && allReady
              ? 'Everyone is ready — night starting…'
              : view.mode !== 'arbiter' && !allReady
                ? 'Waiting for everyone to see their role…'
                : `Waiting for the ${hostLabel} to start night ${view.round}…`}
          </WaitingPill>
        )}
      </div>
    </section>
  );
}
