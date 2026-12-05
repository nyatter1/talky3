import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { FastForward, Volume2, VolumeX, X } from 'lucide-react';
import {
  LIVE_EVENT_DURATION_SEC,
  isLiveEventDeveloper,
  markLiveEventNonceCompleted,
  type LiveEventSnapshot,
} from '../lib/liveEvent';
import { useLiveEventCast } from '../lib/liveEventCast';
import { LiveEventThreeFinale } from './LiveEventThreeFinale';
import {
  ForgottenEyesPortrait,
  ForgottenSpriteStage,
} from './ForgottenSpriteStage';
import {
  LiveMemberPortrait,
  STORY_ROLE_NAMES,
  buildForgottenStoryScript,
  getActiveStoryBeat,
  getStoryMemberForSpeaker,
  type StoryBeat,
  type StorySceneId,
} from './LiveEventStoryCast';
import type { UserProfile } from '../lib/storage';

interface LiveEventOverlayProps {
  liveState: LiveEventSnapshot;
  currentUser: UserProfile | null;
  muted: boolean;
  onToggleMute: () => void;
  onUnlockAudio?: () => void;
}

function getSceneHeading(scene: StorySceneId): string {
  if (scene.startsWith('scene-1')) return 'Scene 1 · The Beginning';
  if (scene.startsWith('scene-2')) return 'Scene 2 · The Warning';
  if (scene.startsWith('scene-3')) return 'Scene 3 · The Old Days';
  if (scene.startsWith('scene-4')) return 'Scene 4 · The Betrayal';
  if (scene.startsWith('scene-5')) return 'Scene 5 · The Final Confrontation';
  return 'Scene 6 · The End?';
}

function OldTalkyMark({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <svg
        viewBox="0 0 64 64"
        className={className}
        aria-hidden="true"
      >
        <rect
          x="8"
          y="10"
          width="48"
          height="38"
          rx="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <path
          d="M22 48 L18 56 L30 48"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="29" r="2.5" fill="currentColor" />
        <circle cx="32" cy="29" r="2.5" fill="currentColor" />
        <circle cx="40" cy="29" r="2.5" fill="currentColor" />
      </svg>
      <span className="text-xs font-medium tracking-[0.34em] uppercase opacity-75">
        talky
      </span>
    </div>
  );
}

