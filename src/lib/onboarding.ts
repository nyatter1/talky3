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
}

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

export function createStarterOnboardingConfig(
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
  const firstChannel = channels[0]?.id ? [channels[0].id] : [];

  return {
    enabled: true,
    welcomeTitle: `Welcome to ${serverName || 'the server'}!`,
    welcomeMessage:
      'Answer a couple of quick questions to pick your roles, interests, and favorite channels.',
    defaultChannelIds: channels.slice(0, 3).map((c) => c.id),
    prompts: [
      {
        id: `prompt_vibe_${Date.now()}`,
        title: 'What brings you here?',
        subtitle: 'Select all that match what you want to check out first.',
        singleSelect: false,
        required: true,
        options: [
          {
            id: `opt_chat_${Date.now()}`,
            label: 'Hang out & Chat',
            description: 'Jump straight into community discussions and daily threads.',
            emoji: '💬',
            roleIds: defaultRoleA,
            channelIds: firstChannel,
          },
          {
            id: `opt_events_${Date.now() + 1}`,
            label: 'Polls, Media & Events',
            description: 'Vote in server polls and share clips or artwork.',
            emoji: '🎉',
            roleIds: defaultRoleB,
            channelIds: channels[1]?.id ? [channels[1].id] : firstChannel,
          },
        ],
      },
      {
        id: `prompt_pings_${Date.now() + 2}`,
        title: 'How do you like your updates?',
        subtitle: 'Pick your preferred notification style (you can change this anytime).',
        singleSelect: true,
        required: false,
        options: [
          {
            id: `opt_all_updates_${Date.now() + 3}`,
            label: 'Keep me posted',
            description: 'Highlight announcements, events, and community polls.',
            emoji: '🔔',
            roleIds: [],
            channelIds: [],
          },
          {
            id: `opt_chill_${Date.now() + 4}`,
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
