import {
  Check,
  Ghost,
  HeartPulse,
  MoonStar,
  Play,
  Shield,
  Skull,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PlayerAvatar } from '@/features/game/player-avatar';
import { WaitingPill } from '@/features/game/ui';
import { cn } from '@/lib/utils';
import {
  nightActionCandidates,
  type NightStep,
  type PartyView,
  type RoleId,
} from '@/party/protocol';

interface NightScreenProps {
  view: PartyView;
  onSubmit: (step: Exclude<NightStep, 'done'>, target: number) => void;
  onAct: (target: number) => void;
  onComplete: () => void;
}

export function NightScreen({ view, onSubmit, onAct, onComplete }: NightScreenProps) {
  if (view.transportRole === 'arbiter') {
    return <ArbiterNight view={view} onSubmit={onSubmit} onComplete={onComplete} />;
  }
  if (
    view.mode !== 'arbiter' &&
    view.canAct &&
    view.nightStep &&
    view.nightStep !== 'done'
  ) {
    return <PlayerNightAction view={view} step={view.nightStep} onAct={onAct} />;
  }
  return <PlayerNightSleep view={view} />;
}

function PlayerNightSleep({ view }: { view: PartyView }) {
  const alive = view.you >= 0 && view.alive[view.you];
  const civilian = alive && view.role === 'civilian';
  const heading = !alive ? 'Spectating' : civilian ? 'Asleep' : 'Goodnight.';
  const text = !alive
    ? 'You are dead. The night goes on without you — stay quiet until morning.'
    : civilian
      ? view.mode !== 'arbiter'
        ? 'You are a Civilian. You have no night action — stay asleep until morning.'
        : 'You have no night action. Stay asleep and wait for the Arbiter to wake everyone.'
      : view.mode !== 'arbiter'
        ? 'Keep your eyes closed. Your phone will wake you when it is your turn to act.'
        : 'Close your eyes. Stay on this screen and wait for the Arbiter to wake everyone.';

  return (
    <section
      aria-label={alive ? 'Night' : 'Spectator'}
      data-party-phase="night"
      data-party-role="player"
      data-player-alive={alive ? 'true' : 'false'}
      data-can-act="false"
      data-night-step="asleep"
      className="flex flex-[1_0_auto] flex-col items-center justify-center gap-4 text-center"
    >
      <div className="grid size-20 place-items-center rounded-[26px] border border-border bg-[radial-gradient(circle_at_30%_20%,oklch(0.34_0.12_25/0.55),oklch(0.15_0.02_25/0.9))] text-primary shadow-[0_18px_36px_-16px_#000]">
        {alive ? <MoonStar className="size-9" aria-hidden /> : <Ghost className="size-9" aria-hidden />}
      </div>
      <div className="flex flex-col gap-2 px-4">
        <h2 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.04em]">{heading}</h2>
        <p className="max-w-[310px] text-[13px] leading-snug text-muted-foreground">{text}</p>
      </div>
      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-foreground/[0.02] px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        <Sparkles className="size-3" aria-hidden />
        Night {view.round}
      </div>
    </section>
  );
}

const PLAYER_NIGHT_META: Record<
  Exclude<NightStep, 'done'>,
  {
    label: string;
    title: string;
    question: string;
    help: string;
    confirm: string;
    icon: LucideIcon;
    tone: string;
  }
