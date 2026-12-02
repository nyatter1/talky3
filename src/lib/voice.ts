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
  cameraStreamId?: string | null;
  screenStreamId?: string | null;
  screenWidth?: number | null;
  screenHeight?: number | null;
  screenFps?: number | null;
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
  ],
  iceCandidatePoolSize: 4,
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
    cameraStreamId:
      typeof obj.cameraStreamId === 'string' ? obj.cameraStreamId : null,
    screenStreamId:
      typeof obj.screenStreamId === 'string' ? obj.screenStreamId : null,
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

interface PeerRecord {
  peerId: string;
  sessionId: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  streamById: Map<string, MediaStream>;
}

export interface VoiceSessionApi {
  connectedRoom: ConnectedVoiceRoom | null;
  connectionState: 'disconnected' | 'connecting' | 'connected';
  participants: VoiceParticipantState[];
  muted: boolean;
  deafened: boolean;
  speaking: boolean;
  audioLevel: number;
  cameraOn: boolean;
  screenSharing: boolean;
  streamQuality: StreamQualityPreset;
  remoteVolume: number;
  micError: string;
  mediaError: string;
  localMicStream: MediaStream | null;
  localCameraStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  remoteStreams: Record<string, PeerMediaStreams>;
  joinChannel: (room: ConnectedVoiceRoom) => Promise<void>;
  leaveChannel: () => Promise<void>;
  toggleMute: () => Promise<void>;
  toggleDeafen: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  startScreenShare: (qualityOverride?: StreamQualityPreset) => Promise<void>;
  stopScreenShare: () => Promise<void>;
  setStreamQuality: (preset: StreamQualityPreset) => Promise<void>;
  setRemoteVolume: (vol: number) => void;
  clearErrors: () => void;
}

