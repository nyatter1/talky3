import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Compass,
  Crown,
  Lock,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  updateUserStatus,
  type UserProfile,
  type UserStatusMode,
} from '../lib/storage';
import {
  DEFAULT_SERVER_ID,
  isServerOwner,
  leaveServer,
  saveServerItems,
  subscribeToGlobalServers,
  syncUserPresence,
  updateMemberRoles,
  type GlobalServerEntry,
  type PresenceRecord,
  type ServerProfile,
} from '../lib/servers';
import {
  buildRoleNamePresentation,
  canAssignRoles,
  canManageChannels,
  canManageServer,
  getMemberHoistedRole,
  getMemberRoles,
  type ServerRole,
} from '../lib/roles';
import {
  buildChannelTextPresentation,
  buildServerNameTextPresentation,
  hexToRgba,
  type ServerChannelItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { AvatarMedia } from './ProfileMedia';
import { ProfileCard } from './ProfileCard';
import {
  getEffectiveStatus,
  RoleIconGlyph,
  STATUS_OPTIONS,
  StatusDot,
} from './StatusIndicator';
import {
  ChannelRowView,
  DividerRowView,
  duplicateSidebarItemInList,
  renderChannelGlyph,
  reorderSidebarItems,
  type DropPosition,
} from './ServerSidebarItemView';
import { ChannelDividerModal } from './ChannelDividerModal';
import { ChannelChatView } from './ChannelChatView';
import { CreateServerModal } from './CreateServerModal';
import {
  GlobalServerDirectory,
  type DirectoryFilter,
} from './GlobalServerDirectory';

interface AppShellPageProps {
  user: UserProfile;
  servers: ServerProfile[];
  server: ServerProfile;
  members: UserProfile[];
  presence: Record<string, PresenceRecord>;
  activeChannelId?: string | null;
  onSelectChannel?: (channelId: string | null) => void;
  onSelectServer: (serverId: string) => void;
  onServerCreated: (server: ServerProfile) => void;
  onUserUpdated?: (updated: UserProfile) => void;
  onOpenSettings: () => void;
  onOpenServerSettings: () => void;
}

type ActiveSpace = 'server' | 'dms' | 'discover';

export function AppShellPage({
  user,
  servers,
  server,
  members,
  presence,
  activeChannelId: controlledChannelId,
  onSelectChannel,
  onSelectServer,
  onServerCreated,
  onUserUpdated,
  onOpenSettings,
  onOpenServerSettings,
}: AppShellPageProps) {
  const [activeSpace, setActiveSpace] = useState<ActiveSpace>('server');
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>('all');
  const [globalServers, setGlobalServers] = useState<GlobalServerEntry[]>([]);
  const [leavingServer, setLeavingServer] = useState(false);
  const [showMembers, setShowMembers] = useState(true);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [statusDraftText, setStatusDraftText] = useState(user.customStatus || '');
  const [savingStatus, setSavingStatus] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [userBarHovered, setUserBarHovered] = useState(false);
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [internalChannelId, setInternalChannelId] = useState<string | null>(null);
  const activeChannelId =
    controlledChannelId !== undefined ? controlledChannelId : internalChannelId;
  const setActiveChannelId = (channelId: string | null) => {
    if (onSelectChannel) {
      onSelectChannel(channelId);
    } else {
      setInternalChannelId(channelId);
    }
  };
  const [collapsedDividerIds, setCollapsedDividerIds] = useState<Record<string, boolean>>(
    {},
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<{
    id: string;
    position: DropPosition;
  } | null>(null);
  const [itemModal, setItemModal] = useState<{
    mode: 'channel' | 'divider';
    item: ServerSidebarItem | null;
  } | null>(null);

  const serverMenuRef = useRef<HTMLDivElement>(null);
  const statusMenuRef = useRef<HTMLDivElement>(null);
  const popoutRef = useRef<HTMLDivElement>(null);

  const owner = isServerOwner(user, server);
  const canEditServer = canManageServer(user, server);
  const canEditChannels = canManageChannels(user, server);
  const canEditMemberRoles = canAssignRoles(user, server);
  const decoration = getAvatarDecorationById(user.avatarDecorationId);
  const decorationAsset = decoration?.items?.[0]?.asset ?? null;

  const channels = useMemo(
    () =>
      server.items.filter((it): it is ServerChannelItem => it.type === 'channel'),
    [server.items],
  );

  useEffect(() => {
    if (channels.length === 0) {
      if (activeChannelId !== null) setActiveChannelId(null);
      return;
    }
    if (!activeChannelId || !channels.some((c) => c.id === activeChannelId)) {
      setActiveChannelId(channels[0].id);
    }
  }, [channels, activeChannelId]);

  useEffect(() => {
    setSelectedMemberId(null);
    setServerMenuOpen(false);
  }, [server.id]);

  useEffect(() => {
    if (!user?.id) return;
    return subscribeToGlobalServers(user, setGlobalServers);
  }, [user?.id, user?.email]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? null,
    [channels, activeChannelId],
  );

  useEffect(() => {
    setStatusDraftText(user.customStatus || '');
  }, [user.customStatus]);

  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      if (
        serverMenuOpen &&
        serverMenuRef.current &&
        !serverMenuRef.current.contains(e.target as Node)
      ) {
        setServerMenuOpen(false);
      }
      if (
        statusMenuOpen &&
        statusMenuRef.current &&
        !statusMenuRef.current.contains(e.target as Node)
      ) {
        setStatusMenuOpen(false);
      }
      if (
        selectedMemberId &&
        popoutRef.current &&
        !popoutRef.current.contains(e.target as Node)
      ) {
        const targetEl = e.target as HTMLElement | null;
        if (!targetEl?.closest('[data-member-row="true"]')) {
          setSelectedMemberId(null);
        }
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setServerMenuOpen(false);
        setStatusMenuOpen(false);
        setSelectedMemberId(null);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [serverMenuOpen, statusMenuOpen, selectedMemberId]);

  const { onlineMembers, offlineMembers, roleGroups, ungroupedOnline } = useMemo(() => {
    const allMembers = members.some((m) => m.id === user.id)
      ? members
      : [user, ...members];
    const online: UserProfile[] = [];
    const offline: UserProfile[] = [];

    for (const member of allMembers) {
      const p = presence[member.id];
      const memberStatus = p?.status || member.status || 'online';
      const isOnline =
        memberStatus !== 'invisible' &&
        (p?.online === true || (member.id === user.id && p === undefined));
      if (isOnline) {
        online.push(member);
      } else {
        offline.push(member);
      }
    }

    const groupsMap = new Map<string, { role: ServerRole; members: UserProfile[] }>();
    for (const role of server.roles || []) {
      if (role.hoist) {
        groupsMap.set(role.id, { role, members: [] });
      }
    }

    const ungrouped: UserProfile[] = [];
    for (const m of online) {
      const hoisted = getMemberHoistedRole(server, m.id);
      if (hoisted && groupsMap.has(hoisted.id)) {
        groupsMap.get(hoisted.id)!.members.push(m);
      } else {
        ungrouped.push(m);
      }
    }

    const groups = Array.from(groupsMap.values()).filter((g) => g.members.length > 0);

    return {
      onlineMembers: online,
      offlineMembers: offline,
      roleGroups: groups,
      ungroupedOnline: ungrouped,
    };
  }, [members, presence, user, server]);

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    if (selectedMemberId === user.id) return user;
    return members.find((m) => m.id === selectedMemberId) ?? null;
  }, [selectedMemberId, members, user]);

  const serverNamePresentation = buildServerNameTextPresentation(server.nameStyle);
  const theme = server.theme;
  const bannerHeightClass =
    theme.bannerHeight === 'compact'
      ? 'h-[100px]'
      : theme.bannerHeight === 'tall'
        ? 'h-[180px]'
        : 'h-[135px]';

  async function handleSaveSingleItem(savedItem: ServerSidebarItem) {
    const exists = server.items.some((it) => it.id === savedItem.id);
    const nextItems = exists
      ? server.items.map((it) => (it.id === savedItem.id ? savedItem : it))
      : [...server.items, { ...savedItem, order: server.items.length }];
    await saveServerItems(user, server, nextItems);
    if (savedItem.type === 'channel') {
      setActiveChannelId(savedItem.id);
    }
    setItemModal(null);
  }

  async function handleDeleteItem(itemId: string) {
    const next = server.items.filter((it) => it.id !== itemId);
    await saveServerItems(user, server, next);
  }

  async function handleDuplicateItem(itemId: string) {
    const { nextItems, duplicated } = duplicateSidebarItemInList(server.items, itemId);
    if (!duplicated) return;
    await saveServerItems(user, server, nextItems);
    if (duplicated.type === 'channel') {
      setActiveChannelId(duplicated.id);
    }
  }

  async function handleLeaveActiveServer() {
    if (leavingServer || owner || server.id === DEFAULT_SERVER_ID) return;
    setLeavingServer(true);
    const res = await leaveServer(user, server);
    setLeavingServer(false);
    setServerMenuOpen(false);
    if (res.ok) {
      onSelectServer(DEFAULT_SERVER_ID);
    }
  }

  async function handleStatusSave(nextMode: UserStatusMode, nextCustom: string) {
    if (savingStatus) return;
    setSavingStatus(true);
    const res = await updateUserStatus(user, nextMode, nextCustom);
    await syncUserPresence(user.id, nextMode, nextCustom);
    setSavingStatus(false);
    if (res.ok && res.user) {
      onUserUpdated?.(res.user);
    }
  }

  async function handleToggleSelectedMemberRole(targetUserId: string, roleId: string) {
    if (!canEditMemberRoles) return;
    const current = server.memberRoles?.[targetUserId] || [];
    const nextIds = current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];
    await updateMemberRoles(user, server, targetUserId, nextIds);
  }

  function handleItemDragStart(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!canEditChannels) return;
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }

  function handleItemDragOver(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!canEditChannels || !draggingId || draggingId === id) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const position: DropPosition =
      e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
    setDragOver((prev) =>
      prev && prev.id === id && prev.position === position ? prev : { id, position },
    );
  }

  function handleItemDragLeave(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOver((prev) => (prev?.id === id ? null : prev));
    }
  }

  async function handleItemDrop(e: React.DragEvent<HTMLDivElement>, targetId: string) {
    e.preventDefault();
    if (!canEditChannels) return;
    const sourceId = draggingId || e.dataTransfer.getData('text/plain');
    const rect = e.currentTarget.getBoundingClientRect();
    const fallbackPosition: DropPosition =
      e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
    const position = dragOver?.id === targetId ? dragOver.position : fallbackPosition;

    setDraggingId(null);
    setDragOver(null);

    if (!sourceId || sourceId === targetId) return;
    const nextItems = reorderSidebarItems(server.items, sourceId, targetId, position);
    if (nextItems === server.items) return;

    const targetItem = server.items.find((it) => it.id === targetId);
    if (targetItem?.type === 'divider' && position === 'after') {
      setCollapsedDividerIds((prev) => ({ ...prev, [targetId]: false }));
    }

    await saveServerItems(user, server, nextItems);
  }

  function handleItemDragEnd() {
    setDraggingId(null);
    setDragOver(null);
  }

  // Count channels belonging to each divider section
  const dividerHiddenCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let currentDividerId: string | null = null;

    for (const item of server.items) {
      if (item.type === 'divider') {
        currentDividerId = item.id;
        counts[currentDividerId] = 0;
      } else if (currentDividerId) {
        counts[currentDividerId] = (counts[currentDividerId] || 0) + 1;
      }
    }

    return counts;
  }, [server.items]);

  // Compute visible items taking collapsible dividers into account
  const renderedSidebarItems = useMemo(() => {
    const output: ServerSidebarItem[] = [];
    let currentDividerCollapsed = false;

    for (const item of server.items) {
      if (item.type === 'divider') {
        currentDividerCollapsed = Boolean(collapsedDividerIds[item.id]);
        output.push(item);
      } else if (!currentDividerCollapsed) {
        output.push(item);
      }
    }

    return output;
  }, [server.items, collapsedDividerIds]);

  return (
    <div className="h-screen w-screen overflow-hidden flex select-none bg-[#080808]/90 backdrop-blur-2xl">
      {/* Far-left classic Discord 72px rail */}
      <nav
        aria-label="Servers and Direct Messages"
        className="w-[72px] shrink-0 h-full bg-[#0d0d0d]/90 backdrop-blur-2xl border-r border-white/[0.08] flex flex-col items-center pt-3 gap-2"
      >
        {/* Direct Messages button */}
        <div className="relative w-full flex items-center justify-center group">
          <span
            aria-hidden="true"
            className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
              activeSpace === 'dms'
                ? 'h-10 opacity-100'
                : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
            }`}
          />
          <button
            type="button"
            onClick={() => {
              setActiveSpace('dms');
              setSelectedMemberId(null);
              setServerMenuOpen(false);
            }}
            title="Direct Messages"
            aria-label="Direct Messages"
            className={`w-12 h-12 flex items-center justify-center transition-all duration-150 cursor-pointer ${
              activeSpace === 'dms'
                ? 'rounded-[16px] bg-white/[0.16] border border-white/[0.24] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                : 'rounded-[24px] hover:rounded-[16px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1]'
            }`}
          >
            <img
              src="/logo.png"
              alt="Direct Messages"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
          </button>
        </div>

        {/* Classic Discord horizontal separator + online count */}
        <div className="w-8 h-[2px] bg-white/[0.1]" />
        <span className="text-[10px] font-bold tracking-wider uppercase text-white/45 text-center leading-tight">
          {onlineMembers.length} Online
        </span>

        {/* Joined & Personal Servers */}
        <div className="w-full flex-1 overflow-y-auto no-scrollbar flex flex-col items-center gap-2 pb-3">
          {servers.map((srv) => {
            const isActiveSrv = activeSpace === 'server' && srv.id === server.id;
            const initials = srv.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('');

            return (
              <div
                key={srv.id}
                className="relative w-full flex items-center justify-center group shrink-0"
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
                    isActiveSrv
                      ? 'h-10 opacity-100'
                      : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setActiveSpace('server');
                    onSelectServer(srv.id);
                  }}
                  title={srv.name}
                  aria-label={srv.name}
                  style={
                    isActiveSrv
                      ? {
                          borderColor:
                            theme.railStyle === 'ring' || theme.railStyle === 'glow'
                              ? theme.accentColor
                              : undefined,
                          boxShadow:
                            theme.railStyle === 'glow'
                              ? `0 0 16px ${hexToRgba(theme.accentColor, 0.55)}`
                              : undefined,
                        }
                      : undefined
                  }
                  className={`w-12 h-12 overflow-hidden flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    theme.railStyle === 'square'
                      ? 'rounded-xl'
                      : isActiveSrv
                        ? 'rounded-[16px]'
                        : 'rounded-[24px] hover:rounded-[16px]'
                  } ${
                    isActiveSrv
                      ? 'bg-white/[0.16] border border-white/[0.24] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1]'
                  }`}
                >
                  {srv.iconUrl ? (
                    <img
                      src={srv.iconUrl}
                      alt={srv.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none"
                      style={{
                        transform: `translate(${srv.iconCrop.x}%, ${srv.iconCrop.y}%) scale(${srv.iconCrop.scale})`,
                        transformOrigin: 'center center',
                      }}
                    />
                  ) : srv.id === 'talky_hq' ? (
                    <img
                      src="/logo.png"
                      alt={srv.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-8 h-8 object-contain pointer-events-none"
                    />
                  ) : (
                    <span className="text-sm font-bold text-white/90 tracking-tight pointer-events-none">
                      {initials || 'S'}
                    </span>
                  )}
                </button>
              </div>
            );
          })}

          {/* Create Personal Server (+) Button */}
          <div className="relative w-full flex items-center justify-center group shrink-0">
            <button
              type="button"
              onClick={() => setCreateServerOpen(true)}
              title="Add a Server"
              aria-label="Add a Server"
              className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-white/[0.06] hover:bg-emerald-500/20 border border-white/[0.1] hover:border-emerald-400/40 text-emerald-300/90 hover:text-emerald-200 flex items-center justify-center transition-all duration-150 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* Explore Public Servers (Classic Discord Compass Button) */}
          <div className="relative w-full flex items-center justify-center group shrink-0">
            <span
              aria-hidden="true"
              className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
                activeSpace === 'discover'
                  ? 'h-10 opacity-100'
                  : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
              }`}
            />
            <button
              type="button"
              onClick={() => {
                setActiveSpace('discover');
                setSelectedMemberId(null);
                setServerMenuOpen(false);
              }}
              title="Explore Public Servers"
              aria-label="Explore Public Servers"
              className={`w-12 h-12 flex items-center justify-center transition-all duration-150 cursor-pointer ${
                activeSpace === 'discover'
                  ? 'rounded-[16px] bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'rounded-[24px] hover:rounded-[16px] bg-white/[0.06] hover:bg-emerald-500/20 border border-white/[0.1] hover:border-emerald-400/40 text-emerald-300/90 hover:text-emerald-200'
              }`}
            >
              <Compass className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      {/* Classic Discord 240px left sidebar */}
      <aside
        style={{
          backgroundColor:
            activeSpace === 'server'
              ? hexToRgba(theme.sidebarColor, theme.surfaceOpacity)
              : undefined,
        }}
        className="w-[240px] shrink-0 h-full bg-[#131313]/90 backdrop-blur-2xl border-r border-white/[0.08] flex flex-col relative"
      >
        {activeSpace === 'dms' ? (
          <>
            <div className="h-12 shrink-0 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center">
              <span className="text-[15px] font-semibold text-white tracking-tight truncate">
                Direct Messages
              </span>
            </div>
            <div className="flex-1" />
          </>
        ) : activeSpace === 'discover' ? (
          <>
            <div className="h-12 shrink-0 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-[15px] font-semibold text-white tracking-tight truncate">
                Discover
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
              {(
                [
                  {
                    id: 'all' as DirectoryFilter,
                    label: 'All Servers',
                    count: globalServers.length,
                  },
                  {
                    id: 'joined' as DirectoryFilter,
                    label: 'Joined',
                    count: globalServers.filter((e) => e.isMember).length,
                  },
                  {
                    id: 'discover' as DirectoryFilter,
                    label: 'Not Joined',
                    count: globalServers.filter((e) => !e.isMember).length,
                  },
                ]
              ).map((tab) => {
                const active = directoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDirectoryFilter(tab.id)}
                    className={`w-full px-3 py-2 rounded-lg text-[13px] font-medium flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/[0.14] text-white'
                        : 'text-white/65 hover:text-white hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span className="text-[11px] text-white/50 tabular-nums shrink-0">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {/* Classic Discord Server Header + Banner directly under styled Server Name */}
            <div ref={serverMenuRef} className="relative shrink-0">
              {server.bannerUrl ? (
                <div className={`relative w-full ${bannerHeightClass} overflow-hidden`}>
                  <img
                    src={server.bannerUrl}
                    alt={`${server.name} banner`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                    style={{
                      transform: `translate(${server.bannerCrop.x}%, ${server.bannerCrop.y}%) scale(${server.bannerCrop.scale})`,
                      transformOrigin: 'center center',
                      filter: theme.bannerBlur > 0 ? `blur(${theme.bannerBlur}px)` : undefined,
                    }}
                  />
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/70 via-black/30 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#131313] via-[#131313]/45 to-transparent" />
                  <button
                    type="button"
                    onClick={() => setServerMenuOpen((prev) => !prev)}
                    aria-expanded={serverMenuOpen}
                    aria-label="Server options"
                    className="absolute inset-x-0 top-0 h-12 px-4 flex items-center justify-between gap-2 text-left hover:bg-black/25 transition-colors cursor-pointer"
                  >
                    <span
                      className={`text-[15px] font-bold tracking-tight truncate ${serverNamePresentation.className}`}
                      style={serverNamePresentation.style}
                    >
                      {server.name}
                    </span>
                    {serverMenuOpen ? (
                      <X className="w-4 h-4 text-white shrink-0 drop-shadow" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-white shrink-0 drop-shadow" />
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setServerMenuOpen((prev) => !prev)}
                  aria-expanded={serverMenuOpen}
                  aria-label="Server options"
                  className="w-full h-12 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <span
                    className={`text-[15px] font-bold tracking-tight truncate ${serverNamePresentation.className}`}
                    style={serverNamePresentation.style}
                  >
                    {server.name}
                  </span>
                  {serverMenuOpen ? (
                    <X className="w-4 h-4 text-white/90 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-white/80 shrink-0" />
                  )}
                </button>
              )}

              {theme.showDescriptionBanner && server.description.trim() && (
                <div className="px-3.5 py-2 border-b border-white/[0.06] text-[11px] text-white/60 leading-snug bg-black/20">
                  {server.description}
                </div>
              )}

              {/* Solid high-contrast Server Options Dropdown */}
              {serverMenuOpen && (
                <div className="absolute left-2.5 right-2.5 top-[52px] z-50 bg-[#0e0f11]/98 backdrop-blur-2xl rounded-xl p-1.5 border border-white/20 shadow-[0_16px_40px_rgba(0,0,0,0.9)] space-y-1">
                  {canEditServer && (
                    <button
                      type="button"
                      onClick={() => {
                        setServerMenuOpen(false);
                        onOpenServerSettings();
                      }}
                      className="w-full px-3 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-white/[0.05] hover:bg-white/[0.14] flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>Server Settings</span>
                      <Settings className="w-4 h-4 text-white/85" />
                    </button>
                  )}

                  {canEditChannels && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setServerMenuOpen(false);
                          setItemModal({ mode: 'channel', item: null });
                        }}
                        className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/[0.12] flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Create Channel</span>
                        <Plus className="w-4 h-4 text-white/80" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setServerMenuOpen(false);
                          setItemModal({ mode: 'divider', item: null });
                        }}
                        className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/[0.12] flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Create Divider</span>
                        <Sparkles className="w-4 h-4 text-white/80" />
                      </button>
                    </>
                  )}

                  {(canEditServer || canEditChannels) && (
                    <div className="border-t border-white/10 my-1" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMembers((v) => !v);
                      setServerMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>{showMembers ? 'Hide Member List' : 'Show Member List'}</span>
                    <Users className="w-4 h-4 text-white/75" />
                  </button>
                  {!owner && server.id !== DEFAULT_SERVER_ID && (
                    <button
                      type="button"
                      disabled={leavingServer}
                      onClick={handleLeaveActiveServer}
                      className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 flex items-center justify-between transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span>{leavingServer ? 'Leaving...' : 'Leave Server'}</span>
                      <LogOut className="w-4 h-4 text-rose-300/85" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Channels & Custom Dividers List */}
            <div className="flex-1 overflow-y-auto py-2 space-y-0.5">
              {renderedSidebarItems.map((item) =>
                item.type === 'divider' ? (
                  <DividerRowView
                    key={item.id}
                    item={item}
                    collapsed={Boolean(collapsedDividerIds[item.id])}
                    hiddenCount={dividerHiddenCounts[item.id] ?? 0}
                    onToggleCollapse={() =>
                      setCollapsedDividerIds((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    editable={canEditChannels}
                    isDragging={draggingId === item.id}
                    dropIndicator={dragOver?.id === item.id ? dragOver.position : null}
                    onDragStart={(e) => handleItemDragStart(e, item.id)}
                    onDragOver={(e) => handleItemDragOver(e, item.id)}
                    onDragLeave={(e) => handleItemDragLeave(e, item.id)}
                    onDrop={(e) => handleItemDrop(e, item.id)}
                    onDragEnd={handleItemDragEnd}
                    onEdit={() => setItemModal({ mode: 'divider', item })}
                    onDuplicate={() => handleDuplicateItem(item.id)}
                    onDelete={() => handleDeleteItem(item.id)}
                  />
                ) : (
                  <ChannelRowView
                    key={item.id}
                    item={item}
                    active={activeChannel?.id === item.id}
                    rowStyle={theme.channelRowStyle}
                    accentColor={theme.accentColor}
                    compact={theme.compactMode}
                    onSelect={() => setActiveChannelId(item.id)}
                    editable={canEditChannels}
                    isDragging={draggingId === item.id}
                    dropIndicator={dragOver?.id === item.id ? dragOver.position : null}
                    onDragStart={(e) => handleItemDragStart(e, item.id)}
                    onDragOver={(e) => handleItemDragOver(e, item.id)}
                    onDragLeave={(e) => handleItemDragLeave(e, item.id)}
                    onDrop={(e) => handleItemDrop(e, item.id)}
                    onDragEnd={handleItemDragEnd}
                    onEdit={() => setItemModal({ mode: 'channel', item })}
                    onDuplicate={() => handleDuplicateItem(item.id)}
                    onDelete={() => handleDeleteItem(item.id)}
                  />
                ),
              )}
            </div>
          </>
        )}

        {/* Classic Discord flush 52px bottom-left user bar + Status Popover */}
        <div
          ref={statusMenuRef}
          onMouseEnter={() => setUserBarHovered(true)}
          onMouseLeave={() => setUserBarHovered(false)}
          className="relative h-[52px] shrink-0 px-2.5 bg-[#0e0e0e]/95 border-t border-white/[0.08] flex items-center justify-between gap-2"
        >
          {statusMenuOpen && (
            <div className="absolute left-2 right-2 bottom-[60px] z-50 rounded-xl bg-[#0e0f11]/98 backdrop-blur-2xl border border-white/20 shadow-[0_16px_44px_rgba(0,0,0,0.9)] p-3 space-y-3">
              <div className="space-y-1">
                <p className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-white/45">
                  Online Status
                </p>
                {STATUS_OPTIONS.map((opt) => {
                  const active = (user.status || 'online') === opt.id;
                  const dotStatus = opt.id === 'invisible' ? 'offline' : opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleStatusSave(opt.id, statusDraftText)}
                      className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/[0.14] text-white'
                          : 'text-white/80 hover:bg-white/[0.08]'
                      }`}
                    >
                      <StatusDot status={dotStatus} size="sm" ringColor="#0e0f11" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                        <p className="text-[10px] text-white/45 leading-tight">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className="px-0.5 text-[10px] font-bold uppercase tracking-wider text-white/45">
                  Custom Status
                </p>
                <input
                  type="text"
                  maxLength={60}
                  value={statusDraftText}
                  onChange={(e) => setStatusDraftText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleStatusSave(user.status || 'online', statusDraftText).then(
                        () => setStatusMenuOpen(false),
                      );
                    }
                  }}
                  placeholder="Set a custom status..."
                  className="w-full h-8 px-2.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusDraftText('');
                      handleStatusSave(user.status || 'online', '');
                    }}
                    className="px-2.5 py-1 rounded text-[11px] font-medium text-white/55 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={savingStatus}
                    onClick={() =>
                      handleStatusSave(user.status || 'online', statusDraftText).then(
                        () => setStatusMenuOpen(false),
                      )
                    }
                    className="px-3 py-1 rounded-md bg-white/[0.14] hover:bg-white/[0.22] border border-white/15 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {savingStatus ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setStatusMenuOpen((v) => !v)}
            title="Set status"
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-md px-1 py-1 -mx-1 hover:bg-white/[0.07] transition-colors cursor-pointer"
          >
            <div className="relative shrink-0">
              <AvatarMedia
                avatarUrl={user.avatarUrl}
                avatarColor={user.avatarColor}
                avatarCrop={user.avatarCrop}
                sizeClass="w-9 h-9"
                logoClass="w-7 h-7"
                decorationAsset={decorationAsset}
                decorationAnimate={userBarHovered}
              />
              <StatusDot
                status={
                  user.status === 'invisible' ? 'offline' : user.status || 'online'
                }
                size="sm"
                ringColor="#0e0e0e"
                className="absolute -bottom-0.5 -right-0.5 z-30"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-white leading-tight truncate">
                {user.displayName || user.username}
              </p>
              <p className="text-[11px] text-white/50 leading-tight truncate">
                {user.customStatus?.trim() || `@${user.username}`}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="User Settings"
            title="User Settings"
            className="w-8 h-8 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <section
        style={{
          backgroundColor:
            activeSpace === 'server'
              ? hexToRgba(theme.chatColor, theme.surfaceOpacity)
              : undefined,
        }}
        className="flex-1 h-full bg-[#161616]/80 backdrop-blur-2xl flex flex-col min-w-0 relative overflow-hidden"
      >
        {activeSpace === 'discover' ? (
          <GlobalServerDirectory
            user={user}
            entries={globalServers}
            presence={presence}
            filter={directoryFilter}
            onOpenServer={(opened) => {
              setActiveSpace('server');
              onServerCreated(opened);
            }}
            onCreateServer={() => setCreateServerOpen(true)}
          />
        ) : (
          <>
            {/* Atmospheric Server Theme Backdrop Effect */}
            {activeSpace === 'server' && theme.backgroundEffect === 'grid' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 server-bg-grid"
                style={{ opacity: theme.backgroundPatternOpacity }}
              />
            )}
            {activeSpace === 'server' && theme.backgroundEffect === 'stars' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 server-bg-stars"
                style={{ opacity: theme.backgroundPatternOpacity }}
              />
            )}
            {activeSpace === 'server' && theme.backgroundEffect === 'scanlines' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 server-bg-scanlines"
                style={{ opacity: theme.backgroundPatternOpacity }}
              />
            )}
            {activeSpace === 'server' &&
              (theme.backgroundEffect === 'aurora' ||
                theme.backgroundEffect === 'spotlight') && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    opacity: theme.backgroundPatternOpacity,
                    background:
                      theme.backgroundEffect === 'aurora'
                        ? `radial-gradient(circle at 18% 15%, ${theme.backgroundEffectColor}, transparent 55%), radial-gradient(circle at 82% 85%, ${theme.accentColor}, transparent 58%)`
                        : `radial-gradient(circle at 50% 0%, ${theme.backgroundEffectColor}, transparent 65%)`,
                  }}
                />
              )}

            <div className="relative z-10 h-12 shrink-0 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center justify-between gap-3">
              {activeSpace === 'server' ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    {activeChannel ? (
                      <>
                        {renderChannelGlyph(activeChannel, 'w-5 h-5')}
                        {activeChannel.prefixSymbol && (
                          <span className="text-sm text-white/75 shrink-0">
                            {activeChannel.prefixSymbol}
                          </span>
                        )}
                        {(() => {
                          const channelPresentation = buildChannelTextPresentation(activeChannel);
                          return (
                            <span
                              className={`text-[15px] font-semibold truncate ${channelPresentation.className}`}
                              style={channelPresentation.style}
                            >
                              {activeChannel.name}
                            </span>
                          );
                        })()}
                        {activeChannel.locked && (
                          <Lock
                            className="w-3.5 h-3.5 text-white/45 shrink-0"
                            aria-label="Read-only"
                          />
                        )}
                        {activeChannel.badgeText && (
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 tabular-nums"
                            style={{
                              color: activeChannel.badgeColor || theme.accentColor,
                              backgroundColor: hexToRgba(
                                activeChannel.badgeColor || theme.accentColor,
                                0.14,
                              ),
                            }}
                          >
                            {activeChannel.badgeText}
                          </span>
                        )}
                        {activeChannel.topic.trim() && (
                          <>
                            <span className="w-px h-4 bg-white/15 shrink-0 hidden sm:block" />
                            <span className="text-xs text-white/50 truncate hidden sm:block">
                              {activeChannel.topic}
                            </span>
                          </>
                        )}
                      </>
                    ) : (
                      <span
                        className={`text-[15px] font-bold truncate ${serverNamePresentation.className}`}
                        style={serverNamePresentation.style}
                      >
                        {server.name}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowMembers((v) => !v)}
                    aria-label={showMembers ? 'Hide Member List' : 'Show Member List'}
                    title={showMembers ? 'Hide Member List' : 'Show Member List'}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      showMembers
                        ? 'text-white hover:bg-white/[0.08]'
                        : 'text-white/50 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <Users className="w-5 h-5" />
                  </button>
                </>
              ) : (
                <div />
              )}
            </div>

            <div className="flex-1 min-h-0 relative flex flex-col">
              {activeSpace === 'server' && activeChannel ? (
                <ChannelChatView
                  user={user}
                  server={server}
                  channel={activeChannel}
                  members={members}
                  onSelectAuthor={(authorId) =>
                    setSelectedMemberId((curr) => (curr === authorId ? null : authorId))
                  }
                />
              ) : activeSpace === 'server' ? (
                <div className="flex-1 flex items-center justify-center p-6 text-center">
                  <div className="max-w-sm space-y-2">
                    <p className="text-sm font-semibold text-white/80">No text channels yet</p>
                    {canEditChannels && (
                      <p className="text-xs text-white/50">
                        Open the server menu at the top left to create your first channel.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1" />
              )}

              {/* Member Profile Popout when clicking someone in the member list or chat */}
              {selectedMember && (
                <div
                  ref={popoutRef}
                  className="absolute right-4 top-4 z-40 w-[340px] max-w-[calc(100%-2rem)] shadow-2xl"
                >
                  <ProfileCard
                    profile={selectedMember}
                    presence={presence[selectedMember.id]}
                    serverRoles={server.roles}
                    memberRoleIds={server.memberRoles?.[selectedMember.id] || []}
                    canManageRoles={canEditMemberRoles}
                    onToggleRole={(roleId) =>
                      handleToggleSelectedMemberRole(selectedMember.id, roleId)
                    }
                  />
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Classic Discord 240px Right Member List */}
      {activeSpace === 'server' && showMembers && (
        <aside
          aria-label="Members"
          style={{
            backgroundColor: hexToRgba(theme.memberListColor, theme.surfaceOpacity),
          }}
          className="w-[240px] shrink-0 h-full backdrop-blur-2xl border-l border-white/[0.08] overflow-y-auto px-2 py-4 space-y-5"
        >
          {/* Hoisted Role Groups (Role Name colored/styled while member names stay white) */}
          {roleGroups.map((group) => {
            const rolePres = buildRoleNamePresentation(group.role);
            return (
              <div key={group.role.id} className="space-y-1">
                <div className="px-2 pb-1 flex items-center gap-1.5 min-w-0">
                  <RoleIconGlyph
                    icon={group.role.icon}
                    color={group.role.colorStart}
                    className="w-3.5 h-3.5"
                  />
                  <span
                    className={`text-[11px] font-bold tracking-wider truncate ${rolePres.className}`}
                    style={rolePres.style}
                  >
                    {group.role.name}
                  </span>
                  <span className="text-[11px] font-bold text-white/45 tabular-nums shrink-0">
                    — {group.members.length}
                  </span>
                </div>

                {group.members.map((member) => {
                  const memberDeco = getAvatarDecorationById(member.avatarDecorationId);
                  const memberDecoAsset = memberDeco?.items?.[0]?.asset ?? null;
                  const isMemberOwner =
                    member.email.trim().toLowerCase() === server.ownerEmail.toLowerCase();
                  const isHovered = hoveredMemberId === member.id;
                  const isSelected = selectedMemberId === member.id;
                  const p = presence[member.id];
                  const effectiveStatus = getEffectiveStatus(
                    p?.status || member.status,
                    true,
                  );
                  const customText =
                    (p?.customStatus !== undefined
                      ? p.customStatus
                      : member.customStatus) || '';
                  const taggedRole = getMemberRoles(server, member.id).find(
                    (r) => r.showTag,
                  );
                  const taggedPres = taggedRole
                    ? buildRoleNamePresentation(taggedRole)
                    : null;

                  return (
                    <button
                      key={member.id}
                      type="button"
                      data-member-row="true"
                      onMouseEnter={() => setHoveredMemberId(member.id)}
                      onMouseLeave={() =>
                        setHoveredMemberId((curr) => (curr === member.id ? null : curr))
                      }
                      onClick={() =>
                        setSelectedMemberId((curr) =>
                          curr === member.id ? null : member.id,
                        )
                      }
                      className={`w-full px-2 py-1.5 rounded-md flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-white/[0.12]' : 'hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <AvatarMedia
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          avatarCrop={member.avatarCrop}
                          sizeClass="w-8 h-8"
                          logoClass="w-6 h-6"
                          decorationAsset={memberDecoAsset}
                          decorationAnimate={isHovered}
                        />
                        <StatusDot
                          status={effectiveStatus}
                          size="sm"
                          ringColor="#131313"
                          className="absolute -bottom-0.5 -right-0.5 z-30"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-medium text-white/90 truncate">
                            {member.displayName || member.username}
                          </span>
                          {isMemberOwner && (
                            <span title="Server Owner" className="shrink-0">
                              <Crown className="w-3.5 h-3.5 text-amber-400" />
                            </span>
                          )}
                          {taggedRole && taggedPres && (
                            <span
                              className={`text-[10px] font-bold truncate shrink-0 ${taggedPres.className}`}
                              style={taggedPres.style}
                            >
                              {taggedRole.name}
                            </span>
                          )}
                        </div>
                        {customText.trim() && (
                          <p className="text-[11px] text-white/45 truncate leading-tight">
                            {customText}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* ONLINE section (members without a hoisted role) */}
          {ungroupedOnline.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45 tabular-nums">
                Online — {ungroupedOnline.length}
              </p>
              {ungroupedOnline.map((member) => {
                const memberDeco = getAvatarDecorationById(member.avatarDecorationId);
                const memberDecoAsset = memberDeco?.items?.[0]?.asset ?? null;
                const isMemberOwner =
                  member.email.trim().toLowerCase() === server.ownerEmail.toLowerCase();
                const isHovered = hoveredMemberId === member.id;
                const isSelected = selectedMemberId === member.id;
                const p = presence[member.id];
                const effectiveStatus = getEffectiveStatus(
                  p?.status || member.status,
                  true,
                );
                const customText =
                  (p?.customStatus !== undefined
                    ? p.customStatus
                    : member.customStatus) || '';
                const taggedRole = getMemberRoles(server, member.id).find(
                  (r) => r.showTag,
                );
                const taggedPres = taggedRole
                  ? buildRoleNamePresentation(taggedRole)
                  : null;

                return (
                  <button
                    key={member.id}
                    type="button"
                    data-member-row="true"
                    onMouseEnter={() => setHoveredMemberId(member.id)}
                    onMouseLeave={() =>
                      setHoveredMemberId((curr) => (curr === member.id ? null : curr))
                    }
                    onClick={() =>
                      setSelectedMemberId((curr) =>
                        curr === member.id ? null : member.id,
                      )
                    }
                    className={`w-full px-2 py-1.5 rounded-md flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-white/[0.12]' : 'hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <AvatarMedia
                        avatarUrl={member.avatarUrl}
                        avatarColor={member.avatarColor}
                        avatarCrop={member.avatarCrop}
                        sizeClass="w-8 h-8"
                        logoClass="w-6 h-6"
                        decorationAsset={memberDecoAsset}
                        decorationAnimate={isHovered}
                      />
                      <StatusDot
                        status={effectiveStatus}
                        size="sm"
                        ringColor="#131313"
                        className="absolute -bottom-0.5 -right-0.5 z-30"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-medium text-white/90 truncate">
                          {member.displayName || member.username}
                        </span>
                        {isMemberOwner && (
                          <span title="Server Owner" className="shrink-0">
                            <Crown className="w-3.5 h-3.5 text-amber-400" />
                          </span>
                        )}
                        {taggedRole && taggedPres && (
                          <span
                            className={`text-[10px] font-bold truncate shrink-0 ${taggedPres.className}`}
                            style={taggedPres.style}
                          >
                            {taggedRole.name}
                          </span>
                        )}
                      </div>
                      {customText.trim() && (
                        <p className="text-[11px] text-white/45 truncate leading-tight">
                          {customText}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* OFFLINE section */}
          {offlineMembers.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45 tabular-nums">
                Offline — {offlineMembers.length}
              </p>
              {offlineMembers.map((member) => {
                const memberDeco = getAvatarDecorationById(member.avatarDecorationId);
                const memberDecoAsset = memberDeco?.items?.[0]?.asset ?? null;
                const isMemberOwner =
                  member.email.trim().toLowerCase() === server.ownerEmail.toLowerCase();
                const isHovered = hoveredMemberId === member.id;
                const isSelected = selectedMemberId === member.id;

                return (
                  <button
                    key={member.id}
                    type="button"
                    data-member-row="true"
                    onMouseEnter={() => setHoveredMemberId(member.id)}
                    onMouseLeave={() =>
                      setHoveredMemberId((curr) => (curr === member.id ? null : curr))
                    }
                    onClick={() =>
                      setSelectedMemberId((curr) =>
                        curr === member.id ? null : member.id,
                      )
                    }
                    className={`w-full px-2 py-1.5 rounded-md flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white/[0.12] opacity-100'
                        : 'opacity-45 hover:opacity-100 hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <AvatarMedia
                        avatarUrl={member.avatarUrl}
                        avatarColor={member.avatarColor}
                        avatarCrop={member.avatarCrop}
                        sizeClass="w-8 h-8"
                        logoClass="w-6 h-6"
                        decorationAsset={memberDecoAsset}
                        decorationAnimate={isHovered}
                      />
                      <StatusDot
                        status="offline"
                        size="sm"
                        ringColor="#131313"
                        className="absolute -bottom-0.5 -right-0.5 z-30"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-medium text-white/85 truncate">
                          {member.displayName || member.username}
                        </span>
                        {isMemberOwner && (
                          <span title="Server Owner" className="shrink-0">
                            <Crown className="w-3.5 h-3.5 text-amber-400" />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      )}

      {/* Channel / Divider Creation & Editing Studio Modal */}
      {itemModal && canEditChannels && (
        <ChannelDividerModal
          initialItem={itemModal.item}
          initialMode={itemModal.mode}
          onCancel={() => setItemModal(null)}
          onSave={handleSaveSingleItem}
        />
      )}

      {/* Create Private Server Modal */}
      {createServerOpen && (
        <CreateServerModal
          user={user}
          onCancel={() => setCreateServerOpen(false)}
          onCreated={(created) => {
            setCreateServerOpen(false);
            setActiveSpace('server');
            onServerCreated(created);
          }}
        />
      )}
    </div>
  );
}
