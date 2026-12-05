import type { ResolvedEventCast, ResolvedStoryMember } from '../lib/liveEventCast';
import { AvatarMedia } from './ProfileMedia';

export type StorySceneId =
  | 'scene-1-dark'
  | 'scene-1-silence'
  | 'scene-1-talk'
  | 'scene-1-glitch'
  | 'scene-2-warning'
  | 'scene-2-corrupt'
  | 'scene-3-old-days'
  | 'scene-3-screen'
  | 'scene-3-normal'
  | 'scene-4-destabilize'
  | 'scene-4-ambush'
  | 'scene-5-core'
  | 'scene-5-collapse'
  | 'scene-5-restore'
  | 'scene-6-fade'
  | 'scene-6-logos'
  | 'scene-6-endcard';

export type StorySpeaker =
  | 'stage'
  | 'system'
  | 'dev'
  | 'ally1'
  | 'ally2'
  | 'ally3'
  | 'unknown'
  | 'forgotten';

export interface StoryBeat {
  id: string;
  startSec: number;
  endSec: number;
  speaker: StorySpeaker;
  scene: StorySceneId;
  line: string;
}

export const STORY_ROLE_NAMES: Record<StorySpeaker, string> = {
  stage: '',
  system: 'SYSTEM',
  dev: 'W1nt3r',
  ally1: 'Pixel',
  ally2: 'Toast',
  ally3: 'Nova',
  unknown: 'UNKNOWN',
  forgotten: 'THE FORGOTTEN',
};

export function getStoryMemberForSpeaker(
  speaker: StorySpeaker,
  cast: ResolvedEventCast,
): ResolvedStoryMember | null {
  if (speaker === 'dev') return cast.dev;
  if (speaker === 'ally1') return cast.ally1;
  if (speaker === 'ally2') return cast.ally2;
  if (speaker === 'ally3') return cast.ally3;
  return null;
}

