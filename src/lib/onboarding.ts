import type { ServerChannelItem, ServerSidebarItem } from './serverStyles';
import { isPrivilegedStaffRole, type ServerRole } from './roles';

export interface OnboardingPromptOption {
  id: string;
  label: string;
  description: string;
  emoji: string;
  roleIds: string[];
  channelIds: string[];
}

export interface OnboardingPrompt {
  id: string;
  title: string;
  subtitle: string;
  singleSelect: boolean;
  required: boolean;
  options: OnboardingPromptOption[];
}

export interface ServerOnboardingConfig {
  enabled: boolean;
  welcomeTitle: string;
  welcomeMessage: string;
  defaultChannelIds: string[];
  prompts: OnboardingPrompt[];
}

export interface UserOnboardingProgress {
  completedAt: number;
  selectedOptionIds: string[];
  selectedChannelIds?: string[];
  customChannelsInitialized?: boolean;
}

export type OnboardingPresetId = 'community' | 'gaming' | 'creator';

export const DEFAULT_SERVER_ONBOARDING: ServerOnboardingConfig = {
  enabled: false,
  welcomeTitle: 'Welcome to the server!',
  welcomeMessage:
    'Pick your roles and customize your channels so you feel right at home.',
  defaultChannelIds: [],
  prompts: [],
};

function cleanIdArray(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return Array.from(
    new Set(arr.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)),
  );
}

export function normalizeOnboardingOption(
  raw: Partial<OnboardingPromptOption> | null | undefined,
  idx = 0,
): OnboardingPromptOption {
  return {
    id:
      typeof raw?.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `opt_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
    label: typeof raw?.label === 'string' ? raw.label.slice(0, 60) : 'New Option',
    description: typeof raw?.description === 'string' ? raw.description.slice(0, 120) : '',
    emoji: typeof raw?.emoji === 'string' && raw.emoji.trim() ? raw.emoji.trim().slice(0, 8) : '✨',
    roleIds: cleanIdArray(raw?.roleIds),
    channelIds: cleanIdArray(raw?.channelIds),
  };
}

export function normalizeOnboardingPrompt(
  raw: Partial<OnboardingPrompt> | null | undefined,
  idx = 0,
): OnboardingPrompt {
  const rawOptions = Array.isArray(raw?.options)
    ? raw!.options
    : raw?.options && typeof raw.options === 'object'
      ? Object.values(raw.options as Record<string, Partial<OnboardingPromptOption>>)
      : [];

  return {
    id:
      typeof raw?.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `prompt_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
    title: typeof raw?.title === 'string' ? raw.title.slice(0, 90) : 'Customize your experience',
    subtitle: typeof raw?.subtitle === 'string' ? raw.subtitle.slice(0, 140) : '',
    singleSelect: Boolean(raw?.singleSelect),
    required: Boolean(raw?.required),
    options: rawOptions.map((o, oIdx) => normalizeOnboardingOption(o, oIdx)),
  };
}

export function normalizeServerOnboarding(
  raw: Partial<ServerOnboardingConfig> | null | undefined,
): ServerOnboardingConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SERVER_ONBOARDING,
      defaultChannelIds: [],
      prompts: [],
    };
  }
  const rawPrompts = Array.isArray(raw.prompts)
    ? raw.prompts
    : raw.prompts && typeof raw.prompts === 'object'
      ? Object.values(raw.prompts as Record<string, Partial<OnboardingPrompt>>)
      : [];

  return {
    enabled: Boolean(raw.enabled),
    welcomeTitle:
      typeof raw.welcomeTitle === 'string' && raw.welcomeTitle.trim()
        ? raw.welcomeTitle.slice(0, 80)
        : DEFAULT_SERVER_ONBOARDING.welcomeTitle,
    welcomeMessage:
      typeof raw.welcomeMessage === 'string' && raw.welcomeMessage.trim()
        ? raw.welcomeMessage.slice(0, 240)
        : DEFAULT_SERVER_ONBOARDING.welcomeMessage,
    defaultChannelIds: cleanIdArray(raw.defaultChannelIds),
    prompts: rawPrompts.map((p, idx) => normalizeOnboardingPrompt(p, idx)),
  };
}