> = {
  killer: {
    label: 'Killer',
    title: 'Killer wakes',
    question: 'Who do you want to eliminate tonight?',
    help: 'Choose one living player. They die at dawn unless the Doctor revives them.',
    confirm: 'Confirm kill',
    icon: Skull,
    tone: 'text-[oklch(0.68_0.21_22)] border-[oklch(0.68_0.21_22/0.45)] bg-[oklch(0.68_0.21_22/0.1)]',
  },
  doctor: {
    label: 'Doctor',
    title: 'Doctor wakes',
    question: 'Who do you want to revive tonight?',
    help: 'Guess who the Killer chose. You can choose yourself — if the Killer targeted you, you will be revived.',
    confirm: 'Confirm revive',
    icon: HeartPulse,
    tone: 'text-[oklch(0.79_0.16_150)] border-[oklch(0.79_0.16_150/0.42)] bg-[oklch(0.79_0.16_150/0.1)]',
  },
  police: {
    label: 'Police',
    title: 'Police wakes',
    question: 'Who do you want to catch tonight?',
    help: 'Guess the Killer. If you name them, the town wins immediately — unless the Killer targeted you tonight.',
    confirm: 'Confirm accusation',
    icon: Shield,
    tone: 'text-[oklch(0.72_0.16_255)] border-[oklch(0.72_0.16_255/0.45)] bg-[oklch(0.72_0.16_255/0.1)]',
  },
};

