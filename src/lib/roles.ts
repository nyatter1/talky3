import type { CSSProperties } from 'react';
import {
  buildServerNameTextPresentation,
  type ServerTextStyle,
} from './serverStyles';
import { type UserProfile } from './storage';

export type RoleIconId =
  | 'none'
  | 'crown'
  | 'shield'
  | 'sparkles'
  | 'star'
  | 'bolt'
  | 'flame'
  | 'terminal'
  | 'heart'
  | 'gem';

export interface ServerRolePermissions {
  administrator: boolean;
  manageServer: boolean;
  manageChannels: boolean;
  manageMessages: boolean;
  sendInLocked: boolean;
  assignRoles: boolean;
}

export interface ServerRole {
  id: string;
  name: string;
  icon: RoleIconId;
  font: string;
  fillMode: 'solid' | 'gradient';
  colorStart: string;
  colorMid?: string;
  colorEnd: string;
  gradientAngle: number;
  animated: boolean;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  italic?: boolean;
  hoist: boolean;
  showTag: boolean;
  position: number;
  permissions: ServerRolePermissions;
}

export const ROLE_ICONS: { id: RoleIconId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'crown', label: 'Crown' },
  { id: 'shield', label: 'Shield' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'star', label: 'Star' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'flame', label: 'Flame' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'heart', label: 'Heart' },
  { id: 'gem', label: 'Gem' },
];

export const ROLE_PERMISSION_ITEMS: {
  key: keyof ServerRolePermissions;
  label: string;
  description: string;
}[] = [
  {
    key: 'administrator',
    label: 'Administrator',
    description: 'Grants every server, channel, message, and role permission.',
  },
  {
    key: 'manageServer',
    label: 'Manage Server & Roles',
    description: 'Open Server Settings, customize appearance, and edit server roles.',
  },
  {
    key: 'manageChannels',
    label: 'Manage Channels & Dividers',
    description: 'Create, edit, duplicate, reorder, and delete channels or dividers.',
  },
  {
    key: 'manageMessages',
    label: 'Manage Messages',
    description: 'Delete messages posted by any member in text channels.',
  },
  {
    key: 'sendInLocked',
    label: 'Speak in Read-Only Channels',
    description: 'Post messages even when a channel is marked read-only.',
  },
  {
    key: 'assignRoles',
    label: 'Assign Member Roles',
    description: 'Add or remove roles from members on the online list and settings.',
  },
];

export const DEFAULT_ROLE_PERMISSIONS: ServerRolePermissions = {
  administrator: false,
  manageServer: false,
  manageChannels: false,
  manageMessages: false,
  sendInLocked: false,
  assignRoles: false,
};

const VALID_ROLE_ICONS: RoleIconId[] = ROLE_ICONS.map((i) => i.id);

