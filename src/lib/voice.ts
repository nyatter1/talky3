import { useCallback, useEffect, useRef, useState } from 'react';
import {
  dbOnDisconnect,
  dbOnValue,
  dbPush,
  dbRef,
  dbRemove,
  dbSet,
  dbUpdate,
} from './rtdb';

export type StreamQualityPreset = '4k60' | '1440p60' | '1080p60' | '720p30';

export interface StreamQualityConfig {
  id: StreamQualityPreset;
  label: string;
  shortLabel: string;
  badge: string;
  width: number;
  height: number;
  frameRate: number;
  maxBitrate: number;
}

export const STREAM_QUALITY_PRESETS: Record<StreamQualityPreset, StreamQualityConfig> = {
  '4k60': {
    id: '4k60',
    label: '4K Ultra HD (2160p · 60fps)',
    shortLabel: '4K 60fps',
    badge: '4K UHD',
    width: 3840,
    height: 2160,
    frameRate: 60,
    maxBitrate: 20_000_000,
  },
  '1440p60': {
    id: '1440p60',
    label: '1440p QHD (60fps)',
    shortLabel: '1440p 60fps',
    badge: '1440p',
    width: 2560,
    height: 1440,
    frameRate: 60,
    maxBitrate: 10_000_000,
  },
  '1080p60': {
    id: '1080p60',
    label: '1080p Full HD (60fps)',
    shortLabel: '1080p 60fps',
    badge: '1080p',
    width: 1920,
    height: 1080,
    frameRate: 60,
    maxBitrate: 6_000_000,
  },
  '720p30': {
    id: '720p30',
    label: '720p Smooth (30fps)',
    shortLabel: '720p 30fps',
    badge: '720p',
    width: 1280,
    height: 720,
    frameRate: 30,
    maxBitrate: 2_500_000,
  },
};

export interface VoiceParticipantState {
  userId: string;
  sessionId: string;
  joinedAt: number;
  muted: boolean;
  deafened: boolean;
  speaking: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  streamQuality: StreamQualityPreset;
  micTrackId?: string | null;
  cameraStreamId?: string | null;
  cameraTrackId?: string | null;
  screenStreamId?: string | null;
  screenTrackId?: string | null;
  screenWidth?: number | null;
  screenHeight?: number | null;
  screenFps?: number | null;
  serverMuted?: boolean;
  disconnectSignal?: number | null;
}

export interface ConnectedVoiceRoom {
  serverId: string;
  serverName: string;
  channelId: string;
  channelName: string;
}

export interface PeerMediaStreams {
  audioStream: MediaStream | null;
  cameraStream: MediaStream | null;
  screenStream: MediaStream | null;
}

interface VoiceSignalPayload {
  fromUserId: string;
  fromSessionId: string;
  toSessionId?: string;
  type: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  createdAt: number;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 6,
};

function normalizeQualityPreset(val: unknown): StreamQualityPreset {
  if (val === '4k60' || val === '1440p60' || val === '1080p60' || val === '720p30') {
    return val;
  }
  return '4k60';
}

function normalizeParticipant(
  uid: string,
  raw: unknown,
): VoiceParticipantState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  return {
    userId: typeof obj.userId === 'string' && obj.userId ? obj.userId : uid,
    sessionId: typeof obj.sessionId === 'string' ? obj.sessionId : '',
    joinedAt: typeof obj.joinedAt === 'number' ? obj.joinedAt : Date.now(),
    muted: Boolean(obj.muted),
    deafened: Boolean(obj.deafened),
    speaking: Boolean(obj.speaking),
    cameraOn: Boolean(obj.cameraOn),
    screenSharing: Boolean(obj.screenSharing),
    streamQuality: normalizeQualityPreset(obj.streamQuality),
    micTrackId: typeof obj.micTrackId === 'string' ? obj.micTrackId : null,
    cameraStreamId:
      typeof obj.cameraStreamId === 'string' ? obj.cameraStreamId : null,
    cameraTrackId:
      typeof obj.cameraTrackId === 'string' ? obj.cameraTrackId : null,
    screenStreamId:
      typeof obj.screenStreamId === 'string' ? obj.screenStreamId : null,
    screenTrackId:
      typeof obj.screenTrackId === 'string' ? obj.screenTrackId : null,
    screenWidth:
      typeof obj.screenWidth === 'number' && Number.isFinite(obj.screenWidth)
        ? obj.screenWidth
        : null,
    screenHeight:
      typeof obj.screenHeight === 'number' && Number.isFinite(obj.screenHeight)
        ? obj.screenHeight
        : null,
    screenFps:
      typeof obj.screenFps === 'number' && Number.isFinite(obj.screenFps)
        ? obj.screenFps
        : null,
    serverMuted: Boolean(obj.serverMuted),
    disconnectSignal:
      typeof obj.disconnectSignal === 'number' && Number.isFinite(obj.disconnectSignal)
        ? obj.disconnectSignal
        : null,
  };
}

/**
 * Subscribe to live voice participants across all voice channels in a server.
 */
export function subscribeToServerVoiceParticipants(
  serverId: string,
  callback: (byChannel: Record<string, VoiceParticipantState[]>) => void,
): () => void {
  if (!serverId) {
    callback({});
    return () => {};
  }

  return dbOnValue(dbRef(`voiceRooms/${serverId}`), (snap) => {
    if (!snap.exists()) {
      callback({});
      return;
    }
    const rawServer = snap.val() as Record<string, unknown>;
    const byChannel: Record<string, VoiceParticipantState[]> = {};
    for (const [channelId, roomVal] of Object.entries(rawServer)) {
      if (!roomVal || typeof roomVal !== 'object') continue;
      const participantsObj = (roomVal as Record<string, unknown>).participants;
      if (!participantsObj || typeof participantsObj !== 'object') continue;
      const list: VoiceParticipantState[] = [];
      for (const [uid, pVal] of Object.entries(
        participantsObj as Record<string, unknown>,
      )) {
        const parsed = normalizeParticipant(uid, pVal);
        if (parsed) list.push(parsed);
      }
      list.sort((a, b) => a.joinedAt - b.joinedAt);
      if (list.length > 0) {
        byChannel[channelId] = list;
      }
    }
    callback(byChannel);
  });
}

