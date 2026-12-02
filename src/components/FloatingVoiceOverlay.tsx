import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  Headphones,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import type { ConnectedVoiceRoom, VoiceParticipantState } from '../lib/voice';
import { AvatarMedia } from './ProfileMedia';
import { Tooltip } from './Tooltip';

interface VoiceOverlayController {
  connectedRoom: ConnectedVoiceRoom | null;
  connectionState: string;
  participants: VoiceParticipantState[];
  muted: boolean;
  deafened: boolean;
  screenSharing: boolean;
  toggleMute: () => void | Promise<void>;
  toggleDeafen: () => void | Promise<void>;
  startScreenShare: () => void | Promise<void>;
  stopScreenShare: () => void | Promise<void>;
  leaveChannel: () => void | Promise<void>;
}

interface FloatingVoiceOverlayProps {
  voice: VoiceOverlayController;
  currentUserId: string;
  activeSpace: 'server' | 'dms' | 'discover';
  activeServerId: string;
  activeChannelId: string | null;
  allUsersMap: Map<string, UserProfile>;
  onJumpToRoom: (serverId: string, channelId: string) => void;
}

export function FloatingVoiceOverlay({
  voice,
  currentUserId,
  activeSpace,
  activeServerId,
  activeChannelId,
  allUsersMap,
  onJumpToRoom,
}: FloatingVoiceOverlayProps) {
  const room = voice.connectedRoom;
  const isViewingVoiceRoom =
    Boolean(room) &&
    activeSpace === 'server' &&
    activeServerId === room?.serverId &&
    activeChannelId === room?.channelId;

  const [collapsed, setCollapsed] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!room) {
      setCollapsed(false);
    }
  }, [room?.channelId, room]);

  useEffect(() => {
    function handleMove(e: PointerEvent) {
      const drag = dragRef.current;
      const el = cardRef.current;
      if (!drag || !el) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const rect = el.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - rect.width - 8);
      const maxY = Math.max(8, window.innerHeight - rect.height - 8);
      const nextX = Math.min(maxX, Math.max(8, drag.originX + dx));
      const nextY = Math.min(maxY, Math.max(8, drag.originY + dy));
      setPosition({ x: nextX, y: nextY });
    }

    function handleUp() {
      dragRef.current = null;
    }

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const shouldShow = Boolean(room && !isViewingVoiceRoom);
  const sortedParticipants = [...voice.participants].sort((a, b) => {
    if (a.speaking !== b.speaking) return a.speaking ? -1 : 1;
    if (a.userId === currentUserId) return -1;
    if (b.userId === currentUserId) return 1;
    return a.joinedAt - b.joinedAt;
  });
  const activeSpeakersCount = sortedParticipants.filter((p) => p.speaking).length;
  const visibleParticipants = sortedParticipants.slice(0, 6);
  const extraCount = Math.max(0, sortedParticipants.length - visibleParticipants.length);

  function startDragging(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement | null)?.closest('button')) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    setPosition({ x: rect.left, y: rect.top });
  }

  return createPortal(
    <AnimatePresence>
      {shouldShow && room && (
        <motion.div
          ref={cardRef}
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          style={
            position
              ? {
                  left: `${position.x}px`,
                  top: `${position.y}px`,
                }
              : undefined
          }
          className={`fixed z-[82] w-[min(310px,calc(100vw-1.25rem))] rounded-2xl discord-glass-popover border border-white/20 shadow-[0_18px_46px_rgba(0,0,0,0.68)] overflow-hidden select-none ${
            position
              ? ''
              : 'right-3 sm:right-5 bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))]'
          }`}
        >
          {/* Draggable Header */}
          <div
            onPointerDown={startDragging}
            className="px-3 py-2.5 bg-white/[0.04] border-b border-white/[0.08] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-emerald-300 leading-none truncate">
                  {voice.connectionState === 'reconnecting'
                    ? 'Reconnecting…'
                    : activeSpeakersCount > 0
                      ? `Voice Active · ${activeSpeakersCount} speaking`
                      : 'Voice Connected'}
                </p>
                <button
                  type="button"
                  onClick={() => onJumpToRoom(room.serverId, room.channelId)}
                  className="mt-0.5 text-xs font-semibold text-white hover:underline truncate flex items-center gap-1 cursor-pointer max-w-full"
                >
                  <span className="truncate">#{room.channelName}</span>
                  <span className="text-white/45 font-normal truncate">
                    · {room.serverName}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <GripHorizontal className="w-3.5 h-3.5 text-white/30 mr-1" />
              <Tooltip content={collapsed ? 'Expand overlay' : 'Minimize'} side="top">
                <button
                  type="button"
                  onClick={() => setCollapsed((v) => !v)}
                  aria-label={collapsed ? 'Expand voice overlay' : 'Collapse voice overlay'}
                  className="w-6 h-6 rounded-md flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  {collapsed ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </Tooltip>
              <Tooltip content="Return to Voice Channel" side="top">
                <button
                  type="button"
                  onClick={() => onJumpToRoom(room.serverId, room.channelId)}
                  aria-label="Jump to voice channel"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </Tooltip>
            </div>
          </div>

          {!collapsed && (
            <div className="p-2.5 space-y-2.5">
              {/* Live Participant Strip */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  {visibleParticipants.map((p) => {
                    const prof = allUsersMap.get(p.userId);
                    const label = prof?.displayName || prof?.username || 'Member';
                    return (
                      <Tooltip
                        key={p.userId}
                        content={`${label}${p.speaking ? ' (Speaking)' : p.muted ? ' (Muted)' : ''}`}
                        side="top"
                      >
                        <div
                          className={`relative rounded-full transition-shadow ${
                            p.speaking
                              ? 'ring-2 ring-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                              : 'ring-1 ring-white/15'
                          }`}
                        >
                          <AvatarMedia
                            avatarUrl={prof?.avatarUrl ?? null}
                            avatarColor={prof?.avatarColor ?? '#262626'}
                            avatarCrop={prof?.avatarCrop ?? DEFAULT_CROP}
                            sizeClass="w-7 h-7"
                            logoClass="w-4 h-4"
                          />
                          {(p.muted || p.deafened) && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#0a0c0e] border border-white/20 flex items-center justify-center text-rose-300">
                              {p.deafened ? (
                                <VolumeX className="w-2 h-2" />
                              ) : (
                                <MicOff className="w-2 h-2" />
                              )}
                            </span>
                          )}
                        </div>
                      </Tooltip>
                    );
                  })}
                  {extraCount > 0 && (
                    <span className="h-7 px-2 rounded-full bg-white/[0.08] border border-white/15 text-[10px] font-bold text-white/75 flex items-center justify-center">
                      +{extraCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium text-white/45 shrink-0 tabular-nums">
                  {sortedParticipants.length}{' '}
                  {sortedParticipants.length === 1 ? 'in call' : 'in call'}
                </span>
              </div>

              {/* Action Controls */}
              <div className="grid grid-cols-4 gap-1.5">
                <Tooltip content={voice.muted ? 'Unmute Mic' : 'Mute Mic'} side="top">
                  <button
                    type="button"
                    onClick={() => void voice.toggleMute()}
                    aria-label={voice.muted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      voice.muted || voice.deafened
                        ? 'bg-rose-500/25 border border-rose-400/35 text-rose-200 hover:bg-rose-500/35'
                        : 'bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-white/85'
                    }`}
                  >
                    {voice.muted || voice.deafened ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                </Tooltip>

                <Tooltip content={voice.deafened ? 'Undeafen' : 'Deafen'} side="top">
                  <button
                    type="button"
                    onClick={() => void voice.toggleDeafen()}
                    aria-label={voice.deafened ? 'Undeafen' : 'Deafen'}
                    className={`h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      voice.deafened
                        ? 'bg-rose-500/25 border border-rose-400/35 text-rose-200 hover:bg-rose-500/35'
                        : 'bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-white/85'
                    }`}
                  >
                    {voice.deafened ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Headphones className="w-4 h-4" />
                    )}
                  </button>
                </Tooltip>

                <Tooltip
                  content={voice.screenSharing ? 'Stop Screen Share' : 'Share Screen'}
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() =>
                      void (voice.screenSharing
                        ? voice.stopScreenShare()
                        : voice.startScreenShare())
                    }
                    aria-label={
                      voice.screenSharing ? 'Stop sharing screen' : 'Share screen'
                    }
                    className={`h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      voice.screenSharing
                        ? 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/35'
                        : 'bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-white/85'
                    }`}
                  >
                    {voice.screenSharing ? (
                      <MonitorOff className="w-4 h-4" />
                    ) : (
                      <MonitorUp className="w-4 h-4" />
                    )}
                  </button>
                </Tooltip>

                <Tooltip content="Disconnect Voice" side="top">
                  <button
                    type="button"
                    onClick={() => void voice.leaveChannel()}
                    aria-label="Disconnect voice"
                    className="h-8 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                  </button>
                </Tooltip>
              </div>
            </div>
          )}

          {collapsed && (
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-black/25">
              <div className="flex items-center gap-1.5 text-[11px] text-white/60">
                <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                <span className="tabular-nums">{sortedParticipants.length} connected</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void voice.toggleMute()}
                  className={`w-7 h-6 rounded-md flex items-center justify-center cursor-pointer ${
                    voice.muted || voice.deafened
                      ? 'bg-rose-500/25 text-rose-200'
                      : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.15]'
                  }`}
                >
                  {voice.muted || voice.deafened ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void voice.leaveChannel()}
                  className="w-7 h-6 rounded-md bg-rose-500/25 text-rose-200 hover:bg-rose-500/40 flex items-center justify-center cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
