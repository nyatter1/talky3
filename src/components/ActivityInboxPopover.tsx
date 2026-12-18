import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AtSign,
  Bell,
  BellOff,
  CheckCheck,
  Inbox,
  MessageCircle,
  Sparkles,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChannelMessage } from '../lib/messages';
import { doesMessageMentionUser } from '../lib/mentions';
import {
  loadNotificationPrefs,
  playNotificationChime,
  requestBrowserNotificationPermission,
  saveNotificationPrefs,
  showPwaOrDesktopNotification,
  type NotificationPrefs,
} from '../lib/notifications';
import type { ServerProfile } from '../lib/servers';
import type { ServerChannelItem } from '../lib/serverStyles';
import {
  DM_SERVER_ID,
  type DmThreadMeta,
  type FriendRequestRecord,
  type GroupDmThread,
} from '../lib/social';
import type { StarTipInboxEntry } from '../lib/starTips';
import type { UserProfile } from '../lib/storage';
import { Tooltip } from './Tooltip';

type InboxFilterTab = 'all' | 'mentions' | 'dms' | 'stars';

interface ActivityInboxPopoverProps {
  user: UserProfile;
  servers: ServerProfile[];
  channelHeads: Record<string, ChannelMessage[]>;
  lastSeenMap: Record<string, number>;
  sessionStartTs: number;
  visibleDmThreads: DmThreadMeta[];
  visibleGroupDms?: GroupDmThread[];
  incomingRequests: FriendRequestRecord[];
  receivedStarTips: StarTipInboxEntry[];
  inboxSeenAt: number;
  allUsersMap: Map<string, UserProfile>;
  notifPermission: NotificationPermission | 'unsupported';
  onNotifPermissionChange: (next: NotificationPermission | 'unsupported') => void;
  onMarkAllRead: () => void;
  onInboxOpened: () => void;
  onJumpToChannelMessage: (serverId: string, channelId: string, messageId: string) => void;
  onOpenDm: (peerId: string, dmId: string) => void;
  onOpenGroupDm?: (groupId: string) => void;
  onOpenFriendsPending: () => void;
  onInspectProfile: (userId: string) => void;
}

function formatCompactTime(ts: number): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