function boostVideoSdpBitrate(sdp: string, maxKbps: number): string {
  try {
    const lines = sdp.split('\r\n');
    const out: string[] = [];
    let inVideo = false;
    let addedBandwidth = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('m=')) {
        inVideo = line.startsWith('m=video');
        addedBandwidth = false;
      }
      if (inVideo && line.startsWith('b=AS:')) {
        out.push(`b=AS:${maxKbps}`);
        addedBandwidth = true;
        continue;
      }
      out.push(line);
      if (inVideo && !addedBandwidth && line.startsWith('c=')) {
        out.push(`b=AS:${maxKbps}`);
        addedBandwidth = true;
      }
    }
    return out.join('\r\n');
  } catch {
    return sdp;
  }
}

async function applySenderQuality(
  sender: RTCRtpSender,
  preset: StreamQualityPreset,
) {
  const cfg = STREAM_QUALITY_PRESETS[preset];
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings = params.encodings.map((enc) => ({
      ...enc,
      maxBitrate: cfg.maxBitrate,
      maxFramerate: cfg.frameRate,
    }));
    params.degradationPreference = 'maintain-resolution';
    await sender.setParameters(params);
  } catch {
    // Some browsers restrict setParameters fields; non-fatal
  }
}

interface RemoteTrackEntry {
  track: MediaStreamTrack;
  streamId: string;
}

interface PeerRecord {
  peerId: string;
  sessionId: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  needsNegotiation: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  remoteTracks: Map<string, RemoteTrackEntry>;
  opQueue: Promise<void>;
  iceState: RTCIceConnectionState;
}

export interface VoiceChannelPermissionsOption {
  canSpeak?: boolean;
  canVideo?: boolean;
  canScreenShare?: boolean;
}

export interface VoiceSessionApi {
  connectedRoom: ConnectedVoiceRoom | null;
  connectionState: 'disconnected' | 'connecting' | 'connected';
  participants: VoiceParticipantState[];
  peerStates: Record<string, RTCIceConnectionState>;
  muted: boolean;
  serverMuted: boolean;
  deafened: boolean;
  speaking: boolean;
  audioLevel: number;
  cameraOn: boolean;
  screenSharing: boolean;
  streamQuality: StreamQualityPreset;
  remoteVolume: number;
  micError: string;
  mediaError: string;
  screenShareBlockedByEmbed: boolean;
  localMicStream: MediaStream | null;
  localCameraStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  remoteStreams: Record<string, PeerMediaStreams>;
  joinChannel: (
    room: ConnectedVoiceRoom,
    permissions?: VoiceChannelPermissionsOption,
  ) => Promise<void>;
  leaveChannel: () => Promise<void>;
  toggleMute: () => Promise<void>;
  toggleDeafen: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  startScreenShare: (qualityOverride?: StreamQualityPreset) => Promise<void>;
  stopScreenShare: () => Promise<void>;
  setStreamQuality: (preset: StreamQualityPreset) => Promise<void>;
  setRemoteVolume: (vol: number) => void;
  updateChannelPermissions: (permissions: VoiceChannelPermissionsOption) => void;
  muteParticipant: (targetUserId: string, nextServerMuted: boolean) => Promise<void>;
  disconnectParticipant: (targetUserId: string) => Promise<void>;
  clearErrors: () => void;
}

