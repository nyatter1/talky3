import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  Palette,
  Plus,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  buildRoleNamePresentation,
  canActOnMemberHierarchy,
  createDefaultRole,
  getUserHighestRolePosition,
  getUserServerPermissions,
  ROLE_ICONS,
  ROLE_PERMISSION_ITEMS,
  type ServerRole,
  type ServerRolePermissions,
} from '../lib/roles';
import type { ServerProfile } from '../lib/servers';
import { hexToRgba, SERVER_FONTS } from '../lib/serverStyles';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import { AvatarMedia } from './ProfileMedia';
import { RoleIconGlyph } from './StatusIndicator';

interface RolesSettingsTabProps {
  server: ServerProfile;
  roles: ServerRole[];
  memberRoles: Record<string, string[]>;
  members: UserProfile[];
  currentUser: UserProfile;
  isOwner: boolean;
  accentColor: string;
  onChangeRoles: (nextRoles: ServerRole[], nextMemberRoles?: Record<string, string[]>) => void;
}

type RoleEditorSection = 'display' | 'style' | 'permissions' | 'members';

export function RolesSettingsTab({
  server,
  roles,
  memberRoles,
  members,
  currentUser,
  isOwner,
  accentColor,
  onChangeRoles,
}: RolesSettingsTabProps) {
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(
    () => roles[0]?.id ?? null,
  );
  const [activeSection, setActiveSection] = useState<RoleEditorSection>('display');
  const [memberSearch, setMemberSearch] = useState('');
  const [permSearch, setPermSearch] = useState('');
  const [permCategoryFilter, setPermCategoryFilter] = useState<'all' | 'basic' | 'voice' | 'moderation' | 'admin'>('all');

  useEffect(() => {
    if (roles.length === 0) {
      setSelectedRoleId(null);
      return;
    }
    if (!selectedRoleId || !roles.some((r) => r.id === selectedRoleId)) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? null,
    [roles, selectedRoleId],
  );

  const actorHighestPos = useMemo(
    () => (isOwner ? -1 : getUserHighestRolePosition(currentUser, server)),
    [isOwner, currentUser, server],
  );
  const actorPerms = useMemo(
    () => getUserServerPermissions(currentUser, server),
    [currentUser, server],
  );

  function isRoleLocked(role: ServerRole | null | undefined): boolean {
    if (!role) return true;
    if (isOwner) return false;
    if (!Number.isFinite(actorHighestPos)) return true;
    return role.position <= actorHighestPos;
  }

  const selectedRoleLocked = isRoleLocked(selectedRole);

  const allMembers = useMemo(() => {
    const exists = members.some((m) => m.id === currentUser.id);
    const list = exists ? [...members] : [currentUser, ...members];
    return list.sort((a, b) =>
      (a.displayName || a.username).localeCompare(b.displayName || b.username),
    );
  }, [members, currentUser]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return allMembers;
    return allMembers.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q),
    );
  }, [allMembers, memberSearch]);

  function getRoleMemberCount(roleId: string): number {
    let count = 0;
    for (const ids of Object.values(memberRoles)) {
      if (ids.includes(roleId)) count += 1;
    }
    return count;
  }

  function handleCreateRole() {
    if (!isOwner && !Number.isFinite(actorHighestPos)) return;
    const palette = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#c084fc', '#fb7185'];
    const color = palette[roles.length % palette.length];
    const next = createDefaultRole(roles.length, {
      name: `Role ${roles.length + 1}`,
      colorStart: color,
      glowColor: color,
    });
    const nextRoles = [...roles, next].map((r, i) => ({ ...r, position: i }));
    onChangeRoles(nextRoles);
    setSelectedRoleId(next.id);
    setActiveSection('display');
  }

  function handleDuplicateRole(role: ServerRole) {
    if (isRoleLocked(role)) return;
    const idx = roles.findIndex((r) => r.id === role.id);
    const copy = createDefaultRole(idx + 1, {
      ...role,
      id: undefined,
      name: `${role.name} Copy`.slice(0, 40),
    });
    const nextRoles = [
      ...roles.slice(0, idx + 1),
      copy,
      ...roles.slice(idx + 1),
    ].map((r, i) => ({ ...r, position: i }));
    onChangeRoles(nextRoles);
    setSelectedRoleId(copy.id);
  }

  function handleDeleteRole(roleId: string) {
    const target = roles.find((r) => r.id === roleId);
    if (!target || isRoleLocked(target)) return;
    const nextRoles = roles
      .filter((r) => r.id !== roleId)
      .map((r, i) => ({ ...r, position: i }));
    const nextMemberRoles: Record<string, string[]> = {};
    for (const [uid, ids] of Object.entries(memberRoles)) {
      const kept = ids.filter((id) => id !== roleId);
      if (kept.length > 0) nextMemberRoles[uid] = kept;
    }
    onChangeRoles(nextRoles, nextMemberRoles);
  }

  function handleMoveRole(roleId: string, dir: -1 | 1) {
    const idx = roles.findIndex((r) => r.id === roleId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= roles.length) return;
    const sourceRole = roles[idx];
    if (isRoleLocked(sourceRole)) return;
    if (!isOwner && targetIdx <= actorHighestPos) return;
    const copy = [...roles];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    onChangeRoles(copy.map((r, i) => ({ ...r, position: i })));
  }

  function updateSelectedRole(patch: Partial<ServerRole>) {
    if (!selectedRole || isRoleLocked(selectedRole)) return;
    const nextRoles = roles.map((r) =>
      r.id === selectedRole.id ? { ...r, ...patch } : r,
    );
    onChangeRoles(nextRoles);
  }

  function togglePermission(key: keyof ServerRolePermissions) {
    if (!selectedRole || isRoleLocked(selectedRole)) return;
    if (!isOwner && (key === 'administrator' || !actorPerms[key])) return;
    updateSelectedRole({
      permissions: {
        ...selectedRole.permissions,
        [key]: !selectedRole.permissions[key],
      },
    });
  }

  function setAllPermissions(enabled: boolean) {
    if (!selectedRole || isRoleLocked(selectedRole)) return;
    const updated: ServerRolePermissions = { ...selectedRole.permissions };
    for (const item of ROLE_PERMISSION_ITEMS) {
      if (!isOwner && (item.key === 'administrator' || !actorPerms[item.key])) {
        updated[item.key] = false;
      } else {
        updated[item.key] = enabled;
      }
    }
    updateSelectedRole({ permissions: updated });
  }

  function toggleMemberRoleAssignment(member: UserProfile, roleId: string) {
    const targetRole = roles.find((r) => r.id === roleId);
    if (!targetRole || isRoleLocked(targetRole)) return;
    if (!isOwner && !canActOnMemberHierarchy(currentUser, server, member.id, member)) {
      return;
    }
    const existing = memberRoles[member.id] || [];
    const has = existing.includes(roleId);
    const nextList = has
      ? existing.filter((id) => id !== roleId)
      : [...existing, roleId];
    const nextMemberRoles = { ...memberRoles };
    if (nextList.length > 0) {
      nextMemberRoles[member.id] = nextList;
    } else {
      delete nextMemberRoles[member.id];
    }
    onChangeRoles(roles, nextMemberRoles);
  }

  const previewPresentation = selectedRole
    ? buildRoleNamePresentation(selectedRole)
    : null;

  const enabledPermissionCount = selectedRole
    ? ROLE_PERMISSION_ITEMS.filter((p) => Boolean(selectedRole.permissions[p.key])).length
    : 0;

  const selectedMemberCount = selectedRole
    ? getRoleMemberCount(selectedRole.id)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h1
            className="text-[18px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Roles &amp; Permissions
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Organize member groups, customize role header styling, and configure permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateRole}
          className="mac-glass-button glass-sheen-layer h-10 sm:h-9 w-full sm:w-auto px-3.5 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Role</span>
        </button>
      </div>

      {roles.length === 0 ? (
        <div className="rounded-xl mac-glass-subtle p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center mx-auto text-white/75">
            <Shield className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">No roles yet</p>
            <p className="text-xs text-white/50 max-w-sm mx-auto">
              Create your first role to organize members on the Online List with custom role name colors, gradients, and permissions.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreateRole}
            className="mac-glass-button glass-sheen-layer px-4 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Role</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Role Hierarchy Selector */}
          <div className="rounded-xl mac-glass-subtle p-3.5 space-y-2.5">
            <div className="px-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-white/75 font-semibold">
                <span>Role Hierarchy</span>
                <span className="text-white/35" aria-hidden="true">·</span>
                <span className="text-white/45 font-normal tabular-nums">
                  {roles.length} {roles.length === 1 ? 'role' : 'roles'}
                </span>
              </div>
              <span className="text-[11px] text-white/45">
                Higher roles appear first on the Online List
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {roles.map((role, index) => {
                const isActive = role.id === selectedRole?.id;
                const pres = buildRoleNamePresentation(role);
                const count = getRoleMemberCount(role.id);
                const locked = isRoleLocked(role);
                const cannotMoveUp =
                  locked || index === 0 || (!isOwner && index - 1 <= actorHighestPos);
                const cannotMoveDown = locked || index === roles.length - 1;
                return (
                  <div
                    key={role.id}
                    onClick={() => setSelectedRoleId(role.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRoleId(role.id);
                      }
                    }}
                    className={`group flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2.5 sm:py-2 rounded-lg border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white/[0.11] border-white/30'
                        : 'bg-black/25 border-white/[0.06] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: role.colorStart }}
                      />
                      <RoleIconGlyph
                        icon={role.icon}
                        color={role.colorStart}
                        className="w-3.5 h-3.5 shrink-0"
                      />
                      <span
                        className={`text-xs font-bold truncate ${pres.className}`}
                        style={pres.style}
                      >
                        {role.name || 'Untitled Role'}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {locked && (
                        <span
                          title="Ranked equal to or higher than your highest role"
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/15 text-[9.5px] font-semibold text-white/65 mr-1"
                        >
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {role.autoAssignOnJoin && (
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.14] border border-white/30 text-[9.5px] font-bold uppercase tracking-wider text-white mr-1.5">
                          Auto-Join
                        </span>
                      )}
                      <span className="text-[11px] text-white/45 tabular-nums mr-1.5">
                        {count}
                      </span>
                      <button
                        type="button"
                        disabled={cannotMoveUp}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveRole(role.id, -1);
                        }}
                        title={
                          cannotMoveUp
                            ? 'Cannot move above your highest role'
                            : 'Move Up'
                        }
                        className="w-8 h-8 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={cannotMoveDown}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveRole(role.id, 1);
                        }}
                        title="Move Down"
                        className="w-8 h-8 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateRole(role);
                        }}
                        title={locked ? 'Role locked by hierarchy' : 'Duplicate Role'}
                        className="w-8 h-8 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRole(role.id);
                        }}
                        title={locked ? 'Role locked by hierarchy' : 'Delete Role'}
                        className="w-8 h-8 sm:w-7 sm:h-7 rounded-md flex items-center justify-center text-white/45 hover:text-rose-300 hover:bg-rose-500/15 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Editor + Live Preview Split */}
          {selectedRole && previewPresentation && (
            <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6 items-start">
              {/* Left: Organized Sectioned Role Editor */}
              <div className="rounded-xl mac-glass-subtle overflow-hidden min-w-0">
                {/* Active Role Summary Header */}
                <div className="px-3.5 sm:px-5 py-3.5 border-b border-white/10 bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: selectedRole.colorStart }}
                    />
                    <RoleIconGlyph
                      icon={selectedRole.icon}
                      color={selectedRole.colorStart}
                      className="w-4 h-4 shrink-0"
                    />
                    <span
                      className={`text-sm font-bold truncate ${previewPresentation.className}`}
                      style={previewPresentation.style}
                    >
                      {selectedRole.name || 'Untitled Role'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-white/45 tabular-nums shrink-0">
                    <span>{selectedMemberCount} {selectedMemberCount === 1 ? 'member' : 'members'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{enabledPermissionCount} {enabledPermissionCount === 1 ? 'permission' : 'permissions'}</span>
                  </div>
                </div>

                {/* Section Navigation Buttons */}
                <div className="px-3.5 sm:px-5 py-3 border-b border-white/10 bg-black/20">
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSection('display')}
                      className={`min-h-[40px] sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                        activeSection === 'display'
                          ? 'bg-white/[0.15] text-white border border-white/25'
                          : 'bg-black/30 text-white/55 hover:text-white border border-transparent hover:bg-white/[0.06]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span>Display</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection('style')}
                      className={`min-h-[40px] sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                        activeSection === 'style'
                          ? 'bg-white/[0.15] text-white border border-white/25'
                          : 'bg-black/30 text-white/55 hover:text-white border border-transparent hover:bg-white/[0.06]'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5 shrink-0" />
                      <span>Style &amp; Colors</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection('permissions')}
                      className={`min-h-[40px] sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                        activeSection === 'permissions'
                          ? 'bg-white/[0.15] text-white border border-white/25'
                          : 'bg-black/30 text-white/55 hover:text-white border border-transparent hover:bg-white/[0.06]'
                      }`}
                    >
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span className="tabular-nums">
                        Permissions ({enabledPermissionCount})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection('members')}
                      className={`min-h-[40px] sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                        activeSection === 'members'
                          ? 'bg-white/[0.15] text-white border border-white/25'
                          : 'bg-black/30 text-white/55 hover:text-white border border-transparent hover:bg-white/[0.06]'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span className="tabular-nums">
                        Members ({selectedMemberCount})
                      </span>
                    </button>
                  </div>
                </div>

                {/* Section Content */}
                <div className="p-3.5 sm:p-5">
                  {selectedRoleLocked && (
                    <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-amber-500/10 border border-amber-400/25 flex items-center gap-2.5 text-xs text-amber-200">
                      <Lock className="w-4 h-4 shrink-0 text-amber-300" />
                      <span>
                        This role is ranked equal to or above your highest role, so editing and assignment are locked.
                      </span>
                    </div>
                  )}
                  {activeSection === 'display' && (
                    <div
                      className={`space-y-6 ${
                        selectedRoleLocked ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="role-name-input"
                          className="block text-xs font-semibold text-white/75"
                        >
                          Role Name
                        </label>
                        <input
                          id="role-name-input"
                          type="text"
                          maxLength={40}
                          value={selectedRole.name}
                          onChange={(e) =>
                            updateSelectedRole({ name: e.target.value })
                          }
                          placeholder="Moderator"
                          className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                        />
                      </div>

                      <div className="space-y-2.5 pt-5 border-t border-white/10">
                        <span className="block text-xs font-semibold text-white/75">
                          Role Icon
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {ROLE_ICONS.map((iconOpt) => {
                            const active = selectedRole.icon === iconOpt.id;
                            return (
                              <button
                                key={iconOpt.id}
                                type="button"
                                onClick={() => updateSelectedRole({ icon: iconOpt.id })}
                                className={`min-h-[40px] sm:min-h-0 px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? 'bg-white/[0.15] border-white/40 text-white'
                                    : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                                }`}
                              >
                                {iconOpt.id !== 'none' && (
                                  <RoleIconGlyph
                                    icon={iconOpt.id}
                                    color={selectedRole.colorStart}
                                    className="w-3.5 h-3.5 shrink-0"
                                  />
                                )}
                                <span className="truncate">{iconOpt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-3 pt-5 border-t border-white/10">
                        <span className="block text-xs font-semibold text-white/75">
                          Online List Display
                        </span>

                        <label className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg bg-black/30 border border-white/10 cursor-pointer hover:bg-black/40 transition-colors">
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Display role separately on Online List
                            </p>
                            <p className="text-[11px] text-white/50 mt-0.5">
                              Shows this styled role name as a section header above its members.
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={selectedRole.hoist}
                            onChange={(e) =>
                              updateSelectedRole({ hoist: e.target.checked })
                            }
                            className="accent-white shrink-0"
                          />
                        </label>

                        <label className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg bg-black/30 border border-white/10 cursor-pointer hover:bg-black/40 transition-colors">
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Show role label on member row
                            </p>
                            <p className="text-[11px] text-white/50 mt-0.5">
                              Keeps display names white and adds a colored role tag next to members.
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={selectedRole.showTag}
                            onChange={(e) =>
                              updateSelectedRole({ showTag: e.target.checked })
                            }
                            className="accent-white shrink-0"
                          />
                        </label>

                        <label className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg bg-black/30 border border-white/10 cursor-pointer hover:bg-black/40 transition-colors">
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Auto-assign on join
                            </p>
                            <p className="text-[11px] text-white/50 mt-0.5">
                              Automatically gives this role to new members as soon as they join this server.
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedRole.autoAssignOnJoin)}
                            onChange={(e) =>
                              updateSelectedRole({ autoAssignOnJoin: e.target.checked })
                            }
                            className="accent-white shrink-0"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {activeSection === 'style' && (
                    <div
                      className={`space-y-6 ${
                        selectedRoleLocked ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      {/* Color Mode & Pickers */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-white/75">
                            Color Fill
                          </span>
                          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
                            {(['solid', 'gradient'] as const).map((mode) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => updateSelectedRole({ fillMode: mode })}
                                className={`px-3 py-1 rounded text-xs font-semibold capitalize cursor-pointer transition-colors whitespace-nowrap ${
                                  selectedRole.fillMode === mode
                                    ? 'bg-white/[0.16] text-white'
                                    : 'text-white/55 hover:text-white'
                                }`}
                              >
                                {mode}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <CustomColorPicker
                            label={
                              selectedRole.fillMode === 'gradient'
                                ? 'Start Color'
                                : 'Role Name Color'
                            }
                            value={selectedRole.colorStart}
                            onChange={(color) =>
                              updateSelectedRole({ colorStart: color })
                            }
                          />
                          {selectedRole.fillMode === 'gradient' && (
                            <CustomColorPicker
                              label="End Color"
                              value={selectedRole.colorEnd}
                              onChange={(color) =>
                                updateSelectedRole({ colorEnd: color })
                              }
                            />
                          )}
                        </div>

                        {selectedRole.fillMode === 'gradient' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                            <CustomSlider
                              label="Gradient Angle"
                              value={selectedRole.gradientAngle}
                              min={0}
                              max={360}
                              step={5}
                              unit="°"
                              onChange={(val) =>
                                updateSelectedRole({ gradientAngle: val })
                              }
                            />
                            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                              <span className="text-xs font-medium text-white/85">
                                Animated Shimmer
                              </span>
                              <input
                                type="checkbox"
                                checked={selectedRole.animated}
                                onChange={(e) =>
                                  updateSelectedRole({ animated: e.target.checked })
                                }
                                className="accent-white"
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Glow Effects */}
                      <div className="space-y-4 pt-5 border-t border-white/10">
                        <span className="block text-xs font-semibold text-white/75">
                          Glow Effect
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                            <span className="text-xs font-medium text-white/85">
                              Outer Glow
                            </span>
                            <input
                              type="checkbox"
                              checked={selectedRole.glowEnabled}
                              onChange={(e) =>
                                updateSelectedRole({ glowEnabled: e.target.checked })
                              }
                              className="accent-white"
                            />
                          </label>

                          {selectedRole.glowEnabled && (
                            <CustomColorPicker
                              label="Glow Color"
                              value={selectedRole.glowColor}
                              onChange={(color) =>
                                updateSelectedRole({ glowColor: color })
                              }
                            />
                          )}
                        </div>

                        {selectedRole.glowEnabled && (
                          <CustomSlider
                            label="Glow Intensity"
                            value={selectedRole.glowIntensity}
                            min={2}
                            max={24}
                            step={1}
                            unit="px"
                            onChange={(val) =>
                              updateSelectedRole({ glowIntensity: val })
                            }
                          />
                        )}
                      </div>

                      {/* Typography */}
                      <div className="space-y-4 pt-5 border-t border-white/10">
                        <span className="block text-xs font-semibold text-white/75">
                          Typography
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="role-font-select"
                              className="block text-xs font-medium text-white/65"
                            >
                              Role Name Font
                            </label>
                            <select
                              id="role-font-select"
                              value={selectedRole.font}
                              onChange={(e) =>
                                updateSelectedRole({ font: e.target.value })
                              }
                              className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45"
                            >
                              {SERVER_FONTS.map((f) => (
                                <option key={f.id} value={f.id} className="bg-[#111111]">
                                  {f.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <span className="block text-xs font-medium text-white/65">
                              Letter Case
                            </span>
                            <div className="flex gap-1.5">
                              {(
                                [
                                  { id: 'uppercase', label: 'UPPER' },
                                  { id: 'none', label: 'Normal' },
                                  { id: 'capitalize', label: 'Title' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    updateSelectedRole({ textTransform: opt.id })
                                  }
                                  className={`flex-1 h-11 sm:h-9 rounded-lg border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                                    (selectedRole.textTransform || 'uppercase') === opt.id
                                      ? 'bg-white/[0.15] border-white/35 text-white'
                                      : 'bg-black/30 border-white/10 text-white/55 hover:text-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <CustomSlider
                          label="Letter Spacing"
                          value={selectedRole.letterSpacing ?? 0}
                          min={-1}
                          max={6}
                          step={0.5}
                          unit="px"
                          onChange={(val) =>
                            updateSelectedRole({ letterSpacing: val })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {activeSection === 'permissions' && (
                    <div
                      className={`space-y-4 ${
                        selectedRoleLocked ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                        <p className="text-xs text-white/60 tabular-nums">
                          {enabledPermissionCount} of {ROLE_PERMISSION_ITEMS.length} permissions enabled
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={selectedRoleLocked}
                            onClick={() => setAllPermissions(false)}
                            className="h-9 sm:h-7 px-3 rounded-md text-xs font-medium text-white/60 hover:text-white hover:bg-white/[0.08] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Clear All
                          </button>
                          <button
                            type="button"
                            disabled={selectedRoleLocked}
                            onClick={() => setAllPermissions(true)}
                            className="h-9 sm:h-7 px-3 rounded-md text-xs font-medium text-white/80 bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Enable All
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={permSearch}
                            onChange={(e) => setPermSearch(e.target.value)}
                            placeholder="Search permissions (e.g. temp channels, soundboard, bots, ban)..."
                            className="w-full h-9 pl-8 pr-3 rounded-lg discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'basic', label: 'Chat & Media' },
                              { id: 'voice', label: 'Voice' },
                              { id: 'moderation', label: 'Moderation' },
                              { id: 'admin', label: 'Admin' },
                            ] as const
                          ).map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setPermCategoryFilter(cat.id)}
                              className={`h-7 px-2.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                permCategoryFilter === cat.id
                                  ? 'bg-white/[0.16] border-white/35 text-white'
                                  : 'bg-black/30 border-white/10 text-white/55 hover:text-white'
                              }`}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-5">
                        {(
                          [
                            { id: 'basic', title: 'Basic Messaging, Media & Interactive Permissions' },
                            { id: 'voice', title: 'Voice, Soundboard & Streaming Permissions' },
                            { id: 'moderation', title: 'Moderation, Temp Channels & Bypass Permissions' },
                            { id: 'admin', title: 'Server, Bots, Emojis & Role Management' },
                          ] as const
                        )
                          .filter((group) => permCategoryFilter === 'all' || permCategoryFilter === group.id)
                          .map((group) => {
                            const q = permSearch.trim().toLowerCase();
                            const groupItems = ROLE_PERMISSION_ITEMS.filter(
                              (p) =>
                                p.category === group.id &&
                                (!q ||
                                  p.label.toLowerCase().includes(q) ||
                                  p.description.toLowerCase().includes(q) ||
                                  p.key.toLowerCase().includes(q)),
                            );
                            if (groupItems.length === 0) return null;
                            return (
                              <div key={group.id} className="space-y-2">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-white/50 px-1">
                                  {group.title} ({groupItems.length})
                                </p>
                                <div className="space-y-2">
                                  {groupItems.map((perm) => {
                                    const enabled = Boolean(
                                      selectedRole.permissions[perm.key],
                                    );
                                    const permLocked =
                                      selectedRoleLocked ||
                                      (!isOwner &&
                                        (perm.key === 'administrator' ||
                                          !actorPerms[perm.key]));
                                    return (
                                      <button
                                        key={perm.key}
                                        type="button"
                                        role="switch"
                                        aria-checked={enabled}
                                        disabled={permLocked}
                                        onClick={() => togglePermission(perm.key)}
                                        className={`w-full px-3.5 py-3 rounded-lg bg-black/30 border border-white/10 flex items-center justify-between gap-4 text-left transition-colors ${
                                          permLocked
                                            ? 'opacity-50 cursor-not-allowed'
                                            : 'hover:bg-black/45 cursor-pointer'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                                            <span>{perm.label}</span>
                                            {permLocked && !selectedRoleLocked && (
                                              <Lock className="w-3 h-3 text-white/45 shrink-0" />
                                            )}
                                          </p>
                                          <p className="text-[11px] text-white/50 leading-snug mt-0.5">
                                            {perm.description}
                                          </p>
                                        </div>
                                        <span
                                          className={`relative w-10 h-6 rounded-full transition-colors shrink-0 border ${
                                            enabled
                                              ? 'bg-white border-white'
                                              : 'bg-white/10 border-white/15'
                                          }`}
                                        >
                                          <span
                                            className={`block w-4 h-4 mt-0.5 rounded-full shadow transition-transform ${
                                              enabled ? 'translate-x-5 bg-black' : 'translate-x-1 bg-white/80'
                                            }`}
                                          />
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {activeSection === 'members' && (
                    <div className="space-y-4">
                      <div className="relative">
                        <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          placeholder="Search members by name..."
                          className="w-full h-11 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                        />
                      </div>

                      {filteredMembers.length === 0 ? (
                        <div className="py-8 text-center text-xs text-white/45">
                          No matching members found.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                          {filteredMembers.map((member) => {
                            const assigned = (memberRoles[member.id] || []).includes(
                              selectedRole.id,
                            );
                            const canModifyThisMember =
                              !selectedRoleLocked &&
                              (isOwner ||
                                canActOnMemberHierarchy(
                                  currentUser,
                                  server,
                                  member.id,
                                  member,
                                ));
                            return (
                              <button
                                key={member.id}
                                type="button"
                                disabled={!canModifyThisMember}
                                onClick={() =>
                                  toggleMemberRoleAssignment(member, selectedRole.id)
                                }
                                className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-left transition-colors ${
                                  !canModifyThisMember
                                    ? 'bg-black/20 border-white/[0.05] opacity-55 cursor-not-allowed'
                                    : assigned
                                      ? 'bg-white/[0.1] border-white/25 cursor-pointer'
                                      : 'bg-black/25 border-white/[0.06] hover:bg-white/[0.05] cursor-pointer'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <AvatarMedia
                                    avatarUrl={member.avatarUrl}
                                    avatarColor={member.avatarColor}
                                    avatarCrop={member.avatarCrop}
                                    sizeClass="w-8 h-8"
                                    logoClass="w-5 h-5"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-white truncate">
                                      {member.displayName || member.username}
                                    </p>
                                    <p className="text-[11px] text-white/45 truncate">
                                      @{member.username}
                                    </p>
                                  </div>
                                </div>

                                <span
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 whitespace-nowrap inline-flex items-center gap-1"
                                  style={
                                    assigned
                                      ? {
                                          color: '#ffffff',
                                          backgroundColor: hexToRgba(
                                            selectedRole.colorStart || accentColor,
                                            0.35,
                                          ),
                                          border: `1px solid ${hexToRgba(
                                            selectedRole.colorStart || accentColor,
                                            0.6,
                                          )}`,
                                        }
                                      : {
                                          color: 'rgba(255,255,255,0.55)',
                                          backgroundColor: 'rgba(255,255,255,0.06)',
                                          border: '1px solid rgba(255,255,255,0.1)',
                                        }
                                  }
                                >
                                  {!canModifyThisMember && <Lock className="w-3 h-3" />}
                                  <span>{assigned ? 'Assigned' : 'Assign'}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Sticky Live Online Member List Preview */}
              <div className="xl:sticky xl:top-6 rounded-xl mac-glass-subtle overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/65">
                    Online List Preview
                  </span>
                  <span className="text-[11px] text-white/40">
                    {selectedRole.hoist ? 'Separate Group' : 'Inline'}
                  </span>
                </div>

                <div className="p-3.5 space-y-4">
                  <div className="space-y-1.5">
                    {/* Role Header on Online List */}
                    <div className="px-2 flex items-center gap-1.5 min-w-0">
                      <RoleIconGlyph
                        icon={selectedRole.icon}
                        color={selectedRole.colorStart}
                        className="w-3.5 h-3.5"
                      />
                      <span
                        className={`text-[11px] font-bold tracking-wider truncate ${previewPresentation.className}`}
                        style={previewPresentation.style}
                      >
                        {selectedRole.name || 'Role'}
                      </span>
                      <span className="text-[11px] font-bold text-white/45 tabular-nums shrink-0">
                        — 2
                      </span>
                    </div>

                    {/* Sample Member Rows (Display Name stays white) */}
                    {[
                      {
                        name: currentUser.displayName || currentUser.username,
                      },
                      {
                        name: 'Alex',
                      },
                    ].map((sample, i) => (
                      <div
                        key={i}
                        className="px-2 py-1.5 rounded-md bg-white/[0.04] flex items-center gap-2.5"
                      >
                        <div className="relative shrink-0">
                          <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold text-white">
                            {sample.name[0]?.toUpperCase() || 'U'}
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-medium text-white/90 truncate">
                              {sample.name}
                            </span>
                            {selectedRole.showTag && (
                              <span
                                className={`text-[10px] font-bold shrink-0 ${previewPresentation.className}`}
                                style={previewPresentation.style}
                              >
                                {selectedRole.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="px-2 text-[11px] text-white/45 leading-relaxed border-t border-white/[0.06] pt-3">
                    Member display names stay clean white while the role header name uses your custom color, gradient, and glow.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
