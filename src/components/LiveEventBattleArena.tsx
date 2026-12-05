import { useEffect, useRef, useState } from 'react';
import { Flame, Shield, Skull, Zap } from 'lucide-react';
import type { BattleCharacterSlot, ResolvedEventCast } from '../lib/liveEventCast';
import { LiveMemberPortrait } from './LiveEventStoryCast';

interface LiveEventBattleArenaProps {
  cast: ResolvedEventCast;
  elapsedSec: number; // 78s -> 164s during Act 3 boss fight
  activeSpeaker: BattleCharacterSlot;
  onPlayImpactSound?: (kind: 'laser' | 'shield' | 'ult') => void;
}

interface FloatingDamage {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
  color: string;
}

interface LaserBolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  progress: number;
  color: string;
  width: number;
}

export function LiveEventBattleArena({
  cast,
  elapsedSec,
  activeSpeaker,
  onPlayImpactSound,
}: LiveEventBattleArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boltsRef = useRef<LaserBolt[]>([]);
  const [bossShake, setBossShake] = useState(false);
  const [shieldFlash, setShieldFlash] = useState(false);
  const [bonusDamage, setBonusDamage] = useState(0);
  const [chargePct, setChargePct] = useState(40);
  const [damages, setDamages] = useState<FloatingDamage[]>([]);

  // Compute deterministic boss & firewall HP curve across 78s -> 164s
  const fightProgress = Math.max(0, Math.min(1, (elapsedSec - 78) / 86));
  let baseBossHp = 100;
  if (elapsedSec < 106) {
    // Phase 1: 100% -> 62%
    baseBossHp = 100 - ((elapsedSec - 78) / 28) * 38;
  } else if (elapsedSec < 136) {
    // Phase 2: 62% -> 24%
    baseBossHp = 62 - ((elapsedSec - 106) / 30) * 38;
  } else if (elapsedSec < 156) {
    // Phase 3: 24% -> 0%
    baseBossHp = Math.max(0, 24 - ((elapsedSec - 136) / 20) * 24);
  } else {
    baseBossHp = 0;
  }
  const bossDefeated = elapsedSec >= 156;
  const displayedBossHp = bossDefeated
    ? 0
    : Math.max(1, Math.min(100, Math.round(baseBossHp - Math.min(8, bonusDamage * 0.015))));

  let firewallHp = 86;
  if (elapsedSec >= 106 && elapsedSec < 126) {
    // Hacker 0xWIPE_ALL counter-attack drops firewall dramatically to 14%, then rebuilds!
    const t = (elapsedSec - 106) / 20;
    firewallHp = t < 0.45 ? Math.round(86 - (t / 0.45) * 72) : Math.round(14 + ((t - 0.45) / 0.55) * 86);
  } else if (elapsedSec >= 126) {
    firewallHp = 100;
  }

  const phaseLabel =
    elapsedSec < 106
      ? 'PHASE 1 · BOTNET SHIELD'
      : elapsedSec < 136
        ? 'PHASE 2 · COUNTER-HACK'
        : bossDefeated
          ? 'THREAT ELIMINATED · FIREWALL SECURED'
          : 'FINAL PHASE · CORE OVERCLOCK';

  function pushDamagePopup(label: string, color: string) {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const xPct = 42 + Math.random() * 16;
    const yPct = 20 + Math.random() * 14;
    setDamages((prev) => [...prev.slice(-10), { id, label, xPct, yPct, color }]);
    window.setTimeout(() => {
      setDamages((prev) => prev.filter((d) => d.id !== id));
    }, 950);
  }

  function spawnSquadVolley(color = '#38bdf8', width = 4, isUlt = false) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const targetX = w / 2 + (Math.random() - 0.5) * 60;
    const targetY = h * 0.25 + (Math.random() - 0.5) * 24;

    const origins = isUlt
      ? [0.16, 0.38, 0.62, 0.84]
      : [0.22 + Math.random() * 0.56];
    for (const ox of origins) {
      boltsRef.current.push({
        x1: w * ox,
        y1: h * 0.68,
        x2: targetX,
        y2: targetY,
        progress: 0,
        color,
        width,
      });
    }
  }

  // Periodic automatic squad attacks synced with battle
  useEffect(() => {
    if (bossDefeated) return;
    const timer = window.setInterval(() => {
      const colors = ['#34d399', '#38bdf8', '#f472b6', '#fbbf24'];
      const chosen = colors[Math.floor(Math.random() * colors.length)];
      spawnSquadVolley(chosen, elapsedSec >= 136 ? 6 : 3.5, elapsedSec >= 136);
      if (elapsedSec >= 136) {
        pushDamagePopup(`-${(950 + Math.floor(Math.random() * 650)).toLocaleString()}!`, chosen);
      }
    }, elapsedSec >= 136 ? 320 : 850);
    return () => window.clearInterval(timer);
  }, [bossDefeated, elapsedSec]);

  // Canvas 2D Laser + Drone loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let w = canvas.clientWidth || window.innerWidth;
    let h = canvas.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!canvas) return;
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      ctx.clearRect(0, 0, w, h);

      const t = now * 0.001;
      const bossX = w / 2;
      const bossY = h * 0.25;

      // Orbiting rogue botnet drones around Boss before defeat
      if (!bossDefeated) {
        const droneCount = elapsedSec < 106 ? 6 : 3;
        for (let i = 0; i < droneCount; i++) {
          const ang = t * 1.4 + (i * Math.PI * 2) / droneCount;
          const dx = bossX + Math.cos(ang) * Math.min(180, w * 0.22);
          const dy = bossY + Math.sin(ang) * 44;
          ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.beginPath();
          ctx.arc(dx, dy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(252, 165, 165, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bossX, bossY);
          ctx.lineTo(dx, dy);
          ctx.stroke();
        }
      }

      // Render active hero laser bolts
      const nextBolts: LaserBolt[] = [];
      for (const b of boltsRef.current) {
        b.progress += 0.095;
        if (b.progress < 1.15) {
          nextBolts.push(b);
          const curX = b.x1 + (b.x2 - b.x1) * Math.min(1, b.progress);
          const curY = b.y1 + (b.y2 - b.y1) * Math.min(1, b.progress);
          ctx.save();
          ctx.strokeStyle = b.color;
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 14;
          ctx.lineWidth = b.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.x1 + (b.x2 - b.x1) * Math.max(0, b.progress - 0.35), b.y1 + (b.y2 - b.y1) * Math.max(0, b.progress - 0.35));
          ctx.lineTo(curX, curY);
          ctx.stroke();
          ctx.restore();
        }
      }
      boltsRef.current = nextBolts;
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [bossDefeated, elapsedSec]);

  function handleStrike() {
    if (bossDefeated) return;
    const dmg = 280 + Math.floor(Math.random() * 240);
    setBonusDamage((d) => d + dmg);
    setChargePct((c) => Math.min(100, c + 20));
    setBossShake(true);
    window.setTimeout(() => setBossShake(false), 180);
    spawnSquadVolley('#38bdf8', 5, false);
    pushDamagePopup(`-${dmg}`, '#38bdf8');
    onPlayImpactSound?.('laser');
  }

  function handleShield() {
    setShieldFlash(true);
    setChargePct((c) => Math.min(100, c + 12));
    window.setTimeout(() => setShieldFlash(false), 450);
    pushDamagePopup('SHIELD +100%', '#34d399');
    onPlayImpactSound?.('shield');
  }

  function handleOverclock() {
    if (bossDefeated || chargePct < 100) return;
    setChargePct(0);
    setBonusDamage((d) => d + 1850);
    setBossShake(true);
    window.setTimeout(() => setBossShake(false), 320);
    spawnSquadVolley('#fbbf24', 8, true);
    pushDamagePopup('OVERCLOCK -1,850 CRIT!!', '#fbbf24');
    onPlayImpactSound?.('ult');
  }

  const partyMembers = [cast.dev, cast.ally1, cast.ally2, cast.ally3];

  return (
    <div className="relative w-full h-full bg-[#070306] overflow-hidden flex flex-col justify-between pt-14 pb-44 px-4 sm:px-8">
      {/* Subtle Battle Grid Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 25%, rgba(239,68,68,0.22) 0%, transparent 55%), linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 40px 40px, 40px 40px',
        }}
      />

      {/* Canvas 2D Beams & Drones Layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[4]"
      />

      {/* Floating Damage Numbers */}
      <div className="absolute inset-0 pointer-events-none z-[12]">
        {damages.map((d) => (
          <div
            key={d.id}
            className="absolute font-black text-sm sm:text-lg tracking-wide animate-bounce"
            style={{
              left: `${d.xPct}%`,
              top: `${d.yPct}%`,
              color: d.color,
              textShadow: '0 2px 10px rgba(0,0,0,0.95)',
            }}
          >
            {d.label}
          </div>
        ))}
      </div>

      {/* TOP: BOSS HP BAR + CORE */}
      <div className="relative z-[10] max-w-3xl w-full mx-auto space-y-3 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-[10px] font-mono uppercase tracking-[0.26em] text-rose-300">
          <Skull className="w-3.5 h-3.5" />
          <span>{phaseLabel}</span>
        </div>

        {/* Boss Entity */}
        <div
          className={`mx-auto max-w-xl rounded-2xl border p-4 transition-transform duration-100 ${
            bossDefeated
              ? 'border-emerald-400/40 bg-emerald-950/30'
              : 'border-rose-500/45 bg-black/75 shadow-[0_0_50px_-10px_rgba(239,68,68,0.45)]'
          } ${bossShake ? 'translate-x-1.5 -translate-y-1 scale-[1.02]' : ''}`}
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <LiveMemberPortrait
                member={cast.hacker}
                size={44}
                highlight={!bossDefeated}
              />
              <div className="text-left">
                <div className="text-sm font-black tracking-tight text-white">
                  {bossDefeated ? 'NULL_ROOT // PURGED' : 'NULL_ROOT // 0xDEAD BOTNET'}
                </div>
                <div className="text-[11px] font-mono text-rose-300/80">
                  {bossDefeated
                    ? 'Root Access Revoked · All Servers Safe'
                    : `Phase ${fightProgress < 0.35 ? '1/3' : fightProgress < 0.7 ? '2/3' : '3/3'} · Target: Talky HQ`}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-mono font-bold text-rose-300 tabular-nums">
                BOSS HP {displayedBossHp}%
              </div>
              <div className="text-[10px] font-mono text-emerald-300 tabular-nums">
                FIREWALL {firewallHp}%
              </div>
            </div>
          </div>

          <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden border border-white/10">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${displayedBossHp}%`,
                background: bossDefeated
                  ? '#10b981'
                  : 'linear-gradient(90deg, #ef4444, #f97316)',
              }}
            />
          </div>
        </div>
      </div>

      {/* BOTTOM ARENA: 4 SQUAD PARTY CARDS (DEV + 3 REAL ONLINE USERS) & ACTION BUTTONS */}
      <div className="relative z-[10] max-w-4xl w-full mx-auto space-y-3">
        {/* Interactive Combat Action Bar */}
        {!bossDefeated && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleStrike}
              className="h-10 px-4 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-xs font-bold text-white inline-flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition-all"
            >
              <Zap className="w-4 h-4 text-sky-300" />
              <span>STRIKE HACKER</span>
            </button>
            <button
              type="button"
              onClick={handleShield}
              className="h-10 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-xs font-bold text-white inline-flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition-all"
            >
              <Shield className="w-4 h-4 text-emerald-300" />
              <span>SHIELD SQUAD</span>
            </button>
            <button
              type="button"
              disabled={chargePct < 100}
              onClick={handleOverclock}
              className={`h-10 px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shadow-lg transition-all ${
                chargePct >= 100
                  ? 'bg-amber-400 text-black border-amber-200 hover:bg-amber-300 cursor-pointer active:scale-95'
                  : 'bg-white/[0.05] text-white/45 border-white/10 cursor-not-allowed'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>
                {chargePct >= 100
                  ? 'OVERCLOCK READY!'
                  : `OVERCLOCK ${chargePct}%`}
              </span>
            </button>
          </div>
        )}

        {/* 4 Real Defender Cards: Dev + 3 Random Online Users with Real PFPs, Display Names, & Ranks/OG */}
        <div
          className={`grid grid-cols-2 md:grid-cols-4 gap-2.5 transition-all duration-300 ${
            shieldFlash ? 'ring-2 ring-emerald-400/80 rounded-2xl p-1' : ''
          }`}
        >
          {partyMembers.map((member) => {
            const isSpeaking = activeSpeaker === member.slot;
            return (
              <div
                key={member.slot}
                className={`rounded-xl border p-2.5 flex items-center gap-2.5 bg-black/80 transition-all ${
                  isSpeaking
                    ? 'border-white/55 scale-[1.02] shadow-lg'
                    : 'border-white/12'
                }`}
              >
                <LiveMemberPortrait
                  member={member}
                  size={40}
                  highlight={isSpeaking}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white truncate">
                      {member.displayName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border border-white/15 bg-white/[0.06]"
                      style={{ color: member.rankColor }}
                    >
                      {member.rankLabel}
                    </span>
                    <span className="text-[10px] text-white/45 truncate">
                      @{member.username}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${firewallHp}%`,
                        backgroundColor:
                          firewallHp < 30 ? '#ef4444' : member.accentHex,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
