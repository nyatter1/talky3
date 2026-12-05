import { useEffect, useState } from 'react';
import type { BattleCharacterSlot, ResolvedEventCast, ResolvedStoryMember } from '../lib/liveEventCast';
import { AvatarMedia } from './ProfileMedia';

export type BattleSceneId =
  | 'server-calm'
  | 'server-crack'
  | 'explosion'
  | 'blackout'
  | 'hacker-breach'
  | 'boblox-taunt'
  | 'squad-gearup'
  | 'battle-phase1'
  | 'battle-phase2'
  | 'battle-phase3'
  | 'server-restored'
  | 'core-quiet'
  | 'core-speech'
  | 'core-future'
  | 'supernova'
  | 'curtain';

export interface StoryBeat {
  id: string;
  startSec: number;
  endSec: number;
  speaker: BattleCharacterSlot;
  scene: BattleSceneId;
  line: string;
  aside?: string;
}

export function buildBattleStoryScript(cast: ResolvedEventCast): StoryBeat[] {
  const d = cast.dev.displayName;
  const a1 = cast.ally1.displayName;
  const a2 = cast.ally2.displayName;
  const a3 = cast.ally3.displayName;

  return [
    // ACT 1: CHILL ON THE SERVER -> BREACH -> CRACK -> EXPLOSION -> BLACKOUT (0s - 24s)
    {
      id: 'a1-1',
      startSec: 0,
      endSec: 2.8,
      speaker: 'ally1',
      scene: 'server-calm',
      line: 'yo countdown just hit zero!! what is about to happen?!',
      aside: 'In #general on the live server',
    },
    {
      id: 'a1-2',
      startSec: 2.8,
      endSec: 5.2,
      speaker: 'dev',
      scene: 'server-calm',
      line: 'wait hold on... why is an unknown IP flooding the root firewall right now—',
      aside: 'Firewall Alert Triggered',
    },
    {
      id: 'a1-3',
      startSec: 5.2,
      endSec: 7.8,
      speaker: 'ally2',
      scene: 'server-crack',
      line: 'WAIT DID THE SCREEN JUST CRACK?!',
    },
    {
      id: 'a1-4',
      startSec: 7.8,
      endSec: 10.2,
      speaker: 'ally3',
      scene: 'server-crack',
      line: `${d}?! all our channels are locking down what is happening—`,
    },
    {
      id: 'a1-5',
      startSec: 10.2,
      endSec: 16.5,
      speaker: 'dev',
      scene: 'explosion',
      line: 'WATCH OUT— THEY JUST BLEW THE FIREWALL WIDE OPEN!!',
    },
    {
      id: 'a1-6',
      startSec: 16.5,
      endSec: 20,
      speaker: 'ally1',
      scene: 'blackout',
      line: '...yo?? is anyone still here? my whole screen went black.',
    },
    {
      id: 'a1-7',
      startSec: 20,
      endSec: 24,
      speaker: 'dev',
      scene: 'blackout',
      line: `i got you guys. ${a1}, ${a2}, ${a3}—stay sharp. we're under attack.`,
    },

    // ACT 2: THE HACKER INVASION (24s - 78s)
    {
      id: 'a2-h1',
      startSec: 24,
      endSec: 30,
      speaker: 'hacker',
      scene: 'hacker-breach',
      line: "cute little server you built. i'm inside Talky HQ, i locked every channel, and your Stars vault is mine.",
      aside: 'NULL_ROOT hijacked Talky HQ',
    },
    {
      id: 'a2-h2',
      startSec: 30,
      endSec: 35.5,
      speaker: 'ally2',
      scene: 'hacker-breach',
      line: 'who invited this discount Mr. Robot into #general bro 😭',
    },
    {
      id: 'a2-h3',
      startSec: 35.5,
      endSec: 42,
      speaker: 'hacker',
      scene: 'boblox-taunt',
      line: 'i watched you code Boblox with two ugly grey buttons and Yapcord in the dark. during months of code, you actually thought nobody could break in?',
      aside: 'NULL_ROOT mocks the beginning',
    },
    {
      id: 'a2-h4',
      startSec: 42,
      endSec: 48.5,
      speaker: 'dev',
      scene: 'boblox-taunt',
      line: 'yeah—during months of code there was once Boblox, Yapcord... and now after many countless days, Talky 3.',
    },
    {
      id: 'a2-h5',
      startSec: 48.5,
      endSec: 54.5,
      speaker: 'dev',
      scene: 'boblox-taunt',
      line: "laugh at the old grey boxes all you want. you're NOT wiping the home we built together.",
    },
    {
      id: 'a2-g1',
      startSec: 54.5,
      endSec: 60.5,
      speaker: 'ally3',
      scene: 'squad-gearup',
      line: `facts!! ${a2} and me were literally chilling in call, nobody touches this server.`,
    },
    {
      id: 'a2-g2',
      startSec: 60.5,
      endSec: 66.5,
      speaker: 'ally1',
      scene: 'squad-gearup',
      line: `${d}, pass us the defense tokens—we're jumping this hacker squad right now.`,
    },
    {
      id: 'a2-g3',
      startSec: 66.5,
      endSec: 73,
      speaker: 'dev',
      scene: 'squad-gearup',
      line: `bet. ${a1} [${cast.ally1.rankLabel}], ${a2} [${cast.ally2.rankLabel}], ${a3} [${cast.ally3.rankLabel}]—firewall override armed!`,
    },
    {
      id: 'a2-g4',
      startSec: 73,
      endSec: 78,
      speaker: 'hacker',
      scene: 'squad-gearup',
      line: 'FOUR USERS AGAINST MY BOTNET? GOOD LUCK SURVIVING PHASE ONE.',
    },

    // ACT 3: MULTI-PHASE INTERACTIVE BOSS BATTLE (78s - 164s)
    // PHASE 1: BREAK THE BOTNET SHIELD (78s - 106s)
    {
      id: 'a3-p1-1',
      startSec: 78,
      endSec: 84.5,
      speaker: 'dev',
      scene: 'battle-phase1',
      line: "Botnet drones incoming!! Focus the outer firewall shield—tap STRIKE to help us hit it!",
      aside: 'PHASE 1 · BOTNET SHIELD',
    },
    {
      id: 'a3-p1-2',
      startSec: 84.5,
      endSec: 91,
      speaker: 'ally1',
      scene: 'battle-phase1',
      line: "just parried three DDoS packets back at his face!! his shield is cracking already!!",
    },
    {
      id: 'a3-p1-3',
      startSec: 91,
      endSec: 98,
      speaker: 'ally2',
      scene: 'battle-phase1',
      line: `${a3} flank the left node while i overload his proxy—KEEP PUSHING!!`,
    },
    {
      id: 'a3-p1-4',
      startSec: 98,
      endSec: 106,
      speaker: 'ally3',
      scene: 'battle-phase1',
      line: "BOTNET SHIELD IS DOWN!! HE'S WIDE OPEN!!",
    },

    // PHASE 2: HACKER COUNTER-STRIKE & SQUAD RALLY (106s - 136s)
    {
      id: 'a3-p2-1',
      startSec: 106,
      endSec: 112.5,
      speaker: 'hacker',
      scene: 'battle-phase2',
      line: 'ENOUGH PLAYING AROUND. EXECUTING 0xWIPE_ALL — GOODBYE TO EVERY SERVER AND ACCOUNT.',
      aside: 'PHASE 2 · CRITICAL COUNTER-ATTACK',
    },
    {
      id: 'a3-p2-2',
      startSec: 112.5,
      endSec: 119,
      speaker: 'dev',
      scene: 'battle-phase2',
      line: 'HOLD THE LINE!! server integrity dropped to 14%—hit SHIELD so he cannot wipe the database!!',
    },
    {
      id: 'a3-p2-3',
      startSec: 119,
      endSec: 126,
      speaker: 'ally2',
      scene: 'battle-phase2',
      line: `nah we are NOT losing Talky 3 tonight!! ${a1}, ${a3}, link up with ${d} right now!!`,
    },
    {
      id: 'a3-p2-4',
      startSec: 126,
      endSec: 136,
      speaker: 'ally1',
      scene: 'battle-phase2',
      line: "WE JUST REBUILT THE FIREWALL AT 100%!! NOW IT'S OUR TURN!!",
    },

    // PHASE 3: SQUAD OVERCLOCK ULTIMATE & HACKER SHATTER (136s - 164s)
    {
      id: 'a3-p3-1',
      startSec: 136,
      endSec: 143,
      speaker: 'dev',
      scene: 'battle-phase3',
      line: 'ALL FOUR OVERCLOCK KEYS ALIGNED—FIRING THE TALKY 3 CORE BEAM!!',
      aside: 'FINAL PHASE · ALL-OUT SQUAD ULTIMATE',
    },
    {
      id: 'a3-p3-2',
      startSec: 143,
      endSec: 150,
      speaker: 'ally3',
      scene: 'battle-phase3',
      line: 'LOOK AT HIS HP BAR MELTING!! GET OUT OF OUR SERVER!! 🔥',
    },
    {
      id: 'a3-p3-3',
      startSec: 150,
      endSec: 156.5,
      speaker: 'hacker',
      scene: 'battle-phase3',
      line: 'WAIT—NO—MY ROOT ACCESS IS REVOKED—STOP—!!',
    },
    {
      id: 'a3-p3-4',
      startSec: 156.5,
      endSec: 164,
      speaker: 'ally2',
      scene: 'battle-phase3',
      line: 'BOOM!! PACKWATCH ON NULL_ROOT!! HE IS GONE!! 💥',
    },

    // ACT 4: SERVER SAVED + THREE.JS CORE + HEARTFELT THANK YOU & NEXT FUTURE (164s - 239s)
    {
      id: 'a4-v1',
      startSec: 164,
      endSec: 172,
      speaker: 'ally1',
      scene: 'server-restored',
      line: 'yo look at the server now!! every channel, every friend, every message—100% saved!!',
      aside: 'Talky HQ Restored',
    },
    {
      id: 'a4-v2',
      startSec: 172,
      endSec: 180,
      speaker: 'ally3',
      scene: 'server-restored',
      line: `clutch of the century. ${a1}, ${a2}, ${d}—what a squad.`,
    },
    {
      id: 'a4-q1',
      startSec: 180,
      endSec: 188,
      speaker: 'ally2',
      scene: 'core-quiet',
      line: '...for real though. after that whole fight, it hits different realizing how much we actually care about this place.',
    },
    {
      id: 'a4-s1',
      startSec: 188,
      endSec: 196.5,
      speaker: 'dev',
      scene: 'core-speech',
      line: 'honestly? thank you guys so much for the support. i never expected this. like, not even close.',
    },
    {
      id: 'a4-s2',
      startSec: 196.5,
      endSec: 205,
      speaker: 'dev',
      scene: 'core-speech',
      line: 'during months of code, starting from Boblox and Yapcord, i figured maybe two people would open the site and leave.',
    },
    {
      id: 'a4-s3',
      startSec: 205,
      endSec: 214,
      speaker: 'dev',
      scene: 'core-speech',
      line: `instead people like ${a1}, ${a2}, ${a3}, and everyone watching right now turned Talky 3 into something unforgettable.`,
    },
    {
      id: 'a4-f1',
      startSec: 214,
      endSec: 222.5,
      speaker: 'dev',
      scene: 'core-future',
      line: "and we're nowhere near done. i can't wait to show you guys the next future of Talky 3.",
    },
    {
      id: 'a4-f2',
      startSec: 222.5,
      endSec: 229,
      speaker: 'ally1',
      scene: 'core-future',
      line: 'bigger live events, deeper server worlds, more crazy nights with the community—',
    },
    {
      id: 'a4-f3',
      startSec: 229,
      endSec: 235,
      speaker: 'ally3',
      scene: 'core-future',
      line: 'and zero hackers touching Talky HQ ever again 🔥',
    },
    {
      id: 'a4-f4',
      startSec: 235,
      endSec: 239,
      speaker: 'dev',
      scene: 'supernova',
      line: 'welcome to Chapter Two of Talky 3!!',
    },

    // ACT 5: MVP VICTORY CURTAIN CALL (239s - 255s)
    {
      id: 'a5-end',
      startSec: 239,
      endSec: 256,
      speaker: 'dev',
      scene: 'curtain',
      line: `gg everyone!! thank you ${a1}, ${a2}, ${a3}, and everyone watching live. see you in #general!`,
    },
  ];
}