export function createOnboardingPresetConfig(
  preset: OnboardingPresetId,
  serverName: string,
  items: ServerSidebarItem[],
  roles: ServerRole[],
): ServerOnboardingConfig {
  const channels = items.filter(
    (it): it is ServerChannelItem => it.type === 'channel',
  );
  const safeRoles = roles.filter((r) => !isPrivilegedStaffRole(r));
  const defaultRoleA = safeRoles[0]?.id ? [safeRoles[0].id] : [];
  const defaultRoleB = safeRoles[1]?.id ? [safeRoles[1].id] : defaultRoleA;
  const defaultRoleC = safeRoles[2]?.id ? [safeRoles[2].id] : defaultRoleB;
  const firstChannel = channels[0]?.id ? [channels[0].id] : [];
  const secondChannel = channels[1]?.id ? [channels[1].id] : firstChannel;
  const thirdChannel = channels[2]?.id ? [channels[2].id] : secondChannel;
  const now = Date.now();

  if (preset === 'gaming') {
    return {
      enabled: true,
      welcomeTitle: `Welcome to ${serverName || 'the squad'}!`,
      welcomeMessage:
        'Pick your matchmaking roles and the lobbies you want pinned to your channel list.',
      defaultChannelIds: channels.slice(0, 3).map((c) => c.id),
      prompts: [
        {
          id: `prompt_squad_${now}`,
          title: 'What are you playing or looking for?',
          subtitle: 'Select every playstyle or squad interest that fits.',
          singleSelect: false,
          required: true,
          options: [
            {
              id: `opt_lfg_${now}`,
              label: 'LFG & Co-op Squads',
              description: 'Find teammates for ranked queues and weekend sessions.',
              emoji: '🎮',
              roleIds: defaultRoleA,
              channelIds: firstChannel,
            },
            {
              id: `opt_tournaments_${now + 1}`,
              label: 'Events & Tournaments',
              description: 'Sign up for scrims, watch parties, and leaderboard nights.',
              emoji: '🏆',
              roleIds: defaultRoleB,
              channelIds: secondChannel,
            },
            {
              id: `opt_clips_${now + 2}`,
              label: 'Highlights & Memes',
              description: 'Share clips, loadouts, and chill chat between matches.',
              emoji: '🔥',
              roleIds: defaultRoleC,
              channelIds: thirdChannel,
            },
          ],
        },
        {
          id: `prompt_region_${now + 3}`,
          title: 'How often do you want pings?',
          subtitle: 'Choose your notification comfort level.',
          singleSelect: true,
          required: false,
          options: [
            {
              id: `opt_pings_lfg_${now + 4}`,
              label: 'Ping me for LFG & events',
              description: 'Get alerts when lobbies open or events start.',
              emoji: '⚡',
              roleIds: [],
              channelIds: [],
            },
            {
              id: `opt_pings_quiet_${now + 5}`,
              label: 'Quiet mode',
              description: 'Keep things muted unless I hop in manually.',
              emoji: '🎧',
              roleIds: [],
              channelIds: [],
            },
          ],
        },
      ],
    };
  }

  if (preset === 'creator') {
    return {
      enabled: true,
      welcomeTitle: `Welcome to ${serverName || 'the studio'}!`,
      welcomeMessage:
        'Choose what releases, art drops, and hangout channels you want unlocked.',
      defaultChannelIds: channels.slice(0, 3).map((c) => c.id),
      prompts: [
        {
          id: `prompt_creator_focus_${now}`,
          title: 'What are you most excited for?',
          subtitle: 'Customize your feed with releases, feedback, and lounge rooms.',
          singleSelect: false,
          required: true,
          options: [
            {
              id: `opt_drops_${now}`,
              label: 'Releases & Sneak Peeks',
              description: 'Be first to see announcements, changelogs, and drops.',
              emoji: '✨',
              roleIds: defaultRoleA,
              channelIds: firstChannel,
            },
            {
              id: `opt_showcase_${now + 1}`,
              label: 'Art, Media & Feedback',
              description: 'Post creations, polls, and behind-the-scenes work.',
              emoji: '🎨',
              roleIds: defaultRoleB,
              channelIds: secondChannel,
            },
          ],
        },
        {
          id: `prompt_creator_ping_${now + 2}`,
          title: 'Want drop notifications?',
          subtitle: 'You can update your roles & channels anytime.',
          singleSelect: true,
          required: false,
          options: [
            {
              id: `opt_creator_notify_${now + 3}`,
              label: 'Notify me for new drops',
              description: 'Highlight streams, uploads, and community spotlights.',
              emoji: '📣',
              roleIds: [],
              channelIds: [],
            },
            {
              id: `opt_creator_browse_${now + 4}`,
              label: 'Just exploring',
              description: 'Browse silently without extra notifications.',
              emoji: '👀',
              roleIds: [],
              channelIds: [],
            },
          ],
        },
      ],
    };
  }

  return {
    enabled: true,
    welcomeTitle: `Welcome to ${serverName || 'the server'}!`,
    welcomeMessage:
      'Answer a couple of quick questions to pick your roles, interests, and favorite channels.',
    defaultChannelIds: channels.slice(0, 3).map((c) => c.id),
    prompts: [
      {
        id: `prompt_vibe_${now}`,
        title: 'What brings you here?',
        subtitle: 'Select all that match what you want to check out first.',
        singleSelect: false,
        required: true,
        options: [
          {
            id: `opt_chat_${now}`,
            label: 'Hang out & Chat',
            description: 'Jump straight into community discussions and daily threads.',
            emoji: '💬',
            roleIds: defaultRoleA,
            channelIds: firstChannel,
          },
          {
            id: `opt_events_${now + 1}`,
            label: 'Polls, Media & Events',
            description: 'Vote in server polls and share clips or artwork.',
            emoji: '🎉',
            roleIds: defaultRoleB,
            channelIds: secondChannel,
          },
        ],
      },
      {
        id: `prompt_pings_${now + 2}`,
        title: 'How do you like your updates?',
        subtitle: 'Pick your preferred notification style (you can change this anytime).',
        singleSelect: true,
        required: false,
        options: [
          {
            id: `opt_all_updates_${now + 3}`,
            label: 'Keep me posted',
            description: 'Highlight announcements, events, and community polls.',
            emoji: '🔔',
            roleIds: [],
            channelIds: [],
          },
          {
            id: `opt_chill_${now + 4}`,
            label: 'Just browsing',
            description: 'Keep things quiet while I explore at my own pace.',
            emoji: '🌙',
            roleIds: [],
            channelIds: [],
          },
        ],
      },
    ],
  };
}

