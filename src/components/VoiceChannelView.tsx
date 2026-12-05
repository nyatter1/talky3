import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ExternalLink,
  Headphones,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  PictureInPicture2,
  Radio,
  Sparkles,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import type { ResolvedGuildTag, ServerProfile } from '../lib/servers';
import type { ServerChannelItem } from '../lib/serverStyles';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ChannelMessage } from '../lib/messages';
import type { ServerCustomEmoji } from '../lib/emojis';
import {
  canActOnMemberHierarchy,
  canUserConnectVoice,
  canUserDisconnectVoiceMembers,
  canUserMuteVoiceMembers,
  canUserScreenShareInVoice,
  canUserSpeakInVoice,
  canUserUseSoundboardInVoice,
  canUserVideoInVoice,
} from '../lib/roles';
import {
  STREAM_QUALITY_PRESETS,
  type StreamQualityPreset,
  type VoiceParticipantState,
  type VoiceSessionApi,
} from '../lib/voice';
import { AvatarMedia } from './ProfileMedia';
import { VerifiedBadgeInline } from './BadgeStrip';
import { ChannelChatView } from './ChannelChatView';
import { VoiceSoundboardPanel } from './VoiceSoundboardPanel';
import { getServerBoostPerks } from '../lib/serverBoosts';
import type { ContextMenuState } from './ContextMenu';

interface VoiceChannelViewProps {
  user: UserProfile;
  server: ServerProfile;
  availableCustomEmojis?: ServerCustomEmoji[];
  channel: ServerChannelItem;
  members: UserProfile[];
  allUsersMap: Map<string, UserProfile>;
  channelParticipants: VoiceParticipantState[];
  voice: VoiceSessionApi;
  audioPlaybackBlocked?: boolean;
  onUnlockAudio?: () => void;
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  resolveGuildTag?: (targetUser: UserProfile) => ResolvedGuildTag | null;
  jumpTarget?: { messageId: string; nonce: number } | null;
  pendingInsertText?: { text: string; nonce: number } | null;
  onMessagesChange?: (messages: ChannelMessage[]) => void;
  onSelectAuthor: (authorId: string) => void;
  onSelectChannel?: (channelId: string) => void;
  onOpenContextMenu?: (menu: ContextMenuState) => void;
  onOpenUserContextMenu?: (
    userId: string,
    coords: { x: number; y: number },
  ) => void;
}

interface StreamTileMediaProps {
  stream: MediaStream;
  isLocal: boolean;
  muted?: boolean;
  volume?: number;
  fit?: 'contain' | 'cover';
  className?: string;
  onResolutionChange?: (dims: { width: number; height: number }) => void;
  videoRefExternal?: React.RefObject<HTMLVideoElement | null>;
}

