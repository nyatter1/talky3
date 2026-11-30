import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Crown,
  Hash,
  Megaphone,
  Plus,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { type UserProfile } from '../lib/storage';
import {
  isServerOwner,
  saveServerItems,
  type PresenceRecord,
  type ServerProfile,
} from '../lib/servers';
import {
  buildServerNameTextPresentation,
  getFontFamily,
  type ServerChannelItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { AvatarMedia } from './ProfileMedia';
import { ProfileCard } from './ProfileCard';
import {
  ChannelRowView,
  DividerRowView,
  reorderSidebarItems,
  type DropPosition,
} from './ServerSidebarItemView';
import { ChannelDividerModal } from './ChannelDividerModal';

interface AppShellPageProps {
  user: UserProfile;
  server: ServerProfile;
  members: UserProfile[];
  presence: Record<string, PresenceRecord>;
  onOpenSettings: () => void;
  onOpenServerSettings: () => void;
}

type ActiveSpace = 'server' | 'dms';

export function AppShellPage({
  user,
  server,
  members,
  presence,
  onOpenSettings,
  onOpenServerSettings,
}: AppShellPageProps) {
  const [activeSpace, setActiveSpace] = useState<ActiveSpace>('server');
  const [showMembers, setShowMembers] = useState(true);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [userBarHovered, setUserBarHovered] = useState(false);
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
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
  const popoutRef = useRef<HTMLDivElement>(null);

  const owner = isServerOwner(user, server);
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

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? null,
    [channels, activeChannelId],
  );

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
        setSelectedMemberId(null);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [serverMenuOpen, selectedMemberId]);

  const { onlineMembers, offlineMembers } = useMemo(() => {
    const allMembers = members.some((m) => m.id === user.id)
      ? members
      : [user, ...members];
    const online: UserProfile[] = [];
    const offline: UserProfile[] = [];

    for (const member of allMembers) {
      const p = presence[member.id];
      const isOnline =
        p?.online === true || (member.id === user.id && p === undefined);
      if (isOnline) {
        online.push(member);
      } else {
        offline.push(member);
      }
    }

    return { onlineMembers: online, offlineMembers: offline };
  }, [members, presence, user]);

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    if (selectedMemberId === user.id) return user;
    return members.find((m) => m.id === selectedMemberId) ?? null;
  }, [selectedMemberId, members, user]);

  const serverNamePresentation = buildServerNameTextPresentation(server.nameStyle);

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

  function handleItemDragStart(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!owner) return;
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }

  function handleItemDragOver(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!owner || !draggingId || draggingId === id) return;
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
    if (!owner) return;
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

        {/* Talky HQ Default Server button */}
        <div className="relative w-full flex items-center justify-center group">
          <span
            aria-hidden="true"
            className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
              activeSpace === 'server'
                ? 'h-10 opacity-100'
                : 'h-2 opacity-75 group-hover:h-5 group-hover:opacity-100'
            }`}
          />
          <button
            type="button"
            onClick={() => setActiveSpace('server')}
            title={server.name}
            aria-label={server.name}
            className={`w-12 h-12 overflow-hidden flex items-center justify-center transition-all duration-150 cursor-pointer ${
              activeSpace === 'server'
                ? 'rounded-[16px] bg-white/[0.16] border border-white/[0.24] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                : 'rounded-[24px] hover:rounded-[16px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1]'
            }`}
          >
            {server.iconUrl ? (
              <img
                src={server.iconUrl}
                alt={server.name}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
                style={{
                  transform: `translate(${server.iconCrop.x}%, ${server.iconCrop.y}%) scale(${server.iconCrop.scale})`,
                  transformOrigin: 'center center',
                }}
              />
            ) : (
              <img
                src="/logo.png"
                alt={server.name}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-8 h-8 object-contain pointer-events-none"
              />
            )}
          </button>
        </div>
      </nav>

      {/* Classic Discord 240px left sidebar */}
      <aside className="w-[240px] shrink-0 h-full bg-[#131313]/85 backdrop-blur-2xl border-r border-white/[0.08] flex flex-col relative">
        {activeSpace === 'dms' ? (
          <>
            <div className="h-12 shrink-0 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center">
              <span className="text-[15px] font-semibold text-white tracking-tight truncate">
                Direct Messages
              </span>
            </div>
            <div className="flex-1" />
          </>
        ) : (
          <>
            {/* Classic Discord Server Header + Banner directly under styled Server Name */}
            <div ref={serverMenuRef} className="relative shrink-0">
              {server.bannerUrl ? (
                <div className="relative w-full h-[135px] overflow-hidden">
                  <img
                    src={server.bannerUrl}
                    alt={`${server.name} banner`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                    style={{
                      transform: `translate(${server.bannerCrop.x}%, ${server.bannerCrop.y}%) scale(${server.bannerCrop.scale})`,
                      transformOrigin: 'center center',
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

              {/* Solid high-contrast Server Options Dropdown */}
              {serverMenuOpen && (
                <div className="absolute left-2.5 right-2.5 top-[52px] z-50 bg-[#0e0f11]/98 backdrop-blur-2xl rounded-xl p-1.5 border border-white/20 shadow-[0_16px_40px_rgba(0,0,0,0.9)] space-y-1">
                  {owner && (
                    <>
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

                      <div className="border-t border-white/10 my-1" />
                    </>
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
                    editable={owner}
                    isDragging={draggingId === item.id}
                    dropIndicator={dragOver?.id === item.id ? dragOver.position : null}
                    onDragStart={(e) => handleItemDragStart(e, item.id)}
                    onDragOver={(e) => handleItemDragOver(e, item.id)}
                    onDragLeave={(e) => handleItemDragLeave(e, item.id)}
                    onDrop={(e) => handleItemDrop(e, item.id)}
                    onDragEnd={handleItemDragEnd}
                    onEdit={() => setItemModal({ mode: 'divider', item })}
                    onDelete={() => handleDeleteItem(item.id)}
                  />
                ) : (
                  <ChannelRowView
                    key={item.id}
                    item={item}
                    active={activeChannel?.id === item.id}
                    onSelect={() => setActiveChannelId(item.id)}
                    editable={owner}
                    isDragging={draggingId === item.id}
                    dropIndicator={dragOver?.id === item.id ? dragOver.position : null}
                    onDragStart={(e) => handleItemDragStart(e, item.id)}
                    onDragOver={(e) => handleItemDragOver(e, item.id)}
                    onDragLeave={(e) => handleItemDragLeave(e, item.id)}
                    onDrop={(e) => handleItemDrop(e, item.id)}
                    onDragEnd={handleItemDragEnd}
                    onEdit={() => setItemModal({ mode: 'channel', item })}
                    onDelete={() => handleDeleteItem(item.id)}
                  />
                ),
              )}
            </div>
          </>
        )}

        {/* Classic Discord flush 52px bottom-left user bar */}
        <div
          onMouseEnter={() => setUserBarHovered(true)}
          onMouseLeave={() => setUserBarHovered(false)}
          className="h-[52px] shrink-0 px-2.5 bg-[#0e0e0e]/95 border-t border-white/[0.08] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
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
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#23a55a] ring-[2.5px] ring-[#0e0e0e] z-30"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-white leading-tight truncate">
                {user.displayName || user.username}
              </p>
              <p className="text-[11px] text-white/50 leading-tight truncate">
                @{user.username}
              </p>
            </div>
          </div>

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
      <section className="flex-1 h-full bg-[#191919]/75 backdrop-blur-2xl flex flex-col min-w-0 relative">
        <div className="h-12 shrink-0 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center justify-between gap-3">
          {activeSpace === 'server' ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                {activeChannel ? (
                  <>
                    {activeChannel.emojiUrl ? (
                      <img
                        src={activeChannel.emojiUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-5 h-5 rounded-[4px] object-contain shrink-0"
                      />
                    ) : activeChannel.kind === 'announcement' ? (
                      <Megaphone className="w-5 h-5 text-white/55 shrink-0" />
                    ) : (
                      <Hash className="w-5 h-5 text-white/55 shrink-0" />
                    )}
                    <span
                      className="text-[15px] font-semibold truncate"
                      style={{
                        fontFamily: getFontFamily(activeChannel.font),
                        color: activeChannel.color?.trim() || '#ffffff',
                      }}
                    >
                      {activeChannel.name}
                    </span>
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

        <div className="flex-1 relative flex flex-col justify-end p-6">
          {activeSpace === 'server' && activeChannel && (
            <div className="max-w-lg space-y-2 pb-2">
              <div className="w-14 h-14 rounded-full bg-white/[0.08] border border-white/15 flex items-center justify-center text-white/80 overflow-hidden">
                {activeChannel.emojiUrl ? (
                  <img
                    src={activeChannel.emojiUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-8 h-8 object-contain"
                  />
                ) : activeChannel.kind === 'announcement' ? (
                  <Megaphone className="w-7 h-7" />
                ) : (
                  <Hash className="w-7 h-7" />
                )}
              </div>
              <h2
                className="text-2xl font-bold text-white"
                style={{
                  fontFamily: getFontFamily(activeChannel.font),
                  color: activeChannel.color?.trim() || '#ffffff',
                }}
              >
                Welcome to #{activeChannel.name}!
              </h2>
              {activeChannel.topic.trim() && (
                <p className="text-sm text-white/55">{activeChannel.topic}</p>
              )}
            </div>
          )}

          {/* Member Profile Popout when clicking someone in the member list */}
          {selectedMember && (
            <div
              ref={popoutRef}
              className="absolute right-4 top-4 z-40 w-[340px] max-w-[calc(100%-2rem)] shadow-2xl"
            >
              <ProfileCard profile={selectedMember} />
            </div>
          )}
        </div>
      </section>

      {/* Classic Discord 240px Right Member List */}
      {activeSpace === 'server' && showMembers && (
        <aside
          aria-label="Members"
          className="w-[240px] shrink-0 h-full bg-[#131313]/85 backdrop-blur-2xl border-l border-white/[0.08] overflow-y-auto px-2 py-4 space-y-5"
        >
          {/* ONLINE section */}
          <div className="space-y-1">
            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45">
              Online — {onlineMembers.length}
            </p>
            {onlineMembers.map((member) => {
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
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#23a55a] ring-[2.5px] ring-[#131313] z-30"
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
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* OFFLINE section */}
          {offlineMembers.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45">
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
                    <AvatarMedia
                      avatarUrl={member.avatarUrl}
                      avatarColor={member.avatarColor}
                      avatarCrop={member.avatarCrop}
                      sizeClass="w-8 h-8"
                      logoClass="w-6 h-6"
                      decorationAsset={memberDecoAsset}
                      decorationAnimate={isHovered}
                    />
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
      {itemModal && owner && (
        <ChannelDividerModal
          initialItem={itemModal.item}
          initialMode={itemModal.mode}
          onCancel={() => setItemModal(null)}
          onSave={handleSaveSingleItem}
        />
      )}
    </div>
  );
}
