import { useEffect, useRef } from 'react';
import type { PartyView } from '@/party/protocol';
import { playCue, type AudioCue } from './cues';

function cueFor(view: PartyView): { key: string; cue: AudioCue } | null {
  if (view.mode !== 'together') return null;

  if (view.phase === 'night' && view.nightStep && view.nightStep !== 'done') {
    const cue: AudioCue =
      view.nightStep === 'killer'
        ? 'killer-turn'
        : view.nightStep === 'doctor'
          ? 'doctor-turn'
          : 'police-turn';
    return { key: `night-${view.round}-${view.nightStep}`, cue };
  }
  if (view.phase === 'nightResult') {
    return { key: `nightResult-${view.round}`, cue: 'wake-up' };
  }
  if (view.phase === 'vote') {
    return { key: `vote-${view.round}`, cue: 'discuss-vote' };
  }
  if (view.phase === 'voteResult' && view.lastVote?.kind === 'killerOut') {
    return { key: `voteResult-${view.round}-killerOut`, cue: 'innocents-win' };
  }
  if (view.phase === 'gameOver') {
    return { key: `gameOver-${view.round}-${view.gameOver?.kind ?? ''}`, cue: 'killer-wins' };
  }
  return null;
}

/** Announces night turns and phase changes on the host device in Together mode. */
export function useTogetherAudio(view: PartyView | null): void {
  const lastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!view || view.mode !== 'together' || !view.isHost) {
      lastKeyRef.current = null;
      return;
    }
    const next = cueFor(view);
    if (!next || lastKeyRef.current === next.key) return;
    lastKeyRef.current = next.key;
    playCue(next.cue);
  }, [view]);
}