export function LiveEventOverlay({
  liveState,
  currentUser,
  muted,
  onToggleMute,
  onUnlockAudio,
}: LiveEventOverlayProps) {
  const isLive = liveState.phase === 'live';
  const isDev = isLiveEventDeveloper(currentUser);
  const totalSec = liveState.config?.eventDurationSec ?? LIVE_EVENT_DURATION_SEC;
  const nonce = liveState.config?.nonce ?? 'default';

  const cast = useLiveEventCast(isLive, currentUser, nonce);
  const script = useMemo(() => buildForgottenStoryScript(), []);

  const [devTimeOffsetSec, setDevTimeOffsetSec] = useState(0);
  useEffect(() => {
    setDevTimeOffsetSec(0);
  }, [nonce]);

  const rawElapsed = liveState.elapsedSinceZeroSec;
  const elapsedSec = Math.min(totalSec, Math.max(0, rawElapsed + devTimeOffsetSec));

  const [audioBlocked, setAudioBlocked] = useState(false);
  const activeAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const ambientAudioRef = useRef<HTMLAudioElement | null>(null);
  const firedCuesRef = useRef<Set<string>>(new Set());
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    firedCuesRef.current.clear();
  }, [nonce]);

  const stopAmbientAudio = useCallback(() => {
    if (ambientAudioRef.current) {
      try {
        ambientAudioRef.current.pause();
        ambientAudioRef.current.currentTime = 0;
      } catch {
        // Ignore
      }
      ambientAudioRef.current = null;
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    stopAmbientAudio();
    for (const el of activeAudioElsRef.current) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    activeAudioElsRef.current = [];
  }, [stopAmbientAudio]);

  const playRealSfx = useCallback(
    (src: string, volume = 0.75, loop = false): HTMLAudioElement | null => {
      if (mutedRef.current || typeof Audio === 'undefined') return null;
      try {
        const el = new Audio(src);
        el.volume = Math.max(0, Math.min(1, volume));
        el.loop = loop;
        if (loop) {
          stopAmbientAudio();
          ambientAudioRef.current = el;
        } else {
          activeAudioElsRef.current.push(el);
          el.addEventListener('ended', () => {
            activeAudioElsRef.current = activeAudioElsRef.current.filter(
              (item) => item !== el,
            );
          });
        }
        el.play()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
        return el;
      } catch {
        return null;
      }
    },
    [stopAmbientAudio],
  );

  const handleUnlockAudio = useCallback(() => {
    if (mutedRef.current) {
      onToggleMute();
    }
    onUnlockAudio?.();
    setAudioBlocked(false);
  }, [onToggleMute, onUnlockAudio]);

  const activeBeat: StoryBeat = useMemo(
    () => getActiveStoryBeat(script, elapsedSec),
    [script, elapsedSec],
  );

  // Curated real online SFX mapped strictly to script beats (zero AI synth noise)
  useEffect(() => {
    if (!isLive) {
      stopAllAudio();
      return;
    }

    const fireOnce = (
      key: string,
      minSec: number,
      maxLateSec: number,
      fn: () => void,
    ) => {
      if (firedCuesRef.current.has(key)) return;
      if (elapsedSec >= minSec && elapsedSec <= minSec + maxLateSec) {
        firedCuesRef.current.add(key);
        fn();
      } else if (elapsedSec > minSec + maxLateSec) {
        firedCuesRef.current.add(key);
      }
    };

    // Scene 1: Quiet old Talky notifications on black screen
    fireOnce('s1-notif-1', 0.4, 3.0, () => {
      playRealSfx('/assets/live-event/old_notif_1.mp3', 0.34);
    });
    fireOnce('s1-notif-2', 2.2, 3.0, () => {
      playRealSfx('/assets/live-event/old_notif_2.mp3', 0.28);
    });
    fireOnce('s1-notif-3', 13.6, 2.5, () => {
      playRealSfx('/assets/live-event/old_notif_1.mp3', 0.2);
    });
    fireOnce('s1-glitch', 33.8, 2.5, () => {
      playRealSfx('/assets/live-event/glitch_small.mp3', 0.72);
    });

    // Scene 2: Dark tension ambience + loud red glitch
    fireOnce('s2-ambience', 43.5, 4.0, () => {
      playRealSfx('/assets/live-event/dark_ambience.mp3', 0.38, true);
    });
    fireOnce('s2-loud-glitch', 84.3, 2.5, () => {
      playRealSfx('/assets/live-event/glitch_loud.mp3', 0.85);
    });

    // Scene 3: Transition into old Talky memories
    fireOnce('s3-rewind', 94.0, 3.0, () => {
      playRealSfx('/assets/live-event/rewind_memory.mp3', 0.62);
    });
    fireOnce('s3-screen-glitch', 116.8, 2.5, () => {
      playRealSfx('/assets/live-event/glitch_small.mp3', 0.55);
    });

    // Scene 4: Destabilising readout & Forgotten ambush
    fireOnce('s4-destabilise', 141.0, 3.0, () => {
      playRealSfx('/assets/live-event/suspense_hit.mp3', 0.68);
    });
    fireOnce('s4-ambush', 166.0, 2.8, () => {
      playRealSfx('/assets/live-event/suspense_hit.mp3', 0.85);
    });

    // Scene 5: Final confrontation collapse riser -> white flash restoration
    fireOnce('s5-collapse-riser', 199.2, 3.5, () => {
      playRealSfx('/assets/live-event/trailer_riser.mp3', 0.78);
      playRealSfx('/assets/live-event/heartbeat_rise.mp3', 0.58);
    });
    fireOnce('s5-white-flash', 219.0, 3.0, () => {
      stopAmbientAudio();
      playRealSfx('/assets/live-event/core_impact.mp3', 0.88);
      playRealSfx('/assets/live-event/restore_orchestra.mp3', 0.82);
    });

    // Scene 6: Quiet resolution chime
    fireOnce('s6-final-chime', 234.5, 3.5, () => {
      playRealSfx('/assets/live-event/final_chime.mp3', 0.65);
    });
  }, [elapsedSec, isLive, playRealSfx, stopAllAudio, stopAmbientAudio]);

  useEffect(() => {
    if (muted) {
      stopAllAudio();
    }
  }, [muted, stopAllAudio]);

  useEffect(() => {
    if (!isLive || !liveState.config?.nonce) return;
    if (elapsedSec >= totalSec) {
      stopAllAudio();
      markLiveEventNonceCompleted(liveState.config.nonce);
    }
  }, [elapsedSec, isLive, liveState.config?.nonce, stopAllAudio, totalSec]);

  if (!isLive || typeof document === 'undefined') return null;

  const scene = activeBeat.scene;
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));

  // Visual progress metrics per scene
  const isScene1 = scene.startsWith('scene-1');
  const isScene2 = scene.startsWith('scene-2');
  const isScene3 = scene.startsWith('scene-3');
  const isScene4 = scene.startsWith('scene-4');
  const isScene5 = scene.startsWith('scene-5');
  const isScene6 = scene.startsWith('scene-6');

  const approachProgress = Math.max(0, Math.min(1, (elapsedSec - 43.5) / 41.0));
  const flickerDim =
    elapsedSec >= 43.5 && elapsedSec < 46.2
      ? Math.sin((elapsedSec - 43.5) * 26) > 0.25
        ? 0.25
        : 1
      : 1;

  const isRedCorrupt = scene === 'scene-2-corrupt';
  const collapseIntensity = isScene5
    ? Math.max(0, Math.min(1, (elapsedSec - 179.5) / 39.5))
    : 0;
  const whiteFlashOpacity =
    elapsedSec >= 219.0 && elapsedSec < 222.5
      ? Math.pow(Math.max(0, 1 - (elapsedSec - 219.0) / 3.5), 1.8)
      : 0;
  const fadingForgottenProgress = Math.max(
    0,
    Math.min(1, (elapsedSec - 225.5) / 5.5),
  );
  const logoMorphToNew = elapsedSec >= 238.8;
  const coreStabilityPct =
    elapsedSec >= 206.5
      ? 5
      : elapsedSec >= 199.5
        ? 10
        : Math.max(14, Math.round(48 - Math.max(0, elapsedSec - 141) * 1.1));

  // Resolve bottom speaker stack details
  const activeSpeaker = activeBeat.speaker;
  const member = getStoryMemberForSpeaker(activeSpeaker, cast);
  const roleName = STORY_ROLE_NAMES[activeSpeaker];
  const hasDifferentAccountName =
    member &&
    member.displayName.trim().toLowerCase() !== roleName.trim().toLowerCase();

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="The Day We Forgot — Talky Live Event"
      className="fixed inset-0 z-[9800] overflow-hidden select-none bg-black text-white"
    >
      {/* Top 1px Minimal Progress Line */}
      <div className="fixed top-0 inset-x-0 z-[9960] h-px bg-white/10 pointer-events-none">
        <div
          className="h-full bg-white/75 transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Minimal Top Bar */}
      <div className="fixed top-4 inset-x-5 z-[9960] flex items-center justify-between gap-4 pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto">
          <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/45">
            {getSceneHeading(scene)}
          </span>

          {isDev && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDevTimeOffsetSec((prev) => prev + 15)}
                className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/15 text-white/75 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Developer Preview: Skip +15 seconds"
              >
                <FastForward className="w-3 h-3" />
                <span>+15s</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (nonce) {
                    stopAllAudio();
                    markLiveEventNonceCompleted(nonce);
                  }
                }}
                className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/15 text-white/75 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Developer Preview: End Event"
              >
                <X className="w-3 h-3" />
                <span>End</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {(audioBlocked || muted) && (
            <button
              type="button"
              onClick={handleUnlockAudio}
              className="h-7 px-3 rounded-md bg-white text-black hover:bg-white/90 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Volume2 className="w-3 h-3" />
              <span>Enable Sound</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Live Event' : 'Mute Live Event'}
            className="w-7 h-7 rounded-md bg-white/[0.06] hover:bg-white/15 text-white/70 flex items-center justify-center cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* MAIN CINEMATIC STAGE */}
      <div className="relative w-full h-full">
        {/* SCENE 1 — THE BEGINNING */}
        {isScene1 && (
          <div className="absolute inset-0 bg-black flex items-center justify-center pb-36">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{
                opacity: elapsedSec >= 0.8 ? 0.68 : 0,
                scale: 1,
              }}
              transition={{ duration: 2.2, ease: 'easeOut' }}
              className="text-white/75"
            >
              <OldTalkyMark className="w-16 h-16" />
            </motion.div>

            {/* Brief subtle glitch flash when UNKNOWN speaks */}
            {scene === 'scene-1-glitch' && elapsedSec < 34.8 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'repeating-linear-gradient(0deg, rgba(220,38,38,0.16) 0px, rgba(220,38,38,0.16) 2px, transparent 2px, transparent 9px)',
                }}
              />
            )}
          </div>
        )}

        {/* SCENE 2 — THE WARNING (2 Red Glowing Eyes Growing + 2x3 Sprite Walk-Up -> Red Environment) */}
        {isScene2 && (
          <div
            className="absolute inset-0 flex items-center justify-center pb-32 transition-colors duration-700"
            style={{
              backgroundColor: isRedCorrupt ? '#160204' : '#030304',
              opacity: flickerDim,
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none transition-opacity duration-700"
              style={{
                background: isRedCorrupt
                  ? 'radial-gradient(circle at 50% 44%, rgba(220,38,38,0.28) 0%, rgba(45,4,8,0.6) 45%, #090102 100%)'
                  : 'radial-gradient(circle at 50% 44%, rgba(127,29,29,0.14) 0%, rgba(0,0,0,0.92) 60%, #000000 100%)',
              }}
            />

            <div className="relative z-10 w-full max-w-3xl h-[68vh]">
              <ForgottenSpriteStage
                mode={isRedCorrupt ? 'corrupt' : 'approach'}
                progress={approachProgress}
              />
            </div>

            {isRedCorrupt && (
              <div className="absolute top-20 inset-x-0 text-center pointer-events-none z-20">
                <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-red-400/80">
                  Memory Corruption Detected
                </p>
              </div>
            )}
          </div>
        )}

        {/* SCENE 3 — THE OLD DAYS (Minimal Nostalgic Talky Environment + Screen Appearance) */}
        {isScene3 && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center px-5 pb-40 transition-colors duration-700"
            style={{
              backgroundColor: scene === 'scene-3-normal' ? '#07080a' : '#0b0c10',
            }}
          >
            {/* The Forgotten appears on a quiet overhead screen during s3-f1..s3-w4 */}
            <AnimatePresence>
              {scene === 'scene-3-screen' && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.4 }}
                  className="w-full max-w-sm h-40 mb-4 rounded-lg border border-red-500/35 bg-[#060203] overflow-hidden relative"
                >
                  <ForgottenSpriteStage mode="screen" progress={0.6} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Clean Minimal Old Talky Layout */}
            <div className="w-full max-w-2xl rounded-lg border border-white/10 bg-[#111318] overflow-hidden text-left">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs text-white/55">
                <span className="font-medium text-white/80">Talky Classic</span>
                <span>#general</span>
              </div>
              <div className="grid grid-cols-[130px_1fr] min-h-[210px]">
                <div className="border-r border-white/10 p-3 space-y-1.5 text-xs text-white/45">
                  <div className="text-white/85 font-medium"># general</div>
                  <div># random</div>
                  <div># lounge</div>
                  <div># archive</div>
                </div>
                <div className="p-4 space-y-3 text-xs sm:text-sm text-white/75">
                  <div>
                    <span className="font-semibold text-white/90">W1nt3r:</span>{' '}
                    <span className="text-white/60">
                      first message on the server. let&apos;s see if this thing works
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-white/90">Pixel:</span>{' '}
                    <span className="text-white/60">
                      wait it actually loads instantly lol
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-white/90">Toast:</span>{' '}
                    <span className="text-white/60">
                      telling everyone from school to join right now
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-white/90">Nova:</span>{' '}
                    <span className="text-white/60">
                      late nights in here never miss
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SCENE 4 — THE BETRAYAL (Memory Core Destabilising + Forgotten Ambush) */}
        {isScene4 && (
          <div className="absolute inset-0 bg-[#050507] flex items-center justify-center pb-36 px-6">
            {scene === 'scene-4-destabilize' && (
              <div className="text-center space-y-3">
                <div className="text-[11px] font-medium uppercase tracking-[0.3em] text-red-400/80">
                  Memory Core Destabilising
                </div>
                <div className="text-6xl sm:text-7xl font-light tabular-nums tracking-tight text-white">
                  {coreStabilityPct}%
                </div>
                <div className="w-48 h-px bg-white/15 mx-auto overflow-hidden">
                  <div
                    className="h-full bg-red-400/80 transition-all duration-300"
                    style={{ width: `${coreStabilityPct}%` }}
                  />
                </div>
              </div>
            )}

            {scene === 'scene-4-ambush' && (
              <div className="relative w-full max-w-2xl h-[62vh]">
                <ForgottenSpriteStage mode="blocking" progress={0.8} />
              </div>
            )}
          </div>
        )}

        {/* SCENE 5 — THE FINAL CONFRONTATION (Three.js Core + Forgotten + White Flash Restore) */}
        {isScene5 && (
          <div className="absolute inset-0 bg-[#030306] flex items-center justify-center">
            <LiveEventThreeFinale intensity={collapseIntensity} />

            {scene !== 'scene-5-restore' && (
              <div className="relative z-10 w-full max-w-2xl h-[62vh] pb-24 pointer-events-none">
                <ForgottenSpriteStage mode="core" progress={collapseIntensity} />
              </div>
            )}

            {scene === 'scene-5-collapse' && (
              <div className="fixed top-16 inset-x-0 text-center pointer-events-none z-20">
                <span className="text-xs font-medium uppercase tracking-[0.28em] text-white/75 tabular-nums">
                  Memory Core · {coreStabilityPct}%
                </span>
              </div>
            )}

            {whiteFlashOpacity > 0 && (
              <div
                className="fixed inset-0 bg-white pointer-events-none z-[9940]"
                style={{ opacity: whiteFlashOpacity }}
              />
            )}
          </div>
        )}

        {/* SCENE 6 — THE END? (Forgotten Fades -> Black -> Old Logo to New Logo -> End Card) */}
        {isScene6 && (
          <div
            className="absolute inset-0 flex items-center justify-center px-6 transition-colors duration-1000"
            style={{
              backgroundColor: scene === 'scene-6-fade' ? '#07080b' : '#000000',
            }}
          >
            {scene === 'scene-6-fade' && (
              <div className="w-full max-w-2xl h-[60vh] pb-24">
                <ForgottenSpriteStage
                  mode="fading"
                  progress={fadingForgottenProgress}
                />
              </div>
            )}

            {scene === 'scene-6-logos' && (
              <div className="relative flex items-center justify-center pb-32 w-40 h-40">
                <AnimatePresence mode="wait">
                  {!logoMorphToNew ? (
                    <motion.div
                      key="old-logo"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.78 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={{ duration: 0.8 }}
                      className="text-white/80"
                    >
                      <OldTalkyMark className="w-16 h-16" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="new-logo"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 1.0, ease: 'easeOut' }}
                      className="flex flex-col items-center gap-3"
                    >
                      <img
                        src="/logo.png"
                        alt="Talky"
                        className="w-20 h-20 object-contain"
                      />
                      <span className="text-xs font-medium tracking-[0.34em] uppercase text-white/75">
                        talky
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {scene === 'scene-6-endcard' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.1 }}
                className="text-center space-y-5 max-w-lg"
              >
                <div className="space-y-2.5">
                  <p className="text-lg sm:text-2xl font-medium tracking-[0.16em] uppercase text-white">
                    Some memories never fade.
                  </p>
                  <p className="text-xs sm:text-sm font-normal tracking-[0.26em] uppercase text-white/60">
                    Welcome back to Talky.
                  </p>
                </div>

                {elapsedSec >= 249 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6 }}
                    className="pt-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (nonce) {
                          stopAllAudio();
                          markLiveEventNonceCompleted(nonce);
                        }
                      }}
                      className="h-9 px-5 rounded-md border border-white/20 bg-white/[0.06] hover:bg-white hover:text-black text-xs font-medium tracking-wider uppercase text-white/85 transition-colors cursor-pointer"
                    >
                      Enter Talky
                    </button>
                  </motion.div>
                )}
              </motion.div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM VERTICAL CHARACTER DIALOGUE STACK: PFP -> NAME -> DIALOGUE */}
      <AnimatePresence mode="wait">
        {activeSpeaker !== 'stage' && activeBeat.line && (
          <motion.div
            key={activeBeat.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-8 sm:bottom-10 inset-x-4 z-[9955] pointer-events-none flex flex-col items-center text-center"
          >
            {/* 1. PFP on Top */}
            <div className="mb-2.5">
              {member ? (
                <LiveMemberPortrait member={member} size={52} highlight />
              ) : (
                <ForgottenEyesPortrait
                  variant={
                    activeSpeaker === 'system'
                      ? 'system'
                      : activeSpeaker === 'unknown'
                        ? 'unknown'
                        : 'forgotten'
                  }
                  size={52}
                />
              )}
            </div>

            {/* 2. Name Under PFP */}
            <div className="flex items-center justify-center gap-1.5 mb-1.5">
              <span
                className={`text-xs font-semibold uppercase tracking-[0.2em] ${
                  activeSpeaker === 'unknown' || activeSpeaker === 'forgotten'
                    ? 'text-red-400'
                    : activeSpeaker === 'system'
                      ? 'text-white/65'
                      : 'text-white'
                }`}
              >
                {roleName}
              </span>
              {hasDifferentAccountName && member && (
                <span className="text-[11px] font-normal text-white/40">
                  · {member.displayName}
                </span>
              )}
            </div>

            {/* 3. Dialogue Under Name */}
            <p
              className={`max-w-xl text-sm sm:text-base leading-relaxed font-normal px-4 ${
                activeSpeaker === 'unknown'
                  ? 'text-red-300 tracking-wide'
                  : activeSpeaker === 'system'
                    ? 'text-white/80 tracking-wide'
                    : 'text-white/95'
              }`}
              style={{
                textShadow: '0 2px 16px rgba(0, 0, 0, 0.9)',
              }}
            >
              {activeBeat.line}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
