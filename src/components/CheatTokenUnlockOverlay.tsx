import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface CheatTokenUnlockOverlayProps {
  open: boolean;
  totalTokens?: number;
  muted?: boolean;
  onComplete: () => void;
}

interface CrackPoint {
  x: number;
  y: number;
}

interface CrackBranch {
  points: CrackPoint[];
  thickness: number;
  depth: number;
  delay: number;
}

interface LightRay {
  angle: number;
  spread: number;
  lengthMult: number;
  speed: number;
  alpha: number;
  isGold: boolean;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  drag: number;
  isShard: boolean;
  rotation: number;
  vRot: number;
  color: string;
}

interface ShockwaveRing {
  radius: number;
  maxRadius: number;
  alpha: number;
  width: number;
}

export function CheatTokenUnlockOverlay({
  open,
  muted = false,
  onComplete,
}: CheatTokenUnlockOverlayProps) {
  const [fadingOut, setFadingOut] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coreGlowRef = useRef<HTMLDivElement | null>(null);
  const flashOverlayRef = useRef<HTMLDivElement | null>(null);
  const revealContainerRef = useRef<HTMLDivElement | null>(null);
  const subTextRef = useRef<HTMLDivElement | null>(null);
  const mainTextRef = useRef<HTMLDivElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElementsRef = useRef<HTMLAudioElement[]>([]);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const cleanupAudio = useCallback(() => {
    for (const el of audioElementsRef.current) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore audio cleanup errors
      }
    }
    audioElementsRef.current = [];
  }, []);

  const ensureAudioCtx = useCallback((): AudioContext | null => {
    if (mutedRef.current || typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playAudioFile = useCallback((src: string, volume = 0.85, playbackRate = 1) => {
    if (mutedRef.current || typeof Audio === 'undefined') return;
    try {
      const el = new Audio(src);
      el.volume = Math.max(0, Math.min(1, volume));
      el.playbackRate = playbackRate;
      audioElementsRef.current.push(el);
      void el.play().catch(() => {});
    } catch {
      // Ignore audio playback errors
    }
  }, []);

  const playChargeRumble = useCallback(() => {
    playAudioFile('/assets/cheat-token/earthquake.ogg', 0.85, 1.05);
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(38, now);
      osc.frequency.linearRampToValueAtTime(84, now + 1.15);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(120, now);
      lp.frequency.linearRampToValueAtTime(360, now + 1.15);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 1.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.28);
    } catch {
      // Ignore synth errors
    }
  }, [ensureAudioCtx, playAudioFile]);

  const playDetonationSfx = useCallback(() => {
    playAudioFile('/assets/cheat-token/crack.wav', 0.85, 0.95);
    playAudioFile('/assets/cheat-token/explosion.ogg', 0.95, 1);

    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(145, now);
      boom.frequency.exponentialRampToValueAtTime(26, now + 0.95);
      boomGain.gain.setValueAtTime(0.45, now);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      boom.connect(boomGain);
      boomGain.connect(ctx.destination);
      boom.start(now);
      boom.stop(now + 1.2);
    } catch {
      // Ignore synth errors
    }
  }, [ensureAudioCtx, playAudioFile]);

  useEffect(() => {
    if (!open) {
      setFadingOut(false);
      cleanupAudio();
      return;
    }

    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const coreGlow = coreGlowRef.current;
    const flashOverlay = flashOverlayRef.current;
    const revealContainer = revealContainerRef.current;
    const subText = subTextRef.current;
    const mainText = mainTextRef.current;
    const ctx = canvas?.getContext('2d');

    if (
      !stage ||
      !canvas ||
      !ctx ||
      !coreGlow ||
      !flashOverlay ||
      !revealContainer ||
      !subText ||
      !mainText
    ) {
      return;
    }

    // Reset DOM visual state cleanly at start
    setFadingOut(false);
    stage.style.transform = '';
    coreGlow.style.opacity = '0';
    coreGlow.style.transform = 'scale(0)';
    flashOverlay.style.opacity = '0';
    revealContainer.style.opacity = '0';
    revealContainer.style.transform = 'scale(0.85)';
    subText.style.transition = '';
    subText.style.opacity = '0';
    subText.style.transform = 'translateY(12px)';
    mainText.style.opacity = '0';
    mainText.style.transform = 'scale(1.18)';
    mainText.classList.remove(
      'cheat-token-chromatic-hit',
      'cheat-token-settled-glow',
    );

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let startTime: number | null = null;
    let rafId = 0;
    let cracks: CrackBranch[] = [];
    let rays: LightRay[] = [];
    let particles: BurstParticle[] = [];
    const shockwaves: ShockwaveRing[] = [];
    let hasDetonated = false;
    let hasTriggeredReveal = false;
    let hasStartedFadeOut = false;

    const timeouts: number[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    window.addEventListener('resize', resize);
    resize();

    const createCrackBranch = (
      startX: number,
      startY: number,
      angle: number,
      maxLen: number,
      thickness: number,
      depth: number,
    ) => {
      const points: CrackPoint[] = [{ x: startX, y: startY }];
      let currX = startX;
      let currY = startY;
      let currAngle = angle;
      let traveled = 0;
      const stepSize = 18 + Math.random() * 22;

      while (traveled < maxLen) {
        currAngle += (Math.random() - 0.5) * 0.42;
        const step = stepSize * (0.7 + Math.random() * 0.6);
        currX += Math.cos(currAngle) * step;
        currY += Math.sin(currAngle) * step;
        traveled += step;
        points.push({ x: currX, y: currY });

        // Spawn secondary/tertiary fracture branches
        if (depth < 2 && traveled > maxLen * 0.22 && Math.random() < 0.26) {
          const branchDir =
            currAngle +
            (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.55);
          createCrackBranch(
            currX,
            currY,
            branchDir,
            (maxLen - traveled) * (0.45 + Math.random() * 0.35),
            thickness * 0.55,
            depth + 1,
          );
        }
      }

      cracks.push({
        points,
        thickness,
        depth,
        delay: depth * 0.04 + Math.random() * 0.05,
      });
    };

    const generateCracks = () => {
      cracks = [];
      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.hypot(cx, cy) * 1.15;
      const primaryCount = 16;

      for (let i = 0; i < primaryCount; i += 1) {
        const baseAngle =
          (Math.PI * 2 * i) / primaryCount + (Math.random() - 0.5) * 0.25;
        createCrackBranch(
          cx,
          cy,
          baseAngle,
          maxRadius * (0.65 + Math.random() * 0.45),
          3.2,
          0,
        );
      }
    };

    const generateRays = () => {
      rays = [];
      const rayCount = 36;
      for (let i = 0; i < rayCount; i += 1) {
        rays.push({
          angle: (Math.PI * 2 * i) / rayCount + (Math.random() - 0.5) * 0.12,
          spread: 0.015 + Math.random() * 0.055,
          lengthMult: 0.6 + Math.random() * 0.7,
          speed: (Math.random() - 0.5) * 0.12,
          alpha: 0.15 + Math.random() * 0.45,
          isGold: Math.random() > 0.35,
        });
      }
    };

    const spawnBurstParticles = () => {
      particles = [];
      const cx = width / 2;
      const cy = height / 2;

      for (let i = 0; i < 140; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.pow(Math.random(), 1.6) * 24;
        const isShard = Math.random() > 0.65;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: isShard ? 3 + Math.random() * 6 : 1.2 + Math.random() * 3.2,
          alpha: 0.8 + Math.random() * 0.2,
          decay: 0.004 + Math.random() * 0.012,
          drag: 0.94 + Math.random() * 0.04,
          isShard,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          color: Math.random() > 0.3 ? '#ffe699' : '#ffffff',
        });
      }
    };

    generateCracks();
    generateRays();
    playChargeRumble();

    const animate = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = (timestamp - startTime) / 1000;

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const maxDim = Math.hypot(cx, cy);

      // PHASE 1: ENERGY CHARGE & ESCALATING SCREEN SHAKE (0.0s - 1.15s)
      if (elapsed < 1.15) {
        const chargeProgress = elapsed / 1.15;
        const easeIn = Math.pow(chargeProgress, 2.4);

        const shakeIntensity = easeIn * 28;
        const sx = (Math.random() - 0.5) * 2 * shakeIntensity;
        const sy = (Math.random() - 0.5) * 2 * shakeIntensity;
        const rot = (Math.random() - 0.5) * easeIn * 2.2;
        stage.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;

        const glowScale = 2 + easeIn * 75;
        coreGlow.style.opacity = String(Math.min(1, chargeProgress * 1.4));
        coreGlow.style.transform = `scale(${glowScale})`;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const veinCount = 12;
        for (let i = 0; i < veinCount; i += 1) {
          const a = (i / veinCount) * Math.PI * 2 + elapsed * 2.5;
          const rOuter = (1 - easeIn * 0.7) * maxDim * 0.45;
          const grad = ctx.createLinearGradient(
            cx + Math.cos(a) * rOuter,
            cy + Math.sin(a) * rOuter,
            cx,
            cy,
          );
          grad.addColorStop(0, 'rgba(0, 220, 255, 0)');
          grad.addColorStop(1, `rgba(255, 240, 180, ${easeIn * 0.6})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.5 + easeIn * 3;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
          ctx.lineTo(cx, cy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // PHASE 2: THE DETONATION, LIGHT BURST & SCREEN CRACK (1.15s+)
      if (elapsed >= 1.15) {
        const burstTime = elapsed - 1.15;

        if (!hasDetonated) {
          hasDetonated = true;
          shockwaves.push({
            radius: 10,
            maxRadius: maxDim * 1.4,
            alpha: 1,
            width: 35,
          });
          shockwaves.push({
            radius: 5,
            maxRadius: maxDim * 1.1,
            alpha: 0.85,
            width: 14,
          });
          spawnBurstParticles();
          playDetonationSfx();
        }

        // 1. Massive Post-Impact Screen Shake decaying over 0.95s
        if (burstTime < 0.95) {
          const decay = Math.pow(1 - burstTime / 0.95, 2.2);
          const impactShake = decay * 42;
          const sx = (Math.random() - 0.5) * 2 * impactShake;
          const sy = (Math.random() - 0.5) * 2 * impactShake;
          const rot = (Math.random() - 0.5) * decay * 3.0;
          stage.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
        } else {
          stage.style.transform = 'translate3d(0px, 0px, 0) rotate(0deg)';
        }

        // 2. Blinding White-Gold Flash fading out
        if (burstTime < 0.85) {
          const flashAlpha = Math.pow(1 - burstTime / 0.85, 2.6);
          flashOverlay.style.opacity = String(flashAlpha);
        } else {
          flashOverlay.style.opacity = '0';
        }

        // 3. Ambient Persistent Core Glow behind text
        const ambientScale = 95 + Math.sin(burstTime * 2) * 8;
        coreGlow.style.opacity = String(
          Math.max(0.28, 0.95 - burstTime * 0.45),
        );
        coreGlow.style.transform = `scale(${ambientScale})`;

        // 4. Volumetric Light Burst Rays
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rayFade = Math.max(0.14, 1 - burstTime * 0.38);
        for (const ray of rays) {
          const currentAngle = ray.angle + burstTime * ray.speed;
          const rayLen = maxDim * ray.lengthMult * Math.min(1, burstTime * 8);
          const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rayLen);
          if (ray.isGold) {
            grad.addColorStop(
              0,
              `rgba(255, 248, 220, ${ray.alpha * rayFade})`,
            );
            grad.addColorStop(
              0.45,
              `rgba(255, 195, 65, ${ray.alpha * 0.45 * rayFade})`,
            );
            grad.addColorStop(1, 'rgba(255, 160, 20, 0)');
          } else {
            grad.addColorStop(
              0,
              `rgba(255, 255, 255, ${ray.alpha * rayFade})`,
            );
            grad.addColorStop(
              0.5,
              `rgba(140, 225, 255, ${ray.alpha * 0.35 * rayFade})`,
            );
            grad.addColorStop(1, 'rgba(100, 200, 255, 0)');
          }

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(
            cx,
            cy,
            rayLen,
            currentAngle - ray.spread,
            currentAngle + ray.spread,
          );
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // 5. Expanding Shockwave Rings
        for (const sw of shockwaves) {
          sw.radius += (sw.maxRadius - sw.radius) * 0.14;
          sw.alpha *= 0.91;
          if (sw.alpha > 0.01) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(255, 240, 190, ${sw.alpha})`;
            ctx.lineWidth = sw.width * sw.alpha;
            ctx.beginPath();
            ctx.arc(cx, cy, sw.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // 6. Glowing Reality Cracks etched across the screen
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const crack of cracks) {
          const localT = Math.max(0, burstTime - crack.delay);
          if (localT <= 0) continue;

          const drawRatio = Math.min(1, localT / 0.14);
          const maxIdx = Math.floor(crack.points.length * drawRatio);
          if (maxIdx < 2) continue;

          const crackGlowAlpha = Math.max(0.32, 1 - burstTime * 0.25);
          ctx.shadowColor = 'rgba(255, 210, 90, 0.95)';
          ctx.shadowBlur = 14;
          ctx.strokeStyle = `rgba(255, 245, 215, ${crackGlowAlpha})`;
          ctx.lineWidth = crack.thickness;

          ctx.beginPath();
          ctx.moveTo(crack.points[0].x, crack.points[0].y);
          for (let i = 1; i < maxIdx; i += 1) {
            ctx.lineTo(crack.points[i].x, crack.points[i].y);
          }
          ctx.stroke();

          if (crack.depth === 0) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, crackGlowAlpha * 1.2)})`;
            ctx.lineWidth = crack.thickness * 0.42;
            ctx.stroke();
          }
        }
        ctx.restore();

        // 7. Burst Particles & Glass Shards
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= p.drag;
          p.vy *= p.drag;
          p.vy += 0.03;
          p.rotation += p.vRot;
          p.alpha -= p.decay;

          if (p.alpha > 0) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillStyle = p.color;

            if (p.isShard) {
              ctx.beginPath();
              ctx.moveTo(0, -p.size);
              ctx.lineTo(p.size * 0.7, p.size * 0.8);
              ctx.lineTo(-p.size * 0.6, p.size * 0.5);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
        ctx.restore();

        // 8. Dramatic Typography Reveal in the Center
        if (burstTime > 0.12 && !hasTriggeredReveal) {
          hasTriggeredReveal = true;
          revealContainer.style.opacity = '1';
          revealContainer.style.transform = 'scale(1)';

          subText.style.transition =
            'opacity 0.55s ease-out, transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)';
          subText.style.opacity = '1';
          subText.style.transform = 'translateY(0)';

          const t1 = window.setTimeout(() => {
            mainText.style.opacity = '1';
            mainText.classList.add('cheat-token-chromatic-hit');
            const t2 = window.setTimeout(() => {
              mainText.classList.remove('cheat-token-chromatic-hit');
              mainText.style.transform = 'scale(1)';
              mainText.classList.add('cheat-token-settled-glow');
            }, 460);
            timeouts.push(t2);
          }, 160);
          timeouts.push(t1);
        }

        // Smoothly fade out after the reveal holds
        if (elapsed >= 5.2 && !hasStartedFadeOut) {
          hasStartedFadeOut = true;
          setFadingOut(true);
          const doneTimer = window.setTimeout(() => {
            cleanupAudio();
            onCompleteRef.current();
          }, 700);
          timeouts.push(doneTimer);
        }
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      for (const id of timeouts) {
        window.clearTimeout(id);
      }
      if (stage) {
        stage.style.transform = '';
      }
      cleanupAudio();
    };
  }, [cleanupAudio, open, playChargeRumble, playDetonationSfx]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] bg-black overflow-hidden select-none transition-opacity duration-700 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="You have found the Cheat Token"
    >
      <div
        ref={stageRef}
        className="relative w-screen h-screen bg-black flex items-center justify-center overflow-hidden will-change-transform"
      >
        <div
          ref={coreGlowRef}
          className="absolute w-[10px] h-[10px] rounded-full pointer-events-none z-[1] mix-blend-screen will-change-transform"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(255,215,100,0.85) 25%, rgba(0,240,255,0.4) 55%, rgba(0,0,0,0) 75%)',
            transform: 'scale(0)',
            opacity: 0,
          }}
        />

        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full z-[2] pointer-events-none"
        />

        <div
          ref={revealContainerRef}
          className="relative z-[5] text-center pointer-events-none p-8 will-change-transform"
          style={{
            opacity: 0,
            transform: 'scale(0.85)',
          }}
        >
          <div
            ref={subTextRef}
            className="cheat-token-subtitle"
            style={{
              opacity: 0,
              transform: 'translateY(12px)',
            }}
          >
            YOU HAVE FOUND:
          </div>
          <div
            ref={mainTextRef}
            className="cheat-token-main-title"
            style={{
              opacity: 0,
              transform: 'scale(1.18)',
            }}
          >
            THE CHEAT TOKEN
          </div>
        </div>

        <div
          ref={flashOverlayRef}
          className="absolute inset-0 bg-white z-[10] pointer-events-none"
          style={{ opacity: 0 }}
        />
      </div>
    </div>,
    document.body,
  );
}
