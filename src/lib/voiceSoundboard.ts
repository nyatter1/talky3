import { dbOnValue, dbRef, dbSet } from './rtdb';
import type { UserProfile } from './storage';

export type SoundboardSoundId =
  | 'airhorn'
  | 'rimshot'
  | 'coin'
  | 'sad_trombone'
  | 'ding'
  | 'laser'
  | 'fanfare'
  | 'boing';

export interface SoundboardPreset {
  id: SoundboardSoundId;
  label: string;
  emoji: string;
}

export const SOUNDBOARD_PRESETS: SoundboardPreset[] = [
  { id: 'airhorn', label: 'Airhorn', emoji: '📣' },
  { id: 'rimshot', label: 'Ba-Dum-Tss', emoji: '🥁' },
  { id: 'coin', label: 'Coin', emoji: '🪙' },
  { id: 'fanfare', label: 'Fanfare', emoji: '🎺' },
  { id: 'ding', label: 'Ding!', emoji: '🔔' },
  { id: 'sad_trombone', label: 'Wah Wah', emoji: '📉' },
  { id: 'laser', label: 'Laser', emoji: '⚡' },
  { id: 'boing', label: 'Boing', emoji: '🌀' },
];

export interface VoiceSoundboardEvent {
  id: string;
  soundId: SoundboardSoundId;
  senderId: string;
  senderName: string;
  triggeredAt: number;
}

let sharedCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) sharedCtx = new Ctx();
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playSoundboardSfx(soundId: SoundboardSoundId): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    freqStart: number,
    freqEnd: number,
    startOffset: number,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.16,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now + startOffset);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + startOffset + dur,
      );
    }
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.linearRampToValueAtTime(vol, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + dur + 0.02);
  };

  switch (soundId) {
    case 'airhorn':
      tone(392, 392, 0, 0.12, 'sawtooth', 0.14);
      tone(523.25, 523.25, 0, 0.12, 'sawtooth', 0.11);
      tone(392, 392, 0.14, 0.12, 'sawtooth', 0.14);
      tone(523.25, 523.25, 0.14, 0.12, 'sawtooth', 0.11);
      tone(392, 385, 0.28, 0.42, 'sawtooth', 0.15);
      tone(523.25, 514, 0.28, 0.42, 'sawtooth', 0.12);
      break;
    case 'rimshot':
      tone(180, 90, 0, 0.09, 'triangle', 0.22);
      tone(180, 90, 0.14, 0.09, 'triangle', 0.22);
      tone(840, 1200, 0.28, 0.28, 'sawtooth', 0.08);
      break;
    case 'coin':
      tone(987.77, 987.77, 0, 0.08, 'square', 0.11);
      tone(1318.51, 1318.51, 0.08, 0.26, 'square', 0.11);
      break;
    case 'fanfare':
      tone(523.25, 523.25, 0, 0.11, 'triangle', 0.16);
      tone(659.25, 659.25, 0.11, 0.11, 'triangle', 0.16);
      tone(783.99, 783.99, 0.22, 0.11, 'triangle', 0.16);
      tone(1046.5, 1046.5, 0.34, 0.35, 'triangle', 0.18);
      break;
    case 'ding':
      tone(1567.98, 1567.98, 0, 0.48, 'sine', 0.18);
      tone(3135.96, 3135.96, 0, 0.3, 'sine', 0.06);
      break;
    case 'sad_trombone':
      tone(311.13, 293.66, 0, 0.24, 'sawtooth', 0.12);
      tone(293.66, 277.18, 0.25, 0.24, 'sawtooth', 0.12);
      tone(277.18, 261.63, 0.5, 0.24, 'sawtooth', 0.12);
      tone(261.63, 210, 0.75, 0.55, 'sawtooth', 0.13);
      break;
    case 'laser':
      tone(1200, 160, 0, 0.22, 'sawtooth', 0.14);
      break;
    case 'boing':
      tone(220, 620, 0, 0.18, 'sine', 0.18);
      tone(620, 260, 0.18, 0.22, 'sine', 0.14);
      break;
  }
}

export async function triggerVoiceSoundboardEvent(
  serverId: string,
  channelId: string,
  user: UserProfile,
  soundId: SoundboardSoundId,
): Promise<void> {
  if (!serverId || !channelId || !user?.id) return;
  const event: VoiceSoundboardEvent = {
    id: `sb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    soundId,
    senderId: user.id,
    senderName: user.displayName || user.username,
    triggeredAt: Date.now(),
  };
  await dbSet(dbRef(`voiceSoundboard/${serverId}/${channelId}/lastEvent`), event);
}

export function subscribeToVoiceSoundboard(
  serverId: string,
  channelId: string,
  onEvent: (event: VoiceSoundboardEvent | null) => void,
): () => void {
  if (!serverId || !channelId) {
    onEvent(null);
    return () => {};
  }
  return dbOnValue(dbRef(`voiceSoundboard/${serverId}/${channelId}/lastEvent`), (snap) => {
    if (!snap.exists()) {
      onEvent(null);
      return;
    }
    const val = snap.val() as Partial<VoiceSoundboardEvent>;
    if (!val.id || !val.soundId) {
      onEvent(null);
      return;
    }
    onEvent({
      id: val.id,
      soundId: val.soundId,
      senderId: val.senderId || '',
      senderName: val.senderName || 'Someone',
      triggeredAt: Number(val.triggeredAt) || 0,
    });
  });
}
