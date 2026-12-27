export type AudioCue =
  | 'killer-turn'
  | 'doctor-turn'
  | 'police-turn'
  | 'wake-up'
  | 'discuss-vote'
  | 'innocents-win'
  | 'killer-wins';

const SOUND_STORAGE_KEY = 'killer-game:sound';

let soundEnabled = true;
try {
  soundEnabled = window.localStorage.getItem(SOUND_STORAGE_KEY) !== '0';
} catch {
  // ignore storage failures
}

export function getSoundEnabled(): boolean {
  return soundEnabled;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

type AudioContextCtor = typeof AudioContext;

let audioContext: AudioContext | null = null;
const buffers = new Map<AudioCue, AudioBuffer>();
let preloadPromise: Promise<void> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioContext) return audioContext;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioContext = new Ctor();
  } catch {
    audioContext = null;
  }
  return audioContext;
}

function audioUrl(cue: AudioCue): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base}audio/${cue}.wav`;
}

function preloadCues(ctx: AudioContext): Promise<void> {
  if (preloadPromise) return preloadPromise;
  const cues: AudioCue[] = [
    'killer-turn',
    'doctor-turn',
    'police-turn',
    'wake-up',
    'discuss-vote',
    'innocents-win',
    'killer-wins',
  ];
  preloadPromise = Promise.all(
    cues.map(async (cue) => {
      try {
        const response = await fetch(audioUrl(cue));
        if (!response.ok) return;
        const data = await response.arrayBuffer();
        const buffer = await ctx.decodeAudioData(data);
        buffers.set(cue, buffer);
      } catch {
        // Audio is an enhancement; keep the game playable if decoding fails.
      }
    }),
  ).then(() => undefined);
  return preloadPromise;
}

/** Call from a user gesture so mobile browsers allow later turn announcements. */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  void preloadCues(ctx);
}

export function playCue(cue: AudioCue): void {
  if (!soundEnabled) return;
  try {
    window.dispatchEvent(new CustomEvent('killer:audio-cue', { detail: cue }));
  } catch {
    // ignore event dispatch failures
  }
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const start = () => {
    const buffer = buffers.get(cue);
    if (!buffer) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    } catch {
      // ignore playback failures
    }
  };
  if (buffers.has(cue)) {
    start();
    return;
  }
  void preloadCues(ctx)
    .then(() => {
      if (buffers.has(cue)) start();
    })
    .catch(() => {});
}