export function getActiveStoryBeat(
  script: StoryBeat[],
  elapsedSec: number,
): StoryBeat {
  for (let i = script.length - 1; i >= 0; i--) {
    if (elapsedSec >= script[i].startSec) {
      return script[i];
    }
  }
  return script[0];
}

export function LiveMemberPortrait({
  member,
  size = 56,
  highlight = false,
}: {
  member: ResolvedStoryMember;
  size?: number;
  highlight?: boolean;
}) {
  if (member.slot === 'hacker') {
    return (
      <div
        className="rounded-2xl border border-rose-500/60 bg-black overflow-hidden shrink-0 flex items-center justify-center relative"
        style={{
          width: size,
          height: size,
          boxShadow: highlight
            ? '0 0 28px -4px rgba(239, 68, 68, 0.8)'
            : '0 0 14px -6px rgba(239, 68, 68, 0.5)',
        }}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#090305" />
          <path
            d="M16 26 C16 14 48 14 48 26 L46 42 L38 48 L26 48 L18 42 Z"
            fill="#1f070b"
            stroke="#ef4444"
            strokeWidth="2"
          />
          <rect x="21" y="25" width="8" height="5" fill="#ef4444" />
          <rect x="35" y="25" width="8" height="5" fill="#ef4444" />
          <path d="M24 39 L28 35 L32 39 L36 35 L40 39" stroke="#fca5a5" strokeWidth="2" fill="none" />
          <line x1="10" y1="20" x2="54" y2="20" stroke="#ef4444" strokeOpacity="0.25" strokeWidth="1" />
          <line x1="10" y1="45" x2="54" y2="45" stroke="#ef4444" strokeOpacity="0.25" strokeWidth="1" />
        </svg>
      </div>
    );
  }

  const sizeClass =
    size >= 64
      ? 'w-16 h-16'
      : size >= 52
        ? 'w-14 h-14'
        : size >= 44
          ? 'w-11 h-11'
          : 'w-9 h-9';

  return (
    <div
      className="rounded-full p-[2px] shrink-0 transition-transform"
      style={{
        backgroundColor: highlight ? member.accentHex : 'rgba(255,255,255,0.2)',
        boxShadow: highlight ? `0 0 24px -4px ${member.accentHex}` : undefined,
      }}
    >
      <AvatarMedia
        avatarUrl={member.avatarUrl}
        avatarColor={member.avatarColor}
        avatarCrop={member.avatarCrop}
        decorationAsset={member.equippedAvatarDecoration}
        sizeClass={sizeClass}
        logoClass="w-7 h-7"
      />
    </div>
  );
}

export function useTypewriterText(
  text: string,
  beatKey: string,
  onCharBlip?: () => void,
): string {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    setVisibleCount(0);
    if (!text) return;
    let idx = 0;
    const stepMs = Math.max(
      14,
      Math.min(26, Math.floor(2300 / Math.max(12, text.length))),
    );
    const timer = window.setInterval(() => {
      idx += 1;
      setVisibleCount(idx);
      if (idx % 3 === 1 && idx <= text.length) {
        onCharBlip?.();
      }
      if (idx >= text.length) {
        window.clearInterval(timer);
      }
    }, stepMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beatKey, text]);

  return text.slice(0, visibleCount);
}
