import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  buildRoleNamePresentation,
  createDefaultRole,
  ROLE_ICONS,
  ROLE_PERMISSION_ITEMS,
  type ServerRole,
  type ServerRolePermissions,
} from '../lib/roles';
import { hexToRgba, SERVER_FONTS } from '../lib/serverStyles';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import { AvatarMedia } from './ProfileMedia';
import { RoleIconGlyph, StatusDot } from './StatusIndicator';

interface RolesSettingsTabProps {
  roles: ServerRole[];
  memberRoles: Record<string, string[]>;
  members: UserProfile[];
  currentUser: UserProfile;
  accentColor: string;
  onChangeRoles: (nextRoles: ServerRole[], nextMemberRoles?: Record<string, string[]>) => void;
}

export function RolesSettingsTab({
  roles,
  memberRoles,
  members,
  currentUser,
  accentColor,
  onChangeRoles,
}: RolesSettingsTabProps) {
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(
    () => roles[0]?.id ?? null,
  );
  const [subTab, setSubTab] = useState<'customize' | 'members'>('customize');
  const [memberSearch, setMemberSearch] = useState('');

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
    setSubTab('customize');
  }

  function handleDuplicateRole(role: ServerRole) {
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
    const copy = [...roles];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    onChangeRoles(copy.map((r, i) => ({ ...r, position: i })));
  }

  function updateSelectedRole(patch: Partial<ServerRole>) {
    if (!selectedRole) return;
    const nextRoles = roles.map((r) =>
      r.id === selectedRole.id ? { ...r, ...patch } : r,
    );
    onChangeRoles(nextRoles);
  }

  function togglePermission(key: keyof ServerRolePermissions) {
    if (!selectedRole) return;
    updateSelectedRole({
      permissions: {
        ...selectedRole.permissions,
        [key]: !selectedRole.permissions[key],
      },
    });
  }

  function toggleMemberRoleAssignment(userId: string, roleId: string) {
    const existing = memberRoles[userId] || [];
    const has = existing.includes(roleId);
    const nextList = has
      ? existing.filter((id) => id !== roleId)
      : [...existing, roleId];
    const nextMemberRoles = { ...memberRoles };
    if (nextList.length > 0) {
      nextMemberRoles[userId] = nextList;
    } else {
      delete nextMemberRoles[userId];
    }
    onChangeRoles(roles, nextMemberRoles);
  }

  const previewPresentation = selectedRole
    ? buildRoleNamePresentation(selectedRole)
    : null;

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
            Create custom roles, style role header colors for the Online Member List, and manage permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateRole}
          className="mac-glass-button glass-sheen-layer px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Role</span>
        </button>
      </div>

      {roles.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-black/30 p-10 text-center space-y-3">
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
            className="mac-glass-button glass-sheen-layer px-4 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Role</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_290px] gap-6 items-start">
          {/* Left Column: Role Picker + Selected Role Editor */}
          <div className="space-y-5 min-w-0">
            {/* Role Hierarchy List */}
            <div className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-1.5">
              <div className="px-1.5 pb-1 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/45">
                  Role Hierarchy ({roles.length})
                </span>
                <span className="text-[11px] text-white/40">
                  Top role leads the Online List
                </span>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                {roles.map((role, index) => {
                  const isActive = role.id === selectedRole?.id;
                  const pres = buildRoleNamePresentation(role);
                  const count = getRoleMemberCount(role.id);
                  return (
                    <div
                      key={role.id}
                      onClick={() => setSelectedRoleId(role.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedRoleId(role.id);
                      }}
                      className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/[0.11] border-white/25'
                          : 'bg-black/20 border-transparent hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: role.colorStart }}
                        />
                        <RoleIconGlyph
                          icon={role.icon}
                          color={role.colorStart}
                          className="w-3.5 h-3.5"
                        />
                        <span
                          className={`text-xs font-bold truncate ${pres.className}`}
                          style={pres.style}
                        >
                          {role.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] text-white/45 tabular-nums mr-1.5">
                          {count} {count === 1 ? 'member' : 'members'}
                        </span>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveRole(role.id, -1);
                          }}
                          title="Move Up"
                          className="p-1 rounded text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === roles.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveRole(role.id, 1);
                          }}
                          title="Move Down"
                          className="p-1 rounded text-white/45 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateRole(role);
                          }}
                          title="Duplicate Role"
                          className="p-1 rounded text-white/45 hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRole(role.id);
                          }}
                          title="Delete Role"
                          className="p-1 rounded text-white/45 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedRole && (
              <div className="rounded-xl border border-white/10 bg-black/25 p-5 space-y-6">
                {/* Sub-tabs: Customize Role vs Manage Members */}
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setSubTab('customize')}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        subTab === 'customize'
                          ? 'bg-white/[0.15] text-white'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      Customize &amp; Permissions
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('members')}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        subTab === 'members'
                          ? 'bg-white/[0.15] text-white'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span className="tabular-nums">
                        Members ({getRoleMemberCount(selectedRole.id)})
                      </span>
                    </button>
                  </div>
                </div>

                {subTab === 'customize' ? (
                  <div className="space-y-6">
                    {/* Role Name + Icon */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="role-name-input"
                          className="block text-[11px] font-bold uppercase tracking-wider text-white/65"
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
                          className="w-full h-9 px-3 rounded-lg bg-black/45 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="role-font-select"
                          className="block text-[11px] font-bold uppercase tracking-wider text-white/65"
                        >
                          Role Name Font
                        </label>
                        <select
                          id="role-font-select"
                          value={selectedRole.font}
                          onChange={(e) =>
                            updateSelectedRole({ font: e.target.value })
                          }
                          className="w-full h-9 px-3 rounded-lg bg-black/45 border border-white/15 text-sm text-white focus:outline-none focus:border-white/45"
                        >
                          {SERVER_FONTS.map((f) => (
                            <option key={f.id} value={f.id} className="bg-[#121212]">
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Role Icon Picker */}
                    <div className="space-y-2">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Role Icon
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ROLE_ICONS.map((iconOpt) => {
                          const active = selectedRole.icon === iconOpt.id;
                          return (
                            <button
                              key={iconOpt.id}
                              type="button"
                              onClick={() => updateSelectedRole({ icon: iconOpt.id })}
                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                                active
                                  ? 'bg-white/[0.15] border-white/40 text-white'
                                  : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                              }`}
                            >
                              {iconOpt.id !== 'none' && (
                                <RoleIconGlyph
                                  icon={iconOpt.id}
                                  color={selectedRole.colorStart}
                                  className="w-3.5 h-3.5"
                                />
                              )}
                              <span>{iconOpt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Role Name Color & Gradient */}
                    <div className="space-y-4 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
                          Role Name Color &amp; Style
                        </span>
                        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
                          {(['solid', 'gradient'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => updateSelectedRole({ fillMode: mode })}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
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
                          <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                            <span className="text-xs font-medium text-white/85">
                              Animated Shimmer
                            </span>
                            <input
                              type="checkbox"
                              checked={selectedRole.animated}
                              onChange={(e) =>
                                updateSelectedRole({ animated: e.target.checked })
                              }
                              className="accent-emerald-400"
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                        <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                          <span className="text-xs font-medium text-white/85">
                            Outer Glow
                          </span>
                          <input
                            type="checkbox"
                            checked={selectedRole.glowEnabled}
                            onChange={(e) =>
                              updateSelectedRole({ glowEnabled: e.target.checked })
                            }
                            className="accent-emerald-400"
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

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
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
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                            Letter Case
                          </span>
                          <div className="flex gap-1">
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
                                className={`flex-1 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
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
                    </div>

                    {/* Display Options */}
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Online List Display
                      </span>
                      <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                        <div>
                          <p className="text-xs font-semibold text-white">
                            Display role separately on Online List
                          </p>
                          <p className="text-[11px] text-white/50">
                            Shows this styled role name as a section header above its members.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedRole.hoist}
                          onChange={(e) =>
                            updateSelectedRole({ hoist: e.target.checked })
                          }
                          className="accent-emerald-400 shrink-0"
                        />
                      </label>

                      <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                        <div>
                          <p className="text-xs font-semibold text-white">
                            Show role label on member row
                          </p>
                          <p className="text-[11px] text-white/50">
                            Keeps display names white and adds a colored role tag next to members.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedRole.showTag}
                          onChange={(e) =>
                            updateSelectedRole({ showTag: e.target.checked })
                          }
                          className="accent-emerald-400 shrink-0"
                        />
                      </label>
                    </div>

                    {/* Permissions */}
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Role Permissions
                      </span>
                      <div className="space-y-2">
                        {ROLE_PERMISSION_ITEMS.map((perm) => {
                          const enabled = Boolean(selectedRole.permissions[perm.key]);
                          return (
                            <button
                              key={perm.key}
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              onClick={() => togglePermission(perm.key)}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-black/30 hover:bg-black/45 border border-white/10 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-white">
                                  {perm.label}
                                </p>
                                <p className="text-[11px] text-white/50 leading-snug">
                                  {perm.description}
                                </p>
                              </div>
                              <span
                                className={`relative w-10 h-6 rounded-full transition-colors shrink-0 border ${
                                  enabled
                                    ? 'bg-emerald-500/80 border-emerald-300/50'
                                    : 'bg-white/10 border-white/15'
                                }`}
                              >
                                <span
                                  className={`block w-4 h-4 mt-0.5 rounded-full bg-white shadow transition-transform ${
                                    enabled ? 'translate-x-5' : 'translate-x-1'
                                  }`}
                                />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Members Assignment Panel */
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search members by name..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-black/45 border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                      />
                    </div>

                    <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                      {filteredMembers.map((member) => {
                        const assigned = (memberRoles[member.id] || []).includes(
                          selectedRole.id,
                        );
                        return (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() =>
                              toggleMemberRoleAssignment(member.id, selectedRole.id)
                            }
                            className={`w-full px-3 py-2 rounded-lg border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                              assigned
                                ? 'bg-white/[0.1] border-white/25'
                                : 'bg-black/25 border-white/[0.06] hover:bg-white/[0.05]'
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
                              className="px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 whitespace-nowrap"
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
                              {assigned ? 'Assigned' : 'Assign'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Sticky Live Online Member List Preview */}
          {selectedRole && previewPresentation && (
            <div className="xl:sticky xl:top-6 rounded-xl border border-white/12 bg-[#111214]/95 overflow-hidden shadow-2xl">
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Online List Preview
                </span>
                <span className="text-[11px] text-white/40">Live</span>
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
                      status: 'online' as const,
                      custom: currentUser.customStatus || 'Working on Talky',
                    },
                    {
                      name: 'Alex',
                      status: 'idle' as const,
                      custom: '',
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
                        <StatusDot
                          status={sample.status}
                          size="sm"
                          ringColor="#111214"
                          className="absolute -bottom-0.5 -right-0.5"
                        />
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
                        {sample.custom && (
                          <p className="text-[11px] text-white/45 truncate">
                            {sample.custom}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="px-2 text-[11px] text-white/45 leading-relaxed border-t border-white/[0.06] pt-3">
                  Member display names stay clean white while the role header name uses your custom color, gradient, and glow.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