export function ActivityInboxPopover({
  user,
  servers,
  channelHeads,
  lastSeenMap,
  sessionStartTs,
  visibleDmThreads,
  visibleGroupDms = [],
  incomingRequests,
  receivedStarTips,
  inboxSeenAt,
  allUsersMap,
  notifPermission,
  onNotifPermissionChange,
  onMarkAllRead,
  onInboxOpened,
  onJumpToChannelMessage,
  onOpenDm,
  onOpenGroupDm,
  onOpenFriendsPending,
  onInspectProfile,
}: ActivityInboxPopoverProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<InboxFilterTab>('all');
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [testAlertStatus, setTestAlertStatus] = useState<string | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number }>({
    top: 56,
    right: 16,
  });

  const serverById = useMemo(() => {
    const map = new Map<string, ServerProfile>();
    for (const s of servers) map.set(s.id, s);
    return map;
  }, [servers]);

  const mentionItems = useMemo(() => {
    const items: {
      id: string;
      serverId: string;
      serverName: string;
      channelId: string;
      channelName: string;
      authorId: string;
      authorName: string;
      preview: string;
      createdAt: number;
      unread: boolean;
    }[] = [];

    for (const [key, list] of Object.entries(channelHeads)) {
      const slashIdx = key.indexOf('/');
      if (slashIdx === -1) continue;
      const srvId = key.slice(0, slashIdx);
      const chId = key.slice(slashIdx + 1);
      const srv = serverById.get(srvId);
      const chItem = srv?.items?.find(
        (it): it is ServerChannelItem => it.type === 'channel' && it.id === chId,
      );
      const seenAt = lastSeenMap[key] ?? sessionStartTs;

      for (const msg of list) {
        if (msg.authorId === user.id) continue;
        if (!doesMessageMentionUser(msg, user)) continue;
        const author = allUsersMap.get(msg.authorId);
        const authorName =
          author?.displayName || author?.username || msg.authorName || msg.authorUsername || 'Member';
        const preview =
          msg.content ||
          (msg.attachments && msg.attachments.length > 0
            ? `Sent ${msg.attachments.length} attachment${msg.attachments.length > 1 ? 's' : ''}`
            : 'Mentioned you');
        items.push({
          id: msg.id,
          serverId: srvId,
          serverName: srv?.name || 'Server',
          channelId: chId,
          channelName: chItem?.name || 'channel',
          authorId: msg.authorId,
          authorName,
          preview,
          createdAt: msg.createdAt,
          unread: msg.createdAt > seenAt,
        });
      }
    }

    items.sort((a, b) => b.createdAt - a.createdAt);
    return items.slice(0, 30);
  }, [channelHeads, serverById, lastSeenMap, sessionStartTs, user, allUsersMap]);

  const dmItems = useMemo(() => {
    const list: {
      dmId: string;
      isGroup?: boolean;
      peerId: string;
      peerName: string;
      peerUsername: string;
      preview: string;
      createdAt: number;
      unread: boolean;
    }[] = [];

    for (const thread of visibleDmThreads) {
      if (!thread.lastMessageSenderId || thread.lastMessageSenderId === user.id) continue;
      const peer = allUsersMap.get(thread.peerId);
      if (!peer) continue;
      const seenAt = lastSeenMap[`${DM_SERVER_ID}/${thread.dmId}`] ?? 0;
      const unread = thread.lastMessageAt > seenAt;
      list.push({
        dmId: thread.dmId,
        peerId: peer.id,
        peerName: peer.displayName || peer.username,
        peerUsername: peer.username,
        preview: thread.lastMessageText || 'Sent you a message',
        createdAt: thread.lastMessageAt,
        unread,
      });
    }

    for (const group of visibleGroupDms) {
      if (!group.lastMessageSenderId || group.lastMessageSenderId === user.id) continue;
      const seenAt = lastSeenMap[`${DM_SERVER_ID}/${group.groupId}`] ?? 0;
      const unread = group.lastMessageAt > seenAt;
      list.push({
        dmId: group.groupId,
        isGroup: true,
        peerId: group.groupId,
        peerName: group.name,
        peerUsername: `${group.memberIds.length} members`,
        preview: group.lastMessageSenderName
          ? `${group.lastMessageSenderName}: ${group.lastMessageText || 'Sent a message'}`
          : group.lastMessageText || 'Sent a message',
        createdAt: group.lastMessageAt,
        unread,
      });
    }

    list.sort((a, b) => b.createdAt - a.createdAt);
    return list.slice(0, 20);
  }, [visibleDmThreads, visibleGroupDms, user.id, allUsersMap, lastSeenMap]);

  const unreadMentionsCount = useMemo(
    () => mentionItems.filter((m) => m.unread).length,
    [mentionItems],
  );
  const unreadDmsCount = useMemo(
    () => dmItems.filter((d) => d.unread).length,
    [dmItems],
  );
  const unreadTipsCount = useMemo(
    () => receivedStarTips.filter((t) => t.createdAt > inboxSeenAt).length,
    [receivedStarTips, inboxSeenAt],
  );
  const totalUnreadBadge =
    unreadMentionsCount + unreadDmsCount + incomingRequests.length + unreadTipsCount;

  useEffect(() => {
    if (!open) return;
    function updatePosition() {
      const btn = btnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const right = Math.max(8, window.innerWidth - rect.right);
      const top = Math.min(window.innerHeight - 120, rect.bottom + 8);
      setPanelPos({ top, right });
    }
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        panelRef.current?.contains(target) ||
        btnRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function togglePref(key: keyof NotificationPrefs) {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveNotificationPrefs(next);
      if (key === 'soundEnabled' && next.soundEnabled) {
        playNotificationChime();
      }
      return next;
    });
  }

  async function handleEnableAlerts() {
    const res = await requestBrowserNotificationPermission();
    onNotifPermissionChange(res);
    if (res === 'granted') {
      const next = { ...prefs, desktopEnabled: true };
      setPrefs(next);
      saveNotificationPrefs(next);
      void showPwaOrDesktopNotification({
        title: 'Talky v3 Notifications Ready',
        body: 'You will receive alerts for @mentions and Direct Messages.',
        tag: 'talky-notif-ready',
        forceShow: true,
      });
    }
  }

  async function handleTestAlert() {
    if (notifPermission === 'default') {
      await handleEnableAlerts();
      return;
    }
    const shown = await showPwaOrDesktopNotification({
      title: 'Talky v3 Test Alert',
      body: 'Desktop and PWA push alerts are working.',
      tag: `talky-test-${Date.now()}`,
      forceShow: true,
    });
    setTestAlertStatus(
      shown
        ? 'Alert sent!'
        : notifPermission === 'denied'
          ? 'Blocked in browser settings.'
          : 'Sound chime played.',
    );
    window.setTimeout(() => setTestAlertStatus(null), 2600);
  }

  type UnifiedFeedEntry =
    | {
        kind: 'mention';
        ts: number;
        key: string;
        data: (typeof mentionItems)[number];
      }
    | {
        kind: 'dm';
        ts: number;
        key: string;
        data: (typeof dmItems)[number];
      }
    | {
        kind: 'friend_req';
        ts: number;
        key: string;
        data: FriendRequestRecord;
      }
    | {
        kind: 'star_tip';
        ts: number;
        key: string;
        data: StarTipInboxEntry;
      };

  const feedEntries = useMemo<UnifiedFeedEntry[]>(() => {
    const rows: UnifiedFeedEntry[] = [];
    if (tab === 'all' || tab === 'mentions') {
      for (const m of mentionItems) {
        rows.push({ kind: 'mention', ts: m.createdAt, key: `m_${m.id}`, data: m });
      }
    }
    if (tab === 'all' || tab === 'dms') {
      for (const req of incomingRequests) {
        rows.push({
          kind: 'friend_req',
          ts: req.createdAt || 0,
          key: `fr_${req.fromId}`,
          data: req,
        });
      }
      for (const d of dmItems) {
        rows.push({ kind: 'dm', ts: d.createdAt, key: `dm_${d.dmId}`, data: d });
      }
    }
    if (tab === 'all' || tab === 'stars') {
      for (const tip of receivedStarTips) {
        rows.push({ kind: 'star_tip', ts: tip.createdAt, key: `tip_${tip.id}`, data: tip });
      }
    }
    rows.sort((a, b) => b.ts - a.ts);
    return rows.slice(0, 45);
  }, [tab, mentionItems, incomingRequests, dmItems, receivedStarTips]);

  return (
    <>
      <Tooltip
        content={
          totalUnreadBadge > 0
            ? `${totalUnreadBadge} unread notification${totalUnreadBadge === 1 ? '' : 's'}`
            : 'Inbox & Alerts'
        }
        side="bottom"
      >
        <button
          ref={btnRef}
          type="button"
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (next) onInboxOpened();
              return next;
            });
          }}
          aria-label={
            totalUnreadBadge > 0
              ? `Inbox and Notifications (${totalUnreadBadge} unread)`
              : 'Inbox and Notifications'
          }
          className={`relative h-9 md:h-8 rounded-lg flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
            totalUnreadBadge > 0
              ? open
                ? 'px-2.5 bg-rose-500/25 border border-rose-400/50 text-white'
                : 'px-2.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-100'
              : open
                ? 'w-9 md:w-8 text-white bg-white/[0.16] border border-white/[0.12]'
                : 'w-9 md:w-8 text-white/65 hover:text-white hover:bg-white/[0.08] border border-transparent'
          }`}
        >
          {totalUnreadBadge > 0 ? (
            <>
              <span className="relative flex items-center justify-center">
                <Bell className="w-3.5 h-3.5 text-rose-300" />
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-rose-400"
                />
              </span>
              <span className="text-[11px] font-bold text-rose-100 tabular-nums leading-none">
                {totalUnreadBadge > 99 ? '99+' : totalUnreadBadge}
              </span>
            </>
          ) : (
            <Inbox className="w-4 h-4" />
          )}
        </button>
      </Tooltip>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            style={{ top: `${panelPos.top}px`, right: `${panelPos.right}px` }}
            className="fixed z-[120] w-[min(390px,calc(100vw-16px))] max-h-[min(560px,calc(100vh-80px))] flex flex-col rounded-2xl bg-[#0e1015]/95 backdrop-blur-2xl border border-white/[0.12] shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden text-white"
          >
            {/* Header */}
            <div className="px-3.5 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {totalUnreadBadge > 0 ? (
                  <Bell className="w-4 h-4 text-rose-300 shrink-0" />
                ) : (
                  <Inbox className="w-4 h-4 text-white/70 shrink-0" />
                )}
                <h3 className="text-sm font-semibold text-white truncate">Activity Inbox</h3>
                {totalUnreadBadge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-[10px] font-bold text-rose-200 tabular-nums">
                    {totalUnreadBadge} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onMarkAllRead()}
                  className="h-7 px-2 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-semibold text-white/85 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All Read</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Inbox"
                  className="w-7 h-7 rounded-md text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="px-3 py-2 border-b border-white/[0.07] flex flex-wrap items-center gap-1.5 sm:gap-1 shrink-0">
              {(
                [
                  { id: 'all' as InboxFilterTab, label: 'All' },
                  {
                    id: 'mentions' as InboxFilterTab,
                    label: 'Mentions',
                    badge: unreadMentionsCount,
                  },
                  {
                    id: 'dms' as InboxFilterTab,
                    label: 'DMs & Friends',
                    badge: unreadDmsCount + incomingRequests.length,
                  },
                  {
                    id: 'stars' as InboxFilterTab,
                    label: 'Stars',
                    badge: unreadTipsCount,
                  },
                ]
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`h-8 sm:h-7 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-black'
                        : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                          active ? 'bg-black/15 text-black' : 'bg-white/[0.16] text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Feed */}
            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
              {feedEntries.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-1.5">
                  <Inbox className="w-7 h-7 text-white/25 mx-auto" />
                  <p className="text-xs font-semibold text-white/65">
                    You&apos;re all caught up
                  </p>
                  <p className="text-[11px] text-white/40">
                    Mentions, unread DMs, friend requests, and Star tips appear here.
                  </p>
                </div>
              ) : (
                feedEntries.map((entry) => {
                  if (entry.kind === 'mention') {
                    const m = entry.data;
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => {
                          onJumpToChannelMessage(m.serverId, m.channelId, m.id);
                          setOpen(false);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          m.unread
                            ? 'bg-white/[0.07] border-white/[0.14] hover:bg-white/[0.11]'
                            : 'bg-white/[0.025] border-white/[0.05] hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/[0.08] text-white/80 flex items-center justify-center shrink-0 mt-0.5">
                          <AtSign className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white truncate">
                              {m.authorName}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {m.unread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                              <span className="text-[10px] text-white/40 tabular-nums">
                                {formatCompactTime(m.createdAt)}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-white/50 truncate">
                            {m.serverName} · #{m.channelName}
                          </p>
                          <p className="text-xs text-white/80 line-clamp-2 mt-0.5">
                            {m.preview}
                          </p>
                        </div>
                      </button>
                    );
                  }

                  if (entry.kind === 'dm') {
                    const d = entry.data;
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => {
                          if (d.isGroup) {
                            onOpenGroupDm?.(d.dmId);
                          } else {
                            onOpenDm(d.peerId, d.dmId);
                          }
                          setOpen(false);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          d.unread
                            ? 'bg-white/[0.07] border-white/[0.14] hover:bg-white/[0.11]'
                            : 'bg-white/[0.025] border-white/[0.05] hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/[0.08] text-white/80 flex items-center justify-center shrink-0 mt-0.5">
                          <MessageCircle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white truncate">
                              {d.peerName}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {d.unread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                              <span className="text-[10px] text-white/40 tabular-nums">
                                {formatCompactTime(d.createdAt)}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-white/50 truncate">
                            {d.isGroup
                              ? `Group DM · ${d.peerUsername}`
                              : `Direct Message · @${d.peerUsername}`}
                          </p>
                          <p className="text-xs text-white/80 line-clamp-2 mt-0.5">
                            {d.preview}
                          </p>
                        </div>
                      </button>
                    );
                  }

                  if (entry.kind === 'friend_req') {
                    const req = entry.data;
                    const sender = allUsersMap.get(req.fromId);
                    const senderName = sender?.displayName || sender?.username || 'Talky User';
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => {
                          onOpenFriendsPending();
                          setOpen(false);
                        }}
                        className="w-full text-left p-2.5 rounded-xl border bg-white/[0.07] border-white/[0.14] hover:bg-white/[0.11] transition-colors cursor-pointer flex items-start gap-2.5"
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/[0.08] text-white/80 flex items-center justify-center shrink-0 mt-0.5">
                          <UserPlus className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white truncate">
                              {senderName}
                            </span>
                            <span className="text-[10px] text-white/40 tabular-nums shrink-0">
                              {formatCompactTime(req.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-white/70 mt-0.5">
                            Sent you a friend request · Click to review
                          </p>
                        </div>
                      </button>
                    );
                  }

                  const tip = entry.data;
                  const isNewTip = tip.createdAt > inboxSeenAt;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => {
                        if (tip.serverId && tip.channelId && tip.messageId) {
                          onJumpToChannelMessage(tip.serverId, tip.channelId, tip.messageId);
                        } else {
                          onInspectProfile(tip.senderId);
                        }
                        setOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        isNewTip
                          ? 'bg-white/[0.07] border-white/[0.14] hover:bg-white/[0.11]'
                          : 'bg-white/[0.025] border-white/[0.05] hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-white/[0.08] text-white/80 flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {tip.senderName} tipped +{tip.amount.toLocaleString()} Stars
                          </span>
                          <span className="text-[10px] text-white/40 tabular-nums shrink-0">
                            {formatCompactTime(tip.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-white/75 line-clamp-2 mt-0.5">
                          {tip.preview
                            ? `"${tip.preview}"`
                            : 'Sent a Star gift to your profile'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* PWA / Desktop Notification Settings Bar */}
            <div className="px-3 py-2.5 border-t border-white/[0.08] bg-black/35 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {notifPermission === 'granted' ? (
                  <button
                    type="button"
                    onClick={() => togglePref('desktopEnabled')}
                    className={`h-7 px-2 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                      prefs.desktopEnabled
                        ? 'bg-white/[0.12] border-white/25 text-white'
                        : 'bg-white/[0.05] border-white/10 text-white/55'
                    }`}
                  >
                    {prefs.desktopEnabled ? (
                      <Bell className="w-3.5 h-3.5" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5" />
                    )}
                    <span>{prefs.desktopEnabled ? 'Push On' : 'Push Muted'}</span>
                  </button>
                ) : notifPermission === 'default' ? (
                  <button
                    type="button"
                    onClick={() => void handleEnableAlerts()}
                    className="h-7 px-2.5 rounded-md bg-white text-black hover:bg-neutral-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Enable Push Alerts</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-white/45 inline-flex items-center gap-1">
                    <BellOff className="w-3.5 h-3.5" />
                    <span>
                      {notifPermission === 'denied'
                        ? 'Alerts blocked in browser'
                        : 'Push unsupported'}
                    </span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => togglePref('soundEnabled')}
                  title={prefs.soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
                  className={`h-7 px-2 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    prefs.soundEnabled
                      ? 'bg-white/[0.1] border-white/15 text-white'
                      : 'bg-white/[0.04] border-white/10 text-white/50'
                  }`}
                >
                  {prefs.soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span>Chime</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {testAlertStatus && (
                  <span className="text-[10px] text-emerald-300 font-medium">
                    {testAlertStatus}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void handleTestAlert()}
                  className="h-7 px-2 rounded-md bg-white/[0.08] hover:bg-white/[0.16] border border-white/10 text-[11px] font-semibold text-white/85 whitespace-nowrap cursor-pointer"
                >
                  Test Alert
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
