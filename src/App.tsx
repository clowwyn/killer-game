import { Capacitor } from '@capacitor/core';
import { ArrowLeft, Ghost, HeartPulse, Info, MoonStar, Shield, Skull, UserRound } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getSoundEnabled, setSoundEnabled, unlockAudio } from '@/audio/cues';
import { useTogetherAudio } from '@/audio/useTogetherAudio';
import { AboutSheet } from '@/components/layout/about-sheet';
import { AppBar } from '@/components/layout/app-bar';
import { DownloadSheet } from '@/components/layout/download-sheet';
import { PhoneShell } from '@/components/layout/phone-shell';
import { SplashScreen } from '@/components/layout/splash-screen';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GameOverScreen } from '@/features/game/game-over-screen';
import { HomeScreen } from '@/features/game/home-screen';
import { HostSheet } from '@/features/game/host-sheet';
import { JoinPartyScreen } from '@/features/game/join-screen';
import { LobbyScreen } from '@/features/game/lobby-screen';
import { NightResultScreen } from '@/features/game/night-result-screen';
import { NightScreen } from '@/features/game/night-screen';
import { RolesScreen } from '@/features/game/roles-screen';
import { VoteResultScreen } from '@/features/game/vote-result-screen';
import { VoteScreen } from '@/features/game/vote-screen';
import {
  OfflineNightScreen,
  OfflineRolesScreen,
  OfflineVoteScreen,
} from '@/features/offline/offline-screens';
import { iosEase, iosTween } from '@/lib/motion';
import { offlineToPartyView, useOfflineGame } from '@/offline/useOfflineGame';
import { readPartyCodeFromLocation, type PartyMode } from '@/party/protocol';
import { useParty } from '@/party/useParty';

/** Keep `?party=CODE` in the address bar for guests so a refresh offers Rejoin. */
function syncPartyParam(code: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (code) url.searchParams.set('party', code);
    else url.searchParams.delete('party');
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Best-effort: some WebViews restrict history updates.
  }
}

const ROLE_ROWS = [
  {
    role: 'Killer',
    icon: Skull,
    color: 'text-[oklch(0.68_0.21_22)]',
    text: 'Wakes first. Chooses one player to kill each night. Bluffs by day.',
  },
  {
    role: 'Doctor',
    icon: HeartPulse,
    color: 'text-[oklch(0.79_0.16_150)]',
    text: 'Wakes second. Guesses who the Killer targeted to revive them — even themself.',
  },
  {
    role: 'Police',
    icon: Shield,
    color: 'text-[oklch(0.72_0.16_255)]',
    text: 'Wakes third. Guesses the Killer — a right guess wins for the town unless the Killer struck them first.',
  },
  {
    role: 'Civilian',
    icon: UserRound,
    color: 'text-[oklch(0.9_0.15_95)]',
    text: 'No night action. Discuss, reason, and vote out the Killer.',
  },
] as const;