export function buildForgottenStoryScript(): StoryBeat[] {
  return [
    // =========================================================================
    // SCENE 1 — THE BEGINNING (0s - 43.5s)
    // =========================================================================
    {
      id: 's1-intro',
      startSec: 0,
      endSec: 4,
      speaker: 'stage',
      scene: 'scene-1-dark',
      line: '',
    },
    {
      id: 's1-sys-1',
      startSec: 4,
      endSec: 7.2,
      speaker: 'system',
      scene: 'scene-1-dark',
      line: 'Welcome back.',
    },
    {
      id: 's1-sys-2',
      startSec: 7.2,
      endSec: 10.6,
      speaker: 'system',
      scene: 'scene-1-dark',
      line: "It's been a while, hasn't it?",
    },
    {
      id: 's1-silence',
      startSec: 10.6,
      endSec: 13.5,
      speaker: 'stage',
      scene: 'scene-1-silence',
      line: '',
    },
    {
      id: 's1-w1',
      startSec: 13.5,
      endSec: 16.5,
      speaker: 'dev',
      scene: 'scene-1-talk',
      line: 'Hello? Is anyone here?',
    },
    {
      id: 's1-p1',
      startSec: 16.5,
      endSec: 19.6,
      speaker: 'ally1',
      scene: 'scene-1-talk',
      line: 'Wait... what is this place?',
    },
    {
      id: 's1-t1',
      startSec: 19.6,
      endSec: 23.2,
      speaker: 'ally2',
      scene: 'scene-1-talk',
      line: 'Hold on. This looks like the old Talky.',
    },
    {
      id: 's1-n1',
      startSec: 23.2,
      endSec: 26.8,
      speaker: 'ally3',
      scene: 'scene-1-talk',
      line: "I haven't seen this place in ages...",
    },
    {
      id: 's1-w2',
      startSec: 26.8,
      endSec: 30.6,
      speaker: 'dev',
      scene: 'scene-1-talk',
      line: "It is. I thought we'd left this place behind.",
    },
    {
      id: 's1-p2',
      startSec: 30.6,
      endSec: 34.0,
      speaker: 'ally1',
      scene: 'scene-1-talk',
      line: 'Why have we been brought here?',
    },
    {
      id: 's1-unk',
      startSec: 34.0,
      endSec: 38.2,
      speaker: 'unknown',
      scene: 'scene-1-glitch',
      line: 'YOU SHOULD HAVE LEFT IT ALONE.',
    },
    {
      id: 's1-t2',
      startSec: 38.2,
      endSec: 40.8,
      speaker: 'ally2',
      scene: 'scene-1-glitch',
      line: 'Uhhh... W1nt3r?',
    },
    {
      id: 's1-w3',
      startSec: 40.8,
      endSec: 43.5,
      speaker: 'dev',
      scene: 'scene-1-glitch',
      line: "That's not me.",
    },

    // =========================================================================
    // SCENE 2 — THE WARNING (43.5s - 94s)
    // =========================================================================
    {
      id: 's2-f1',
      startSec: 43.5,
      endSec: 47.0,
      speaker: 'forgotten',
      scene: 'scene-2-warning',
      line: 'Look at you all.',
    },
    {
      id: 's2-n1',
      startSec: 47.0,
      endSec: 49.6,
      speaker: 'ally3',
      scene: 'scene-2-warning',
      line: 'Who are you?',
    },
    {
      id: 's2-f2',
      startSec: 49.6,
      endSec: 53.2,
      speaker: 'forgotten',
      scene: 'scene-2-warning',
      line: "You really don't remember me?",
    },
    {
      id: 's2-p1',
      startSec: 53.2,
      endSec: 55.8,
      speaker: 'ally1',
      scene: 'scene-2-warning',
      line: 'Should we?',
    },
    {
      id: 's2-f3',
      startSec: 55.8,
      endSec: 62.6,
      speaker: 'forgotten',
      scene: 'scene-2-warning',
      line: 'I was here before all of you. I watched this place grow. I watched it change. And then you abandoned it.',
    },
    {
      id: 's2-w1',
      startSec: 62.6,
      endSec: 65.8,
      speaker: 'dev',
      scene: 'scene-2-warning',
      line: 'What are you talking about?',
    },
    {
      id: 's2-f4',
      startSec: 65.8,
      endSec: 71.5,
      speaker: 'forgotten',
      scene: 'scene-2-warning',
      line: 'Every message. Every friendship. Every late night. Every memory.',
    },
    {
      id: 's2-f5',
      startSec: 71.5,
      endSec: 76.0,
      speaker: 'forgotten',
      scene: 'scene-2-warning',
      line: 'You replaced it all. You moved on.',
    },
    {
      id: 's2-t1',
      startSec: 76.0,
      endSec: 79.4,
      speaker: 'ally2',
      scene: 'scene-2-warning',
      line: "People move on. That's life.",
    },
    {
      id: 's2-f6',
      startSec: 79.4,
      endSec: 84.5,
      speaker: 'forgotten',
      scene: 'scene-2-warning',
      line: "THEN LET'S MAKE SURE THERE'S NOTHING LEFT TO REMEMBER.",
    },
    {
      id: 's2-sys',
      startSec: 84.5,
      endSec: 88.6,
      speaker: 'system',
      scene: 'scene-2-corrupt',
      line: 'WARNING: MEMORY CORRUPTION DETECTED.',
    },
    {
      id: 's2-w2',
      startSec: 88.6,
      endSec: 94.0,
      speaker: 'dev',
      scene: 'scene-2-corrupt',
      line: 'Everyone, listen to me. We need to stop this thing before it reaches the main Talky servers.',
    },

    // =========================================================================
    // SCENE 3 — THE OLD DAYS (94s - 141s)
    // =========================================================================
    {
      id: 's3-n1',
      startSec: 94.0,
      endSec: 97.6,
      speaker: 'ally3',
      scene: 'scene-3-old-days',
      line: 'This is actually bringing back memories.',
    },
    {
      id: 's3-p1',
      startSec: 97.6,
      endSec: 101.0,
      speaker: 'ally1',
      scene: 'scene-3-old-days',
      line: 'Remember when Talky was still tiny?',
    },
    {
      id: 's3-t1',
      startSec: 101.0,
      endSec: 104.2,
      speaker: 'ally2',
      scene: 'scene-3-old-days',
      line: 'And everyone knew everyone?',
    },
    {
      id: 's3-w1',
      startSec: 104.2,
      endSec: 109.6,
      speaker: 'dev',
      scene: 'scene-3-old-days',
      line: 'I remember building this place and wondering if anyone would actually use it.',
    },
    {
      id: 's3-n2',
      startSec: 109.6,
      endSec: 112.8,
      speaker: 'ally3',
      scene: 'scene-3-old-days',
      line: 'And now look at it.',
    },
    {
      id: 's3-w2',
      startSec: 112.8,
      endSec: 117.0,
      speaker: 'dev',
      scene: 'scene-3-old-days',
      line: 'I never expected it to become what it is today.',
    },
    {
      id: 's3-f1',
      startSec: 117.0,
      endSec: 121.0,
      speaker: 'forgotten',
      scene: 'scene-3-screen',
      line: 'Enjoy your little trip down memory lane.',
    },
    {
      id: 's3-f2',
      startSec: 121.0,
      endSec: 125.0,
      speaker: 'forgotten',
      scene: 'scene-3-screen',
      line: 'Because soon, none of it will exist.',
    },
    {
      id: 's3-p2',
      startSec: 125.0,
      endSec: 128.2,
      speaker: 'ally1',
      scene: 'scene-3-screen',
      line: 'Why are you doing this?!',
    },
    {
      id: 's3-f3',
      startSec: 128.2,
      endSec: 132.4,
      speaker: 'forgotten',
      scene: 'scene-3-screen',
      line: 'Because you forgot what made this place special.',
    },
    {
      id: 's3-w3',
      startSec: 132.4,
      endSec: 135.2,
      speaker: 'dev',
      scene: 'scene-3-screen',
      line: "No. We didn't forget.",
    },
    {
      id: 's3-w4',
      startSec: 135.2,
      endSec: 139.2,
      speaker: 'dev',
      scene: 'scene-3-screen',
      line: "Talky isn't just a website. It's the people who made it worth coming back to.",
    },
    {
      id: 's3-normal',
      startSec: 139.2,
      endSec: 141.0,
      speaker: 'stage',
      scene: 'scene-3-normal',
      line: '',
    },

    // =========================================================================
    // SCENE 4 — THE BETRAYAL (141s - 179.5s)
    // =========================================================================
    {
      id: 's4-sys',
      startSec: 141.0,
      endSec: 144.6,
      speaker: 'system',
      scene: 'scene-4-destabilize',
      line: 'MEMORY CORE DESTABILISING.',
    },
    {
      id: 's4-t1',
      startSec: 144.6,
      endSec: 147.6,
      speaker: 'ally2',
      scene: 'scene-4-destabilize',
      line: 'What does that mean?!',
    },
    {
      id: 's4-w1',
      startSec: 147.6,
      endSec: 151.6,
      speaker: 'dev',
      scene: 'scene-4-destabilize',
      line: "It's trying to wipe Talky's history!",
    },
    {
      id: 's4-f1',
      startSec: 151.6,
      endSec: 155.5,
      speaker: 'forgotten',
      scene: 'scene-4-destabilize',
      line: "You cannot stop what's already begun.",
    },
    {
      id: 's4-n1',
      startSec: 155.5,
      endSec: 158.6,
      speaker: 'ally3',
      scene: 'scene-4-destabilize',
      line: 'There has to be a way!',
    },
    {
      id: 's4-w2',
      startSec: 158.6,
      endSec: 163.0,
      speaker: 'dev',
      scene: 'scene-4-destabilize',
      line: 'The memory core. If we reach it, we can restore everything.',
    },
    {
      id: 's4-p1',
      startSec: 163.0,
      endSec: 166.2,
      speaker: 'ally1',
      scene: 'scene-4-destabilize',
      line: 'Then what are we waiting for?',
    },
    {
      id: 's4-f2',
      startSec: 166.2,
      endSec: 169.6,
      speaker: 'forgotten',
      scene: 'scene-4-ambush',
      line: "You still don't understand.",
    },
    {
      id: 's4-f3',
      startSec: 169.6,
      endSec: 173.6,
      speaker: 'forgotten',
      scene: 'scene-4-ambush',
      line: 'I AM THE PART OF TALKY YOU LEFT BEHIND.',
    },
    {
      id: 's4-silence',
      startSec: 173.6,
      endSec: 175.8,
      speaker: 'stage',
      scene: 'scene-4-ambush',
      line: '',
    },
    {
      id: 's4-w3',
      startSec: 175.8,
      endSec: 179.5,
      speaker: 'dev',
      scene: 'scene-4-ambush',
      line: 'Then maybe it’s time we brought it back.',
    },

    // =========================================================================
    // SCENE 5 — THE FINAL CONFRONTATION (179.5s - 225.5s)
    // =========================================================================
    {
      id: 's5-f1',
      startSec: 179.5,
      endSec: 183.4,
      speaker: 'forgotten',
      scene: 'scene-5-core',
      line: 'One last chance. Walk away.',
    },
    {
      id: 's5-w1',
      startSec: 183.4,
      endSec: 186.2,
      speaker: 'dev',
      scene: 'scene-5-core',
      line: 'Not happening.',
    },
    {
      id: 's5-p1',
      startSec: 186.2,
      endSec: 189.0,
      speaker: 'ally1',
      scene: 'scene-5-core',
      line: 'We built memories here.',
    },
    {
      id: 's5-t1',
      startSec: 189.0,
      endSec: 191.8,
      speaker: 'ally2',
      scene: 'scene-5-core',
      line: 'We made friends here.',
    },
    {
      id: 's5-n1',
      startSec: 191.8,
      endSec: 195.2,
      speaker: 'ally3',
      scene: 'scene-5-core',
      line: "And we're not letting you take that away.",
    },
    {
      id: 's5-f2',
      startSec: 195.2,
      endSec: 199.5,
      speaker: 'forgotten',
      scene: 'scene-5-core',
      line: 'THEN YOU WILL BE ERASED WITH IT!',
    },
    {
      id: 's5-sys-10',
      startSec: 199.5,
      endSec: 203.0,
      speaker: 'system',
      scene: 'scene-5-collapse',
      line: 'MEMORY CORE AT 10%.',
    },
    {
      id: 's5-w2',
      startSec: 203.0,
      endSec: 206.5,
      speaker: 'dev',
      scene: 'scene-5-collapse',
      line: 'Everyone! We need to activate the core!',
    },
    {
      id: 's5-sys-5',
      startSec: 206.5,
      endSec: 210.0,
      speaker: 'system',
      scene: 'scene-5-collapse',
      line: 'MEMORY CORE AT 5%.',
    },
    {
      id: 's5-f3',
      startSec: 210.0,
      endSec: 213.6,
      speaker: 'forgotten',
      scene: 'scene-5-collapse',
      line: 'NO! YOU CANNOT CHANGE WHAT HAPPENED!',
    },
    {
      id: 's5-w3',
      startSec: 213.6,
      endSec: 215.6,
      speaker: 'dev',
      scene: 'scene-5-collapse',
      line: 'Maybe not.',
    },
    {
      id: 's5-w4',
      startSec: 215.6,
      endSec: 219.0,
      speaker: 'dev',
      scene: 'scene-5-collapse',
      line: 'But we can decide what happens next.',
    },
    {
      id: 's5-r1',
      startSec: 219.0,
      endSec: 221.2,
      speaker: 'system',
      scene: 'scene-5-restore',
      line: 'RESTORING MEMORIES...',
    },
    {
      id: 's5-r2',
      startSec: 221.2,
      endSec: 223.4,
      speaker: 'system',
      scene: 'scene-5-restore',
      line: 'RESTORING HISTORY...',
    },
    {
      id: 's5-r3',
      startSec: 223.4,
      endSec: 225.5,
      speaker: 'system',
      scene: 'scene-5-restore',
      line: 'RESTORING TALKY...',
    },

    // =========================================================================
    // SCENE 6 — THE END? (225.5s - 255s)
    // =========================================================================
    {
      id: 's6-f1',
      startSec: 225.5,
      endSec: 230.0,
      speaker: 'forgotten',
      scene: 'scene-6-fade',
      line: "You haven't seen the last of me...",
    },
    {
      id: 's6-w1',
      startSec: 230.0,
      endSec: 234.5,
      speaker: 'dev',
      scene: 'scene-6-fade',
      line: "We shouldn't forget where we started.",
    },
    {
      id: 's6-sys',
      startSec: 234.5,
      endSec: 239.0,
      speaker: 'system',
      scene: 'scene-6-logos',
      line: 'THANK YOU FOR BEING PART OF TALKY.',
    },
    {
      id: 's6-w2',
      startSec: 239.0,
      endSec: 245.5,
      speaker: 'dev',
      scene: 'scene-6-logos',
      line: "This isn't the end of Talky's story. It's only the beginning of the next chapter.",
    },
    {
      id: 's6-end',
      startSec: 245.5,
      endSec: 256.0,
      speaker: 'stage',
      scene: 'scene-6-endcard',
      line: '',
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
  size = 52,
  highlight = false,
}: {
  member: ResolvedStoryMember;
  size?: number;
  highlight?: boolean;
}) {
  const sizeClass =
    size >= 64
      ? 'w-16 h-16'
      : size >= 52
        ? 'w-14 h-14'
        : size >= 44
          ? 'w-11 h-11'
          : size >= 34
            ? 'w-9 h-9'
            : 'w-7 h-7';

  return (
    <div
      className="rounded-full overflow-hidden shrink-0"
      style={{
        border: highlight
          ? '1px solid rgba(255,255,255,0.28)'
          : '1px solid rgba(255,255,255,0.14)',
      }}
    >
      <AvatarMedia
        avatarUrl={member.avatarUrl}
        avatarColor={member.avatarColor}
        avatarCrop={member.avatarCrop}
        decorationAsset={member.equippedAvatarDecoration}
        sizeClass={sizeClass}
        logoClass="w-6 h-6"
      />
    </div>
  );
}