export function createDefaultRole(
  position = 0,
  overrides?: Partial<ServerRole>,
): ServerRole {
  const perms: ServerRolePermissions = {
    ...DEFAULT_ROLE_PERMISSIONS,
    ...(overrides?.permissions || {}),
  };

  return {
    id: overrides?.id || `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: overrides?.name?.trim() ? overrides.name.trim().slice(0, 40) : 'New Role',
    icon: VALID_ROLE_ICONS.includes(overrides?.icon as RoleIconId)
      ? (overrides?.icon as RoleIconId)
      : 'none',
    font: overrides?.font || 'sans',
    fillMode: overrides?.fillMode === 'gradient' ? 'gradient' : 'solid',
    colorStart: overrides?.colorStart || '#60a5fa',
    colorMid: overrides?.colorMid || '',
    colorEnd: overrides?.colorEnd || '#a855f7',
    gradientAngle:
      typeof overrides?.gradientAngle === 'number' && !Number.isNaN(overrides.gradientAngle)
        ? overrides.gradientAngle
        : 90,
    animated: Boolean(overrides?.animated),
    glowEnabled: Boolean(overrides?.glowEnabled),
    glowColor: overrides?.glowColor || overrides?.colorStart || '#60a5fa',
    glowIntensity:
      typeof overrides?.glowIntensity === 'number' && !Number.isNaN(overrides.glowIntensity)
        ? Math.max(0, Math.min(32, overrides.glowIntensity))
        : 10,
    letterSpacing:
      typeof overrides?.letterSpacing === 'number' && !Number.isNaN(overrides.letterSpacing)
        ? Math.max(-2, Math.min(6, overrides.letterSpacing))
        : 0,
    textTransform: overrides?.textTransform || 'uppercase',
    italic: Boolean(overrides?.italic),
    hoist: overrides?.hoist !== undefined ? Boolean(overrides.hoist) : true,
    showTag: Boolean(overrides?.showTag),
    position:
      typeof overrides?.position === 'number' && !Number.isNaN(overrides.position)
        ? overrides.position
        : position,
    permissions: perms,
  };
}

export function normalizeServerRoles(rawRoles: unknown): ServerRole[] {
  if (!rawRoles) return [];
  const rawList = Array.isArray(rawRoles)
    ? rawRoles
    : typeof rawRoles === 'object'
      ? Object.values(rawRoles as Record<string, unknown>)
      : [];

  const list: ServerRole[] = [];
  rawList.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Partial<ServerRole>;
    list.push(
      createDefaultRole(
        typeof obj.position === 'number' ? obj.position : index,
        obj,
      ),
    );
  });

  list.sort((a, b) => a.position - b.position);
  return list.map((role, idx) => ({ ...role, position: idx }));
}

export function normalizeMemberRoles(rawMap: unknown): Record<string, string[]> {
  if (!rawMap || typeof rawMap !== 'object') return {};
  const result: Record<string, string[]> = {};
  for (const [userId, val] of Object.entries(rawMap as Record<string, unknown>)) {
    if (Array.isArray(val)) {
      const ids = val.filter((v): v is string => typeof v === 'string' && v.length > 0);
      if (ids.length > 0) result[userId] = Array.from(new Set(ids));
    } else if (val && typeof val === 'object') {
      const ids = Object.entries(val as Record<string, unknown>)
        .filter(([, enabled]) => Boolean(enabled))
        .map(([roleId]) => roleId);
      if (ids.length > 0) result[userId] = Array.from(new Set(ids));
    }
  }
  return result;
}

export function buildRoleNamePresentation(role: ServerRole): {
  className: string;
  style: CSSProperties;
} {
  const styleCfg: Partial<ServerTextStyle> = {
    font: role.font,
    fillMode: role.fillMode,
    colorStart: role.colorStart,
    colorMid: role.colorMid,
    colorEnd: role.colorEnd,
    gradientAngle: role.gradientAngle,
    animated: role.animated,
    glowEnabled: role.glowEnabled,
    glowColor: role.glowColor,
    glowIntensity: role.glowIntensity,
    letterSpacing: role.letterSpacing,
    textTransform: role.textTransform || 'uppercase',
    italic: role.italic,
  };
  return buildServerNameTextPresentation(styleCfg);
}

export interface RoleOwnerCheckTarget {
  id: string;
  ownerId?: string | null;
  ownerEmail?: string;
  roles?: ServerRole[];
  memberRoles?: Record<string, string[]>;
}

export function checkIsOwner(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  if (!user || !server) return false;
  if (server.ownerId && user.id === server.ownerId) return true;
  if (!user.email) return false;
  const ownerEmail = (
    server.ownerEmail || (server.id === 'talky_hq' ? 'developer@gmail.com' : '')
  )
    .trim()
    .toLowerCase();
  if (!ownerEmail) return false;
  return user.email.trim().toLowerCase() === ownerEmail;
}

export function getMemberRoles(
  server: { roles?: ServerRole[]; memberRoles?: Record<string, string[]> } | null | undefined,
  userId: string,
): ServerRole[] {
  if (!server?.roles?.length || !server?.memberRoles) return [];
  const assignedIds = server.memberRoles[userId];
  if (!assignedIds?.length) return [];
  const idSet = new Set(assignedIds);
  return server.roles
    .filter((r) => idSet.has(r.id))
    .sort((a, b) => a.position - b.position);
}

export function getMemberHoistedRole(
  server: { roles?: ServerRole[]; memberRoles?: Record<string, string[]> } | null | undefined,
  userId: string,
): ServerRole | null {
  const roles = getMemberRoles(server, userId);
  return roles.find((r) => r.hoist) ?? null;
}

export function getUserServerPermissions(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): ServerRolePermissions {
  if (!user || !server) {
    return { ...DEFAULT_ROLE_PERMISSIONS };
  }
  if (checkIsOwner(user, server)) {
    return {
      administrator: true,
      manageServer: true,
      manageChannels: true,
      manageMessages: true,
      sendInLocked: true,
      assignRoles: true,
    };
  }
  const merged: ServerRolePermissions = { ...DEFAULT_ROLE_PERMISSIONS };
  const roles = getMemberRoles(server, user.id);
  for (const role of roles) {
    if (role.permissions.administrator) {
      return {
        administrator: true,
        manageServer: true,
        manageChannels: true,
        manageMessages: true,
        sendInLocked: true,
        assignRoles: true,
      };
    }
    if (role.permissions.manageServer) merged.manageServer = true;
    if (role.permissions.manageChannels) merged.manageChannels = true;
    if (role.permissions.manageMessages) merged.manageMessages = true;
    if (role.permissions.sendInLocked) merged.sendInLocked = true;
    if (role.permissions.assignRoles) merged.assignRoles = true;
  }
  return merged;
}

export function canManageServer(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageServer;
}

export function canManageChannels(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageChannels;
}

export function canManageMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageMessages;
}

export function canSendInLocked(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.sendInLocked;
}

export function canAssignRoles(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.assignRoles || p.manageServer;
}
