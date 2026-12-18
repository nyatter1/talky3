import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  AtSign,
  Award,
  Ban,
  BarChart2,
  Bell,
  BellOff,
  Brush,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronsUpDown,
  Clock,
  Compass,
  Copy,
  CornerUpLeft,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  Gamepad2,
  Hash,
  Headphones,
  Home,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PanelRight,
  Pencil,
  PhoneOff,
  Pin,
  PinOff,
  Plus,
  Radio,
  Search,
  Settings,
  Smile,
  Snowflake,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useSnowMode, type SnowMode } from '../lib/snowfall';
import {
  DEFAULT_CROP,
  DEFAULT_STARTING_STARS,
  USER_STATUS_OPTIONS,
  normalizeAdventClaims,
  updateUserStatus,
  type UserProfile,
  type UserStatus,
} from '../lib/storage';
import {
  STATUS_SORT_RANK,
  completeServerOnboarding,
  createDefaultChannelItem,
  createDefaultServerProfile,
  isServerOwner,
  isTalkyHqServer,
  kickServerMember,
  leaveServer,
  resolveMemberPresence,
  resolveUserGuildTag,
  saveServerItems,
  subscribeToGlobalServers,
  timeoutServerMember,
  updateMemberRoles,
  type EffectiveStatus,
  type GlobalServerEntry,
  type PresenceActivity,
  type PresenceRecord,
  type ResolvedGuildTag,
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
  markDmDelivered,
  openOrCreateDmThread,
  recordDmMessageActivity,
  recordGroupDmMessageActivity,
  removeFriend,
  sendFriendRequest,
  subscribeToAllUsers,
  subscribeToUserSocialState,
  unblockUser,
  type DmThreadMeta,
  type GroupDmThread,
  type SocialState,
} from '../lib/social';
import { computeDailyRewardStatus } from '../lib/dailyRewards';
import { computeLevelProgress } from '../lib/xp';
import {
  hasCustomServerTheme,
  isCustomServerChatColor,
  isCustomServerMemberColor,
  isCustomServerSidebarColor,
} from '../lib/siteThemes';
import { GroupDmModal } from './GroupDmModal';
import {
  buildRoleNamePresentation,
  canAccessServerSettings,
  canActOnMemberHierarchy,
  canAssignRoles,
  canAssignSpecificRole,
  canKickMembers,
  canManageBots,
  canManageChannels,
  canManageServer,
  canPinMessages,
  canTimeoutMembers,
  canUserConnectVoice,
  canUserScreenShareInVoice,
  canUserSpeakInVoice,
  canUserVideoInVoice,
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
  type ServerDividerItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { getNameplateById } from '../lib/nameplates';
import {
  DEFAULT_PROFILE_ANIMATION,
  DEFAULT_PROFILE_CLOSE_ANIMATION,
  getProfileAnimationById,
  getProfileCloseAnimationById,
} from '../lib/profileAnimations';
import {
  getUserEquippedBadges,
  isAdminUser,
  isSuperAdmin,
  type GlobalBadge,
} from '../lib/badges';
import { adminInstantDeleteAccountAndData } from '../lib/adminDelete';
import { removeBotFromServer } from '../lib/bots';
import {
  getCachedGlobalRanks,
  getUserGlobalRank,
  type GlobalRank,
} from '../lib/ranks';
import type { CustomAccessoryRecord } from '../lib/customAccessories';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { NameplateBackdrop } from './NameplateBackdrop';
import { ProfileCard, type ProfileSocialActions } from './ProfileCard';
import { ProfileGuestbookSection } from './ProfileGuestbookSection';
import { sendStarTip } from '../lib/starTips';
import { FriendsView } from './FriendsView';
import {
  Talky2026Modal,
  type RecapShareDestination,
} from './Talky2026Modal';
import { getPetById } from '../lib/pets';
import {
  GuildTagInline,
  LevelBadgeInline,
  PetInline,
  RankBadgeInline,
  ServerBoostBadgeInline,
  ServerBoosterBadgeInline,
  UserBadgesInline,
  VerifiedBadgeInline,
} from './BadgeStrip';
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
import { RemoteVoiceAudioLayer, VoiceChannelView } from './VoiceChannelView';
import { CreateServerModal } from './CreateServerModal';
import {
  subscribeToServerVoiceParticipants,
  useVoiceSession,
  type VoiceParticipantState,
} from '../lib/voice';
import { AccountSwitcherModal } from './AccountSwitcherModal';
import { InstallAppModal } from './PWAInstallModal';
import { ServerOnboardingModal } from './ServerOnboardingModal';
import { ServerFolderModal } from './ServerFolderModal';
import { usePWAInstall } from '../lib/usePWAInstall';
import {
  GlobalServerDirectory,
  type DirectoryFilter,
} from './GlobalServerDirectory';
import { optimizeCloudinaryUrlForDisplay } from '../lib/cloudinary';
import { dbLimitToLast, dbOnValue, dbQuery, dbRef } from '../lib/rtdb';
import {
  compareMessageChronology,
  decodePushIdTimestamp,
  togglePinChannelMessage,
  type ChannelMessage,
} from '../lib/messages';
import {
  classifyMessageNotification,
  doesMessageMentionUser,
  loadChannelLastSeenMap,
  saveChannelLastSeenMap,
  type SilentMentionToast,
} from '../lib/mentions';
import {
  addServerToFolder,
  buildRailSections,
  createServerFolder,
  dissolveServerFolder,
  loadLocalServerOrg,
  removeServerFromFolder,
  reorderRailEntries,
  saveUserServerOrg,
  subscribeToUserServerOrg,
  toggleFolderCollapsed,
  toggleFolderPinned,
  toggleServerPinned,
  updateServerFolder,
  type RailEntry,
  type ServerFolder,
  type UserServerOrganization,
} from '../lib/serverFolders';
import { Tooltip } from './Tooltip';
import { TwemojiText } from './Twemoji';
import { collectJoinedServerCustomEmojis } from '../lib/emojis';
import {
  ContextMenu,
  hasRecentLongPress,
  useContextMenuBinder,
  type ContextMenuEntry,
  type ContextMenuState,
} from './ContextMenu';
import type { ServerSettingsTab } from './ServerSettingsPage';
import type { SettingsTab } from './SettingsPage';
import { TalkyHubView, type TalkyHubSection } from './TalkyHubView';
import {
  ADVENT_DOORS,
  getUnlockedAdventMaxDay,
  subscribeToServerTimeOffset,
} from '../lib/adventCalendar';
import {
  recordProfileView,
  subscribeToAllProfileViews,
  type UserProfileViewsRecord,
} from '../lib/profileViews';
import { ActivityInboxPopover } from './ActivityInboxPopover';
import {
  getNotificationPermissionState,
  getTargetNotificationMode,
  loadNotificationPrefs,
  setTargetNotificationMode,
  showPwaOrDesktopNotification,
  subscribeToNotificationPrefs,
  type NotificationPrefs,
} from '../lib/notifications';
import {
  getUpcomingServerEventsCount,
  subscribeToEvents,
} from '../lib/events';
import { ServerEventsModal } from './ServerEventsModal';
import { subscribeToStarTipInbox, type StarTipInboxEntry } from '../lib/starTips';
import {
  getServerBoostCount,
  getServerBoostPerks,
  getUserServerBoostCount,
  MAX_SERVER_BOOSTS,
  userHasBoostedServer,
} from '../lib/serverBoosts';
import { ServerBoostModal } from './ServerBoostModal';
import { ServerLobbyView } from './ServerLobbyView';

interface AppShellPageProps {
  user: UserProfile;
  savedAccounts: UserProfile[];
  servers: ServerProfile[];
  server: ServerProfile;
  members: UserProfile[];
  presence: Record<string, PresenceRecord>;
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  activeChannelId?: string | null;
  openDmStoreNonce?: number;
  openArtStudioNonce?: number;
  onUserUpdated?: (updated: UserProfile) => void;
  onSelectChannel?: (channelId: string | null) => void;
  onSelectServer: (serverId: string) => void;
  onServerUpdated?: (server: ServerProfile) => void;
  onServerCreated: (server: ServerProfile) => void;
  onSwitchAccount: (userId: string) => void;
  onAccountAdded: (user: UserProfile) => void;
  onRemoveAccount: (userId: string) => void;
  onOpenSettings: (initialTab?: SettingsTab) => void;
  onOpenServerSettings: (initialTab?: ServerSettingsTab) => void;
  customAccessories?: CustomAccessoryRecord[];
}

type ActiveSpace = 'server' | 'dms' | 'discover';
type MobilePanel = 'browse' | 'chat' | 'members';

const MemberRow = memo(function MemberRow({
  member,
  status,
  activity,
  boostCount = 0,
  isSelected,
  isOfflineGroup = false,
  onSelect,
  onOpenContextMenu,
}: {
  member: UserProfile;
  status: EffectiveStatus;
  customStatusText?: string;
  customStatusEmoji?: string | null;
  activity?: PresenceActivity | null;
  boostCount?: number;
  isOwner?: boolean;
  isSelected: boolean;
  isOfflineGroup?: boolean;
  taggedRole?: ServerRole | null;
  guildTag?: ResolvedGuildTag | null;
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  onSelect: (memberId: string) => void;
  onOpenContextMenu?: (
    member: UserProfile,
    coords: { x: number; y: number },
  ) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const { bind: bindContextMenu, consumeLongPressClick } = useContextMenuBinder();
  const memberDeco = getAvatarDecorationById(member.avatarDecorationId);
  const memberDecoAsset = memberDeco?.items?.[0]?.asset ?? null;
  const memberNameplate = getNameplateById(member.nameplateId);
  const memberPet = getPetById(member.petId);
  const memberNamePres = buildUserNamePresentation(member.nameStyle, { compact: true });

  return (
    <button
      type="button"
      data-member-row="true"
      {...(onOpenContextMenu
        ? bindContextMenu((coords) => onOpenContextMenu(member, coords))
        : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => {
        if (consumeLongPressClick()) return;
        onSelect(member.id);
      }}
      className={`context-menu-target perf-row relative w-full px-2.5 py-2 md:px-2 md:py-1.5 rounded-lg md:rounded-md flex items-center gap-2.5 text-left transition-colors duration-100 cursor-pointer ${
        isSelected
          ? 'bg-white/[0.14] opacity-100'
          : isOfflineGroup
            ? 'opacity-50 hover:opacity-100 hover:bg-white/[0.08]'
            : 'hover:bg-white/[0.08]'
      }`}
    >
      <NameplateBackdrop
        nameplate={memberNameplate}
        animate={hovered || isSelected}
        roundedClass="rounded-md"
      />
      <div className="relative z-10 shrink-0 overflow-visible">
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
      <div className="relative z-10 min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`block text-sm font-medium ${
              memberNameplate
                ? 'text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]'
                : isOfflineGroup
                  ? 'text-white/85'
                  : 'text-white/95'
            } truncate min-w-0 ${memberNamePres.className}`}
            style={memberNamePres.style}
          >
            {member.displayName || member.username}
          </span>
          <PetInline pet={memberPet} size="xs" className="shrink-0" />
          {boostCount > 0 && (
            <ServerBoosterBadgeInline boosts={boostCount} compact />
          )}
        </div>
        {activity && !isOfflineGroup && (
          <p className="text-[11px] text-emerald-300/90 leading-tight truncate flex items-center gap-1">
            <Gamepad2 className="w-3 h-3 shrink-0" />
            <span className="truncate">Playing {activity.gameName}</span>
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
  activity,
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
  activity?: PresenceActivity | null;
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
  const selfNameplate = getNameplateById(user.nameplateId);
  const selfPet = getPetById(user.petId);
  const selfNamePres = buildUserNamePresentation(user.nameStyle, { compact: true });

  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative min-h-[58px] py-1.5 shrink-0 px-2.5 discord-glass-dock hidden md:flex items-center justify-between gap-2"
    >
      <NameplateBackdrop
        nameplate={selfNameplate}
        animate={hovered || userPopupOpen}
        roundedClass="rounded-none"
      />
      <Tooltip content="View Profile & Status" side="top">
        <button
          ref={userBarBtnRef}
          type="button"
          onClick={onTogglePopup}
          aria-expanded={userPopupOpen}
          className={`relative z-10 flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-md px-1 py-1 -mx-1 transition-colors cursor-pointer ${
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
            <div className="flex items-center gap-1 min-w-0">
              <p
                className={`text-[13px] font-semibold text-white leading-tight truncate ${
                  selfNameplate ? 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]' : ''
                } ${selfNamePres.className}`}
                style={selfNamePres.style}
              >
                {user.displayName || user.username}
              </p>
              <PetInline pet={selfPet} size="xs" />
            </div>
            {activity ? (
              <p className="text-[11px] text-white/75 leading-tight truncate flex items-center gap-1">
                <Gamepad2 className="w-3 h-3 shrink-0 text-white/60" />
                <span className="truncate">Playing {activity.gameName}</span>
              </p>
            ) : (
              <p className="text-[11px] text-white/55 leading-tight truncate">
                {STATUS_LABELS[status]}
              </p>
            )}
            <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-white/70 leading-tight tabular-nums">
              <img
                src="/stars.png"
                alt="Stars"
                className="w-3 h-3 object-contain shrink-0"
              />
              <span>{userStars.toLocaleString()}</span>
            </div>
          </div>
        </button>
      </Tooltip>

      <div className="relative z-10 flex items-center gap-0.5 shrink-0">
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
                ? 'text-white/35 hover:text-white hover:bg-white/[0.08]'
                : snowMode === 'blizzard'
                  ? 'text-white bg-white/[0.14] hover:bg-white/[0.22]'
                  : 'text-white/75 hover:text-white hover:bg-white/[0.08]'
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
            className="relative w-8 h-8 rounded-md flex items-center justify-center text-white/65 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            {savedAccountsCount > 1 && (
              <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-white" />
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
  globalRanks,
  activeChannelId: controlledChannelId,
  openDmStoreNonce = 0,
  openArtStudioNonce = 0,
  onUserUpdated,
  onSelectChannel,
  onSelectServer,
  onServerUpdated,
  onServerCreated,
  onSwitchAccount,
  onAccountAdded,
  onRemoveAccount,
  onOpenSettings,
  onOpenServerSettings,
  customAccessories = [],
}: AppShellPageProps) {
  const resolvedGlobalRanks = globalRanks ?? getCachedGlobalRanks();
  const [activeSpace, setActiveSpace] = useState<ActiveSpace>('server');
  const joinedServerCustomEmojis = useMemo(
    () =>
      collectJoinedServerCustomEmojis(
        servers,
        activeSpace === 'server' ? server.id : undefined,
      ),
    [servers, activeSpace, server.id],
  );
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('chat');
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>('all');
  const [globalServers, setGlobalServers] = useState<GlobalServerEntry[]>([]);
  const [leavingServer, setLeavingServer] = useState(false);
  const [showMembers, setShowMembers] = useState(true);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [mobileEditChannels, setMobileEditChannels] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [boostModalServerId, setBoostModalServerId] = useState<string | null>(null);
  const [eventsModalServerId, setEventsModalServerId] = useState<string | null>(null);
  const [eventsVersion, setEventsVersion] = useState(0);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [accountSwitcherOpen, setAccountSwitcherOpen] = useState(false);

  useEffect(() => {
    const unsubEvents = subscribeToEvents(() => setEventsVersion((v) => v + 1));
    const unsubPrefs = subscribeToNotificationPrefs(setNotifPrefs);
    return () => {
      unsubEvents();
      unsubPrefs();
    };
  }, []);
  const [recap2026Open, setRecap2026Open] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const {
    isInstallable,
    isInstalled,
    installState,
    isInIframe,
    install: triggerPWAInstall,
  } = usePWAInstall();
  const [userPopupOpen, setUserPopupOpen] = useState(false);
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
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
  const [adminDeletingUserId, setAdminDeletingUserId] = useState<string | null>(null);
  const [channelViewMode, setChannelViewMode] = useState<'my' | 'all'>('my');
  const [viewingLobby, setViewingLobby] = useState<boolean>(false);
  const lastLobbyServerIdRef = useRef<string | null>(null);
  const voice = useVoiceSession(user.id);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [audioUnlockNonce, setAudioUnlockNonce] = useState(0);
  const unlockVoiceAudio = useCallback(() => {
    setAudioPlaybackBlocked(false);
    setAudioUnlockNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!voice.connectedRoom) {
      setAudioPlaybackBlocked(false);
    }
  }, [voice.connectedRoom]);

  useEffect(() => {
    if (!audioPlaybackBlocked || !voice.connectedRoom) return;
    const handleUnlockGesture = () => {
      unlockVoiceAudio();
    };
    window.addEventListener('pointerdown', handleUnlockGesture);
    window.addEventListener('keydown', handleUnlockGesture);
    return () => {
      window.removeEventListener('pointerdown', handleUnlockGesture);
      window.removeEventListener('keydown', handleUnlockGesture);
    };
  }, [audioPlaybackBlocked, voice.connectedRoom, unlockVoiceAudio]);

  const [serverVoiceMap, setServerVoiceMap] = useState<
    Record<string, VoiceParticipantState[]>
  >({});

  useEffect(() => {
    if (!server.id) {
      setServerVoiceMap({});
      return;
    }
    return subscribeToServerVoiceParticipants(server.id, setServerVoiceMap);
  }, [server.id]);

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [socialState, setSocialState] = useState<SocialState>(EMPTY_SOCIAL_STATE);
  const [dmView, setDmView] = useState<'friends' | 'chat' | 'hub'>('friends');
  const [hubSection, setHubSection] = useState<TalkyHubSection>('menu');
  const [profileViewsMap, setProfileViewsMap] = useState<Record<string, UserProfileViewsRecord>>({});
  const [adventServerOffsetMs, setAdventServerOffsetMs] = useState(0);
  const [activeDmPeerId, setActiveDmPeerId] = useState<string | null>(null);
  const [activeGroupDmId, setActiveGroupDmId] = useState<string | null>(null);
  const [groupDmModal, setGroupDmModal] = useState<
    { mode: 'create' } | { mode: 'manage'; groupId: string } | null
  >(null);
  const [hoveredDmId, setHoveredDmId] = useState<string | null>(null);
  const [dmListFilter, setDmListFilter] = useState<'all' | 'unread'>('all');
  const [dmSidebarSearch, setDmSidebarSearch] = useState('');
  const [dmPickerOpen, setDmPickerOpen] = useState(false);
  const [showDmProfilePanel, setShowDmProfilePanel] = useState(true);
  const [socialBusyAction, setSocialBusyAction] = useState<string | null>(null);
  const [socialError, setSocialError] = useState('');
  const [activeContextMenu, setActiveContextMenu] =
    useState<ContextMenuState | null>(null);
  const [pendingInsertText, setPendingInsertText] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const { bind: bindContextMenu, consumeLongPressClick } = useContextMenuBinder();

  const serverMenuRef = useRef<HTMLDivElement>(null);
  const dmPickerRef = useRef<HTMLDivElement>(null);
  const dmSearchInputRef = useRef<HTMLInputElement>(null);
  const popoutRef = useRef<HTMLDivElement>(null);
  const userPopupRef = useRef<HTMLDivElement>(null);
  const userBarBtnRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const pendingJumpChannelIdRef = useRef<string | null>(null);
  const handledStoreNonceRef = useRef<number>(0);
  const handledArtStudioNonceRef = useRef<number>(0);

  const sessionStartRef = useRef<number>(Date.now());
  const notifiedMsgIdsRef = useRef<Set<string>>(new Set());
  const notifiedDmKeysRef = useRef<Set<string>>(new Set());
  const markedDmDeliveredRef = useRef<Record<string, number>>({});
  const initializedChannelKeysRef = useRef<Set<string>>(new Set());
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const serversRef = useRef(servers);
  serversRef.current = servers;
  const userRef = useRef(user);
  userRef.current = user;
  const onSelectServerRef = useRef(onSelectServer);
  onSelectServerRef.current = onSelectServer;
  const onUserUpdatedRef = useRef(onUserUpdated);
  onUserUpdatedRef.current = onUserUpdated;

  const [lastSeenMap, setLastSeenMap] = useState<Record<string, number>>(() =>
    loadChannelLastSeenMap(user.id),
  );
  const lastSeenMapRef = useRef(lastSeenMap);
  lastSeenMapRef.current = lastSeenMap;

  const [channelHeads, setChannelHeads] = useState<Record<string, ChannelMessage[]>>({});
  const [silentToasts, setSilentToasts] = useState<SilentMentionToast[]>([]);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getNotificationPermissionState());
  const [receivedStarTips, setReceivedStarTips] = useState<StarTipInboxEntry[]>([]);
  const [inboxSeenAt, setInboxSeenAt] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const raw = window.localStorage.getItem(`talky_inbox_seen_${user.id}`);
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [openFriendsPendingNonce, setOpenFriendsPendingNonce] = useState(0);

  const [serverOrg, setServerOrg] = useState<UserServerOrganization>(() =>
    loadLocalServerOrg(user.id),
  );
  const [folderModal, setFolderModal] = useState<{
    mode: 'create' | 'edit';
    folder?: ServerFolder | null;
    initialServerIds?: string[];
  } | null>(null);
  const [railDraggingToken, setRailDraggingToken] = useState<string | null>(null);
  const [railDragOver, setRailDragOver] = useState<{
    token: string;
    mode: 'before' | 'after' | 'into-folder';
  } | null>(null);

  const [snowMode, , cycleSnowMode] = useSnowMode();

  const hasServers = Boolean(server.id && servers.some((s) => s.id === server.id));
  const owner = hasServers && isServerOwner(user, server);
  const canEditServer = hasServers && canAccessServerSettings(user, server);
  const canEditChannels = hasServers && canManageChannels(user, server);
  const canEditMemberRoles = hasServers && canAssignRoles(user, server);
  const canPin = hasServers && canPinMessages(user, server);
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
    sessionStartRef.current = Date.now();
    setLastSeenMap(loadChannelLastSeenMap(user.id));
    notifiedMsgIdsRef.current.clear();
    notifiedDmKeysRef.current.clear();
    markedDmDeliveredRef.current = {};
    initializedChannelKeysRef.current.clear();
    for (const timer of toastTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    toastTimersRef.current.clear();
    setSilentToasts([]);
    setActiveDmPeerId(null);
    setDmView('friends');
    setHubSection('menu');
    setSocialError('');
    try {
      const raw = window.localStorage.getItem(`talky_inbox_seen_${user.id}`);
      setInboxSeenAt(raw ? Number(raw) || 0 : 0);
    } catch {
      setInboxSeenAt(0);
    }
  }, [user.id]);

  useEffect(() => {
    if (!openDmStoreNonce || openDmStoreNonce === handledStoreNonceRef.current) return;
    handledStoreNonceRef.current = openDmStoreNonce;
    setActiveSpace('dms');
    setDmView('hub');
    setHubSection('store');
    setSelectedMemberId(null);
    setServerMenuOpen(false);
    setMobilePanel('chat');
  }, [openDmStoreNonce]);

  useEffect(() => {
    if (!openArtStudioNonce || openArtStudioNonce === handledArtStudioNonceRef.current) return;
    handledArtStudioNonceRef.current = openArtStudioNonce;
    setActiveSpace('dms');
    setDmView('hub');
    setHubSection('studio');
    setSelectedMemberId(null);
    setServerMenuOpen(false);
    setMobilePanel('chat');
  }, [openArtStudioNonce]);

  useEffect(() => {
    return () => {
      for (const timer of toastTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      toastTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    setServerOrg(loadLocalServerOrg(user.id));
    return subscribeToUserServerOrg(user.id, setServerOrg);
  }, [user.id]);

  useEffect(() => {
    return subscribeToAllUsers(setAllUsers);
  }, []);

  useEffect(() => {
    return subscribeToUserSocialState(user.id, setSocialState);
  }, [user.id]);

  useEffect(() => {
    return subscribeToStarTipInbox(user.id, setReceivedStarTips);
  }, [user.id]);

  useEffect(() => {
    return subscribeToServerTimeOffset((offset) => {
      setAdventServerOffsetMs(offset);
    });
  }, []);

  useEffect(() => {
    return subscribeToAllProfileViews(setProfileViewsMap);
  }, []);

  useEffect(() => {
    if (!selectedMemberId || selectedMemberId === user.id) return;
    void recordProfileView(user.id, selectedMemberId);
  }, [selectedMemberId, user.id]);

  const readyAdventCount = useMemo(() => {
    const unlockedMaxDay = getUnlockedAdventMaxDay(Date.now() + adventServerOffsetMs);
    const claims = normalizeAdventClaims(user.advent2026Claims);
    return ADVENT_DOORS.filter((d) => d.day <= unlockedMaxDay && !claims[String(d.day)]).length;
  }, [adventServerOffsetMs, user.advent2026Claims]);

  const dailyRewardStatus = useMemo(
    () => computeDailyRewardStatus(user, Date.now() + adventServerOffsetMs),
    [user, adventServerOffsetMs],
  );

  useEffect(() => {
    setStatusCustomInput(user.customStatusText ?? '');
    setStatusEmojiInput(user.customStatusEmoji ?? '');
  }, [user.id, user.customStatusText, user.customStatusEmoji]);

  useEffect(() => {
    if (!userPopupOpen) setStatusPickerOpen(false);
  }, [userPopupOpen]);

  useEffect(() => {
    if (!server.id || !server.lobby?.enabled) {
      lastLobbyServerIdRef.current = server.id || null;
      setViewingLobby(false);
      return;
    }
    if (lastLobbyServerIdRef.current !== server.id) {
      lastLobbyServerIdRef.current = server.id;
      if (pendingJumpChannelIdRef.current) {
        setViewingLobby(false);
      } else {
        setViewingLobby(Boolean(server.lobby.landOnLobbyByDefault));
      }
    }
  }, [server.id, server.lobby?.enabled, server.lobby?.landOnLobbyByDefault]);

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
      const preferredDefault =
        visibleChannels.find((c) => c.kind !== 'voice') ?? visibleChannels[0];
      setActiveChannelId(preferredDefault.id);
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

  const activeGroupDm = useMemo(
    () =>
      activeGroupDmId
        ? socialState.groupDms.find((g) => g.groupId === activeGroupDmId) ?? null
        : null,
    [activeGroupDmId, socialState.groupDms],
  );

  const activeGroupDmMembers = useMemo(() => {
    if (!activeGroupDm) return [];
    return activeGroupDm.memberIds
      .map((id) => allUsersMap.get(id))
      .filter((u): u is UserProfile => Boolean(u));
  }, [activeGroupDm, allUsersMap]);

  const activeDmId = useMemo(() => {
    if (activeGroupDm) return activeGroupDm.groupId;
    if (activeDmPeer) return getDmChannelId(user.id, activeDmPeer.id);
    return null;
  }, [user.id, activeDmPeer, activeGroupDm]);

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
      activeGroupDm
        ? createDefaultChannelItem(0, {
            id: activeGroupDm.groupId,
            name: activeGroupDm.name,
          })
        : activeDmPeer && activeDmId
          ? createDefaultChannelItem(0, {
              id: activeDmId,
              name: activeDmPeer.displayName || activeDmPeer.username,
            })
          : null,
    [activeGroupDm, activeDmPeer, activeDmId],
  );

  const visibleDmThreads = useMemo(
    () =>
      socialState.dmThreads.filter(
        (t) => !t.hidden && t.peerId !== user.id && allUsersMap.has(t.peerId),
      ),
    [socialState.dmThreads, user.id, allUsersMap],
  );

  const visibleGroupDms = socialState.groupDms;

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
    const ts = Math.max(
      Date.now(),
      activeDmThreadMeta?.lastMessageAt ?? activeGroupDm?.lastMessageAt ?? 0,
    );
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
  }, [
    activeSpace,
    dmView,
    activeDmId,
    activeDmThreadMeta?.lastMessageAt,
    activeGroupDm?.lastMessageAt,
    user.id,
  ]);

  function scheduleToastDismiss(toastId: string, delayMs = 5500) {
    const existing = toastTimersRef.current.get(toastId);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    const timer = window.setTimeout(() => {
      toastTimersRef.current.delete(toastId);
      setSilentToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, delayMs);
    toastTimersRef.current.set(toastId, timer);
  }

  function pauseToastTimer(toastId: string) {
    const existing = toastTimersRef.current.get(toastId);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(toastId);
    }
  }

  function dismissToast(toastId: string) {
    pauseToastTimer(toastId);
    setSilentToasts((prev) => prev.filter((t) => t.id !== toastId));
  }

  function enqueueToast(newToast: SilentMentionToast) {
    setSilentToasts((prev) => {
      const next = [newToast, ...prev.filter((t) => t.id !== newToast.id)];
      if (next.length > 4) {
        for (const dropped of next.slice(4)) {
          pauseToastTimer(dropped.id);
        }
        return next.slice(0, 4);
      }
      return next;
    });
    scheduleToastDismiss(newToast.id, 5500);
  }

  const enqueueToastRef = useRef(enqueueToast);
  enqueueToastRef.current = enqueueToast;

  const jumpToToastRef = useRef<(toast: SilentMentionToast) => void>(() => {});
  jumpToToastRef.current = (toast: SilentMentionToast) => {
    if (toast.kind === 'dm' && toast.dmId?.startsWith('gdm_')) {
      setActiveSpace('dms');
      setDmView('chat');
      setActiveDmPeerId(null);
      setActiveGroupDmId(toast.dmId);
      setSelectedMemberId(null);
      setDmPickerOpen(false);
      setDmSidebarSearch('');
      setMobilePanel('chat');
      markChannelSeen(DM_SERVER_ID, toast.dmId, Date.now());
      dismissToast(toast.id);
      return;
    }
    if (toast.kind === 'dm' && toast.peerId) {
      const peer = memberLookupRef.current.get(toast.peerId);
      if (peer) {
        setActiveSpace('dms');
        setDmView('chat');
        setActiveGroupDmId(null);
        setActiveDmPeerId(peer.id);
        setSelectedMemberId(null);
        setDmPickerOpen(false);
        setDmSidebarSearch('');
        setMobilePanel('chat');
        if (toast.dmId) {
          markChannelSeen(DM_SERVER_ID, toast.dmId, Date.now());
        }
      }
      dismissToast(toast.id);
      return;
    }
    pendingJumpChannelIdRef.current = toast.channelId;
    setViewingLobby(false);
    setActiveSpace('server');
    onSelectServerRef.current(toast.serverId);
    setActiveChannelId(toast.channelId);
    setMobilePanel('chat');
    if (toast.messageId) {
      setJumpTarget({ messageId: toast.messageId, nonce: Date.now() });
    }
    markChannelSeen(toast.serverId, toast.channelId, Date.now());
    dismissToast(toast.id);
  };

  const watchTargetsKey = useMemo(() => {
    const prioritized = [...servers].sort((a, b) =>
      a.id === server.id ? -1 : b.id === server.id ? 1 : 0,
    );
    const keys: string[] = [];
    for (const srv of prioritized) {
      const perServerLimit = srv.id === server.id ? 16 : 3;
      let addedForServer = 0;
      for (const item of srv.items || []) {
        if (item.type === 'channel' && canUserViewChannel(userRef.current, srv, item)) {
          keys.push(`${srv.id}/${item.id}`);
          addedForServer += 1;
          if (keys.length >= 24) return keys.join('|');
          if (addedForServer >= perServerLimit) break;
        }
      }
    }
    return keys.join('|');
  }, [servers, server.id, user.id, user.email]);

  useEffect(() => {
    if (!user?.id) return;
    const unsubs: (() => void)[] = [];
    let pendingHeadPatch: Record<string, ChannelMessage[]> = {};
    let headFlushRaf: number | null = null;

    const flushChannelHeads = () => {
      headFlushRaf = null;
      const patch = pendingHeadPatch;
      pendingHeadPatch = {};
      const patchKeys = Object.keys(patch);
      if (patchKeys.length === 0) return;
      setChannelHeads((prev) => {
        let next: Record<string, ChannelMessage[]> | null = null;
        for (let i = 0; i < patchKeys.length; i++) {
          const k = patchKeys[i];
          const list = patch[k];
          const old = prev[k];
          if (
            list.length === 0 &&
            (!old || old.length === 0)
          ) {
            if (!old) continue;
          }
          if (
            old &&
            old.length === list.length &&
            old[old.length - 1]?.id === list[list.length - 1]?.id &&
            old[old.length - 1]?.content === list[list.length - 1]?.content
          ) {
            continue;
          }
          if (!next) next = { ...prev };
          next[k] = list;
        }
        return next ?? prev;
      });
    };

    const scheduleHeadPatch = (key: string, list: ChannelMessage[]) => {
      pendingHeadPatch[key] = list;
      if (headFlushRaf === null) {
        headFlushRaf = requestAnimationFrame(flushChannelHeads);
      }
    };

    const prioritized = [...serversRef.current].sort((a, b) =>
      a.id === activeChannelRef.current.serverId
        ? -1
        : b.id === activeChannelRef.current.serverId
          ? 1
          : 0,
    );
    const targets: { srv: ServerProfile; ch: ServerChannelItem }[] = [];
    for (const srv of prioritized) {
      const perServerLimit = srv.id === activeChannelRef.current.serverId ? 16 : 3;
      let addedForServer = 0;
      for (const item of srv.items || []) {
        if (item.type === 'channel' && canUserViewChannel(userRef.current, srv, item)) {
          targets.push({ srv, ch: item });
          addedForServer += 1;
          if (targets.length >= 24 || addedForServer >= perServerLimit) break;
        }
      }
      if (targets.length >= 24) break;
    }

    for (const { srv, ch } of targets) {
      const key = `${srv.id}/${ch.id}`;
      const q = dbQuery(dbRef(`messages/${srv.id}/${ch.id}`), dbLimitToLast(4));
      const unsub = dbOnValue(q, (snap) => {
        if (!snap.exists()) {
          initializedChannelKeysRef.current.add(key);
          scheduleHeadPatch(key, []);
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
        scheduleHeadPatch(key, list);

        const liveUser = userRef.current;
        const liveSrv = serversRef.current.find((s) => s.id === srv.id) ?? srv;

        const focused =
          activeChannelRef.current.space === 'server' &&
          activeChannelRef.current.serverId === srv.id &&
          activeChannelRef.current.channelId === ch.id &&
          (typeof document === 'undefined' || !document.hidden);

        const lastMsg = list[list.length - 1];
        if (focused && lastMsg) {
          markChannelSeen(srv.id, ch.id, Math.max(Date.now(), lastMsg.createdAt));
        }

        const isFirstSnap = !initializedChannelKeysRef.current.has(key);
        initializedChannelKeysRef.current.add(key);

        for (const msg of list) {
          if (msg.authorId === liveUser.id) continue;
          if (notifiedMsgIdsRef.current.has(msg.id)) continue;

          if (isFirstSnap && msg.createdAt <= sessionStartRef.current) {
            notifiedMsgIdsRef.current.add(msg.id);
            continue;
          }
          if (!isFirstSnap && msg.createdAt <= sessionStartRef.current - 15_000) {
            notifiedMsgIdsRef.current.add(msg.id);
            continue;
          }

          const notifKind = classifyMessageNotification(msg, liveUser);
          if (!notifKind) continue;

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
              : notifKind === 'reply'
                ? 'Replied to your message'
                : 'Mentioned you');

          const toastId = `toast_${msg.id}`;
          const newToast: SilentMentionToast = {
            id: toastId,
            kind: notifKind,
            serverId: liveSrv.id,
            serverName: liveSrv.name,
            channelId: ch.id,
            channelName: ch.name,
            messageId: msg.id,
            authorId: msg.authorId,
            authorName,
            authorAvatarUrl: authorProfile?.avatarUrl ?? null,
            authorAvatarColor: authorProfile?.avatarColor ?? '#262626',
            customEmojis: liveSrv.customEmojis,
            preview: previewText.slice(0, 140),
            createdAt: msg.createdAt,
          };

          enqueueToastRef.current(newToast);

          if (typeof document !== 'undefined' && document.hidden) {
            const titleAction =
              notifKind === 'reply' ? 'replied to you' : 'mentioned you';
            void showPwaOrDesktopNotification({
              title: `${authorName} ${titleAction} in #${ch.name}`,
              body: previewText.slice(0, 140),
              tag: msg.id,
              targetKind: 'server',
              targetId: liveSrv.id,
              isMention: true,
              onClick: () => jumpToToastRef.current(newToast),
            });
          }
        }
      });
      unsubs.push(unsub);
    }

    return () => {
      if (headFlushRaf !== null) {
        cancelAnimationFrame(headFlushRaf);
      }
      for (const unsub of unsubs) unsub();
    };
  }, [watchTargetsKey, user.id]);

  // Live Direct Message delivered receipts, toasts & desktop notifications
  useEffect(() => {
    if (!user?.id) return;
    for (const thread of visibleDmThreads) {
      if (!thread.lastMessageSenderId || thread.lastMessageSenderId === user.id) continue;
      if (!thread.lastMessageAt) continue;

      if ((markedDmDeliveredRef.current[thread.dmId] ?? 0) < thread.lastMessageAt) {
        markedDmDeliveredRef.current[thread.dmId] = thread.lastMessageAt;
        void markDmDelivered(thread.dmId, user.id, thread.lastMessageAt);
      }

      const dmKey = `${thread.dmId}_${thread.lastMessageAt}`;
      if (notifiedDmKeysRef.current.has(dmKey)) continue;

      if (thread.lastMessageAt <= sessionStartRef.current - 2000) {
        notifiedDmKeysRef.current.add(dmKey);
        continue;
      }

      const focused =
        activeChannelRef.current.space === 'dms' &&
        activeChannelRef.current.dmView === 'chat' &&
        activeChannelRef.current.dmId === thread.dmId &&
        (typeof document === 'undefined' || !document.hidden);

      notifiedDmKeysRef.current.add(dmKey);

      if (focused) {
        markChannelSeen(
          DM_SERVER_ID,
          thread.dmId,
          Math.max(Date.now(), thread.lastMessageAt),
        );
        continue;
      }

      const peer = allUsersMap.get(thread.peerId);
      if (!peer) continue;

      const authorName = peer.displayName || peer.username;
      const previewText = (thread.lastMessageText || 'Sent you a message').slice(0, 140);
      const toastId = `toast_dm_${dmKey}`;
      const dmToast: SilentMentionToast = {
        id: toastId,
        kind: 'dm',
        serverId: DM_SERVER_ID,
        serverName: 'Direct Message',
        channelId: thread.dmId,
        channelName: `@${peer.username}`,
        dmId: thread.dmId,
        peerId: peer.id,
        authorId: peer.id,
        authorName,
        authorAvatarUrl: peer.avatarUrl ?? null,
        authorAvatarColor: peer.avatarColor ?? '#262626',
        preview: previewText,
        createdAt: thread.lastMessageAt,
      };

      enqueueToastRef.current(dmToast);

      if (typeof document !== 'undefined' && document.hidden) {
        void showPwaOrDesktopNotification({
          title: `${authorName} sent you a Direct Message`,
          body: previewText,
          tag: toastId,
          targetKind: 'dm',
          targetId: thread.dmId,
          isMention: true,
          onClick: () => jumpToToastRef.current(dmToast),
        });
      }
    }
    for (const group of visibleGroupDms) {
      if (!group.lastMessageSenderId || group.lastMessageSenderId === user.id) continue;
      if (!group.lastMessageAt) continue;

      const gKey = `${group.groupId}_${group.lastMessageAt}`;
      if (notifiedDmKeysRef.current.has(gKey)) continue;

      if (group.lastMessageAt <= sessionStartRef.current - 2000) {
        notifiedDmKeysRef.current.add(gKey);
        continue;
      }

      const focused =
        activeChannelRef.current.space === 'dms' &&
        activeChannelRef.current.dmView === 'chat' &&
        activeChannelRef.current.dmId === group.groupId &&
        (typeof document === 'undefined' || !document.hidden);

      notifiedDmKeysRef.current.add(gKey);

      if (focused) {
        markChannelSeen(
          DM_SERVER_ID,
          group.groupId,
          Math.max(Date.now(), group.lastMessageAt),
        );
        continue;
      }

      const sender = allUsersMap.get(group.lastMessageSenderId);
      const senderName =
        sender?.displayName ||
        sender?.username ||
        group.lastMessageSenderName ||
        'Someone';
      const previewText = (group.lastMessageText || 'Sent a message').slice(0, 140);
      const toastId = `toast_gdm_${gKey}`;
      const groupToast: SilentMentionToast = {
        id: toastId,
        kind: 'dm',
        serverId: DM_SERVER_ID,
        serverName: group.name,
        channelId: group.groupId,
        channelName: group.name,
        dmId: group.groupId,
        authorId: group.lastMessageSenderId,
        authorName: senderName,
        authorAvatarUrl: sender?.avatarUrl ?? null,
        authorAvatarColor: sender?.avatarColor ?? group.iconColor ?? '#262626',
        preview: previewText,
        createdAt: group.lastMessageAt,
      };

      enqueueToastRef.current(groupToast);

      if (typeof document !== 'undefined' && document.hidden) {
        void showPwaOrDesktopNotification({
          title: `${senderName} in ${group.name}`,
          body: previewText,
          tag: toastId,
          targetKind: 'dm',
          targetId: group.groupId,
          isMention: true,
          onClick: () => jumpToToastRef.current(groupToast),
        });
      }
    }
  }, [visibleDmThreads, visibleGroupDms, user.id, allUsersMap]);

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
    for (const group of visibleGroupDms) {
      if (!group.lastMessageSenderId || group.lastMessageSenderId === user.id) continue;
      const focused =
        activeSpace === 'dms' &&
        dmView === 'chat' &&
        activeDmId === group.groupId &&
        (typeof document === 'undefined' || !document.hidden);
      if (focused) continue;
      const seenAt = lastSeenMap[`${DM_SERVER_ID}/${group.groupId}`] ?? 0;
      if (group.lastMessageAt > seenAt) count += 1;
    }
    return count;
  }, [
    visibleDmThreads,
    visibleGroupDms,
    user.id,
    activeSpace,
    dmView,
    activeDmId,
    lastSeenMap,
  ]);

  const formatDmTimeShort = (ts: number): string => {
    if (!ts || !Number.isFinite(ts)) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d`;
    const diffWk = Math.floor(diffDay / 7);
    if (diffWk < 52) return `${diffWk}w`;
    return `${Math.floor(diffWk / 52)}y`;
  };

  const unifiedDmRows = useMemo(() => {
    type UnifiedDmRow =
      | {
          kind: 'dm';
          key: string;
          lastMessageAt: number;
          isActive: boolean;
          isUnread: boolean;
          thread: DmThreadMeta;
          peer: UserProfile;
        }
      | {
          kind: 'group';
          key: string;
          lastMessageAt: number;
          isActive: boolean;
          isUnread: boolean;
          group: GroupDmThread;
        };

    const rows: UnifiedDmRow[] = [];
    for (const group of visibleGroupDms) {
      const isActive = dmView === 'chat' && activeGroupDmId === group.groupId;
      const isUnread =
        Boolean(group.lastMessageSenderId) &&
        group.lastMessageSenderId !== user.id &&
        !isActive &&
        group.lastMessageAt > (lastSeenMap[`${DM_SERVER_ID}/${group.groupId}`] ?? 0);
      rows.push({
        kind: 'group',
        key: `grp_${group.groupId}`,
        lastMessageAt: group.lastMessageAt || group.createdAt || 0,
        isActive,
        isUnread,
        group,
      });
    }
    for (const thread of visibleDmThreads) {
      const peer = allUsersMap.get(thread.peerId);
      if (!peer) continue;
      const isActive = dmView === 'chat' && activeDmPeerId === peer.id;
      const isUnread =
        Boolean(thread.lastMessageSenderId) &&
        thread.lastMessageSenderId !== user.id &&
        !isActive &&
        thread.lastMessageAt > (lastSeenMap[`${DM_SERVER_ID}/${thread.dmId}`] ?? 0);
      rows.push({
        kind: 'dm',
        key: `dm_${thread.dmId}`,
        lastMessageAt: thread.lastMessageAt || thread.createdAt || 0,
        isActive,
        isUnread,
        thread,
        peer,
      });
    }

    rows.sort((a, b) => {
      if (a.isUnread !== b.isUnread) return a.isUnread ? -1 : 1;
      return b.lastMessageAt - a.lastMessageAt;
    });
    return rows;
  }, [
    visibleGroupDms,
    visibleDmThreads,
    allUsersMap,
    user.id,
    dmView,
    activeDmPeerId,
    activeGroupDmId,
    lastSeenMap,
  ]);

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
        !(
          e.target instanceof Element &&
          e.target.closest('[data-profile-role-menu="true"]')
        ) &&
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
        (activeSpace === 'dms' &&
          dmView === 'chat' &&
          Boolean(activeDmPeer || activeGroupDm));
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
  }, [
    serverMenuOpen,
    dmPickerOpen,
    userPopupOpen,
    activeSpace,
    activeChannel,
    dmView,
    activeDmPeer,
    activeGroupDm,
  ]);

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
      activity: PresenceActivity | null;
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

  const resolveGuildTagForUser = useCallback(
    (targetUser: UserProfile | null | undefined) =>
      resolveUserGuildTag(targetUser, servers, globalServers),
    [servers, globalServers],
  );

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
    setActiveGroupDmId(null);
    setActiveDmPeerId(peer.id);
    setSelectedMemberId(null);
    setDmPickerOpen(false);
    setDmSidebarSearch('');
    setMobilePanel('chat');
    markChannelSeen(DM_SERVER_ID, dmId, Date.now());
    void openOrCreateDmThread(user, peer);
  }

  function handleOpenGroupDm(groupId: string) {
    if (!groupId) return;
    setActiveSpace('dms');
    setDmView('chat');
    setActiveDmPeerId(null);
    setActiveGroupDmId(groupId);
    setSelectedMemberId(null);
    setDmPickerOpen(false);
    setDmSidebarSearch('');
    setMobilePanel('chat');
    markChannelSeen(DM_SERVER_ID, groupId, Date.now());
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
          String(u.username ?? '').toLowerCase().includes(q) ||
          String(u.displayName ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [allUsers, user.id, socialState.blockedIds, socialState.friendIds, dmSidebarSearch]);

  const serverNamePresentation = buildServerNameTextPresentation(server.nameStyle);
  const theme = server.theme;
  const serverHasCustomTheme = hasCustomServerTheme(theme);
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
    if (leavingServer || owner || isTalkyHqServer(server)) return;
    setLeavingServer(true);
    const res = await leaveServer(user, server);
    setLeavingServer(false);
    setServerMenuOpen(false);
    if (res.ok) {
      const nextSrv = servers.find((s) => s.id !== server.id);
      onSelectServer(nextSrv?.id ?? '');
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
    const res = target.isBot
      ? await removeBotFromServer({ owner: user, bot: target, serverId: server.id })
      : await kickServerMember(user, server, target);
    setKickingMember(false);
    if (!res.ok) {
      setMemberActionError(res.error || 'Could not kick member.');
      setConfirmKickMemberId(null);
      return;
    }
    setConfirmKickMemberId(null);
    setSelectedMemberId(null);
  }

  async function handleAdminInstantDelete(target: UserProfile) {
    if (adminDeletingUserId || !isAdminUser(user)) return;
    if (target.id === user.id || isSuperAdmin(target)) return;
    setMemberActionError('');
    setAdminDeletingUserId(target.id);
    const res = await adminInstantDeleteAccountAndData(user, target);
    setAdminDeletingUserId(null);
    if (!res.ok) {
      setMemberActionError(res.error || 'Could not delete account.');
      return;
    }
    const wiped = new Set(res.wipedIds || [target.id]);
    if (selectedMemberId && wiped.has(selectedMemberId)) {
      setSelectedMemberId(null);
    }
    if (activeDmPeerId && wiped.has(activeDmPeerId)) {
      setActiveDmPeerId(null);
    }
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

  function copyTextToClipboard(value: string) {
    if (!value) return;
    void navigator.clipboard?.writeText(value).catch(() => {});
  }

  const canInsertIntoActiveChat =
    (activeSpace === 'server' && Boolean(activeChannel)) ||
    (activeSpace === 'dms' &&
      dmView === 'chat' &&
      Boolean(activeDmPeer || activeGroupDm));

  function queueComposerInsert(text: string) {
    setPendingInsertText({ text, nonce: Date.now() });
    setMobilePanel('chat');
  }

  function markServerAllSeen(targetSrv: ServerProfile) {
    const now = Date.now();
    setLastSeenMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const it of targetSrv.items || []) {
        if (it.type === 'channel' && canUserViewChannel(user, targetSrv, it)) {
          const key = `${targetSrv.id}/${it.id}`;
          if ((next[key] ?? 0) < now) {
            next[key] = now;
            changed = true;
          }
        }
      }
      if (!changed) return prev;
      saveChannelLastSeenMap(user.id, next);
      return next;
    });
  }

  function markInboxOpened() {
    const now = Date.now();
    setInboxSeenAt(now);
    try {
      window.localStorage.setItem(`talky_inbox_seen_${user.id}`, String(now));
    } catch {
      // Ignore storage errors
    }
  }

  function markAllInboxRead() {
    const now = Date.now();
    markInboxOpened();
    setLastSeenMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const srv of servers) {
        for (const it of srv.items || []) {
          if (it.type === 'channel' && canUserViewChannel(user, srv, it)) {
            const key = `${srv.id}/${it.id}`;
            if ((next[key] ?? 0) < now) {
              next[key] = now;
              changed = true;
            }
          }
        }
      }
      for (const thread of visibleDmThreads) {
        const key = `${DM_SERVER_ID}/${thread.dmId}`;
        if ((next[key] ?? 0) < now) {
          next[key] = now;
          changed = true;
        }
      }
      for (const group of visibleGroupDms) {
        const key = `${DM_SERVER_ID}/${group.groupId}`;
        if ((next[key] ?? 0) < now) {
          next[key] = now;
          changed = true;
        }
      }
      if (!changed) return prev;
      saveChannelLastSeenMap(user.id, next);
      return next;
    });
  }

  function persistServerOrg(
    updater: (curr: UserServerOrganization) => UserServerOrganization,
  ) {
    setServerOrg((curr) => {
      const next = updater(curr);
      void saveUserServerOrg(user.id, next);
      return next;
    });
  }

  const railSections = useMemo(
    () => buildRailSections(servers, serverOrg),
    [servers, serverOrg],
  );

  function openUserContextMenu(
    targetUser: UserProfile,
    coords: { x: number; y: number },
    options?: { dmThreadId?: string },
  ) {
    const displayName = targetUser.displayName || targetUser.username;
    const isSelf = targetUser.id === user.id;
    const items: ContextMenuEntry[] = [
      {
        type: 'item',
        id: 'view-profile',
        label: 'View Profile',
        icon: <User className="w-4 h-4" />,
        onSelect: () => setSelectedMemberId(targetUser.id),
      },
    ];

    if (!isSelf) {
      const ctx = buildSocialPermissionContext(
        user.id,
        targetUser.id,
        socialState,
        globalServers,
        servers,
      );
      const dmPerm = computeDmPermission(user, targetUser, ctx);
      const friendPerm = computeFriendRequestPermission(user, targetUser, ctx);

      if (dmPerm.allowed) {
        items.push({
          type: 'item',
          id: 'message-user',
          label: 'Message',
          icon: <MessageCircle className="w-4 h-4" />,
          onSelect: () => handleOpenDm(targetUser),
        });
      }

      if (canInsertIntoActiveChat) {
        items.push({
          type: 'item',
          id: 'mention-user',
          label: `Mention @${targetUser.username}`,
          icon: <AtSign className="w-4 h-4" />,
          onSelect: () => queueComposerInsert(`@${targetUser.username} `),
        });
      }

      items.push({ type: 'separator', id: 'sep-social' });

      if (ctx.areFriends) {
        items.push({
          type: 'item',
          id: 'remove-friend',
          label: 'Remove Friend',
          icon: <UserMinus className="w-4 h-4" />,
          onSelect: () => void removeFriend(user, targetUser.id),
        });
      } else if (ctx.hasIncomingRequest) {
        items.push({
          type: 'item',
          id: 'accept-friend',
          label: 'Accept Friend Request',
          icon: <UserCheck className="w-4 h-4" />,
          onSelect: () => void acceptFriendRequest(user, targetUser.id),
        });
      } else if (ctx.hasOutgoingRequest) {
        items.push({
          type: 'item',
          id: 'cancel-friend',
          label: 'Cancel Friend Request',
          icon: <UserMinus className="w-4 h-4" />,
          onSelect: () => void cancelFriendRequest(user, targetUser.id),
        });
      } else if (friendPerm.allowed) {
        items.push({
          type: 'item',
          id: 'add-friend',
          label: 'Add Friend',
          icon: <UserPlus className="w-4 h-4" />,
          onSelect: () => void sendFriendRequest(user, targetUser, ctx),
        });
      }

      if (ctx.hasBlockedTarget) {
        items.push({
          type: 'item',
          id: 'unblock-user',
          label: 'Unblock',
          icon: <Ban className="w-4 h-4" />,
          onSelect: () => void unblockUser(user, targetUser.id),
        });
      } else {
        items.push({
          type: 'item',
          id: 'block-user',
          label: 'Block',
          icon: <Ban className="w-4 h-4" />,
          danger: true,
          onSelect: () => void blockUser(user, targetUser.id),
        });
      }

      if (options?.dmThreadId) {
        const dmThreadId = options.dmThreadId;
        items.push({
          type: 'item',
          id: 'close-dm',
          label: 'Close DM',
          icon: <X className="w-4 h-4" />,
          onSelect: () => {
            void hideDmThread(user.id, dmThreadId);
            if (dmView === 'chat' && activeDmPeerId === targetUser.id) {
              setActiveDmPeerId(null);
              setDmView('friends');
            }
          },
        });
      }
    } else if (canInsertIntoActiveChat) {
      items.push({
        type: 'item',
        id: 'mention-self',
        label: `Mention @${targetUser.username}`,
        icon: <AtSign className="w-4 h-4" />,
        onSelect: () => queueComposerInsert(`@${targetUser.username} `),
      });
    }

    items.push({ type: 'separator', id: 'sep-copy' });
    items.push({
      type: 'item',
      id: 'copy-username',
      label: 'Copy Username',
      icon: <Copy className="w-4 h-4" />,
      onSelect: () => copyTextToClipboard(targetUser.username),
    });
    items.push({
      type: 'item',
      id: 'copy-user-id',
      label: 'Copy User ID',
      icon: <Hash className="w-4 h-4" />,
      hint: 'ID',
      onSelect: () => copyTextToClipboard(targetUser.id),
    });

    if (!isSelf && activeSpace === 'server') {
      const hierarchyOk = canActOnMemberHierarchy(user, server, targetUser.id, targetUser);
      const canTimeoutTarget = hierarchyOk && canTimeoutMembers(user, server);
      const canKickTarget = targetUser.isBot
        ? (!isTalkyHqServer(server) || isAdminUser(user)) &&
          (isServerOwner(user, server) ||
            isAdminUser(user) ||
            canManageBots(user, server) ||
            canKickMembers(user, server))
        : hierarchyOk && !isTalkyHqServer(server) && canKickMembers(user, server);
      if (canTimeoutTarget || canKickTarget) {
        items.push({ type: 'separator', id: 'sep-mod' });
      }
      if (canTimeoutTarget) {
        const targetTimedOut =
          (server.memberTimeouts?.[targetUser.id] ?? 0) > Date.now();
        const timeoutActions: {
          id: string;
          label: string;
          danger?: boolean;
          onSelect: () => void;
        }[] = [
          {
            id: 'to-1m',
            label: '1m',
            onSelect: () => void handleTimeoutSelectedMember(targetUser, 60_000),
          },
          {
            id: 'to-5m',
            label: '5m',
            onSelect: () =>
              void handleTimeoutSelectedMember(targetUser, 5 * 60_000),
          },
          {
            id: 'to-10m',
            label: '10m',
            onSelect: () =>
              void handleTimeoutSelectedMember(targetUser, 10 * 60_000),
          },
        ];
        if (targetTimedOut) {
          timeoutActions.push({
            id: 'to-clear',
            label: 'Clear',
            onSelect: () => void handleTimeoutSelectedMember(targetUser, 0),
          });
        }
        items.push({
          type: 'actions-row',
          id: 'timeout-row',
          label: 'Timeout',
          icon: <Clock className="w-3.5 h-3.5 text-amber-300" />,
          actions: timeoutActions,
        });
      }
      if (canKickTarget) {
        items.push({
          type: 'item',
          id: 'kick-member',
          label: targetUser.isBot ? `Kick Bot ${displayName}` : `Kick ${displayName}`,
          icon: <UserX className="w-4 h-4" />,
          danger: true,
          onSelect: () => {
            if (targetUser.isBot) {
              void handleKickSelectedMember(targetUser);
            } else {
              setSelectedMemberId(targetUser.id);
              setConfirmKickMemberId(targetUser.id);
            }
          },
        });
      }
    }
    if (!isSelf && isAdminUser(user) && !isSuperAdmin(targetUser)) {
      items.push({ type: 'separator', id: 'sep-admin-wipe' });
      items.push({
        type: 'item',
        id: 'admin-instant-delete',
        label: targetUser.isBot ? 'Delete Bot (Instant)' : 'Delete Account & Data',
        icon: <Trash2 className="w-4 h-4" />,
        danger: true,
        onSelect: () => {
          void handleAdminInstantDelete(targetUser);
        },
      });
    }

    setActiveContextMenu({
      x: coords.x,
      y: coords.y,
      title: displayName,
      subtitle: `@${targetUser.username}`,
      items,
    });
  }

  const openUserContextMenuRef = useRef(openUserContextMenu);
  openUserContextMenuRef.current = openUserContextMenu;

  const handleSelectMember = useCallback((mid: string) => {
    setSelectedMemberId((curr) => (curr === mid ? null : mid));
  }, []);

  const handleOpenMemberContextMenu = useCallback(
    (member: UserProfile, coords: { x: number; y: number }) => {
      openUserContextMenuRef.current(member, coords);
    },
    [],
  );

  const handleOpenUserContextMenuById = useCallback(
    (uid: string, coords: { x: number; y: number }) => {
      const target = memberLookupRef.current.get(uid);
      if (target) openUserContextMenuRef.current(target, coords);
    },
    [],
  );

  const handleSelectServerChannel = useCallback((cid: string) => {
    setViewingLobby(false);
    setActiveChannelId(cid);
    setMobilePanel('chat');
  }, []);

  const handleUserUpdatedStable = useCallback((updated: UserProfile) => {
    onUserUpdatedRef.current?.(updated);
  }, []);

  function openChannelContextMenu(
    item: ServerChannelItem,
    coords: { x: number; y: number },
  ) {
    const items: ContextMenuEntry[] = [
      {
        type: 'item',
        id: 'mark-channel-read',
        label: 'Mark Channel as Read',
        icon: <CheckCheck className="w-4 h-4" />,
        onSelect: () => markChannelSeen(server.id, item.id, Date.now()),
      },
    ];

    if (activeSpace === 'server' && activeChannel) {
      items.push({
        type: 'item',
        id: 'mention-channel',
        label: 'Mention Channel',
        icon: <Hash className="w-4 h-4" />,
        onSelect: () => queueComposerInsert(`#${item.name} `),
      });
    }

    items.push({
      type: 'item',
      id: 'copy-channel-name',
      label: 'Copy Channel Name',
      icon: <Copy className="w-4 h-4" />,
      onSelect: () => copyTextToClipboard(`#${item.name}`),
    });

    items.push({
      type: 'item',
      id: 'copy-channel-id',
      label: 'Copy Channel ID',
      icon: <Hash className="w-4 h-4" />,
      hint: 'ID',
      onSelect: () => copyTextToClipboard(item.id),
    });

    if (canEditChannels) {
      items.push({ type: 'separator', id: 'sep-ch-edit' });
      items.push({
        type: 'item',
        id: 'edit-channel',
        label: 'Edit Channel',
        icon: <Pencil className="w-4 h-4" />,
        onSelect: () => setItemModal({ mode: 'channel', item }),
      });
      items.push({
        type: 'item',
        id: 'dup-channel',
        label: 'Duplicate Channel',
        icon: <Copy className="w-4 h-4" />,
        onSelect: () => void handleDuplicateItem(item.id),
      });
      items.push({
        type: 'item',
        id: 'del-channel',
        label: 'Delete Channel',
        icon: <Trash2 className="w-4 h-4" />,
        danger: true,
        onSelect: () => void handleDeleteItem(item.id),
      });
    }

    setActiveContextMenu({
      x: coords.x,
      y: coords.y,
      title: `#${item.name}`,
      items,
    });
  }

  function openDividerContextMenu(
    item: ServerDividerItem,
    coords: { x: number; y: number },
  ) {
    const isCollapsed = Boolean(collapsedDividerIds[item.id]);
    const items: ContextMenuEntry[] = [
      {
        type: 'item',
        id: 'toggle-divider',
        label: isCollapsed ? 'Expand Section' : 'Collapse Section',
        icon: <ChevronsUpDown className="w-4 h-4" />,
        onSelect: () =>
          setCollapsedDividerIds((prev) => ({
            ...prev,
            [item.id]: !prev[item.id],
          })),
      },
    ];

    if (item.label.trim()) {
      items.push({
        type: 'item',
        id: 'copy-divider-label',
        label: 'Copy Category Name',
        icon: <Copy className="w-4 h-4" />,
        onSelect: () => copyTextToClipboard(item.label.trim()),
      });
    }

    items.push({
      type: 'item',
      id: 'copy-divider-id',
      label: 'Copy Divider ID',
      icon: <Hash className="w-4 h-4" />,
      hint: 'ID',
      onSelect: () => copyTextToClipboard(item.id),
    });

    if (canEditChannels) {
      items.push({ type: 'separator', id: 'sep-div-edit' });
      items.push({
        type: 'item',
        id: 'edit-divider',
        label: 'Edit Divider',
        icon: <Pencil className="w-4 h-4" />,
        onSelect: () => setItemModal({ mode: 'divider', item }),
      });
      items.push({
        type: 'item',
        id: 'dup-divider',
        label: 'Duplicate Divider',
        icon: <Copy className="w-4 h-4" />,
        onSelect: () => void handleDuplicateItem(item.id),
      });
      items.push({
        type: 'item',
        id: 'del-divider',
        label: 'Delete Divider',
        icon: <Trash2 className="w-4 h-4" />,
        danger: true,
        onSelect: () => void handleDeleteItem(item.id),
      });
    }

    setActiveContextMenu({
      x: coords.x,
      y: coords.y,
      title: item.label.trim() || 'Section Divider',
      items,
    });
  }

  function openServerContextMenu(
    targetSrv: ServerProfile,
    coords: { x: number; y: number },
  ) {
    const isTargetOwner = isServerOwner(user, targetSrv);
    const canOpenSettings = canAccessServerSettings(user, targetSrv);
    const canCreateCh = canManageChannels(user, targetSrv);
    const isPinned = railSections.pinnedServerSet.has(targetSrv.id);
    const currentFolder = railSections.serverFolderMap.get(targetSrv.id) ?? null;
    const otherFolders = serverOrg.folders.filter((f) => f.id !== currentFolder?.id);

    const ensureSelected = () => {
      setActiveSpace('server');
      if (targetSrv.id !== server.id) {
        onSelectServer(targetSrv.id);
      }
    };

    const items: ContextMenuEntry[] = [
      {
        type: 'item',
        id: 'mark-srv-read',
        label: 'Mark Server as Read',
        icon: <CheckCheck className="w-4 h-4" />,
        onSelect: () => markServerAllSeen(targetSrv),
      },
      {
        type: 'item',
        id: 'pin-srv-toggle',
        label: isPinned
          ? 'Unpin from Top'
          : currentFolder
            ? 'Remove from Folder & Pin'
            : 'Pin to Top',
        icon: isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />,
        onSelect: () =>
          persistServerOrg((curr) => toggleServerPinned(curr, targetSrv.id)),
      },
    ];

    items.push({ type: 'separator', id: 'sep-srv-folder' });
    if (currentFolder) {
      items.push({
        type: 'item',
        id: 'remove-from-folder',
        label: `Remove from "${currentFolder.name}"`,
        icon: <FolderOpen className="w-4 h-4" />,
        onSelect: () =>
          persistServerOrg((curr) => removeServerFromFolder(curr, targetSrv.id)),
      });
    }
    for (const folder of otherFolders.slice(0, 4)) {
      items.push({
        type: 'item',
        id: `move-to-folder-${folder.id}`,
        label: currentFolder ? `Move to "${folder.name}"` : `Add to "${folder.name}"`,
        icon: <Folder className="w-4 h-4" />,
        onSelect: () =>
          persistServerOrg((curr) =>
            addServerToFolder(curr, targetSrv.id, folder.id),
          ),
      });
    }
    items.push({
      type: 'item',
      id: 'new-folder-with-srv',
      label: 'Create Folder with Server',
      icon: <FolderPlus className="w-4 h-4" />,
      onSelect: () =>
        setFolderModal({
          mode: 'create',
          initialServerIds: [targetSrv.id],
        }),
    });

    items.push({ type: 'separator', id: 'sep-srv-manage' });

    items.push({
      type: 'item',
      id: 'srv-boost',
      label: 'Boost Server',
      icon: <Zap className="w-4 h-4 text-amber-300" />,
      hint: `${getServerBoostCount(targetSrv)}/${MAX_SERVER_BOOSTS}`,
      onSelect: () => {
        ensureSelected();
        setBoostModalServerId(targetSrv.id);
      },
    });

    if (canOpenSettings) {
      items.push({
        type: 'item',
        id: 'srv-settings',
        label: 'Server Settings',
        icon: <Settings className="w-4 h-4" />,
        onSelect: () => {
          ensureSelected();
          onOpenServerSettings();
        },
      });
    }

    if (isTargetOwner) {
      items.push({
        type: 'item',
        id: 'srv-emojis',
        label: 'Manage Emojis',
        icon: <Smile className="w-4 h-4" />,
        hint: `${targetSrv.customEmojis?.length ?? 0}/${getServerBoostPerks(targetSrv).emojiLimit}`,
        onSelect: () => {
          ensureSelected();
          onOpenServerSettings('emojis');
        },
      });
    }

    if (canCreateCh) {
      items.push({
        type: 'item',
        id: 'srv-create-channel',
        label: 'Create Channel',
        icon: <Plus className="w-4 h-4" />,
        onSelect: () => {
          ensureSelected();
          setItemModal({ mode: 'channel', item: null });
        },
      });
    }

    items.push({ type: 'separator', id: 'sep-srv-copy' });
    items.push({
      type: 'item',
      id: 'copy-srv-id',
      label: 'Copy Server ID',
      icon: <Hash className="w-4 h-4" />,
      hint: 'ID',
      onSelect: () => copyTextToClipboard(targetSrv.id),
    });

    if (!isTargetOwner && !isTalkyHqServer(targetSrv)) {
      items.push({ type: 'separator', id: 'sep-srv-leave' });
      items.push({
        type: 'item',
        id: 'leave-srv',
        label: 'Leave Server',
        icon: <LogOut className="w-4 h-4" />,
        danger: true,
        onSelect: () => {
          void leaveServer(user, targetSrv).then((res) => {
            if (res.ok && targetSrv.id === server.id) {
              const nextSrv = servers.find((s) => s.id !== targetSrv.id);
              onSelectServer(nextSrv?.id ?? '');
            }
          });
        },
      });
    }

    setActiveContextMenu({
      x: coords.x,
      y: coords.y,
      title: targetSrv.name,
      subtitle: currentFolder ? `Folder: ${currentFolder.name}` : undefined,
      items,
    });
  }

  function openFolderContextMenu(
    folder: ServerFolder,
    memberServers: ServerProfile[],
    coords: { x: number; y: number },
  ) {
    const items: ContextMenuEntry[] = [
      {
        type: 'item',
        id: 'toggle-folder-collapse',
        label: folder.collapsed ? 'Expand Folder' : 'Collapse Folder',
        icon: folder.collapsed ? (
          <FolderOpen className="w-4 h-4" />
        ) : (
          <Folder className="w-4 h-4" />
        ),
        onSelect: () =>
          persistServerOrg((curr) => toggleFolderCollapsed(curr, folder.id)),
      },
      {
        type: 'item',
        id: 'pin-folder-toggle',
        label: folder.pinned ? 'Unpin Folder from Top' : 'Pin Folder to Top',
        icon: folder.pinned ? (
          <PinOff className="w-4 h-4" />
        ) : (
          <Pin className="w-4 h-4" />
        ),
        onSelect: () =>
          persistServerOrg((curr) => toggleFolderPinned(curr, folder.id)),
      },
      {
        type: 'item',
        id: 'edit-folder',
        label: 'Edit Folder',
        icon: <Pencil className="w-4 h-4" />,
        onSelect: () => setFolderModal({ mode: 'edit', folder }),
      },
      {
        type: 'item',
        id: 'mark-folder-read',
        label: 'Mark Folder as Read',
        icon: <CheckCheck className="w-4 h-4" />,
        onSelect: () => {
          for (const srv of memberServers) {
            markServerAllSeen(srv);
          }
        },
      },
      { type: 'separator', id: 'sep-fld-dissolve' },
      {
        type: 'item',
        id: 'dissolve-folder',
        label: 'Dissolve Folder',
        icon: <Trash2 className="w-4 h-4" />,
        danger: true,
        onSelect: () =>
          persistServerOrg((curr) => dissolveServerFolder(curr, folder.id)),
      },
    ];

    setActiveContextMenu({
      x: coords.x,
      y: coords.y,
      title: folder.name,
      subtitle: `${memberServers.length} server${memberServers.length === 1 ? '' : 's'}`,
      items,
    });
  }

  function openRailEmptyContextMenu(coords: { x: number; y: number }) {
    setActiveContextMenu({
      x: coords.x,
      y: coords.y,
      title: 'Server Rail',
      items: [
        {
          type: 'item',
          id: 'rail-new-folder',
          label: 'Create Server Folder',
          icon: <FolderPlus className="w-4 h-4" />,
          onSelect: () =>
            setFolderModal({
              mode: 'create',
              initialServerIds: server ? [server.id] : [],
            }),
        },
        {
          type: 'item',
          id: 'rail-add-server',
          label: 'Add a Server',
          icon: <Plus className="w-4 h-4" />,
          onSelect: () => setCreateServerOpen(true),
        },
      ],
    });
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1 || window.innerWidth >= 768) return;
    if (
      activeContextMenu ||
      selectedMemberId ||
      itemModal ||
      createServerOpen ||
      serverMenuOpen
    ) {
      touchStartRef.current = null;
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl?.closest(
        'input, textarea, select, [data-reaction-picker="true"], [data-context-menu="true"]',
      )
    ) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (
      !start ||
      activeContextMenu ||
      hasRecentLongPress() ||
      e.changedTouches.length !== 1 ||
      window.innerWidth >= 768
    ) {
      return;
    }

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
      {/* Far-left sleek 68px server rail */}
      <nav
        aria-label="Servers and Direct Messages"
        className="w-[68px] shrink-0 h-full discord-glass-rail flex flex-col items-center pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-3 gap-2"
      >
        {/* Direct Messages button */}
        <div className="relative w-full flex items-center justify-center group">
          <span
            aria-hidden="true"
            className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
              activeSpace === 'dms'
                ? 'h-9 opacity-100'
                : totalDmNotifications > 0
                  ? 'h-2.5 opacity-100'
                  : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
            }`}
          />
          <div className="relative w-[50px] h-[50px] shrink-0">
            <Tooltip content="Direct Messages" side="right">
              <button
                type="button"
                onClick={() => {
                  setActiveSpace('dms');
                  setSelectedMemberId(null);
                  setServerMenuOpen(false);
                }}
                aria-label="Direct Messages"
                className="w-[50px] h-[50px] bg-transparent border-0 shadow-none flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer"
              >
                <img
                  src="/logo.png?v=5"
                  alt="Direct Messages"
                  referrerPolicy="no-referrer"
                  className="w-[46px] h-[46px] object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                />
              </button>
            </Tooltip>
            {totalDmNotifications > 0 && (
              <span
                aria-label={`${totalDmNotifications} direct message or friend notifications`}
                className="pointer-events-none absolute -right-0.5 -bottom-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-[#08080a] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
              >
                {totalDmNotifications > 99 ? '99+' : totalDmNotifications}
              </span>
            )}
          </div>
        </div>

        {/* Hairline separator */}
        <div className="w-7 h-px rounded-full bg-white/[0.1] shrink-0" />

        {/* Pinned + Organized Server Folders & Servers */}
        <div
          onContextMenu={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault();
              openRailEmptyContextMenu({ x: e.clientX, y: e.clientY });
            }
          }}
          className="w-full flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col items-center gap-2 pb-2"
        >
          {(() => {
            const renderServerGlyph = (
              srv: ServerProfile,
              size: 'md' | 'mini' = 'md',
            ) => {
              const initials = srv.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');
              if (srv.iconUrl) {
                return (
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
                );
              }
              return (
                <span
                  className={
                    size === 'mini'
                      ? 'text-[9px] font-bold text-white/90 tracking-tight pointer-events-none'
                      : 'text-sm font-bold text-white/90 tracking-tight pointer-events-none'
                  }
                >
                  {initials || 'S'}
                </span>
              );
            };

            const renderServerButton = (
              srv: ServerProfile,
              options: {
                token?: string;
                pinned?: boolean;
                inFolder?: boolean;
              } = {},
            ) => {
              const isActiveSrv = activeSpace === 'server' && srv.id === server.id;
              const srvMentions = unreadMentionsByServer[srv.id] ?? 0;
              const srvBoostPerks = getServerBoostPerks(srv);
              const isDropBefore =
                options.token &&
                railDragOver?.token === options.token &&
                railDragOver.mode === 'before';
              const isDropAfter =
                options.token &&
                railDragOver?.token === options.token &&
                railDragOver.mode === 'after';

              return (
                <div
                  key={srv.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    const tok = `srv:${srv.id}`;
                    setRailDraggingToken(tok);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', tok);
                  }}
                  onDragOver={(e) => {
                    if (!options.token || !railDraggingToken) return;
                    if (railDraggingToken === options.token) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const mode =
                      e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
                    setRailDragOver({ token: options.token, mode });
                  }}
                  onDragLeave={() => {
                    if (options.token && railDragOver?.token === options.token) {
                      setRailDragOver(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const srcToken =
                      railDraggingToken || e.dataTransfer.getData('text/plain');
                    const mode =
                      railDragOver?.mode === 'after' ? 'after' : 'before';
                    setRailDraggingToken(null);
                    setRailDragOver(null);
                    if (!srcToken || !options.token || srcToken === options.token) {
                      return;
                    }
                    persistServerOrg((curr) => {
                      let next = curr;
                      if (srcToken.startsWith('srv:')) {
                        const srcSrvId = srcToken.slice(4);
                        if (railSections.serverFolderMap.has(srcSrvId)) {
                          next = removeServerFromFolder(next, srcSrvId);
                        }
                      }
                      return reorderRailEntries(
                        next,
                        railSections.allTopTokens,
                        srcToken,
                        options.token!,
                        mode,
                      );
                    });
                  }}
                  onDragEnd={() => {
                    setRailDraggingToken(null);
                    setRailDragOver(null);
                  }}
                  className="relative w-full flex items-center justify-center group shrink-0"
                >
                  {isDropBefore && (
                    <span className="pointer-events-none absolute -top-1 left-3 right-3 h-0.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] z-20" />
                  )}
                  {!options.inFolder && (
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
                  )}
                  <div
                    className={`relative ${
                      options.inFolder ? 'w-11 h-11' : 'w-12 h-12'
                    } shrink-0`}
                  >
                    <Tooltip
                      content={
                        srvBoostPerks.level > 0
                          ? `${srv.name} · Boost Lvl ${srvBoostPerks.level}`
                          : srv.name
                      }
                      side="right"
                    >
                      <button
                        type="button"
                        {...bindContextMenu((coords) =>
                          openServerContextMenu(srv, coords),
                        )}
                        onClick={() => {
                          if (consumeLongPressClick()) return;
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
                                    : srvBoostPerks.apexCrestUnlocked
                                      ? 'rgba(252,211,77,0.65)'
                                      : undefined,
                                boxShadow:
                                  theme.railStyle === 'glow'
                                    ? `0 0 16px ${hexToRgba(theme.accentColor, 0.55)}`
                                    : srvBoostPerks.apexCrestUnlocked
                                      ? '0 0 16px rgba(252,211,77,0.35)'
                                      : srvBoostPerks.railAuraUnlocked
                                        ? '0 0 14px rgba(255,255,255,0.22)'
                                        : undefined,
                              }
                            : srvBoostPerks.apexCrestUnlocked
                              ? {
                                  boxShadow: '0 0 12px rgba(252,211,77,0.2)',
                                }
                              : srvBoostPerks.railAuraUnlocked
                                ? {
                                    boxShadow: '0 0 10px rgba(255,255,255,0.14)',
                                  }
                                : undefined
                        }
                        className={`context-menu-target ${
                          options.inFolder ? 'w-11 h-11' : 'w-12 h-12'
                        } overflow-hidden flex items-center justify-center transition-all duration-150 cursor-pointer ${
                          theme.railStyle === 'square'
                            ? 'rounded-xl'
                            : isActiveSrv
                              ? 'rounded-[16px]'
                              : 'rounded-[24px] hover:rounded-[16px]'
                        } ${
                          isActiveSrv
                            ? 'bg-white/[0.16] border border-white/[0.22]'
                            : srvBoostPerks.apexCrestUnlocked
                              ? 'bg-white/[0.08] hover:bg-white/[0.14] border border-amber-300/35'
                              : srvBoostPerks.railAuraUnlocked
                                ? 'bg-white/[0.08] hover:bg-white/[0.14] border border-white/20'
                                : 'bg-white/[0.06] hover:bg-white/[0.13] border border-transparent hover:border-white/[0.14]'
                        }`}
                      >
                        {renderServerGlyph(srv, 'md')}
                      </button>
                    </Tooltip>
                    {srvMentions > 0 && (
                      <span
                        aria-label={`${srvMentions} unread mention${srvMentions === 1 ? '' : 's'} in ${srv.name}`}
                        className="pointer-events-none absolute -right-0.5 -bottom-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-[#08080a] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                      >
                        {srvMentions > 99 ? '99+' : srvMentions}
                      </span>
                    )}
                  </div>
                  {isDropAfter && (
                    <span className="pointer-events-none absolute -bottom-1 left-3 right-3 h-0.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] z-20" />
                  )}
                </div>
              );
            };

            const renderEntry = (entry: RailEntry) => {
              if (entry.kind === 'server') {
                return renderServerButton(entry.server, {
                  token: entry.token,
                  pinned: entry.pinned,
                });
              }

              const { folder, servers: memberServers, pinned, token } = entry;
              const folderMentions = memberServers.reduce(
                (sum, srv) => sum + (unreadMentionsByServer[srv.id] ?? 0),
                0,
              );
              const containsActive =
                activeSpace === 'server' &&
                memberServers.some((srv) => srv.id === server.id);

              const isDropBefore =
                railDragOver?.token === token && railDragOver.mode === 'before';
              const isDropAfter =
                railDragOver?.token === token && railDragOver.mode === 'after';
              const isDropInto =
                railDragOver?.token === token && railDragOver.mode === 'into-folder';

              const handleFolderDragOver = (e: React.DragEvent<HTMLDivElement>) => {
                if (!railDraggingToken || railDraggingToken === token) return;
                e.preventDefault();
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
                const draggingServer = railDraggingToken.startsWith('srv:');
                if (draggingServer && relY >= 0.22 && relY <= 0.78) {
                  setRailDragOver({ token, mode: 'into-folder' });
                } else {
                  setRailDragOver({
                    token,
                    mode: relY < 0.5 ? 'before' : 'after',
                  });
                }
              };

              const handleFolderDrop = (e: React.DragEvent<HTMLDivElement>) => {
                e.preventDefault();
                e.stopPropagation();
                const srcToken =
                  railDraggingToken || e.dataTransfer.getData('text/plain');
                const dropMode = railDragOver?.mode ?? 'into-folder';
                setRailDraggingToken(null);
                setRailDragOver(null);
                if (!srcToken || srcToken === token) return;

                if (dropMode === 'into-folder' && srcToken.startsWith('srv:')) {
                  const srcSrvId = srcToken.slice(4);
                  persistServerOrg((curr) =>
                    addServerToFolder(curr, srcSrvId, folder.id),
                  );
                  return;
                }

                persistServerOrg((curr) => {
                  let next = curr;
                  if (srcToken.startsWith('srv:')) {
                    const srcSrvId = srcToken.slice(4);
                    if (railSections.serverFolderMap.has(srcSrvId)) {
                      next = removeServerFromFolder(next, srcSrvId);
                    }
                  }
                  return reorderRailEntries(
                    next,
                    railSections.allTopTokens,
                    srcToken,
                    token,
                    dropMode === 'after' ? 'after' : 'before',
                  );
                });
              };

              if (folder.collapsed) {
                return (
                  <div
                    key={folder.id}
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      setRailDraggingToken(token);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', token);
                    }}
                    onDragOver={handleFolderDragOver}
                    onDragLeave={() => {
                      if (railDragOver?.token === token) setRailDragOver(null);
                    }}
                    onDrop={handleFolderDrop}
                    onDragEnd={() => {
                      setRailDraggingToken(null);
                      setRailDragOver(null);
                    }}
                    className="relative w-full flex items-center justify-center group shrink-0"
                  >
                    {isDropBefore && (
                      <span className="pointer-events-none absolute -top-1 left-3 right-3 h-0.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] z-20" />
                    )}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 w-1 rounded-r-full bg-white transition-all duration-150 ${
                        containsActive
                          ? 'h-8 opacity-100'
                          : folderMentions > 0
                            ? 'h-2.5 opacity-100'
                            : 'h-0 opacity-0 group-hover:h-5 group-hover:opacity-100'
                      }`}
                    />
                    <div className="relative w-12 h-12 shrink-0">
                      <Tooltip
                        content={`${folder.name} (${memberServers.length})`}
                        side="right"
                      >
                        <button
                          type="button"
                          {...bindContextMenu((coords) =>
                            openFolderContextMenu(folder, memberServers, coords),
                          )}
                          onClick={() => {
                            if (consumeLongPressClick()) return;
                            persistServerOrg((curr) =>
                              toggleFolderCollapsed(curr, folder.id),
                            );
                          }}
                          aria-label={`${folder.name} folder`}
                          style={{
                            backgroundColor: hexToRgba(folder.color, 0.12),
                            borderColor: isDropInto
                              ? '#ffffff'
                              : hexToRgba(folder.color, containsActive ? 0.48 : 0.25),
                          }}
                          className={`context-menu-target w-12 h-12 rounded-[16px] border p-1.5 grid grid-cols-2 grid-rows-2 gap-0.5 place-items-center transition-all duration-150 cursor-pointer hover:brightness-110 ${
                            isDropInto ? 'ring-2 ring-white/70 scale-105' : ''
                          }`}
                        >
                          {memberServers.slice(0, 4).map((srv) => (
                            <span
                              key={srv.id}
                              className="w-4 h-4 rounded-[5px] bg-black/45 overflow-hidden flex items-center justify-center"
                            >
                              {renderServerGlyph(srv, 'mini')}
                            </span>
                          ))}
                        </button>
                      </Tooltip>
                      {folderMentions > 0 && (
                        <span
                          aria-label={`${folderMentions} unread mention${folderMentions === 1 ? '' : 's'} in ${folder.name}`}
                          className="pointer-events-none absolute -right-0.5 -bottom-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-[#08080a] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                        >
                          {folderMentions > 99 ? '99+' : folderMentions}
                        </span>
                      )}
                    </div>
                    {isDropAfter && (
                      <span className="pointer-events-none absolute -bottom-1 left-3 right-3 h-0.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] z-20" />
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={folder.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    setRailDraggingToken(token);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', token);
                  }}
                  onDragOver={handleFolderDragOver}
                  onDragLeave={() => {
                    if (railDragOver?.token === token) setRailDragOver(null);
                  }}
                  onDrop={handleFolderDrop}
                  onDragEnd={() => {
                    setRailDraggingToken(null);
                    setRailDragOver(null);
                  }}
                  className="relative w-full flex flex-col items-center shrink-0"
                >
                  {isDropBefore && (
                    <span className="pointer-events-none absolute -top-1 left-3 right-3 h-0.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] z-20" />
                  )}
                  <div
                    style={{
                      backgroundColor: hexToRgba(folder.color, 0.08),
                      borderColor: isDropInto
                        ? '#ffffff'
                        : hexToRgba(folder.color, 0.22),
                    }}
                    className={`w-[56px] rounded-[20px] border py-1.5 flex flex-col items-center gap-1.5 transition-all duration-150 ${
                      isDropInto ? 'ring-2 ring-white/70' : ''
                    }`}
                  >
                    <div className="relative w-11 h-11 shrink-0">
                      <Tooltip
                        content={`${folder.name} — Click to collapse`}
                        side="right"
                      >
                        <button
                          type="button"
                          {...bindContextMenu((coords) =>
                            openFolderContextMenu(folder, memberServers, coords),
                          )}
                          onClick={() => {
                            if (consumeLongPressClick()) return;
                            persistServerOrg((curr) =>
                              toggleFolderCollapsed(curr, folder.id),
                            );
                          }}
                          aria-label={`Collapse ${folder.name}`}
                          style={{
                            backgroundColor: hexToRgba(folder.color, 0.14),
                            color: folder.color,
                          }}
                          className="context-menu-target w-11 h-11 rounded-[14px] flex items-center justify-center hover:brightness-110 transition-all cursor-pointer"
                        >
                          <FolderOpen className="w-5 h-5" />
                        </button>
                      </Tooltip>
                    </div>
                    {memberServers.map((srv) =>
                      renderServerButton(srv, { inFolder: true }),
                    )}
                  </div>
                  {isDropAfter && (
                    <span className="pointer-events-none absolute -bottom-1 left-3 right-3 h-0.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)] z-20" />
                  )}
                </div>
              );
            };

            return (
              <>
                {railSections.pinnedEntries.length > 0 && (
                  <>
                    <div className="w-full flex flex-col items-center gap-2 pt-0.5">
                      {railSections.pinnedEntries.map((entry) => renderEntry(entry))}
                    </div>
                    {railSections.unpinnedEntries.length > 0 && (
                      <div className="w-6 h-[1.5px] rounded-full bg-white/[0.16] my-0.5 shrink-0" />
                    )}
                  </>
                )}
                {railSections.unpinnedEntries.map((entry) => renderEntry(entry))}
              </>
            );
          })()}

          {/* Create Personal Server (+) Button */}
          <div className="relative w-full flex items-center justify-center group shrink-0">
            <Tooltip content="Add a Server" side="right">
              <button
                type="button"
                onClick={() => setCreateServerOpen(true)}
                aria-label="Add a Server"
                className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-white/[0.045] hover:bg-white/[0.12] text-white/60 hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer"
              >
                <Plus className="w-5 h-5" />
              </button>
            </Tooltip>
          </div>

          {/* Create Server Folder Button */}
          <div className="relative w-full flex items-center justify-center group shrink-0">
            <Tooltip content="Create Server Folder" side="right">
              <button
                type="button"
                onClick={() =>
                  setFolderModal({
                    mode: 'create',
                    initialServerIds: server ? [server.id] : [],
                  })
                }
                aria-label="Create Server Folder"
                className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-white/[0.045] hover:bg-white/[0.12] text-white/55 hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer"
              >
                <FolderPlus className="w-5 h-5" />
              </button>
            </Tooltip>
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
                className={`w-12 h-12 flex items-center justify-center transition-all duration-150 cursor-pointer ${
                  activeSpace === 'discover'
                    ? 'rounded-[16px] bg-white/[0.16] text-white'
                    : 'rounded-[24px] hover:rounded-[16px] bg-white/[0.045] hover:bg-white/[0.12] text-white/60 hover:text-white'
                }`}
              >
                <Compass className="w-5 h-5" />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Talky 2026 Recap & Download / Install App pinned cleanly to bottom of rail */}
        <div className="w-full pt-1.5 pb-3 flex flex-col items-center gap-1.5 border-t border-white/[0.06] shrink-0">
          <Tooltip content="Your Talky 2026" side="right">
            <button
              type="button"
              onClick={() => setRecap2026Open(true)}
              aria-label="Your Talky 2026"
              className="relative w-11 h-11 rounded-[22px] hover:rounded-[14px] hover:bg-white/[0.12] text-white/65 hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer"
            >
              <Award className="w-4 h-4" />
            </button>
          </Tooltip>

          {!isInstalled && (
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
                className="relative w-11 h-11 rounded-[22px] hover:rounded-[14px] hover:bg-white/[0.12] text-white/60 hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
        </div>
      </nav>

      {/* Classic Discord 240px left sidebar (expands to fill remaining width on mobile browse mode) */}
      <aside
        style={{
          backgroundColor:
            activeSpace === 'server' &&
            serverHasCustomTheme &&
            isCustomServerSidebarColor(theme.sidebarColor)
              ? hexToRgba(theme.sidebarColor, Math.min(0.82, Math.max(0.55, theme.surfaceOpacity)))
              : undefined,
        }}
        className="flex-1 min-w-0 md:flex-none md:w-[264px] shrink-0 h-full discord-glass-sidebar flex flex-col relative pt-[env(safe-area-inset-top)] md:pt-0"
      >
        {activeSpace === 'dms' ? (
          <>
            {/* Clean DM Search Header */}
            <div
              ref={dmPickerRef}
              className="h-14 md:h-12 shrink-0 px-2.5 border-b border-white/[0.065] flex items-center relative"
            >
              <button
                type="button"
                onClick={() => {
                  setDmPickerOpen(true);
                  requestAnimationFrame(() => dmSearchInputRef.current?.focus());
                }}
                className="w-full h-10 md:h-8 px-3 md:px-2.5 rounded-xl md:rounded-lg bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-white/55 hover:text-white/80 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="truncate">Find or start a conversation</span>
                <Search className="w-3.5 h-3.5 shrink-0" />
              </button>

              {dmPickerOpen && (
                <div className="absolute left-2 right-2 top-[58px] md:top-[52px] z-50 discord-glass-popover rounded-xl p-2 space-y-2 shadow-2xl">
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

            {/* Minimalist Friends, Hub & Unified Messages List */}
            <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setDmView('friends');
                  setMobilePanel('chat');
                }}
                className={`w-full px-3 py-2.5 md:px-2.5 md:py-2 rounded-xl md:rounded-lg text-[13.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  dmView === 'friends'
                    ? 'bg-white/[0.1] text-white font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="truncate">Friends</span>
                </span>
                {socialState.incomingRequests.length > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {socialState.incomingRequests.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDmView('hub');
                  setHubSection(dailyRewardStatus.canClaim ? 'daily' : 'menu');
                  setMobilePanel('chat');
                }}
                className={`w-full px-3 py-2.5 md:px-2.5 md:py-2 rounded-xl md:rounded-lg text-[13.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  dmView === 'hub'
                    ? 'bg-white/[0.1] text-white font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Compass className="w-4 h-4 shrink-0" />
                  <span className="truncate">Talky Hub</span>
                </span>
                {(readyAdventCount > 0 || dailyRewardStatus.canClaim) && (
                  <span
                    aria-label="Rewards available in Talky Hub"
                    className="w-2 h-2 rounded-full bg-amber-300 shrink-0"
                  />
                )}
              </button>

              <div className="pt-3.5 space-y-1.5">
                <div className="px-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40 truncate">
                      Messages
                    </span>
                    {unreadDmCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold tabular-nums leading-none shrink-0">
                        {unreadDmCount} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setGroupDmModal({ mode: 'create' })}
                      title="Create Group DM"
                      aria-label="Create Group DM"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-white/45 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDmPickerOpen(true);
                        requestAnimationFrame(() => dmSearchInputRef.current?.focus());
                      }}
                      title="New Message"
                      aria-label="New Message"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-white/45 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Unread Filter Toggle (only shown when unread messages exist) */}
                {unreadDmCount > 0 && (
                  <div className="px-1.5 flex items-center gap-1">
                    {(['all', 'unread'] as const).map((mode) => {
                      const selected = dmListFilter === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDmListFilter(mode)}
                          className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'bg-white/[0.12] text-white'
                              : 'text-white/45 hover:text-white/80 hover:bg-white/[0.04]'
                          }`}
                        >
                          {mode === 'all' ? 'All' : `Unread (${unreadDmCount})`}
                        </button>
                      );
                    })}
                  </div>
                )}

                {(() => {
                  const effectiveFilter = unreadDmCount > 0 ? dmListFilter : 'all';
                  const displayedRows =
                    effectiveFilter === 'unread'
                      ? unifiedDmRows.filter((row) => row.isUnread)
                      : unifiedDmRows;

                  if (displayedRows.length === 0) {
                    return (
                      <div className="px-2.5 py-6 text-center space-y-1">
                        <p className="text-xs text-white/45">
                          {effectiveFilter === 'unread'
                            ? 'All caught up.'
                            : 'No conversations yet.'}
                        </p>
                        {effectiveFilter === 'all' && (
                          <p className="text-[11px] text-white/30">
                            Open Friends or tap + to start a chat.
                          </p>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-0.5">
                      {displayedRows.map((row) => {
                        const shortTime = formatDmTimeShort(row.lastMessageAt);

                        if (row.kind === 'group') {
                          const { group, isActive, isUnread } = row;
                          const previewRaw = (group.lastMessageText || '').trim();
                          const previewText = previewRaw
                            ? group.lastMessageSenderId === user.id
                              ? `You: ${previewRaw}`
                              : group.lastMessageSenderName
                                ? `${group.lastMessageSenderName}: ${previewRaw}`
                                : previewRaw
                            : `${group.memberIds.length} members`;

                          return (
                            <button
                              key={row.key}
                              type="button"
                              onClick={() => handleOpenGroupDm(group.groupId)}
                              className={`relative w-full rounded-xl px-2.5 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer overflow-hidden ${
                                isActive
                                  ? 'bg-white/[0.11] text-white'
                                  : isUnread
                                    ? 'bg-rose-500/[0.08] hover:bg-rose-500/[0.13] text-white'
                                    : 'hover:bg-white/[0.05] text-white/75 hover:text-white'
                              }`}
                            >
                              {isUnread && (
                                <span
                                  aria-hidden="true"
                                  className="w-[3px] h-7 rounded-r-full bg-rose-500 shrink-0 absolute left-0 top-1/2 -translate-y-1/2"
                                />
                              )}
                              <div
                                className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-white shrink-0"
                                style={{ backgroundColor: group.iconColor || '#27272a' }}
                              >
                                <Users className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                  <span
                                    className={`text-[13px] truncate ${
                                      isUnread ? 'font-bold text-white' : 'font-medium'
                                    }`}
                                  >
                                    {group.name}
                                  </span>
                                  <span className="flex items-center gap-1.5 shrink-0">
                                    {shortTime && (
                                      <span
                                        className={`text-[10px] tabular-nums ${
                                          isUnread ? 'text-rose-300 font-semibold' : 'text-white/35'
                                        }`}
                                      >
                                        {shortTime}
                                      </span>
                                    )}
                                    {isUnread && (
                                      <span
                                        aria-label="Unread group message"
                                        className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                                      />
                                    )}
                                  </span>
                                </div>
                                <p
                                  className={`text-[11.5px] truncate ${
                                    isUnread ? 'text-white/80 font-medium' : 'text-white/40'
                                  }`}
                                >
                                  {previewText}
                                </p>
                              </div>
                            </button>
                          );
                        }

                        const { thread, peer, isActive, isUnread } = row;
                        const resolved = resolveMemberPresence(peer, presence, user.id, {
                          friendIds: socialState.friendIds,
                        });
                        const deco = getAvatarDecorationById(peer.avatarDecorationId);
                        const decoAsset = deco?.items?.[0]?.asset ?? null;
                        const peerNameplate = getNameplateById(peer.nameplateId);
                        const peerNamePres = buildUserNamePresentation(peer.nameStyle, {
                          compact: true,
                        });
                        const showNameplate = isActive || hoveredDmId === thread.dmId;
                        const previewRaw = (thread.lastMessageText || '').trim();
                        const previewText = previewRaw
                          ? thread.lastMessageSenderId === user.id
                            ? `You: ${previewRaw}`
                            : previewRaw
                          : 'Say hello';

                        return (
                          <div
                            key={row.key}
                            onMouseEnter={() => setHoveredDmId(thread.dmId)}
                            onMouseLeave={() =>
                              setHoveredDmId((curr) => (curr === thread.dmId ? null : curr))
                            }
                            className={`group relative rounded-xl flex items-center gap-0.5 pr-1 transition-colors overflow-hidden ${
                              isActive
                                ? 'bg-white/[0.11] text-white'
                                : isUnread
                                  ? 'bg-rose-500/[0.08] hover:bg-rose-500/[0.13] text-white'
                                  : 'hover:bg-white/[0.05] text-white/75 hover:text-white'
                            }`}
                          >
                            {isUnread && (
                              <span
                                aria-hidden="true"
                                className="w-[3px] h-7 rounded-r-full bg-rose-500 shrink-0 absolute left-0 top-1/2 -translate-y-1/2 z-20"
                              />
                            )}
                            {showNameplate && (
                              <NameplateBackdrop
                                nameplate={peerNameplate}
                                animate
                                roundedClass="rounded-xl"
                              />
                            )}
                            <button
                              type="button"
                              {...bindContextMenu((coords) =>
                                openUserContextMenu(peer, coords, { dmThreadId: thread.dmId }),
                              )}
                              onClick={() => {
                                if (consumeLongPressClick()) return;
                                handleOpenDm(peer);
                              }}
                              className="context-menu-target relative z-10 flex-1 min-w-0 px-2.5 py-2 flex items-center gap-2.5 text-left cursor-pointer"
                            >
                              <div className="relative shrink-0 overflow-visible">
                                <AvatarMedia
                                  avatarUrl={peer.avatarUrl}
                                  avatarColor={peer.avatarColor}
                                  avatarCrop={peer.avatarCrop}
                                  sizeClass="w-9 h-9"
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
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                  <span
                                    className={`text-[13px] truncate min-w-0 ${
                                      isUnread ? 'font-bold text-white' : 'font-medium'
                                    } ${
                                      showNameplate && peerNameplate
                                        ? 'text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]'
                                        : ''
                                    } ${peerNamePres.className}`}
                                    style={peerNamePres.style}
                                  >
                                    {peer.displayName || peer.username}
                                  </span>
                                  <span className="flex items-center gap-1.5 shrink-0">
                                    {shortTime && (
                                      <span
                                        className={`text-[10px] tabular-nums ${
                                          isUnread ? 'text-rose-300 font-semibold' : 'text-white/35'
                                        }`}
                                      >
                                        {shortTime}
                                      </span>
                                    )}
                                    {isUnread && (
                                      <span
                                        aria-label="Unread direct message"
                                        className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                                      />
                                    )}
                                  </span>
                                </div>
                                <p
                                  className={`text-[11.5px] truncate ${
                                    isUnread
                                      ? 'text-white/80 font-medium'
                                      : showNameplate && peerNameplate
                                        ? 'text-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                                        : 'text-white/40'
                                  }`}
                                >
                                  {previewText}
                                </p>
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
                              className="relative z-10 w-6 h-6 rounded-md flex items-center justify-center text-white/35 hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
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
        ) : !hasServers ? (
          <>
            <div className="h-12 shrink-0 px-4 border-b border-white/[0.06] flex items-center justify-between gap-2">
              <span
                className="text-[15px] font-bold tracking-tight text-white truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Servers
              </span>
            </div>
            <div className="flex-1 p-3 flex flex-col justify-center gap-2 text-center">
              <p className="text-xs font-semibold text-white/75">
                No servers yet
              </p>
              <p className="text-[11px] text-white/45 leading-relaxed">
                Create a server from scratch or explore public servers.
              </p>
              <button
                type="button"
                onClick={() => setCreateServerOpen(true)}
                className="mt-1 h-9 px-3 rounded-lg bg-white text-black text-xs font-semibold hover:bg-white/90 transition-colors cursor-pointer"
              >
                Create Server
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSpace('discover');
                  setMobilePanel('chat');
                }}
                className="h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/80 transition-colors cursor-pointer"
              >
                Browse Servers
              </button>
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
                    {...bindContextMenu((coords) =>
                      openServerContextMenu(server, coords),
                    )}
                    onClick={() => {
                      if (consumeLongPressClick()) return;
                      setServerMenuOpen((prev) => !prev);
                    }}
                    aria-expanded={serverMenuOpen}
                    aria-label="Server options"
                    className="context-menu-target absolute inset-x-0 top-0 h-12 px-4 flex items-center justify-between gap-2 text-left hover:bg-black/25 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className={`text-[15px] font-bold tracking-tight truncate ${serverNamePresentation.className}`}
                        style={serverNamePresentation.style}
                      >
                        {server.name}
                      </span>
                      <ServerBoostBadgeInline
                        boostLevel={getServerBoostCount(server)}
                        compact
                      />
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
                  {...bindContextMenu((coords) =>
                    openServerContextMenu(server, coords),
                  )}
                  onClick={() => {
                    if (consumeLongPressClick()) return;
                    setServerMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={serverMenuOpen}
                  aria-label="Server options"
                  className={`context-menu-target w-full h-12 px-4 border-b flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors cursor-pointer ${
                    getServerBoostPerks(server).apexCrestUnlocked
                      ? 'border-amber-300/25 shadow-[inset_0_-1px_12px_rgba(252,211,77,0.08)]'
                      : getServerBoostPerks(server).railAuraUnlocked
                        ? 'border-white/20 shadow-[inset_0_-1px_10px_rgba(255,255,255,0.06)]'
                        : 'border-white/[0.065]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span
                      className={`text-[15px] font-bold tracking-tight truncate ${serverNamePresentation.className}`}
                      style={serverNamePresentation.style}
                    >
                      {server.name}
                    </span>
                    <ServerBoostBadgeInline
                      boostLevel={getServerBoostCount(server)}
                      compact
                    />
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
                  <button
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false);
                      setBoostModalServerId(server.id);
                    }}
                    className="w-full px-3 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-white/[0.06] hover:bg-white/[0.15] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span>Server Boost</span>
                      <span className="text-[11px] font-mono text-white/60 tabular-nums">
                        {getServerBoostCount(server)}/{MAX_SERVER_BOOSTS}
                      </span>
                    </span>
                    <Zap className="w-4 h-4 text-white/75" />
                  </button>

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
                  {(() => {
                    const mode = getTargetNotificationMode('server', server.id, notifPrefs);
                    const nextMode =
                      mode === 'all' ? 'mentions' : mode === 'mentions' ? 'muted' : 'all';
                    const label =
                      mode === 'muted'
                        ? 'Alerts: Muted'
                        : mode === 'mentions'
                          ? 'Alerts: @Mentions'
                          : 'Alerts: All';
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = setTargetNotificationMode('server', server.id, nextMode);
                          setNotifPrefs(updated);
                        }}
                        className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>{label}</span>
                        {mode === 'muted' ? (
                          <BellOff className="w-4 h-4 text-rose-300/85" />
                        ) : (
                          <Bell className="w-4 h-4 text-white/75" />
                        )}
                      </button>
                    );
                  })()}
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
                  {!owner && !isTalkyHqServer(server) && (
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

            {Boolean(server.id) && (
              <div className="px-2 pt-2 space-y-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEventsModalServerId(server.id)}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between gap-2 text-left text-white/65 hover:text-white transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Calendar className="w-3.5 h-3.5 shrink-0 text-white/55" />
                    <span className="text-[13px] font-medium truncate">Events</span>
                  </span>
                  {(() => {
                    void eventsVersion;
                    const count = getUpcomingServerEventsCount(server.id);
                    return count > 0 ? (
                      <span className="text-[11px] font-mono text-white/70 tabular-nums shrink-0">
                        {count}
                      </span>
                    ) : null;
                  })()}
                </button>

                <button
                  type="button"
                  onClick={() => setBoostModalServerId(server.id)}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between gap-2 text-left text-white/65 hover:text-white transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Zap className="w-3.5 h-3.5 shrink-0 text-white/55" />
                    <span className="text-[13px] font-medium truncate">
                      {getServerBoostCount(server) > 0
                        ? `Boost Level ${getServerBoostCount(server)}`
                        : 'Boost Server'}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono text-white/45 tabular-nums shrink-0">
                    {getServerBoostCount(server)}/{MAX_SERVER_BOOSTS}
                  </span>
                </button>

                {server.lobby?.enabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setViewingLobby(true);
                      setPinnedDrawerOpen(false);
                      setSearchDrawerOpen(false);
                      setMobilePanel('chat');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      viewingLobby
                        ? 'bg-white/[0.12] text-white font-semibold'
                        : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Home className="w-3.5 h-3.5 shrink-0 text-white/55" />
                      <span className="text-[13px] font-medium truncate">
                        {server.lobby.buttonLabel?.trim() || 'Lobby'}
                      </span>
                    </span>
                    <span className="text-[11px] text-white/40 tabular-nums shrink-0">
                      {onlineMembers.length}
                    </span>
                  </button>
                )}

                {hasOnboarding && (
                  <button
                    type="button"
                    onClick={() => setOnboardingModalOpen(true)}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-white/65 hover:text-white flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-white/55" />
                      <span className="text-[13px] font-medium truncate">
                        Channels &amp; Roles
                      </span>
                    </span>
                    {!userOnboardingDone && (
                      <span className="px-1.5 py-0.5 rounded bg-white text-[9.5px] font-bold uppercase tracking-wider text-black shrink-0">
                        New
                      </span>
                    )}
                  </button>
                )}

                {hasOnboarding && hasCustomChannelSelection && (
                  <div className="grid grid-cols-2 gap-1 p-0.5 mt-1 rounded-lg bg-black/30 border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setChannelViewMode('my')}
                      className={`py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        channelViewMode === 'my'
                          ? 'bg-white/[0.12] text-white'
                          : 'text-white/50 hover:text-white'
                      }`}
                    >
                      My Channels
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannelViewMode('all')}
                      className={`py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        channelViewMode === 'all'
                          ? 'bg-white/[0.12] text-white'
                          : 'text-white/50 hover:text-white'
                      }`}
                    >
                      All ({visibleChannels.length})
                    </button>
                  </div>
                )}

                <div className="pt-1 border-b border-white/[0.05]" />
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
                    contextMenuProps={bindContextMenu((coords) =>
                      openDividerContextMenu(item, coords),
                    )}
                    onToggleCollapse={() => {
                      if (consumeLongPressClick() || hasRecentLongPress()) return;
                      setCollapsedDividerIds((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }));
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
                    onEdit={() => setItemModal({ mode: 'divider', item })}
                    onDuplicate={() => handleDuplicateItem(item.id)}
                    onDelete={() => handleDeleteItem(item.id)}
                  />
                ) : (
                  <ChannelRowView
                    key={item.id}
                    item={item}
                    active={
                      (!server.lobby?.enabled || !viewingLobby) &&
                      activeChannel?.id === item.id
                    }
                    connectedVoice={
                      voice.connectedRoom?.serverId === server.id &&
                      voice.connectedRoom?.channelId === item.id
                    }
                    voiceParticipants={
                      item.kind === 'voice'
                        ? (serverVoiceMap[item.id] || []).map((pState) => ({
                            user:
                              pState.userId === user.id
                                ? user
                                : allUsersMap.get(pState.userId) ||
                                  members.find((m) => m.id === pState.userId) || {
                                    ...user,
                                    id: pState.userId,
                                    displayName: 'Member',
                                    username: 'member',
                                    avatarUrl: null,
                                  },
                            state: pState,
                          }))
                        : []
                    }
                    unreadMentions={unreadMentionsByChannel[`${server.id}/${item.id}`] ?? 0}
                    voiceLocked={
                      item.kind === 'voice' && !canUserConnectVoice(user, server, item)
                    }
                    rowStyle={theme.channelRowStyle}
                    accentColor={theme.accentColor}
                    compact={theme.compactMode}
                    contextMenuProps={bindContextMenu((coords) =>
                      openChannelContextMenu(item, coords),
                    )}
                    onSelect={() => {
                      if (consumeLongPressClick() || hasRecentLongPress()) return;
                      setViewingLobby(false);
                      setActiveChannelId(item.id);
                      setMobilePanel('chat');
                      if (item.kind === 'voice' && canUserConnectVoice(user, server, item)) {
                        void voice.joinChannel(
                          {
                            serverId: server.id,
                            serverName: server.name,
                            channelId: item.id,
                            channelName: item.name,
                          },
                          {
                            canSpeak: canUserSpeakInVoice(user, server, item),
                            canVideo: canUserVideoInVoice(user, server, item),
                            canScreenShare: canUserScreenShareInVoice(user, server, item),
                          },
                        );
                      }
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

        {/* Persistent Voice Connected Bar (shown when in a voice call) */}
        {voice.connectedRoom && (
          <div className="shrink-0 px-2.5 py-2 border-t border-white/[0.07] bg-white/[0.03] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const room = voice.connectedRoom;
                if (!room) return;
                setViewingLobby(false);
                setActiveSpace('server');
                if (room.serverId !== server.id) {
                  pendingJumpChannelIdRef.current = room.channelId;
                  onSelectServer(room.serverId);
                } else {
                  setActiveChannelId(room.channelId);
                }
                setMobilePanel('chat');
              }}
              className="min-w-0 flex-1 text-left rounded-md px-1 py-0.5 hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-[11px] font-semibold text-emerald-300 truncate">
                  {voice.connectionState === 'connecting'
                    ? 'Connecting…'
                    : 'Voice Connected'}
                </span>
                {voice.screenSharing && (
                  <span className="px-1 py-0.2 rounded bg-rose-500 text-white text-[8.5px] font-bold uppercase">
                    4K
                  </span>
                )}
              </div>
              <p className="text-[11px] text-white/55 truncate">
                #{voice.connectedRoom.channelName} · {voice.connectedRoom.serverName}
              </p>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              {audioPlaybackBlocked && (
                <Tooltip content="Browser blocked audio — click to enable" side="top">
                  <button
                    type="button"
                    onClick={unlockVoiceAudio}
                    aria-label="Enable voice audio"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </Tooltip>
              )}
              <Tooltip content={voice.muted ? 'Unmute Mic' : 'Mute Mic'} side="top">
                <button
                  type="button"
                  onClick={() => {
                    unlockVoiceAudio();
                    void voice.toggleMute();
                  }}
                  aria-label={voice.muted ? 'Unmute Mic' : 'Mute Mic'}
                  className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                    voice.muted || voice.deafened
                      ? 'text-rose-300 bg-rose-500/20'
                      : 'text-white/75 hover:text-white hover:bg-white/[0.1]'
                  }`}
                >
                  {voice.muted || voice.deafened ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                </button>
              </Tooltip>
              <Tooltip content={voice.deafened ? 'Undeafen' : 'Deafen'} side="top">
                <button
                  type="button"
                  onClick={() => {
                    unlockVoiceAudio();
                    void voice.toggleDeafen();
                  }}
                  aria-label={voice.deafened ? 'Undeafen' : 'Deafen'}
                  className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                    voice.deafened
                      ? 'text-rose-300 bg-rose-500/20'
                      : 'text-white/75 hover:text-white hover:bg-white/[0.1]'
                  }`}
                >
                  <Headphones className="w-3.5 h-3.5" />
                </button>
              </Tooltip>
              <Tooltip
                content={
                  voice.screenSharing ? 'Stop 4K Screen Share' : 'Share Screen (4K)'
                }
                side="top"
              >
                <button
                  type="button"
                  onClick={() => {
                    unlockVoiceAudio();
                    if (voice.screenSharing) {
                      void voice.stopScreenShare();
                    } else {
                      void voice.startScreenShare();
                    }
                  }}
                  aria-label={
                    voice.screenSharing ? 'Stop Screen Share' : 'Share Screen'
                  }
                  className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                    voice.screenSharing
                      ? 'text-emerald-300 bg-emerald-500/20'
                      : 'text-white/75 hover:text-white hover:bg-white/[0.1]'
                  }`}
                >
                  {voice.screenSharing ? (
                    <MonitorOff className="w-3.5 h-3.5" />
                  ) : (
                    <MonitorUp className="w-3.5 h-3.5" />
                  )}
                </button>
              </Tooltip>
              <Tooltip content="Disconnect Voice" side="top">
                <button
                  type="button"
                  onClick={() => void voice.leaveChannel()}
                  aria-label="Disconnect Voice"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-rose-300 hover:text-white hover:bg-rose-500/40 transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                </button>
              </Tooltip>
            </div>
          </div>
        )}

        {/* Flush 52px bottom-left user bar (Desktop; replaced by Bottom Tab Bar on Mobile) */}
        <SelfUserDock
          user={user}
          status={selfPresence.status}
          customStatusText={selfPresence.customStatusText}
          customStatusEmoji={selfPresence.customStatusEmoji}
          activity={selfPresence.activity}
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
          onOpenSettings={() => onOpenSettings()}
        />
      </aside>
      </div>

      {/* Discord-style Mobile Bottom Tab Bar (visible on mobile browse view) */}
      {mobilePanel === 'browse' && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden shrink-0 discord-glass-dock px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 z-30"
        >
          <button
            type="button"
            onClick={() => {
              setActiveSpace('server');
              if (activeChannel) setMobilePanel('chat');
            }}
            className={`h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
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
            className={`relative h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
              activeSpace === 'dms'
                ? 'text-white bg-white/[0.14]'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>Messages</span>
            {totalDmNotifications > 0 && (
              <span className="absolute top-1.5 right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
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
            className={`h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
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
            onClick={() => onOpenSettings()}
            className="h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-white/60 hover:text-white transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => setUserPopupOpen(true)}
            className="h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-white/65 hover:text-white transition-colors cursor-pointer"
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
            activeSpace === 'server' &&
            serverHasCustomTheme &&
            isCustomServerChatColor(theme.chatColor)
              ? hexToRgba(
                  theme.chatColor,
                  theme.backgroundUrl
                    ? Math.min(0.62, Math.max(0.28, theme.surfaceOpacity * 0.65))
                    : Math.min(0.8, Math.max(0.48, theme.surfaceOpacity)),
                )
              : activeSpace === 'server' && theme.backgroundUrl
                ? 'rgba(10, 11, 14, 0.45)'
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
        ) : activeSpace === 'dms' && dmView === 'hub' ? (
          <TalkyHubView
            section={hubSection}
            onChangeSection={setHubSection}
            user={user}
            servers={servers}
            allUsers={allUsers}
            profileViewsMap={profileViewsMap}
            customAccessories={customAccessories}
            globalBadges={globalBadges}
            globalRanks={resolvedGlobalRanks}
            guildTag={resolveGuildTagForUser(user)}
            readyAdventCount={readyAdventCount}
            dailyReady={dailyRewardStatus.canClaim}
            dailyStreak={dailyRewardStatus.effectiveStreak}
            onUserUpdated={(updated) => onUserUpdated?.(updated)}
            onOpenMyAccessories={() => onOpenSettings('profile-accessories')}
            onOpenCheatMenu={() => onOpenSettings('admin-cheat-menu')}
            onInspectProfile={(pid) => setSelectedMemberId(pid)}
            onOpenMobileNav={() => setMobilePanel('browse')}
            mobileBadgeCount={totalAppNotifications}
            headerRight={
              <ActivityInboxPopover
                user={user}
                servers={servers}
                channelHeads={channelHeads}
                lastSeenMap={lastSeenMap}
                sessionStartTs={sessionStartRef.current}
                visibleDmThreads={visibleDmThreads}
                visibleGroupDms={visibleGroupDms}
                incomingRequests={socialState.incomingRequests}
                receivedStarTips={receivedStarTips}
                inboxSeenAt={inboxSeenAt}
                allUsersMap={allUsersMap}
                notifPermission={notifPermission}
                onNotifPermissionChange={setNotifPermission}
                onMarkAllRead={markAllInboxRead}
                onInboxOpened={markInboxOpened}
                onJumpToChannelMessage={(srvId, chId, msgId) => {
                  pendingJumpChannelIdRef.current = chId;
                  setViewingLobby(false);
                  setActiveSpace('server');
                  onSelectServer(srvId);
                  setActiveChannelId(chId);
                  setMobilePanel('chat');
                  setJumpTarget({ messageId: msgId, nonce: Date.now() });
                  markChannelSeen(srvId, chId, Date.now());
                }}
                onOpenDm={(peerId, dmId) => {
                  const peer = allUsersMap.get(peerId);
                  if (peer) {
                    handleOpenDm(peer);
                    markChannelSeen(DM_SERVER_ID, dmId, Date.now());
                  }
                }}
                onOpenGroupDm={(groupId) => handleOpenGroupDm(groupId)}
                onOpenFriendsPending={() => {
                  setActiveSpace('dms');
                  setDmView('friends');
                  setOpenFriendsPendingNonce((n) => n + 1);
                  setMobilePanel('chat');
                }}
                onInspectProfile={(pid) => setSelectedMemberId(pid)}
              />
            }
          />
        ) : activeSpace === 'dms' &&
          (dmView === 'friends' || (!activeDmPeer && !activeGroupDm) || !activeDmId) ? (
          <FriendsView
            user={user}
            allUsers={allUsers}
            presence={presence}
            social={socialState}
            globalServers={globalServers}
            ownServers={servers}
            onOpenMobileNav={() => setMobilePanel('browse')}
            onOpenDm={handleOpenDm}
            onOpenCreateGroupDm={() => setGroupDmModal({ mode: 'create' })}
            onInspectProfile={(pid) => setSelectedMemberId(pid)}
            onOpenRecap2026={() => setRecap2026Open(true)}
            openPendingNonce={openFriendsPendingNonce}
            mobileBadgeCount={totalAppNotifications}
            headerRight={
              <ActivityInboxPopover
                user={user}
                servers={servers}
                channelHeads={channelHeads}
                lastSeenMap={lastSeenMap}
                sessionStartTs={sessionStartRef.current}
                visibleDmThreads={visibleDmThreads}
                visibleGroupDms={visibleGroupDms}
                incomingRequests={socialState.incomingRequests}
                receivedStarTips={receivedStarTips}
                inboxSeenAt={inboxSeenAt}
                allUsersMap={allUsersMap}
                notifPermission={notifPermission}
                onNotifPermissionChange={setNotifPermission}
                onMarkAllRead={markAllInboxRead}
                onInboxOpened={markInboxOpened}
                onJumpToChannelMessage={(srvId, chId, msgId) => {
                  pendingJumpChannelIdRef.current = chId;
                  setViewingLobby(false);
                  setActiveSpace('server');
                  onSelectServer(srvId);
                  setActiveChannelId(chId);
                  setMobilePanel('chat');
                  setJumpTarget({ messageId: msgId, nonce: Date.now() });
                  markChannelSeen(srvId, chId, Date.now());
                }}
                onOpenDm={(peerId, dmId) => {
                  const peer = allUsersMap.get(peerId);
                  if (peer) {
                    handleOpenDm(peer);
                    markChannelSeen(DM_SERVER_ID, dmId, Date.now());
                  }
                }}
                onOpenGroupDm={(groupId) => handleOpenGroupDm(groupId)}
                onOpenFriendsPending={() => {
                  setActiveSpace('dms');
                  setDmView('friends');
                  setOpenFriendsPendingNonce((n) => n + 1);
                  setMobilePanel('chat');
                }}
                onInspectProfile={(pid) => setSelectedMemberId(pid)}
              />
            }
          />
        ) : (
          <>
            {/* Custom Server Background Image / GIF */}
            {activeSpace === 'server' && theme.backgroundUrl && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden z-0"
              >
                <img
                  src={optimizeCloudinaryUrlForDisplay(theme.backgroundUrl, 'server-bg')}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover"
                  style={{
                    opacity: theme.backgroundOpacity ?? 0.34,
                    filter:
                      (theme.backgroundBlur ?? 0) > 0
                        ? `blur(${theme.backgroundBlur}px)`
                        : undefined,
                    transform: (theme.backgroundBlur ?? 0) > 0 ? 'scale(1.04)' : undefined,
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/45" />
              </div>
            )}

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

            <div className="relative z-10 shrink-0 pt-[env(safe-area-inset-top)] discord-glass-header">
              <div className="h-12 px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobilePanel('browse')}
                  aria-label={
                    totalAppNotifications > 0
                      ? `Open channels and servers (${totalAppNotifications} unread)`
                      : 'Open channels and servers'
                  }
                  className="relative md:hidden w-10 h-10 -ml-1 rounded-xl flex items-center justify-center text-white/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                  {totalAppNotifications > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                      {totalAppNotifications > 9 ? '9+' : totalAppNotifications}
                    </span>
                  )}
                </button>
              {activeSpace === 'server' ? (
                <>
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {!hasServers ? (
                      <span
                        className="text-[15px] font-semibold text-white/90 truncate"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Start from Scratch
                      </span>
                    ) : server.lobby?.enabled && viewingLobby ? (
                      <>
                        <Home
                          className="w-4 h-4 shrink-0"
                          style={{ color: theme.accentColor || '#ffffff' }}
                        />
                        <span className="text-[15px] font-semibold text-white truncate">
                          {server.lobby.buttonLabel?.trim() || 'Lobby'}
                        </span>
                        <span className="w-px h-4 bg-white/15 shrink-0 hidden sm:block" />
                        <span
                          className={`text-xs font-semibold truncate hidden sm:block ${serverNamePresentation.className}`}
                          style={serverNamePresentation.style}
                        >
                          {server.name}
                        </span>
                      </>
                    ) : activeChannel ? (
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
                            className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 tabular-nums"
                            style={{
                              color: activeChannel.badgeColor || 'rgba(255,255,255,0.75)',
                              backgroundColor: activeChannel.badgeColor
                                ? hexToRgba(activeChannel.badgeColor, 0.14)
                                : 'rgba(255,255,255,0.08)',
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
                    {activeChannel && (!server.lobby?.enabled || !viewingLobby) && (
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
                                ? 'text-white bg-white/[0.16]'
                                : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                            }`}
                          >
                            <Pin className="w-4 h-4" />
                            {pinnedMessages.length > 0 && (
                              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-white" />
                            )}
                          </button>
                        </Tooltip>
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
                            className={`w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                              searchDrawerOpen
                                ? 'text-white bg-white/[0.16]'
                                : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                            }`}
                          >
                            <Search className="w-4 h-4" />
                          </button>
                        </Tooltip>
                      </>
                    )}
                    <ActivityInboxPopover
                      user={user}
                      servers={servers}
                      channelHeads={channelHeads}
                      lastSeenMap={lastSeenMap}
                      sessionStartTs={sessionStartRef.current}
                      visibleDmThreads={visibleDmThreads}
                      visibleGroupDms={visibleGroupDms}
                      incomingRequests={socialState.incomingRequests}
                      receivedStarTips={receivedStarTips}
                      inboxSeenAt={inboxSeenAt}
                      allUsersMap={allUsersMap}
                      notifPermission={notifPermission}
                      onNotifPermissionChange={setNotifPermission}
                      onMarkAllRead={markAllInboxRead}
                      onInboxOpened={markInboxOpened}
                      onJumpToChannelMessage={(srvId, chId, msgId) => {
                        pendingJumpChannelIdRef.current = chId;
                        setViewingLobby(false);
                        setActiveSpace('server');
                        onSelectServer(srvId);
                        setActiveChannelId(chId);
                        setMobilePanel('chat');
                        setJumpTarget({ messageId: msgId, nonce: Date.now() });
                        markChannelSeen(srvId, chId, Date.now());
                      }}
                      onOpenDm={(peerId, dmId) => {
                        const peer = allUsersMap.get(peerId);
                        if (peer) {
                          handleOpenDm(peer);
                          markChannelSeen(DM_SERVER_ID, dmId, Date.now());
                        }
                      }}
                      onOpenGroupDm={(groupId) => handleOpenGroupDm(groupId)}
                      onOpenFriendsPending={() => {
                        setActiveSpace('dms');
                        setDmView('friends');
                        setOpenFriendsPendingNonce((n) => n + 1);
                        setMobilePanel('chat');
                      }}
                      onInspectProfile={(pid) => setSelectedMemberId(pid)}
                    />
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
              ) : activeGroupDm ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        setGroupDmModal({
                          mode: 'manage',
                          groupId: activeGroupDm.groupId,
                        })
                      }
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-left"
                    >
                      <div
                        className="w-7 h-7 rounded-full border border-white/10 flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: activeGroupDm.iconColor || '#27272a' }}
                      >
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[15px] font-semibold text-white truncate group-hover:underline">
                        {activeGroupDm.name}
                      </span>
                    </button>
                    <span className="text-xs text-white/45 shrink-0 tabular-nums hidden sm:inline">
                      {activeGroupDm.memberIds.length} members
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setGroupDmModal({
                          mode: 'manage',
                          groupId: activeGroupDm.groupId,
                        })
                      }
                      className="h-7 px-2.5 mr-1 rounded-md bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Manage</span>
                    </button>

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
                        aria-label="Search Group DM"
                        className={`w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          searchDrawerOpen
                            ? 'text-white bg-white/[0.18]'
                            : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <Search className="w-4 h-4" />
                      </button>
                    </Tooltip>

                    <ActivityInboxPopover
                      user={user}
                      servers={servers}
                      channelHeads={channelHeads}
                      lastSeenMap={lastSeenMap}
                      sessionStartTs={sessionStartRef.current}
                      visibleDmThreads={visibleDmThreads}
                      visibleGroupDms={visibleGroupDms}
                      incomingRequests={socialState.incomingRequests}
                      receivedStarTips={receivedStarTips}
                      inboxSeenAt={inboxSeenAt}
                      allUsersMap={allUsersMap}
                      notifPermission={notifPermission}
                      onNotifPermissionChange={setNotifPermission}
                      onMarkAllRead={markAllInboxRead}
                      onInboxOpened={markInboxOpened}
                      onJumpToChannelMessage={(srvId, chId, msgId) => {
                        pendingJumpChannelIdRef.current = chId;
                        setViewingLobby(false);
                        setActiveSpace('server');
                        onSelectServer(srvId);
                        setActiveChannelId(chId);
                        setMobilePanel('chat');
                        setJumpTarget({ messageId: msgId, nonce: Date.now() });
                        markChannelSeen(srvId, chId, Date.now());
                      }}
                      onOpenDm={(peerId, dmId) => {
                        const peer = allUsersMap.get(peerId);
                        if (peer) {
                          handleOpenDm(peer);
                          markChannelSeen(DM_SERVER_ID, dmId, Date.now());
                        }
                      }}
                      onOpenGroupDm={(groupId) => handleOpenGroupDm(groupId)}
                      onOpenFriendsPending={() => {
                        setActiveSpace('dms');
                        setDmView('friends');
                        setOpenFriendsPendingNonce((n) => n + 1);
                        setMobilePanel('chat');
                      }}
                      onInspectProfile={(pid) => setSelectedMemberId(pid)}
                    />

                    <Tooltip
                      content={
                        showDmProfilePanel ? 'Hide Members' : 'Show Members'
                      }
                      side="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (window.innerWidth < 1024) {
                            setGroupDmModal({
                              mode: 'manage',
                              groupId: activeGroupDm.groupId,
                            });
                          } else {
                            setShowDmProfilePanel((v) => !v);
                          }
                        }}
                        aria-label={
                          showDmProfilePanel ? 'Hide Members' : 'Show Members'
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
              ) : activeDmPeer && activeDmPeerPresence ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      {...bindContextMenu((coords) =>
                        openUserContextMenu(activeDmPeer, coords),
                      )}
                      onClick={() => {
                        if (consumeLongPressClick()) return;
                        setSelectedMemberId(activeDmPeer.id);
                      }}
                      className="context-menu-target flex items-center gap-2 min-w-0 cursor-pointer group"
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
                      <PetInline pet={getPetById(activeDmPeer.petId)} size="xs" />
                      <VerifiedBadgeInline verified={activeDmPeer.verified} size="xs" />
                    </button>
                    <span className="text-xs text-white/40 truncate hidden sm:inline">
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
                        className={`w-9 h-9 md:w-8 md:h-8 rounded-lg md:rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          searchDrawerOpen
                            ? 'text-white bg-white/[0.16]'
                            : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <Search className="w-4 h-4" />
                      </button>
                    </Tooltip>

                    <ActivityInboxPopover
                      user={user}
                      servers={servers}
                      channelHeads={channelHeads}
                      lastSeenMap={lastSeenMap}
                      sessionStartTs={sessionStartRef.current}
                      visibleDmThreads={visibleDmThreads}
                      visibleGroupDms={visibleGroupDms}
                      incomingRequests={socialState.incomingRequests}
                      receivedStarTips={receivedStarTips}
                      inboxSeenAt={inboxSeenAt}
                      allUsersMap={allUsersMap}
                      notifPermission={notifPermission}
                      onNotifPermissionChange={setNotifPermission}
                      onMarkAllRead={markAllInboxRead}
                      onInboxOpened={markInboxOpened}
                      onJumpToChannelMessage={(srvId, chId, msgId) => {
                        pendingJumpChannelIdRef.current = chId;
                        setViewingLobby(false);
                        setActiveSpace('server');
                        onSelectServer(srvId);
                        setActiveChannelId(chId);
                        setMobilePanel('chat');
                        setJumpTarget({ messageId: msgId, nonce: Date.now() });
                        markChannelSeen(srvId, chId, Date.now());
                      }}
                      onOpenDm={(peerId, dmId) => {
                        const peer = allUsersMap.get(peerId);
                        if (peer) {
                          handleOpenDm(peer);
                          markChannelSeen(DM_SERVER_ID, dmId, Date.now());
                        }
                      }}
                      onOpenGroupDm={(groupId) => handleOpenGroupDm(groupId)}
                      onOpenFriendsPending={() => {
                        setActiveSpace('dms');
                        setDmView('friends');
                        setOpenFriendsPendingNonce((n) => n + 1);
                        setMobilePanel('chat');
                      }}
                      onInspectProfile={(pid) => setSelectedMemberId(pid)}
                    />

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
            </div>

            <div className="flex-1 min-h-0 relative flex flex-col">
              {/* Pinned Messages Popover Drawer */}
              {((activeSpace === 'server' &&
                activeChannel &&
                (!server.lobby?.enabled || !viewingLobby)) ||
                (activeSpace === 'dms' &&
                  dmView === 'chat' &&
                  Boolean(activeDmPeer || activeGroupDm) &&
                  activeDmId)) &&
                pinnedDrawerOpen && (
                <div className="absolute top-2 right-2 sm:right-4 z-40 w-[min(420px,calc(100vw-1rem))] max-h-[70dvh] rounded-2xl discord-glass-popover flex flex-col overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Pin className="w-4 h-4 text-white/75" />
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
                                <TwemojiText
                                  text={pm.content}
                                  customEmojis={joinedServerCustomEmojis}
                                />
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
              {((activeSpace === 'server' &&
                activeChannel &&
                (!server.lobby?.enabled || !viewingLobby)) ||
                (activeSpace === 'dms' &&
                  dmView === 'chat' &&
                  Boolean(activeDmPeer || activeGroupDm) &&
                  activeDmId)) &&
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
                            activeSpace === 'dms' && activeGroupDm
                              ? `Search ${activeGroupDm.name}...`
                              : activeSpace === 'dms' && activeDmPeer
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
                                customEmojis={joinedServerCustomEmojis}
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

              {activeSpace === 'server' &&
              hasServers &&
              server.lobby?.enabled &&
              viewingLobby ? (
                <ServerLobbyView
                  key={`${server.id}_lobby`}
                  user={user}
                  server={server}
                  customEmojis={joinedServerCustomEmojis}
                  members={members}
                  visibleChannels={visibleChannels}
                  presenceMap={presence}
                  friendIds={socialState.friendIds}
                  serverVoiceMap={serverVoiceMap}
                  globalBadges={globalBadges}
                  globalRanks={resolvedGlobalRanks}
                  onSelectChannel={(cid) => {
                    setViewingLobby(false);
                    setActiveChannelId(cid);
                    setMobilePanel('chat');
                  }}
                  onSelectMember={(uid) =>
                    setSelectedMemberId((curr) => (curr === uid ? null : uid))
                  }
                  onOpenLobbySettings={
                    canManageServer(user, server)
                      ? () => onOpenServerSettings('lobby')
                      : undefined
                  }
                  onOpenMobileNav={() => setMobilePanel('browse')}
                />
              ) : activeSpace === 'server' && activeChannel ? (
                activeChannel.kind === 'voice' ? (
                  <VoiceChannelView
                    key={`${server.id}_${activeChannel.id}_voice`}
                    user={user}
                    server={server}
                    availableCustomEmojis={joinedServerCustomEmojis}
                    channel={activeChannel}
                    members={members}
                    allUsersMap={allUsersMap}
                    channelParticipants={serverVoiceMap[activeChannel.id] || []}
                    voice={voice}
                    audioPlaybackBlocked={audioPlaybackBlocked}
                    onUnlockAudio={unlockVoiceAudio}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    resolveGuildTag={resolveGuildTagForUser}
                    jumpTarget={jumpTarget}
                    pendingInsertText={pendingInsertText}
                    onMessagesChange={setChannelMessages}
                    onSelectAuthor={handleSelectMember}
                    onSelectChannel={handleSelectServerChannel}
                    onOpenContextMenu={setActiveContextMenu}
                    onOpenUserContextMenu={handleOpenUserContextMenuById}
                  />
                ) : (
                  <ChannelChatView
                    key={`${server.id}_${activeChannel.id}`}
                    user={user}
                    server={server}
                    availableCustomEmojis={joinedServerCustomEmojis}
                    channel={activeChannel}
                    members={members}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    resolveGuildTag={resolveGuildTagForUser}
                    jumpTarget={jumpTarget}
                    pendingInsertText={pendingInsertText}
                    onUserUpdated={handleUserUpdatedStable}
                    onMessagesChange={setChannelMessages}
                    onSelectAuthor={handleSelectMember}
                    onSelectChannel={handleSelectServerChannel}
                    onOpenContextMenu={setActiveContextMenu}
                    onOpenUserContextMenu={handleOpenUserContextMenuById}
                  />
                )
              ) : activeSpace === 'server' && !hasServers ? (
                <div className="flex-1 flex items-center justify-center p-6 text-center">
                  <div className="mac-glass-subtle max-w-md w-full rounded-2xl border border-white/14 p-6 space-y-4">
                    <div className="space-y-1.5">
                      <h2
                        className="text-lg font-bold text-white"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Start from Scratch
                      </h2>
                      <p className="text-xs text-white/60 leading-relaxed">
                        No servers exist in your list yet. Create a brand new server
                        — naming it <strong className="text-white">Talky HQ</strong>{' '}
                        will automatically join every existing and new account while
                        keeping offline users offline — or browse public servers.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCreateServerOpen(true)}
                        className="h-9 px-4 rounded-lg bg-white text-black text-xs font-semibold hover:bg-white/90 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Server</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSpace('discover')}
                        className="h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs font-semibold text-white transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Discover Servers</span>
                      </button>
                    </div>
                  </div>
                </div>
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
                activeGroupDm &&
                activeDmId &&
                dmVirtualChannel ? (
                <div className="flex-1 min-h-0 flex overflow-hidden">
                  <div className="flex-1 min-w-0 min-h-0 flex flex-col">
                    {(() => {
                      const groupMembers =
                        activeGroupDmMembers.some((m) => m.id === user.id)
                          ? activeGroupDmMembers
                          : [user, ...activeGroupDmMembers];
                      const dmChatContext: DmChatContext = {
                        isGroup: true,
                        group: activeGroupDm,
                        groupMembers,
                        onManageGroup: () =>
                          setGroupDmModal({
                            mode: 'manage',
                            groupId: activeGroupDm.groupId,
                          }),
                        canSend: true,
                        onAfterMessageSent: (preview) => {
                          void recordGroupDmMessageActivity(
                            user,
                            activeGroupDm.groupId,
                            preview,
                          );
                          markChannelSeen(DM_SERVER_ID, activeGroupDm.groupId, Date.now());
                        },
                      };
                      return (
                        <ChannelChatView
                          key={activeGroupDm.groupId}
                          user={user}
                          server={dmVirtualServer}
                          availableCustomEmojis={joinedServerCustomEmojis}
                          channel={dmVirtualChannel}
                          members={groupMembers}
                          globalBadges={globalBadges}
                          globalRanks={resolvedGlobalRanks}
                          resolveGuildTag={resolveGuildTagForUser}
                          jumpTarget={jumpTarget}
                          pendingInsertText={pendingInsertText}
                          onUserUpdated={(updated) => onUserUpdated?.(updated)}
                          onMessagesChange={setChannelMessages}
                          onSelectAuthor={(authorId) =>
                            setSelectedMemberId((curr) =>
                              curr === authorId ? null : authorId,
                            )
                          }
                          onOpenContextMenu={setActiveContextMenu}
                          onOpenUserContextMenu={(uid, coords) => {
                            const target = allUsersMap.get(uid);
                            if (target) openUserContextMenu(target, coords);
                          }}
                          dmContext={dmChatContext}
                        />
                      );
                    })()}
                  </div>

                  {showDmProfilePanel && (
                    <aside
                      aria-label="Group DM members"
                      className="hidden lg:flex w-[240px] shrink-0 h-full flex-col border-l border-white/[0.08] bg-black/25 p-2.5 space-y-3 overflow-y-auto"
                    >
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
                          Members — {activeGroupDm.memberIds.length}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setGroupDmModal({
                              mode: 'manage',
                              groupId: activeGroupDm.groupId,
                            })
                          }
                          className="text-[11px] font-semibold text-white/65 hover:text-white cursor-pointer"
                        >
                          Manage
                        </button>
                      </div>
                      <div className="space-y-1">
                        {activeGroupDmMembers.map((member) => {
                          const resolved = resolveMemberPresence(member, presence, user.id, {
                            friendIds: socialState.friendIds,
                          });
                          return (
                            <MemberRow
                              key={member.id}
                              member={member}
                              status={resolved.status}
                              customStatusText={resolved.customStatusText}
                              customStatusEmoji={resolved.customStatusEmoji}
                              activity={resolved.activity}
                              isOwner={member.id === activeGroupDm.ownerId}
                              isSelected={selectedMemberId === member.id}
                              guildTag={resolveGuildTagForUser(member)}
                              globalBadges={globalBadges}
                              globalRanks={resolvedGlobalRanks}
                              onSelect={handleSelectMember}
                              onOpenContextMenu={handleOpenMemberContextMenu}
                            />
                          );
                        })}
                      </div>
                    </aside>
                  )}
                </div>
              ) : activeSpace === 'dms' &&
                dmView === 'chat' &&
                activeDmPeer &&
                activeDmId &&
                dmVirtualChannel ? (
                <div className="flex-1 min-h-0 flex overflow-hidden">
                  <div className="flex-1 min-w-0 min-h-0 flex flex-col">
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
                          availableCustomEmojis={joinedServerCustomEmojis}
                          channel={dmVirtualChannel}
                          members={[user, activeDmPeer]}
                          globalBadges={globalBadges}
                          globalRanks={resolvedGlobalRanks}
                          resolveGuildTag={resolveGuildTagForUser}
                          jumpTarget={jumpTarget}
                          pendingInsertText={pendingInsertText}
                          onUserUpdated={(updated) => onUserUpdated?.(updated)}
                          onMessagesChange={setChannelMessages}
                          onSelectAuthor={(authorId) =>
                            setSelectedMemberId((curr) =>
                              curr === authorId ? null : authorId,
                            )
                          }
                          onOpenContextMenu={setActiveContextMenu}
                          onOpenUserContextMenu={(uid, coords) => {
                            const target = allUsersMap.get(uid);
                            if (target) openUserContextMenu(target, coords);
                          }}
                          dmContext={dmChatContext}
                        />
                      );
                    })()}
                  </div>

                  {showDmProfilePanel && (
                    <aside
                      aria-label="Direct message user profile"
                      className="hidden lg:block w-[296px] shrink-0 h-full overflow-y-auto overscroll-contain border-l border-white/[0.08] bg-black/25 p-2.5"
                    >
                      <ProfileCard
                        profile={activeDmPeer}
                        globalBadges={globalBadges}
                        globalRanks={resolvedGlobalRanks}
                        guildTag={resolveGuildTagForUser(activeDmPeer)}
                        effectiveStatus={activeDmPeerPresence?.status}
                        customStatusText={activeDmPeerPresence?.customStatusText}
                        customStatusEmoji={activeDmPeerPresence?.customStatusEmoji}
                        activity={activeDmPeerPresence?.activity}
                        profileViewsCount={profileViewsMap[activeDmPeer.id]?.totalCount ?? 0}
                        adminDeleteAction={
                          isAdminUser(user) &&
                          activeDmPeer.id !== user.id &&
                          !isSuperAdmin(activeDmPeer)
                            ? {
                                label: activeDmPeer.isBot ? 'Delete Bot' : 'Delete',
                                busy: adminDeletingUserId === activeDmPeer.id,
                                onDelete: () => void handleAdminInstantDelete(activeDmPeer),
                              }
                            : undefined
                        }
                        socialActions={buildSocialActionsForTarget(activeDmPeer, {
                          includeMessage: false,
                        })}
                        belowCenterContent={
                          <ProfileGuestbookSection
                            targetProfile={activeDmPeer}
                            viewerUser={user}
                            onGiftStars={(amount) =>
                              sendStarTip({
                                sender: user,
                                recipientId: activeDmPeer.id,
                                recipientName: activeDmPeer.displayName || activeDmPeer.username,
                                amount,
                              })
                            }
                          />
                        }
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
                          className="fixed inset-0 z-[70] bg-black/75 overflow-y-auto overscroll-contain"
                        >
                          <div className="min-h-full w-full flex items-center justify-center px-3 py-4 sm:p-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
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
                              className="w-full max-w-[660px] relative"
                            >
                            <ProfileCard
                              layout="full"
                              profile={selectedMember}
                              globalBadges={globalBadges}
                              globalRanks={resolvedGlobalRanks}
                              guildTag={resolveGuildTagForUser(selectedMember)}
                              effectiveStatus={selectedMemberPresence?.status}
                              customStatusText={selectedMemberPresence?.customStatusText}
                              customStatusEmoji={selectedMemberPresence?.customStatusEmoji}
                              activity={selectedMemberPresence?.activity}
                              profileViewsCount={profileViewsMap[selectedMember.id]?.totalCount ?? 0}
                              isOwnProfile={selectedMember.id === user.id}
                              onEditProfile={
                                selectedMember.id === user.id
                                  ? () => {
                                      setSelectedMemberId(null);
                                      onOpenSettings('profiles');
                                    }
                                  : undefined
                              }
                              onSwitchAccount={
                                selectedMember.id === user.id
                                  ? () => {
                                      setSelectedMemberId(null);
                                      setAccountSwitcherOpen(true);
                                    }
                                  : undefined
                              }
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
                              adminDeleteAction={
                                isAdminUser(user) &&
                                selectedMember.id !== user.id &&
                                !isSuperAdmin(selectedMember)
                                  ? {
                                      label: selectedMember.isBot ? 'Delete Bot' : 'Delete',
                                      busy: adminDeletingUserId === selectedMember.id,
                                      onDelete: () =>
                                        void handleAdminInstantDelete(selectedMember),
                                    }
                                  : undefined
                              }
                              belowCenterContent={(() => {
                                const canModerateHierarchy =
                                  selectedMember.id !== user.id &&
                                  canActOnMemberHierarchy(
                                    user,
                                    server,
                                    selectedMember.id,
                                    selectedMember,
                                  );
                                const canKickTarget = selectedMember.isBot
                                  ? selectedMember.id !== user.id &&
                                    activeSpace === 'server' &&
                                    (!isTalkyHqServer(server) || isAdminUser(user)) &&
                                    (isServerOwner(user, server) ||
                                      isAdminUser(user) ||
                                      canManageBots(user, server) ||
                                      canKickMembers(user, server))
                                  : !isTalkyHqServer(server) &&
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

                                return (
                                  <>
                                    <ProfileGuestbookSection
                                      targetProfile={selectedMember}
                                      viewerUser={user}
                                      onGiftStars={(amount) =>
                                        sendStarTip({
                                          sender: user,
                                          recipientId: selectedMember.id,
                                          recipientName:
                                            selectedMember.displayName || selectedMember.username,
                                          amount,
                                        })
                                      }
                                    />

                                    {showModActions && (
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
                                          (selectedMember.isBot ? (
                                            <button
                                              type="button"
                                              disabled={kickingMember}
                                              onClick={() =>
                                                void handleKickSelectedMember(selectedMember)
                                              }
                                              className="w-full h-8 px-3 rounded-lg bg-rose-500/18 hover:bg-rose-500/30 border border-rose-400/35 text-xs font-semibold text-rose-100 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
                                            >
                                              <UserMinus className="w-3.5 h-3.5" />
                                              <span>
                                                {kickingMember
                                                  ? 'Kicking Bot...'
                                                  : 'Kick Bot from Server'}
                                              </span>
                                            </button>
                                          ) : confirmKickMemberId === selectedMember.id ? (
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
                                              className="w-full h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-semibold text-rose-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                            >
                                              <UserMinus className="w-3.5 h-3.5" />
                                              <span>Kick from Server</span>
                                            </button>
                                          ))}
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                            />
                            </motion.div>
                          </div>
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
      {activeSpace === 'server' && hasServers && (showMembers || mobilePanel === 'members') && (
        <aside
          aria-label="Members"
          style={{
            backgroundColor:
              serverHasCustomTheme && isCustomServerMemberColor(theme.memberListColor)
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
          <div className="md:hidden h-12 -mx-3 px-3 border-b border-white/[0.08] flex items-center justify-between shrink-0 discord-glass-header sticky top-0 z-20">
            <button
              type="button"
              onClick={() => setMobilePanel('chat')}
              className="h-10 px-2.5 -ml-1 rounded-xl flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white hover:bg-white/[0.08] cursor-pointer"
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
                      activity={entry.activity}
                      boostCount={
                        userHasBoostedServer(server, entry.member.id)
                          ? getUserServerBoostCount(server, entry.member.id)
                          : 0
                      }
                      isOwner={isMemberOwner}
                      isSelected={selectedMemberId === entry.member.id}
                      taggedRole={taggedRole}
                      guildTag={resolveGuildTagForUser(entry.member)}
                      globalBadges={globalBadges}
                      globalRanks={resolvedGlobalRanks}
                      onSelect={handleSelectMember}
                      onOpenContextMenu={handleOpenMemberContextMenu}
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
                    activity={entry.activity}
                    boostCount={
                      userHasBoostedServer(server, entry.member.id)
                        ? getUserServerBoostCount(server, entry.member.id)
                        : 0
                    }
                    isOwner={isMemberOwner}
                    isSelected={selectedMemberId === entry.member.id}
                    taggedRole={taggedRole}
                    guildTag={resolveGuildTagForUser(entry.member)}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    onSelect={handleSelectMember}
                    onOpenContextMenu={handleOpenMemberContextMenu}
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
                    boostCount={
                      userHasBoostedServer(server, entry.member.id)
                        ? getUserServerBoostCount(server, entry.member.id)
                        : 0
                    }
                    isOwner={isMemberOwner}
                    isSelected={selectedMemberId === entry.member.id}
                    isOfflineGroup
                    guildTag={resolveGuildTagForUser(entry.member)}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    onSelect={handleSelectMember}
                    onOpenContextMenu={handleOpenMemberContextMenu}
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

      {/* Server Boosts Modal */}
      <ServerBoostModal
        open={Boolean(boostModalServerId)}
        user={user}
        server={
          boostModalServerId
            ? servers.find((s) => s.id === boostModalServerId) ??
              (server.id === boostModalServerId ? server : null)
            : null
        }
        onUserUpdated={(updated) => onUserUpdated?.(updated)}
        onServerUpdated={(updated) => onServerUpdated?.(updated)}
        onClose={() => setBoostModalServerId(null)}
      />

      {/* Server Scheduled Events Modal */}
      {eventsModalServerId && (() => {
        const targetServer =
          servers.find((s) => s.id === eventsModalServerId) ??
          (server.id === eventsModalServerId ? server : null);
        if (!targetServer) return null;
        return (
          <ServerEventsModal
            server={targetServer}
            user={user}
            canManage={canAccessServerSettings(user, targetServer)}
            onJumpToChannel={(chId) => {
              setViewingLobby(false);
              setActiveSpace('server');
              onSelectServer(targetServer.id);
              setActiveChannelId(chId);
              setMobilePanel('chat');
            }}
            onClose={() => setEventsModalServerId(null)}
          />
        );
      })()}

      {/* Group DM Creation / Management Modal */}
      {groupDmModal && (
        <GroupDmModal
          mode={groupDmModal.mode}
          user={user}
          allUsers={allUsers}
          presence={presence}
          social={socialState}
          group={
            groupDmModal.mode === 'manage'
              ? socialState.groupDms.find((g) => g.groupId === groupDmModal.groupId) ??
                null
              : null
          }
          onClose={() => setGroupDmModal(null)}
          onCreated={(created) => handleOpenGroupDm(created.groupId)}
          onLeftOrDissolved={(leftGroupId) => {
            if (activeGroupDmId === leftGroupId) {
              setActiveGroupDmId(null);
              setDmView('friends');
            }
          }}
          onInspectProfile={(pid) => setSelectedMemberId(pid)}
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

      {/* Compact Bottom-Left Self Mini Profile Popup */}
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
              const selfEquippedBadges = getUserEquippedBadges(globalBadges, user);
              const selfGuildTag = resolveGuildTagForUser(user);
              const selfRank = getUserGlobalRank(user, resolvedGlobalRanks);
              const selfNamePres = buildUserNamePresentation(user.nameStyle);
              const profileTheme = user.profileTheme ?? null;
              const avatarRingColor = profileTheme?.primaryColor || '#0d0d0d';

              const currentPref = user.status ?? 'online';
              const activeStatusOpt =
                USER_STATUS_OPTIONS.find((o) => o.id === currentPref) ??
                USER_STATUS_OPTIONS[0];
              const activeDotStatus: EffectiveStatus =
                currentPref === 'invisible' ? 'offline' : currentPref;
              const customDirty =
                statusCustomInput !== (user.customStatusText ?? '') ||
                statusEmojiInput !== (user.customStatusEmoji ?? '');

              return (
                <motion.div
                  key="self-profile-popup"
                  ref={userPopupRef}
                  role="dialog"
                  aria-label="Your quick profile"
                  initial={openAnim.initial}
                  animate={openAnim.animate}
                  exit={{
                    ...closeAnim.exit,
                    transition: closeAnim.transition,
                  }}
                  transition={openAnim.transition}
                  style={{ willChange: 'transform, opacity' }}
                  className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-[56px] left-0 right-0 mx-auto md:mx-0 md:left-[76px] md:right-auto z-[75] w-[min(288px,calc(100vw-1rem))] max-h-[calc(100dvh-5.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] md:max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain no-scrollbar shadow-2xl"
                >
                  <div
                    className="mac-glass rounded-xl overflow-hidden border border-white/15 flex flex-col"
                    style={
                      profileTheme
                        ? {
                            background: `linear-gradient(180deg, ${hexToRgba(profileTheme.primaryColor, 0.96)} 0%, ${hexToRgba(profileTheme.accentColor, 0.94)} 100%)`,
                            borderColor: hexToRgba(profileTheme.accentColor, 0.55),
                          }
                        : undefined
                    }
                  >
                    {/* Top Banner + Close Button */}
                    <div className="relative shrink-0">
                      <BannerMedia
                        bannerUrl={user.bannerUrl}
                        bannerColor={user.bannerColor}
                        bannerCrop={user.bannerCrop}
                        heightClass="h-[64px]"
                      />
                      <button
                        type="button"
                        onClick={() => setUserPopupOpen(false)}
                        aria-label="Close profile popup"
                        className="absolute top-2 right-2 w-8 h-8 sm:w-6 sm:h-6 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer z-20"
                      >
                        <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>

                    <div className="px-3 pb-3 relative">
                      {/* Lower Profile Backdrop in Options Area */}
                      {user.profileBgUrl && (
                        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                          <img
                            src={optimizeCloudinaryUrlForDisplay(user.profileBgUrl, 'profile-bg')}
                            alt="Profile backdrop"
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="w-full h-full object-cover pointer-events-none transition-opacity duration-150"
                            style={{
                              opacity: user.profileBgOpacity ?? 1,
                              transform: `translate(${user.profileBgCrop.x}%, ${user.profileBgCrop.y}%) scale(${user.profileBgCrop.scale})`,
                              transformOrigin: 'center center',
                            }}
                          />
                        </div>
                      )}

                      {/* Overlapping PFP + Decoration + Online Dot */}
                      <div
                        style={
                          profileTheme
                            ? {
                                boxShadow: `0 0 0 4px ${profileTheme.primaryColor}`,
                              }
                            : undefined
                        }
                        className={`-mt-8 mb-2 w-[60px] h-[60px] rounded-full ${
                          profileTheme ? '' : 'ring-[4px] ring-[#0d0d0d]'
                        } relative z-20 overflow-visible shrink-0`}
                      >
                        <AvatarMedia
                          avatarUrl={user.avatarUrl}
                          avatarColor={user.avatarColor}
                          avatarCrop={user.avatarCrop}
                          sizeClass="w-[60px] h-[60px]"
                          logoClass="w-8 h-8"
                          decorationAsset={decorationAsset}
                          decorationAnimate
                        />
                        <PresenceDot
                          status={selfPresence.status}
                          size="md"
                          ringColor={avatarRingColor}
                          className="absolute -bottom-0.5 -right-0.5 z-30"
                        />
                      </div>

                      {/* Identity: Username, Badges, Handle */}
                      <div
                        style={
                          profileTheme
                            ? {
                                background: user.profileBgUrl
                                  ? 'rgba(8, 8, 8, 0.72)'
                                  : 'linear-gradient(180deg, rgba(10, 10, 10, 0.62) 0%, rgba(8, 8, 8, 0.76) 100%)',
                                borderColor: hexToRgba(profileTheme.accentColor, 0.3),
                              }
                            : undefined
                        }
                        className={`relative z-10 rounded-lg border p-2.5 space-y-2.5 ${
                          profileTheme
                            ? ''
                            : user.profileBgUrl
                              ? 'bg-black/60 border-white/15'
                              : 'bg-black/45 border-white/10'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p
                              className={`text-[15px] font-bold text-white leading-tight break-words ${selfNamePres.className}`}
                              style={selfNamePres.style}
                            >
                              {String(user.displayName ?? '').trim() || String(user.username ?? '').trim() || 'user'}
                            </p>
                            <PetInline pet={getPetById(user.petId)} size="sm" />
                            <VerifiedBadgeInline verified={user.verified} size="sm" />
                            <LevelBadgeInline xp={user.xp} compact />
                            <GuildTagInline guildTag={selfGuildTag} />
                            <RankBadgeInline rank={selfRank} compact />
                            {selfEquippedBadges.length > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/[0.07] border border-white/12 shadow-sm">
                                <UserBadgesInline badges={selfEquippedBadges} size="sm" />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white/60 mt-0.5 truncate">
                            @{String(user.username ?? '').trim().replace(/^@+/, '') || 'user'}
                          </p>
                          {!user.isBot && (() => {
                            const selfXp = computeLevelProgress(user.xp ?? 0);
                            return (
                              <div className="mt-2 space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[10px] text-white/60 tabular-nums">
                                  <span className="font-semibold text-white/85">
                                    Lv {selfXp.level} · {selfXp.tierTitle}
                                  </span>
                                  <span>
                                    {selfXp.currentLevelXp.toLocaleString()} /{' '}
                                    {selfXp.nextLevelXp.toLocaleString()} XP
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${selfXp.progressPct}%`,
                                      backgroundColor: selfXp.tierColor,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Status & Online Dot Selector */}
                        <div className="pt-2 border-t border-white/10 space-y-2 sm:space-y-1.5">
                          <div>
                            <button
                              type="button"
                              disabled={savingStatus}
                              aria-expanded={statusPickerOpen}
                              onClick={() => setStatusPickerOpen((v) => !v)}
                              className="w-full h-10 sm:h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 flex items-center justify-between gap-2 text-xs font-medium text-white/90 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <PresenceDot
                                  status={activeDotStatus}
                                  size="xs"
                                  ringColor="#141414"
                                />
                                <span className="truncate font-semibold">
                                  {activeStatusOpt.label}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-white/50 shrink-0">
                                <span>Status</span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform ${
                                    statusPickerOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </span>
                            </button>

                            {statusPickerOpen && (
                              <div className="mt-1 p-1 rounded-lg bg-black/65 border border-white/12 space-y-0.5">
                                {USER_STATUS_OPTIONS.map((opt) => {
                                  const selected = currentPref === opt.id;
                                  const dotStatus: EffectiveStatus =
                                    opt.id === 'invisible' ? 'offline' : opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={savingStatus}
                                      onClick={() => {
                                        setStatusPickerOpen(false);
                                        void handleQuickStatusChange(opt.id);
                                      }}
                                      className={`w-full h-9 sm:h-7 px-2 rounded-md text-xs sm:text-[11px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                        selected
                                          ? 'bg-white/[0.14] text-white'
                                          : 'text-white/75 hover:bg-white/[0.08] hover:text-white'
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-2 min-w-0">
                                        <PresenceDot
                                          status={dotStatus}
                                          size="xs"
                                          ringColor="#141414"
                                        />
                                        <span className="truncate">{opt.label}</span>
                                      </span>
                                      {selected && (
                                        <Check className="w-3 h-3 text-white shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Custom Status Input */}
                          <div className="h-10 sm:h-8 px-2 rounded-lg bg-black/40 border border-white/12 focus-within:border-white/35 flex items-center gap-1.5 transition-colors">
                            <input
                              type="text"
                              value={statusEmojiInput}
                              onChange={(e) =>
                                setStatusEmojiInput(e.target.value.slice(0, 6))
                              }
                              placeholder="😀"
                              aria-label="Custom status emoji"
                              className="w-6 text-center bg-transparent text-[15px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none shrink-0"
                            />
                            <span className="w-px h-3.5 bg-white/12 shrink-0" />
                            <input
                              type="text"
                              value={statusCustomInput}
                              onChange={(e) =>
                                setStatusCustomInput(e.target.value.slice(0, 80))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSaveCustomStatus();
                                }
                              }}
                              placeholder="Set a custom status..."
                              aria-label="Custom status text"
                              className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none"
                            />
                            {customDirty && (
                              <button
                                type="button"
                                disabled={savingStatus}
                                onClick={() => void handleSaveCustomStatus()}
                                title="Save custom status"
                                aria-label="Save custom status"
                                className="w-7 h-7 sm:w-5 sm:h-5 rounded bg-white text-black hover:bg-neutral-200 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                              </button>
                            )}
                            {(statusCustomInput || statusEmojiInput) && (
                              <button
                                type="button"
                                disabled={savingStatus}
                                onClick={() => void handleClearCustomStatus()}
                                title="Clear custom status"
                                aria-label="Clear custom status"
                                className="w-7 h-7 sm:w-5 sm:h-5 rounded text-white/55 hover:text-white hover:bg-white/[0.1] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* View My Full Profile, Settings, Switch Account & Talky 2026 Recap */}
                        <div className="pt-2 border-t border-white/10 space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setUserPopupOpen(false);
                                setSelectedMemberId(user.id);
                              }}
                              className="flex-1 h-10 sm:h-8 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <User className="w-3.5 h-3.5" />
                              <span>View Full Profile</span>
                            </button>
                            <Tooltip content="Switch Account" side="top">
                              <button
                                type="button"
                                onClick={() => {
                                  setUserPopupOpen(false);
                                  setAccountSwitcherOpen(true);
                                }}
                                aria-label="Switch Account"
                                className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-white/80 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                              >
                                <ArrowLeftRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </Tooltip>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setUserPopupOpen(false);
                                onOpenSettings();
                              }}
                              className="flex-1 h-10 sm:h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5" />
                              <span>Settings</span>
                            </button>
                            <Tooltip
                              content={`Snowfall: ${snowMode === 'blizzard' ? 'Blizzard' : snowMode === 'gentle' ? 'Gentle' : 'Off'}`}
                              side="top"
                            >
                              <button
                                type="button"
                                onClick={cycleSnowMode}
                                aria-label={`Snowfall mode: ${snowMode}. Click to switch.`}
                                className={`w-10 h-10 sm:w-8 sm:h-8 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                                  snowMode === 'off'
                                    ? 'bg-white/[0.06] border-white/10 text-white/50 hover:text-white'
                                    : snowMode === 'blizzard'
                                      ? 'bg-white/[0.2] border-white/30 text-white'
                                      : 'bg-white/[0.1] border-white/15 text-white/85'
                                }`}
                              >
                                <Snowflake className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </Tooltip>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setUserPopupOpen(false);
                              setRecap2026Open(true);
                            }}
                            className="w-full h-10 sm:h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>Your Talky 2026</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })()}
          </AnimatePresence>,
          document.body,
        )}

      {/* Your Talky 2026 Interactive Recap Slideshow */}
      <Talky2026Modal
        open={recap2026Open}
        user={user}
        servers={servers}
        globalServers={globalServers}
        social={socialState}
        allUsers={allUsers}
        allUsersMap={allUsersMap}
        onClose={() => setRecap2026Open(false)}
        onJumpToDestination={(dest: RecapShareDestination) => {
          setRecap2026Open(false);
          if (dest.kind === 'dm') {
            handleOpenDm(dest.peer);
          } else {
            pendingJumpChannelIdRef.current = dest.channelId;
            setViewingLobby(false);
            setActiveSpace('server');
            onSelectServer(dest.server.id);
            setActiveChannelId(dest.channelId);
            setMobilePanel('chat');
          }
        }}
      />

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
                setViewingLobby(false);
                setActiveChannelId(highlightedChannelId);
                setMobilePanel('chat');
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Server Folder Create / Edit Modal */}
      <AnimatePresence>
        {folderModal && (
          <ServerFolderModal
            mode={folderModal.mode}
            folder={folderModal.folder}
            initialServerIds={folderModal.initialServerIds}
            servers={servers}
            allFolders={serverOrg.folders}
            onSave={(data) => {
              if (folderModal.mode === 'edit' && folderModal.folder) {
                const fId = folderModal.folder.id;
                persistServerOrg((curr) => updateServerFolder(curr, fId, data));
              } else {
                persistServerOrg((curr) => createServerFolder(curr, data).nextOrg);
              }
              setFolderModal(null);
            }}
            onDissolve={(folderId) => {
              persistServerOrg((curr) => dissolveServerFolder(curr, folderId));
              setFolderModal(null);
            }}
            onClose={() => setFolderModal(null)}
          />
        )}
      </AnimatePresence>

      {/* Smooth Silent DM, Reply & @Mention Notification Toasts */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-live="polite"
            className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 sm:right-4 z-[85] flex flex-col gap-2 w-[min(350px,calc(100vw-1.5rem))] pointer-events-none"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {silentToasts.map((toast) => {
                const isDm = toast.kind === 'dm';
                const isReply = toast.kind === 'reply';
                const kindLabel = isDm
                  ? 'Direct Message'
                  : isReply
                    ? `${toast.serverName} • Reply`
                    : `${toast.serverName} • Mention`;

                return (
                  <motion.div
                    key={toast.id}
                    layout
                    initial={{ opacity: 0, y: -14, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 24, scale: 0.94 }}
                    transition={{
                      type: 'spring',
                      stiffness: 480,
                      damping: 34,
                      mass: 0.78,
                    }}
                    onMouseEnter={() => pauseToastTimer(toast.id)}
                    onMouseLeave={() => scheduleToastDismiss(toast.id, 3500)}
                    onTouchStart={() => pauseToastTimer(toast.id)}
                    className="pointer-events-auto discord-glass-popover rounded-2xl p-3 border border-white/25 shadow-[0_14px_38px_rgba(0,0,0,0.55)] flex items-start gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToToastRef.current(toast)}
                      className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="relative shrink-0 mt-0.5">
                        <AvatarMedia
                          avatarUrl={toast.authorAvatarUrl}
                          avatarColor={toast.authorAvatarColor}
                          avatarCrop={DEFAULT_CROP}
                          sizeClass="w-9 h-9"
                          logoClass="w-5 h-5"
                        />
                        <span
                          className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border border-[#0b0d10] flex items-center justify-center ${
                            isDm
                              ? 'bg-emerald-400 text-black'
                              : isReply
                                ? 'bg-sky-400 text-black'
                                : 'bg-white text-black'
                          }`}
                        >
                          {isDm ? (
                            <MessageCircle className="w-2.5 h-2.5" />
                          ) : isReply ? (
                            <CornerUpLeft className="w-2.5 h-2.5" />
                          ) : (
                            <AtSign className="w-2.5 h-2.5" />
                          )}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-white truncate">
                            {toast.authorName}
                          </span>
                          <span className="text-[10px] text-white/50 truncate">
                            {isDm ? toast.channelName : `in #${toast.channelName}`}
                          </span>
                        </div>
                        <p className="text-xs text-white/85 line-clamp-2 mt-0.5 break-words">
                          <TwemojiText
                            text={toast.preview}
                            customEmojis={joinedServerCustomEmojis}
                          />
                        </p>
                        <p className="text-[10px] text-white/45 truncate mt-1">
                          {kindLabel}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissToast(toast.id)}
                      aria-label="Dismiss notification"
                      className="w-6 h-6 rounded-md text-white/45 hover:text-white hover:bg-white/[0.1] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>,
          document.body,
        )}

      <RemoteVoiceAudioLayer
        remoteStreams={voice.remoteStreams}
        deafened={voice.deafened}
        volume={voice.remoteVolume}
        unlockNonce={audioUnlockNonce}
        onPlaybackBlockedChange={setAudioPlaybackBlocked}
      />

      <ContextMenu
        menu={activeContextMenu}
        onClose={() => setActiveContextMenu(null)}
      />
    </div>
  );
}
