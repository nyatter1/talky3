import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  AtSign,
  BarChart2,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  Compass,
  Crown,
  Download,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  PanelRight,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Snowflake,
  Sparkles,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useSnowMode, type SnowMode } from '../lib/snowfall';
import {
  DEFAULT_CROP,
  USER_STATUS_OPTIONS,
  updateUserStatus,
  type UserProfile,
  type UserStatus,
} from '../lib/storage';
import {
  DEFAULT_SERVER_ID,
  STATUS_SORT_RANK,
  completeServerOnboarding,
  createDefaultChannelItem,
  createDefaultServerProfile,
  isServerOwner,
  kickServerMember,
  leaveServer,
  resolveMemberPresence,
  saveServerItems,
  subscribeToGlobalServers,
  timeoutServerMember,
  updateMemberRoles,
  type EffectiveStatus,
  type GlobalServerEntry,
  type PresenceRecord,
  type ServerProfile,
} from '../lib/servers';
import {
  DM_SERVER_ID,
  EMPTY_SOCIAL_STATE,
  acceptFriendRequest,
  blockUser,
  buildSocialPermissionContext,
  cancelFriendRequest,
  computeDmPermission,
  computeFriendRequestPermission,
  declineFriendRequest,
  getDmChannelId,
  getSharedServers,
  hideDmThread,
  openOrCreateDmThread,
  recordDmMessageActivity,
  removeFriend,
  sendFriendRequest,
  subscribeToAllUsers,
  subscribeToUserSocialState,
  unblockUser,
  type SocialState,
} from '../lib/social';
import {
  buildRoleNamePresentation,
  canAccessServerSettings,
  canActOnMemberHierarchy,
  canAssignRoles,
  canAssignSpecificRole,
  canKickMembers,
  canManageChannels,
  canPinMessages,
  canTimeoutMembers,
  canUserViewChannel,
  getMemberHoistedRole,
  getMemberRoles,
  type ServerRole,
} from '../lib/roles';
import { buildUserNamePresentation } from '../lib/userStyles';
import { loadLocalOnboardingProgress } from '../lib/onboarding';
import {
  buildChannelTextPresentation,
  buildServerNameTextPresentation,
  hexToRgba,
  type ServerChannelItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import {
  DEFAULT_PROFILE_ANIMATION,
  DEFAULT_PROFILE_CLOSE_ANIMATION,
  getProfileAnimationById,
  getProfileCloseAnimationById,
} from '../lib/profileAnimations';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import { AvatarMedia } from './ProfileMedia';
import { ProfileCard, type ProfileSocialActions } from './ProfileCard';
import { FriendsView } from './FriendsView';
import { UserBadgesInline } from './BadgeStrip';
import { PresenceDot, RoleIconGlyph, STATUS_LABELS } from './StatusIndicator';
import {
  ChannelRowView,
  DividerRowView,
  duplicateSidebarItemInList,
  renderChannelGlyph,
  reorderSidebarItems,
  type DropPosition,
} from './ServerSidebarItemView';
import { ChannelDividerModal } from './ChannelDividerModal';
import { ChannelChatView, type DmChatContext } from './ChannelChatView';
import { CreateServerModal } from './CreateServerModal';
import { AccountSwitcherModal } from './AccountSwitcherModal';
import { InstallAppModal } from './PWAInstallModal';
import { ServerOnboardingModal } from './ServerOnboardingModal';
import { usePWAInstall } from '../lib/usePWAInstall';
import {
  GlobalServerDirectory,
  type DirectoryFilter,
} from './GlobalServerDirectory';
import { dbLimitToLast, dbOnValue, dbQuery, dbRef } from '../lib/rtdb';
import {
  compareMessageChronology,
  decodePushIdTimestamp,
  togglePinChannelMessage,
  type ChannelMessage,
} from '../lib/messages';
import {
  doesMessageMentionUser,
  loadChannelLastSeenMap,
  saveChannelLastSeenMap,
  type SilentMentionToast,
} from '../lib/mentions';
import { Tooltip } from './Tooltip';
import { TwemojiText } from './Twemoji';

interface AppShellPageProps {
  user: UserProfile;
  savedAccounts: UserProfile[];
  servers: ServerProfile[];
  server: ServerProfile;
  members: UserProfile[];
  presence: Record<string, PresenceRecord>;
  globalBadges?: GlobalBadge[];
  activeChannelId?: string | null;
  onSelectChannel?: (channelId: string | null) => void;
  onSelectServer: (serverId: string) => void;
  onServerCreated: (server: ServerProfile) => void;
  onSwitchAccount: (userId: string) => void;
  onAccountAdded: (user: UserProfile) => void;
  onRemoveAccount: (userId: string) => void;
  onOpenSettings: () => void;
  onOpenServerSettings: () => void;
}

type ActiveSpace = 'server' | 'dms' | 'discover';
type MobilePanel = 'browse' | 'chat' | 'members';

const MemberRow = memo(function MemberRow({
  member,
  status,
  customStatusText,
  customStatusEmoji,
  isOwner,
  isSelected,
  isOfflineGroup = false,
  taggedRole,
  globalBadges,
  onSelect,
}: {
  member: UserProfile;
  status: EffectiveStatus;
  customStatusText: string;
  customStatusEmoji: string | null;
  isOwner: boolean;
  isSelected: boolean;
  isOfflineGroup?: boolean;
  taggedRole?: ServerRole | null;
  globalBadges: GlobalBadge[];
  onSelect: (memberId: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const memberDeco = getAvatarDecorationById(member.avatarDecorationId);
  const memberDecoAsset = memberDeco?.items?.[0]?.asset ?? null;
  const memberNamePres = buildUserNamePresentation(member.nameStyle, { compact: true });
  const taggedPres = taggedRole ? buildRoleNamePresentation(taggedRole) : null;

  return (
    <button
      type="button"
      data-member-row="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onSelect(member.id)}
      className={`perf-row w-full px-2 py-1.5 rounded-md flex items-center gap-2.5 text-left transition-colors duration-100 cursor-pointer ${
        isSelected
          ? 'bg-white/[0.14] opacity-100'
          : isOfflineGroup
            ? 'opacity-50 hover:opacity-100 hover:bg-white/[0.08]'
            : 'hover:bg-white/[0.08]'
      }`}
    >
      <div className="relative shrink-0 overflow-visible">
        <AvatarMedia
          avatarUrl={member.avatarUrl}
          avatarColor={member.avatarColor}
          avatarCrop={member.avatarCrop}
          sizeClass="w-8 h-8"
          logoClass="w-6 h-6"
          decorationAsset={memberDecoAsset}
          decorationAnimate={hovered}
        />
        <PresenceDot
          status={status}
          size="sm"
          ringColor="#0b0b0b"
          className="absolute -bottom-0.5 -right-0.5 z-30"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`text-sm font-medium ${
              isOfflineGroup ? 'text-white/85' : 'text-white/95'
            } truncate ${memberNamePres.className}`}
            style={memberNamePres.style}
          >
            {member.displayName || member.username}
          </span>
          <UserBadgesInline
            badges={getUserEquippedBadges(globalBadges, member)}
            size="xs"
          />
          {isOwner && (
            <Tooltip content="Server Owner" side="top">
              <span className="shrink-0 inline-flex items-center">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
              </span>
            </Tooltip>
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
        {(customStatusText || customStatusEmoji) && (
          <p className="text-[11px] text-white/50 truncate leading-tight flex items-center gap-1">
            {customStatusEmoji && (
              <span className="shrink-0">
                <TwemojiText text={customStatusEmoji} />
              </span>
            )}
            {customStatusText && (
              <span className="truncate">
                <TwemojiText text={customStatusText} />
              </span>
            )}
          </p>
        )}
      </div>
    </button>
  );
});

const SelfUserDock = memo(function SelfUserDock({
  user,
  status,
  customStatusText,
  customStatusEmoji,
  decorationAsset,
  userPopupOpen,
  userBarBtnRef,
  snowMode,
  savedAccountsCount,
  onTogglePopup,
  onCycleSnow,
  onOpenSwitcher,
  onOpenSettings,
}: {
  user: UserProfile;
  status: EffectiveStatus;
  customStatusText: string;
  customStatusEmoji: string | null;
  decorationAsset: string | null;
  userPopupOpen: boolean;
  userBarBtnRef: React.RefObject<HTMLButtonElement | null>;
  snowMode: SnowMode;
  savedAccountsCount: number;
  onTogglePopup: () => void;
  onCycleSnow: () => void;
  onOpenSwitcher: () => void;
  onOpenSettings: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const selfNamePres = buildUserNamePresentation(user.nameStyle, { compact: true });

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative h-[52px] shrink-0 px-2.5 discord-glass-dock hidden md:flex items-center justify-between gap-2"
    >
      <Tooltip content="View Profile & Status" side="top">
        <button
          ref={userBarBtnRef}
          type="button"
          onClick={onTogglePopup}
          aria-expanded={userPopupOpen}
          className={`flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-md px-1 py-1 -mx-1 transition-colors cursor-pointer ${
            userPopupOpen ? 'bg-white/[0.12]' : 'hover:bg-white/[0.08]'
          }`}
        >
          <div className="relative shrink-0 overflow-visible">
            <AvatarMedia
              avatarUrl={user.avatarUrl}
              avatarColor={user.avatarColor}
              avatarCrop={user.avatarCrop}
              sizeClass="w-9 h-9"
              logoClass="w-7 h-7"
              decorationAsset={decorationAsset}
              decorationAnimate={hovered}
            />
            <PresenceDot
              status={status}
              size="sm"
              ringColor="#080808"
              className="absolute -bottom-0.5 -right-0.5 z-30"
            />
          </div>
          <div className="min-w-0">
            <p
              className={`text-[13px] font-semibold text-white leading-tight truncate ${selfNamePres.className}`}
              style={selfNamePres.style}
            >
              {user.displayName || user.username}
            </p>
            <p className="text-[11px] text-white/55 leading-tight truncate flex items-center gap-1">
              {customStatusText || customStatusEmoji ? (
                <>
                  {customStatusEmoji && (
                    <span className="shrink-0">
                      <TwemojiText text={customStatusEmoji} />
                    </span>
                  )}
                  {customStatusText && (
                    <span className="truncate">
                      <TwemojiText text={customStatusText} />
                    </span>
                  )}
                </>
              ) : (
                <span>{STATUS_LABELS[status]}</span>
              )}
            </p>
          </div>
        </button>
      </Tooltip>

      <div className="flex items-center gap-0.5 shrink-0">
        <Tooltip
          content={`Snowfall: ${snowMode === 'blizzard' ? 'Blizzard' : snowMode === 'gentle' ? 'Gentle' : 'Off'}`}
          side="top"
        >
          <button
            type="button"
            onClick={onCycleSnow}
            aria-label={`Snowfall mode: ${snowMode}. Click to switch.`}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              snowMode === 'off'
                ? 'text-white/40 hover:text-white hover:bg-white/[0.08]'
                : snowMode === 'blizzard'
                  ? 'text-white bg-white/[0.18] hover:bg-white/[0.26]'
                  : 'text-white/85 hover:text-white hover:bg-white/[0.1]'
            }`}
          >
            <Snowflake className="w-4 h-4" />
          </button>
        </Tooltip>
        <Tooltip content={`Switch Accounts (${savedAccountsCount})`} side="top">
          <button
            type="button"
            onClick={onOpenSwitcher}
            aria-label="Switch Accounts"
            className="relative w-8 h-8 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            {savedAccountsCount > 1 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-white text-[9px] font-bold text-black flex items-center justify-center tabular-nums">
                {savedAccountsCount}
              </span>
            )}
          </button>
        </Tooltip>
        <Tooltip content="User Settings" side="top">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="User Settings"
            className="w-8 h-8 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
});

export function AppShellPage({
  user,
  savedAccounts,
  servers,
  server,
  members,
  presence,
  globalBadges = [],
  activeChannelId: controlledChannelId,
  onSelectChannel,
  onSelectServer,
  onServerCreated,
  onSwitchAccount,
  onAccountAdded,
  onRemoveAccount,
  onOpenSettings,
  onOpenServerSettings,
}: AppShellPageProps) {
  const [activeSpace, setActiveSpace] = useState<ActiveSpace>('server');
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('chat');
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>('all');
  const [globalServers, setGlobalServers] = useState<GlobalServerEntry[]>([]);
  const [leavingServer, setLeavingServer] = useState(false);
  const [showMembers, setShowMembers] = useState(true);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [mobileEditChannels, setMobileEditChannels] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [accountSwitcherOpen, setAccountSwitcherOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const {
    isInstallable,
    isInstalled,
    installState,
    isInIframe,
    install: triggerPWAInstall,
  } = usePWAInstall();
  const [userPopupOpen, setUserPopupOpen] = useState(false);
  const [statusCustomInput, setStatusCustomInput] = useState(user.customStatusText ?? '');
  const [statusEmojiInput, setStatusEmojiInput] = useState(user.customStatusEmoji ?? '');
  const [savingStatus, setSavingStatus] = useState(false);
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
  const [channelMessages, setChannelMessages] = useState<ChannelMessage[]>([]);
  const [pinnedDrawerOpen, setPinnedDrawerOpen] = useState(false);
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [jumpTarget, setJumpTarget] = useState<{ messageId: string; nonce: number } | null>(
    null,
  );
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
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [dismissedOnboardingServerIds, setDismissedOnboardingServerIds] = useState<
    Record<string, boolean>
  >({});
  const [memberActionError, setMemberActionError] = useState('');
  const [confirmKickMemberId, setConfirmKickMemberId] = useState<string | null>(null);
  const [kickingMember, setKickingMember] = useState(false);
  const [timingOutMember, setTimingOutMember] = useState(false);
  const [channelViewMode, setChannelViewMode] = useState<'my' | 'all'>('my');

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [socialState, setSocialState] = useState<SocialState>(EMPTY_SOCIAL_STATE);
  const [dmView, setDmView] = useState<'friends' | 'chat'>('friends');
  const [activeDmPeerId, setActiveDmPeerId] = useState<string | null>(null);
  const [dmSidebarSearch, setDmSidebarSearch] = useState('');
  const [dmPickerOpen, setDmPickerOpen] = useState(false);
  const [showDmProfilePanel, setShowDmProfilePanel] = useState(true);
  const [socialBusyAction, setSocialBusyAction] = useState<string | null>(null);
  const [socialError, setSocialError] = useState('');

  const serverMenuRef = useRef<HTMLDivElement>(null);
  const dmPickerRef = useRef<HTMLDivElement>(null);
  const dmSearchInputRef = useRef<HTMLInputElement>(null);
  const popoutRef = useRef<HTMLDivElement>(null);
  const userPopupRef = useRef<HTMLDivElement>(null);
  const userBarBtnRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const pendingJumpChannelIdRef = useRef<string | null>(null);

  const sessionStartRef = useRef<number>(Date.now());
  const notifiedMsgIdsRef = useRef<Set<string>>(new Set());
  const [lastSeenMap, setLastSeenMap] = useState<Record<string, number>>(() =>
    loadChannelLastSeenMap(user.id),
  );
  const lastSeenMapRef = useRef(lastSeenMap);
  lastSeenMapRef.current = lastSeenMap;

  const [channelHeads, setChannelHeads] = useState<Record<string, ChannelMessage[]>>({});
  const [silentToasts, setSilentToasts] = useState<SilentMentionToast[]>([]);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'denied',
  );

  const [snowMode, , cycleSnowMode] = useSnowMode();

  const owner = isServerOwner(user, server);
  const canEditServer = canAccessServerSettings(user, server);
  const canEditChannels = canManageChannels(user, server);
  const canEditMemberRoles = canAssignRoles(user, server);
  const canPin = canPinMessages(user, server);
  const decoration = getAvatarDecorationById(user.avatarDecorationId);
  const decorationAsset = decoration?.items?.[0]?.asset ?? null;

  const channels = useMemo(
    () =>
      server.items.filter((it): it is ServerChannelItem => it.type === 'channel'),
    [server.items],
  );

  const visibleChannels = useMemo(
    () => channels.filter((c) => canUserViewChannel(user, server, c)),
    [channels, user, server],
  );

  useEffect(() => {
    setLastSeenMap(loadChannelLastSeenMap(user.id));
    notifiedMsgIdsRef.current.clear();
    setActiveDmPeerId(null);
    setDmView('friends');
    setSocialError('');
  }, [user.id]);

  useEffect(() => {
    return subscribeToAllUsers(setAllUsers);
  }, []);

  useEffect(() => {
    return subscribeToUserSocialState(user.id, setSocialState);
  }, [user.id]);

  useEffect(() => {
    setStatusCustomInput(user.customStatusText ?? '');
    setStatusEmojiInput(user.customStatusEmoji ?? '');
  }, [user.id, user.customStatusText, user.customStatusEmoji]);

  useEffect(() => {
    if (visibleChannels.length === 0) {
      if (activeChannelId !== null) setActiveChannelId(null);
      return;
    }
    const pendingJump = pendingJumpChannelIdRef.current;
    if (pendingJump && visibleChannels.some((c) => c.id === pendingJump)) {
      pendingJumpChannelIdRef.current = null;
      if (activeChannelId !== pendingJump) {
        setActiveChannelId(pendingJump);
      }
      return;
    }
    if (!activeChannelId || !visibleChannels.some((c) => c.id === activeChannelId)) {
      setActiveChannelId(visibleChannels[0].id);
    }
  }, [visibleChannels, activeChannelId]);

  const hasOnboarding = Boolean(server.onboarding?.enabled);
  const hasOnboardingPrompts = Boolean(
    server.onboarding?.enabled && server.onboarding.prompts.length > 0,
  );
  const userOnboardingProgress = useMemo(
    () =>
      server.onboardingProgress?.[user.id] ||
      loadLocalOnboardingProgress(server.id, user.id) ||
      null,
    [server.onboardingProgress, server.id, user.id],
  );
  const userOnboardingDone = useMemo(() => {
    if (!hasOnboarding) return true;
    return Boolean(userOnboardingProgress);
  }, [hasOnboarding, userOnboardingProgress]);
  const hasCustomChannelSelection = Boolean(
    hasOnboarding &&
      userOnboardingProgress?.customChannelsInitialized &&
      Array.isArray(userOnboardingProgress.selectedChannelIds) &&
      userOnboardingProgress.selectedChannelIds.length > 0,
  );
  const selectedChannelSet = useMemo(
    () =>
      hasCustomChannelSelection
        ? new Set(userOnboardingProgress?.selectedChannelIds || [])
        : null,
    [hasCustomChannelSelection, userOnboardingProgress],
  );

  useEffect(() => {
    setSelectedMemberId(null);
    setMemberActionError('');
    setConfirmKickMemberId(null);
    setUserPopupOpen(false);
    setServerMenuOpen(false);
    setPinnedDrawerOpen(false);
    setSearchDrawerOpen(false);
    setSearchQuery('');
  }, [server.id]);

  useEffect(() => {
    setMemberActionError('');
    setConfirmKickMemberId(null);
    setSocialError('');
    setSocialBusyAction(null);
  }, [selectedMemberId, activeDmPeerId]);

  useEffect(() => {
    if (
      activeSpace === 'server' &&
      hasOnboardingPrompts &&
      !owner &&
      !userOnboardingDone &&
      !dismissedOnboardingServerIds[server.id]
    ) {
      setOnboardingModalOpen(true);
    } else if (!hasOnboarding) {
      setOnboardingModalOpen(false);
    }
  }, [
    activeSpace,
    server.id,
    hasOnboarding,
    hasOnboardingPrompts,
    owner,
    userOnboardingDone,
    dismissedOnboardingServerIds,
  ]);

  useEffect(() => {
    setPinnedDrawerOpen(false);
    setSearchDrawerOpen(false);
    setSearchQuery('');
  }, [activeChannelId, activeDmPeerId, activeSpace, dmView]);

  useEffect(() => {
    if (!user?.id) return;
    return subscribeToGlobalServers(user, setGlobalServers);
  }, [user?.id, user?.email]);

  const activeChannel = useMemo(
    () => visibleChannels.find((c) => c.id === activeChannelId) ?? null,
    [visibleChannels, activeChannelId],
  );

  const allUsersMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of allUsers) map.set(u.id, u);
    for (const m of members) map.set(m.id, m);
    map.set(user.id, user);
    return map;
  }, [allUsers, members, user]);

  const activeDmPeer = useMemo(
    () => (activeDmPeerId ? allUsersMap.get(activeDmPeerId) ?? null : null),
    [activeDmPeerId, allUsersMap],
  );

  const activeDmId = useMemo(
    () => (activeDmPeer ? getDmChannelId(user.id, activeDmPeer.id) : null),
    [user.id, activeDmPeer],
  );

  const dmVirtualServer = useMemo<ServerProfile>(
    () => ({
      ...createDefaultServerProfile(),
      id: DM_SERVER_ID,
      name: 'Direct Messages',
      ownerId: user.id,
      ownerEmail: user.email,
    }),
    [user.id, user.email],
  );

  const dmVirtualChannel = useMemo<ServerChannelItem | null>(
    () =>
      activeDmPeer && activeDmId
        ? createDefaultChannelItem(0, {
            id: activeDmId,
            name: activeDmPeer.displayName || activeDmPeer.username,
          })
        : null,
    [activeDmPeer, activeDmId],
  );

  const visibleDmThreads = useMemo(
    () =>
      socialState.dmThreads.filter(
        (t) => !t.hidden && t.peerId !== user.id && allUsersMap.has(t.peerId),
      ),
    [socialState.dmThreads, user.id, allUsersMap],
  );

  const activeChannelRef = useRef({
    space: activeSpace,
    serverId: server.id,
    channelId: activeChannel?.id ?? null,
    dmView,
    dmId: activeDmId,
  });
  activeChannelRef.current = {
    space: activeSpace,
    serverId: server.id,
    channelId: activeChannel?.id ?? null,
    dmView,
    dmId: activeDmId,
  };

  const memberLookupRef = useRef<Map<string, UserProfile>>(new Map());
  useEffect(() => {
    memberLookupRef.current = allUsersMap;
  }, [allUsersMap]);

  function markChannelSeen(srvId: string, chId: string, ts = Date.now()) {
    const key = `${srvId}/${chId}`;
    setLastSeenMap((prev) => {
      if ((prev[key] ?? 0) >= ts) return prev;
      const next = { ...prev, [key]: ts };
      saveChannelLastSeenMap(user.id, next);
      return next;
    });
  }

  useEffect(() => {
    if (activeSpace !== 'server' || !activeChannel?.id) return;
    const srvId = server.id;
    const chId = activeChannel.id;

    const markVisible = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        markChannelSeen(srvId, chId, Date.now());
      }
    };
    markVisible();

    const onVis = () => markVisible();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [activeSpace, server.id, activeChannel?.id, user.id]);

  const activeDmThreadMeta = useMemo(
    () => (activeDmId ? visibleDmThreads.find((t) => t.dmId === activeDmId) ?? null : null),
    [visibleDmThreads, activeDmId],
  );

  useEffect(() => {
    if (activeSpace !== 'dms' || dmView !== 'chat' || !activeDmId) return;
    const ts = Math.max(Date.now(), activeDmThreadMeta?.lastMessageAt ?? 0);
    const markVisible = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        markChannelSeen(DM_SERVER_ID, activeDmId, ts);
      }
    };
    markVisible();

    const onVis = () => markVisible();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [activeSpace, dmView, activeDmId, activeDmThreadMeta?.lastMessageAt, user.id]);

  const watchTargetsKey = useMemo(() => {
    const keys: string[] = [];
    for (const srv of servers) {
      for (const item of srv.items || []) {
        if (item.type === 'channel' && canUserViewChannel(user, srv, item)) {
          keys.push(`${srv.id}/${item.id}`);
          if (keys.length >= 24) return keys.join('|');
        }
      }
    }
    return keys.join('|');
  }, [servers, user]);

  useEffect(() => {
    if (!user?.id) return;
    const unsubs: (() => void)[] = [];
    const seenKeys = new Set<string>();

    const targets: { srv: ServerProfile; ch: ServerChannelItem }[] = [];
    for (const srv of servers) {
      for (const item of srv.items || []) {
        if (item.type === 'channel' && canUserViewChannel(user, srv, item)) {
          targets.push({ srv, ch: item });
          if (targets.length >= 24) break;
        }
      }
      if (targets.length >= 24) break;
    }

    for (const { srv, ch } of targets) {
      const key = `${srv.id}/${ch.id}`;
      seenKeys.add(key);
      const q = dbQuery(dbRef(`messages/${srv.id}/${ch.id}`), dbLimitToLast(15));
      const unsub = dbOnValue(q, (snap) => {
        if (!snap.exists()) {
          setChannelHeads((prev) => (prev[key] ? { ...prev, [key]: [] } : prev));
          return;
        }
        const raw = snap.val() as Record<string, Partial<ChannelMessage>>;
        const list: ChannelMessage[] = [];
        for (const [id, entry] of Object.entries(raw)) {
          if (!entry || !entry.authorId) continue;
          const content = typeof entry.content === 'string' ? entry.content : '';
          const hasAttachments = Array.isArray(entry.attachments) && entry.attachments.length > 0;
          if (!content && !hasAttachments) continue;
          const pushTs = decodePushIdTimestamp(id);
          const rawTs = Number(entry.createdAt) || 0;
          const createdAt =
            pushTs && (!rawTs || Math.abs(rawTs - pushTs) > 60_000)
              ? pushTs
              : rawTs || pushTs || 0;
          list.push({
            id,
            serverId: entry.serverId || srv.id,
            channelId: entry.channelId || ch.id,
            authorId: entry.authorId,
            authorName: entry.authorName,
            authorUsername: entry.authorUsername,
            content,
            createdAt,
            replyTo: entry.replyTo ?? null,
            attachments: entry.attachments,
            mentions: entry.mentions,
          });
        }
        list.sort(compareMessageChronology);
        setChannelHeads((prev) => {
          const old = prev[key];
          if (
            old &&
            old.length === list.length &&
            old[old.length - 1]?.id === list[list.length - 1]?.id &&
            old[old.length - 1]?.content === list[list.length - 1]?.content
          ) {
            return prev;
          }
          return { ...prev, [key]: list };
        });

        const focused =
          activeChannelRef.current.space === 'server' &&
          activeChannelRef.current.serverId === srv.id &&
          activeChannelRef.current.channelId === ch.id &&
          (typeof document === 'undefined' || !document.hidden);

        const lastMsg = list[list.length - 1];
        if (focused && lastMsg) {
          markChannelSeen(srv.id, ch.id, Math.max(Date.now(), lastMsg.createdAt));
        }

        for (const msg of list) {
          if (msg.authorId === user.id) continue;
          if (msg.createdAt <= sessionStartRef.current) continue;
          if (notifiedMsgIdsRef.current.has(msg.id)) continue;
          if (!doesMessageMentionUser(msg, user)) continue;

          notifiedMsgIdsRef.current.add(msg.id);
          if (focused) continue;

          const authorProfile = memberLookupRef.current.get(msg.authorId);
          const authorName =
            authorProfile?.displayName ||
            authorProfile?.username ||
            msg.authorName ||
            msg.authorUsername ||
            'Someone';
          const previewText =
            msg.content ||
            (msg.attachments && msg.attachments.length > 0
              ? `Sent ${msg.attachments.length} attachment${msg.attachments.length > 1 ? 's' : ''}`
              : 'Mentioned you');

          const toastId = `toast_${msg.id}`;
          const newToast: SilentMentionToast = {
            id: toastId,
            serverId: srv.id,
            serverName: srv.name,
            channelId: ch.id,
            channelName: ch.name,
            authorId: msg.authorId,
            authorName,
            authorAvatarUrl: authorProfile?.avatarUrl ?? null,
            authorAvatarColor: authorProfile?.avatarColor ?? '#262626',
            preview: previewText.slice(0, 140),
            createdAt: msg.createdAt,
          };

          setSilentToasts((prev) => [newToast, ...prev.filter((t) => t.id !== toastId)].slice(0, 4));
          window.setTimeout(() => {
            setSilentToasts((prev) => prev.filter((t) => t.id !== toastId));
          }, 5500);

          if (
            typeof document !== 'undefined' &&
            document.hidden &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            try {
              const notif = new Notification(`${authorName} mentioned you in #${ch.name}`, {
                body: previewText.slice(0, 140),
                silent: true,
                icon: '/pwa-192x192.png',
                tag: msg.id,
              });
              notif.onclick = () => {
                window.focus();
                pendingJumpChannelIdRef.current = ch.id;
                setActiveSpace('server');
                onSelectServer(srv.id);
                setActiveChannelId(ch.id);
                setMobilePanel('chat');
                notif.close();
              };
            } catch {
              // Ignore restricted notification contexts
            }
          }
        }
      });
      unsubs.push(unsub);
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [watchTargetsKey, user.id]);

  const { unreadMentionsByChannel, unreadMentionsByServer, totalUnreadMentions } = useMemo(() => {
    const byChannel: Record<string, number> = {};
    const byServer: Record<string, number> = {};
    let total = 0;

    for (const [key, list] of Object.entries(channelHeads)) {
      const slashIdx = key.indexOf('/');
      if (slashIdx === -1) continue;
      const srvId = key.slice(0, slashIdx);
      const chId = key.slice(slashIdx + 1);

      const isFocused =
        activeSpace === 'server' &&
        srvId === server.id &&
        chId === activeChannel?.id &&
        (typeof document === 'undefined' || !document.hidden);
      if (isFocused) continue;

      const seenAt = lastSeenMap[key] ?? sessionStartRef.current;
      let count = 0;
      for (const msg of list) {
        if (
          msg.authorId !== user.id &&
          msg.createdAt > seenAt &&
          doesMessageMentionUser(msg, user)
        ) {
          count += 1;
        }
      }
      if (count > 0) {
        byChannel[key] = count;
        byServer[srvId] = (byServer[srvId] ?? 0) + count;
        total += count;
      }
    }

    return {
      unreadMentionsByChannel: byChannel,
      unreadMentionsByServer: byServer,
      totalUnreadMentions: total,
    };
  }, [channelHeads, lastSeenMap, activeSpace, server.id, activeChannel?.id, user]);

  const unreadDmCount = useMemo(() => {
    let count = 0;
    for (const thread of visibleDmThreads) {
      if (!thread.lastMessageSenderId || thread.lastMessageSenderId === user.id) continue;
      const focused =
        activeSpace === 'dms' &&
        dmView === 'chat' &&
        activeDmId === thread.dmId &&
        (typeof document === 'undefined' || !document.hidden);
      if (focused) continue;
      const seenAt = lastSeenMap[`${DM_SERVER_ID}/${thread.dmId}`] ?? 0;
      if (thread.lastMessageAt > seenAt) count += 1;
    }
    return count;
  }, [visibleDmThreads, user.id, activeSpace, dmView, activeDmId, lastSeenMap]);

  const totalDmNotifications = socialState.incomingRequests.length + unreadDmCount;
  const totalAppNotifications = totalUnreadMentions + totalDmNotifications;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = totalAppNotifications > 0 ? `(${totalAppNotifications}) Talky v3` : 'Talky v3';
    return () => {
      document.title = 'Talky v3';
    };
  }, [totalAppNotifications]);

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
        dmPickerOpen &&
        dmPickerRef.current &&
        !dmPickerRef.current.contains(e.target as Node)
      ) {
        setDmPickerOpen(false);
      }
      if (
        userPopupOpen &&
        userPopupRef.current &&
        !userPopupRef.current.contains(e.target as Node) &&
        (!userBarBtnRef.current || !userBarBtnRef.current.contains(e.target as Node))
      ) {
        setUserPopupOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setServerMenuOpen(false);
        setDmPickerOpen(false);
        setSelectedMemberId(null);
        setUserPopupOpen(false);
        setPinnedDrawerOpen(false);
        setSearchDrawerOpen(false);
      }
      const hasSearchableChat =
        (activeSpace === 'server' && Boolean(activeChannel)) ||
        (activeSpace === 'dms' && dmView === 'chat' && Boolean(activeDmPeer));
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && hasSearchableChat) {
        e.preventDefault();
        setPinnedDrawerOpen(false);
        setSearchDrawerOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [serverMenuOpen, dmPickerOpen, userPopupOpen, activeSpace, activeChannel, dmView, activeDmPeer]);

  const pinnedMessages = useMemo(
    () =>
      channelMessages
        .filter((m) => m.pinned)
        .sort((a, b) => (b.pinnedAt || b.createdAt) - (a.pinnedAt || a.createdAt)),
    [channelMessages],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const fromFilters: string[] = [];
    const hasFilters: string[] = [];
    let pinnedOnly = false;
    const textTerms: string[] = [];

    for (const tok of tokens) {
      if (tok.startsWith('from:') && tok.length > 5) {
        fromFilters.push(tok.slice(5));
      } else if (tok.startsWith('has:') && tok.length > 4) {
        hasFilters.push(tok.slice(4));
      } else if (tok === 'pinned:true') {
        pinnedOnly = true;
      } else {
        textTerms.push(tok);
      }
    }

    const matches: ChannelMessage[] = [];
    for (let i = channelMessages.length - 1; i >= 0; i -= 1) {
      const m = channelMessages[i];
      if (pinnedOnly && !m.pinned) continue;

      if (fromFilters.length > 0) {
        const profile = memberLookupRef.current.get(m.authorId);
        const names = [
          profile?.displayName,
          profile?.username,
          m.authorName,
          m.authorUsername,
        ]
          .filter(Boolean)
          .map((s) => s!.toLowerCase());
        if (!fromFilters.every((f) => names.some((n) => n.includes(f)))) continue;
      }

      if (hasFilters.length > 0) {
        const ok = hasFilters.every((hf) => {
          if (hf === 'image' || hf === 'img') {
            return Boolean(m.attachments?.some((a) => a.kind === 'image'));
          }
          if (hf === 'video' || hf === 'vid') {
            return Boolean(m.attachments?.some((a) => a.kind === 'video'));
          }
          if (hf === 'poll') return Boolean(m.poll);
          if (hf === 'link' || hf === 'url') return /https?:\/\//i.test(m.content);
          return true;
        });
        if (!ok) continue;
      }

      if (textTerms.length > 0) {
        const haystack = [
          m.content,
          m.poll?.question ?? '',
          ...(m.poll?.options.map((o) => o.text) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!textTerms.every((t) => haystack.includes(t))) continue;
      }

      matches.push(m);
      if (matches.length >= 40) break;
    }
    return matches;
  }, [channelMessages, searchQuery]);

  const { onlineMembers, offlineMembers, roleGroups, ungroupedOnline } = useMemo(() => {
    const allMembers = members.some((m) => m.id === user.id)
      ? members
      : [user, ...members];

    type MemberWithPresence = {
      member: UserProfile;
      status: EffectiveStatus;
      isActive: boolean;
      customStatusText: string;
      customStatusEmoji: string | null;
    };

    const online: MemberWithPresence[] = [];
    const offline: MemberWithPresence[] = [];

    for (const member of allMembers) {
      const resolved = resolveMemberPresence(member, presence, user.id, {
        friendIds: socialState.friendIds,
      });
      const entry: MemberWithPresence = {
        member,
        ...resolved,
      };
      if (resolved.isActive) {
        online.push(entry);
      } else {
        offline.push(entry);
      }
    }

    const sortByStatusThenName = (a: MemberWithPresence, b: MemberWithPresence) => {
      const rankDiff = STATUS_SORT_RANK[a.status] - STATUS_SORT_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      return (a.member.displayName || a.member.username).localeCompare(
        b.member.displayName || b.member.username,
      );
    };

    online.sort(sortByStatusThenName);
    offline.sort(sortByStatusThenName);

    const groupsMap = new Map<string, { role: ServerRole; entries: MemberWithPresence[] }>();
    for (const role of server.roles || []) {
      if (role.hoist) {
        groupsMap.set(role.id, { role, entries: [] });
      }
    }

    const ungrouped: MemberWithPresence[] = [];
    for (const entry of online) {
      const hoisted = getMemberHoistedRole(server, entry.member.id);
      if (hoisted && groupsMap.has(hoisted.id)) {
        groupsMap.get(hoisted.id)!.entries.push(entry);
      } else {
        ungrouped.push(entry);
      }
    }

    const groups = Array.from(groupsMap.values()).filter((g) => g.entries.length > 0);
    for (const g of groups) {
      g.entries.sort(sortByStatusThenName);
    }

    return {
      onlineMembers: online,
      offlineMembers: offline,
      roleGroups: groups,
      ungroupedOnline: ungrouped,
    };
  }, [members, presence, user, server, socialState.friendIds]);

  const selfPresence = useMemo(
    () => resolveMemberPresence(user, presence, user.id),
    [user, presence],
  );

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    if (selectedMemberId === user.id) return user;
    return allUsersMap.get(selectedMemberId) ?? null;
  }, [selectedMemberId, allUsersMap, user]);

  const selectedMemberPresence = useMemo(() => {
    if (!selectedMember) return null;
    return resolveMemberPresence(selectedMember, presence, user.id, {
      friendIds: socialState.friendIds,
    });
  }, [selectedMember, presence, user.id, socialState.friendIds]);

  const activeDmPeerPresence = useMemo(() => {
    if (!activeDmPeer) return null;
    return resolveMemberPresence(activeDmPeer, presence, user.id, {
      friendIds: socialState.friendIds,
    });
  }, [activeDmPeer, presence, user.id, socialState.friendIds]);

  function handleOpenDm(peer: UserProfile) {
    if (!peer || peer.id === user.id) return;
    const dmId = getDmChannelId(user.id, peer.id);
    setActiveSpace('dms');
    setDmView('chat');
    setActiveDmPeerId(peer.id);
    setSelectedMemberId(null);
    setDmPickerOpen(false);
    setDmSidebarSearch('');
    setMobilePanel('chat');
    markChannelSeen(DM_SERVER_ID, dmId, Date.now());
    void openOrCreateDmThread(user, peer);
  }

  function buildSocialActionsForTarget(
    target: UserProfile,
    options?: { includeMessage?: boolean },
  ): ProfileSocialActions | undefined {
    if (!target || target.id === user.id) return undefined;
    const ctx = buildSocialPermissionContext(
      user.id,
      target.id,
      socialState,
      globalServers,
      servers,
    );
    const dmPerm = computeDmPermission(user, target, ctx);
    const friendPerm = computeFriendRequestPermission(user, target, ctx);
    const mutualServers = getSharedServers(
      user.id,
      target.id,
      globalServers,
      servers,
      { excludeDefaultHq: true },
    );

    const runAction = async (
      actionKey: string,
      fn: () => Promise<{ ok: boolean; error?: string }>,
    ) => {
      if (socialBusyAction) return;
      setSocialError('');
      setSocialBusyAction(actionKey);
      const res = await fn();
      setSocialBusyAction(null);
      if (!res.ok && res.error) {
        setSocialError(res.error);
      }
    };

    return {
      areFriends: ctx.areFriends,
      incomingRequest: Boolean(ctx.hasIncomingRequest),
      outgoingRequest: Boolean(ctx.hasOutgoingRequest),
      isBlocked: ctx.hasBlockedTarget,
      isBlockedByTarget: ctx.isBlockedByTarget,
      dmAllowed: dmPerm.allowed,
      dmReason: dmPerm.reason,
      friendAllowed: friendPerm.allowed,
      friendReason: friendPerm.reason,
      mutualServerNames: mutualServers.map((s) => s.name),
      busyAction: socialBusyAction,
      actionError: socialError,
      onMessage:
        options?.includeMessage === false ? undefined : () => handleOpenDm(target),
      onAddFriend: () =>
        void runAction('add', () => sendFriendRequest(user, target, ctx)),
      onAcceptFriend: () =>
        void runAction('accept', () => acceptFriendRequest(user, target.id)),
      onDeclineFriend: () =>
        void runAction('decline', () => declineFriendRequest(user, target.id)),
      onCancelFriend: () =>
        void runAction('cancel', () => cancelFriendRequest(user, target.id)),
      onRemoveFriend: () =>
        void runAction('remove', () => removeFriend(user, target.id)),
      onBlock: () =>
        void runAction('block', () => blockUser(user, target.id)),
      onUnblock: () =>
        void runAction('unblock', () => unblockUser(user, target.id)),
    };
  }

  const dmQuickResults = useMemo(() => {
    const q = dmSidebarSearch.trim().replace(/^@+/, '').toLowerCase();
    return allUsers
      .filter((u) => u.id !== user.id && !socialState.blockedIds.has(u.id))
      .filter((u) => {
        if (!q) return socialState.friendIds.has(u.id);
        return (
          u.username.toLowerCase().includes(q) ||
          (u.displayName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [allUsers, user.id, socialState.blockedIds, socialState.friendIds, dmSidebarSearch]);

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

  async function handleToggleSelectedMemberRole(targetUserId: string, roleId: string) {
    if (!canEditMemberRoles) return;
    setMemberActionError('');
    const targetMember =
      targetUserId === user.id
        ? user
        : members.find((m) => m.id === targetUserId) ?? null;
    if (!canActOnMemberHierarchy(user, server, targetUserId, targetMember)) {
      setMemberActionError(
        'You cannot modify roles for a member ranked equal to or higher than you.',
      );
      return;
    }
    const targetRole = (server.roles || []).find((r) => r.id === roleId);
    if (!targetRole || !canAssignSpecificRole(user, server, targetRole)) {
      setMemberActionError(
        `You cannot toggle "${targetRole?.name || 'this role'}" because it is ranked at or above your highest role.`,
      );
      return;
    }

    const current = server.memberRoles?.[targetUserId] || [];
    const nextIds = current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];
    const res = await updateMemberRoles(user, server, targetUserId, nextIds);
    if (!res.ok && res.error) {
      setMemberActionError(res.error);
    }
  }

  async function handleKickSelectedMember(target: UserProfile) {
    if (kickingMember) return;
    setMemberActionError('');
    setKickingMember(true);
    const res = await kickServerMember(user, server, target);
    setKickingMember(false);
    if (!res.ok) {
      setMemberActionError(res.error || 'Could not kick member.');
      setConfirmKickMemberId(null);
      return;
    }
    setConfirmKickMemberId(null);
    setSelectedMemberId(null);
  }

  async function handleTimeoutSelectedMember(target: UserProfile, durationMs: number) {
    if (timingOutMember) return;
    setMemberActionError('');
    setTimingOutMember(true);
    const res = await timeoutServerMember(user, server, target, durationMs);
    setTimingOutMember(false);
    if (!res.ok) {
      setMemberActionError(res.error || 'Could not update timeout.');
    }
  }

  async function handleQuickStatusChange(nextStatus: UserStatus) {
    if (savingStatus) return;
    setSavingStatus(true);
    await updateUserStatus(user, nextStatus, statusCustomInput, statusEmojiInput || null);
    setSavingStatus(false);
  }

  async function handleSaveCustomStatus() {
    if (savingStatus) return;
    setSavingStatus(true);
    await updateUserStatus(
      user,
      user.status ?? 'online',
      statusCustomInput,
      statusEmojiInput || null,
    );
    setSavingStatus(false);
  }

  async function handleClearCustomStatus() {
    if (savingStatus) return;
    setSavingStatus(true);
    setStatusCustomInput('');
    setStatusEmojiInput('');
    await updateUserStatus(user, user.status ?? 'online', '', null);
    setSavingStatus(false);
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

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1 || window.innerWidth >= 768) return;
    if (selectedMemberId || itemModal || createServerOpen || serverMenuOpen) {
      touchStartRef.current = null;
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('input, textarea, select, [data-reaction-picker="true"]')) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1 || window.innerWidth >= 768) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 68 || Math.abs(dy) > 52 || Math.abs(dx) < Math.abs(dy) * 1.55) {
      return;
    }

    if (dx > 0) {
      if (mobilePanel === 'members') {
        setMobilePanel('chat');
      } else if (mobilePanel === 'chat') {
        setMobilePanel('browse');
      }
    } else {
      if (mobilePanel === 'browse') {
        setMobilePanel('chat');
      } else if (mobilePanel === 'chat' && activeSpace === 'server') {
        setMobilePanel('members');
      }
    }
  }

  const isChannelVisibleInSidebar = (item: ServerChannelItem) => {
    if (!canUserViewChannel(user, server, item)) return false;
    if (channelViewMode === 'my' && selectedChannelSet) {
      if (item.id === activeChannel?.id) return true;
      if ((unreadMentionsByChannel[`${server.id}/${item.id}`] ?? 0) > 0) return true;
      return selectedChannelSet.has(item.id);
    }
    return true;
  };

  // Count visible channels belonging to each divider section
  const dividerHiddenCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let currentDividerId: string | null = null;

    for (const item of server.items) {
      if (item.type === 'divider') {
        currentDividerId = item.id;
        counts[currentDividerId] = 0;
      } else if (currentDividerId && isChannelVisibleInSidebar(item)) {
        counts[currentDividerId] = (counts[currentDividerId] || 0) + 1;
      }
    }

    return counts;
  }, [server, user, channelViewMode, selectedChannelSet, activeChannel?.id, unreadMentionsByChannel]);

  // Compute visible items taking channel access rules, My Channels mode, and collapsible dividers into account
  const renderedSidebarItems = useMemo(() => {
    const rawTotalPerDivider: Record<string, number> = {};
    let scanDividerId: string | null = null;
    for (const item of server.items) {
      if (item.type === 'divider') {
        scanDividerId = item.id;
        rawTotalPerDivider[scanDividerId] = 0;
      } else if (scanDividerId) {
        rawTotalPerDivider[scanDividerId] = (rawTotalPerDivider[scanDividerId] || 0) + 1;
      }
    }

    const output: ServerSidebarItem[] = [];
    let currentDividerCollapsed = false;

    for (const item of server.items) {
      if (item.type === 'divider') {
        const hadChannels = (rawTotalPerDivider[item.id] ?? 0) > 0;
        const visibleUnder = dividerHiddenCounts[item.id] ?? 0;
        if (hadChannels && visibleUnder === 0) {
          currentDividerCollapsed = true;
          continue;
        }
        currentDividerCollapsed = Boolean(collapsedDividerIds[item.id]);
        output.push(item);
      } else if (!currentDividerCollapsed && isChannelVisibleInSidebar(item)) {
        output.push(item);
      }
    }

    return output;
  }, [
    server,
    user,
    collapsedDividerIds,
    dividerHiddenCounts,
    channelViewMode,
    selectedChannelSet,
    activeChannel?.id,
    unreadMentionsByChannel,
  ]);

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 md:static md:h-dvh w-full overflow-hidden flex flex-col md:flex-row select-none discord-glass-backdrop"
    >
      {/* Browse Column Pair: 72px Server Rail + 240px (or flex-1 on mobile) Channel/DM Sidebar */}
      <div
        className={`${
          mobilePanel === 'browse' ? 'flex flex-1 min-h-0' : 'hidden md:flex'
        } md:flex-none md:h-full`}
      >
      {/* Far-left classic Discord 72px rail */}
      <nav
        aria-label="Servers and Direct Messages"
        className="w-[72px] shrink-0 h-full discord-glass-rail flex flex-col items-center pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-3 gap-2"
      >
        {/* Direct Messages button */}
        <div className="relative w-full flex items-center justify-center group">
          <span
            aria-hidden="true"
            className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
              activeSpace === 'dms'
                ? 'h-10 opacity-100'
                : totalDmNotifications > 0
                  ? 'h-2.5 opacity-100'
                  : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
            }`}
          />
          <div className="relative w-12 h-12 shrink-0">
            <Tooltip content="Direct Messages" side="right">
              <button
                type="button"
                onClick={() => {
                  setActiveSpace('dms');
                  setSelectedMemberId(null);
                  setServerMenuOpen(false);
                }}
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
            </Tooltip>
            {totalDmNotifications > 0 && (
              <span
                aria-label={`${totalDmNotifications} direct message or friend notifications`}
                className="pointer-events-none absolute -right-0.5 -bottom-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-[#080808] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-[0_0_8px_rgba(244,63,94,0.6)]"
              >
                {totalDmNotifications > 99 ? '99+' : totalDmNotifications}
              </span>
            )}
          </div>
        </div>

        {/* Classic Discord horizontal separator */}
        <div className="w-8 h-[2px] rounded-full bg-white/[0.12] shrink-0" />

        {/* Joined & Personal Servers */}
        <div className="w-full flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col items-center gap-2 pb-2">
          {servers.map((srv) => {
            const isActiveSrv = activeSpace === 'server' && srv.id === server.id;
            const srvMentions = unreadMentionsByServer[srv.id] ?? 0;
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
                      : srvMentions > 0
                        ? 'h-2.5 opacity-100'
                        : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
                  }`}
                />
                <div className="relative w-12 h-12 shrink-0">
                  <Tooltip content={srv.name} side="right">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSpace('server');
                        onSelectServer(srv.id);
                      }}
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
                  </Tooltip>
                  {srvMentions > 0 && (
                    <span
                      aria-label={`${srvMentions} unread mention${srvMentions === 1 ? '' : 's'} in ${srv.name}`}
                      className="pointer-events-none absolute -right-0.5 -bottom-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-[#080808] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-[0_0_8px_rgba(244,63,94,0.6)]"
                    >
                      {srvMentions > 99 ? '99+' : srvMentions}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Create Personal Server (+) Button */}
          <div className="relative w-full flex items-center justify-center group shrink-0">
            <Tooltip content="Add a Server" side="right">
              <button
                type="button"
                onClick={() => setCreateServerOpen(true)}
                aria-label="Add a Server"
                className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-white/[0.06] hover:bg-white/[0.16] border border-white/[0.1] hover:border-white/40 text-white/75 hover:text-white flex items-center justify-center transition-all duration-100 cursor-pointer"
              >
                <Plus className="w-5 h-5" />
              </button>
            </Tooltip>
          </div>

          {/* Explore Public Servers (Classic Discord Compass Button) */}
          <div className="relative w-full flex items-center justify-center group shrink-0">
            <span
              aria-hidden="true"
              className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-100 ${
                activeSpace === 'discover'
                  ? 'h-10 opacity-100'
                  : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
              }`}
            />
            <Tooltip content="Explore Public Servers" side="right">
              <button
                type="button"
                onClick={() => {
                  setActiveSpace('discover');
                  setSelectedMemberId(null);
                  setServerMenuOpen(false);
                  setMobilePanel('chat');
                }}
                aria-label="Explore Public Servers"
                className={`w-12 h-12 flex items-center justify-center transition-all duration-100 cursor-pointer ${
                  activeSpace === 'discover'
                    ? 'rounded-[16px] bg-white/[0.2] border border-white/45 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]'
                    : 'rounded-[24px] hover:rounded-[16px] bg-white/[0.06] hover:bg-white/[0.16] border border-white/[0.1] hover:border-white/40 text-white/75 hover:text-white'
                }`}
              >
                <Compass className="w-5 h-5" />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Download / Install App pinned cleanly to bottom of rail */}
        {!isInstalled && (
          <div className="w-full pt-1 pb-3 flex flex-col items-center gap-2 border-t border-white/[0.06] shrink-0">
            <Tooltip
              content={
                installState === 'installing'
                  ? 'Confirming app install...'
                  : 'Download / Install App'
              }
              side="right"
            >
              <button
                type="button"
                onClick={async () => {
                  if (isInIframe || !isInstallable || installState === 'installing') {
                    setInstallModalOpen(true);
                    return;
                  }
                  const accepted = await triggerPWAInstall();
                  if (!accepted) {
                    setInstallModalOpen(true);
                  }
                }}
                aria-label="Download / Install App"
                className="relative w-11 h-11 rounded-[22px] hover:rounded-[14px] bg-white/[0.06] hover:bg-white/[0.16] border border-white/[0.1] hover:border-white/40 text-white/75 hover:text-white flex items-center justify-center transition-all duration-100 cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        )}
      </nav>

      {/* Classic Discord 240px left sidebar (expands to fill remaining width on mobile browse mode) */}
      <aside
        style={{
          backgroundColor:
            activeSpace === 'server' && theme.sidebarColor !== '#121318'
              ? hexToRgba(theme.sidebarColor, Math.min(0.82, Math.max(0.55, theme.surfaceOpacity)))
              : undefined,
        }}
        className="flex-1 min-w-0 md:flex-none md:w-[240px] shrink-0 h-full discord-glass-sidebar flex flex-col relative pt-[env(safe-area-inset-top)] md:pt-0"
      >
        {activeSpace === 'dms' ? (
          <>
            {/* Classic Discord DM Search Header */}
            <div
              ref={dmPickerRef}
              className="h-12 shrink-0 px-2.5 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center relative"
            >
              <button
                type="button"
                onClick={() => {
                  setDmPickerOpen(true);
                  requestAnimationFrame(() => dmSearchInputRef.current?.focus());
                }}
                className="w-full h-7 px-2.5 rounded bg-black/50 hover:bg-black/65 border border-white/[0.08] text-xs text-white/45 hover:text-white/70 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="truncate">Find or start a conversation</span>
                <Search className="w-3.5 h-3.5 shrink-0" />
              </button>

              {dmPickerOpen && (
                <div className="absolute left-2 right-2 top-[52px] z-50 discord-glass-popover rounded-xl p-2 space-y-2 shadow-2xl">
                  <div className="flex items-center gap-1.5 rounded-lg bg-black/50 border border-white/15 px-2.5 h-8">
                    <Search className="w-3.5 h-3.5 text-white/45 shrink-0" />
                    <input
                      ref={dmSearchInputRef}
                      type="text"
                      value={dmSidebarSearch}
                      onChange={(e) => setDmSidebarSearch(e.target.value)}
                      placeholder="Type a username..."
                      className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/35 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setDmPickerOpen(false);
                        setDmSidebarSearch('');
                      }}
                      aria-label="Close quick switcher"
                      className="text-white/45 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {dmQuickResults.length === 0 ? (
                      <p className="py-4 text-center text-[11px] text-white/45">
                        {dmSidebarSearch.trim()
                          ? 'No matching users found'
                          : 'No friends yet — add someone in Friends'}
                      </p>
                    ) : (
                      dmQuickResults.map((candidate) => {
                        const resolved = resolveMemberPresence(candidate, presence, user.id, {
                          friendIds: socialState.friendIds,
                        });
                        return (
                          <button
                            key={candidate.id}
                            type="button"
                            onClick={() => handleOpenDm(candidate)}
                            className="w-full px-2 py-1.5 rounded-lg hover:bg-white/[0.1] flex items-center gap-2 text-left transition-colors cursor-pointer"
                          >
                            <div className="relative shrink-0 overflow-visible">
                              <AvatarMedia
                                avatarUrl={candidate.avatarUrl}
                                avatarColor={candidate.avatarColor}
                                avatarCrop={candidate.avatarCrop}
                                sizeClass="w-7 h-7"
                                logoClass="w-4 h-4"
                              />
                              <PresenceDot
                                status={resolved.status}
                                size="xs"
                                ringColor="#121212"
                                className="absolute -bottom-0.5 -right-0.5 z-30"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {candidate.displayName || candidate.username}
                              </p>
                              <p className="text-[10px] text-white/45 truncate">
                                @{candidate.username}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Friends & Direct Messages Sidebar List */}
            <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setDmView('friends');
                  setMobilePanel('chat');
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-[14px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  dmView === 'friends'
                    ? 'bg-white/[0.14] text-white font-semibold'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="truncate">Friends</span>
                </span>
                {socialState.incomingRequests.length > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {socialState.incomingRequests.length}
                  </span>
                )}
              </button>

              <div className="space-y-1">
                <div className="px-2 py-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/45">
                    Direct Messages
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDmPickerOpen(true);
                      requestAnimationFrame(() => dmSearchInputRef.current?.focus());
                    }}
                    title="Create DM"
                    aria-label="Create DM"
                    className="w-5 h-5 rounded flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.1] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {visibleDmThreads.length === 0 ? (
                  <div className="px-2.5 py-4 text-center space-y-1">
                    <p className="text-xs text-white/45">No conversations yet.</p>
                    <p className="text-[11px] text-white/30">
                      Open Friends or click a member to start a DM.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {visibleDmThreads.map((thread) => {
                      const peer = allUsersMap.get(thread.peerId);
                      if (!peer) return null;
                      const isActive =
                        dmView === 'chat' && activeDmPeerId === peer.id;
                      const resolved = resolveMemberPresence(peer, presence, user.id, {
                        friendIds: socialState.friendIds,
                      });
                      const deco = getAvatarDecorationById(peer.avatarDecorationId);
                      const decoAsset = deco?.items?.[0]?.asset ?? null;
                      const peerNamePres = buildUserNamePresentation(peer.nameStyle, {
                        compact: true,
                      });
                      const isUnread =
                        Boolean(thread.lastMessageSenderId) &&
                        thread.lastMessageSenderId !== user.id &&
                        !isActive &&
                        thread.lastMessageAt >
                          (lastSeenMap[`${DM_SERVER_ID}/${thread.dmId}`] ?? 0);

                      return (
                        <div
                          key={thread.dmId}
                          className={`group relative rounded-lg flex items-center gap-1 pr-1 transition-colors ${
                            isActive
                              ? 'bg-white/[0.14] text-white'
                              : 'hover:bg-white/[0.07] text-white/75 hover:text-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleOpenDm(peer)}
                            className="flex-1 min-w-0 px-2 py-1.5 flex items-center gap-2.5 text-left cursor-pointer"
                          >
                            <div className="relative shrink-0 overflow-visible">
                              <AvatarMedia
                                avatarUrl={peer.avatarUrl}
                                avatarColor={peer.avatarColor}
                                avatarCrop={peer.avatarCrop}
                                sizeClass="w-8 h-8"
                                logoClass="w-5 h-5"
                                decorationAsset={decoAsset}
                              />
                              <PresenceDot
                                status={resolved.status}
                                size="sm"
                                ringColor="#0b0b0b"
                                className="absolute -bottom-0.5 -right-0.5 z-30"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`text-[13px] truncate ${
                                    isUnread ? 'font-bold text-white' : 'font-medium'
                                  } ${peerNamePres.className}`}
                                  style={peerNamePres.style}
                                >
                                  {peer.displayName || peer.username}
                                </span>
                                {isUnread && (
                                  <span
                                    aria-label="Unread direct message"
                                    className="w-2 h-2 rounded-full bg-white shrink-0"
                                  />
                                )}
                              </div>
                              {(resolved.customStatusText ||
                                resolved.customStatusEmoji ||
                                thread.lastMessageText) && (
                                <p className="text-[11px] text-white/45 truncate leading-tight">
                                  {resolved.customStatusText || resolved.customStatusEmoji ? (
                                    <span className="inline-flex items-center gap-1">
                                      {resolved.customStatusEmoji && (
                                        <TwemojiText text={resolved.customStatusEmoji} />
                                      )}
                                      {resolved.customStatusText && (
                                        <TwemojiText text={resolved.customStatusText} />
                                      )}
                                    </span>
                                  ) : (
                                    thread.lastMessageText
                                  )}
                                </p>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void hideDmThread(user.id, thread.dmId);
                              if (isActive) {
                                setActiveDmPeerId(null);
                                setDmView('friends');
                              }
                            }}
                            title="Close DM"
                            aria-label={`Close DM with ${peer.displayName || peer.username}`}
                            className="w-6 h-6 rounded flex items-center justify-center text-white/40 hover:text-white opacity-70 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : activeSpace === 'discover' ? (
          <>
            <div className="h-12 shrink-0 px-4 border-b border-black/50 shadow-[0_1px_0_rgba(255,255,255,0.05)] flex items-center gap-2">
              <Compass className="w-4 h-4 text-white/85 shrink-0" />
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
                      onClick={() => {
                        setDirectoryFilter(tab.id);
                        setMobilePanel('chat');
                      }}
                      className={`w-full px-3 py-2.5 md:py-2 rounded-lg text-[13px] font-medium flex items-center justify-between transition-colors cursor-pointer ${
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
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0b0b0b]/95 via-[#0b0b0b]/45 to-transparent" />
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

              {/* Frosted Glass Server Options Dropdown */}
              {serverMenuOpen && (
                <div className="absolute left-2.5 right-2.5 top-[52px] z-50 discord-glass-popover rounded-xl p-1.5 space-y-1">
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

                      <button
                        type="button"
                        onClick={() => {
                          setMobileEditChannels((v) => !v);
                          setServerMenuOpen(false);
                        }}
                        className="md:hidden w-full px-3 py-2 rounded-lg text-[13px] font-medium text-white/90 hover:text-white hover:bg-white/[0.12] flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>
                          {mobileEditChannels ? 'Done Editing Channels' : 'Edit Channels'}
                        </span>
                        <Pencil className="w-4 h-4 text-white/80" />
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

            {hasOnboarding && (
              <div className="px-2 pt-2 pb-1 shrink-0 space-y-1.5">
                <button
                  type="button"
                  onClick={() => setOnboardingModalOpen(true)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Sparkles
                      className="w-4 h-4 shrink-0"
                      style={{ color: theme.accentColor || '#ffffff' }}
                    />
                    <span className="text-[13px] font-semibold text-white truncate">
                      Channels &amp; Roles
                    </span>
                  </span>
                  {!userOnboardingDone && (
                    <span className="px-1.5 py-0.5 rounded bg-white text-[10px] font-bold uppercase tracking-wider text-black shrink-0">
                      New
                    </span>
                  )}
                </button>

                {hasCustomChannelSelection && (
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/35 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setChannelViewMode('my')}
                      className={`py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        channelViewMode === 'my'
                          ? 'bg-white/[0.14] text-white'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      My Channels
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannelViewMode('all')}
                      className={`py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        channelViewMode === 'all'
                          ? 'bg-white/[0.14] text-white'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      All ({visibleChannels.length})
                    </button>
                  </div>
                )}
              </div>
            )}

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
                    showMobileActions={mobileEditChannels}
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
                    unreadMentions={unreadMentionsByChannel[`${server.id}/${item.id}`] ?? 0}
                    rowStyle={theme.channelRowStyle}
                    accentColor={theme.accentColor}
                    compact={theme.compactMode}
                    onSelect={() => {
                      setActiveChannelId(item.id);
                      setMobilePanel('chat');
                    }}
                    editable={canEditChannels}
                    showMobileActions={mobileEditChannels}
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

        {/* Flush 52px bottom-left user bar (Desktop; replaced by Bottom Tab Bar on Mobile) */}
        <SelfUserDock
          user={user}
          status={selfPresence.status}
          customStatusText={selfPresence.customStatusText}
          customStatusEmoji={selfPresence.customStatusEmoji}
          decorationAsset={decorationAsset}
          userPopupOpen={userPopupOpen}
          userBarBtnRef={userBarBtnRef}
          snowMode={snowMode}
          savedAccountsCount={savedAccounts.length}
          onTogglePopup={() => {
            setSelectedMemberId(null);
            setUserPopupOpen((v) => !v);
          }}
          onCycleSnow={cycleSnowMode}
          onOpenSwitcher={() => setAccountSwitcherOpen(true)}
          onOpenSettings={onOpenSettings}
        />
      </aside>
      </div>

      {/* Discord-style Mobile Bottom Tab Bar (visible on mobile browse view) */}
      {mobilePanel === 'browse' && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden shrink-0 discord-glass-dock px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-1 z-30"
        >
          <button
            type="button"
            onClick={() => {
              setActiveSpace('server');
              if (activeChannel) setMobilePanel('chat');
            }}
            className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
              activeSpace === 'server'
                ? 'text-white bg-white/[0.14]'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Servers</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSpace('dms');
              setSelectedMemberId(null);
            }}
            className={`relative h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
              activeSpace === 'dms'
                ? 'text-white bg-white/[0.14]'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>Messages</span>
            {totalDmNotifications > 0 && (
              <span className="absolute top-1 right-3 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {totalDmNotifications > 9 ? '9+' : totalDmNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSpace('discover');
              setSelectedMemberId(null);
              setMobilePanel('chat');
            }}
            className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
              activeSpace === 'discover'
                ? 'text-white bg-white/[0.14]'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Discover</span>
          </button>

          <button
            type="button"
            onClick={() => setUserPopupOpen(true)}
            className="h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-white/65 hover:text-white transition-colors cursor-pointer"
          >
            <div className="relative overflow-visible">
              <AvatarMedia
                avatarUrl={user.avatarUrl}
                avatarColor={user.avatarColor}
                avatarCrop={user.avatarCrop}
                sizeClass="w-5 h-5"
                logoClass="w-3.5 h-3.5"
                decorationAsset={decorationAsset}
              />
              <PresenceDot
                status={selfPresence.status}
                size="xs"
                ringColor="#080808"
                className="absolute -bottom-0.5 -right-0.5 z-30"
              />
            </div>
            <span>You</span>
          </button>
        </nav>
      )}

      {/* Main Content Area */}
      <section
        style={{
          backgroundColor:
            activeSpace === 'server' && theme.chatColor !== '#16171d'
              ? hexToRgba(theme.chatColor, Math.min(0.8, Math.max(0.48, theme.surfaceOpacity)))
              : undefined,
        }}
        className={`${
          mobilePanel === 'chat' ? 'flex' : 'hidden md:flex'
        } flex-1 h-full discord-glass-chat flex-col min-w-0 relative overflow-hidden`}
      >
        {activeSpace === 'discover' ? (
          <GlobalServerDirectory
            user={user}
            entries={globalServers}
            presence={presence}
            filter={directoryFilter}
            onChangeFilter={setDirectoryFilter}
            onOpenMobileNav={() => setMobilePanel('browse')}
            onOpenServer={(opened) => {
              setActiveSpace('server');
              onServerCreated(opened);
              setMobilePanel('chat');
            }}
            onCreateServer={() => setCreateServerOpen(true)}
          />
        ) : activeSpace === 'dms' && (dmView === 'friends' || !activeDmPeer || !activeDmId) ? (
          <FriendsView
            user={user}
            allUsers={allUsers}
            presence={presence}
            social={socialState}
            globalServers={globalServers}
            ownServers={servers}
            onOpenMobileNav={() => setMobilePanel('browse')}
            onOpenDm={handleOpenDm}
            onInspectProfile={(pid) => setSelectedMemberId(pid)}
          />
        ) : (
          <>
            {/* Atmospheric Server Theme Backdrop Effect */}
            {activeSpace === 'server' && theme.backgroundEffect === 'snowflakes' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 server-bg-snowflakes"
                style={{ opacity: theme.backgroundPatternOpacity }}
              />
            )}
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

            <div className="relative z-10 min-h-12 shrink-0 px-2.5 sm:px-4 pt-[env(safe-area-inset-top)] discord-glass-header flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobilePanel('browse')}
                  aria-label="Open channels and servers"
                  className="md:hidden w-10 h-10 -ml-1 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              {activeSpace === 'server' ? (
                <>
                  <div className="flex items-center gap-2 min-w-0 flex-1">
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

                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    {activeChannel && (
                      <>
                        <Tooltip
                          content={`Pinned Messages (${pinnedMessages.length})`}
                          side="bottom"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setPinnedDrawerOpen((v) => !v);
                              setSearchDrawerOpen(false);
                            }}
                            aria-label="Pinned Messages"
                            className={`relative w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                              pinnedDrawerOpen
                                ? 'text-white bg-white/[0.18]'
                                : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                            }`}
                          >
                            <Pin className="w-4 h-4" />
                            {pinnedMessages.length > 0 && (
                              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-white" />
                            )}
                          </button>
                        </Tooltip>
                        <button
                          type="button"
                          onClick={() => {
                            setPinnedDrawerOpen(false);
                            setSearchDrawerOpen((v) => {
                              const next = !v;
                              if (next) {
                                requestAnimationFrame(() => searchInputRef.current?.focus());
                              }
                              return next;
                            });
                          }}
                          aria-label="Search Messages"
                          className={`sm:hidden w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                            searchDrawerOpen
                              ? 'text-white bg-white/[0.18]'
                              : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                          }`}
                        >
                          <Search className="w-4 h-4" />
                        </button>
                        <Tooltip content="Search Messages (Ctrl+F)" side="bottom">
                          <button
                            type="button"
                            onClick={() => {
                              setPinnedDrawerOpen(false);
                              setSearchDrawerOpen((v) => {
                                const next = !v;
                                if (next) {
                                  requestAnimationFrame(() => searchInputRef.current?.focus());
                                }
                                return next;
                              });
                            }}
                            aria-label="Search Messages"
                            className={`hidden sm:flex items-center justify-between w-36 h-6 px-2 mx-0.5 rounded bg-black/45 hover:bg-black/60 border text-xs transition-colors shrink-0 cursor-pointer ${
                              searchDrawerOpen
                                ? 'border-white/50 text-white'
                                : 'border-white/[0.1] text-white/45 hover:text-white/75'
                            }`}
                          >
                            <span className="truncate">Search</span>
                            <Search className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </Tooltip>
                      </>
                    )}
                    {typeof Notification !== 'undefined' && notifPermission === 'default' && (
                      <Tooltip
                        content="Enable silent mention alerts (no sound)"
                        side="bottom"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            Notification.requestPermission()
                              .then((res) => setNotifPermission(res))
                              .catch(() => {});
                          }}
                          aria-label="Enable silent mention alerts"
                          className="w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
                        >
                          <Bell className="w-4 h-4" />
                        </button>
                      </Tooltip>
                    )}
                    <button
                      type="button"
                      onClick={cycleSnowMode}
                      aria-label={`Snowfall mode: ${snowMode}. Click to switch.`}
                      className={`md:hidden w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                        snowMode === 'off'
                          ? 'text-white/45 hover:text-white hover:bg-white/[0.08]'
                          : snowMode === 'blizzard'
                            ? 'text-white bg-white/[0.18]'
                            : 'text-white/85 hover:bg-white/[0.08]'
                      }`}
                    >
                      <Snowflake className="w-4 h-4" />
                    </button>
                    <Tooltip
                      content={showMembers ? 'Hide Member List' : 'Show Member List'}
                      side="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (window.innerWidth < 768) {
                            setMobilePanel('members');
                          } else {
                            setShowMembers((v) => !v);
                          }
                        }}
                        aria-label={showMembers ? 'Hide Member List' : 'Show Member List'}
                        className={`w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          showMembers
                            ? 'text-white hover:bg-white/[0.08]'
                            : 'text-white/50 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <Users className="w-5 h-5" />
                      </button>
                    </Tooltip>
                  </div>
                </>
              ) : activeDmPeer && activeDmPeerPresence ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(activeDmPeer.id)}
                      className="flex items-center gap-2 min-w-0 cursor-pointer group"
                    >
                      <div className="relative shrink-0 overflow-visible">
                        <AvatarMedia
                          avatarUrl={activeDmPeer.avatarUrl}
                          avatarColor={activeDmPeer.avatarColor}
                          avatarCrop={activeDmPeer.avatarCrop}
                          sizeClass="w-7 h-7"
                          logoClass="w-4 h-4"
                        />
                        <PresenceDot
                          status={activeDmPeerPresence.status}
                          size="xs"
                          ringColor="#121212"
                          className="absolute -bottom-0.5 -right-0.5 z-30"
                        />
                      </div>
                      <span
                        className={`text-[15px] font-semibold text-white truncate group-hover:underline ${
                          buildUserNamePresentation(activeDmPeer.nameStyle, { compact: true })
                            .className
                        }`}
                        style={
                          buildUserNamePresentation(activeDmPeer.nameStyle, { compact: true })
                            .style
                        }
                      >
                        {activeDmPeer.displayName || activeDmPeer.username}
                      </span>
                    </button>
                    <span className="text-xs text-white/45 truncate hidden sm:inline">
                      @{activeDmPeer.username}
                    </span>
                    {(activeDmPeerPresence.customStatusText ||
                      activeDmPeerPresence.customStatusEmoji) && (
                      <>
                        <span className="w-px h-4 bg-white/15 shrink-0 hidden md:block" />
                        <span className="text-xs text-white/55 truncate hidden md:inline-flex items-center gap-1">
                          {activeDmPeerPresence.customStatusEmoji && (
                            <TwemojiText text={activeDmPeerPresence.customStatusEmoji} />
                          )}
                          {activeDmPeerPresence.customStatusText && (
                            <TwemojiText text={activeDmPeerPresence.customStatusText} />
                          )}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    {(() => {
                      const ctx = buildSocialPermissionContext(
                        user.id,
                        activeDmPeer.id,
                        socialState,
                        globalServers,
                        servers,
                      );
                      const friendPerm = computeFriendRequestPermission(
                        user,
                        activeDmPeer,
                        ctx,
                      );
                      if (ctx.areFriends || ctx.hasBlockedTarget) return null;
                      if (ctx.hasIncomingRequest) {
                        return (
                          <button
                            type="button"
                            onClick={() => void acceptFriendRequest(user, activeDmPeer.id)}
                            className="h-7 px-2.5 mr-1 rounded-md bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Accept Friend</span>
                          </button>
                        );
                      }
                      if (ctx.hasOutgoingRequest) {
                        return (
                          <span className="h-7 px-2.5 mr-1 rounded-md bg-white/[0.08] border border-white/12 text-[11px] font-semibold text-white/70 hidden sm:inline-flex items-center">
                            Request Sent
                          </span>
                        );
                      }
                      if (friendPerm.allowed) {
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              void sendFriendRequest(user, activeDmPeer, ctx)
                            }
                            title="Add Friend"
                            className="h-7 px-2.5 mr-1 rounded-md bg-white/[0.12] hover:bg-white text-white hover:text-black text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Add Friend</span>
                          </button>
                        );
                      }
                      return null;
                    })()}

                    <Tooltip
                      content={`Pinned Messages (${pinnedMessages.length})`}
                      side="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPinnedDrawerOpen((v) => !v);
                          setSearchDrawerOpen(false);
                        }}
                        aria-label="Pinned Messages"
                        className={`relative w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          pinnedDrawerOpen
                            ? 'text-white bg-white/[0.18]'
                            : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <Pin className="w-4 h-4" />
                        {pinnedMessages.length > 0 && (
                          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-white" />
                        )}
                      </button>
                    </Tooltip>

                    <button
                      type="button"
                      onClick={() => {
                        setPinnedDrawerOpen(false);
                        setSearchDrawerOpen((v) => {
                          const next = !v;
                          if (next) {
                            requestAnimationFrame(() => searchInputRef.current?.focus());
                          }
                          return next;
                        });
                      }}
                      aria-label="Search DM"
                      className={`sm:hidden w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                        searchDrawerOpen
                          ? 'text-white bg-white/[0.18]'
                          : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      <Search className="w-4 h-4" />
                    </button>

                    <Tooltip content="Search Messages (Ctrl+F)" side="bottom">
                      <button
                        type="button"
                        onClick={() => {
                          setPinnedDrawerOpen(false);
                          setSearchDrawerOpen((v) => {
                            const next = !v;
                            if (next) {
                              requestAnimationFrame(() => searchInputRef.current?.focus());
                            }
                            return next;
                          });
                        }}
                        aria-label="Search DM"
                        className={`hidden sm:flex items-center justify-between w-36 h-6 px-2 mx-0.5 rounded bg-black/45 hover:bg-black/60 border text-xs transition-colors shrink-0 cursor-pointer ${
                          searchDrawerOpen
                            ? 'border-white/50 text-white'
                            : 'border-white/[0.1] text-white/45 hover:text-white/75'
                        }`}
                      >
                        <span className="truncate">Search</span>
                        <Search className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </Tooltip>

                    <Tooltip
                      content={
                        showDmProfilePanel ? 'Hide User Profile' : 'Show User Profile'
                      }
                      side="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (window.innerWidth < 1024) {
                            setSelectedMemberId(activeDmPeer.id);
                          } else {
                            setShowDmProfilePanel((v) => !v);
                          }
                        }}
                        aria-label={
                          showDmProfilePanel ? 'Hide User Profile' : 'Show User Profile'
                        }
                        className={`w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          showDmProfilePanel
                            ? 'text-white hover:bg-white/[0.08]'
                            : 'text-white/50 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <PanelRight className="w-4 h-4" />
                      </button>
                    </Tooltip>
                  </div>
                </>
              ) : (
                <span className="text-[15px] font-semibold text-white truncate">
                  Direct Messages
                </span>
              )}
              </div>
            </div>

            <div className="flex-1 min-h-0 relative flex flex-col">
              {/* Pinned Messages Popover Drawer */}
              {((activeSpace === 'server' && activeChannel) ||
                (activeSpace === 'dms' && dmView === 'chat' && activeDmPeer && activeDmId)) &&
                pinnedDrawerOpen && (
                <div className="absolute top-2 right-2 sm:right-4 z-40 w-[min(420px,calc(100vw-1rem))] max-h-[70dvh] rounded-2xl discord-glass-popover flex flex-col overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Pin className="w-4 h-4 text-amber-300" />
                      <h3 className="text-sm font-bold text-white">
                        Pinned Messages ({pinnedMessages.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPinnedDrawerOpen(false)}
                      aria-label="Close pinned messages"
                      className="w-7 h-7 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                    {pinnedMessages.length === 0 ? (
                      <div className="py-10 text-center space-y-1.5">
                        <Pin className="w-6 h-6 text-white/25 mx-auto" />
                        <p className="text-xs font-medium text-white/65">
                          No pinned messages yet.
                        </p>
                        {(activeSpace === 'dms' || canPin) && (
                          <p className="text-[11px] text-white/40">
                            Hover any message and click the pin icon to pin it here.
                          </p>
                        )}
                      </div>
                    ) : (
                      pinnedMessages.map((pm) => {
                        const author = memberLookupRef.current.get(pm.authorId);
                        const authorName =
                          author?.displayName ||
                          author?.username ||
                          pm.authorName ||
                          'User';
                        const pinServerId =
                          activeSpace === 'dms' ? DM_SERVER_ID : server.id;
                        const pinChannelId =
                          activeSpace === 'dms' ? activeDmId! : activeChannel!.id;
                        const canUnpinHere = activeSpace === 'dms' || canPin;
                        return (
                          <div
                            key={pm.id}
                            className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <AvatarMedia
                                  avatarUrl={author?.avatarUrl ?? null}
                                  avatarColor={author?.avatarColor ?? '#262626'}
                                  avatarCrop={author?.avatarCrop ?? DEFAULT_CROP}
                                  sizeClass="w-6 h-6 shrink-0"
                                  logoClass="w-4 h-4"
                                />
                                <span className="text-xs font-semibold text-white truncate">
                                  {authorName}
                                </span>
                                <span className="text-[10px] text-white/40 tabular-nums shrink-0">
                                  {new Date(pm.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setJumpTarget({ messageId: pm.id, nonce: Date.now() });
                                    setPinnedDrawerOpen(false);
                                  }}
                                  className="px-2 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  Jump
                                </button>
                                {canUnpinHere && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void togglePinChannelMessage(
                                        pinServerId,
                                        pinChannelId,
                                        pm,
                                        user,
                                        true,
                                      )
                                    }
                                    title="Unpin"
                                    aria-label="Unpin message"
                                    className="w-7 h-7 rounded-md text-white/75 hover:text-white hover:bg-white/[0.12] flex items-center justify-center cursor-pointer"
                                  >
                                    <PinOff className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            {pm.content && (
                              <p className="text-xs text-white/85 whitespace-pre-wrap break-words line-clamp-4">
                                <TwemojiText text={pm.content} />
                              </p>
                            )}
                            {pm.poll && (
                              <p className="text-xs text-white/80 inline-flex items-center gap-1.5">
                                <BarChart2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Poll: {pm.poll.question}</span>
                              </p>
                            )}
                            {pm.attachments && pm.attachments.length > 0 && (
                              <p className="text-[11px] text-white/50">
                                {pm.attachments.length} attachment
                                {pm.attachments.length > 1 ? 's' : ''}
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* In-Channel / In-DM Search Popover Drawer */}
              {((activeSpace === 'server' && activeChannel) ||
                (activeSpace === 'dms' && dmView === 'chat' && activeDmPeer && activeDmId)) &&
                searchDrawerOpen && (
                <div className="absolute top-2 right-2 sm:right-4 z-40 w-[min(440px,calc(100vw-1rem))] max-h-[72dvh] rounded-2xl discord-glass-popover flex flex-col overflow-hidden">
                  <div className="p-3 border-b border-white/10 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 flex items-center gap-2 rounded-xl bg-black/50 border border-white/15 focus-within:border-white/55 px-3 h-9">
                        <Search className="w-4 h-4 text-white/45 shrink-0" />
                        <input
                          ref={searchInputRef}
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={
                            activeSpace === 'dms' && activeDmPeer
                              ? `Search @${activeDmPeer.username}...`
                              : `Search #${activeChannel?.name || 'channel'}...`
                          }
                          className="flex-1 bg-transparent text-xs text-white placeholder:text-white/35 focus:outline-none"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Clear search"
                            className="text-white/45 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSearchDrawerOpen(false)}
                        aria-label="Close search"
                        className="w-8 h-8 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-white/55">
                      <span>Filters:</span>
                      {['has:image', 'has:video', 'has:poll', 'pinned:true'].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setSearchQuery((prev) =>
                              prev.includes(chip)
                                ? prev
                                : `${prev.trim()} ${chip}`.trim(),
                            )
                          }
                          className="px-1.5 py-0.5 rounded bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-white/80 font-mono cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {!searchQuery.trim() ? (
                      <p className="py-8 text-center text-xs text-white/50">
                        Type keywords, <code className="text-white/75">from:name</code>, or pick a filter above.
                      </p>
                    ) : searchResults.length === 0 ? (
                      <p className="py-8 text-center text-xs text-white/55">
                        No messages match &ldquo;{searchQuery}&rdquo;.
                      </p>
                    ) : (
                      searchResults.map((resMsg) => {
                        const author = memberLookupRef.current.get(resMsg.authorId);
                        const authorName =
                          author?.displayName ||
                          author?.username ||
                          resMsg.authorName ||
                          'User';
                        return (
                          <button
                            key={resMsg.id}
                            type="button"
                            onClick={() => {
                              setJumpTarget({ messageId: resMsg.id, nonce: Date.now() });
                              setSearchDrawerOpen(false);
                            }}
                            className="w-full text-left rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 p-3 space-y-1 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white truncate">
                                {authorName}
                              </span>
                              <span className="text-[10px] text-white/40 tabular-nums shrink-0">
                                {new Date(resMsg.createdAt).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-xs text-white/80 line-clamp-2 break-words">
                              <TwemojiText
                                text={
                                  resMsg.content ||
                                  (resMsg.poll
                                    ? `Poll: ${resMsg.poll.question}`
                                    : `${resMsg.attachments?.length ?? 0} attachment(s)`)
                                }
                              />
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {activeSpace === 'server' && activeChannel ? (
                <ChannelChatView
                  user={user}
                  server={server}
                  channel={activeChannel}
                  members={members}
                  globalBadges={globalBadges}
                  jumpTarget={jumpTarget}
                  onMessagesChange={setChannelMessages}
                  onSelectAuthor={(authorId) =>
                    setSelectedMemberId((curr) => (curr === authorId ? null : authorId))
                  }
                  onSelectChannel={(cid) => {
                    setActiveChannelId(cid);
                    setMobilePanel('chat');
                  }}
                />
              ) : activeSpace === 'server' ? (
                <div className="flex-1 flex items-center justify-center p-6 text-center">
                  <div className="max-w-sm space-y-2">
                    <p className="text-sm font-semibold text-white/80">
                      {channels.length > 0 && visibleChannels.length === 0
                        ? 'No accessible channels'
                        : 'No text channels yet'}
                    </p>
                    {channels.length > 0 && visibleChannels.length === 0 ? (
                      <p className="text-xs text-white/50">
                        You do not have permission to view the channels in this server.
                      </p>
                    ) : canEditChannels ? (
                      <p className="text-xs text-white/50">
                        Open the server menu at the top left to create your first channel.
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : activeSpace === 'dms' &&
                dmView === 'chat' &&
                activeDmPeer &&
                activeDmId &&
                dmVirtualChannel ? (
                <div className="flex-1 min-h-0 flex overflow-hidden">
                  <div className="flex-1 min-w-0 flex flex-col">
                    {(() => {
                      const dmCtx = buildSocialPermissionContext(
                        user.id,
                        activeDmPeer.id,
                        socialState,
                        globalServers,
                        servers,
                      );
                      const dmPerm = computeDmPermission(user, activeDmPeer, dmCtx);
                      const friendPerm = computeFriendRequestPermission(
                        user,
                        activeDmPeer,
                        dmCtx,
                      );
                      const dmChatContext: DmChatContext = {
                        peer: activeDmPeer,
                        canSend: dmPerm.allowed,
                        blockedReason: dmPerm.reason,
                        isBlockedBySelf: dmCtx.hasBlockedTarget,
                        onUnblock: dmCtx.hasBlockedTarget
                          ? () => void unblockUser(user, activeDmPeer.id)
                          : undefined,
                        canAddFriend:
                          !dmCtx.areFriends &&
                          !dmCtx.hasBlockedTarget &&
                          !dmCtx.isBlockedByTarget &&
                          !dmCtx.hasOutgoingRequest &&
                          friendPerm.allowed,
                        onAddFriend: () =>
                          void sendFriendRequest(user, activeDmPeer, dmCtx),
                        onAfterMessageSent: (preview) => {
                          void recordDmMessageActivity(
                            user.id,
                            activeDmPeer.id,
                            activeDmId,
                            preview,
                          );
                          markChannelSeen(DM_SERVER_ID, activeDmId, Date.now());
                        },
                      };
                      return (
                        <ChannelChatView
                          key={activeDmId}
                          user={user}
                          server={dmVirtualServer}
                          channel={dmVirtualChannel}
                          members={[user, activeDmPeer]}
                          globalBadges={globalBadges}
                          jumpTarget={jumpTarget}
                          onMessagesChange={setChannelMessages}
                          onSelectAuthor={(authorId) =>
                            setSelectedMemberId((curr) =>
                              curr === authorId ? null : authorId,
                            )
                          }
                          dmContext={dmChatContext}
                        />
                      );
                    })()}
                  </div>

                  {showDmProfilePanel && (
                    <aside
                      aria-label="Direct message user profile"
                      className="hidden lg:block w-[308px] shrink-0 h-full overflow-y-auto border-l border-white/[0.08] bg-black/25 p-3"
                    >
                      <ProfileCard
                        profile={activeDmPeer}
                        globalBadges={globalBadges}
                        effectiveStatus={activeDmPeerPresence?.status}
                        customStatusText={activeDmPeerPresence?.customStatusText}
                        customStatusEmoji={activeDmPeerPresence?.customStatusEmoji}
                        socialActions={buildSocialActionsForTarget(activeDmPeer, {
                          includeMessage: false,
                        })}
                      />
                    </aside>
                  )}
                </div>
              ) : (
                <div className="flex-1" />
              )}

              {/* Centered User Profile Modal with Blurred Backdrop */}
              {typeof document !== 'undefined' &&
                createPortal(
                  <AnimatePresence>
                    {selectedMember && (() => {
                      const openAnim =
                        getProfileAnimationById(selectedMember.profileAnimationId) ??
                        DEFAULT_PROFILE_ANIMATION;
                      const closeAnim =
                        getProfileCloseAnimationById(selectedMember.profileCloseAnimationId) ??
                        DEFAULT_PROFILE_CLOSE_ANIMATION;
                      return (
                        <motion.div
                          key="member-profile-modal"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
                          onClick={() => setSelectedMemberId(null)}
                          role="dialog"
                          aria-modal="true"
                          aria-label={`${selectedMember.displayName || selectedMember.username} profile`}
                          className="fixed inset-0 z-[70] bg-black/75 overflow-y-auto flex items-center justify-center p-4 sm:p-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
                        >
                          <motion.div
                            key={selectedMember.id}
                            ref={popoutRef}
                            initial={openAnim.initial}
                            animate={openAnim.animate}
                            exit={{
                              ...closeAnim.exit,
                              transition: closeAnim.transition,
                            }}
                            transition={openAnim.transition}
                            onClick={(e) => e.stopPropagation()}
                            style={{ willChange: 'transform, opacity' }}
                            className="w-full max-w-[360px] sm:max-w-[380px] my-auto relative shadow-2xl"
                          >
                            <ProfileCard
                              profile={selectedMember}
                              globalBadges={globalBadges}
                              effectiveStatus={selectedMemberPresence?.status}
                              customStatusText={selectedMemberPresence?.customStatusText}
                              customStatusEmoji={selectedMemberPresence?.customStatusEmoji}
                              onClose={() => setSelectedMemberId(null)}
                              serverRoles={
                                activeSpace === 'server' ? server.roles : undefined
                              }
                              memberRoleIds={
                                activeSpace === 'server'
                                  ? server.memberRoles?.[selectedMember.id] || []
                                  : []
                              }
                              canManageRoles={
                                activeSpace === 'server' &&
                                canEditMemberRoles &&
                                canActOnMemberHierarchy(
                                  user,
                                  server,
                                  selectedMember.id,
                                  selectedMember,
                                )
                              }
                              canToggleRole={
                                activeSpace === 'server'
                                  ? (role) => canAssignSpecificRole(user, server, role)
                                  : undefined
                              }
                              onToggleRole={
                                activeSpace === 'server'
                                  ? (roleId) =>
                                      handleToggleSelectedMemberRole(selectedMember.id, roleId)
                                  : undefined
                              }
                              socialActions={buildSocialActionsForTarget(selectedMember)}
                            />
                            {(() => {
                              const canModerateHierarchy =
                                selectedMember.id !== user.id &&
                                canActOnMemberHierarchy(
                                  user,
                                  server,
                                  selectedMember.id,
                                  selectedMember,
                                );
                              const canKickTarget =
                                server.id !== DEFAULT_SERVER_ID &&
                                canKickMembers(user, server) &&
                                canModerateHierarchy;
                              const canTimeoutTarget =
                                canTimeoutMembers(user, server) && canModerateHierarchy;
                              const targetTimeoutUntil =
                                server.memberTimeouts?.[selectedMember.id] ?? 0;
                              const targetTimedOutMs =
                                targetTimeoutUntil > Date.now()
                                  ? targetTimeoutUntil - Date.now()
                                  : 0;
                              const showModActions =
                                Boolean(memberActionError) ||
                                canKickTarget ||
                                canTimeoutTarget;

                              if (!showModActions) return null;

                              return (
                                <div className="mt-2 rounded-xl discord-glass-popover p-2.5 space-y-2">
                                  {memberActionError && (
                                    <p className="text-xs font-medium text-rose-300">
                                      {memberActionError}
                                    </p>
                                  )}

                                  {canTimeoutTarget && (
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-white/55">
                                        <span className="inline-flex items-center gap-1">
                                          <Clock className="w-3 h-3 text-amber-300" />
                                          Timeout Member
                                        </span>
                                        {targetTimedOutMs > 0 && (
                                          <span className="text-amber-300 tabular-nums">
                                            {Math.ceil(targetTimedOutMs / 1000)}s left
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {(
                                          [
                                            { label: '1m', ms: 60_000 },
                                            { label: '5m', ms: 5 * 60_000 },
                                            { label: '10m', ms: 10 * 60_000 },
                                            { label: '1h', ms: 60 * 60_000 },
                                          ] as const
                                        ).map((opt) => (
                                          <button
                                            key={opt.label}
                                            type="button"
                                            disabled={timingOutMember}
                                            onClick={() =>
                                              handleTimeoutSelectedMember(
                                                selectedMember,
                                                opt.ms,
                                              )
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-xs font-semibold text-amber-200 disabled:opacity-50 transition-colors cursor-pointer"
                                          >
                                            {opt.label}
                                          </button>
                                        ))}
                                        {targetTimedOutMs > 0 && (
                                          <button
                                            type="button"
                                            disabled={timingOutMember}
                                            onClick={() =>
                                              handleTimeoutSelectedMember(
                                                selectedMember,
                                                0,
                                              )
                                            }
                                            className="ml-auto px-2.5 py-1 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-semibold text-black disabled:opacity-50 transition-colors cursor-pointer"
                                          >
                                            Clear
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {canKickTarget &&
                                    (confirmKickMemberId === selectedMember.id ? (
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs text-rose-200 truncate">
                                          Kick{' '}
                                          {selectedMember.displayName ||
                                            selectedMember.username}
                                          ?
                                        </span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setConfirmKickMemberId(null)}
                                            className="px-2.5 py-1 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            disabled={kickingMember}
                                            onClick={() =>
                                              handleKickSelectedMember(selectedMember)
                                            }
                                            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                                          >
                                            {kickingMember
                                              ? 'Kicking...'
                                              : 'Confirm Kick'}
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmKickMemberId(selectedMember.id)
                                        }
                                        className="w-full h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 text-xs font-semibold text-rose-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                      >
                                        <UserX className="w-3.5 h-3.5" />
                                        <span>Kick from Server</span>
                                      </button>
                                    ))}
                                </div>
                              );
                            })()}
                          </motion.div>
                        </motion.div>
                      );
                    })()}
                  </AnimatePresence>,
                  document.body,
                )}
            </div>
          </>
        )}
      </section>

      {/* Classic Discord 240px Right Member List (full-screen drawer on mobile when mobilePanel === 'members') */}
      {activeSpace === 'server' && (showMembers || mobilePanel === 'members') && (
        <aside
          aria-label="Members"
          style={{
            backgroundColor:
              theme.memberListColor !== '#121318'
                ? hexToRgba(
                    theme.memberListColor,
                    Math.min(0.82, Math.max(0.54, theme.surfaceOpacity)),
                  )
                : undefined,
          }}
          className={`${
            mobilePanel === 'members'
              ? 'fixed inset-0 z-40 flex flex-col discord-glass-memberlist md:static md:w-[240px]'
              : 'hidden md:block md:w-[240px]'
          } shrink-0 h-full discord-glass-memberlist overflow-y-auto px-3 md:px-2 pt-[env(safe-area-inset-top)] md:pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:pb-4 space-y-5`}
        >
          <div className="md:hidden h-12 -mx-3 px-3 border-b border-white/[0.08] flex items-center justify-between shrink-0 discord-glass-header">
            <button
              type="button"
              onClick={() => setMobilePanel('chat')}
              className="h-9 px-2 -ml-1 rounded-lg flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>Back</span>
            </button>
            <span className="text-sm font-bold text-white">Members</span>
            <span className="text-xs font-medium text-white/50 tabular-nums pr-1">
              {onlineMembers.length} online
            </span>
          </div>
          {/* Hoisted Role Groups (sorted active status first: online -> idle -> dnd -> name) */}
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
                    — {group.entries.length}
                  </span>
                </div>

                {group.entries.map((entry) => {
                  const isMemberOwner =
                    entry.member.email.trim().toLowerCase() === server.ownerEmail.toLowerCase();
                  const taggedRole = getMemberRoles(server, entry.member.id).find(
                    (r) => r.showTag,
                  );
                  return (
                    <MemberRow
                      key={entry.member.id}
                      member={entry.member}
                      status={entry.status}
                      customStatusText={entry.customStatusText}
                      customStatusEmoji={entry.customStatusEmoji}
                      isOwner={isMemberOwner}
                      isSelected={selectedMemberId === entry.member.id}
                      taggedRole={taggedRole}
                      globalBadges={globalBadges}
                      onSelect={(mid) =>
                        setSelectedMemberId((curr) => (curr === mid ? null : mid))
                      }
                    />
                  );
                })}
              </div>
            );
          })}

          {/* ONLINE section (sorted online -> idle -> dnd -> name) */}
          {ungroupedOnline.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45 tabular-nums">
                Online — {ungroupedOnline.length}
              </p>
              {ungroupedOnline.map((entry) => {
                const isMemberOwner =
                  entry.member.email.trim().toLowerCase() === server.ownerEmail.toLowerCase();
                const taggedRole = getMemberRoles(server, entry.member.id).find(
                  (r) => r.showTag,
                );
                return (
                  <MemberRow
                    key={entry.member.id}
                    member={entry.member}
                    status={entry.status}
                    customStatusText={entry.customStatusText}
                    customStatusEmoji={entry.customStatusEmoji}
                    isOwner={isMemberOwner}
                    isSelected={selectedMemberId === entry.member.id}
                    taggedRole={taggedRole}
                    globalBadges={globalBadges}
                    onSelect={(mid) =>
                      setSelectedMemberId((curr) => (curr === mid ? null : mid))
                    }
                  />
                );
              })}
            </div>
          )}

          {/* OFFLINE section (hollow offline presence dots shown on avatars) */}
          {offlineMembers.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45 tabular-nums">
                Offline — {offlineMembers.length}
              </p>
              {offlineMembers.map((entry) => {
                const isMemberOwner =
                  entry.member.email.trim().toLowerCase() === server.ownerEmail.toLowerCase();
                return (
                  <MemberRow
                    key={entry.member.id}
                    member={entry.member}
                    status={entry.status}
                    customStatusText={entry.customStatusText}
                    customStatusEmoji={entry.customStatusEmoji}
                    isOwner={isMemberOwner}
                    isSelected={selectedMemberId === entry.member.id}
                    isOfflineGroup
                    globalBadges={globalBadges}
                    onSelect={(mid) =>
                      setSelectedMemberId((curr) => (curr === mid ? null : mid))
                    }
                  />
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
          roles={server.roles}
          members={members}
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

      {/* Instant Multi-Account Switcher Modal */}
      <AnimatePresence>
        {accountSwitcherOpen && (
          <AccountSwitcherModal
            currentUser={user}
            savedAccounts={savedAccounts}
            presence={presence}
            onSwitchAccount={(uid) => {
              onSwitchAccount(uid);
              setSelectedMemberId(null);
            }}
            onAccountAdded={(newUser) => {
              onAccountAdded(newUser);
              setSelectedMemberId(null);
            }}
            onRemoveAccount={onRemoveAccount}
            onClose={() => setAccountSwitcherOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Discord-style Bottom-Left User Profile Popup */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {userPopupOpen && (() => {
              const openAnim =
                getProfileAnimationById(user.profileAnimationId) ??
                DEFAULT_PROFILE_ANIMATION;
              const closeAnim =
                getProfileCloseAnimationById(user.profileCloseAnimationId) ??
                DEFAULT_PROFILE_CLOSE_ANIMATION;
              return (
                <motion.div
                  key="self-profile-popup"
                  ref={userPopupRef}
                  role="dialog"
                  aria-label="Your profile"
                  initial={openAnim.initial}
                  animate={openAnim.animate}
                  exit={{
                    ...closeAnim.exit,
                    transition: closeAnim.transition,
                  }}
                  transition={openAnim.transition}
                  style={{ willChange: 'transform, opacity' }}
                  className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-[60px] left-0 right-0 mx-auto md:mx-0 md:left-[80px] md:right-auto z-[75] w-[min(340px,calc(100vw-1rem))] max-h-[calc(100dvh-6.25rem)] md:max-h-[calc(100dvh-76px)] overflow-y-auto no-scrollbar shadow-2xl"
                >
                  <ProfileCard
                    profile={user}
                    globalBadges={globalBadges}
                    effectiveStatus={selfPresence.status}
                    customStatusText={selfPresence.customStatusText}
                    customStatusEmoji={selfPresence.customStatusEmoji}
                    onClose={() => setUserPopupOpen(false)}
                    closeLabel="Close profile popup"
                    serverRoles={activeSpace === 'server' ? server.roles : undefined}
                    memberRoleIds={
                      activeSpace === 'server' ? server.memberRoles?.[user.id] || [] : []
                    }
                    canManageRoles={
                      activeSpace === 'server' &&
                      canEditMemberRoles &&
                      canActOnMemberHierarchy(user, server, user.id, user)
                    }
                    canToggleRole={
                      activeSpace === 'server'
                        ? (role) => canAssignSpecificRole(user, server, role)
                        : undefined
                    }
                    onToggleRole={
                      activeSpace === 'server'
                        ? (roleId) => handleToggleSelectedMemberRole(user.id, roleId)
                        : undefined
                    }
                    footerContent={
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          {USER_STATUS_OPTIONS.map((opt) => {
                            const currentPref = user.status ?? 'online';
                            const selected = currentPref === opt.id;
                            const dotStatus: EffectiveStatus =
                              opt.id === 'invisible' ? 'offline' : opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={savingStatus}
                                onClick={() => handleQuickStatusChange(opt.id)}
                                className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer border ${
                                  selected
                                    ? 'bg-white text-black border-white'
                                    : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/10 text-white/85'
                                }`}
                              >
                                <PresenceDot
                                  status={dotStatus}
                                  size="xs"
                                  ringColor={selected ? '#ffffff' : '#121212'}
                                />
                                <span className="truncate">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={statusEmojiInput}
                            onChange={(e) => setStatusEmojiInput(e.target.value.slice(0, 6))}
                            placeholder="😀"
                            aria-label="Custom status emoji"
                            className="w-10 h-8 text-center rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/30 shrink-0"
                          />
                          <input
                            type="text"
                            value={statusCustomInput}
                            onChange={(e) => setStatusCustomInput(e.target.value.slice(0, 80))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSaveCustomStatus();
                              }
                            }}
                            placeholder="Set custom status..."
                            aria-label="Custom status text"
                            className="flex-1 min-w-0 h-8 px-2.5 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35"
                          />
                          {(statusCustomInput || statusEmojiInput) && (
                            <button
                              type="button"
                              disabled={savingStatus}
                              onClick={() => void handleClearCustomStatus()}
                              title="Clear custom status"
                              aria-label="Clear custom status"
                              className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-white/70 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={savingStatus}
                            onClick={() => void handleSaveCustomStatus()}
                            className="h-8 px-2.5 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            Save
                          </button>
                        </div>

                        <div className="pt-1.5 border-t border-white/10 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setUserPopupOpen(false);
                              onOpenSettings();
                            }}
                            className="flex-1 h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit Profile</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUserPopupOpen(false);
                              setAccountSwitcherOpen(true);
                            }}
                            className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            <span>Switch</span>
                          </button>
                        </div>
                      </div>
                    }
                  />
                </motion.div>
              );
            })()}
          </AnimatePresence>,
          document.body,
        )}

      {/* Install Mobile / Desktop App Modal */}
      <AnimatePresence>
        {installModalOpen && (
          <InstallAppModal onClose={() => setInstallModalOpen(false)} />
        )}
      </AnimatePresence>

      {/* Server Onboarding ("Channels & Roles") Modal */}
      <AnimatePresence>
        {activeSpace === 'server' && onboardingModalOpen && hasOnboarding && (
          <ServerOnboardingModal
            server={server}
            initialSelectedOptionIds={userOnboardingProgress?.selectedOptionIds || []}
            initialSelectedChannelIds={userOnboardingProgress?.selectedChannelIds}
            memberCanViewChannel={(ch) => canUserViewChannel(user, server, ch)}
            onSkip={() => {
              setDismissedOnboardingServerIds((prev) => ({
                ...prev,
                [server.id]: true,
              }));
              setOnboardingModalOpen(false);
            }}
            onComplete={async (
              selectedOptionIds,
              highlightedChannelId,
              selectedChannelIds,
            ) => {
              const res = await completeServerOnboarding(
                user,
                server,
                selectedOptionIds,
                selectedChannelIds,
              );
              if (!res.ok) {
                throw new Error(res.error || 'Could not save onboarding choices.');
              }
              setDismissedOnboardingServerIds((prev) => ({
                ...prev,
                [server.id]: true,
              }));
              setOnboardingModalOpen(false);
              if (highlightedChannelId) {
                setActiveChannelId(highlightedChannelId);
                setMobilePanel('chat');
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Silent Mention Notification Toasts (strictly NO sound) */}
      {typeof document !== 'undefined' &&
        silentToasts.length > 0 &&
        createPortal(
          <div
            aria-live="polite"
            className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 sm:right-4 z-[85] flex flex-col gap-2 w-[min(340px,calc(100vw-1.5rem))] pointer-events-none"
          >
            <AnimatePresence>
              {silentToasts.map((toast) => (
                <motion.div
                  key={toast.id}
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
                  className="pointer-events-auto discord-glass-popover rounded-xl p-3 border border-white/25 flex items-start gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      pendingJumpChannelIdRef.current = toast.channelId;
                      setActiveSpace('server');
                      onSelectServer(toast.serverId);
                      setActiveChannelId(toast.channelId);
                      setMobilePanel('chat');
                      markChannelSeen(toast.serverId, toast.channelId, Date.now());
                      setSilentToasts((prev) => prev.filter((t) => t.id !== toast.id));
                    }}
                    className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <AvatarMedia
                      avatarUrl={toast.authorAvatarUrl}
                      avatarColor={toast.authorAvatarColor}
                      avatarCrop={DEFAULT_CROP}
                      sizeClass="w-8 h-8 shrink-0 mt-0.5"
                      logoClass="w-5 h-5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <AtSign className="w-3 h-3 text-white/85 shrink-0" />
                        <span className="text-xs font-semibold text-white truncate">
                          {toast.authorName}
                        </span>
                        <span className="text-[10px] text-white/45 truncate">
                          in #{toast.channelName}
                        </span>
                      </div>
                      <p className="text-xs text-white/80 line-clamp-2 mt-0.5 break-words">
                        <TwemojiText text={toast.preview} />
                      </p>
                      <p className="text-[10px] text-white/40 truncate mt-0.5">
                        {toast.serverName} • Silent mention
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSilentToasts((prev) => prev.filter((t) => t.id !== toast.id))
                    }
                    aria-label="Dismiss notification"
                    className="w-6 h-6 rounded-md text-white/45 hover:text-white hover:bg-white/[0.1] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>,
          document.body,
        )}
    </div>
  );
}
