import { useEffect, useRef, useState } from 'react';
import { Music2, Volume2, VolumeX } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  SOUNDBOARD_PRESETS,
  playSoundboardSfx,
  subscribeToVoiceSoundboard,
  triggerVoiceSoundboardEvent,
  type SoundboardSoundId,
  type VoiceSoundboardEvent,
} from '../lib/voiceSoundboard';

interface VoiceSoundboardPanelProps {
  serverId: string;
  channelId: string;
  user: UserProfile;
  deafened: boolean;
}

export function VoiceSoundboardPanel({
  serverId,
  channelId,
  user,
  deafened,
}: VoiceSoundboardPanelProps) {
  const [open, setOpen] = useState(false);
  const [mutedBoard, setMutedBoard] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [recentNotice, setRecentNotice] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastPlayedIdRef = useRef<string | null>(null);
  const mountedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    mountedAtRef.current = Date.now();
    lastPlayedIdRef.current = null;
    return subscribeToVoiceSoundboard(serverId, channelId, (event: VoiceSoundboardEvent | null) => {
      if (!event) return;
      if (lastPlayedIdRef.current === event.id) return;
      if (event.triggeredAt < mountedAtRef.current - 3000) return;
      lastPlayedIdRef.current = event.id;
      const preset = SOUNDBOARD_PRESETS.find((p) => p.id === event.soundId);
      setRecentNotice(`${event.senderName}: ${preset?.emoji || ''} ${preset?.label || event.soundId}`);
      if (!deafened && !mutedBoard) {
        playSoundboardSfx(event.soundId);
      }
    });
  }, [serverId, channelId, deafened, mutedBoard]);

  useEffect(() => {
    if (!recentNotice) return;
    const t = window.setTimeout(() => setRecentNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [recentNotice]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  async function handlePadClick(soundId: SoundboardSoundId) {
    const now = Date.now();
    if (now < cooldownUntil) return;
    setCooldownUntil(now + 1500);
    await triggerVoiceSoundboardEvent(serverId, channelId, user, soundId);
  }

  return (
    <div className="relative flex items-center" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Voice Soundboard"
        className={`h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
          open
            ? 'bg-white text-black border-white'
            : 'bg-white/[0.08] border-white/15 text-white/85 hover:text-white hover:bg-white/[0.14]'
        }`}
      >
        <Music2 className="w-4 h-4" />
        <span className="hidden sm:inline">Soundboard</span>
      </button>

      {recentNotice && !open && (
        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-black/90 border border-white/15 text-[11px] font-medium text-white whitespace-nowrap shadow-xl pointer-events-none">
          {recentNotice}
        </div>
      )}

      {open && (
        <div className="absolute bottom-12 left-0 w-72 discord-glass-popover rounded-2xl border border-white/15 p-3 shadow-2xl z-40 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
              Voice Soundboard
            </span>
            <button
              type="button"
              onClick={() => setMutedBoard((m) => !m)}
              className="h-6 px-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[10.5px] font-medium text-white/75 inline-flex items-center gap-1 cursor-pointer"
            >
              {mutedBoard ? (
                <>
                  <VolumeX className="w-3 h-3 text-rose-300" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3 text-emerald-300" />
                  <span>Audio On</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {SOUNDBOARD_PRESETS.map((pad) => (
              <button
                key={pad.id}
                type="button"
                onClick={() => void handlePadClick(pad.id)}
                className="h-9 px-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.15] border border-white/10 text-xs font-medium text-white flex items-center gap-2 transition-colors cursor-pointer active:scale-95"
              >
                <span className="text-sm leading-none">{pad.emoji}</span>
                <span className="truncate">{pad.label}</span>
              </button>
            ))}
          </div>

          {recentNotice && (
            <p className="text-[11px] text-amber-200 truncate">{recentNotice}</p>
          )}
        </div>
      )}
    </div>
  );
}
