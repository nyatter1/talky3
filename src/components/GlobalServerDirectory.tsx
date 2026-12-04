import { useMemo, useState } from 'react';
import { ChevronLeft, Compass, Crown, LogOut, Search, Zap } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  isTalkyHqServer,
  joinServer,
  leaveServer,
  type GlobalServerEntry,
  type PresenceRecord,
  type ServerProfile,
} from '../lib/servers';
import {
  getServerBoostCount,
  getServerBoostPerks,
  MAX_SERVER_BOOSTS,
  SERVER_BOOST_TIERS,
} from '../lib/serverBoosts';
import { buildServerNameTextPresentation, hexToRgba } from '../lib/serverStyles';

export type DirectoryFilter = 'all' | 'joined' | 'discover';

interface GlobalServerDirectoryProps {
  user: UserProfile;
  entries: GlobalServerEntry[];
  presence: Record<string, PresenceRecord>;
  filter: DirectoryFilter;
  onChangeFilter?: (next: DirectoryFilter) => void;
  onOpenMobileNav?: () => void;
  onOpenServer: (server: ServerProfile) => void;
  onCreateServer: () => void;
}

export function GlobalServerDirectory({
  user,
  entries,
  presence,
  filter,
  onChangeFilter,
  onOpenMobileNav,
  onOpenServer,
  onCreateServer,
}: GlobalServerDirectoryProps) {
  const [query, setQuery] = useState('');
  const [busyServerId, setBusyServerId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter === 'joined' && !entry.isMember) return false;
      if (filter === 'discover' && entry.isMember) return false;
      if (!q) return true;
      return (
        entry.server.name.toLowerCase().includes(q) ||
        entry.server.description.toLowerCase().includes(q)
      );
    });
  }, [entries, filter, query]);

  async function handleJoin(entry: GlobalServerEntry) {
    if (busyServerId) return;
    setBusyServerId(entry.server.id);
    setActionError('');
    const res = await joinServer(user, entry.server.id);
    setBusyServerId(null);
    if (!res.ok) {
      setActionError(res.error || 'Could not join server.');
      return;
    }
    onOpenServer(res.server || entry.server);
  }

  async function handleLeave(entry: GlobalServerEntry) {
    if (busyServerId) return;
    setBusyServerId(entry.server.id);
    setActionError('');
    const res = await leaveServer(user, entry.server);
    setBusyServerId(null);
    if (!res.ok) {
      setActionError(res.error || 'Could not leave server.');
    }
  }

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden discord-glass-chat flex flex-col">
      {onOpenMobileNav && (
        <div className="md:hidden shrink-0 pt-[env(safe-area-inset-top)] discord-glass-header">
          <div className="h-12 px-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenMobileNav}
              className="h-10 px-2.5 -ml-1 rounded-xl flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>Servers</span>
            </button>
            <span className="text-sm font-bold text-white flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-white/85" />
              Discover
            </span>
            <div className="w-16" />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6">
          {/* Classic Discord Discovery Hero + Search */}
          <div className="mac-glass-subtle rounded-2xl border border-white/15 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Compass className="w-5 h-5 text-white/85 shrink-0" />
                  <h1
                    className="text-lg sm:text-xl font-bold tracking-tight text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {filter === 'joined'
                      ? 'Your Joined Servers'
                      : filter === 'discover'
                        ? 'Servers to Join'
                        : 'Explore Servers'}
                  </h1>
                </div>
                <p className="text-xs text-white/55">
                  Browse public Talky v3 communities and jump right in.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-white/50 tabular-nums whitespace-nowrap">
                  {filtered.length} {filtered.length === 1 ? 'Server' : 'Servers'}
                </span>
                <button
                  type="button"
                  onClick={onCreateServer}
                  className="mac-glass-button glass-sheen-layer h-10 sm:h-9 px-3.5 rounded-xl sm:rounded-lg text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center"
                >
                  Create Server
                </button>
              </div>
            </div>

            {onChangeFilter && (
              <div className="grid grid-cols-3 md:hidden gap-1.5">
                {(
                  [
                    { id: 'all' as DirectoryFilter, label: 'All', count: entries.length },
                    {
                      id: 'joined' as DirectoryFilter,
                      label: 'Joined',
                      count: entries.filter((e) => e.isMember).length,
                    },
                    {
                      id: 'discover' as DirectoryFilter,
                      label: 'Explore',
                      count: entries.filter((e) => !e.isMember).length,
                    },
                  ]
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onChangeFilter(tab.id)}
                      className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors flex items-center justify-center gap-1 ${
                        active
                          ? 'bg-white/[0.16] border-white/30 text-white'
                          : 'bg-black/35 border-white/10 text-white/65 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{tab.label}</span>
                      <span className="text-[11px] opacity-75 tabular-nums shrink-0">
                        ({tab.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search servers by name or topic..."
                aria-label="Search public servers"
                className="w-full h-11 sm:h-10 pl-10 pr-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/40 transition-colors"
              />
            </div>

            {actionError && (
              <p role="alert" className="text-xs font-medium text-rose-300">
                {actionError}
              </p>
            )}
          </div>

        {/* Classic Discord Server Cards Grid */}
        {filtered.length === 0 ? (
          <div className="mac-glass-subtle rounded-2xl border border-white/12 py-14 px-6 text-center space-y-2">
            <p className="text-sm font-semibold text-white/80">
              {query.trim()
                ? 'No matching servers found'
                : filter === 'discover'
                  ? 'You have joined every public server!'
                  : 'No public servers yet'}
            </p>
            <p className="text-xs text-white/45">
              {query.trim()
                ? 'Try another search term or clear your filter.'
                : 'Create a new public server to list it in the Global Server List.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-8">
            {filtered.map((entry) => {
              const { server, memberIds, memberCount, isMember, isOwner } = entry;
              const namePresentation = buildServerNameTextPresentation(server.nameStyle);
              const accent = server.theme?.accentColor || '#ffffff';
              const onlineCount = memberIds.filter(
                (uid) => presence[uid]?.online === true || (isMember && uid === user.id),
              ).length;
              const initials = server.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');
              const isBusy = busyServerId === server.id;
              const canLeave = isMember && !isOwner && !isTalkyHqServer(server);
              const boostLevel = getServerBoostCount(server);
              const boostPerks = getServerBoostPerks(boostLevel);
              const boostTier = boostLevel > 0 ? SERVER_BOOST_TIERS[boostLevel - 1] : null;

              return (
                <article
                  key={server.id}
                  className={`group mac-glass-subtle rounded-2xl border overflow-hidden flex flex-col transition-all duration-150 shadow-xl ${
                    boostPerks.apexCrestUnlocked
                      ? 'border-amber-300/35 hover:border-amber-300/55 shadow-[0_0_24px_rgba(252,211,77,0.1)]'
                      : boostPerks.railAuraUnlocked
                        ? 'border-white/25 hover:border-white/40 shadow-[0_0_18px_rgba(255,255,255,0.08)]'
                        : 'border-white/14 hover:border-white/28'
                  }`}
                >
                  {/* Banner + Overlapping Icon */}
                  <div className="relative h-28 bg-black/40 shrink-0">
                    {server.bannerUrl ? (
                      <img
                        src={server.bannerUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-full h-full object-cover"
                        style={{
                          transform: `translate(${server.bannerCrop.x}%, ${server.bannerCrop.y}%) scale(${server.bannerCrop.scale})`,
                          transformOrigin: 'center center',
                        }}
                      />
                    ) : (
                      <div
                        className="w-full h-full"
                        style={{
                          background: `linear-gradient(135deg, ${hexToRgba(accent, 0.2)} 0%, ${server.theme?.sidebarColor || '#111111'} 65%, #090909 100%)`,
                        }}
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-black/25" />

                    {boostLevel > 0 && (
                      <div
                        className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md border backdrop-blur-md text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 tabular-nums ${
                          boostPerks.apexCrestUnlocked
                            ? 'bg-black/75 border-amber-300/50 text-amber-200'
                            : 'bg-black/70 border-white/25 text-white/90'
                        }`}
                      >
                        {boostPerks.apexCrestUnlocked ? (
                          <Crown className="w-3 h-3 text-amber-300" />
                        ) : (
                          <Zap className="w-3 h-3 text-white/85" />
                        )}
                        <span>Lvl {boostLevel}/{MAX_SERVER_BOOSTS}</span>
                      </div>
                    )}

                    {/* Server Icon */}
                    <div className="absolute left-4 -bottom-5 w-12 h-12 rounded-2xl border-[3px] border-[#0d0d0d] bg-[#141414] overflow-hidden flex items-center justify-center shadow-lg">
                      {server.iconUrl ? (
                        <img
                          src={server.iconUrl}
                          alt={server.name}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-full h-full object-cover"
                          style={{
                            transform: `translate(${server.iconCrop.x}%, ${server.iconCrop.y}%) scale(${server.iconCrop.scale})`,
                            transformOrigin: 'center center',
                          }}
                        />
                      ) : (
                        <span className="text-sm font-bold text-white/90">
                          {initials || 'S'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="pt-7 px-4 pb-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <h2
                        className={`text-[15px] font-bold truncate ${namePresentation.className}`}
                        style={namePresentation.style}
                      >
                        {server.name}
                      </h2>
                      <p className="text-xs text-white/55 line-clamp-2 min-h-[32px] leading-relaxed">
                        {server.description.trim() || 'A Talky v3 community server.'}
                      </p>
                    </div>

                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-white/50 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-[#23a55a]"
                          />
                          {onlineCount} Online
                        </span>
                        <span>·</span>
                        <span>
                          {memberCount} {memberCount === 1 ? 'Member' : 'Members'}
                        </span>
                        {boostTier && (
                          <>
                            <span>·</span>
                            <span className="text-white/75 font-medium">
                              {boostTier.name} · {boostPerks.emojiLimit} Emojis
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {isMember ? (
                          <button
                            type="button"
                            onClick={() => onOpenServer(server)}
                            className="flex-1 h-10 sm:h-9 rounded-xl sm:rounded-lg bg-white/[0.1] hover:bg-white/[0.16] border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Open Server
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleJoin(entry)}
                            className="flex-1 h-10 sm:h-9 rounded-xl sm:rounded-lg bg-white hover:bg-white/90 border border-white text-xs font-semibold text-black transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {isBusy ? 'Joining...' : 'Join Server'}
                          </button>
                        )}

                        {canLeave && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleLeave(entry)}
                            title="Leave Server"
                            aria-label={`Leave ${server.name}`}
                            className="h-10 w-10 sm:h-9 sm:w-auto sm:px-2.5 rounded-xl sm:rounded-lg bg-black/35 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-white/60 hover:text-rose-200 transition-colors cursor-pointer disabled:opacity-50 shrink-0 inline-flex items-center justify-center"
                          >
                            <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