export function useVoiceSession(currentUserId: string): VoiceSessionApi {
  const [connectedRoom, setConnectedRoom] = useState<ConnectedVoiceRoom | null>(null);
  const [connectionState, setConnectionState] = useState<
    'disconnected' | 'connecting' | 'connected'
  >('disconnected');
  const [participants, setParticipants] = useState<VoiceParticipantState[]>([]);
  const [peerStates, setPeerStates] = useState<Record<string, RTCIceConnectionState>>({});
  const [muted, setMuted] = useState(false);
  const [serverMuted, setServerMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [streamQuality, setStreamQualityState] = useState<StreamQualityPreset>('4k60');
  const [remoteVolume, setRemoteVolume] = useState(1);
  const [micError, setMicError] = useState('');
  const [mediaError, setMediaError] = useState('');
  const [screenShareBlockedByEmbed, setScreenShareBlockedByEmbed] = useState(false);
  const [localMicStream, setLocalMicStream] = useState<MediaStream | null>(null);
  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, PeerMediaStreams>>({});
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);

  const roomRef = useRef<ConnectedVoiceRoom | null>(null);
  const sessionIdRef = useRef<string>('');
  const joinedAtRef = useRef<number>(0);
  const mutedRef = useRef(false);
  const serverMutedRef = useRef(false);
  const deafenedRef = useRef(false);
  const speakingRef = useRef(false);
  const cameraOnRef = useRef(false);
  const screenSharingRef = useRef(false);
  const streamQualityRef = useRef<StreamQualityPreset>('4k60');
  const permissionsRef = useRef<{
    canSpeak: boolean;
    canVideo: boolean;
    canScreenShare: boolean;
  }>({ canSpeak: true, canVideo: true, canScreenShare: true });

  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  const peersRef = useRef<Map<string, PeerRecord>>(new Map());
  const participantsRef = useRef<VoiceParticipantState[]>([]);
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const unsubRoomRef = useRef<(() => void) | null>(null);
  const unsubSignalsRef = useRef<(() => void) | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const lastSpokeAtRef = useRef<number>(0);

  roomRef.current = connectedRoom;
  mutedRef.current = muted;
  deafenedRef.current = deafened;
  cameraOnRef.current = cameraOn;
  screenSharingRef.current = screenSharing;
  streamQualityRef.current = streamQuality;

  const rebuildPeerStatesSnapshot = useCallback(() => {
    const next: Record<string, RTCIceConnectionState> = {};
    for (const [peerId, rec] of peersRef.current.entries()) {
      next[peerId] = rec.iceState;
    }
    setPeerStates(next);
  }, []);

  const rebuildRemoteStreamsSnapshot = useCallback(() => {
    const next: Record<string, PeerMediaStreams> = {};
    const pMap = new Map(participantsRef.current.map((p) => [p.userId, p]));

    for (const [peerId, rec] of peersRef.current.entries()) {
      const pState = pMap.get(peerId);

      // Gather live tracks from both our tracked map and pc.getReceivers()
      const liveEntries: RemoteTrackEntry[] = [];
      const seenTrackIds = new Set<string>();

      for (const entry of rec.remoteTracks.values()) {
        if (entry.track.readyState === 'live' && !seenTrackIds.has(entry.track.id)) {
          seenTrackIds.add(entry.track.id);
          liveEntries.push(entry);
        }
      }
      for (const receiver of rec.pc.getReceivers()) {
        const track = receiver.track;
        if (track && track.readyState === 'live' && !seenTrackIds.has(track.id)) {
          seenTrackIds.add(track.id);
          liveEntries.push({ track, streamId: '' });
        }
      }

      const audioTracks: MediaStreamTrack[] = [];
      const screenAudioTracks: MediaStreamTrack[] = [];
      const videoCandidates: RemoteTrackEntry[] = [];

      for (const entry of liveEntries) {
        if (entry.track.kind === 'audio') {
          if (
            pState?.screenStreamId &&
            entry.streamId === pState.screenStreamId
          ) {
            screenAudioTracks.push(entry.track);
          } else {
            audioTracks.push(entry.track);
          }
        } else if (entry.track.kind === 'video') {
          // Skip muted tracks ONLY when RTDB confirms the sender turned off both cam & screen
          if (
            entry.track.muted &&
            pState &&
            !pState.cameraOn &&
            !pState.screenSharing
          ) {
            continue;
          }
          videoCandidates.push(entry);
        }
      }

      let cameraVideo: MediaStreamTrack | null = null;
      let screenVideo: MediaStreamTrack | null = null;
      const unmatchedVideos: MediaStreamTrack[] = [];

      for (const entry of videoCandidates) {
        const matchesScreen =
          Boolean(pState?.screenSharing) &&
          ((pState?.screenTrackId && entry.track.id === pState.screenTrackId) ||
            (pState?.screenStreamId && entry.streamId === pState.screenStreamId));
        const matchesCamera =
          Boolean(pState?.cameraOn) &&
          ((pState?.cameraTrackId && entry.track.id === pState.cameraTrackId) ||
            (pState?.cameraStreamId && entry.streamId === pState.cameraStreamId));

        if (matchesScreen && !screenVideo) {
          screenVideo = entry.track;
        } else if (matchesCamera && !cameraVideo) {
          cameraVideo = entry.track;
        } else {
          unmatchedVideos.push(entry.track);
        }
      }

      // Fallback assignment when track/stream IDs haven't synced yet or browser synthesized new IDs
      for (const vt of unmatchedVideos) {
        if (vt.muted && pState && !pState.cameraOn && !pState.screenSharing) {
          continue;
        }
        if (pState?.screenSharing && !screenVideo && (!pState.cameraOn || vt.readyState === 'live')) {
          if (!pState.cameraOn) {
            screenVideo = vt;
          } else if (!cameraVideo) {
            cameraVideo = vt;
          } else {
            screenVideo = vt;
          }
        } else if (pState?.cameraOn && !cameraVideo) {
          cameraVideo = vt;
        } else if (!pState && !cameraVideo) {
          cameraVideo = vt;
        }
      }

      // Respect explicit off states so stopped streams never linger
      if (pState && !pState.cameraOn) {
        cameraVideo = null;
      }
      if (pState && !pState.screenSharing) {
        screenVideo = null;
      }

      const audioStream =
        audioTracks.length > 0 ? new MediaStream(audioTracks) : null;
      const cameraStream = cameraVideo ? new MediaStream([cameraVideo]) : null;
      const screenStream = screenVideo
        ? new MediaStream([screenVideo, ...screenAudioTracks])
        : null;

      next[peerId] = { audioStream, cameraStream, screenStream };
    }

    setRemoteStreams(next);
  }, []);

  const syncSelfParticipant = useCallback(
    async (patch?: Partial<VoiceParticipantState>) => {
      const room = roomRef.current;
      const sessionId = sessionIdRef.current;
      if (!room || !sessionId || !currentUserId) return;

      const micTrack = micStreamRef.current?.getAudioTracks()[0];
      const camTrack = camStreamRef.current?.getVideoTracks()[0];
      const screenTrack = screenStreamRef.current?.getVideoTracks()[0];
      const screenSettings = screenTrack?.getSettings?.();

      const payload: Partial<VoiceParticipantState> = {
        userId: currentUserId,
        sessionId,
        muted: mutedRef.current || deafenedRef.current,
        deafened: deafenedRef.current,
        speaking: speakingRef.current,
        cameraOn: cameraOnRef.current,
        screenSharing: screenSharingRef.current,
        streamQuality: streamQualityRef.current,
        micTrackId: micTrack?.id || null,
        cameraStreamId: camStreamRef.current?.id || null,
        cameraTrackId: camTrack?.id || null,
        screenStreamId: screenStreamRef.current?.id || null,
        screenTrackId: screenTrack?.id || null,
        screenWidth: screenSettings?.width ?? null,
        screenHeight: screenSettings?.height ?? null,
        screenFps: screenSettings?.frameRate
          ? Math.round(screenSettings.frameRate)
          : null,
        ...patch,
      };

      try {
        await dbUpdate(
          dbRef(`voiceRooms/${room.serverId}/${room.channelId}/participants/${currentUserId}`),
          payload,
        );
      } catch {
        // Non-fatal if momentarily offline
      }
    },
    [currentUserId],
  );

  const sendSignal = useCallback(
    async (
      toUserId: string,
      toSessionId: string,
      payload: Omit<VoiceSignalPayload, 'fromUserId' | 'fromSessionId' | 'toSessionId' | 'createdAt'>,
    ) => {
      const room = roomRef.current;
      const sessionId = sessionIdRef.current;
      if (!room || !sessionId || !currentUserId) return;
      const signalRef = dbPush(
        dbRef(`voiceRooms/${room.serverId}/${room.channelId}/signals/${toUserId}`),
      );
      await dbSet(signalRef, {
        ...payload,
        fromUserId: currentUserId,
        fromSessionId: sessionId,
        toSessionId,
        createdAt: Date.now(),
      });
    },
    [currentUserId],
  );

  const enqueuePeerOp = useCallback(
    (rec: PeerRecord, task: () => Promise<void>): Promise<void> => {
      const next = rec.opQueue
        .then(async () => {
          if (rec.pc.signalingState === 'closed') return;
          await task();
        })
        .catch(() => {
          // Keep peer queue alive even if an individual signaling step fails
        });
      rec.opQueue = next;
      return next;
    },
    [],
  );

  const negotiatePeer = useCallback(
    async (rec: PeerRecord, options?: { iceRestart?: boolean }) => {
      const pc = rec.pc;
      if (pc.signalingState === 'closed') return;
      if (rec.makingOffer || pc.signalingState !== 'stable') {
        rec.needsNegotiation = true;
        return;
      }

      rec.needsNegotiation = false;
      rec.makingOffer = true;
      try {
        const offer = await pc.createOffer(
          options?.iceRestart ? { iceRestart: true } : undefined,
        );
        if (pc.signalingState !== 'stable') {
          rec.needsNegotiation = true;
          return;
        }
        const maxKbps = Math.round(
          STREAM_QUALITY_PRESETS[streamQualityRef.current].maxBitrate / 1000,
        );
        const boostedSdp = offer.sdp
          ? boostVideoSdpBitrate(offer.sdp, maxKbps)
          : offer.sdp;
        await pc.setLocalDescription({ type: 'offer', sdp: boostedSdp });
        if (pc.localDescription) {
          await sendSignal(rec.peerId, rec.sessionId, {
            type: 'offer',
            sdp: {
              type: pc.localDescription.type,
              sdp: pc.localDescription.sdp,
            },
          });
        }
      } catch {
        rec.needsNegotiation = true;
      } finally {
        rec.makingOffer = false;
        if (rec.needsNegotiation && pc.signalingState === 'stable') {
          void enqueuePeerOp(rec, () => negotiatePeer(rec));
        }
      }
    },
    [enqueuePeerOp, sendSignal],
  );

  const syncLocalTracksToPeer = useCallback(
    async (rec: PeerRecord) => {
      const pc = rec.pc;
      if (pc.signalingState === 'closed') return;

      const desiredTracks: Array<{ track: MediaStreamTrack; stream: MediaStream }> = [];

      if (micStreamRef.current) {
        for (const t of micStreamRef.current.getAudioTracks()) {
          if (t.readyState === 'live') {
            desiredTracks.push({ track: t, stream: micStreamRef.current });
          }
        }
      }
      if (camStreamRef.current) {
        for (const t of camStreamRef.current.getVideoTracks()) {
          if (t.readyState === 'live') {
            desiredTracks.push({ track: t, stream: camStreamRef.current });
          }
        }
      }
      if (screenStreamRef.current) {
        for (const t of screenStreamRef.current.getTracks()) {
          if (t.readyState === 'live') {
            desiredTracks.push({ track: t, stream: screenStreamRef.current });
          }
        }
      }

      const senders = pc.getSenders();
      const desiredIds = new Set(desiredTracks.map((d) => d.track.id));
      let modified = false;

      for (const sender of senders) {
        if (sender.track && !desiredIds.has(sender.track.id)) {
          try {
            pc.removeTrack(sender);
            modified = true;
          } catch {
            // Ignore removeTrack errors
          }
        }
      }

      for (const item of desiredTracks) {
        const existingSender = pc
          .getSenders()
          .find((s) => s.track && s.track.id === item.track.id);
        if (!existingSender) {
          const sender = pc.addTrack(item.track, item.stream);
          modified = true;
          if (item.track.kind === 'video') {
            await applySenderQuality(sender, streamQualityRef.current);
          }
        } else if (item.track.kind === 'video') {
          await applySenderQuality(existingSender, streamQualityRef.current);
        }
      }

      if (modified) {
        await negotiatePeer(rec);
      }
    },
    [negotiatePeer],
  );

  const destroyPeer = useCallback(
    (peerId: string) => {
      const rec = peersRef.current.get(peerId);
      if (rec) {
        try {
          rec.pc.onicecandidate = null;
          rec.pc.ontrack = null;
          rec.pc.onnegotiationneeded = null;
          rec.pc.onsignalingstatechange = null;
          rec.pc.oniceconnectionstatechange = null;
          rec.pc.close();
        } catch {
          // Ignore close errors
        }
        peersRef.current.delete(peerId);
      }
      rebuildPeerStatesSnapshot();
    },
    [rebuildPeerStatesSnapshot],
  );

  const ensurePeer = useCallback(
    (peerUserId: string, peerSessionId: string): PeerRecord => {
      const existing = peersRef.current.get(peerUserId);
      if (existing && existing.sessionId === peerSessionId) {
        return existing;
      }
      if (existing) {
        destroyPeer(peerUserId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const rec: PeerRecord = {
        peerId: peerUserId,
        sessionId: peerSessionId,
        pc,
        makingOffer: false,
        ignoreOffer: false,
        isSettingRemoteAnswerPending: false,
        needsNegotiation: false,
        pendingCandidates: [],
        remoteTracks: new Map(),
        opQueue: Promise.resolve(),
        iceState: pc.iceConnectionState,
      };
      peersRef.current.set(peerUserId, rec);

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return;
        void sendSignal(peerUserId, peerSessionId, {
          type: 'ice',
          candidate: candidate.toJSON(),
        });
      };

      pc.oniceconnectionstatechange = () => {
        rec.iceState = pc.iceConnectionState;
        rebuildPeerStatesSnapshot();
        if (pc.iceConnectionState === 'failed') {
          void enqueuePeerOp(rec, () => negotiatePeer(rec, { iceRestart: true }));
        }
      };

      pc.onsignalingstatechange = () => {
        if (pc.signalingState === 'stable' && rec.needsNegotiation && !rec.makingOffer) {
          void enqueuePeerOp(rec, () => negotiatePeer(rec));
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0];
        const streamId = stream?.id || '';
        const track = event.track;

        rec.remoteTracks.set(track.id, { track, streamId });

        const refresh = () => rebuildRemoteStreamsSnapshot();
        track.onended = () => {
          rec.remoteTracks.delete(track.id);
          refresh();
        };
        track.onmute = refresh;
        track.onunmute = refresh;

        if (stream) {
          stream.onremovetrack = (ev) => {
            if (ev.track) {
              rec.remoteTracks.delete(ev.track.id);
            }
            refresh();
          };
        }

        refresh();
      };

      pc.onnegotiationneeded = () => {
        void enqueuePeerOp(rec, () => negotiatePeer(rec));
      };

      // Queue initial track attachment + recvonly transceivers if listen-only initiator
      void enqueuePeerOp(rec, async () => {
        await syncLocalTracksToPeer(rec);
        if (
          pc.getSenders().length === 0 &&
          currentUserId > peerUserId &&
          pc.getTransceivers().length === 0
        ) {
          try {
            pc.addTransceiver('audio', { direction: 'recvonly' });
            pc.addTransceiver('video', { direction: 'recvonly' });
            await negotiatePeer(rec);
          } catch {
            // Ignore
          }
        }
      });

      rebuildPeerStatesSnapshot();
      return rec;
    },
    [
      currentUserId,
      destroyPeer,
      enqueuePeerOp,
      negotiatePeer,
      rebuildPeerStatesSnapshot,
      rebuildRemoteStreamsSnapshot,
      sendSignal,
      syncLocalTracksToPeer,
    ],
  );

  const stopVad = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    speakingRef.current = false;
    setSpeaking(false);
    setAudioLevel(0);
  }, []);

  const startVad = useCallback(
    (stream: MediaStream) => {
      stopVad();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.45;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        vadTimerRef.current = window.setInterval(() => {
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          if (mutedRef.current || deafenedRef.current) {
            if (speakingRef.current) {
              speakingRef.current = false;
              setSpeaking(false);
              void syncSelfParticipant({ speaking: false });
            }
            setAudioLevel(0);
            return;
          }

          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            sum += data[i];
          }
          const avg = sum / data.length / 255;
          const level = Math.min(1, avg * 3.4);
          setAudioLevel(level);

          const now = Date.now();
          if (level > 0.065) {
            lastSpokeAtRef.current = now;
            if (!speakingRef.current) {
              speakingRef.current = true;
              setSpeaking(true);
              void syncSelfParticipant({ speaking: true });
            }
          } else if (speakingRef.current && now - lastSpokeAtRef.current > 360) {
            speakingRef.current = false;
            setSpeaking(false);
            void syncSelfParticipant({ speaking: false });
          }
        }, 110);
      } catch {
        // Ignore AudioContext issues in restricted contexts
      }
    },
    [stopVad, syncSelfParticipant],
  );

  const cleanupMediaAndConnections = useCallback(async () => {
    const prevRoom = roomRef.current;

    if (unsubRoomRef.current) {
      unsubRoomRef.current();
      unsubRoomRef.current = null;
    }
    if (unsubSignalsRef.current) {
      unsubSignalsRef.current();
      unsubSignalsRef.current = null;
    }

    stopVad();

    for (const peerId of Array.from(peersRef.current.keys())) {
      destroyPeer(peerId);
    }
    peersRef.current.clear();
    processedSignalsRef.current.clear();
    participantsRef.current = [];
    setParticipants([]);
    setPeerStates({});
    setRemoteStreams({});

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setLocalMicStream(null);
    }
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setLocalCameraStream(null);
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setLocalScreenStream(null);
    }

    mutedRef.current = false;
    serverMutedRef.current = false;
    deafenedRef.current = false;
    cameraOnRef.current = false;
    screenSharingRef.current = false;
    setMuted(false);
    setServerMuted(false);
    setDeafened(false);
    setCameraOn(false);
    setScreenSharing(false);
    setScreenShareBlockedByEmbed(false);

    if (prevRoom && currentUserId) {
      try {
        await Promise.all([
          dbRemove(
            dbRef(
              `voiceRooms/${prevRoom.serverId}/${prevRoom.channelId}/participants/${currentUserId}`,
            ),
          ),
          dbRemove(
            dbRef(
              `voiceRooms/${prevRoom.serverId}/${prevRoom.channelId}/signals/${currentUserId}`,
            ),
          ),
        ]);
      } catch {
        // Ignore cleanup errors
      }
    }

    roomRef.current = null;
    sessionIdRef.current = '';
    setConnectedRoom(null);
    setConnectionState('disconnected');
  }, [currentUserId, destroyPeer, stopVad]);

  const leaveChannel = useCallback(async () => {
    await cleanupMediaAndConnections();
  }, [cleanupMediaAndConnections]);

  const joinChannel = useCallback(
    async (
      room: ConnectedVoiceRoom,
      permissions?: VoiceChannelPermissionsOption,
    ) => {
      if (!currentUserId) return;
      if (
        roomRef.current?.serverId === room.serverId &&
        roomRef.current?.channelId === room.channelId
      ) {
        return;
      }

      await cleanupMediaAndConnections();
      setMicError('');
      setMediaError('');
      setScreenShareBlockedByEmbed(false);
      setConnectionState('connecting');

      const canSpeakAllowed = permissions?.canSpeak ?? true;
      permissionsRef.current = {
        canSpeak: canSpeakAllowed,
        canVideo: permissions?.canVideo ?? true,
        canScreenShare: permissions?.canScreenShare ?? true,
      };

      const sessionId = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const joinedAt = Date.now();
      sessionIdRef.current = sessionId;
      joinedAtRef.current = joinedAt;
      roomRef.current = room;
      setConnectedRoom(room);

      // Acquire microphone if speaking is permitted (graceful fallback to listen-only)
      let initialMuted = !canSpeakAllowed;
      if (!canSpeakAllowed) {
        setMuted(true);
        mutedRef.current = true;
      } else if (
        typeof navigator !== 'undefined' &&
        navigator.mediaDevices?.getUserMedia
      ) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          micStreamRef.current = micStream;
          setLocalMicStream(micStream);
          micStream.getAudioTracks().forEach((t) => {
            t.enabled = true;
          });
          startVad(micStream);
        } catch (err) {
          initialMuted = true;
          setMuted(true);
          mutedRef.current = true;
          setMicError(
            err instanceof Error
              ? `Joined in listen-only mode (${err.message})`
              : 'Microphone unavailable — joined in listen-only mode.',
          );
        }
      } else {
        initialMuted = true;
        setMuted(true);
        mutedRef.current = true;
      }

      const participantPath = `voiceRooms/${room.serverId}/${room.channelId}/participants/${currentUserId}`;
      const signalsPath = `voiceRooms/${room.serverId}/${room.channelId}/signals/${currentUserId}`;
      const participantRef = dbRef(participantPath);
      const signalsRef = dbRef(signalsPath);

      // Clear any leftover signals from an earlier crashed session
      await dbRemove(signalsRef).catch(() => {});

      try {
        dbOnDisconnect(participantRef).remove();
        dbOnDisconnect(signalsRef).remove();
      } catch {
        // Ignore onDisconnect errors in local mode
      }

      const micTrackId = micStreamRef.current?.getAudioTracks()[0]?.id || null;

      await dbSet(participantRef, {
        userId: currentUserId,
        sessionId,
        joinedAt,
        muted: initialMuted,
        serverMuted: false,
        deafened: false,
        speaking: false,
        cameraOn: false,
        screenSharing: false,
        streamQuality: streamQualityRef.current,
        micTrackId,
        cameraStreamId: null,
        cameraTrackId: null,
        screenStreamId: null,
        screenTrackId: null,
      });

      setConnectionState('connected');

      // Listen for participants in this voice channel
      unsubRoomRef.current = dbOnValue(
        dbRef(`voiceRooms/${room.serverId}/${room.channelId}/participants`),
        (snap) => {
          const raw = snap.exists() ? (snap.val() as Record<string, unknown>) : {};
          const list: VoiceParticipantState[] = [];
          const activePeerIds = new Set<string>();
          let selfEntry: VoiceParticipantState | null = null;

          for (const [uid, val] of Object.entries(raw)) {
            const parsed = normalizeParticipant(uid, val);
            if (!parsed) continue;
            list.push(parsed);
            if (parsed.userId === currentUserId) {
              selfEntry = parsed;
            } else if (parsed.sessionId) {
              activePeerIds.add(parsed.userId);
              ensurePeer(parsed.userId, parsed.sessionId);
            }
          }

          if (
            selfEntry?.disconnectSignal &&
            selfEntry.disconnectSignal >= joinedAtRef.current
          ) {
            void cleanupMediaAndConnections().then(() => {
              setMicError('You were disconnected from this voice channel by a moderator.');
            });
            return;
          }

          const nextServerMuted = Boolean(selfEntry?.serverMuted);
          if (nextServerMuted !== serverMutedRef.current) {
            serverMutedRef.current = nextServerMuted;
            setServerMuted(nextServerMuted);
            if (nextServerMuted) {
              mutedRef.current = true;
              setMuted(true);
              if (micStreamRef.current) {
                micStreamRef.current.getAudioTracks().forEach((t) => {
                  t.enabled = false;
                });
              }
              if (speakingRef.current) {
                speakingRef.current = false;
                setSpeaking(false);
              }
              setMicError('You have been muted in voice by a moderator.');
            } else {
              setMicError('');
            }
          }

          list.sort((a, b) => a.joinedAt - b.joinedAt);
          participantsRef.current = list;
          setParticipants(list);

          for (const existingPeerId of Array.from(peersRef.current.keys())) {
            if (!activePeerIds.has(existingPeerId)) {
              destroyPeer(existingPeerId);
            }
          }
          rebuildRemoteStreamsSnapshot();
        },
      );

      // Listen for incoming WebRTC signals addressed to us
      unsubSignalsRef.current = dbOnValue(signalsRef, (snap) => {
        if (!snap.exists()) return;
        const rawSignals = snap.val() as Record<string, VoiceSignalPayload>;
        const sortedEntries = Object.entries(rawSignals).sort(([keyA, a], [keyB, b]) => {
          const tDiff = (a?.createdAt || 0) - (b?.createdAt || 0);
          return tDiff !== 0 ? tDiff : keyA.localeCompare(keyB);
        });

        for (const [signalKey, payload] of sortedEntries) {
          if (!payload || processedSignalsRef.current.has(signalKey)) continue;
          processedSignalsRef.current.add(signalKey);

          // Delete processed signal from RTDB
          dbRemove(dbRef(`${signalsPath}/${signalKey}`)).catch(() => {});

          if (
            !payload.fromUserId ||
            payload.fromUserId === currentUserId ||
            (payload.toSessionId && payload.toSessionId !== sessionIdRef.current)
          ) {
            continue;
          }

          const rec = ensurePeer(
            payload.fromUserId,
            payload.fromSessionId || '',
          );
          const pc = rec.pc;
          const polite = currentUserId < payload.fromUserId;

          void enqueuePeerOp(rec, async () => {
            if (payload.type === 'offer' && payload.sdp) {
              const readyForOffer =
                !rec.makingOffer &&
                (pc.signalingState === 'stable' ||
                  rec.isSettingRemoteAnswerPending);
              const offerCollision = !readyForOffer;
              rec.ignoreOffer = !polite && offerCollision;
              if (rec.ignoreOffer) return;

              await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
              for (const cand of rec.pendingCandidates.splice(0)) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }

              const answer = await pc.createAnswer();
              const maxKbps = Math.round(
                STREAM_QUALITY_PRESETS[streamQualityRef.current].maxBitrate / 1000,
              );
              const boostedSdp = answer.sdp
                ? boostVideoSdpBitrate(answer.sdp, maxKbps)
                : answer.sdp;
              await pc.setLocalDescription({ type: 'answer', sdp: boostedSdp });
              if (pc.localDescription) {
                await sendSignal(payload.fromUserId, rec.sessionId, {
                  type: 'answer',
                  sdp: {
                    type: pc.localDescription.type,
                    sdp: pc.localDescription.sdp,
                  },
                });
              }

              // If we have local tracks that weren't included or need renegotiation, trigger next round
              const hasLocalVideo =
                Boolean(camStreamRef.current) || Boolean(screenStreamRef.current);
              const sendingVideo = pc
                .getSenders()
                .some((s) => s.track && s.track.kind === 'video');
              if (hasLocalVideo && !sendingVideo) {
                await syncLocalTracksToPeer(rec);
              }
            } else if (payload.type === 'answer' && payload.sdp) {
              if (pc.signalingState === 'have-local-offer') {
                rec.isSettingRemoteAnswerPending = true;
                try {
                  await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
                  for (const cand of rec.pendingCandidates.splice(0)) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                  }
                } finally {
                  rec.isSettingRemoteAnswerPending = false;
                }
              }
            } else if (payload.type === 'ice' && payload.candidate) {
              if (rec.ignoreOffer) return;
              try {
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
                } else {
                  rec.pendingCandidates.push(payload.candidate);
                }
              } catch {
                // Ignore late ICE candidates from superseded offers
              }
            }
          });
        }
      });
    },
    [
      cleanupMediaAndConnections,
      currentUserId,
      destroyPeer,
      enqueuePeerOp,
      ensurePeer,
      rebuildRemoteStreamsSnapshot,
      sendSignal,
      startVad,
      syncLocalTracksToPeer,
    ],
  );

  const toggleMute = useCallback(async () => {
    const nextMuted = !mutedRef.current;
    if (!nextMuted && serverMutedRef.current) {
      setMicError('You are muted by a moderator in this voice channel.');
      return;
    }
    if (!nextMuted && !permissionsRef.current.canSpeak) {
      setMicError('You do not have permission to speak in this voice channel.');
      return;
    }

    if (
      !nextMuted &&
      !micStreamRef.current &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        micStreamRef.current = micStream;
        setLocalMicStream(micStream);
        startVad(micStream);
        await Promise.all(
          Array.from(peersRef.current.values()).map((rec) =>
            enqueuePeerOp(rec, () => syncLocalTracksToPeer(rec)),
          ),
        );
      } catch (err) {
        setMicError(
          err instanceof Error
            ? `Microphone unavailable (${err.message})`
            : 'Microphone unavailable.',
        );
        return;
      }
    }

    mutedRef.current = nextMuted;
    setMuted(nextMuted);

    // If unmuting while deafened, also undeafen
    if (!nextMuted && deafenedRef.current) {
      deafenedRef.current = false;
      setDeafened(false);
    }

    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted && !deafenedRef.current;
      });
    }
    if (nextMuted && speakingRef.current) {
      speakingRef.current = false;
      setSpeaking(false);
    }
    await syncSelfParticipant({
      muted: nextMuted,
      deafened: deafenedRef.current,
      speaking: false,
      micTrackId: micStreamRef.current?.getAudioTracks()[0]?.id || null,
    });
  }, [enqueuePeerOp, startVad, syncLocalTracksToPeer, syncSelfParticipant]);

  const toggleDeafen = useCallback(async () => {
    const nextDeafened = !deafenedRef.current;
    deafenedRef.current = nextDeafened;
    setDeafened(nextDeafened);

    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !mutedRef.current && !nextDeafened && !serverMutedRef.current;
      });
    }
    if (nextDeafened && speakingRef.current) {
      speakingRef.current = false;
      setSpeaking(false);
    }
    await syncSelfParticipant({
      deafened: nextDeafened,
      muted: mutedRef.current || nextDeafened,
      speaking: false,
    });
  }, [syncSelfParticipant]);

  const toggleCamera = useCallback(async () => {
    setMediaError('');
    if (!cameraOnRef.current && !permissionsRef.current.canVideo) {
      setMediaError('You do not have permission to turn on your camera in this voice channel.');
      return;
    }
    if (cameraOnRef.current) {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
      cameraOnRef.current = false;
      setCameraOn(false);
      setLocalCameraStream(null);
      await Promise.all(
        Array.from(peersRef.current.values()).map((rec) =>
          enqueuePeerOp(rec, () => syncLocalTracksToPeer(rec)),
        ),
      );
      await syncSelfParticipant({
        cameraOn: false,
        cameraStreamId: null,
        cameraTrackId: null,
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera capture is not supported in this browser.');
      return;
    }

    const cfg = STREAM_QUALITY_PRESETS[streamQualityRef.current];
    const attempts: MediaStreamConstraints[] = [
      {
        video: {
          width: { ideal: cfg.width },
          height: { ideal: cfg.height },
          frameRate: { ideal: cfg.frameRate },
        },
        audio: false,
      },
      {
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      },
      { video: true, audio: false },
    ];

    let camStream: MediaStream | null = null;
    let lastErr: unknown = null;

    for (const constraints of attempts) {
      try {
        camStream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastErr = err;
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          break;
        }
      }
    }

    if (!camStream) {
      setMediaError(
        lastErr instanceof Error ? lastErr.message : 'Could not access camera.',
      );
      return;
    }

    camStreamRef.current = camStream;
    cameraOnRef.current = true;
    setLocalCameraStream(camStream);
    setCameraOn(true);

    const vt = camStream.getVideoTracks()[0];
    if (vt) {
      vt.onended = () => {
        if (camStreamRef.current === camStream) {
          camStreamRef.current = null;
          cameraOnRef.current = false;
          setLocalCameraStream(null);
          setCameraOn(false);
          void Promise.all(
            Array.from(peersRef.current.values()).map((r) =>
              enqueuePeerOp(r, () => syncLocalTracksToPeer(r)),
            ),
          );
          void syncSelfParticipant({
            cameraOn: false,
            cameraStreamId: null,
            cameraTrackId: null,
          });
        }
      };
    }

    await syncSelfParticipant({
      cameraOn: true,
      cameraStreamId: camStream.id,
      cameraTrackId: vt?.id || null,
    });

    await Promise.all(
      Array.from(peersRef.current.values()).map((rec) =>
        enqueuePeerOp(rec, () => syncLocalTracksToPeer(rec)),
      ),
    );
  }, [enqueuePeerOp, syncLocalTracksToPeer, syncSelfParticipant]);

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    screenSharingRef.current = false;
    setScreenSharing(false);
    setLocalScreenStream(null);

    await syncSelfParticipant({
      screenSharing: false,
      screenStreamId: null,
      screenTrackId: null,
      screenWidth: null,
      screenHeight: null,
      screenFps: null,
    });

    await Promise.all(
      Array.from(peersRef.current.values()).map((rec) =>
        enqueuePeerOp(rec, () => syncLocalTracksToPeer(rec)),
      ),
    );
  }, [enqueuePeerOp, syncLocalTracksToPeer, syncSelfParticipant]);

  const startScreenShare = useCallback(
    async (qualityOverride?: StreamQualityPreset) => {
      setMediaError('');
      setScreenShareBlockedByEmbed(false);
      if (!permissionsRef.current.canScreenShare) {
        setMediaError('You do not have permission to share your screen in this voice channel.');
        return;
      }
      const preset = qualityOverride || streamQualityRef.current;
      if (qualityOverride && qualityOverride !== streamQualityRef.current) {
        streamQualityRef.current = qualityOverride;
        setStreamQualityState(qualityOverride);
      }

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getDisplayMedia !== 'function'
      ) {
        setMediaError(
          'Screen sharing is unavailable in this browser context. Try opening Talky v3 in a desktop browser tab over HTTPS.',
        );
        return;
      }

      const cfg = STREAM_QUALITY_PRESETS[preset];
      const attempts: DisplayMediaStreamOptions[] = [
        {
          video: {
            width: { ideal: cfg.width },
            height: { ideal: cfg.height },
            frameRate: { ideal: cfg.frameRate },
          },
          audio: true,
        },
        {
          video: true,
          audio: true,
        },
        {
          video: true,
          audio: false,
        },
      ];

      let displayStream: MediaStream | null = null;
      let lastErr: unknown = null;
      const startedAt = Date.now();

      for (const opts of attempts) {
        try {
          displayStream = await navigator.mediaDevices.getDisplayMedia(opts);
          break;
        } catch (err) {
          lastErr = err;
          if (err instanceof DOMException) {
            if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
              break;
            }
          }
        }
      }

      if (!displayStream) {
        const elapsed = Date.now() - startedAt;
        const msg = lastErr instanceof Error ? lastErr.message : String(lastErr || '');
        const isPolicyBlock =
          /policy|disallowed|embed|iframe|secure/i.test(msg) ||
          (lastErr instanceof DOMException &&
            lastErr.name === 'NotAllowedError' &&
            elapsed < 200);

        if (isPolicyBlock) {
          setScreenShareBlockedByEmbed(true);
          setMediaError(
            'Screen sharing is blocked inside this embedded frame by browser Permissions-Policy. Open the app in a standalone browser tab to share your screen.',
          );
          return;
        }

        if (lastErr instanceof DOMException && lastErr.name === 'NotAllowedError') {
          // User dismissed the screen picker dialog
          return;
        }

        setMediaError(msg || 'Could not start screen share.');
        return;
      }

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      const vTrack = displayStream.getVideoTracks()[0];
      if (vTrack) {
        try {
          vTrack.contentHint = 'motion';
        } catch {
          // Ignore if contentHint is read-only
        }

        vTrack.onended = () => {
          if (screenStreamRef.current === displayStream) {
            void stopScreenShare();
          }
        };
      }

      screenStreamRef.current = displayStream;
      screenSharingRef.current = true;
      setLocalScreenStream(displayStream);
      setScreenSharing(true);

      const settings = vTrack?.getSettings?.();
      await syncSelfParticipant({
        screenSharing: true,
        streamQuality: preset,
        screenStreamId: displayStream.id,
        screenTrackId: vTrack?.id || null,
        screenWidth: settings?.width ?? cfg.width,
        screenHeight: settings?.height ?? cfg.height,
        screenFps: settings?.frameRate ? Math.round(settings.frameRate) : cfg.frameRate,
      });

      await Promise.all(
        Array.from(peersRef.current.values()).map((rec) =>
          enqueuePeerOp(rec, () => syncLocalTracksToPeer(rec)),
        ),
      );
    },
    [enqueuePeerOp, stopScreenShare, syncLocalTracksToPeer, syncSelfParticipant],
  );

  const setStreamQuality = useCallback(
    async (preset: StreamQualityPreset) => {
      streamQualityRef.current = preset;
      setStreamQualityState(preset);
      const cfg = STREAM_QUALITY_PRESETS[preset];

      if (screenStreamRef.current) {
        const vTrack = screenStreamRef.current.getVideoTracks()[0];
        if (vTrack) {
          try {
            await vTrack.applyConstraints({
              width: { ideal: cfg.width },
              height: { ideal: cfg.height },
              frameRate: { ideal: cfg.frameRate },
            });
          } catch {
            // Ignore if browser cannot dynamically resize active screen capture
          }
        }
      }

      for (const rec of peersRef.current.values()) {
        for (const sender of rec.pc.getSenders()) {
          if (sender.track?.kind === 'video') {
            await applySenderQuality(sender, preset);
          }
        }
      }

      const activeScreenSettings = screenStreamRef.current
        ?.getVideoTracks()[0]
        ?.getSettings?.();

      await syncSelfParticipant({
        streamQuality: preset,
        ...(screenSharingRef.current
          ? {
              screenWidth: activeScreenSettings?.width ?? cfg.width,
              screenHeight: activeScreenSettings?.height ?? cfg.height,
              screenFps: activeScreenSettings?.frameRate
                ? Math.round(activeScreenSettings.frameRate)
                : cfg.frameRate,
            }
          : {}),
      });
    },
    [syncSelfParticipant],
  );

  useEffect(() => {
    const handleUnload = () => {
      const prevRoom = roomRef.current;
      if (prevRoom && currentUserId) {
        void dbRemove(
          dbRef(
            `voiceRooms/${prevRoom.serverId}/${prevRoom.channelId}/participants/${currentUserId}`,
          ),
        );
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      void cleanupMediaAndConnections();
    };
  }, [cleanupMediaAndConnections, currentUserId]);

  const updateChannelPermissions = useCallback(
    (permissions: VoiceChannelPermissionsOption) => {
      const nextSpeak = permissions.canSpeak ?? true;
      const nextVideo = permissions.canVideo ?? true;
      const nextShare = permissions.canScreenShare ?? true;
      permissionsRef.current = {
        canSpeak: nextSpeak,
        canVideo: nextVideo,
        canScreenShare: nextShare,
      };
      if (!nextSpeak && !mutedRef.current) {
        mutedRef.current = true;
        setMuted(true);
        if (micStreamRef.current) {
          micStreamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
        }
        if (speakingRef.current) {
          speakingRef.current = false;
          setSpeaking(false);
        }
        void syncSelfParticipant({ muted: true, speaking: false });
      }
      if (!nextVideo && cameraOnRef.current) {
        void toggleCamera();
      }
      if (!nextShare && screenSharingRef.current) {
        void stopScreenShare();
      }
    },
    [stopScreenShare, syncSelfParticipant, toggleCamera],
  );

  const muteParticipant = useCallback(
    async (targetUserId: string, nextServerMuted: boolean) => {
      const room = roomRef.current;
      if (!room || !targetUserId) return;
      await dbUpdate(
        dbRef(
          `voiceRooms/${room.serverId}/${room.channelId}/participants/${targetUserId}`,
        ),
        {
          serverMuted: nextServerMuted,
          ...(nextServerMuted ? { muted: true, speaking: false } : {}),
        },
      ).catch(() => {});
    },
    [],
  );

  const disconnectParticipant = useCallback(async (targetUserId: string) => {
    const room = roomRef.current;
    if (!room || !targetUserId) return;
    const pRef = dbRef(
      `voiceRooms/${room.serverId}/${room.channelId}/participants/${targetUserId}`,
    );
    await dbUpdate(pRef, { disconnectSignal: Date.now() }).catch(() => {});
    window.setTimeout(() => {
      void dbRemove(pRef).catch(() => {});
    }, 600);
  }, []);

  const clearErrors = useCallback(() => {
    setMicError('');
    setMediaError('');
    setScreenShareBlockedByEmbed(false);
  }, []);

  return {
    connectedRoom,
    connectionState,
    participants,
    peerStates,
    muted,
    serverMuted,
    deafened,
    speaking,
    audioLevel,
    cameraOn,
    screenSharing,
    streamQuality,
    remoteVolume,
    micError,
    mediaError,
    screenShareBlockedByEmbed,
    localMicStream,
    localCameraStream,
    localScreenStream,
    remoteStreams,
    joinChannel,
    leaveChannel,
    toggleMute,
    toggleDeafen,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    setStreamQuality,
    setRemoteVolume,
    updateChannelPermissions,
    muteParticipant,
    disconnectParticipant,
    clearErrors,
  };
}
