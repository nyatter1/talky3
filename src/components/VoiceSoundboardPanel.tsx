import { useEffect, useRef, useState } from 'react';
import { Lock, Music2, Volume2, VolumeX } from 'lucide-react';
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
  boostLevel?: number;
  soundboardCount?: number;
  cooldownMs?: number;
}

export function VoiceSoundboardPanel({
  serverId,
  channelId,
  user,
  deafened,
  boostLevel = 0,
  soundboardCount = 8,
  cooldownMs = 1500,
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

  async function handlePadClick(soundId: SoundboardSoundId, unlocked: boolean) {
    if (!unlocked) return;
    const now = Date.now();
    if (now < cooldownUntil) return;
    setCooldownUntil(now + Math.max(400, cooldownMs));
    await triggerVoiceSoundboardEvent(serverId, channelId, user, soundId);
  }

  const unlockedTotal = Math.min(SOUNDBOARD_PRESETS.length, Math.max(8, soundboardCount));

  return (
    <div className="relative flex items-center" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Voice Soundboard"
        className={`h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
        <div className="absolute bottom-12 left-0 w-80 discord-glass-popover rounded-2xl border border-white/15 p-3 shadow-2xl z-40 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
                Voice Soundboard
              </span>
              <p className="text-[10px] text-white/45 tabular-nums">
                {unlockedTotal}/{SOUNDBOARD_PRESETS.length} pads · {(cooldownMs / 1000).toFixed(1)}s cooldown
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMutedBoard((m) => !m)}
              className="h-6 px-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[10.5px] font-medium text-white/75 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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

          <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-0.5">
            {SOUNDBOARD_PRESETS.map((pad, idx) => {
              const reqLevel = pad.requiredBoostLevel ?? 0;
              const unlocked = idx < unlockedTotal && boostLevel >= reqLevel;
              return (
                <button
                  key={pad.id}
                  type="button"
                  disabled={!unlocked}
                  title={
                    unlocked
                      ? pad.label
                      : `Unlocks at Server Boost Level ${reqLevel || 2}`
                  }
                  onClick={() => void handlePadClick(pad.id, unlocked)}
                  className={`h-9 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-1.5 transition-colors ${
                    unlocked
                      ? 'bg-white/[0.06] hover:bg-white/[0.15] border-white/10 text-white cursor-pointer active:scale-95'
                      : 'bg-white/[0.02] border-white/[0.06] text-white/35 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-sm leading-none ${unlocked ? '' : 'opacity-45'}`}>
                      {pad.emoji}
                    </span>
                    <span className="truncate">{pad.label}</span>
                  </span>
                  {!unlocked && (
                    <span className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-white/45 shrink-0 tabular-nums">
                      <Lock className="w-2.5 h-2.5" />
                      L{reqLevel || 2}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {recentNotice && (
            <p className="text-[11px] text-amber-200 truncate">{recentNotice}</p>
          )}
        </div>
      )}
    </div>
  );
}