export function createStarterOnboardingConfig(
  serverName: string,
  items: ServerSidebarItem[],
  roles: ServerRole[],
): ServerOnboardingConfig {
  return createOnboardingPresetConfig('community', serverName, items, roles);
}

/**
 * Computes all safe self-assignable role IDs currently managed by onboarding prompts.
 */
export function getOnboardingManagedRoleIds(
  onboarding: ServerOnboardingConfig,
  roles: ServerRole[],
): Set<string> {
  const safeRoleSet = new Set(
    roles.filter((r) => !isPrivilegedStaffRole(r)).map((r) => r.id),
  );
  const managed = new Set<string>();
  for (const prompt of onboarding.prompts) {
    for (const opt of prompt.options) {
      for (const rid of opt.roleIds) {
        if (safeRoleSet.has(rid)) {
          managed.add(rid);
        }
      }
    }
  }
  return managed;
}

export function normalizeOnboardingProgressMap(
  raw: unknown,
): Record<string, UserOnboardingProgress> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, UserOnboardingProgress> = {};
  for (const [uid, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const obj = val as Partial<UserOnboardingProgress>;
    out[uid] = {
      completedAt: typeof obj.completedAt === 'number' ? obj.completedAt : Date.now(),
      selectedOptionIds: cleanIdArray(obj.selectedOptionIds),
      selectedChannelIds: cleanIdArray(obj.selectedChannelIds),
      customChannelsInitialized: Boolean(obj.customChannelsInitialized),
    };
  }
  return out;
}

function getLocalOnboardingKey(serverId: string, userId: string): string {
  return `talky_onboarding_v1_${serverId}_${userId}`;
}

export function loadLocalOnboardingProgress(
  serverId: string,
  userId: string,
): UserOnboardingProgress | null {
  if (!serverId || !userId) return null;
  try {
    const raw = localStorage.getItem(getLocalOnboardingKey(serverId, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserOnboardingProgress>;
    return {
      completedAt: typeof parsed.completedAt === 'number' ? parsed.completedAt : Date.now(),
      selectedOptionIds: cleanIdArray(parsed.selectedOptionIds),
      selectedChannelIds: cleanIdArray(parsed.selectedChannelIds),
      customChannelsInitialized: Boolean(parsed.customChannelsInitialized),
    };
  } catch {
    return null;
  }
}

export function saveLocalOnboardingProgress(
  serverId: string,
  userId: string,
  progress: UserOnboardingProgress,
): void {
  if (!serverId || !userId) return;
  try {
    localStorage.setItem(getLocalOnboardingKey(serverId, userId), JSON.stringify(progress));
  } catch {
    // Ignore storage limits
  }
}