function StreamVideoElement({
  stream,
  isLocal,
  muted = false,
  volume = 1,
  fit = 'contain',
  className = '',
  onResolutionChange,
  videoRefExternal,
}: StreamTileMediaProps) {
  const internalRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = videoRefExternal || internalRef;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = isLocal || muted;
    if (!isLocal) {
      el.volume = Math.max(0, Math.min(1, volume));
    }
    el.play().catch(() => {
      // If unmuted autoplay is blocked, mute video element so video frames render immediately
      el.muted = true;
      el.play().catch(() => {});
    });
  }, [stream, isLocal, muted, volume, videoRef]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={isLocal || muted}
      onLoadedMetadata={(e) => {
        const v = e.currentTarget;
        if (v.videoWidth > 0 && v.videoHeight > 0) {
          onResolutionChange?.({ width: v.videoWidth, height: v.videoHeight });
        }
      }}
      onResize={(e) => {
        const v = e.currentTarget;
        if (v.videoWidth > 0 && v.videoHeight > 0) {
          onResolutionChange?.({ width: v.videoWidth, height: v.videoHeight });
        }
      }}
      className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${className}`}
    />
  );
}

interface ActiveStreamEntry {
  key: string;
  userId: string;
  kind: 'screen' | 'camera';
  stream: MediaStream;
  isLocal: boolean;
  quality: StreamQualityPreset;
  reportedWidth?: number | null;
  reportedHeight?: number | null;
  reportedFps?: number | null;
}

const QUALITY_OPTIONS: StreamQualityPreset[] = ['4k60', '1440p60', '1080p60', '720p30'];

export function VoiceChannelView({
  user,
  server,
  availableCustomEmojis,
  channel,
  members,
  allUsersMap,
  channelParticipants,
  voice,
  audioPlaybackBlocked = false,
  onUnlockAudio,
  globalBadges,
  globalRanks,
  resolveGuildTag,
  jumpTarget,
  pendingInsertText,
  onMessagesChange,
  onSelectAuthor,
  onSelectChannel,
  onOpenContextMenu,
  onOpenUserContextMenu,
}: VoiceChannelViewProps) {
  const [showVoiceChat, setShowVoiceChat] = useState(true);
  const [mobileView, setMobileView] = useState<'stage' | 'chat'>('stage');
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [spotlightKey, setSpotlightKey] = useState<string | null>(null);
  const [streamVolume, setStreamVolume] = useState(0.85);
  const [streamMuted, setStreamMuted] = useState(false);
  const [spotlightResolution, setSpotlightResolution] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const spotlightVideoRef = useRef<HTMLVideoElement | null>(null);
  const qualityMenuRef = useRef<HTMLDivElement>(null);

  const isConnectedHere =
    voice.connectedRoom?.serverId === server.id &&
    voice.connectedRoom?.channelId === channel.id;

  const isConnectedElsewhere =
    Boolean(voice.connectedRoom) && !isConnectedHere;

  const canConnect = useMemo(
    () => canUserConnectVoice(user, server, channel),
    [user, server, channel],
  );
  const canSpeak = useMemo(
    () => canUserSpeakInVoice(user, server, channel),
    [user, server, channel],
  );
  const canVideo = useMemo(
    () => canUserVideoInVoice(user, server, channel),
    [user, server, channel],
  );
  const canScreenShare = useMemo(
    () => canUserScreenShareInVoice(user, server, channel),
    [user, server, channel],
  );
  const canMuteOthers = useMemo(
    () => canUserMuteVoiceMembers(user, server, channel),
    [user, server, channel],
  );
  const canDisconnectOthers = useMemo(
    () => canUserDisconnectVoiceMembers(user, server, channel),
    [user, server, channel],
  );
  const canUseSoundboard = useMemo(
    () => canUserUseSoundboardInVoice(user, server, channel),
    [user, server, channel],
  );

  useEffect(() => {
    if (!isConnectedHere) return;
    if (!canConnect) {
      void voice.leaveChannel();
      return;
    }
    voice.updateChannelPermissions({
      canSpeak,
      canVideo,
      canScreenShare,
    });
  }, [isConnectedHere, canConnect, canSpeak, canVideo, canScreenShare, voice]);

  const effectiveParticipants = useMemo(() => {
    if (!isConnectedHere) return channelParticipants;
    if (voice.participants.length > 0) return voice.participants;
    return channelParticipants;
  }, [isConnectedHere, voice.participants, channelParticipants]);

  const resolveUser = (uid: string): UserProfile => {
    if (uid === user.id) return user;
    return (
      allUsersMap.get(uid) ||
      members.find((m) => m.id === uid) || {
        id: uid,
        email: '',
        displayName: 'Member',
        username: 'member',
        pronouns: '',
        aboutMe: '',
        avatarColor: '#525252',
        avatarUrl: null,
        avatarCrop: { scale: 1, x: 0, y: 0 },
        bannerColor: '#1a1a1a',
        bannerUrl: null,
        bannerCrop: { scale: 1, x: 0, y: 0 },
        profileBgUrl: null,
        profileBgCrop: { scale: 1, x: 0, y: 0 },
        profileEffectId: null,
        avatarDecorationId: null,
        profileFrameId: null,
        nameplateId: null,
        petId: null,
        profileAnimationId: null,
      }
    );
  };

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        qualityMenuRef.current &&
        !qualityMenuRef.current.contains(e.target as Node)
      ) {
        setQualityMenuOpen(false);
      }
    }
    if (qualityMenuOpen) {
      window.addEventListener('mousedown', handleOutsideClick);
      return () => window.removeEventListener('mousedown', handleOutsideClick);
    }
  }, [qualityMenuOpen]);

  const activeStreams = useMemo<ActiveStreamEntry[]>(() => {
    if (!isConnectedHere) return [];
    const list: ActiveStreamEntry[] = [];
    const selfParticipant = effectiveParticipants.find((p) => p.userId === user.id);

    if (voice.screenSharing && voice.localScreenStream) {
      list.push({
        key: `${user.id}:screen`,
        userId: user.id,
        kind: 'screen',
        stream: voice.localScreenStream,
        isLocal: true,
        quality: voice.streamQuality,
        reportedWidth: selfParticipant?.screenWidth ?? null,
        reportedHeight: selfParticipant?.screenHeight ?? null,
        reportedFps: selfParticipant?.screenFps ?? null,
      });
    }
    if (voice.cameraOn && voice.localCameraStream) {
      list.push({
        key: `${user.id}:camera`,
        userId: user.id,
        kind: 'camera',
        stream: voice.localCameraStream,
        isLocal: true,
        quality: voice.streamQuality,
      });
    }

    for (const p of effectiveParticipants) {
      if (p.userId === user.id) continue;
      const media = voice.remoteStreams[p.userId];
      if (!media) continue;
      if (media.screenStream) {
        list.push({
          key: `${p.userId}:screen`,
          userId: p.userId,
          kind: 'screen',
          stream: media.screenStream,
          isLocal: false,
          quality: p.streamQuality,
          reportedWidth: p.screenWidth ?? null,
          reportedHeight: p.screenHeight ?? null,
          reportedFps: p.screenFps ?? null,
        });
      }
      if (media.cameraStream) {
        list.push({
          key: `${p.userId}:camera`,
          userId: p.userId,
          kind: 'camera',
          stream: media.cameraStream,
          isLocal: false,
          quality: p.streamQuality,
        });
      }
    }

    return list;
  }, [
    isConnectedHere,
    effectiveParticipants,
    user.id,
    voice.screenSharing,
    voice.localScreenStream,
    voice.cameraOn,
    voice.localCameraStream,
    voice.streamQuality,
    voice.remoteStreams,
  ]);

  const spotlightStream = useMemo(() => {
    if (activeStreams.length === 0) return null;
    if (spotlightKey) {
      const found = activeStreams.find((s) => s.key === spotlightKey);
      if (found) return found;
    }
    return (
      activeStreams.find((s) => s.kind === 'screen' && !s.isLocal) ||
      activeStreams.find((s) => s.kind === 'screen') ||
      activeStreams.find((s) => s.kind === 'camera' && !s.isLocal) ||
      activeStreams[0]
    );
  }, [activeStreams, spotlightKey]);

  useEffect(() => {
    setSpotlightResolution(null);
  }, [spotlightStream?.key]);

  function handleJoin() {
    if (!canConnect) return;
    onUnlockAudio?.();
    void voice.joinChannel(
      {
        serverId: server.id,
        serverName: server.name,
        channelId: channel.id,
        channelName: channel.name,
      },
      {
        canSpeak,
        canVideo,
        canScreenShare,
      },
    );
  }

  function handleFullscreen() {
    const target = stageContainerRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      target.requestFullscreen?.().catch(() => {});
    }
  }

  async function handlePiP() {
    const v = spotlightVideoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (v.requestPictureInPicture) {
        await v.requestPictureInPicture();
      }
    } catch {
      // Browser may block PiP if unsupported
    }
  }

  const activeQualityCfg = STREAM_QUALITY_PRESETS[voice.streamQuality];

  const spotlightUser = spotlightStream ? resolveUser(spotlightStream.userId) : null;
  const spotlightCfg = spotlightStream
    ? STREAM_QUALITY_PRESETS[spotlightStream.quality]
    : activeQualityCfg;
  const spotlightResLabel = spotlightResolution
    ? `${spotlightResolution.width}×${spotlightResolution.height}`
    : spotlightStream?.reportedWidth && spotlightStream?.reportedHeight
      ? `${spotlightStream.reportedWidth}×${spotlightStream.reportedHeight}`
      : `${spotlightCfg.width}×${spotlightCfg.height}`;
  const isSpotlight4k =
    spotlightStream?.quality === '4k60' ||
    (spotlightResolution?.height ?? 0) >= 2000 ||
    (spotlightStream?.reportedHeight ?? 0) >= 2000;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative z-10">
      {/* Mobile Stage / Voice Chat Switcher */}
      <div className="lg:hidden shrink-0 px-3 py-2 border-b border-white/10 bg-black/35 flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/45 border border-white/10 flex-1 max-w-[260px]">
          <button
            type="button"
            onClick={() => setMobileView('stage')}
            className={`py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileView === 'stage'
                ? 'bg-white/[0.15] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Voice Stage</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('chat')}
            className={`py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileView === 'chat'
                ? 'bg-white/[0.15] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Voice Chat</span>
          </button>
        </div>

        {isConnectedHere ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
        ) : (
          <button
            type="button"
            disabled={!canConnect}
            onClick={handleJoin}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/90 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-white/40 disabled:cursor-not-allowed text-black text-xs font-bold transition-colors cursor-pointer"
          >
            {canConnect ? 'Join Voice' : 'Connect Restricted'}
          </button>
        )}
      </div>

      {/* Main Voice & 4K Streaming Stage */}
      <div
        className={`${
          mobileView === 'stage' ? 'flex' : 'hidden lg:flex'
        } flex-1 min-w-0 min-h-0 flex-col justify-between bg-gradient-to-b from-black/45 via-black/30 to-black/55 overflow-hidden`}
      >
        {/* Top Stage Bar */}
        <div className="shrink-0 px-4 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-black/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                isConnectedHere
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                  : 'bg-white/[0.06] border-white/15 text-white/75'
              }`}
            >
              <Radio className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white truncate">
                  {isConnectedHere
                    ? voice.connectionState === 'connecting'
                      ? 'Connecting to Voice…'
                      : 'Voice Connected'
                    : isConnectedElsewhere
                      ? `Connected to #${voice.connectedRoom?.channelName}`
                      : 'Voice & 4K Stream Stage'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/[0.1] border border-white/20 text-[10px] font-bold tracking-wider uppercase text-white/90">
                  {activeQualityCfg.badge}
                </span>
              </div>
              <p className="text-[11px] text-white/50 truncate">
                {effectiveParticipants.length === 0
                  ? 'No one in voice yet'
                  : `${effectiveParticipants.length} ${
                      effectiveParticipants.length === 1 ? 'member' : 'members'
                    } in voice`}
                {activeStreams.length > 0 &&
                  ` · ${activeStreams.length} active ${
                    activeStreams.length === 1 ? 'stream' : 'streams'
                  }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isConnectedHere && audioPlaybackBlocked && onUnlockAudio && (
              <button
                type="button"
                onClick={onUnlockAudio}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer animate-pulse"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Enable Audio</span>
              </button>
            )}

            {!isConnectedHere && (
              <button
                type="button"
                disabled={!canConnect}
                onClick={handleJoin}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-white/40 disabled:shadow-none disabled:cursor-not-allowed text-black text-xs font-bold transition-colors cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.28)]"
              >
                {!canConnect
                  ? 'Connect Restricted'
                  : isConnectedElsewhere
                    ? 'Switch to Channel'
                    : 'Join Voice'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowVoiceChat((v) => !v)}
              className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showVoiceChat
                  ? 'bg-white/[0.14] border-white/30 text-white'
                  : 'bg-black/35 border-white/15 text-white/70 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{showVoiceChat ? 'Hide Voice Chat' : 'Voice Chat'}</span>
            </button>
          </div>
        </div>

        {/* Error / Status Banner */}
        {(voice.micError || voice.mediaError) && (
          <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/30 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-200">
            <span className="flex-1 min-w-[200px] leading-relaxed">
              {voice.mediaError || voice.micError}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {voice.screenShareBlockedByEmbed && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white text-black font-bold text-[11px] inline-flex items-center gap-1 hover:bg-white/90 transition-colors"
                >
                  <span>Open in New Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={voice.clearErrors}
                className="text-amber-200/75 hover:text-white shrink-0 cursor-pointer p-1"
                aria-label="Dismiss alert"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Stage Content: Spotlight 4K Stream + Participant Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {spotlightStream && spotlightUser && (
            <div
              ref={stageContainerRef}
              className="mac-glass rounded-2xl overflow-hidden border border-white/15 shadow-2xl flex flex-col bg-black/80"
            >
              <div className="relative aspect-video w-full max-h-[54vh] bg-black flex items-center justify-center overflow-hidden">
                <StreamVideoElement
                  key={`${spotlightStream.key}_${spotlightStream.stream.id}`}
                  stream={spotlightStream.stream}
                  isLocal={spotlightStream.isLocal}
                  muted={
                    spotlightStream.kind === 'camera' ||
                    streamMuted ||
                    voice.deafened
                  }
                  volume={streamVolume}
                  fit="contain"
                  videoRefExternal={spotlightVideoRef}
                  onResolutionChange={setSpotlightResolution}
                />

                {/* Top Overlay Badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="flex items-center gap-2 pointer-events-auto bg-black/70 backdrop-blur-md border border-white/15 rounded-full pl-1.5 pr-3 py-1">
                    <AvatarMedia
                      avatarUrl={spotlightUser.avatarUrl}
                      avatarColor={spotlightUser.avatarColor}
                      avatarCrop={spotlightUser.avatarCrop}
                      sizeClass="w-5 h-5"
                      logoClass="w-3.5 h-3.5"
                    />
                    <span className="text-xs font-semibold text-white truncate max-w-[140px]">
                      {spotlightUser.displayName || spotlightUser.username}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-extrabold uppercase tracking-wider">
                      LIVE
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider tabular-nums ${
                        isSpotlight4k
                          ? 'bg-white text-black'
                          : 'bg-white/15 text-white'
                      }`}
                    >
                      {spotlightStream.kind === 'camera'
                        ? 'CAMERA'
                        : isSpotlight4k
                          ? '4K UHD'
                          : spotlightCfg.badge}{' '}
                      · {spotlightResLabel}
                      {spotlightStream.reportedFps ? ` @ ${spotlightStream.reportedFps}fps` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    {!spotlightStream.isLocal && spotlightStream.kind === 'screen' && (
                      <div className="hidden sm:flex items-center gap-1.5 bg-black/70 backdrop-blur-md border border-white/15 rounded-full px-2.5 py-1">
                        <button
                          type="button"
                          onClick={() => setStreamMuted((m) => !m)}
                          className="text-white/80 hover:text-white cursor-pointer"
                          title={streamMuted ? 'Unmute stream audio' : 'Mute stream audio'}
                        >
                          {streamMuted ? (
                            <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={streamMuted ? 0 : streamVolume}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setStreamVolume(val);
                            if (val > 0 && streamMuted) setStreamMuted(false);
                          }}
                          aria-label="Stream volume"
                          className="w-16 accent-white cursor-pointer"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handlePiP}
                      title="Picture in Picture"
                      className="w-8 h-8 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <PictureInPicture2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleFullscreen}
                      title="Fullscreen"
                      className="w-8 h-8 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Stream Switcher Strip if multiple streams are active */}
              {activeStreams.length > 1 && (
                <div className="px-3 py-2 border-t border-white/10 bg-black/60 flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 shrink-0">
                    Active Streams
                  </span>
                  {activeStreams.map((entry) => {
                    const ownerUser = resolveUser(entry.userId);
                    const isFocused = spotlightStream.key === entry.key;
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => setSpotlightKey(entry.key)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                          isFocused
                            ? 'bg-white/[0.16] border-white/45 text-white'
                            : 'bg-black/40 border-white/10 text-white/65 hover:text-white'
                        }`}
                      >
                        {entry.kind === 'screen' ? (
                          <MonitorUp className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Video className="w-3 h-3 text-sky-300" />
                        )}
                        <span className="truncate max-w-[110px]">
                          {ownerUser.displayName || ownerUser.username}
                        </span>
                        <span className="text-[10px] text-white/50">
                          {entry.kind === 'screen' ? 'Screen' : 'Cam'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Participant Cards Grid or Empty Join Prompt */}
          {effectiveParticipants.length === 0 ? (
            <div className="h-full min-h-[260px] flex items-center justify-center">
              <div className="mac-glass-subtle max-w-md w-full rounded-2xl border border-white/12 p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-white/[0.08] border border-white/15 flex items-center justify-center">
                  <Volume2 className="w-7 h-7 text-white" />
                </div>
                <div className="space-y-1.5">
                  <h3
                    className="text-lg font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    #{channel.name}
                  </h3>
                  <p className="text-xs text-white/60 leading-relaxed">
                    Start a voice call, share your screen in crisp{' '}
                    <span className="text-white font-semibold">4K 60fps</span>, or message in the voice chat on the right.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canConnect}
                    onClick={handleJoin}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-white/45 disabled:shadow-none disabled:cursor-not-allowed text-black text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shadow-[0_0_24px_rgba(16,185,129,0.28)]"
                  >
                    <Mic className="w-4 h-4" />
                    <span>
                      {canConnect
                        ? 'Join Voice Channel'
                        : 'You do not have permission to connect'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-3 ${
                effectiveParticipants.length === 1
                  ? 'grid-cols-1 max-w-md mx-auto'
                  : effectiveParticipants.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
              }`}
            >
              {effectiveParticipants.map((p) => {
                const pUser = resolveUser(p.userId);
                const isSelf = p.userId === user.id;
                const camStream = isSelf
                  ? voice.localCameraStream
                  : voice.remoteStreams[p.userId]?.cameraStream || null;
                const scrStream = isSelf
                  ? voice.localScreenStream
                  : voice.remoteStreams[p.userId]?.screenStream || null;
                const tileVideoStream = camStream || scrStream;
                const isTileScreen = !camStream && Boolean(scrStream);
                const peerIce = !isSelf ? voice.peerStates[p.userId] : undefined;

                return (
                  <div
                    key={p.userId}
                    onClick={() => {
                      if (scrStream) {
                        setSpotlightKey(`${p.userId}:screen`);
                      } else if (camStream) {
                        setSpotlightKey(`${p.userId}:camera`);
                      } else {
                        onSelectAuthor(p.userId);
                      }
                    }}
                    className={`relative rounded-2xl border overflow-hidden transition-all cursor-pointer group ${
                      tileVideoStream ? 'aspect-video' : 'min-h-[168px]'
                    } ${
                      p.speaking
                        ? 'border-emerald-400/80 ring-2 ring-emerald-400/60 shadow-[0_0_24px_rgba(52,211,153,0.25)] bg-black/60'
                        : 'border-white/12 hover:border-white/25 bg-black/45'
                    }`}
                  >
                    {tileVideoStream ? (
                      <StreamVideoElement
                        key={`${p.userId}_${tileVideoStream.id}`}
                        stream={tileVideoStream}
                        isLocal={isSelf}
                        muted
                        fit={isTileScreen ? 'contain' : 'cover'}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-5 gap-2.5 bg-gradient-to-b from-white/[0.04] to-transparent">
                        <div
                          className={`rounded-full transition-shadow ${
                            p.speaking
                              ? 'ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.65)]'
                              : ''
                          }`}
                        >
                          <AvatarMedia
                            avatarUrl={pUser.avatarUrl}
                            avatarColor={pUser.avatarColor}
                            avatarCrop={pUser.avatarCrop}
                            sizeClass="w-16 h-16"
                            logoClass="w-10 h-10"
                          />
                        </div>
                        {!isSelf && isConnectedHere && peerIce && peerIce !== 'connected' && peerIce !== 'completed' && (
                          <span className="text-[10px] font-medium text-white/45">
                            {peerIce === 'failed'
                              ? 'Reconnecting peer…'
                              : 'Connecting peer…'}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Moderator Voice Controls (Top Left) */}
                    {!isSelf &&
                      isConnectedHere &&
                      (canMuteOthers || canDisconnectOthers) &&
                      canActOnMemberHierarchy(user, server, p.userId, pUser) && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2.5 left-2.5 flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity z-20"
                        >
                          {canMuteOthers && (
                            <button
                              type="button"
                              onClick={() =>
                                void voice.muteParticipant(p.userId, !p.serverMuted)
                              }
                              title={p.serverMuted ? 'Server Unmute' : 'Server Mute'}
                              aria-label={p.serverMuted ? 'Server Unmute' : 'Server Mute'}
                              className={`w-7 h-7 rounded-full border backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                                p.serverMuted
                                  ? 'bg-rose-500/85 border-rose-300 text-white'
                                  : 'bg-black/75 border-white/20 text-white/80 hover:text-white hover:bg-black/90'
                              }`}
                            >
                              {p.serverMuted ? (
                                <Mic className="w-3.5 h-3.5" />
                              ) : (
                                <MicOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {canDisconnectOthers && (
                            <button
                              type="button"
                              onClick={() => void voice.disconnectParticipant(p.userId)}
                              title="Disconnect Member"
                              aria-label="Disconnect Member"
                              className="w-7 h-7 rounded-full bg-black/75 hover:bg-rose-500/90 border border-white/20 hover:border-rose-300 text-rose-300 hover:text-white backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <PhoneOff className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                    {/* Top Right Stream Badges */}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      {p.serverMuted && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/85 text-white text-[9.5px] font-bold uppercase tracking-wider shadow">
                          Server Muted
                        </span>
                      )}
                      {p.screenSharing && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[9.5px] font-extrabold uppercase tracking-wider shadow">
                          {p.streamQuality === '4k60' ? '4K LIVE' : 'LIVE'}
                        </span>
                      )}
                      {p.cameraOn && (
                        <span className="w-6 h-6 rounded-full bg-black/70 border border-white/15 flex items-center justify-center text-sky-300">
                          <Video className="w-3 h-3" />
                        </span>
                      )}
                    </div>

                    {/* Bottom Name & Mic/Deafen Pill */}
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 min-w-0">
                        <span className="text-xs font-semibold text-white truncate">
                          {pUser.displayName || pUser.username}
                        </span>
                        {isSelf && (
                          <span className="text-[10px] text-white/50 shrink-0">(You)</span>
                        )}
                        <VerifiedBadgeInline verified={pUser.verified} size="xs" />
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {p.deafened ? (
                          <span
                            title="Deafened"
                            className="w-7 h-7 rounded-full bg-rose-500/85 text-white flex items-center justify-center shadow"
                          >
                            <Headphones className="w-3.5 h-3.5" />
                          </span>
                        ) : p.muted ? (
                          <span
                            title="Muted"
                            className="w-7 h-7 rounded-full bg-black/75 border border-white/15 text-rose-300 flex items-center justify-center"
                          >
                            <MicOff className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <span
                            title={p.speaking ? 'Speaking' : 'Mic Active'}
                            className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                              p.speaking
                                ? 'bg-emerald-500 text-black border-emerald-300'
                                : 'bg-black/70 text-white/75 border-white/15'
                            }`}
                          >
                            <Mic className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Voice & 4K Stream Controls Dock */}
        <div className="shrink-0 px-3 sm:px-5 py-3 border-t border-white/[0.08] bg-black/45 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5">
          {isConnectedHere ? (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Mic Toggle + Live Audio Level Ring */}
                <button
                  type="button"
                  disabled={(voice.muted || voice.deafened) && (!canSpeak || voice.serverMuted)}
                  title={
                    voice.serverMuted
                      ? 'Muted by a moderator'
                      : !canSpeak
                        ? 'You do not have permission to speak here'
                        : undefined
                  }
                  onClick={() => {
                    onUnlockAudio?.();
                    void voice.toggleMute();
                  }}
                  className={`relative h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                    voice.muted || voice.deafened
                      ? 'bg-rose-500/20 border-rose-400/40 text-rose-200 hover:bg-rose-500/30'
                      : 'bg-white/[0.1] border-white/20 text-white hover:bg-white/[0.16]'
                  }`}
                >
                  {voice.muted || voice.deafened ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4 text-emerald-300" />
                  )}
                  <span className="hidden sm:inline">
                    {voice.serverMuted
                      ? 'Server Muted'
                      : voice.muted || voice.deafened
                        ? 'Unmute'
                        : 'Mute'}
                  </span>
                  {!voice.muted && !voice.deafened && (
                    <span
                      className="w-1.5 h-3 rounded-full bg-white/15 overflow-hidden flex items-end"
                      aria-hidden="true"
                    >
                      <span
                        className="w-full bg-emerald-400 transition-all duration-75"
                        style={{ height: `${Math.round(voice.audioLevel * 100)}%` }}
                      />
                    </span>
                  )}
                </button>

                {/* Deafen Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    onUnlockAudio?.();
                    void voice.toggleDeafen();
                  }}
                  className={`h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                    voice.deafened
                      ? 'bg-rose-500/20 border-rose-400/40 text-rose-200 hover:bg-rose-500/30'
                      : 'bg-white/[0.08] border-white/15 text-white/85 hover:text-white hover:bg-white/[0.14]'
                  }`}
                >
                  <Headphones className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {voice.deafened ? 'Undeafen' : 'Deafen'}
                  </span>
                </button>

                {/* Camera Toggle */}
                <button
                  type="button"
                  disabled={!voice.cameraOn && !canVideo}
                  title={
                    !voice.cameraOn && !canVideo
                      ? 'You do not have permission to use camera here'
                      : undefined
                  }
                  onClick={() => {
                    onUnlockAudio?.();
                    void voice.toggleCamera();
                  }}
                  className={`h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                    voice.cameraOn
                      ? 'bg-sky-500/20 border-sky-400/45 text-sky-200 hover:bg-sky-500/30'
                      : 'bg-white/[0.08] border-white/15 text-white/85 hover:text-white hover:bg-white/[0.14]'
                  }`}
                >
                  {voice.cameraOn ? (
                    <Video className="w-4 h-4" />
                  ) : (
                    <VideoOff className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">
                    {voice.cameraOn ? 'Camera On' : 'Camera'}
                  </span>
                </button>

                {/* Screen Share + 4K Quality Picker */}
                <div className="relative flex items-center" ref={qualityMenuRef}>
                  <button
                    type="button"
                    disabled={!voice.screenSharing && !canScreenShare}
                    title={
                      !voice.screenSharing && !canScreenShare
                        ? 'You do not have permission to share your screen here'
                        : undefined
                    }
                    onClick={() => {
                      onUnlockAudio?.();
                      if (voice.screenSharing) {
                        void voice.stopScreenShare();
                      } else {
                        void voice.startScreenShare();
                      }
                    }}
                    className={`h-10 pl-3.5 pr-3 rounded-l-xl border text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                      voice.screenSharing
                        ? 'bg-emerald-500 text-black border-emerald-300 hover:bg-emerald-400'
                        : 'bg-white/[0.12] border-white/25 text-white hover:bg-white/[0.18]'
                    }`}
                  >
                    {voice.screenSharing ? (
                      <MonitorOff className="w-4 h-4" />
                    ) : (
                      <MonitorUp className="w-4 h-4" />
                    )}
                    <span>
                      {voice.screenSharing ? 'Stop Share' : 'Share Screen'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQualityMenuOpen((v) => !v)}
                    title="Select Stream Quality (up to 4K 60fps)"
                    className={`h-10 px-2.5 rounded-r-xl border border-l-0 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                      voice.screenSharing
                        ? 'bg-emerald-600 text-white border-emerald-300 hover:bg-emerald-500'
                        : 'bg-black/45 border-white/25 text-white/90 hover:bg-white/[0.12]'
                    }`}
                  >
                    <span>{activeQualityCfg.badge}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {qualityMenuOpen && (
                    <div className="absolute bottom-12 left-0 w-64 discord-glass-popover rounded-xl p-1.5 shadow-2xl z-40">
                      <div className="px-2.5 py-1.5 flex items-center gap-1.5 border-b border-white/10 mb-1">
                        <Sparkles className="w-3.5 h-3.5 text-white/80" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/65">
                          Stream Quality
                        </span>
                      </div>
                      {QUALITY_OPTIONS.map((qid) => {
                        const opt = STREAM_QUALITY_PRESETS[qid];
                        const selected = voice.streamQuality === qid;
                        return (
                          <button
                            key={qid}
                            type="button"
                            onClick={() => {
                              setQualityMenuOpen(false);
                              void voice.setStreamQuality(qid);
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-white/[0.15] text-white font-semibold'
                                : 'text-white/75 hover:text-white hover:bg-white/[0.08]'
                            }`}
                          >
                            <div>
                              <p className="font-semibold">{opt.label}</p>
                              <p className="text-[10px] text-white/45">
                                Up to {Math.round(opt.maxBitrate / 1_000_000)} Mbps bitrate
                              </p>
                            </div>
                            {selected && <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Voice Soundboard */}
                {canUseSoundboard && (() => {
                  const boostPerks = getServerBoostPerks(server);
                  return (
                    <VoiceSoundboardPanel
                      serverId={server.id}
                      channelId={channel.id}
                      user={user}
                      deafened={voice.deafened}
                      boostLevel={boostPerks.level}
                      soundboardCount={boostPerks.soundboardCount}
                      cooldownMs={boostPerks.soundboardCooldownMs}
                    />
                  );
                })()}
              </div>

              <button
                type="button"
                onClick={() => void voice.leaveChannel()}
                className="h-10 px-4 rounded-xl bg-rose-500/90 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Disconnect</span>
              </button>
            </>
          ) : (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-white/65">
                <Sparkles className="w-4 h-4 text-white/80" />
                <span>
                  Stream preset:{' '}
                  <strong className="text-white">{activeQualityCfg.label}</strong>
                </span>
                <div className="flex items-center gap-1 ml-1">
                  {QUALITY_OPTIONS.map((qid) => (
                    <button
                      key={qid}
                      type="button"
                      onClick={() => void voice.setStreamQuality(qid)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                        voice.streamQuality === qid
                          ? 'bg-white text-black border-white'
                          : 'bg-black/40 text-white/65 border-white/15 hover:text-white'
                      }`}
                    >
                      {STREAM_QUALITY_PRESETS[qid].badge}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={!canConnect}
                onClick={handleJoin}
                className="h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-white/40 disabled:cursor-not-allowed text-black text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>
                  {!canConnect
                    ? 'Connect Restricted'
                    : isConnectedElsewhere
                      ? 'Switch Here'
                      : 'Join Voice'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Integrated Voice Chat Pane */}
      <div
        className={`${
          mobileView === 'chat'
            ? 'flex flex-1 min-h-0'
            : showVoiceChat
              ? 'hidden lg:flex lg:w-[350px] xl:w-[390px] shrink-0 border-l border-white/[0.08]'
              : 'hidden'
        } flex-col min-h-0 bg-black/25`}
      >
        <div className="hidden lg:flex h-10 shrink-0 px-3.5 border-b border-white/[0.08] items-center justify-between gap-2 bg-black/25">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-3.5 h-3.5 text-white/70 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-white/85 truncate">
              Voice Chat
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowVoiceChat(false)}
            className="text-white/45 hover:text-white p-1 rounded cursor-pointer"
            title="Hide Voice Chat"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <ChannelChatView
          key={`${server.id}_${channel.id}_voice_chat`}
          user={user}
          server={server}
          availableCustomEmojis={availableCustomEmojis}
          channel={channel}
          members={members}
          globalBadges={globalBadges}
          globalRanks={globalRanks}
          resolveGuildTag={resolveGuildTag}
          jumpTarget={jumpTarget}
          pendingInsertText={pendingInsertText}
          onMessagesChange={onMessagesChange}
          onSelectAuthor={onSelectAuthor}
          onSelectChannel={onSelectChannel}
          onOpenContextMenu={onOpenContextMenu}
          onOpenUserContextMenu={onOpenUserContextMenu}
        />
      </div>
    </div>
  );
}

interface RemotePeerAudioElementProps {
  stream: MediaStream;
  deafened: boolean;
  volume: number;
  unlockNonce: number;
  onPlaybackBlockedChange: (blocked: boolean) => void;
}

function RemotePeerAudioElement({
  stream,
  deafened,
  volume,
  unlockNonce,
  onPlaybackBlockedChange,
}: RemotePeerAudioElementProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = deafened;
    el.volume = Math.max(0, Math.min(1, volume));
    el.play()
      .then(() => {
        onPlaybackBlockedChange(false);
      })
      .catch(() => {
        onPlaybackBlockedChange(true);
      });
  }, [stream, deafened, volume, unlockNonce, onPlaybackBlockedChange]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      muted={deafened}
      className="hidden"
    />
  );
}

export function RemoteVoiceAudioLayer({
  remoteStreams,
  deafened,
  volume,
  unlockNonce,
  onPlaybackBlockedChange,
}: {
  remoteStreams: VoiceSessionApi['remoteStreams'];
  deafened: boolean;
  volume: number;
  unlockNonce: number;
  onPlaybackBlockedChange: (blocked: boolean) => void;
}) {
  const entries = Object.entries(remoteStreams).filter(
    ([, media]) => Boolean(media.audioStream),
  );

  if (entries.length === 0) return null;

  return (
    <div aria-hidden="true" className="hidden">
      {entries.map(([peerId, media]) =>
        media.audioStream ? (
          <RemotePeerAudioElement
            key={`${peerId}_${media.audioStream.id}`}
            stream={media.audioStream}
            deafened={deafened}
            volume={volume}
            unlockNonce={unlockNonce}
            onPlaybackBlockedChange={onPlaybackBlockedChange}
          />
        ) : null,
      )}
    </div>
  );
}