function PlayerNightAction({
  view,
  step,
  onAct,
}: {
  view: PartyView;
  step: Exclude<NightStep, 'done'>;
  onAct: (target: number) => void;
}) {
  const meta = PLAYER_NIGHT_META[step];
  const Icon = meta.icon;
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [step, view.round]);

  const candidates = nightActionCandidates(step, view.alive, view.you);

  return (
    <section
      aria-label={`${meta.label} night action`}
      data-party-phase="night"
      data-party-role="player"
      data-can-act="true"
      data-night-step={step}
      data-player-alive="true"
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <span
          className={cn(
            'inline-flex h-6 w-fit items-center gap-1.5 rounded-full border px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em]',
            meta.tone,
          )}
        >
          <Icon className="size-3" aria-hidden />
          {meta.label} · Night {view.round}
        </span>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          {meta.title}
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">{meta.question}</p>
      </div>

      <Card className="w-full text-left">
        <CardHeader>
          <CardTitle>
            <span className="icon-chip">
              <Icon className="size-4" aria-hidden />
            </span>
            Choose a player
          </CardTitle>
          <p className="text-xs leading-snug text-muted-foreground">{meta.help}</p>
        </CardHeader>
        <CardContent>
          <ul aria-label="Choose a player" className="flex list-none flex-col gap-1.5 p-0">
            {candidates.map((index) => {
              const name = view.players[index] ?? '';
              const isSelected = selected === index;
              const isYou = index === view.you;
              return (
                <li key={`${index}-${name}`}>
                  <button
                    type="button"
                    data-night-target={index}
                    aria-pressed={isSelected}
                    onClick={() => setSelected(index)}
                    className={cn(
                      'flex min-h-[48px] w-full items-center gap-2.5 rounded-[calc(var(--radius)-2px)] border px-2.5 py-2 text-left transition-colors duration-150',
                      isSelected
                        ? 'border-primary/70 bg-primary/15'
                        : 'border-border bg-foreground/[0.02] hover:bg-foreground/[0.05]',
                    )}
                  >
                    <PlayerAvatar
                      name={name}
                      colorIndex={index}
                      size="sm"
                      className="size-8 text-[11px]"
                    />
                    <span className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-medium">{name}</span>
                      {isYou && (
                        <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-primary">
                          You
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'grid size-[18px] flex-none place-items-center rounded-full border-[1.5px] transition-colors',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-foreground/20 text-transparent',
                      )}
                    >
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
        <WaitingPill>Only you can see this screen. Everyone else is asleep.</WaitingPill>
        <Button
          size="lg"
          disabled={selected === null}
          onClick={() => {
            if (selected !== null) onAct(selected);
          }}
        >
          <Check aria-hidden />
          {meta.confirm}
        </Button>
      </div>
    </section>
  );
}

const STEP_META: Record<
  Exclude<NightStep, 'done'>,
  {
    label: string;
    title: string;
    question: string;
    help: string;
    confirm: string;
    icon: LucideIcon;
    tone: string;
    doneTitle: string;
  }
> = {
  killer: {
    label: 'Killer',
    title: 'Killer wakes',
    question: 'Who did the Killer point to?',
    help: 'The Killer chooses outside the app. Tap the player they pointed to and confirm.',
    confirm: "Confirm Killer's target",
    icon: Skull,
    tone: 'text-[oklch(0.68_0.21_22)] border-[oklch(0.68_0.21_22/0.45)] bg-[oklch(0.68_0.21_22/0.1)]',
    doneTitle: 'Killer target registered',
  },
  doctor: {
    label: 'Doctor',
    title: 'Doctor wakes',
    question: 'Who did the Doctor point to?',
    help: 'Tap the player the Doctor tried to revive. If it is the Killer’s target, nobody dies — including when the Doctor saved themself.',
    confirm: "Confirm Doctor's choice",
    icon: HeartPulse,
    tone: 'text-[oklch(0.79_0.16_150)] border-[oklch(0.79_0.16_150/0.42)] bg-[oklch(0.79_0.16_150/0.1)]',
    doneTitle: 'Doctor choice registered',
  },
  police: {
    label: 'Police',
    title: 'Police wakes',
    question: 'Who did the Police point to?',
    help: 'Tap the player the Police accused. If it is the Killer — and the Police was not the Killer’s target — the town wins right now.',
    confirm: "Confirm Police's choice",
    icon: Shield,
    tone: 'text-[oklch(0.72_0.16_255)] border-[oklch(0.72_0.16_255/0.45)] bg-[oklch(0.72_0.16_255/0.1)]',
    doneTitle: 'Police accusation registered',
  },
};

function stepStatus(
  role: Exclude<NightStep, 'done'>,
  current: NightStep,
  view: PartyView,
): 'done' | 'active' | 'skipped' | 'pending' {
  const targets = view.nightTargets ?? { killer: null, doctor: null, police: null };
  if (role === 'killer') {
    if (targets.killer !== null) return 'done';
    return current === 'killer' ? 'active' : 'pending';
  }
  if (targets.killer === null) return 'pending';
  if (targets[role] !== null) return 'done';
  if (role === 'doctor' && view.nightSkipped?.doctor) return 'skipped';
  if (role === 'police' && view.nightSkipped?.police) return 'skipped';
  return current === role ? 'active' : 'pending';
}

function ArbiterNight({
  view,
  onSubmit,
  onComplete,
}: {
  view: PartyView;
  onSubmit: (step: Exclude<NightStep, 'done'>, target: number) => void;
  onComplete: () => void;
}) {
  const step = view.nightStep ?? 'killer';
  const targets = view.nightTargets ?? { killer: null, doctor: null, police: null };
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [step, view.round]);

  const aliveIndices = view.alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
  const current = step === 'done' ? null : STEP_META[step];
  const CurrentIcon = current?.icon ?? MoonStar;

  return (
    <section
      aria-label="Arbiter night"
      data-party-phase="night"
      data-party-role="arbiter"
      data-night-step={step}
      className="flex flex-[1_0_auto] flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2 px-0.5 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold">
            <MoonStar className="size-3" aria-hidden />
            Arbiter · Night {view.round}
          </span>
          <span className="inline-flex h-6 w-fit items-center rounded-full border border-border bg-foreground/[0.03] px-2.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-muted-foreground">
            {aliveIndices.length} alive
          </span>
        </div>
        <h2 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em]">
          {current ? current.title : 'Actions recorded'}
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {current ? current.question : 'Wake everyone when the room is ready.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2" aria-label="Night steps">
        {(['killer', 'doctor', 'police'] as const).map((role) => {
          const meta = STEP_META[role];
          const status = stepStatus(role, step, view);
          const Icon = meta.icon;
          return (
            <div
              key={role}
              data-night-step-chip={role}
              data-step-status={status}
              className={cn(
                'flex flex-col items-center gap-1 rounded-[calc(var(--radius)-2px)] border px-2 py-2.5 text-center',
                status === 'active'
                  ? meta.tone
                  : status === 'done'
                    ? 'border-mint/35 bg-mint/[0.07] text-mint'
                    : status === 'skipped'
                      ? 'border-border bg-foreground/[0.015] text-muted-foreground/60'
                      : 'border-border bg-foreground/[0.02] text-muted-foreground/50',
              )}
            >
              <Icon className="size-4" aria-hidden />
              <span className="text-[11px] font-semibold">{meta.label}</span>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.12em]">
                {status === 'done'
                  ? 'Done'
                  : status === 'active'
                    ? 'Now'
                    : status === 'skipped'
                      ? 'Skipped'
                      : 'Asleep'}
              </span>
            </div>
          );
        })}
      </div>

      {current ? (
        <>
          <Card className="w-full text-left">
            <CardHeader>
              <CardTitle>
                <span className="icon-chip">
                  <CurrentIcon className="size-4" aria-hidden />
                </span>
                Register the action
              </CardTitle>
              <p className="text-xs leading-snug text-muted-foreground">{current.help}</p>
            </CardHeader>
            <CardContent>
              <ul
                aria-label="Choose a player"
                className="flex list-none flex-col gap-1.5 p-0"
              >
                {aliveIndices.map((index) => {
                  const name = view.players[index] ?? '';
                  const isSelected = selected === index;
                  return (
                    <li key={`${index}-${name}`}>
                      <button
                        type="button"
                        data-night-target={index}
                        aria-pressed={isSelected}
                        onClick={() => setSelected(index)}
                        className={cn(
                          'flex min-h-[48px] w-full items-center gap-2.5 rounded-[calc(var(--radius)-2px)] border px-2.5 py-2 text-left transition-colors duration-150',
                          isSelected
                            ? 'border-primary/70 bg-primary/15'
                            : 'border-border bg-foreground/[0.02] hover:bg-foreground/[0.05]',
                        )}
                      >
                        <PlayerAvatar
                          name={name}
                          colorIndex={index}
                          size="sm"
                          className="size-8 text-[11px]"
                        />
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                          {name}
                        </span>
                        <span
                          className={cn(
                            'grid size-[18px] flex-none place-items-center rounded-full border-[1.5px] transition-colors',
                            isSelected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-foreground/20 text-transparent',
                          )}
                        >
                          <Check className="size-3" strokeWidth={3} aria-hidden />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
            <WaitingPill>Keep the room quiet while {current.label} acts.</WaitingPill>
            <Button
              size="lg"
              disabled={selected === null}
              onClick={() => {
                if (selected !== null && step !== 'done') onSubmit(step, selected);
              }}
            >
              <Check aria-hidden />
              {current.confirm}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Card className="w-full text-left">
            <CardHeader>
              <CardTitle>Night {view.round} summary</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {(['killer', 'doctor', 'police'] as const).map((role) => {
                const meta = STEP_META[role];
                const target = targets[role];
                const skipped = role !== 'killer' && stepStatus(role, step, view) === 'skipped';
                const name = target !== null ? view.players[target] ?? '—' : null;
                const Icon = meta.icon;
                return (
                  <div
                    key={role}
                    className="flex items-center gap-2.5 rounded-[calc(var(--radius)-3px)] border border-border bg-foreground/[0.02] px-3 py-2"
                  >
                    <span className={cn('grid size-7 place-items-center rounded-lg border', meta.tone)}>
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="flex-1 text-[13px] font-medium">{meta.label}</span>
                    <span className="text-[12px] text-muted-foreground">
                      {skipped ? 'Action skipped' : name ? `Pointed to ${name}` : '—'}
                    </span>
                  </div>
                );
              })}
              <p className="text-[11px] leading-snug text-muted-foreground">
                Players are still asleep on their phones. Completing the night reveals the
                wake-up verdict to everyone.
              </p>
            </CardContent>
          </Card>

          <div className="mt-auto flex flex-col gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
            <Button size="lg" onClick={onComplete}>
              <Play aria-hidden />
              Complete night
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

export const ROLE_ICON_FOR_NIGHT: Record<RoleId, LucideIcon> = {
  killer: Skull,
  doctor: HeartPulse,
  police: Shield,
  civilian: Sparkles,
};