export default function App() {
  const party = useParty();
  const offline = useOfflineGame();
  const view = party.view;
  const initialCode = useMemo(() => readPartyCodeFromLocation() ?? '', []);
  const [helpOpen, setHelpOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [hostSheetMode, setHostSheetMode] = useState<PartyMode | null>(null);
  const showHostSheet = hostSheetMode !== null;
  const closeAbout = () => setAboutOpen(false);
  const closeHostSheet = () => {
    if (party.status === 'connecting') party.leaveParty();
    party.clearError();
    setHostSheetMode(null);
  };
  const [soundOn, setSoundOn] = useState(() => getSoundEnabled());
  const canDownloadApk = !Capacitor.isNativePlatform();
  const [mode, setMode] = useState<'local' | 'join'>(() => (initialCode ? 'join' : 'local'));
  const [joinSeed, setJoinSeed] = useState(initialCode);
  const viewportRef = useRef<HTMLDivElement>(null);

  // Unlock Web Audio on the first tap/key so Together-mode cues can play later.
  useEffect(() => {
    const onGesture = () => unlockAudio();
    window.addEventListener('pointerdown', onGesture, { once: true, capture: true });
    window.addEventListener('keydown', onGesture, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
    };
  }, []);

  useTogetherAudio(view);

  // Close the host sheet once the party room is open.
  useEffect(() => {
    if (view) setHostSheetMode(null);
  }, [view]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) unlockAudio();
  };

  // Launch splash: played once on page load, skippable with a tap.
  const reduceMotion = useReducedMotion();
  const [showSplash, setShowSplash] = useState(true);
  useEffect(() => {
    if (!showSplash) return;
    const timeout = window.setTimeout(() => setShowSplash(false), reduceMotion ? 900 : 2300);
    return () => window.clearTimeout(timeout);
  }, [showSplash, reduceMotion]);

  // Keep the invite code in the address bar while a guest is in a party.
  useEffect(() => {
    if (party.view?.transportRole === 'player') syncPartyParam(party.view.code);
  }, [party.view?.transportRole, party.view?.code]);

  const offlineActive = offline.state.phase !== 'setup';

  const contentKey = view
    ? view.phase === 'vote'
      ? `vote-${view.round}-${view.voteRound}`
      : view.phase === 'night'
        ? `night-${view.round}`
        : view.phase === 'voteResult'
          ? `voteResult-${view.round}`
          : view.phase === 'nightResult'
            ? `nightResult-${view.round}`
            : view.phase === 'roles'
              ? 'roles'
              : view.phase
    : party.ended
      ? 'ended'
      : party.resuming
        ? 'resuming'
        : mode === 'join'
          ? `join-${joinSeed}`
          : offlineActive
            ? offline.state.phase === 'roles'
              ? `offline-roles-${offline.state.roleTurn}`
              : offline.state.phase === 'night'
                ? `offline-night-${offline.state.round}-${offline.state.nightStep}-${offline.state.nightReady ? 'act' : 'pass'}`
                : offline.state.phase === 'vote'
                  ? `offline-vote-${offline.state.round}-${offline.state.voteRound}-${offline.state.voterPos}`
                  : `offline-${offline.state.phase}-${offline.state.round}`
            : 'setup';

  useEffect(() => {
    viewportRef.current?.scrollTo({ top: 0 });
  }, [contentKey]);

  const showLeave =
    !!view
      ? view.isHost || view.phase === 'lobby'
      : offlineActive;

  const handleAppBarLeave = () => {
    if (view) {
      party.leaveParty();
      setMode('local');
      setJoinSeed('');
      syncPartyParam(null);
    } else if (offlineActive) {
      offline.backToSetup();
    }
  };

  const handleEndedBack = () => {
    party.dismissEnded();
    setMode('local');
    setJoinSeed('');
    syncPartyParam(null);
  };

  const handleJoinBack = () => {
    party.clearError();
    setMode('local');
    setJoinSeed('');
    syncPartyParam(null);
  };

  const handleResumingLeave = () => {
    party.leaveParty();
    setMode('local');
    setJoinSeed('');
    syncPartyParam(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <PhoneShell>
        <div
          inert={helpOpen || showSplash || downloadOpen || aboutOpen || showHostSheet}
          aria-hidden={helpOpen || showSplash || downloadOpen || aboutOpen || showHostSheet || undefined}
          className="relative z-[1] flex min-h-0 flex-1 flex-col"
        >
          <AppBar
            onHelp={() => setHelpOpen(true)}
            onInfo={() => setAboutOpen(true)}
            onLeave={showLeave ? handleAppBarLeave : undefined}
            onDownload={canDownloadApk ? () => setDownloadOpen(true) : undefined}
            soundOn={soundOn}
            onToggleSound={view?.mode === 'together' && view.isHost ? toggleSound : undefined}
          />

          <div
            ref={viewportRef}
            id="app-view"
            className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={contentKey}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.14, ease: iosEase } }}
                transition={iosTween}
                className="flex flex-[1_0_auto] flex-col"
              >
                {view ? (
                  view.phase === 'lobby' ? (
                    <LobbyScreen
                      view={view}
                      onStartGame={party.hostStartGame}
                      onLeave={handleAppBarLeave}
                    />
                  ) : view.phase === 'roles' ? (
                    <RolesScreen
                      view={view}
                      onReady={party.markReady}
                      onContinue={party.hostStartFirstNight}
                    />
                  ) : view.phase === 'night' ? (
                    <NightScreen
                      view={view}
                      onSubmit={party.hostSubmitNightAction}
                      onAct={party.castNightAction}
                      onComplete={party.hostCompleteNight}
                    />
                  ) : view.phase === 'nightResult' ? (
                    <NightResultScreen
                      view={view}
                      onContinueToVote={party.hostContinueToVote}
                      onShowGameOver={party.hostShowGameOver}
                      onNewGame={party.hostNewGame}
                      onBackToLobby={party.hostBackToLobby}
                    />
                  ) : view.phase === 'vote' ? (
                    <VoteScreen
                      view={view}
                      onVote={party.castVote}
                      onResolve={party.hostResolveVote}
                    />
                  ) : view.phase === 'voteResult' ? (
                    <VoteResultScreen
                      view={view}
                      onStartNextNight={party.hostStartNextNight}
                      onShowGameOver={party.hostShowGameOver}
                      onNewGame={party.hostNewGame}
                      onBackToLobby={party.hostBackToLobby}
                    />
                  ) : (
                    <GameOverScreen
                      view={view}
                      onNewGame={party.hostNewGame}
                      onBackToLobby={party.hostBackToLobby}
                    />
                  )
                ) : party.ended ? (
                  <section
                    aria-label="Game ended"
                    data-party-ended
                    className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-8 text-center"
                  >
                    <div className="grid size-16 place-items-center rounded-[22px] border border-border bg-secondary text-muted-foreground">
                      <Ghost className="size-8" aria-hidden />
                    </div>
                    <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.04em]">
                      Game ended
                    </h2>
                    <p className="max-w-[290px] text-[13px] text-muted-foreground">
                      {party.ended.message}
                    </p>
                    <Button size="lg" className="mt-2" onClick={handleEndedBack}>
                      <ArrowLeft aria-hidden />
                      Back to home
                    </Button>
                  </section>
                ) : party.resuming ? (
                  <section
                    aria-label="Resuming"
                    data-party-resuming
                    className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-8 text-center"
                  >
                    <div className="grid size-16 place-items-center rounded-[22px] border border-border bg-secondary text-primary">
                      <MoonStar className="size-8 animate-pulse" aria-hidden />
                    </div>
                    <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.04em]">
                      Rejoining the game…
                    </h2>
                    <p className="max-w-[280px] text-[13px] text-muted-foreground">
                      Reconnecting you to your room and restoring the current phase.
                    </p>
                    <Button
                      variant="outline"
                      size="lg"
                      className="mt-2"
                      onClick={handleResumingLeave}
                    >
                      <Ghost aria-hidden />
                      Leave game
                    </Button>
                  </section>
                ) : mode === 'join' ? (
                  <JoinPartyScreen
                    key={`join-${joinSeed}`}
                    initialCode={joinSeed}
                    error={party.error}
                    busy={party.status === 'connecting'}
                    onJoin={party.joinParty}
                    onBack={handleJoinBack}
                    onClearError={party.clearError}
                  />
                ) : offline.state.phase === 'roles' ? (
                  <OfflineRolesScreen state={offline.state} onDone={offline.completeRole} />
                ) : offline.state.phase === 'night' ? (
                  <OfflineNightScreen
                    state={offline.state}
                    onReadyUp={offline.nightReadyUp}
                    onChoose={offline.chooseNightTarget}
                  />
                ) : offline.state.phase === 'nightResult' ? (
                  <NightResultScreen
                    view={offlineToPartyView(offline.state)}
                    onContinueToVote={offline.continueToVote}
                    onShowGameOver={offline.showGameOver}
                    onNewGame={offline.newGame}
                    onBackToLobby={offline.backToSetup}
                    backLabel="Back to setup"
                  />
                ) : offline.state.phase === 'vote' ? (
                  <OfflineVoteScreen state={offline.state} onVote={offline.castVote} />
                ) : offline.state.phase === 'voteResult' ? (
                  <VoteResultScreen
                    view={offlineToPartyView(offline.state)}
                    onStartNextNight={offline.startNextNight}
                    onShowGameOver={offline.showGameOver}
                    onNewGame={offline.newGame}
                    onBackToLobby={offline.backToSetup}
                    backLabel="Back to setup"
                  />
                ) : offline.state.phase === 'gameOver' ? (
                  <GameOverScreen
                    view={offlineToPartyView(offline.state)}
                    onNewGame={offline.newGame}
                    onBackToLobby={offline.backToSetup}
                    backLabel="Back to setup"
                  />
                ) : (
                  <HomeScreen
                    players={offline.state.players}
                    busy={party.status === 'connecting'}
                    error={offline.state.setupError ?? party.error}
                    onAddPlayer={offline.addPlayer}
                    onRemovePlayer={offline.removePlayer}
                    onClearError={() => {
                      offline.clearSetupError();
                      party.clearError();
                    }}
                    onStartGame={offline.startGame}
                    onHost={() => setHostSheetMode('arbiter')}
                    onHostPlayers={() => setHostSheetMode('players')}
                    onHostTogether={() => setHostSheetMode('together')}
                    onJoinClick={() => {
                      party.clearError();
                      setJoinSeed('');
                      setMode('join');
                      syncPartyParam(null);
                    }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence>
          {showSplash && (
            <SplashScreen key="splash" onDismiss={() => setShowSplash(false)} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {downloadOpen && !showSplash && !helpOpen && !aboutOpen && (
            <DownloadSheet key="download" onClose={() => setDownloadOpen(false)} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {aboutOpen && !showSplash && !helpOpen && !downloadOpen && (
            <AboutSheet key="about" onClose={closeAbout} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {hostSheetMode && !showSplash && !helpOpen && !downloadOpen && !aboutOpen && (
            <HostSheet
              key={`host-${hostSheetMode}`}
              mode={hostSheetMode}
              busy={party.status === 'connecting'}
              error={party.error}
              onClose={closeHostSheet}
              onCreate={(hostMode, hostName) => party.createParty(hostMode, hostName)}
              onDirty={party.clearError}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {helpOpen && (
            <motion.div
              key="rules"
              data-rules-sheet
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm"
            >
              <motion.div
                initial={{ y: 28, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 24, opacity: 0 }}
                transition={iosTween}
                className="flex max-h-[86%] w-full flex-col gap-3 overflow-y-auto rounded-[calc(var(--radius)+10px)] border border-border bg-card p-4 shadow-[0_30px_70px_-24px_#000]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="icon-chip">
                      <Info className="size-4" aria-hidden />
                    </span>
                    <h2 className="text-[18px] font-semibold tracking-[-0.02em]">How to play</h2>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setHelpOpen(false)}>
                    Close
                  </Button>
                </div>

                <Card className="w-full text-left">
                  <CardHeader>
                    <CardTitle>Roles</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="flex list-none flex-col gap-2 p-0">
                      {ROLE_ROWS.map((row) => {
                        const Icon = row.icon;
                        return (
                          <li key={row.role} className="flex items-start gap-2.5">
                            <Icon className={`mt-0.5 size-4 flex-none ${row.color}`} aria-hidden />
                            <div className="min-w-0">
                              <span className={`text-[13px] font-semibold ${row.color}`}>
                                {row.role}
                              </span>
                              <p className="text-[11.5px] leading-snug text-muted-foreground">
                                {row.text}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>

                <Card className="w-full text-left">
                  <CardHeader>
                    <CardTitle>Hosting</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-1.5 text-[11.5px] leading-snug text-muted-foreground">
                    <p>
                      <strong className="text-foreground">Host as Arbiter:</strong> the host
                      runs the room, never gets a role, and taps in each night action on
                      their own screen.
                    </p>
                    <p>
                      <strong className="text-foreground">Host &amp; Play (Online):</strong>{' '}
                      the host is a player too and gets a role. At night each role&apos;s own
                      phone wakes in order — Killer, then Doctor, then Police — to pick a
                      target. Civilians stay asleep. The host taps continue between phases.
                    </p>
                    <p>
                      <strong className="text-foreground">Play Together (in-person):</strong>{' '}
                      everyone is together with their own phone. After the host starts the
                      room, phases advance automatically — no host managing. The host&apos;s
                      phone announces each turn out loud (&ldquo;Killer&apos;s turn&rdquo;,
                      &ldquo;Doctor&apos;s turn&rdquo;, &ldquo;Police&apos;s turn&rdquo;);
                      everyone else stays silent. Use the speaker button in the top bar to
                      mute or unmute.
                    </p>
                  </CardContent>
                </Card>

                <Card className="w-full text-left">
                  <CardHeader>
                    <CardTitle>Night &amp; day</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-1.5 text-[11.5px] leading-snug text-muted-foreground">
                    <p>
                      <strong className="text-foreground">Night:</strong> the Killer chooses a
                      victim. Doctor guessing the victim means nobody dies — and the Doctor
                      may choose themself, reviving themself even if the Killer targeted them.
                      Police still gets to guess even if the Killer targeted them first, but
                      that accusation doesn&apos;t count after the verdict. Police catching the
                      Killer otherwise wins instantly.
                    </p>
                    <p>
                      <strong className="text-foreground">Day:</strong> discuss, then every
                      living player votes for a suspect or skips. Ties go to a runoff; tied
                      candidates sit out while the others vote. The Killer bluffs.
                    </p>
                    <p>
                      <strong className="text-foreground">Win:</strong> innocents win by voting
                      out the Killer or catching them with the Police. The Killer wins when
                      only two players remain (the Killer and one other).
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </PhoneShell>
    </MotionConfig>
  );
}