export function useVoiceSession(currentUserId: string): VoiceSessionApi {
  const [connectedRoom, setConnectedRoom] = useState<ConnectedVoiceRoom | null>(null);
  const [connectionState, setConnectionState] = useState<
    'disconnected' | 'connecting' | 'connected'
  >('disconnected');
  const [participants, setParticipants] = useState<VoiceParticipantState[]>([]);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [streamQuality, setStreamQualityState] = useState<StreamQualityPreset>('4k60');
  const [remoteVolume, setRemoteVolume] = useState(1);
  const [micError, setMicError] = useState('');
  const [mediaError, setMediaError] = useState('');
  const [localMicStream, setLocalMicStream] = useState<MediaStream | null>(null);
  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, PeerMediaStreams>>({});
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);

  const roomRef = useRef<ConnectedVoiceRoom | null>(null);
  const sessionIdRef = useRef<string>('');
  const mutedRef = useRef(false);
  const deafenedRef = useRef(false);
  const speakingRef = useRef(false);
  const cameraOnRef = useRef(false);
  const screenSharingRef = useRef(false);
  const streamQualityRef = useRef<StreamQualityPreset>('4k60');
  const remoteVolumeRef = useRef(1);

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
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  roomRef.current = connectedRoom;
  mutedRef.current = muted;
  deafenedRef.current = deafened;
  cameraOnRef.current = cameraOn;
  screenSharingRef.current = screenSharing;
  streamQualityRef.current = streamQuality;
  remoteVolumeRef.current = remoteVolume;

  const rebuildRemoteStreamsSnapshot = useCallback(() => {
    const next: Record<string, PeerMediaStreams> = {};
    const pMap = new Map(participantsRef.current.map((p) => [p.userId, p]));

    for (const [peerId, rec] of peersRef.current.entries()) {
      const pState = pMap.get(peerId);
      let audioStream: MediaStream | null = null;
      let cameraStream: MediaStream | null = null;
      let screenStream: MediaStream | null = null;

      const videoStreams: MediaStream[] = [];
      for (const stream of rec.streamById.values()) {
        const hasLiveAudio = stream.getAudioTracks().some((t) => t.readyState === 'live');
        const hasLiveVideo = stream.getVideoTracks().some((t) => t.readyState === 'live');

        if (pState?.screenStreamId && stream.id === pState.screenStreamId && hasLiveVideo) {
          screenStream = stream;
          continue;
        }
        if (pState?.cameraStreamId && stream.id === pState.cameraStreamId && hasLiveVideo) {
          cameraStream = stream;
          continue;
        }
        if (hasLiveVideo) {
          videoStreams.push(stream);
        }
        if (hasLiveAudio && !hasLiveVideo) {
          audioStream = stream;
        }
      }

      for (const vs of videoStreams) {
        if (!screenStream && pState?.screenSharing && !pState?.cameraOn) {
          screenStream = vs;
        } else if (!cameraStream && pState?.cameraOn) {
          cameraStream = vs;
        } else if (!screenStream && pState?.screenSharing) {
          screenStream = vs;
        } else if (!cameraStream) {
          cameraStream = vs;
        }
      }

      // Ensure remote peer audio plays smoothly through managed <audio> element
      const existingAudioEl = remoteAudioElsRef.current.get(peerId);
      if (audioStream) {
        const el = existingAudioEl || document.createElement('audio');
        el.autoplay = true;
        el.setAttribute('playsinline', 'true');
        el.muted = deafenedRef.current;
        el.volume = Math.max(0, Math.min(1, remoteVolumeRef.current));
        if (el.srcObject !== audioStream) {
          el.srcObject = audioStream;
          el.play().catch(() => {});
        }
        remoteAudioElsRef.current.set(peerId, el);
      } else if (existingAudioEl) {
        existingAudioEl.srcObject = null;
        remoteAudioElsRef.current.delete(peerId);
      }

      next[peerId] = { audioStream, cameraStream, screenStream };
    }

    setRemoteStreams(next);
  }, []);

  useEffect(() => {
    for (const el of remoteAudioElsRef.current.values()) {
      el.muted = deafened;
      el.volume = Math.max(0, Math.min(1, remoteVolume));
    }
  }, [deafened, remoteVolume]);

  const syncSelfParticipant = useCallback(
    async (patch?: Partial<VoiceParticipantState>) => {
      const room = roomRef.current;
      const sessionId = sessionIdRef.current;
      if (!room || !sessionId || !currentUserId) return;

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
        cameraStreamId: camStreamRef.current?.id || null,
        screenStreamId: screenStreamRef.current?.id || null,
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

  const syncLocalTracksToPeer = useCallback(
    async (rec: PeerRecord) => {
      const desiredTracks: Array<{ track: MediaStreamTrack; stream: MediaStream; kind: 'mic' | 'cam' | 'screen' }> = [];

      if (micStreamRef.current) {
        for (const t of micStreamRef.current.getAudioTracks()) {
          if (t.readyState === 'live') {
            desiredTracks.push({ track: t, stream: micStreamRef.current, kind: 'mic' });
          }
        }
      }
      if (camStreamRef.current) {
        for (const t of camStreamRef.current.getVideoTracks()) {
          if (t.readyState === 'live') {
            desiredTracks.push({ track: t, stream: camStreamRef.current, kind: 'cam' });
          }
        }
      }
      if (screenStreamRef.current) {
        for (const t of screenStreamRef.current.getTracks()) {
          if (t.readyState === 'live') {
            desiredTracks.push({ track: t, stream: screenStreamRef.current, kind: 'screen' });
          }
        }
      }

      const senders = rec.pc.getSenders();
      const desiredIds = new Set(desiredTracks.map((d) => d.track.id));

      for (const sender of senders) {
        if (sender.track && !desiredIds.has(sender.track.id)) {
          try {
            rec.pc.removeTrack(sender);
          } catch {
            // Ignore removeTrack errors on closed connection
          }
        }
      }

      for (const item of desiredTracks) {
        const alreadySending = rec.pc
          .getSenders()
          .some((s) => s.track && s.track.id === item.track.id);
        if (!alreadySending) {
          const sender = rec.pc.addTrack(item.track, item.stream);
          if (item.track.kind === 'video') {
            await applySenderQuality(sender, streamQualityRef.current);
          }
        } else if (item.track.kind === 'video') {
          const sender = rec.pc
            .getSenders()
            .find((s) => s.track && s.track.id === item.track.id);
          if (sender) {
            await applySenderQuality(sender, streamQualityRef.current);
          }
        }
      }
    },
    [],
  );

  const destroyPeer = useCallback((peerId: string) => {
    const rec = peersRef.current.get(peerId);
    if (rec) {
      try {
        rec.pc.onicecandidate = null;
        rec.pc.ontrack = null;
        rec.pc.onnegotiationneeded = null;
        rec.pc.close();
      } catch {
        // Ignore close errors
      }
      peersRef.current.delete(peerId);
    }
    const audioEl = remoteAudioElsRef.current.get(peerId);
    if (audioEl) {
      audioEl.srcObject = null;
      remoteAudioElsRef.current.delete(peerId);
    }
  }, []);

  const ensurePeer = useCallback(
    async (peerUserId: string, peerSessionId: string): Promise<PeerRecord> => {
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
        pendingCandidates: [],
        streamById: new Map(),
      };
      peersRef.current.set(peerUserId, rec);

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return;
        void sendSignal(peerUserId, peerSessionId, {
          type: 'ice',
          candidate: candidate.toJSON(),
        });
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] || new MediaStream([event.track]);
        rec.streamById.set(stream.id, stream);

        event.track.onended = () => {
          const allEnded = stream.getTracks().every((t) => t.readyState === 'ended');
          if (allEnded) {
            rec.streamById.delete(stream.id);
          }
          rebuildRemoteStreamsSnapshot();
        };
        stream.onremovetrack = () => {
          if (stream.getTracks().length === 0) {
            rec.streamById.delete(stream.id);
          }
          rebuildRemoteStreamsSnapshot();
        };

        rebuildRemoteStreamsSnapshot();
      };

      pc.onnegotiationneeded = async () => {
        if (rec.makingOffer || pc.signalingState !== 'stable') return;
        try {
          rec.makingOffer = true;
          const offer = await pc.createOffer();
          if (pc.signalingState !== 'stable') return;
          const maxKbps = Math.round(
            STREAM_QUALITY_PRESETS[streamQualityRef.current].maxBitrate / 1000,
          );
          const boostedSdp = offer.sdp
            ? boostVideoSdpBitrate(offer.sdp, maxKbps)
            : offer.sdp;
          await pc.setLocalDescription({ type: 'offer', sdp: boostedSdp });
          if (pc.localDescription) {
            await sendSignal(peerUserId, peerSessionId, {
              type: 'offer',
              sdp: {
                type: pc.localDescription.type,
                sdp: pc.localDescription.sdp,
              },
            });
          }
        } catch {
          // Non-fatal negotiation race; perfect negotiation retries automatically
        } finally {
          rec.makingOffer = false;
        }
      };

      await syncLocalTracksToPeer(rec);

      // If we are in listen-only mode with no local tracks and we are the initiator,
      // add recvonly transceivers so we can receive remote audio + 4K streams immediately.
      if (
        pc.getSenders().length === 0 &&
        currentUserId > peerUserId &&
        pc.getTransceivers().length === 0
      ) {
        try {
          pc.addTransceiver('audio', { direction: 'recvonly' });
          pc.addTransceiver('video', { direction: 'recvonly' });
        } catch {
          // Ignore
        }
      }

      return rec;
    },
    [currentUserId, destroyPeer, rebuildRemoteStreamsSnapshot, sendSignal, syncLocalTracksToPeer],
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
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.45;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        vadTimerRef.current = window.setInterval(() => {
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
          const level = Math.min(1, avg * 3.2);
          setAudioLevel(level);

          const now = Date.now();
          if (level > 0.085) {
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

    cameraOnRef.current = false;
    screenSharingRef.current = false;
    setCameraOn(false);
    setScreenSharing(false);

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
    async (room: ConnectedVoiceRoom) => {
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
      setConnectionState('connecting');

      const sessionId = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      sessionIdRef.current = sessionId;
      roomRef.current = room;
      setConnectedRoom(room);

      // Acquire microphone if available (graceful fallback to listen-only)
      let initialMuted = mutedRef.current || deafenedRef.current;
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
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
            t.enabled = !initialMuted;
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

      try {
        dbOnDisconnect(participantRef).remove();
        dbOnDisconnect(signalsRef).remove();
      } catch {
        // Ignore onDisconnect errors in local mode
      }

      await dbSet(participantRef, {
        userId: currentUserId,
        sessionId,
        joinedAt: Date.now(),
        muted: initialMuted,
        deafened: deafenedRef.current,
        speaking: false,
        cameraOn: false,
        screenSharing: false,
        streamQuality: streamQualityRef.current,
        cameraStreamId: null,
        screenStreamId: null,
      });

      setConnectionState('connected');

      // Listen for participants in this voice channel
      unsubRoomRef.current = dbOnValue(
        dbRef(`voiceRooms/${room.serverId}/${room.channelId}/participants`),
        async (snap) => {
          const raw = snap.exists() ? (snap.val() as Record<string, unknown>) : {};
          const list: VoiceParticipantState[] = [];
          const activePeerIds = new Set<string>();

          for (const [uid, val] of Object.entries(raw)) {
            const parsed = normalizeParticipant(uid, val);
            if (!parsed) continue;
            list.push(parsed);
            if (parsed.userId !== currentUserId && parsed.sessionId) {
              activePeerIds.add(parsed.userId);
              await ensurePeer(parsed.userId, parsed.sessionId);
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
      unsubSignalsRef.current = dbOnValue(signalsRef, async (snap) => {
        if (!snap.exists()) return;
        const rawSignals = snap.val() as Record<string, VoiceSignalPayload>;
        for (const [signalKey, payload] of Object.entries(rawSignals)) {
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

          const rec = await ensurePeer(
            payload.fromUserId,
            payload.fromSessionId || '',
          );
          const pc = rec.pc;
          const polite = currentUserId < payload.fromUserId;

          try {
            if (payload.type === 'offer' && payload.sdp) {
              const readyForOffer =
                !rec.makingOffer &&
                (pc.signalingState === 'stable' ||
                  rec.isSettingRemoteAnswerPending);
              const offerCollision = !readyForOffer;
              rec.ignoreOffer = !polite && offerCollision;
              if (rec.ignoreOffer) continue;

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
              try {
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
                } else {
                  rec.pendingCandidates.push(payload.candidate);
                }
              } catch {
                if (!rec.ignoreOffer) {
                  // Ignore late ICE candidates
                }
              }
            }
          } catch {
            // Keep session resilient if a transient signaling collision happens
          }
        }
      });
    },
    [
      cleanupMediaAndConnections,
      currentUserId,
      destroyPeer,
      ensurePeer,
      rebuildRemoteStreamsSnapshot,
      sendSignal,
      startVad,
    ],
  );

  const toggleMute = useCallback(async () => {
    const nextMuted = !mutedRef.current;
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
    });
  }, [syncSelfParticipant]);

  const toggleDeafen = useCallback(async () => {
    const nextDeafened = !deafenedRef.current;
    deafenedRef.current = nextDeafened;
    setDeafened(nextDeafened);

    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !mutedRef.current && !nextDeafened;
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
    if (cameraOnRef.current) {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
      cameraOnRef.current = false;
      setCameraOn(false);
      setLocalCameraStream(null);
      for (const rec of peersRef.current.values()) {
        await syncLocalTracksToPeer(rec);
      }
      await syncSelfParticipant({ cameraOn: false, cameraStreamId: null });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera capture is not supported in this browser.');
      return;
    }

    const cfg = STREAM_QUALITY_PRESETS[streamQualityRef.current];
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: cfg.width },
          height: { ideal: cfg.height },
          frameRate: { ideal: cfg.frameRate },
        },
        audio: false,
      });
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
              Array.from(peersRef.current.values()).map((r) => syncLocalTracksToPeer(r)),
            );
            void syncSelfParticipant({ cameraOn: false, cameraStreamId: null });
          }
        };
      }

      for (const rec of peersRef.current.values()) {
        await syncLocalTracksToPeer(rec);
      }
      await syncSelfParticipant({ cameraOn: true, cameraStreamId: camStream.id });
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Could not access camera.',
      );
    }
  }, [syncLocalTracksToPeer, syncSelfParticipant]);

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    screenSharingRef.current = false;
    setScreenSharing(false);
    setLocalScreenStream(null);
    for (const rec of peersRef.current.values()) {
      await syncLocalTracksToPeer(rec);
    }
    await syncSelfParticipant({
      screenSharing: false,
      screenStreamId: null,
      screenWidth: null,
      screenHeight: null,
      screenFps: null,
    });
  }, [syncLocalTracksToPeer, syncSelfParticipant]);

  const startScreenShare = useCallback(
    async (qualityOverride?: StreamQualityPreset) => {
      setMediaError('');
      const preset = qualityOverride || streamQualityRef.current;
      if (qualityOverride && qualityOverride !== streamQualityRef.current) {
        streamQualityRef.current = qualityOverride;
        setStreamQualityState(qualityOverride);
      }

      if (!navigator.mediaDevices?.getDisplayMedia) {
        setMediaError('Screen sharing is not supported in this browser.');
        return;
      }

      const cfg = STREAM_QUALITY_PRESETS[preset];
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: cfg.width, max: 3840 },
            height: { ideal: cfg.height, max: 2160 },
            frameRate: { ideal: cfg.frameRate, max: 60 },
          },
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });

        if (screenStreamRef.current) {
          screenStreamRef.current.getTracks().forEach((t) => t.stop());
        }

        const vTrack = displayStream.getVideoTracks()[0];
        if (vTrack) {
          try {
            vTrack.contentHint = 'motion';
            await vTrack.applyConstraints({
              width: { ideal: cfg.width },
              height: { ideal: cfg.height },
              frameRate: { ideal: cfg.frameRate },
            });
          } catch {
            // Keep browser-chosen capture dimensions if constraints cannot be forced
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

        for (const rec of peersRef.current.values()) {
          await syncLocalTracksToPeer(rec);
        }

        const settings = vTrack?.getSettings?.();
        await syncSelfParticipant({
          screenSharing: true,
          streamQuality: preset,
          screenStreamId: displayStream.id,
          screenWidth: settings?.width ?? cfg.width,
          screenHeight: settings?.height ?? cfg.height,
          screenFps: settings?.frameRate ? Math.round(settings.frameRate) : cfg.frameRate,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          return;
        }
        setMediaError(
          err instanceof Error ? err.message : 'Could not start screen share.',
        );
      }
    },
    [stopScreenShare, syncLocalTracksToPeer, syncSelfParticipant],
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
    return () => {
      void cleanupMediaAndConnections();
    };
  }, [cleanupMediaAndConnections]);

  const clearErrors = useCallback(() => {
    setMicError('');
    setMediaError('');
  }, []);

  return {
    connectedRoom,
    connectionState,
    participants,
    muted,
    deafened,
    speaking,
    audioLevel,
    cameraOn,
    screenSharing,
    streamQuality,
    remoteVolume,
    micError,
    mediaError,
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
    clearErrors,
  };
}
