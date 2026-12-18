import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Ban,
  Bot,
  Bug,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  Lightbulb,
  LogOut,
  Music2,
  Palette,
  RotateCcw,
  Search,
  Shield,
  Snowflake,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { ProfileLinksAndWidgetsEditor } from './ProfileLinksAndWidgetsEditor';
import { ProfileGalleryEditor } from './ProfileGalleryEditor';
import { ProfileLayoutEditor } from './ProfileLayoutEditor';
import { MyAccountSettingsTab } from './MyAccountSettingsTab';
import { NameStyleSettingsTab } from './NameStyleSettingsTab';
import { BotAuthSettingsTab } from './BotAuthSettingsTab';
import { KeybindsSettingsTab } from './KeybindsSettingsTab';
import { DeveloperSettingsTab } from './DeveloperSettingsTab';
import { SiteThemesTab } from './SiteThemesTab';
import { NotificationsSettingsTab } from './NotificationsSettingsTab';
import { useDeveloperMode } from '../lib/devMode';
import { ImageSearchModal } from './ImageSearchModal';
import {
  AVATAR_COLORS,
  DEFAULT_CROP,
  DEFAULT_PRIVACY_SETTINGS,
  USER_STATUS_OPTIONS,
  normalizePrivacySettings,
  normalizeUserStatus,
  removeUserMedia,
  type DmPrivacyLevel,
  type FriendRequestPrivacyLevel,
  type StatusPrivacyLevel,
  type UserProfile,
  updateUserProfile,
} from '../lib/storage';
import {
  EMPTY_SOCIAL_STATE,
  subscribeToAllUsers,
  subscribeToUserSocialState,
  unblockUser,
  type SocialState,
} from '../lib/social';
import {
  removeMediaFromRegistryAndCloudinary,
  uploadMediaToCloudinary,
  uploadProfileMusicToCloudinary,
} from '../lib/cloudinary';
import {
  getEquippedSlotField,
  isStaffOrAdminForAccessories,
  subscribeToCustomAccessories,
  userOwnsCustomAccessory,
  type CustomAccessoryKind,
  type CustomAccessoryRecord,
} from '../lib/customAccessories';
import { ProfileAccessoriesTab } from './ProfileAccessoriesTab';
import { OwnedMarketplaceAccessoriesTab } from './OwnedMarketplaceAccessoriesTab';
import { AdminAccessoryApprovalsTab } from './AdminAccessoryApprovalsTab';
import { PROFILE_EFFECTS } from '../lib/profileEffects';
import { NAMEPLATES } from '../lib/nameplates';
import { PETS, customAccessoryToPetProduct } from '../lib/pets';
import {
  PROFILE_ANIMATION_CATEGORIES,
  PROFILE_ANIMATIONS,
  PROFILE_CLOSE_ANIMATIONS,
  type ProfileAnimationCategory,
} from '../lib/profileAnimations';
import {
  AVATAR_DECORATIONS,
  getAvatarDecorationById,
  isChristmasCollectible,
  PROFILE_FRAMES,
} from '../lib/vitroCatalog';
import { AccountSwitcherModal } from './AccountSwitcherModal';
import { InstallAppContent } from './PWAInstallModal';
import { usePWAInstall } from '../lib/usePWAInstall';
import {
  getUserAssignedBadges,
  isAdminUser,
  isSuperAdmin,
  MAX_EQUIPPED_BADGES,
  subscribeToAllBadgeApplications,
  type GlobalBadge,
} from '../lib/badges';
import { hasActiveCheatToken } from '../lib/cheatMenu';
import { CheatMenuTab } from './CheatMenuTab';
import { UPDATE_LOG } from '../data/updateLog';
import {
  AdminBadgesTab,
  AdminStaffApplicationsTab,
  AdminUsersTab,
} from './AdminSettingsTabs';
import {
  AdminAccessTab,
  AdminLogsTab,
  AdminRanksTab,
  AdminVerificationTab,
} from './AdminAccessAndLogsTabs';
import { BadgeApplicationTab } from './BadgeApplicationTab';
import { StaffApplicationTab } from './StaffApplicationTab';
import { VerificationApplicationTab } from './VerificationApplicationTab';
import {
  AdminBugReportsInboxTab,
  AdminSuggestionsInboxTab,
  BugReportsTab,
  SuggestionsTab,
} from './FeedbackTabs';
import {
  canViewBugReportsInbox,
  canViewSuggestionsInbox,
  DEFAULT_FEEDBACK_CONFIG,
  subscribeToAllBugReports,
  subscribeToAllSuggestions,
  subscribeToFeedbackConfig,
  type BugReportRecord,
  type FeedbackConfig,
  type SuggestionRecord,
} from '../lib/feedback';
import { subscribeToAllStaffApplications } from '../lib/staffApplications';
import { subscribeToAllVerificationApps } from '../lib/verification';
import { getCachedGlobalRanks, type GlobalRank } from '../lib/ranks';
import { ProfileCard } from './ProfileCard';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { NameplateBackdrop } from './NameplateBackdrop';
import { AvatarMedia } from './ProfileMedia';
import { PresenceDot } from './StatusIndicator';
import {
  MediaCropModal,
  type CropApplyResult,
} from './MediaCropModal';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import {
  buildUserNamePresentation,
  USER_PROFILE_THEME_PRESETS,
  type UserProfileTheme,
} from '../lib/userStyles';

import { resolveUserGuildTag, type ServerProfile } from '../lib/servers';
import { GuildTagInline, PetInline } from './BadgeStrip';
import {
  normalizeCustomProfileLayout,
  normalizeProfileLayoutMode,
} from '../lib/profileLayout';

interface SettingsPageProps {
  user: UserProfile;
  servers?: ServerProfile[];
  savedAccounts?: UserProfile[];
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  customAccessories?: CustomAccessoryRecord[];
  initialTab?: SettingsTab | null;
  onOpenStore?: () => void;
  onOpenArtStudio?: () => void;
  onOpenUpdateDrop?: () => void;
  onUserUpdated: (updated: UserProfile) => void;
  onSwitchAccount?: (userId: string) => void;
  onAccountAdded?: (user: UserProfile) => void;
  onRemoveAccount?: (userId: string) => void;
  onClose: () => void;
}

export type SettingsTab =
  | 'my-account'
  | 'profiles'
  | 'themes'
  | 'name-styles'
  | 'keybinds'
  | 'notifications'
  | 'privacy'
  | 'switch-accounts'
  | 'install-app'
  | 'profile-accessories'
  | 'owned-marketplace-accessories'
  | 'avatar-decorations'
  | 'profile-effects'
  | 'nameplates'
  | 'profile-frames'
  | 'pets'
  | 'profile-animations'
  | 'verification'
  | 'badge-applications'
  | 'staff-applications'
  | 'suggestions'
  | 'bug-reports'
  | 'update-log'
  | 'bot-auth'
  | 'developer'
  | 'staff-accessory-approvals'
  | 'review-suggestions'
  | 'review-bugs'
  | 'admin-logs'
  | 'admin-access'
  | 'admin-users'
  | 'admin-ranks'
  | 'admin-badges'
  | 'admin-verification'
  | 'admin-staff-apps'
  | 'admin-cheat-menu';

type UserMediaKind = 'avatar' | 'banner' | 'profile-bg';

interface PendingCrop {
  kind: UserMediaKind;
  src: string;
  isGif: boolean;
  fileName: string;
}

export function SettingsPage({
  user,
  servers = [],
  savedAccounts = [user],
  globalBadges = [],
  globalRanks,
  customAccessories: propCustomAccessories,
  initialTab,
  onOpenStore,
  onOpenArtStudio,
  onOpenUpdateDrop,
  onUserUpdated,
  onSwitchAccount,
  onAccountAdded,
  onRemoveAccount,
  onClose,
}: SettingsPageProps) {
  const isAdmin = isAdminUser(user);
  const isDeveloper = isSuperAdmin(user);
  const hasCheatTokenAccess = hasActiveCheatToken(user);
  const resolvedGlobalRanks = globalRanks ?? getCachedGlobalRanks();
  const canReviewAccessories = isStaffOrAdminForAccessories(user, resolvedGlobalRanks);
  const [fallbackCustomAccessories, setFallbackCustomAccessories] = useState<
    CustomAccessoryRecord[]
  >([]);
  const customAccessories = propCustomAccessories ?? fallbackCustomAccessories;

  const openBadgesCount = useMemo(
    () => globalBadges.filter((b) => b.allowApplications).length,
    [globalBadges],
  );
  const { isInstalled: isAppInstalled } = usePWAInstall();
  const [devMode] = useDeveloperMode();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'my-account');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      setMobileShowNav(false);
    }
  }, [initialTab]);
  const [profileSectionTab, setProfileSectionTab] = useState<
    'identity' | 'appearance' | 'themes' | 'extras' | 'layout'
  >('identity');
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [mobileShowNav, setMobileShowNav] = useState(true);
  const [mobileProfilePreviewOpen, setMobileProfilePreviewOpen] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(user);
  const [pendingCrop, setPendingCrop] = useState<PendingCrop | null>(null);
  const [profileImageSearchKind, setProfileImageSearchKind] =
    useState<UserMediaKind | null>(null);
  const [musicUploading, setMusicUploading] = useState(false);
  const [musicUploadProgress, setMusicUploadProgress] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [pendingStaffAppsCount, setPendingStaffAppsCount] = useState(0);
  const [pendingVerificationCount, setPendingVerificationCount] = useState(0);
  const [pendingBadgeAppsCount, setPendingBadgeAppsCount] = useState(0);
  const [feedbackConfig, setFeedbackConfig] =
    useState<FeedbackConfig>(DEFAULT_FEEDBACK_CONFIG);
  const [allSuggestions, setAllSuggestions] = useState<SuggestionRecord[]>([]);
  const [allBugReports, setAllBugReports] = useState<BugReportRecord[]>([]);
  const [privacySocial, setPrivacySocial] = useState<SocialState>(EMPTY_SOCIAL_STATE);
  const [privacyUsers, setPrivacyUsers] = useState<UserProfile[]>([]);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const canReviewSuggestions = canViewSuggestionsInbox(user, feedbackConfig);
  const canReviewBugs = canViewBugReportsInbox(user, feedbackConfig);

  const pendingAccessoriesCount = useMemo(
    () => customAccessories.filter((item) => item.status === 'pending').length,
    [customAccessories],
  );
  const ownedCustomAccessoriesCount = useMemo(
    () => customAccessories.filter((item) => userOwnsCustomAccessory(user, item)).length,
    [customAccessories, user],
  );

  const pendingSuggestionsCount = useMemo(
    () => allSuggestions.filter((s) => s.status === 'pending').length,
    [allSuggestions],
  );
  const acceptedSuggestionsCount = useMemo(
    () =>
      allSuggestions.filter(
        (s) => s.status === 'accepted' || s.status === 'implemented',
      ).length,
    [allSuggestions],
  );
  const pendingBugReportsCount = useMemo(
    () => allBugReports.filter((b) => b.status === 'pending').length,
    [allBugReports],
  );

  useEffect(() => {
    return subscribeToFeedbackConfig(setFeedbackConfig);
  }, []);

  useEffect(() => {
    if (propCustomAccessories !== undefined) return;
    return subscribeToCustomAccessories(setFallbackCustomAccessories);
  }, [propCustomAccessories]);

  useEffect(() => {
    return subscribeToAllSuggestions(setAllSuggestions);
  }, []);

  useEffect(() => {
    return subscribeToAllBugReports(setAllBugReports);
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setPendingStaffAppsCount(0);
      setPendingVerificationCount(0);
      setPendingBadgeAppsCount(0);
      return;
    }
    const unsubStaff = subscribeToAllStaffApplications((apps) => {
      setPendingStaffAppsCount(apps.filter((a) => a.status === 'pending').length);
    });
    const unsubVerification = subscribeToAllVerificationApps((apps) => {
      setPendingVerificationCount(apps.filter((a) => a.status === 'pending').length);
    });
    const unsubBadgeApps = subscribeToAllBadgeApplications((apps) => {
      setPendingBadgeAppsCount(apps.filter((a) => a.status === 'pending').length);
    });
    return () => {
      unsubStaff();
      unsubVerification();
      unsubBadgeApps();
    };
  }, [isAdmin]);

  useEffect(() => {
    if (activeTab !== 'privacy') return;
    const unsubSocial = subscribeToUserSocialState(user.id, setPrivacySocial);
    const unsubUsers = subscribeToAllUsers(setPrivacyUsers);
    return () => {
      unsubSocial();
      unsubUsers();
    };
  }, [activeTab, user.id]);

  const [previewDecoIndex, setPreviewDecoIndex] = useState<number>(() => {
    if (!user.avatarDecorationId) return 0;
    const idx = AVATAR_DECORATIONS.findIndex((d) => d.sku_id === user.avatarDecorationId);
    return idx >= 0 ? idx : 0;
  });

  const [previewEffectIndex, setPreviewEffectIndex] = useState<number>(() => {
    if (!user.profileEffectId) return 0;
    const idx = PROFILE_EFFECTS.findIndex((e) => e.sku_id === user.profileEffectId);
    return idx >= 0 ? idx : 0;
  });

  const [previewNameplateIndex, setPreviewNameplateIndex] = useState<number>(() => {
    if (!user.nameplateId) return 0;
    const idx = NAMEPLATES.findIndex((n) => n.sku_id === user.nameplateId);
    return idx >= 0 ? idx : 0;
  });

  const availablePets = useMemo(() => {
    const customOwned = customAccessories
      .filter((item) => item.kind === 'pet' && userOwnsCustomAccessory(user, item))
      .map(customAccessoryToPetProduct);
    return [...PETS, ...customOwned];
  }, [customAccessories, user]);

  const [previewFrameIndex, setPreviewFrameIndex] = useState<number>(() => {
    if (!user.profileFrameId) return 0;
    const idx = PROFILE_FRAMES.findIndex((f) => f.sku_id === user.profileFrameId);
    return idx >= 0 ? idx : 0;
  });

  const [previewPetIndex, setPreviewPetIndex] = useState<number>(() => {
    if (!user.petId) return 0;
    const idx = PETS.findIndex((p) => p.sku_id === user.petId);
    return idx >= 0 ? idx : 0;
  });

  const [previewAnimationIndex, setPreviewAnimationIndex] = useState<number>(() => {
    if (!user.profileAnimationId) return 0;
    const idx = PROFILE_ANIMATIONS.findIndex((a) => a.id === user.profileAnimationId);
    return idx >= 0 ? idx : 0;
  });

  const [previewCloseAnimationIndex, setPreviewCloseAnimationIndex] = useState<number>(() => {
    if (!user.profileCloseAnimationId) return 0;
    const idx = PROFILE_CLOSE_ANIMATIONS.findIndex(
      (a) => a.id === user.profileCloseAnimationId,
    );
    return idx >= 0 ? idx : 0;
  });

  const [hoveredSku, setHoveredSku] = useState<string | null>(null);
  const [hoveredAnimId, setHoveredAnimId] = useState<string | null>(null);
  const [vitroFilter, setVitroFilter] = useState<'all' | 'christmas'>('all');
  const [effectSearchQuery, setEffectSearchQuery] = useState('');
  const [effectCategoryFilter, setEffectCategoryFilter] = useState('all');
  const [nameplateSearchQuery, setNameplateSearchQuery] = useState('');
  const [nameplateCategoryFilter, setNameplateCategoryFilter] = useState('all');
  const [petSearchQuery, setPetSearchQuery] = useState('');
  const [petCategoryFilter, setPetCategoryFilter] = useState('all');
  const [animationTargetTab, setAnimationTargetTab] = useState<'open' | 'close'>('open');
  const [animationCategory, setAnimationCategory] = useState<
    'all' | ProfileAnimationCategory
  >('all');
  const [animationReplayNonce, setAnimationReplayNonce] = useState(0);
  const [closePreviewVisible, setClosePreviewVisible] = useState(true);
  const closePreviewTimerRef = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);

  const COLLECTIBLE_BATCH_SIZE = 36;
  const [decoRenderLimit, setDecoRenderLimit] = useState(COLLECTIBLE_BATCH_SIZE);
  const [effectRenderLimit, setEffectRenderLimit] = useState(COLLECTIBLE_BATCH_SIZE);
  const [nameplateRenderLimit, setNameplateRenderLimit] = useState(COLLECTIBLE_BATCH_SIZE);
  const [petRenderLimit, setPetRenderLimit] = useState(COLLECTIBLE_BATCH_SIZE);
  const decoLoadMoreRef = useRef<HTMLDivElement>(null);
  const effectLoadMoreRef = useRef<HTMLDivElement>(null);
  const nameplateLoadMoreRef = useRef<HTMLDivElement>(null);
  const petLoadMoreRef = useRef<HTMLDivElement>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const profileBgInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const draftRef = useRef<UserProfile>(draft);
  draftRef.current = draft;

  const pendingUploadsRef = useRef<{
    avatar?: { previewUrl: string; promise: Promise<string> };
    banner?: { previewUrl: string; promise: Promise<string> };
    'profile-bg'?: { previewUrl: string; promise: Promise<string> };
  }>({});

  function revokeBlobUrl(url: string | null | undefined) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  useEffect(() => {
    return () => {
      revokeBlobUrl(pendingUploadsRef.current.avatar?.previewUrl);
      revokeBlobUrl(pendingUploadsRef.current.banner?.previewUrl);
      revokeBlobUrl(pendingUploadsRef.current['profile-bg']?.previewUrl);
      if (closePreviewTimerRef.current !== null) {
        window.clearTimeout(closePreviewTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setDraft(user);
    if (user.avatarDecorationId) {
      const idx = AVATAR_DECORATIONS.findIndex((d) => d.sku_id === user.avatarDecorationId);
      if (idx >= 0) setPreviewDecoIndex(idx);
    }
    if (user.profileEffectId) {
      const idx = PROFILE_EFFECTS.findIndex((e) => e.sku_id === user.profileEffectId);
      if (idx >= 0) setPreviewEffectIndex(idx);
    }
    if (user.nameplateId) {
      const idx = NAMEPLATES.findIndex((n) => n.sku_id === user.nameplateId);
      if (idx >= 0) setPreviewNameplateIndex(idx);
    }
    if (user.profileFrameId) {
      const idx = PROFILE_FRAMES.findIndex((f) => f.sku_id === user.profileFrameId);
      if (idx >= 0) setPreviewFrameIndex(idx);
    }
    if (user.petId) {
      const idx = availablePets.findIndex((p) => p.sku_id === user.petId);
      if (idx >= 0) setPreviewPetIndex(idx);
    }
    if (user.profileAnimationId) {
      const idx = PROFILE_ANIMATIONS.findIndex((a) => a.id === user.profileAnimationId);
      if (idx >= 0) setPreviewAnimationIndex(idx);
    }
    if (user.profileCloseAnimationId) {
      const idx = PROFILE_CLOSE_ANIMATIONS.findIndex(
        (a) => a.id === user.profileCloseAnimationId,
      );
      if (idx >= 0) setPreviewCloseAnimationIndex(idx);
    }
  }, [user.id]);

  useEffect(() => {
    setDraft((prev) => ({
      ...prev,
      ownedAccessoryIds: user.ownedAccessoryIds,
    }));
  }, [user.ownedAccessoryIds]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape' || pendingCrop || profileImageSearchKind) return;
      if (logoutConfirmOpen) {
        setLogoutConfirmOpen(false);
        return;
      }
      onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, pendingCrop, profileImageSearchKind, logoutConfirmOpen]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      draft.displayName !== user.displayName ||
      draft.username !== user.username ||
      draft.pronouns !== user.pronouns ||
      draft.aboutMe !== user.aboutMe ||
      normalizeUserStatus(draft.status) !== normalizeUserStatus(user.status) ||
      (draft.customStatusText ?? '') !== (user.customStatusText ?? '') ||
      (draft.customStatusEmoji ?? null) !== (user.customStatusEmoji ?? null) ||
      draft.avatarUrl !== user.avatarUrl ||
      draft.bannerUrl !== user.bannerUrl ||
      draft.bannerColor !== user.bannerColor ||
      (draft.profileBgUrl !== user.profileBgUrl) ||
      Number((draft.profileBgOpacity ?? 1).toFixed(2)) !==
        Number((user.profileBgOpacity ?? 1).toFixed(2)) ||
      (draft.profileMusicUrl ?? null) !== (user.profileMusicUrl ?? null) ||
      (draft.profileMusicTitle ?? '') !== (user.profileMusicTitle ?? '') ||
      (draft.profileMusicArtist ?? '') !== (user.profileMusicArtist ?? '') ||
      Boolean(draft.profileMusicAutoplay) !== Boolean(user.profileMusicAutoplay) ||
      Number((draft.profileMusicVolume ?? 0.6).toFixed(2)) !==
        Number((user.profileMusicVolume ?? 0.6).toFixed(2)) ||
      JSON.stringify(draft.profileTheme ?? null) !==
        JSON.stringify(user.profileTheme ?? null) ||
      JSON.stringify(draft.nameStyle ?? null) !==
        JSON.stringify(user.nameStyle ?? null) ||
      draft.profileEffectId !== user.profileEffectId ||
      (draft.nameplateId ?? null) !== (user.nameplateId ?? null) ||
      draft.avatarDecorationId !== user.avatarDecorationId ||
      draft.profileFrameId !== user.profileFrameId ||
      (draft.petId ?? null) !== (user.petId ?? null) ||
      draft.profileAnimationId !== user.profileAnimationId ||
      (draft.profileCloseAnimationId ?? null) !== (user.profileCloseAnimationId ?? null) ||
      JSON.stringify(draft.equippedBadgeIds ?? []) !==
        JSON.stringify(user.equippedBadgeIds ?? []) ||
      (draft.equippedGuildTagServerId ?? null) !==
        (user.equippedGuildTagServerId ?? null) ||
      JSON.stringify(draft.profileLinks ?? []) !==
        JSON.stringify(user.profileLinks ?? []) ||
      JSON.stringify(draft.profileWidgets ?? []) !==
        JSON.stringify(user.profileWidgets ?? []) ||
      JSON.stringify(draft.profileGallery ?? []) !==
        JSON.stringify(user.profileGallery ?? []) ||
      normalizeProfileLayoutMode(draft.profileLayoutMode) !==
        normalizeProfileLayoutMode(user.profileLayoutMode) ||
      JSON.stringify(normalizeCustomProfileLayout(draft.customProfileLayout)) !==
        JSON.stringify(normalizeCustomProfileLayout(user.customProfileLayout)) ||
      JSON.stringify(normalizePrivacySettings(draft.privacy)) !==
        JSON.stringify(normalizePrivacySettings(user.privacy)) ||
      JSON.stringify(draft.avatarCrop) !== JSON.stringify(user.avatarCrop) ||
      JSON.stringify(draft.bannerCrop) !== JSON.stringify(user.bannerCrop) ||
      JSON.stringify(draft.profileBgCrop) !== JSON.stringify(user.profileBgCrop)
    );
  }, [draft, user]);

  const availableGuildTagServers = useMemo(
    () =>
      servers.filter(
        (srv) => Boolean(srv.guildTag?.enabled && srv.guildTag.tag.trim().length > 0),
      ),
    [servers],
  );

  const previewGuildTag = useMemo(
    () => resolveUserGuildTag(draft, servers),
    [draft, servers],
  );

  const assignedBadges = useMemo(
    () => getUserAssignedBadges(globalBadges, user.id),
    [globalBadges, user.id],
  );

  function handleFilePicked(kind: UserMediaKind, file: File | undefined) {
    if (!file) return;
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (!file.type.startsWith('image/') && !isGif) {
      setSaveError('Please select a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    setSaveError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingCrop({
          kind,
          src: reader.result,
          isGif,
          fileName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
  }

  function startBackgroundUpload(
    kind: UserMediaKind,
    result: CropApplyResult,
    fileName: string,
  ) {
    const prevPending = pendingUploadsRef.current[kind];
    if (prevPending) {
      revokeBlobUrl(prevPending.previewUrl);
      prevPending.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }

    const urlField =
      kind === 'avatar'
        ? 'avatarUrl'
        : kind === 'banner'
          ? 'bannerUrl'
          : 'profileBgUrl';
    const cropField =
      kind === 'avatar'
        ? 'avatarCrop'
        : kind === 'banner'
          ? 'bannerCrop'
          : 'profileBgCrop';

    // Boom: show compressed local preview immediately without any uploading notice
    setDraft((prev) => ({
      ...prev,
      [urlField]: result.previewUrl,
      [cropField]: result.crop,
    }));

    setSaveError('');
    const uploadPromise = uploadMediaToCloudinary(
      result.blob,
      kind,
      result.isGif,
      fileName,
    ).then((cloudUrl) => {
      // Preload Cloudinary URL before swapping out local blob URL so preview never flickers
      const preload = new Image();
      preload.referrerPolicy = 'no-referrer';
      preload.onload = () => {
        setDraft((prev) => {
          if (prev[urlField] !== result.previewUrl) return prev;
          return {
            ...prev,
            [urlField]: cloudUrl,
          };
        });
        revokeBlobUrl(result.previewUrl);
      };
      preload.onerror = () => {
        setDraft((prev) => {
          if (prev[urlField] !== result.previewUrl) return prev;
          return {
            ...prev,
            [urlField]: cloudUrl,
          };
        });
        revokeBlobUrl(result.previewUrl);
      };
      preload.src = cloudUrl;
      return cloudUrl;
    });

    uploadPromise.catch((err) => {
      const currentPending = pendingUploadsRef.current[kind];
      if (currentPending?.promise !== uploadPromise) return;
      delete pendingUploadsRef.current[kind];
      revokeBlobUrl(result.previewUrl);
      setDraft((prev) => {
        if (prev[urlField] !== result.previewUrl) return prev;
        return {
          ...prev,
          [urlField]: user[urlField] ?? null,
        };
      });
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not upload image to Cloudinary. Please try again.',
      );
    });

    pendingUploadsRef.current[kind] = {
      previewUrl: result.previewUrl,
      promise: uploadPromise,
    };
  }

  async function handleRemoveMediaImmediate(kind: UserMediaKind) {
    const urlField =
      kind === 'avatar'
        ? 'avatarUrl'
        : kind === 'banner'
          ? 'bannerUrl'
          : 'profileBgUrl';
    const cropField =
      kind === 'avatar'
        ? 'avatarCrop'
        : kind === 'banner'
          ? 'bannerCrop'
          : 'profileBgCrop';

    const pending = pendingUploadsRef.current[kind];
    if (pending) {
      revokeBlobUrl(pending.previewUrl);
      pending.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
      delete pendingUploadsRef.current[kind];
    }

    const currentDraftUrl = draftRef.current[urlField];
    setDraft((prev) => ({
      ...prev,
      [urlField]: null,
      [cropField]: { ...DEFAULT_CROP },
    }));

    const res = await removeUserMedia(user, kind);
    if (res.ok && res.user) {
      onUserUpdated(res.user);
    }
    if (currentDraftUrl && currentDraftUrl !== user[urlField]) {
      removeMediaFromRegistryAndCloudinary(currentDraftUrl).catch(() => {});
    }
  }

  function handleReset() {
    if (pendingUploadsRef.current.avatar) {
      revokeBlobUrl(pendingUploadsRef.current.avatar.previewUrl);
      pendingUploadsRef.current.avatar.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    if (pendingUploadsRef.current.banner) {
      revokeBlobUrl(pendingUploadsRef.current.banner.previewUrl);
      pendingUploadsRef.current.banner.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    if (pendingUploadsRef.current['profile-bg']) {
      revokeBlobUrl(pendingUploadsRef.current['profile-bg'].previewUrl);
      pendingUploadsRef.current['profile-bg'].promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    pendingUploadsRef.current = {};
    setDraft(user);
    setSaveError('');
    if (user.avatarDecorationId) {
      const idx = AVATAR_DECORATIONS.findIndex((d) => d.sku_id === user.avatarDecorationId);
      if (idx >= 0) setPreviewDecoIndex(idx);
    }
    if (user.profileEffectId) {
      const idx = PROFILE_EFFECTS.findIndex((e) => e.sku_id === user.profileEffectId);
      if (idx >= 0) setPreviewEffectIndex(idx);
    }
    if (user.nameplateId) {
      const idx = NAMEPLATES.findIndex((n) => n.sku_id === user.nameplateId);
      if (idx >= 0) setPreviewNameplateIndex(idx);
    }
    if (user.profileFrameId) {
      const idx = PROFILE_FRAMES.findIndex((f) => f.sku_id === user.profileFrameId);
      if (idx >= 0) setPreviewFrameIndex(idx);
    }
    if (user.petId) {
      const idx = availablePets.findIndex((p) => p.sku_id === user.petId);
      if (idx >= 0) setPreviewPetIndex(idx);
    }
    if (user.profileAnimationId) {
      const idx = PROFILE_ANIMATIONS.findIndex((a) => a.id === user.profileAnimationId);
      if (idx >= 0) setPreviewAnimationIndex(idx);
    }
    if (user.profileCloseAnimationId) {
      const idx = PROFILE_CLOSE_ANIMATIONS.findIndex(
        (a) => a.id === user.profileCloseAnimationId,
      );
      if (idx >= 0) setPreviewCloseAnimationIndex(idx);
    }
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setSaveError('');

    try {
      let resolvedAvatarUrl = draftRef.current.avatarUrl;
      let resolvedBannerUrl = draftRef.current.bannerUrl;
      let resolvedProfileBgUrl = draftRef.current.profileBgUrl;

      const pendingAvatar = pendingUploadsRef.current.avatar;
      if (
        pendingAvatar &&
        resolvedAvatarUrl &&
        resolvedAvatarUrl === pendingAvatar.previewUrl
      ) {
        resolvedAvatarUrl = await pendingAvatar.promise;
      }

      const pendingBanner = pendingUploadsRef.current.banner;
      if (
        pendingBanner &&
        resolvedBannerUrl &&
        resolvedBannerUrl === pendingBanner.previewUrl
      ) {
        resolvedBannerUrl = await pendingBanner.promise;
      }

      const pendingProfileBg = pendingUploadsRef.current['profile-bg'];
      if (
        pendingProfileBg &&
        resolvedProfileBgUrl &&
        resolvedProfileBgUrl === pendingProfileBg.previewUrl
      ) {
        resolvedProfileBgUrl = await pendingProfileBg.promise;
      }

      if (
        resolvedAvatarUrl?.startsWith('blob:') ||
        resolvedBannerUrl?.startsWith('blob:') ||
        resolvedProfileBgUrl?.startsWith('blob:')
      ) {
        throw new Error(
          'Media upload did not complete. Please re-upload your image and try again.',
        );
      }

      const cleanUsername =
        String(draftRef.current.username ?? '').trim().replace(/^@+/, '') || String(user.username ?? 'user');
      const cleanDisplayName = String(draftRef.current.displayName ?? '').trim() || cleanUsername;
      const nextUser: UserProfile = {
        ...draftRef.current,
        username: cleanUsername,
        displayName: cleanDisplayName,
        avatarUrl: resolvedAvatarUrl,
        bannerUrl: resolvedBannerUrl,
        profileBgUrl: resolvedProfileBgUrl,
        ownedAccessoryIds: user.ownedAccessoryIds ?? draftRef.current.ownedAccessoryIds,
      };

      const res = await updateUserProfile(user, nextUser);
      if (!res.ok || !res.user) {
        setSaveError(res.error || 'Could not save changes.');
        return;
      }

      pendingUploadsRef.current = {};
      setDraft(res.user);
      onUserUpdated(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save changes.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  }

  const visibleDecorations = useMemo(
    () =>
      vitroFilter === 'christmas'
        ? AVATAR_DECORATIONS.filter(isChristmasCollectible)
        : AVATAR_DECORATIONS,
    [vitroFilter],
  );
  const effectCategories = useMemo(
    () =>
      Array.from(
        new Set(PROFILE_EFFECTS.map((e) => e.category_name).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [],
  );

  const visibleEffects = useMemo(() => {
    const q = effectSearchQuery.trim().toLowerCase();
    return PROFILE_EFFECTS.filter((effect) => {
      if (
        effectCategoryFilter !== 'all' &&
        effect.category_name !== effectCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        effect.name.toLowerCase().includes(q) ||
        effect.category_name.toLowerCase().includes(q) ||
        (effect.summary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [effectCategoryFilter, effectSearchQuery]);

  const nameplateCategories = useMemo(
    () =>
      Array.from(
        new Set(NAMEPLATES.map((n) => n.category_name).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [],
  );

  const visibleNameplates = useMemo(() => {
    const q = nameplateSearchQuery.trim().toLowerCase();
    return NAMEPLATES.filter((np) => {
      if (
        nameplateCategoryFilter !== 'all' &&
        np.category_name !== nameplateCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        np.name.toLowerCase().includes(q) ||
        np.category_name.toLowerCase().includes(q) ||
        (np.summary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [nameplateCategoryFilter, nameplateSearchQuery]);

  const petCategories = useMemo(
    () =>
      Array.from(
        new Set(availablePets.map((p) => p.category_name).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [availablePets],
  );

  const visiblePets = useMemo(() => {
    const q = petSearchQuery.trim().toLowerCase();
    return availablePets.filter((pet) => {
      if (
        petCategoryFilter !== 'all' &&
        pet.category_name !== petCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        pet.name.toLowerCase().includes(q) ||
        pet.category_name.toLowerCase().includes(q) ||
        (pet.summary?.toLowerCase().includes(q) ?? false) ||
        (pet.creatorUsername?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [availablePets, petCategoryFilter, petSearchQuery]);

  useEffect(() => {
    setDecoRenderLimit(COLLECTIBLE_BATCH_SIZE);
  }, [vitroFilter, activeTab]);

  useEffect(() => {
    setEffectRenderLimit(COLLECTIBLE_BATCH_SIZE);
  }, [effectCategoryFilter, effectSearchQuery, activeTab]);

  useEffect(() => {
    setNameplateRenderLimit(COLLECTIBLE_BATCH_SIZE);
  }, [nameplateCategoryFilter, nameplateSearchQuery, activeTab]);

  useEffect(() => {
    setPetRenderLimit(COLLECTIBLE_BATCH_SIZE);
  }, [petCategoryFilter, petSearchQuery, activeTab]);

  useEffect(() => {
    const target =
      activeTab === 'avatar-decorations'
        ? decoLoadMoreRef.current
        : activeTab === 'profile-effects'
          ? effectLoadMoreRef.current
          : activeTab === 'nameplates'
            ? nameplateLoadMoreRef.current
            : activeTab === 'pets'
              ? petLoadMoreRef.current
              : null;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (activeTab === 'avatar-decorations') {
          setDecoRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE);
        } else if (activeTab === 'profile-effects') {
          setEffectRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE);
        } else if (activeTab === 'nameplates') {
          setNameplateRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE);
        } else if (activeTab === 'pets') {
          setPetRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE);
        }
      },
      { root: mainScrollRef.current, rootMargin: '320px' },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [
    activeTab,
    decoRenderLimit,
    effectRenderLimit,
    nameplateRenderLimit,
    petRenderLimit,
    visibleDecorations.length,
    visibleEffects.length,
    visibleNameplates.length,
    visiblePets.length,
  ]);

  const visibleFrames = useMemo(
    () =>
      vitroFilter === 'christmas'
        ? PROFILE_FRAMES.filter(isChristmasCollectible)
        : PROFILE_FRAMES,
    [vitroFilter],
  );
  const visibleAnimations = useMemo(
    () =>
      animationCategory === 'all'
        ? PROFILE_ANIMATIONS
        : PROFILE_ANIMATIONS.filter((a) => a.category === animationCategory),
    [animationCategory],
  );
  const visibleCloseAnimations = useMemo(
    () =>
      animationCategory === 'all'
        ? PROFILE_CLOSE_ANIMATIONS
        : PROFILE_CLOSE_ANIMATIONS.filter((a) => a.category === animationCategory),
    [animationCategory],
  );

  const safeDecoIdx = Math.min(previewDecoIndex, Math.max(0, visibleDecorations.length - 1));
  const previewedDeco = visibleDecorations[safeDecoIdx] ?? AVATAR_DECORATIONS[0];
  const isDecoSelected = draft.avatarDecorationId === previewedDeco.sku_id;

  const safeEffectIdx = Math.min(previewEffectIndex, Math.max(0, visibleEffects.length - 1));
  const previewedEffect = visibleEffects[safeEffectIdx] ?? PROFILE_EFFECTS[0];
  const isEffectSelected = draft.profileEffectId === previewedEffect.sku_id;

  const safeNameplateIdx = Math.min(
    previewNameplateIndex,
    Math.max(0, visibleNameplates.length - 1),
  );
  const previewedNameplate = visibleNameplates[safeNameplateIdx] ?? NAMEPLATES[0];
  const isNameplateSelected = draft.nameplateId === previewedNameplate.sku_id;

  const safeFrameIdx = Math.min(previewFrameIndex, Math.max(0, visibleFrames.length - 1));
  const previewedFrame = visibleFrames[safeFrameIdx] ?? PROFILE_FRAMES[0];
  const isFrameSelected = draft.profileFrameId === previewedFrame.sku_id;

  const safePetIdx = Math.min(previewPetIndex, Math.max(0, visiblePets.length - 1));
  const previewedPet = visiblePets[safePetIdx] ?? availablePets[0] ?? PETS[0];
  const isPetSelected = draft.petId === previewedPet?.sku_id;

  const safeAnimIdx = Math.min(previewAnimationIndex, Math.max(0, visibleAnimations.length - 1));
  const previewedAnimation = visibleAnimations[safeAnimIdx] ?? PROFILE_ANIMATIONS[0];
  const isAnimationSelected = draft.profileAnimationId === previewedAnimation.id;

  const safeCloseAnimIdx = Math.min(
    previewCloseAnimationIndex,
    Math.max(0, visibleCloseAnimations.length - 1),
  );
  const previewedCloseAnimation =
    visibleCloseAnimations[safeCloseAnimIdx] ?? PROFILE_CLOSE_ANIMATIONS[0];
  const isCloseAnimationSelected =
    draft.profileCloseAnimationId === previewedCloseAnimation.id;

  function switchVitroFilter(nextFilter: 'all' | 'christmas') {
    setVitroFilter(nextFilter);
    setPreviewDecoIndex(0);
    setPreviewEffectIndex(0);
    setPreviewFrameIndex(0);
  }

  function triggerCloseAnimationPreview() {
    if (closePreviewTimerRef.current !== null) {
      window.clearTimeout(closePreviewTimerRef.current);
      closePreviewTimerRef.current = null;
    }
    setClosePreviewVisible(false);
    closePreviewTimerRef.current = window.setTimeout(() => {
      setClosePreviewVisible(true);
      closePreviewTimerRef.current = null;
    }, 460);
  }

  function switchAnimationCategory(nextCat: 'all' | ProfileAnimationCategory) {
    setAnimationCategory(nextCat);
    setPreviewAnimationIndex(0);
    setPreviewCloseAnimationIndex(0);
    setAnimationReplayNonce((n) => n + 1);
  }

  const activeTabLabel: Record<SettingsTab, string> = {
    'my-account': 'My Account',
    profiles: 'Profiles',
    themes: 'Themes',
    'name-styles': 'Name Styles',
    keybinds: 'Keybinds',
    notifications: 'Notifications',
    privacy: 'Privacy & Safety',
    'switch-accounts': 'Switch Accounts',
    'install-app': 'Install App',
    'profile-accessories': 'Profile Accessories',
    'owned-marketplace-accessories': 'Owned Marketplace Accessories',
    'avatar-decorations': 'Avatar Decorations',
    'profile-effects': 'Profile Effects',
    nameplates: 'Nameplates',
    'profile-frames': 'Profile Frames',
    pets: 'Pets',
    'profile-animations': 'Profile Animations',
    verification: 'Verification',
    'badge-applications': 'Badge Applications',
    'staff-applications': 'Staff Applications',
    suggestions: 'Suggestions',
    'bug-reports': 'Bug Reports',
    'update-log': 'Update Log',
    'bot-auth': 'Bots',
    developer: 'Developer Mode',
    'staff-accessory-approvals': 'Accessory Approvals',
    'review-suggestions': 'Suggestions Inbox',
    'review-bugs': 'Bug Reports Inbox',
    'admin-logs': 'Admin Logs',
    'admin-access': 'Admin Access',
    'admin-users': 'User Data',
    'admin-ranks': 'Staff Ranks',
    'admin-badges': 'Badges',
    'admin-verification': 'Verification',
    'admin-staff-apps': 'Staff Applications',
    'admin-cheat-menu': 'Cheat Menu',
  };

  function syncEquippedAccessoryInDraft(kind: CustomAccessoryKind, id: string | null) {
    const field = getEquippedSlotField(kind);
    setDraft((prev) => ({
      ...prev,
      [field]: id,
    }));
  }

  async function handlePickProfileMusic(file: File | undefined) {
    if (!file) return;
    setSaveError('');
    setMusicUploading(true);
    setMusicUploadProgress(0);
    try {
      const uploadedUrl = await uploadProfileMusicToCloudinary(
        file,
        setMusicUploadProgress,
      );
      const fallbackTitle = file.name.replace(/\.[^/.]+$/, '').slice(0, 60);
      setDraft((prev) => ({
        ...prev,
        profileMusicUrl: uploadedUrl,
        profileMusicTitle: prev.profileMusicTitle?.trim() || fallbackTitle,
      }));
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Could not upload audio file.',
      );
    } finally {
      setMusicUploading(false);
    }
  }

  function selectTab(next: SettingsTab) {
    setHoveredSku(null);
    setHoveredAnimId(null);
    setActiveTab(next);
    setMobileShowNav(false);
    if (next === 'profile-animations') {
      setAnimationReplayNonce((n) => n + 1);
    } else if (next === 'pets' && draft.petId) {
      const idx = visiblePets.findIndex((p) => p.sku_id === draft.petId);
      if (idx >= 0) setPreviewPetIndex(idx);
    }
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  type NavItem = {
    id: SettingsTab;
    label: string;
    keywords?: string;
    badge?: string | number | null;
    badgeTone?: 'neutral' | 'sky' | 'amber' | 'emerald' | 'rose';
    icon?: 'lightbulb' | 'bug';
  };

  type NavSection = {
    title: string;
    items: NavItem[];
  };

  const navSections = useMemo<NavSection[]>(() => {
    const sections: NavSection[] = [
      {
        title: 'User Settings',
        items: [
          {
            id: 'my-account',
            label: 'My Account',
            keywords: 'account email password status profile',
          },
          {
            id: 'profiles',
            label: 'Profiles',
            keywords: 'avatar banner bio pronouns theme links widgets badges guild tag',
          },
          {
            id: 'themes',
            label: 'Themes',
            keywords: 'site theme colors dark custom appearance palette',
          },
          {
            id: 'name-styles',
            label: 'Name Styles',
            keywords: 'display name font gradient neon toon pop shimmer color',
          },
          {
            id: 'keybinds',
            label: 'Keybinds',
            keywords: 'shortcuts hotkeys keyboard mute deafen search',
          },
          {
            id: 'notifications',
            label: 'Notifications',
            keywords: 'alerts sound chime mute mentions desktop popup',
          },
          {
            id: 'privacy',
            label: 'Privacy & Safety',
            keywords: 'dm direct message friend block online status',
          },
          {
            id: 'switch-accounts',
            label: 'Switch Accounts',
            keywords: 'accounts multi login',
            badge: savedAccounts.length > 1 ? savedAccounts.length : null,
            badgeTone: 'neutral',
          },
          {
            id: 'install-app',
            label: 'Install App',
            keywords: 'pwa mobile desktop download',
            badge: isAppInstalled ? 'On' : null,
            badgeTone: 'neutral',
          },
        ],
      },
      {
        title: 'Vitro Collectibles',
        items: [
          {
            id: 'profile-accessories',
            label: 'Profile Accessories',
            keywords: 'upload custom accessory decoration effect nameplate frame',
          },
          {
            id: 'owned-marketplace-accessories',
            label: 'Owned Marketplace Accessories',
            keywords: 'owned bought inventory accessories equip',
            badge: ownedCustomAccessoriesCount > 0 ? ownedCustomAccessoriesCount : null,
            badgeTone: 'neutral',
          },
          {
            id: 'avatar-decorations',
            label: 'Avatar Decorations',
            keywords: 'collectibles vitro rings',
          },
          {
            id: 'profile-effects',
            label: 'Profile Effects',
            keywords: 'collectibles overlay particles',
          },
          {
            id: 'nameplates',
            label: 'Nameplates',
            keywords: 'collectibles nameplate banner member row backdrop',
          },
          {
            id: 'profile-frames',
            label: 'Profile Frames',
            keywords: 'collectibles borders',
          },
          {
            id: 'pets',
            label: 'Pets',
            keywords: 'collectibles pixel art companion pet animal chat profile',
          },
          {
            id: 'profile-animations',
            label: 'Profile Animations',
            keywords: 'open close motion transitions',
          },
        ],
      },
      {
        title: 'Community & App',
        items: [
          {
            id: 'verification',
            label: 'Verification',
            keywords: 'verified checkmark badge',
            badge: user.verified ? 'Verified' : null,
            badgeTone: 'sky',
          },
          {
            id: 'badge-applications',
            label: 'Badge Applications',
            keywords: 'apply badges',
            badge: openBadgesCount > 0 ? openBadgesCount : null,
            badgeTone: 'amber',
          },
          {
            id: 'staff-applications',
            label: 'Staff Applications',
            keywords: 'mod helper staff apply',
          },
          {
            id: 'suggestions',
            label: 'Suggestions',
            keywords: 'ideas feedback',
            icon: 'lightbulb',
            badge: acceptedSuggestionsCount > 0 ? acceptedSuggestionsCount : null,
            badgeTone: 'emerald',
          },
          {
            id: 'bug-reports',
            label: 'Bug Reports',
            keywords: 'issues report',
            icon: 'bug',
          },
          {
            id: 'update-log',
            label: 'Update Log',
            keywords: 'changelog patch notes',
          },
          {
            id: 'bot-auth',
            label: 'Bots',
            keywords: 'bots tokens api code',
          },
          {
            id: 'developer',
            label: 'Developer Mode',
            keywords: 'dev developer inspect console code api automation script window.talky',
            badge: devMode ? 'ON' : null,
            badgeTone: 'emerald',
          },
        ],
      },
    ];

    if (!isAdmin && (canReviewSuggestions || canReviewBugs || canReviewAccessories)) {
      const reviewItems: NavItem[] = [];
      if (canReviewAccessories) {
        reviewItems.push({
          id: 'staff-accessory-approvals',
          label: 'Accessory Approvals',
          badge: pendingAccessoriesCount > 0 ? pendingAccessoriesCount : null,
          badgeTone: 'amber',
        });
      }
      if (canReviewSuggestions) {
        reviewItems.push({
          id: 'review-suggestions',
          label: 'Suggestions Inbox',
          badge: pendingSuggestionsCount > 0 ? pendingSuggestionsCount : null,
          badgeTone: 'amber',
        });
      }
      if (canReviewBugs) {
        reviewItems.push({
          id: 'review-bugs',
          label: 'Bug Reports Inbox',
          badge: pendingBugReportsCount > 0 ? pendingBugReportsCount : null,
          badgeTone: 'rose',
        });
      }
      sections.push({ title: 'Staff Review', items: reviewItems });
    }

    if (isAdmin) {
      const adminItems: NavItem[] = [
        ...(isDeveloper
          ? [
              {
                id: 'admin-cheat-menu' as const,
                label: 'Cheat Menu',
                keywords: 'cheat shards stars minigame token leaderboard',
                badge: 'DEV',
                badgeTone: 'amber' as const,
              },
            ]
          : []),
        { id: 'admin-logs', label: 'Admin Logs' },
        { id: 'admin-access', label: 'Admin Access' },
        { id: 'admin-users', label: 'User Data' },
        { id: 'admin-ranks', label: 'Staff Ranks' },
        {
          id: 'staff-accessory-approvals',
          label: 'Accessory Approvals',
          badge: pendingAccessoriesCount > 0 ? pendingAccessoriesCount : null,
          badgeTone: 'amber',
        },
        {
          id: 'admin-badges',
          label: 'Badges',
          badge: pendingBadgeAppsCount > 0 ? pendingBadgeAppsCount : null,
          badgeTone: 'amber',
        },
        {
          id: 'admin-verification',
          label: 'Verification',
          badge: pendingVerificationCount > 0 ? pendingVerificationCount : null,
          badgeTone: 'sky',
        },
        {
          id: 'admin-staff-apps',
          label: 'Staff Applications',
          badge: pendingStaffAppsCount > 0 ? pendingStaffAppsCount : null,
          badgeTone: 'neutral',
        },
        {
          id: 'review-suggestions',
          label: 'Suggestions Inbox',
          badge: pendingSuggestionsCount > 0 ? pendingSuggestionsCount : null,
          badgeTone: 'amber',
        },
        {
          id: 'review-bugs',
          label: 'Bug Reports Inbox',
          badge: pendingBugReportsCount > 0 ? pendingBugReportsCount : null,
          badgeTone: 'rose',
        },
      ];
      sections.push({
        title: 'Admin',
        items: adminItems,
      });
    }

    if (!isDeveloper && hasCheatTokenAccess) {
      sections.push({
        title: 'Cheat Token',
        items: [
          {
            id: 'admin-cheat-menu',
            label: 'Cheat Menu',
            keywords: 'cheat token shards stars',
            badge: '3D',
            badgeTone: 'amber',
          },
        ],
      });
    }

    return sections;
  }, [
    savedAccounts.length,
    isAppInstalled,
    user.verified,
    openBadgesCount,
    acceptedSuggestionsCount,
    ownedCustomAccessoriesCount,
    pendingAccessoriesCount,
    canReviewAccessories,
    isAdmin,
    isDeveloper,
    hasCheatTokenAccess,
    canReviewSuggestions,
    canReviewBugs,
    pendingSuggestionsCount,
    pendingBugReportsCount,
    pendingBadgeAppsCount,
    pendingVerificationCount,
    pendingStaffAppsCount,
    devMode,
  ]);

  const filteredNavSections = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    if (!q) return navSections;
    return navSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q) ||
            (item.keywords?.toLowerCase().includes(q) ?? false),
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [navSections, sidebarQuery]);

  const normalizedDraftStatus = normalizeUserStatus(draft.status);
  const previewEffectiveStatus: 'online' | 'idle' | 'dnd' | 'offline' =
    normalizedDraftStatus === 'invisible' ? 'offline' : normalizedDraftStatus;

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col md:flex-row discord-glass-backdrop select-none">
      {/* Hidden file inputs supporting PNG, JPG, WEBP, and GIF */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('avatar', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('banner', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={profileBgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('profile-bg', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      {/* Left Settings Navigation Column (Full-screen list on mobile when mobileShowNav === true) */}
      <aside
        className={`${
          mobileShowNav ? 'flex flex-1 min-h-0' : 'hidden md:flex'
        } md:flex-none md:w-[244px] lg:w-[272px] shrink-0 h-full discord-glass-sidebar flex-col md:flex-row md:justify-end overflow-y-auto overflow-x-hidden`}
      >
        {/* Mobile Top Bar for Settings Menu */}
        <div className="md:hidden min-h-13 shrink-0 px-4 pt-[env(safe-area-inset-top)] flex items-center justify-between discord-glass-header sticky top-0 z-10">
          <span
            className="text-base font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Settings
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-10 h-10 -mr-1.5 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full md:max-w-[218px] py-5 md:py-10 px-4 md:px-3 flex flex-col">
          {/* Mobile Account Summary Card */}
          <button
            type="button"
            onClick={() => selectTab('my-account')}
            className="md:hidden mb-4 rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <AvatarMedia
                  avatarUrl={draft.avatarUrl}
                  avatarColor={draft.avatarColor}
                  avatarCrop={draft.avatarCrop}
                  sizeClass="w-11 h-11"
                  logoClass="w-6 h-6"
                  decorationAsset={getAvatarDecorationById(draft.avatarDecorationId)?.items?.[0]?.asset ?? null}
                />
                <PresenceDot
                  status={previewEffectiveStatus}
                  size="sm"
                  ringColor="#0d0f14"
                  className="absolute -bottom-0.5 -right-0.5 z-20"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {draft.displayName || draft.username}
                </p>
                <p className="text-xs text-white/50 truncate">
                  @{draft.username} · My Account
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/35 shrink-0" />
          </button>

          {/* Quick Settings Search */}
          <div className="relative mb-5 md:mb-4">
            <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-white/40 absolute left-3 md:left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const first = filteredNavSections[0]?.items[0];
                  if (first) selectTab(first.id);
                } else if (e.key === 'Escape' && sidebarQuery) {
                  e.stopPropagation();
                  setSidebarQuery('');
                }
              }}
              placeholder="Search settings"
              aria-label="Search settings"
              className="w-full h-11 md:h-8 pl-9 md:pl-8 pr-8 md:pr-7 rounded-xl md:rounded-md discord-glass-input text-[16px] md:text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-white/40 transition-colors"
            />
            {sidebarQuery && (
              <button
                type="button"
                onClick={() => setSidebarQuery('')}
                aria-label="Clear search"
                className="absolute right-2 md:right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 md:w-5 md:h-5 rounded flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4 md:w-3 md:h-3" />
              </button>
            )}
          </div>

          <div className="space-y-4 md:space-y-0.5">
            {filteredNavSections.length === 0 ? (
              <p className="px-2.5 py-4 text-xs text-white/45">
                No matching settings found.
              </p>
            ) : (
              filteredNavSections.map((section, sectionIdx) => (
                <div
                  key={section.title}
                  className={
                    sectionIdx > 0
                      ? 'md:border-t md:border-white/[0.08] md:pt-3 md:mt-3 space-y-1.5 md:space-y-0.5'
                      : 'space-y-1.5 md:space-y-0.5'
                  }
                >
                  <p className="px-1 md:px-2.5 pb-1 md:pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
                    {section.title}
                  </p>
                  <div className="rounded-2xl md:rounded-none border border-white/[0.08] md:border-0 bg-white/[0.025] md:bg-transparent divide-y divide-white/[0.06] md:divide-y-0 overflow-hidden md:overflow-visible md:space-y-0.5">
                  {section.items.map((item) => {
                    const isActive = activeTab === item.id;
                    const badgeClasses =
                      item.badgeTone === 'rose'
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/[0.12] text-white/85';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTab(item.id)}
                        className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'font-semibold text-white bg-white/[0.12]'
                            : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 md:gap-2 min-w-0">
                          {item.icon === 'lightbulb' && (
                            <Lightbulb className="w-4 h-4 md:w-3.5 md:h-3.5 text-white/55 shrink-0" />
                          )}
                          {item.icon === 'bug' && (
                            <Bug className="w-4 h-4 md:w-3.5 md:h-3.5 text-white/55 shrink-0" />
                          )}
                          <span className="truncate">{item.label}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badge !== undefined && item.badge !== null && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums leading-none ${badgeClasses}`}
                            >
                              {item.badge}
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                        </div>
                      </button>
                    );
                  })}
                  </div>
                </div>
              ))
            )}
          </div>

          {onRemoveAccount && (
            <div className="md:border-t md:border-white/[0.08] pt-4 md:pt-3 mt-4 pb-10 md:pb-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                className="w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-2xl md:rounded-[6px] border border-rose-400/20 md:border-0 bg-rose-500/[0.07] md:bg-transparent text-[15px] md:text-[14px] font-medium text-rose-300/95 hover:text-rose-200 hover:bg-rose-500/12 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span>Log Out</span>
                <LogOut className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Settings Content Pane */}
      <main
        ref={mainScrollRef}
        className={`${
          mobileShowNav ? 'hidden md:block' : 'flex-1 min-h-0 flex flex-col md:block'
        } md:flex-1 h-full overflow-y-auto overflow-x-hidden discord-glass-chat relative scroll-smooth`}
      >
        {/* Mobile Active Section Header */}
        <div className="md:hidden sticky top-0 z-20 min-h-13 px-3 pt-[env(safe-area-inset-top)] discord-glass-header flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileShowNav(true)}
            className="h-10 px-2 -ml-1 rounded-xl flex items-center gap-1 text-sm font-semibold text-white/85 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>Settings</span>
          </button>
          <span className="text-sm font-bold text-white truncate">
            {activeTabLabel[activeTab]}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-w-[960px] mx-auto flex items-start justify-between px-4 sm:px-10 py-6 md:py-10 pb-36 gap-8">
          <div className="flex-1 min-w-0 max-w-[820px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                style={{ willChange: 'transform, opacity' }}
              >
            {activeTab === 'my-account' && (
              <MyAccountSettingsTab
                user={user}
                draft={draft}
                savedAccountsCount={savedAccounts.length}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
                guildTag={previewGuildTag}
                onUserUpdated={onUserUpdated}
                onEditProfile={(subTab = 'identity') => {
                  if (subTab === 'links-widgets' || subTab === 'gallery') {
                    setProfileSectionTab('extras');
                  } else if (subTab === 'appearance') {
                    setProfileSectionTab('appearance');
                  } else {
                    setProfileSectionTab('identity');
                  }
                  selectTab('profiles');
                }}
                onOpenNameStyles={() => selectTab('name-styles')}
                onOpenDecorations={() => selectTab('avatar-decorations')}
                onOpenSwitchAccounts={() => selectTab('switch-accounts')}
                onRequestLogout={() => setLogoutConfirmOpen(true)}
              />
            )}

            {activeTab === 'name-styles' && (
              <NameStyleSettingsTab
                draft={draft}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
                guildTag={previewGuildTag}
                effectiveStatus={previewEffectiveStatus}
                onChangeNameStyle={(nextStyle) =>
                  setDraft((prev) => ({
                    ...prev,
                    nameStyle: nextStyle,
                  }))
                }
              />
            )}

            {activeTab === 'themes' && <SiteThemesTab />}

            {activeTab === 'profiles' && (
              <>
                <div className="mb-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1
                        className="text-[20px] font-bold tracking-tight text-white"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Profiles
                      </h1>
                      <p className="text-xs text-white/45 mt-0.5">
                        Customize how you look, sound, and theme the site.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {profileSectionTab !== 'layout' && profileSectionTab !== 'themes' && (
                        <button
                          type="button"
                          onClick={() => setMobileProfilePreviewOpen((v) => !v)}
                          className="lg:hidden h-9 sm:h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {mobileProfilePreviewOpen ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>{mobileProfilePreviewOpen ? 'Hide' : 'Preview'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => selectTab('name-styles')}
                        className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Name Styles</span>
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Mobile Profile Preview */}
                  {mobileProfilePreviewOpen &&
                    profileSectionTab !== 'layout' &&
                    profileSectionTab !== 'themes' && (
                      <div className="lg:hidden pb-2 flex justify-center">
                        <div className="w-full max-w-[300px]">
                          <ProfileCard
                            profile={draft}
                            globalBadges={globalBadges}
                            globalRanks={resolvedGlobalRanks}
                            guildTag={previewGuildTag}
                            disableMusicAutoplay
                            effectiveStatus={(() => {
                              const normalized = normalizeUserStatus(draft.status);
                              return normalized === 'invisible' ? 'offline' : normalized;
                            })()}
                            customStatusText={draft.customStatusText}
                            customStatusEmoji={draft.customStatusEmoji}
                            interactiveMedia
                            onClickBanner={() => bannerInputRef.current?.click()}
                            onClickAvatar={() => avatarInputRef.current?.click()}
                            onClickProfileBg={() => profileBgInputRef.current?.click()}
                          />
                        </div>
                      </div>
                    )}

                  {/* Clean Animated Segmented Sub-Tabs (Single-line scrollable on mobile) */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
                    {(
                      [
                        { id: 'identity', label: 'Identity' },
                        { id: 'appearance', label: 'Media & Look' },
                        { id: 'themes', label: 'Themes' },
                        { id: 'extras', label: 'Extras' },
                        { id: 'layout', label: 'Layout' },
                      ] as const
                    ).map((tab) => {
                      const active = profileSectionTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setProfileSectionTab(tab.id)}
                          className={`relative shrink-0 whitespace-nowrap h-9 sm:h-8 px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'text-white'
                              : 'text-white/55 hover:text-white/90'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="profile-subtab-indicator"
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-white/[0.12] border border-white/15"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {saveError && !hasUnsavedChanges && (
                  <div className="mb-4 rounded-lg border border-rose-400/25 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
                    <span>{saveError}</span>
                    <button
                      type="button"
                      onClick={() => setSaveError('')}
                      aria-label="Dismiss error"
                      className="text-rose-200/75 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Two-column Profile Editor + Sticky Desktop Preview (full width for Layout & Themes) */}
                <div
                  className={
                    profileSectionTab === 'layout' || profileSectionTab === 'themes'
                      ? 'space-y-6'
                      : 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start'
                  }
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={profileSectionTab}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
                      style={{ willChange: 'transform, opacity' }}
                      className="space-y-5"
                    >
                    {profileSectionTab === 'themes' && <SiteThemesTab />}

                    {profileSectionTab === 'layout' && (
                      <ProfileLayoutEditor
                        draft={draft}
                        globalBadges={globalBadges}
                        globalRanks={resolvedGlobalRanks}
                        guildTag={previewGuildTag}
                        onChangeLayoutMode={(nextMode) =>
                          setDraft((prev) => ({
                            ...prev,
                            profileLayoutMode: nextMode,
                          }))
                        }
                        onChangeCustomLayout={(nextLayout) =>
                          setDraft((prev) => ({
                            ...prev,
                            customProfileLayout: nextLayout,
                          }))
                        }
                      />
                    )}

                    {profileSectionTab === 'identity' && (
                      <div className="space-y-5">
                        {/* Basic Info Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                                Basic Info
                              </h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => setProfileSectionTab('layout')}
                              className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-white/80 hover:text-white cursor-pointer transition-colors"
                            >
                              {normalizeProfileLayoutMode(draft.profileLayoutMode) === 'discord'
                                ? 'Discord Layout'
                                : normalizeProfileLayoutMode(draft.profileLayoutMode) === 'custom'
                                  ? 'Custom Canvas'
                                  : 'Bento Layout'}{' '}
                              →
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label
                                htmlFor="profile-display-name"
                                className="block text-xs font-medium text-white/70"
                              >
                                Display Name
                              </label>
                              <input
                                id="profile-display-name"
                                type="text"
                                maxLength={32}
                                value={draft.displayName}
                                onChange={(e) =>
                                  setDraft({ ...draft, displayName: e.target.value })
                                }
                                placeholder={draft.username || 'Display Name'}
                                className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label
                                htmlFor="profile-username"
                                className="block text-xs font-medium text-white/70"
                              >
                                Username
                              </label>
                              <input
                                id="profile-username"
                                type="text"
                                maxLength={32}
                                value={draft.username}
                                onChange={(e) =>
                                  setDraft({ ...draft, username: e.target.value })
                                }
                                placeholder="username"
                                className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="profile-pronouns"
                              className="block text-xs font-medium text-white/70"
                            >
                              Pronouns
                            </label>
                            <input
                              id="profile-pronouns"
                              type="text"
                              maxLength={40}
                              value={draft.pronouns}
                              onChange={(e) =>
                                setDraft({ ...draft, pronouns: e.target.value })
                              }
                              placeholder="they/them"
                              className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="profile-about"
                              className="block text-xs font-medium text-white/70"
                            >
                              About Me
                            </label>
                            <div className="relative">
                              <textarea
                                id="profile-about"
                                rows={4}
                                maxLength={280}
                                value={draft.aboutMe}
                                onChange={(e) =>
                                  setDraft({ ...draft, aboutMe: e.target.value })
                                }
                                placeholder="Write a short bio or paste a Spotify link..."
                                className="w-full p-3 pb-7 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors resize-none"
                              />
                              <span className="absolute right-3 bottom-2 text-[11px] text-white/40 tabular-nums">
                                {280 - draft.aboutMe.length}
                              </span>
                            </div>
                          </div>
                        </section>

                        {/* Presence Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-4">
                          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                            Presence
                          </h2>

                          <div className="grid grid-cols-2 gap-2">
                            {USER_STATUS_OPTIONS.map((opt) => {
                              const selected = normalizeUserStatus(draft.status) === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setDraft({ ...draft, status: opt.id })}
                                  className={`min-h-[44px] px-3.5 py-2.5 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-white/[0.11] border-white/45 text-white'
                                      : 'bg-white/[0.02] border-white/[0.08] text-white/70 hover:text-white hover:border-white/25'
                                  }`}
                                >
                                  <PresenceDot
                                    status={opt.id === 'invisible' ? 'offline' : opt.id}
                                    size="sm"
                                    ringColor="#111111"
                                  />
                                  <span className="text-xs font-medium truncate">
                                    {opt.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="profile-custom-status"
                              className="block text-xs font-medium text-white/70"
                            >
                              Custom Status
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                maxLength={8}
                                value={draft.customStatusEmoji ?? ''}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    customStatusEmoji: e.target.value || null,
                                  })
                                }
                                aria-label="Custom status emoji"
                                placeholder="😊"
                                className="w-12 h-11 sm:h-10 px-2 rounded-lg discord-glass-input text-center text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/45"
                              />
                              <input
                                id="profile-custom-status"
                                type="text"
                                maxLength={80}
                                value={draft.customStatusText ?? ''}
                                onChange={(e) =>
                                  setDraft({ ...draft, customStatusText: e.target.value })
                                }
                                placeholder="Set a status..."
                                className="flex-1 min-w-0 h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                              />
                              {(draft.customStatusText || draft.customStatusEmoji) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      customStatusText: '',
                                      customStatusEmoji: null,
                                    })
                                  }
                                  aria-label="Clear custom status"
                                  className="h-11 sm:h-10 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-white/75 hover:text-white cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                        </section>
                      </div>
                    )}

                    {profileSectionTab === 'appearance' && (
                      <div className="space-y-5">
                        {/* Media Card */}
                        <section className="space-y-2.5">
                          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                            Media
                          </h2>

                          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] divide-y divide-white/[0.07]">
                            {/* Avatar Row */}
                            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                              <div className="flex items-center gap-3">
                                <AvatarMedia
                                  avatarUrl={draft.avatarUrl}
                                  avatarColor={draft.avatarColor}
                                  avatarCrop={draft.avatarCrop}
                                  sizeClass="w-11 h-11 sm:w-10 sm:h-10 shrink-0"
                                  logoClass="w-5 h-5"
                                />
                                <div>
                                  <p className="text-sm font-medium text-white">Avatar</p>
                                  <p className="text-xs text-white/45">PNG, JPG, WEBP, or GIF</p>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => avatarInputRef.current?.click()}
                                  className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                                >
                                  Upload
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setProfileImageSearchKind('avatar')}
                                  className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <Globe className="w-3.5 h-3.5 text-white/65" />
                                  <span>Search</span>
                                </button>
                                {draft.avatarUrl && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMediaImmediate('avatar')}
                                    className="h-9 sm:h-8 px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Banner Row */}
                            <div className="p-4 space-y-3.5">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                                <div className="flex items-center gap-3">
                                  <div
                                    className="w-14 h-10 rounded-md border border-white/12 overflow-hidden shrink-0"
                                    style={{
                                      backgroundColor: draft.bannerColor || '#1f2937',
                                      backgroundImage: draft.bannerUrl
                                        ? `url("${draft.bannerUrl}")`
                                        : undefined,
                                      backgroundSize: 'cover',
                                      backgroundPosition: 'center',
                                    }}
                                  />
                                  <div>
                                    <p className="text-sm font-medium text-white">Banner</p>
                                    <p className="text-xs text-white/45">Image or solid color</p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => bannerInputRef.current?.click()}
                                    className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                                  >
                                    Upload
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setProfileImageSearchKind('banner')}
                                    className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <Globe className="w-3.5 h-3.5 text-white/65" />
                                    <span>Search</span>
                                  </button>
                                  {draft.bannerUrl && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveMediaImmediate('banner')}
                                      className="h-9 sm:h-8 px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap pt-0.5">
                                {AVATAR_COLORS.map((color) => {
                                  const active = draft.bannerColor === color && !draft.bannerUrl;
                                  return (
                                    <button
                                      key={color}
                                      type="button"
                                      aria-label={`Select banner color ${color}`}
                                      onClick={() =>
                                        setDraft({
                                          ...draft,
                                          bannerColor: color,
                                          bannerUrl: null,
                                          bannerCrop: { ...DEFAULT_CROP },
                                        })
                                      }
                                      className={`w-7 h-7 sm:w-6 sm:h-6 rounded-md cursor-pointer transition-transform hover:scale-105 ${
                                        active
                                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111111]'
                                          : ''
                                      }`}
                                      style={{ backgroundColor: color }}
                                    />
                                  );
                                })}
                              </div>
                            </div>

                            {/* Backdrop Row */}
                            <div className="p-4 space-y-3.5">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                                <div className="flex items-center gap-3">
                                  <div
                                    className="w-14 h-10 rounded-md border border-white/12 bg-white/[0.04] overflow-hidden shrink-0"
                                    style={
                                      draft.profileBgUrl
                                        ? {
                                            backgroundImage: `url("${draft.profileBgUrl}")`,
                                            backgroundSize: 'cover',
                                            backgroundPosition: 'center',
                                          }
                                        : undefined
                                    }
                                  />
                                  <div>
                                    <p className="text-sm font-medium text-white">Backdrop</p>
                                    <p className="text-xs text-white/45">Full-card background</p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => profileBgInputRef.current?.click()}
                                    className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                                  >
                                    Upload
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setProfileImageSearchKind('profile-bg')}
                                    className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <Globe className="w-3.5 h-3.5 text-white/65" />
                                    <span>Search</span>
                                  </button>
                                  {draft.profileBgUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveMediaImmediate('profile-bg')
                                      }
                                      className="h-9 sm:h-8 px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>

                              {draft.profileBgUrl && (
                                <CustomSlider
                                  label="Backdrop Opacity"
                                  min={15}
                                  max={100}
                                  step={1}
                                  unit="%"
                                  value={Math.round((draft.profileBgOpacity ?? 1) * 100)}
                                  onChange={(pct) =>
                                    setDraft({
                                      ...draft,
                                      profileBgOpacity: Number((pct / 100).toFixed(2)),
                                    })
                                  }
                                />
                              )}
                            </div>
                          </div>
                        </section>

                        {/* Two-Tone Profile Card Theme */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                              Profile Card Theme
                            </h2>
                            {draft.profileTheme && (
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, profileTheme: null })}
                                className="h-7 px-2 text-xs text-white/55 hover:text-white cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {USER_PROFILE_THEME_PRESETS.map((preset) => {
                              const active =
                                draft.profileTheme?.presetId === preset.id ||
                                (draft.profileTheme?.primaryColor.toLowerCase() ===
                                  preset.primaryColor.toLowerCase() &&
                                  draft.profileTheme?.accentColor.toLowerCase() ===
                                    preset.accentColor.toLowerCase());
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  title={preset.name}
                                  aria-label={`Apply ${preset.name} profile theme`}
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      profileTheme: {
                                        primaryColor: preset.primaryColor,
                                        accentColor: preset.accentColor,
                                        presetId: preset.id,
                                      },
                                    })
                                  }
                                  className={`min-h-[38px] sm:min-h-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                                    active
                                      ? 'border-white/60 bg-white/[0.12] text-white'
                                      : 'border-white/10 bg-white/[0.02] text-white/65 hover:border-white/30 hover:text-white'
                                  }`}
                                >
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                                    style={{
                                      background: `linear-gradient(135deg, ${preset.primaryColor} 50%, ${preset.accentColor} 50%)`,
                                    }}
                                  />
                                  <span>{preset.name}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <CustomColorPicker
                              label="Primary"
                              value={draft.profileTheme?.primaryColor ?? '#363969'}
                              onChange={(hex) => {
                                const current: UserProfileTheme = draft.profileTheme ?? {
                                  primaryColor: '#363969',
                                  accentColor: '#7a4b9e',
                                };
                                setDraft({
                                  ...draft,
                                  profileTheme: {
                                    ...current,
                                    primaryColor: hex,
                                    presetId: null,
                                  },
                                });
                              }}
                            />
                            <CustomColorPicker
                              label="Accent"
                              align="right"
                              value={draft.profileTheme?.accentColor ?? '#7a4b9e'}
                              onChange={(hex) => {
                                const current: UserProfileTheme = draft.profileTheme ?? {
                                  primaryColor: '#363969',
                                  accentColor: '#7a4b9e',
                                };
                                setDraft({
                                  ...draft,
                                  profileTheme: {
                                    ...current,
                                    accentColor: hex,
                                    presetId: null,
                                  },
                                });
                              }}
                            />
                          </div>
                        </section>

                        {/* Profile Music Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-white/50 inline-flex items-center gap-1.5">
                              <Music2 className="w-3.5 h-3.5 text-white/70" />
                              <span>Profile Music</span>
                            </span>
                            {draft.profileMusicUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    profileMusicUrl: null,
                                    profileMusicTitle: '',
                                    profileMusicArtist: '',
                                  }))
                                }
                                className="h-7 px-2 text-xs text-white/55 hover:text-white cursor-pointer"
                              >
                                Remove Track
                              </button>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate">
                                {draft.profileMusicTitle?.trim() ||
                                  (draft.profileMusicUrl ? 'Profile Track Ready' : 'No track selected')}
                              </p>
                              <p className="text-xs text-white/45">
                                MP3, WAV, OGG, M4A, or WebM audio (plays on your profile card)
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                ref={musicInputRef}
                                type="file"
                                accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm"
                                className="hidden"
                                onChange={(e) => {
                                  void handlePickProfileMusic(e.target.files?.[0]);
                                  e.currentTarget.value = '';
                                }}
                              />
                              <button
                                type="button"
                                disabled={musicUploading}
                                onClick={() => musicInputRef.current?.click()}
                                className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>
                                  {musicUploading
                                    ? `Uploading ${musicUploadProgress}%`
                                    : 'Upload Audio'}
                                </span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="profile-music-url"
                              className="block text-[11px] text-white/55"
                            >
                              Direct Audio URL
                            </label>
                            <input
                              id="profile-music-url"
                              type="url"
                              value={draft.profileMusicUrl ?? ''}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  profileMusicUrl: e.target.value.trim() || null,
                                }))
                              }
                              placeholder="https://.../track.mp3"
                              className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="space-y-1.5">
                              <label
                                htmlFor="profile-music-title"
                                className="block text-[11px] text-white/55"
                              >
                                Track Title
                              </label>
                              <input
                                id="profile-music-title"
                                type="text"
                                maxLength={60}
                                value={draft.profileMusicTitle ?? ''}
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    profileMusicTitle: e.target.value,
                                  }))
                                }
                                placeholder="Song title"
                                className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label
                                htmlFor="profile-music-artist"
                                className="block text-[11px] text-white/55"
                              >
                                Artist
                              </label>
                              <input
                                id="profile-music-artist"
                                type="text"
                                maxLength={60}
                                value={draft.profileMusicArtist ?? ''}
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    profileMusicArtist: e.target.value,
                                  }))
                                }
                                placeholder="Artist name"
                                className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-1">
                            <CustomSlider
                              label="Default Volume"
                              min={0}
                              max={100}
                              unit="%"
                              value={Math.round((draft.profileMusicVolume ?? 0.6) * 100)}
                              onChange={(pct) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  profileMusicVolume: Number((pct / 100).toFixed(2)),
                                }))
                              }
                            />

                            <div className="flex items-center justify-between gap-2 sm:pt-4">
                              <span className="text-xs text-white/75">
                                Autoplay on Profile Open
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    profileMusicAutoplay: !prev.profileMusicAutoplay,
                                  }))
                                }
                                className={`h-9 sm:h-8 px-3.5 sm:px-3 rounded-lg sm:rounded-md text-xs font-semibold cursor-pointer ${
                                  draft.profileMusicAutoplay
                                    ? 'bg-white text-black'
                                    : 'bg-white/10 text-white/60 hover:text-white'
                                }`}
                              >
                                {draft.profileMusicAutoplay ? 'On' : 'Off'}
                              </button>
                            </div>
                          </div>
                        </section>
                      </div>
                    )}

                    {profileSectionTab === 'extras' && (
                      <div className="space-y-5">
                        {/* Guild Tag Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                              Guild Tag
                            </h2>
                            {draft.equippedGuildTagServerId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    equippedGuildTagServerId: null,
                                  }))
                                }
                                className="text-xs text-white/55 hover:text-white cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>

                          {availableGuildTagServers.length === 0 ? (
                            <p className="text-xs text-white/40">
                              No servers with an active guild tag yet.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    equippedGuildTagServerId: null,
                                  }))
                                }
                                className={`min-h-[42px] px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  !draft.equippedGuildTagServerId
                                    ? 'bg-white/[0.11] border-white/45 text-white'
                                    : 'bg-white/[0.02] border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.05]'
                                }`}
                              >
                                <span>None</span>
                                {!draft.equippedGuildTagServerId && (
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                )}
                              </button>
                              {availableGuildTagServers.map((srv) => {
                                const selected = draft.equippedGuildTagServerId === srv.id;
                                const gt = srv.guildTag!;
                                return (
                                  <button
                                    key={srv.id}
                                    type="button"
                                    onClick={() =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        equippedGuildTagServerId: srv.id,
                                      }))
                                    }
                                    className={`min-h-[42px] px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-white/[0.11] border-white/45 text-white'
                                        : 'bg-white/[0.02] border-white/[0.08] text-white/80 hover:text-white hover:bg-white/[0.05]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex items-center gap-2">
                                      <GuildTagInline
                                        guildTag={{
                                          serverId: srv.id,
                                          serverName: srv.name,
                                          tag: gt.tag,
                                          iconUrl: gt.iconUrl,
                                        }}
                                        compact
                                      />
                                      <span className="text-xs font-medium truncate">
                                        {srv.name}
                                      </span>
                                    </div>
                                    {selected && (
                                      <Check className="w-3.5 h-3.5 text-white shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </section>

                        {/* Badges Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                              Badges
                            </h2>
                            <span className="text-xs text-white/45 tabular-nums">
                              {(draft.equippedBadgeIds ?? []).length} /{' '}
                              {MAX_EQUIPPED_BADGES}
                            </span>
                          </div>
                          {assignedBadges.length === 0 ? (
                            <p className="text-xs text-white/40">
                              No badges unlocked yet.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {assignedBadges.map((badge) => {
                                const currentIds = draft.equippedBadgeIds ?? [];
                                const isEquipped = currentIds.includes(badge.id);
                                const atLimit =
                                  !isEquipped &&
                                  currentIds.length >= MAX_EQUIPPED_BADGES;

                                return (
                                  <button
                                    key={badge.id}
                                    type="button"
                                    disabled={atLimit}
                                    title={
                                      atLimit
                                        ? `Maximum of ${MAX_EQUIPPED_BADGES} badges`
                                        : isEquipped
                                          ? `Unequip ${badge.name}`
                                          : `Equip ${badge.name}`
                                    }
                                    onClick={() =>
                                      setDraft((prev) => {
                                        const ids = prev.equippedBadgeIds ?? [];
                                        if (ids.includes(badge.id)) {
                                          return {
                                            ...prev,
                                            equippedBadgeIds: ids.filter(
                                              (id) => id !== badge.id,
                                            ),
                                          };
                                        }
                                        if (ids.length >= MAX_EQUIPPED_BADGES) {
                                          return prev;
                                        }
                                        return {
                                          ...prev,
                                          equippedBadgeIds: [...ids, badge.id],
                                        };
                                      })
                                    }
                                    className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                                      atLimit
                                        ? 'opacity-40 cursor-not-allowed border-white/10 bg-white/[0.02] text-white/50'
                                        : isEquipped
                                          ? 'cursor-pointer border-white/60 bg-white/[0.14] text-white'
                                          : 'cursor-pointer border-white/10 bg-white/[0.02] text-white/75 hover:border-white/30 hover:text-white'
                                    }`}
                                  >
                                    <img
                                      src={badge.imageUrl}
                                      alt={badge.name}
                                      referrerPolicy="no-referrer"
                                      className="w-4 h-4 object-contain"
                                    />
                                    <span>{badge.name}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </section>

                        {/* Links & Widgets Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
                          <ProfileLinksAndWidgetsEditor
                            links={draft.profileLinks ?? []}
                            widgets={draft.profileWidgets ?? []}
                            onChangeLinks={(nextLinks) =>
                              setDraft((prev) => ({ ...prev, profileLinks: nextLinks }))
                            }
                            onChangeWidgets={(nextWidgets) =>
                              setDraft((prev) => ({ ...prev, profileWidgets: nextWidgets }))
                            }
                          />
                        </section>

                        {/* Gallery Card */}
                        <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
                          <ProfileGalleryEditor
                            gallery={draft.profileGallery ?? []}
                            onChange={(nextGallery) =>
                              setDraft((prev) => ({ ...prev, profileGallery: nextGallery }))
                            }
                          />
                        </section>
                      </div>
                    )}
                    </motion.div>
                  </AnimatePresence>

                  {/* Sticky Desktop Profile Preview */}
                  {profileSectionTab !== 'layout' && profileSectionTab !== 'themes' && (
                    <div className="hidden lg:block space-y-2 lg:sticky lg:top-8 w-full max-w-[300px]">
                      <p className="text-xs font-medium text-white/50">Preview</p>
                      <ProfileCard
                        profile={draft}
                        globalBadges={globalBadges}
                        globalRanks={resolvedGlobalRanks}
                        guildTag={previewGuildTag}
                        disableMusicAutoplay
                        effectiveStatus={(() => {
                          const normalized = normalizeUserStatus(draft.status);
                          return normalized === 'invisible' ? 'offline' : normalized;
                        })()}
                        customStatusText={draft.customStatusText}
                        customStatusEmoji={draft.customStatusEmoji}
                        interactiveMedia
                        onClickBanner={() => bannerInputRef.current?.click()}
                        onClickAvatar={() => avatarInputRef.current?.click()}
                        onClickProfileBg={() => profileBgInputRef.current?.click()}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === 'notifications' && (
              <NotificationsSettingsTab servers={servers} />
            )}

            {activeTab === 'privacy' && (() => {
              const currentPrivacy = normalizePrivacySettings(
                draft.privacy ?? DEFAULT_PRIVACY_SETTINGS,
              );
              const blockedProfiles = Array.from(privacySocial.blockedIds)
                .map((id) => privacyUsers.find((u) => u.id === id))
                .filter((u): u is UserProfile => Boolean(u));

              const dmOptions: Array<{
                value: DmPrivacyLevel;
                title: string;
                desc: string;
              }> = [
                {
                  value: 'everyone',
                  title: 'Everyone',
                  desc: 'Anyone on Talky can send you direct messages.',
                },
                {
                  value: 'mutual_servers',
                  title: 'Friends & Shared Servers',
                  desc: 'Only friends or members who share a community server with you (excludes Talky HQ).',
                },
                {
                  value: 'friends',
                  title: 'Friends Only',
                  desc: 'Only people on your friends list can message you.',
                },
                {
                  value: 'nobody',
                  title: 'Nobody',
                  desc: 'Turn off incoming direct messages from everyone.',
                },
              ];

              const friendOptions: Array<{
                value: FriendRequestPrivacyLevel;
                title: string;
                desc: string;
              }> = [
                {
                  value: 'everyone',
                  title: 'Everyone',
                  desc: 'Anyone on Talky can send you a friend request.',
                },
                {
                  value: 'mutual_servers',
                  title: 'Shared Servers Only',
                  desc: 'Only members who share a community server with you (excludes Talky HQ).',
                },
                {
                  value: 'nobody',
                  title: 'Nobody',
                  desc: 'Do not allow anyone to send you friend requests.',
                },
              ];

              const statusOptions: Array<{
                value: StatusPrivacyLevel;
                title: string;
                desc: string;
              }> = [
                {
                  value: 'everyone',
                  title: 'Everyone',
                  desc: 'Show your online presence and custom status to everyone.',
                },
                {
                  value: 'friends',
                  title: 'Friends Only',
                  desc: 'Only friends can see when you are active and view your custom status.',
                },
                {
                  value: 'nobody',
                  title: 'Nobody',
                  desc: 'Appear offline to everyone and hide your custom status.',
                },
              ];

              return (
                <div className="space-y-7 max-w-[680px]">
                  <div className="border-b border-white/10 pb-4">
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white flex items-center gap-2"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      <Shield className="w-4 h-4 text-white/85" />
                      <span>Privacy &amp; Safety</span>
                    </h1>
                    <p className="mt-1 text-xs text-white/55">
                      Control who can direct message you, send friend requests, or view your online status.
                    </p>
                  </div>

                  {/* Direct Messages */}
                  <section className="space-y-2.5">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-white/75">
                        Who Can Send You Direct Messages
                      </h2>
                      <p className="text-[11px] text-white/45 mt-0.5">
                        Blocked users can never message you regardless of this setting.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {dmOptions.map((opt) => {
                        const selected = currentPrivacy.whoCanDm === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                privacy: {
                                  ...normalizePrivacySettings(prev.privacy),
                                  whoCanDm: opt.value,
                                },
                              }))
                            }
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-white/[0.12] border-white/45 text-white'
                                : 'bg-black/30 border-white/10 text-white/75 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{opt.title}</p>
                              <p className="text-xs text-white/50 mt-0.5">{opt.desc}</p>
                            </div>
                            <span
                              className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                                selected
                                  ? 'border-white bg-white'
                                  : 'border-white/30 bg-transparent'
                              }`}
                            >
                              {selected && <span className="w-1.5 h-1.5 rounded-full bg-black" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Friend Requests */}
                  <section className="border-t border-white/10 pt-5 space-y-2.5">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-white/75">
                        Who Can Send You Friend Requests
                      </h2>
                    </div>
                    <div className="space-y-1.5">
                      {friendOptions.map((opt) => {
                        const selected = currentPrivacy.whoCanAddFriend === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                privacy: {
                                  ...normalizePrivacySettings(prev.privacy),
                                  whoCanAddFriend: opt.value,
                                },
                              }))
                            }
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-white/[0.12] border-white/45 text-white'
                                : 'bg-black/30 border-white/10 text-white/75 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{opt.title}</p>
                              <p className="text-xs text-white/50 mt-0.5">{opt.desc}</p>
                            </div>
                            <span
                              className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                                selected
                                  ? 'border-white bg-white'
                                  : 'border-white/30 bg-transparent'
                              }`}
                            >
                              {selected && <span className="w-1.5 h-1.5 rounded-full bg-black" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Online & Custom Status Visibility */}
                  <section className="border-t border-white/10 pt-5 space-y-2.5">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-white/75">
                        Who Can See Your Online &amp; Custom Status
                      </h2>
                    </div>
                    <div className="space-y-1.5">
                      {statusOptions.map((opt) => {
                        const selected = currentPrivacy.whoCanSeeStatus === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                privacy: {
                                  ...normalizePrivacySettings(prev.privacy),
                                  whoCanSeeStatus: opt.value,
                                },
                              }))
                            }
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-white/[0.12] border-white/45 text-white'
                                : 'bg-black/30 border-white/10 text-white/75 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{opt.title}</p>
                              <p className="text-xs text-white/50 mt-0.5">{opt.desc}</p>
                            </div>
                            <span
                              className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                                selected
                                  ? 'border-white bg-white'
                                  : 'border-white/30 bg-transparent'
                              }`}
                            >
                              {selected && <span className="w-1.5 h-1.5 rounded-full bg-black" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Blocked Accounts */}
                  <section className="border-t border-white/10 pt-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                          <Ban className="w-3.5 h-3.5" />
                          <span>Blocked Accounts</span>
                        </h2>
                        <p className="text-[11px] text-white/45 mt-0.5">
                          Manage accounts you have blocked. Unblocking takes effect immediately.
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-white/50 tabular-nums">
                        {blockedProfiles.length} Blocked
                      </span>
                    </div>

                    {blockedProfiles.length === 0 ? (
                      <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 text-xs text-white/45">
                        You have not blocked anyone.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {blockedProfiles.map((bp) => (
                          <div
                            key={bp.id}
                            className="mac-glass-subtle rounded-xl border border-white/12 px-3.5 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AvatarMedia
                                avatarUrl={bp.avatarUrl}
                                avatarColor={bp.avatarColor}
                                avatarCrop={bp.avatarCrop}
                                sizeClass="w-8 h-8 shrink-0"
                                logoClass="w-5 h-5"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-white truncate">
                                  {bp.displayName || bp.username}
                                </p>
                                <p className="text-xs text-white/45 truncate">
                                  @{bp.username}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={unblockingId === bp.id}
                              onClick={async () => {
                                setUnblockingId(bp.id);
                                await unblockUser(user, bp.id);
                                setUnblockingId(null);
                              }}
                              className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white text-xs font-semibold text-white hover:text-black border border-white/15 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {unblockingId === bp.id ? 'Unblocking...' : 'Unblock'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              );
            })()}

            {activeTab === 'switch-accounts' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white flex items-center gap-2"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      <ArrowLeftRight className="w-4 h-4 text-white/85" />
                      <span>Switch Accounts</span>
                    </h1>
                    <p className="mt-1 text-xs text-white/55">
                      Log into multiple accounts and switch between them instantaneously.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddAccountOpen(true)}
                    className="mac-glass-button glass-sheen-layer h-10 sm:h-9 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add Account</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {savedAccounts.map((acc) => {
                    const isActive = acc.id === user.id;
                    const deco = getAvatarDecorationById(acc.avatarDecorationId);
                    const decoAsset = deco?.items?.[0]?.asset ?? null;

                    return (
                      <div
                        key={acc.id}
                        className={`mac-glass-subtle rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                          isActive
                            ? 'border-white/50 bg-white/[0.11]'
                            : 'border-white/12 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="relative shrink-0">
                            <AvatarMedia
                              avatarUrl={acc.avatarUrl}
                              avatarColor={acc.avatarColor}
                              avatarCrop={acc.avatarCrop}
                              sizeClass="w-11 h-11"
                              logoClass="w-8 h-8"
                              decorationAsset={decoAsset}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-white truncate">
                                {acc.displayName || acc.username}
                              </span>
                              {isActive && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white text-black text-[10px] font-bold uppercase tracking-wider">
                                  <Check className="w-2.5 h-2.5" />
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-white/55 truncate">
                              @{acc.username}
                              {acc.email ? ` · ${acc.email}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!isActive && onSwitchAccount && (
                            <button
                              type="button"
                              onClick={() => onSwitchAccount(acc.id)}
                              className="mac-glass-button glass-sheen-layer h-10 sm:h-8 px-4 sm:px-3.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                            >
                              Switch
                            </button>
                          )}
                          {onRemoveAccount && (
                            <button
                              type="button"
                              onClick={() => onRemoveAccount(acc.id)}
                              title={isActive ? 'Log out of this account' : 'Remove account'}
                              aria-label={`Log out ${acc.username}`}
                              className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                            >
                              <LogOut className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'avatar-decorations' && (
              <div className="flex flex-col items-center">
                <h1
                  className="text-[20px] font-bold tracking-tight text-white mb-3 text-center"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Avatar Decorations
                </h1>

                <div className="mb-6 flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-xl bg-black/40 border border-white/12 max-w-full">
                  <button
                    type="button"
                    onClick={() => switchVitroFilter('all')}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                      vitroFilter === 'all'
                        ? 'bg-white/[0.15] text-white'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    All ({AVATAR_DECORATIONS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => switchVitroFilter('christmas')}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                      vitroFilter === 'christmas'
                        ? 'bg-white/[0.16] border border-white/40 text-white'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Snowflake className="w-3.5 h-3.5 text-white/85" />
                    <span>Christmas &amp; Winter</span>
                  </button>
                </div>

                <div className="w-full max-w-[300px]">
                  <ProfileCard
                    profile={draft}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    disableMusicAutoplay
                    decorationIdOverride={previewedDeco.sku_id}
                  />
                </div>

                <div className="mt-5 text-center space-y-0.5">
                  <p className="text-sm font-semibold text-white">{previewedDeco.name}</p>
                  <p className="text-xs text-white/50 tabular-nums">
                    {previewedDeco.category_name} · {safeDecoIdx + 1} /{' '}
                    {visibleDecorations.length}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous avatar decoration"
                    onClick={() =>
                      setPreviewDecoIndex((idx) =>
                        idx <= 0 ? visibleDecorations.length - 1 : idx - 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        avatarDecorationId: previewedDeco.sku_id,
                      }))
                    }
                    className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      isDecoSelected
                        ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'mac-glass-button glass-sheen-layer text-white'
                    }`}
                  >
                    {isDecoSelected ? 'Selected' : 'Select'}
                  </button>

                  <button
                    type="button"
                    aria-label="Next avatar decoration"
                    onClick={() =>
                      setPreviewDecoIndex((idx) =>
                        idx >= visibleDecorations.length - 1 ? 0 : idx + 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {draft.avatarDecorationId && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        avatarDecorationId: null,
                      }))
                    }
                    className="mt-3 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                  >
                    Remove equipped decoration
                  </button>
                )}

                {/* Avatar Decorations Grid: Name on top, Preview underneath (animates only on hover) */}
                <div className="w-full mt-8 pt-6 border-t border-white/10">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                    {visibleDecorations.slice(0, decoRenderLimit).map((deco, idx) => {
                      const isHovered = hoveredSku === deco.sku_id;
                      const isEquipped = draft.avatarDecorationId === deco.sku_id;
                      const isPreviewed = safeDecoIdx === idx;
                      const asset = deco.items[0]?.asset ?? null;

                      return (
                        <button
                          key={deco.sku_id}
                          type="button"
                          onMouseEnter={() => setHoveredSku(deco.sku_id)}
                          onMouseLeave={() =>
                            setHoveredSku((curr) => (curr === deco.sku_id ? null : curr))
                          }
                          onFocus={() => setHoveredSku(deco.sku_id)}
                          onBlur={() =>
                            setHoveredSku((curr) => (curr === deco.sku_id ? null : curr))
                          }
                          onClick={() => {
                            setPreviewDecoIndex(idx);
                            setDraft((prev) => ({
                              ...prev,
                              avatarDecorationId: deco.sku_id,
                            }));
                          }}
                          className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col items-center gap-2.5 transition-colors cursor-pointer ${
                            isEquipped
                              ? 'border-white/75 bg-white/[0.11]'
                              : isPreviewed
                                ? 'border-white/40 bg-white/[0.06]'
                                : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <span className="w-full text-xs font-semibold text-white text-center truncate px-1">
                            {deco.name}
                          </span>

                          <div className="w-full aspect-square rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-3">
                            <AvatarMedia
                              avatarUrl={draft.avatarUrl}
                              avatarColor={draft.avatarColor}
                              avatarCrop={draft.avatarCrop}
                              sizeClass="w-20 h-20"
                              logoClass="w-12 h-12"
                              decorationAsset={asset}
                              decorationAnimate={isHovered}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {decoRenderLimit < visibleDecorations.length && (
                    <div ref={decoLoadMoreRef} className="pt-4 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setDecoRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE)}
                        className="mac-glass-subtle px-4 py-2 rounded-lg text-xs font-semibold text-white/80 hover:text-white cursor-pointer tabular-nums"
                      >
                        Load more ({visibleDecorations.length - decoRenderLimit} left)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'profile-effects' && (
              <div className="flex flex-col items-center">
                <h1
                  className="text-[20px] font-bold tracking-tight text-white mb-1 text-center"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Profile Effects
                </h1>
                <p className="text-xs text-white/50 mb-5 text-center tabular-nums">
                  {PROFILE_EFFECTS.length} Vitro Collectibles available
                </p>

                <div className="w-full max-w-[300px]">
                  <ProfileCard
                    profile={draft}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    disableMusicAutoplay
                    effectIdOverride={previewedEffect.sku_id}
                  />
                </div>

                <div className="mt-5 text-center space-y-0.5">
                  <p className="text-sm font-semibold text-white">{previewedEffect.name}</p>
                  <p className="text-xs text-white/50 tabular-nums">
                    {previewedEffect.category_name} ·{' '}
                    {visibleEffects.length > 0 ? safeEffectIdx + 1 : 0} /{' '}
                    {visibleEffects.length}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous profile effect"
                    disabled={visibleEffects.length === 0}
                    onClick={() =>
                      setPreviewEffectIndex((idx) =>
                        idx <= 0 ? Math.max(0, visibleEffects.length - 1) : idx - 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    disabled={visibleEffects.length === 0}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        profileEffectId: previewedEffect.sku_id,
                      }))
                    }
                    className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                      isEffectSelected
                        ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'mac-glass-button glass-sheen-layer text-white'
                    }`}
                  >
                    {isEffectSelected ? 'Selected' : 'Select'}
                  </button>

                  <button
                    type="button"
                    aria-label="Next profile effect"
                    disabled={visibleEffects.length === 0}
                    onClick={() =>
                      setPreviewEffectIndex((idx) =>
                        idx >= visibleEffects.length - 1 ? 0 : idx + 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {draft.profileEffectId && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        profileEffectId: null,
                      }))
                    }
                    className="mt-3 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                  >
                    Remove equipped effect
                  </button>
                )}

                {/* Filter + Profile Effects Grid */}
                <div className="w-full mt-8 pt-6 border-t border-white/10 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={effectSearchQuery}
                        onChange={(e) => {
                          setEffectSearchQuery(e.target.value);
                          setPreviewEffectIndex(0);
                        }}
                        placeholder={`Search ${PROFILE_EFFECTS.length} profile effects...`}
                        className="w-full h-11 sm:h-9 pl-8 pr-8 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                      />
                      {effectSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setEffectSearchQuery('');
                            setPreviewEffectIndex(0);
                          }}
                          aria-label="Clear effect search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <select
                      value={effectCategoryFilter}
                      onChange={(e) => {
                        setEffectCategoryFilter(e.target.value);
                        setPreviewEffectIndex(0);
                      }}
                      aria-label="Filter profile effects by category"
                      className="h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/40 sm:w-52 cursor-pointer"
                    >
                      <option value="all" className="bg-[#111214] text-white">
                        All Categories ({PROFILE_EFFECTS.length})
                      </option>
                      {effectCategories.map((cat) => (
                        <option key={cat} value={cat} className="bg-[#111214] text-white">
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {visibleEffects.length === 0 ? (
                    <div className="py-10 text-center space-y-2 rounded-xl border border-white/10 bg-white/[0.02]">
                      <p className="text-sm font-medium text-white/75">
                        No profile effects match your filter
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEffectSearchQuery('');
                          setEffectCategoryFilter('all');
                          setPreviewEffectIndex(0);
                        }}
                        className="text-xs font-semibold text-white/60 hover:text-white underline cursor-pointer"
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                        {visibleEffects.slice(0, effectRenderLimit).map((effect, idx) => {
                          const isHovered = hoveredSku === effect.sku_id;
                          const isEquipped = draft.profileEffectId === effect.sku_id;
                          const isPreviewed = safeEffectIdx === idx;
                          const staticSrc =
                            effect.items[0]?.reducedMotionSrc ||
                            effect.items[0]?.thumbnailPreviewSrc ||
                            '';

                          return (
                            <button
                              key={effect.sku_id}
                              type="button"
                              onMouseEnter={() => setHoveredSku(effect.sku_id)}
                              onMouseLeave={() =>
                                setHoveredSku((curr) => (curr === effect.sku_id ? null : curr))
                              }
                              onFocus={() => setHoveredSku(effect.sku_id)}
                              onBlur={() =>
                                setHoveredSku((curr) => (curr === effect.sku_id ? null : curr))
                              }
                              onClick={() => {
                                setPreviewEffectIndex(idx);
                                setDraft((prev) => ({
                                  ...prev,
                                  profileEffectId: effect.sku_id,
                                }));
                              }}
                              className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                isEquipped
                                  ? 'border-white/75 bg-white/[0.11]'
                                  : isPreviewed
                                    ? 'border-white/40 bg-white/[0.06]'
                                    : 'border-white/10 hover:border-white/30'
                              }`}
                            >
                              <span className="w-full text-xs font-semibold text-white text-center truncate px-1">
                                {effect.name}
                              </span>

                              <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/55 border border-white/10">
                                {!isHovered && staticSrc && (
                                  <img
                                    src={staticSrc}
                                    alt={effect.name}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    draggable={false}
                                    className="w-full h-full object-cover object-top pointer-events-none"
                                  />
                                )}
                                {isHovered && <ProfileEffectOverlay effect={effect} />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      {effectRenderLimit < visibleEffects.length && (
                        <div ref={effectLoadMoreRef} className="pt-4 flex justify-center">
                          <button
                            type="button"
                            onClick={() => setEffectRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE)}
                            className="mac-glass-subtle px-4 py-2 rounded-lg text-xs font-semibold text-white/80 hover:text-white cursor-pointer tabular-nums"
                          >
                            Load more ({visibleEffects.length - effectRenderLimit} left)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'nameplates' && (() => {
              const previewDeco = getAvatarDecorationById(draft.avatarDecorationId);
              const previewDecoAsset = previewDeco?.items?.[0]?.asset ?? null;
              const previewNamePres = buildUserNamePresentation(draft.nameStyle, {
                compact: true,
              });
              const placeholderRows = ['Alex', 'Sam', 'Jordan', 'Taylor'];

              return (
                <div className="flex flex-col items-center">
                  <h1
                    className="text-[20px] font-bold tracking-tight text-white mb-1 text-center"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Nameplates
                  </h1>
                  <p className="text-xs text-white/50 mb-5 text-center tabular-nums">
                    {NAMEPLATES.length} animated member row backdrops
                  </p>

                  {/* Live Member-List Nameplate Preview */}
                  <div className="w-full max-w-[340px] rounded-2xl bg-[#111214]/90 border border-white/12 p-2.5 space-y-1 shadow-xl">
                    {placeholderRows.slice(0, 2).map((label) => (
                      <div
                        key={label}
                        aria-hidden="true"
                        className="px-2.5 py-1.5 rounded-lg flex items-center gap-2.5 opacity-35"
                      >
                        <div className="w-8 h-8 rounded-full bg-white/15 shrink-0" />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="h-2.5 w-20 rounded bg-white/25" />
                          <div className="h-2 w-12 rounded bg-white/12" />
                        </div>
                      </div>
                    ))}

                    <div className="relative overflow-visible rounded-lg px-2.5 py-1.5 flex items-center gap-2.5 bg-white/[0.08] border border-white/15">
                      <NameplateBackdrop
                        nameplate={previewedNameplate}
                        animate
                        roundedClass="rounded-lg"
                      />
                      <div className="relative z-10 shrink-0 overflow-visible">
                        <AvatarMedia
                          avatarUrl={draft.avatarUrl}
                          avatarColor={draft.avatarColor}
                          avatarCrop={draft.avatarCrop}
                          sizeClass="w-8 h-8"
                          logoClass="w-6 h-6"
                          decorationAsset={previewDecoAsset}
                          decorationAnimate
                        />
                        <PresenceDot
                          status={previewEffectiveStatus}
                          size="sm"
                          ringColor="#111214"
                          className="absolute -bottom-0.5 -right-0.5 z-30"
                        />
                      </div>
                      <div className="relative z-10 min-w-0 flex-1">
                        <span
                          className={`block text-sm font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] truncate min-w-0 ${previewNamePres.className}`}
                          style={previewNamePres.style}
                        >
                          {draft.displayName || draft.username}
                        </span>
                      </div>
                    </div>

                    {placeholderRows.slice(2, 4).map((label) => (
                      <div
                        key={label}
                        aria-hidden="true"
                        className="px-2.5 py-1.5 rounded-lg flex items-center gap-2.5 opacity-35"
                      >
                        <div className="w-8 h-8 rounded-full bg-white/15 shrink-0" />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="h-2.5 w-24 rounded bg-white/25" />
                          <div className="h-2 w-14 rounded bg-white/12" />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 text-center space-y-0.5">
                    <p className="text-sm font-semibold text-white">
                      {previewedNameplate.name}
                    </p>
                    <p className="text-xs text-white/50 tabular-nums">
                      {previewedNameplate.category_name} ·{' '}
                      {visibleNameplates.length > 0 ? safeNameplateIdx + 1 : 0} /{' '}
                      {visibleNameplates.length}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      aria-label="Previous nameplate"
                      disabled={visibleNameplates.length === 0}
                      onClick={() =>
                        setPreviewNameplateIndex((idx) =>
                          idx <= 0 ? Math.max(0, visibleNameplates.length - 1) : idx - 1,
                        )
                      }
                      className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      disabled={visibleNameplates.length === 0}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          nameplateId: previewedNameplate.sku_id,
                        }))
                      }
                      className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                        isNameplateSelected
                          ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                          : 'mac-glass-button glass-sheen-layer text-white'
                      }`}
                    >
                      {isNameplateSelected ? 'Selected' : 'Select'}
                    </button>

                    <button
                      type="button"
                      aria-label="Next nameplate"
                      disabled={visibleNameplates.length === 0}
                      onClick={() =>
                        setPreviewNameplateIndex((idx) =>
                          idx >= visibleNameplates.length - 1 ? 0 : idx + 1,
                        )
                      }
                      className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  {draft.nameplateId && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          nameplateId: null,
                        }))
                      }
                      className="mt-3 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                    >
                      Remove equipped nameplate
                    </button>
                  )}

                  {/* Filter + Nameplates Grid */}
                  <div className="w-full mt-8 pt-6 border-t border-white/10 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={nameplateSearchQuery}
                          onChange={(e) => {
                            setNameplateSearchQuery(e.target.value);
                            setPreviewNameplateIndex(0);
                          }}
                          placeholder={`Search ${NAMEPLATES.length} nameplates...`}
                          className="w-full h-11 sm:h-9 pl-8 pr-8 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                        />
                        {nameplateSearchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setNameplateSearchQuery('');
                              setPreviewNameplateIndex(0);
                            }}
                            aria-label="Clear nameplate search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <select
                        value={nameplateCategoryFilter}
                        onChange={(e) => {
                          setNameplateCategoryFilter(e.target.value);
                          setPreviewNameplateIndex(0);
                        }}
                        aria-label="Filter nameplates by category"
                        className="h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/40 sm:w-52 cursor-pointer"
                      >
                        <option value="all" className="bg-[#111214] text-white">
                          All Categories ({NAMEPLATES.length})
                        </option>
                        {nameplateCategories.map((cat) => (
                          <option key={cat} value={cat} className="bg-[#111214] text-white">
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    {visibleNameplates.length === 0 ? (
                      <div className="py-10 text-center space-y-2 rounded-xl border border-white/10 bg-white/[0.02]">
                        <p className="text-sm font-medium text-white/75">
                          No nameplates match your filter
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setNameplateSearchQuery('');
                            setNameplateCategoryFilter('all');
                            setPreviewNameplateIndex(0);
                          }}
                          className="text-xs font-semibold text-white/60 hover:text-white underline cursor-pointer"
                        >
                          Clear filters
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {visibleNameplates.slice(0, nameplateRenderLimit).map((np, idx) => {
                            const isHovered = hoveredSku === np.sku_id;
                            const isEquipped = draft.nameplateId === np.sku_id;
                            const isPreviewed = safeNameplateIdx === idx;

                            return (
                              <button
                                key={np.sku_id}
                                type="button"
                                onMouseEnter={() => setHoveredSku(np.sku_id)}
                                onMouseLeave={() =>
                                  setHoveredSku((curr) => (curr === np.sku_id ? null : curr))
                                }
                                onFocus={() => setHoveredSku(np.sku_id)}
                                onBlur={() =>
                                  setHoveredSku((curr) => (curr === np.sku_id ? null : curr))
                                }
                                onClick={() => {
                                  setPreviewNameplateIndex(idx);
                                  setDraft((prev) => ({
                                    ...prev,
                                    nameplateId: np.sku_id,
                                  }));
                                }}
                                className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                  isEquipped
                                    ? 'border-white/75 bg-white/[0.11]'
                                    : isPreviewed
                                      ? 'border-white/40 bg-white/[0.06]'
                                      : 'border-white/10 hover:border-white/30'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 px-0.5">
                                  <span className="text-xs font-semibold text-white truncate">
                                    {np.name}
                                  </span>
                                  <span className="text-[10px] text-white/45 shrink-0 truncate max-w-[110px]">
                                    {np.category_name}
                                  </span>
                                </div>

                                <div className="relative w-full h-12 rounded-lg overflow-hidden bg-black/55 border border-white/10 px-2.5 flex items-center gap-2.5">
                                  <NameplateBackdrop
                                    nameplate={np}
                                    animate={isHovered}
                                    roundedClass="rounded-lg"
                                  />
                                  <div className="relative z-10 shrink-0">
                                    <AvatarMedia
                                      avatarUrl={draft.avatarUrl}
                                      avatarColor={draft.avatarColor}
                                      avatarCrop={draft.avatarCrop}
                                      sizeClass="w-7 h-7"
                                      logoClass="w-5 h-5"
                                    />
                                  </div>
                                  <span
                                    className={`relative z-10 text-xs font-semibold text-white truncate ${previewNamePres.className}`}
                                    style={previewNamePres.style}
                                  >
                                    {draft.displayName || draft.username}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {nameplateRenderLimit < visibleNameplates.length && (
                          <div ref={nameplateLoadMoreRef} className="pt-4 flex justify-center">
                            <button
                              type="button"
                              onClick={() => setNameplateRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE)}
                              className="mac-glass-subtle px-4 py-2 rounded-lg text-xs font-semibold text-white/80 hover:text-white cursor-pointer tabular-nums"
                            >
                              Load more ({visibleNameplates.length - nameplateRenderLimit} left)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {activeTab === 'profile-frames' && (
              <div className="flex flex-col items-center">
                <h1
                  className="text-[20px] font-bold tracking-tight text-white mb-3 text-center"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Profile Frames
                </h1>

                <div className="mb-4 flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-xl bg-black/40 border border-white/12 max-w-full">
                  <button
                    type="button"
                    onClick={() => switchVitroFilter('all')}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                      vitroFilter === 'all'
                        ? 'bg-white/[0.15] text-white'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    All ({PROFILE_FRAMES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => switchVitroFilter('christmas')}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                      vitroFilter === 'christmas'
                        ? 'bg-white/[0.16] border border-white/40 text-white'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Snowflake className="w-3.5 h-3.5 text-white/85" />
                    <span>Christmas &amp; Winter</span>
                  </button>
                </div>

                <div className="w-full max-w-[300px] pt-2">
                  <ProfileCard
                    profile={draft}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    disableMusicAutoplay
                    frameIdOverride={previewedFrame.sku_id}
                  />
                </div>

                <div className="mt-6 text-center space-y-0.5">
                  <p className="text-sm font-semibold text-white">{previewedFrame.name}</p>
                  <p className="text-xs text-white/50 tabular-nums">
                    {previewedFrame.category_name} · {safeFrameIdx + 1} /{' '}
                    {visibleFrames.length}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous profile frame"
                    onClick={() =>
                      setPreviewFrameIndex((idx) =>
                        idx <= 0 ? visibleFrames.length - 1 : idx - 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        profileFrameId: previewedFrame.sku_id,
                      }))
                    }
                    className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      isFrameSelected
                        ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'mac-glass-button glass-sheen-layer text-white'
                    }`}
                  >
                    {isFrameSelected ? 'Selected' : 'Select'}
                  </button>

                  <button
                    type="button"
                    aria-label="Next profile frame"
                    onClick={() =>
                      setPreviewFrameIndex((idx) =>
                        idx >= visibleFrames.length - 1 ? 0 : idx + 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {draft.profileFrameId && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        profileFrameId: null,
                      }))
                    }
                    className="mt-3 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                  >
                    Remove equipped frame
                  </button>
                )}

                {/* Profile Frames Grid: Name on top, Preview underneath (activates on hover) */}
                <div className="w-full mt-8 pt-6 border-t border-white/10">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                    {visibleFrames.map((frame, idx) => {
                      const isHovered = hoveredSku === frame.sku_id;
                      const isEquipped = draft.profileFrameId === frame.sku_id;
                      const isPreviewed = safeFrameIdx === idx;

                      return (
                        <button
                          key={frame.sku_id}
                          type="button"
                          onMouseEnter={() => setHoveredSku(frame.sku_id)}
                          onMouseLeave={() =>
                            setHoveredSku((curr) => (curr === frame.sku_id ? null : curr))
                          }
                          onFocus={() => setHoveredSku(frame.sku_id)}
                          onBlur={() =>
                            setHoveredSku((curr) => (curr === frame.sku_id ? null : curr))
                          }
                          onClick={() => {
                            setPreviewFrameIndex(idx);
                            setDraft((prev) => ({
                              ...prev,
                              profileFrameId: frame.sku_id,
                            }));
                          }}
                          className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                            isEquipped
                              ? 'border-white/75 bg-white/[0.11]'
                              : isPreviewed
                                ? 'border-white/40 bg-white/[0.06]'
                                : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <span className="w-full text-xs font-semibold text-white text-center truncate px-1">
                            {frame.name}
                          </span>

                          <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/55 border border-white/10 flex items-center justify-center p-3 pt-8">
                            <div
                              className={`relative w-[104px] h-[150px] transition-transform duration-200 ${
                                isHovered ? 'scale-105' : 'scale-100'
                              }`}
                            >
                              <ProfileFrameOverlay
                                frame={frame}
                                order="back"
                                targetWidth={104}
                              />
                              <div className="w-full h-full rounded-lg bg-[#111111] border border-white/15 relative z-10 overflow-hidden">
                                <div className="h-8 bg-white/10" />
                                <div className="px-2">
                                  <div className="-mt-3.5 w-7 h-7 rounded-full bg-neutral-700 border-2 border-[#111111]" />
                                  <div className="mt-2 h-2 w-12 rounded bg-white/15" />
                                  <div className="mt-1.5 h-1.5 w-16 rounded bg-white/10" />
                                </div>
                              </div>
                              <ProfileFrameOverlay
                                frame={frame}
                                order="front"
                                targetWidth={104}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'pets' && (() => {
              const previewDeco = getAvatarDecorationById(draft.avatarDecorationId);
              const previewDecoAsset = previewDeco?.items?.[0]?.asset ?? null;
              const previewNamePres = buildUserNamePresentation(draft.nameStyle, {
                compact: true,
              });

              return (
                <div className="flex flex-col items-center">
                  <h1
                    className="text-[20px] font-bold tracking-tight text-white mb-1 text-center"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Pets
                  </h1>
                  <p className="text-xs text-white/50 mb-5 text-center tabular-nums">
                    {availablePets.length} pixel-art companions · shown next to your name in chat &amp; on your profile card
                  </p>

                  {/* Live Profile Card Preview */}
                  <div className="w-full max-w-[300px] pt-1">
                    <ProfileCard
                      profile={draft}
                      globalBadges={globalBadges}
                      globalRanks={resolvedGlobalRanks}
                      disableMusicAutoplay
                      petIdOverride={previewedPet?.sku_id ?? null}
                    />
                  </div>

                  {/* Live Chat Line Preview */}
                  <div className="w-full max-w-[340px] mt-3 rounded-xl bg-[#111214]/90 border border-white/12 px-3 py-2.5 flex items-start gap-2.5 shadow-lg">
                    <div className="shrink-0 pt-0.5">
                      <AvatarMedia
                        avatarUrl={draft.avatarUrl}
                        avatarColor={draft.avatarColor}
                        avatarCrop={draft.avatarCrop}
                        sizeClass="w-8 h-8"
                        logoClass="w-5 h-5"
                        decorationAsset={previewDecoAsset}
                        decorationAnimate
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs font-semibold text-white truncate ${previewNamePres.className}`}
                          style={previewNamePres.style}
                        >
                          {draft.displayName || draft.username}
                        </span>
                        <PetInline pet={previewedPet} size="xs" />
                        <span className="text-[10px] text-white/35">Today at 4:20 PM</span>
                      </div>
                      <p className="text-xs text-white/75 mt-0.5 truncate">
                        hanging out with {previewedPet?.name ?? 'my pet'}!
                      </p>
                    </div>
                  </div>

                  {previewedPet && (
                    <div className="mt-5 text-center space-y-0.5">
                      <p className="text-sm font-semibold text-white">{previewedPet.name}</p>
                      <p className="text-xs text-white/50 tabular-nums">
                        {previewedPet.category_name}
                        {previewedPet.creatorUsername
                          ? ` · by @${previewedPet.creatorUsername}`
                          : ''}
                        {' · '}
                        {visiblePets.length > 0 ? safePetIdx + 1 : 0} / {visiblePets.length}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      aria-label="Previous pet"
                      disabled={visiblePets.length === 0}
                      onClick={() =>
                        setPreviewPetIndex((idx) =>
                          idx <= 0 ? Math.max(0, visiblePets.length - 1) : idx - 1,
                        )
                      }
                      className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      disabled={visiblePets.length === 0 || !previewedPet}
                      onClick={() =>
                        previewedPet &&
                        setDraft((prev) => ({
                          ...prev,
                          petId: previewedPet.sku_id,
                        }))
                      }
                      className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                        isPetSelected
                          ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                          : 'mac-glass-button glass-sheen-layer text-white'
                      }`}
                    >
                      {isPetSelected ? 'Selected' : 'Select'}
                    </button>

                    <button
                      type="button"
                      aria-label="Next pet"
                      disabled={visiblePets.length === 0}
                      onClick={() =>
                        setPreviewPetIndex((idx) =>
                          idx >= visiblePets.length - 1 ? 0 : idx + 1,
                        )
                      }
                      className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
                    {draft.petId && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            petId: null,
                          }))
                        }
                        className="text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                      >
                        Remove equipped pet
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => selectTab('profile-accessories')}
                      className="text-xs font-medium text-white/60 hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      Upload your own pet for review
                    </button>
                  </div>

                  {/* Filter + Pixel Pets Grid */}
                  <div className="w-full mt-8 pt-6 border-t border-white/10 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={petSearchQuery}
                          onChange={(e) => {
                            setPetSearchQuery(e.target.value);
                            setPreviewPetIndex(0);
                          }}
                          placeholder={`Search ${availablePets.length} pixel pets...`}
                          className="w-full h-11 sm:h-9 pl-8 pr-8 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                        />
                        {petSearchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setPetSearchQuery('');
                              setPreviewPetIndex(0);
                            }}
                            aria-label="Clear pet search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <select
                        value={petCategoryFilter}
                        onChange={(e) => {
                          setPetCategoryFilter(e.target.value);
                          setPreviewPetIndex(0);
                        }}
                        aria-label="Filter pets by category"
                        className="h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/40 sm:w-52 cursor-pointer"
                      >
                        <option value="all" className="bg-[#111214] text-white">
                          All Categories ({availablePets.length})
                        </option>
                        {petCategories.map((cat) => (
                          <option key={cat} value={cat} className="bg-[#111214] text-white">
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    {visiblePets.length === 0 ? (
                      <div className="py-10 text-center space-y-2 rounded-xl border border-white/10 bg-white/[0.02]">
                        <p className="text-sm font-medium text-white/75">
                          No pets match your filter
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setPetSearchQuery('');
                            setPetCategoryFilter('all');
                            setPreviewPetIndex(0);
                          }}
                          className="text-xs font-semibold text-white/60 hover:text-white underline cursor-pointer"
                        >
                          Clear filters
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                          {visiblePets.slice(0, petRenderLimit).map((pet, idx) => {
                            const isEquipped = draft.petId === pet.sku_id;
                            const isPreviewed = safePetIdx === idx;

                            return (
                              <button
                                key={pet.sku_id}
                                type="button"
                                onClick={() => {
                                  setPreviewPetIndex(idx);
                                  setDraft((prev) => ({
                                    ...prev,
                                    petId: pet.sku_id,
                                  }));
                                }}
                                className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                  isEquipped
                                    ? 'border-white/75 bg-white/[0.11]'
                                    : isPreviewed
                                      ? 'border-white/40 bg-white/[0.06]'
                                      : 'border-white/10 hover:border-white/30'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5 px-0.5">
                                  <span className="text-xs font-semibold text-white truncate">
                                    {pet.name}
                                  </span>
                                  {pet.isCustom && (
                                    <span className="text-[9px] font-semibold uppercase tracking-wider text-white/55 shrink-0">
                                      Custom
                                    </span>
                                  )}
                                </div>

                                <div className="w-full aspect-square rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-3">
                                  <img
                                    src={pet.assetUrl}
                                    alt={pet.name}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    draggable={false}
                                    style={{ imageRendering: 'pixelated' }}
                                    className="w-16 h-16 object-contain pointer-events-none select-none"
                                  />
                                </div>

                                <span className="text-[10px] text-white/45 truncate px-0.5">
                                  {pet.category_name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {petRenderLimit < visiblePets.length && (
                          <div ref={petLoadMoreRef} className="pt-4 flex justify-center">
                            <button
                              type="button"
                              onClick={() => setPetRenderLimit((n) => n + COLLECTIBLE_BATCH_SIZE)}
                              className="mac-glass-subtle px-4 py-2 rounded-lg text-xs font-semibold text-white/80 hover:text-white cursor-pointer tabular-nums"
                            >
                              Load more ({visiblePets.length - petRenderLimit} left)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {activeTab === 'profile-animations' && (
              <div className="flex flex-col items-center">
                <h1
                  className="text-[20px] font-bold tracking-tight text-white mb-1.5 text-center"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Profile Animations
                </h1>
                <p className="text-xs text-white/55 text-center mb-4 max-w-md">
                  {animationTargetTab === 'open'
                    ? 'Choose how your profile card animates open whenever someone clicks to view your profile.'
                    : 'Choose how your profile card animates out whenever someone closes your profile popup.'}
                </p>

                {/* Open vs Close Animations Switcher */}
                <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-xl bg-black/50 border border-white/15 max-w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setAnimationTargetTab('open');
                      setAnimationReplayNonce((n) => n + 1);
                    }}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      animationTargetTab === 'open'
                        ? 'bg-white text-black shadow-sm'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    Open Animations ({PROFILE_ANIMATIONS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAnimationTargetTab('close');
                      setClosePreviewVisible(true);
                    }}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      animationTargetTab === 'close'
                        ? 'bg-white text-black shadow-sm'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    Close Animations ({PROFILE_CLOSE_ANIMATIONS.length})
                  </button>
                </div>

                <div className="mb-6 flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-black/40 border border-white/12">
                  {PROFILE_ANIMATION_CATEGORIES.map((cat) => {
                    const active = animationCategory === cat;
                    const sourceList =
                      animationTargetTab === 'open'
                        ? PROFILE_ANIMATIONS
                        : PROFILE_CLOSE_ANIMATIONS;
                    const count =
                      cat === 'all'
                        ? sourceList.length
                        : sourceList.filter((a) => a.category === cat).length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => switchAnimationCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          active
                            ? 'bg-white/[0.15] text-white'
                            : 'text-white/55 hover:text-white'
                        }`}
                      >
                        {cat === 'all' ? `All (${count})` : `${cat} (${count})`}
                      </button>
                    );
                  })}
                </div>

                {animationTargetTab === 'open' ? (
                  <>
                    <div className="w-full max-w-[300px]">
                      <motion.div
                        key={`${previewedAnimation.id}_${animationReplayNonce}`}
                        initial={previewedAnimation.initial}
                        animate={previewedAnimation.animate}
                        transition={previewedAnimation.transition}
                        style={{ willChange: 'transform, opacity' }}
                      >
                        <ProfileCard
                          profile={draft}
                          globalBadges={globalBadges}
                          globalRanks={resolvedGlobalRanks}
                          disableMusicAutoplay
                        />
                      </motion.div>
                    </div>

                    <div className="mt-5 text-center space-y-1">
                      <p className="text-sm font-semibold text-white">
                        {previewedAnimation.name}
                      </p>
                      <p className="text-xs text-white/50 tabular-nums">
                        {previewedAnimation.category} · {safeAnimIdx + 1} /{' '}
                        {visibleAnimations.length}
                      </p>
                      <p className="text-xs text-white/60 max-w-xs mx-auto">
                        {previewedAnimation.description}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        aria-label="Previous profile open animation"
                        onClick={() => {
                          setPreviewAnimationIndex((idx) =>
                            idx <= 0 ? visibleAnimations.length - 1 : idx - 1,
                          );
                          setAnimationReplayNonce((n) => n + 1);
                        }}
                        className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({
                            ...prev,
                            profileAnimationId: previewedAnimation.id,
                          }));
                          setAnimationReplayNonce((n) => n + 1);
                        }}
                        className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                          isAnimationSelected
                            ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                            : 'mac-glass-button glass-sheen-layer text-white'
                        }`}
                      >
                        {isAnimationSelected ? 'Selected' : 'Select'}
                      </button>

                      <button
                        type="button"
                        aria-label="Next profile open animation"
                        onClick={() => {
                          setPreviewAnimationIndex((idx) =>
                            idx >= visibleAnimations.length - 1 ? 0 : idx + 1,
                          );
                          setAnimationReplayNonce((n) => n + 1);
                        }}
                        className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setAnimationReplayNonce((n) => n + 1)}
                        title="Replay open animation"
                        className="h-10 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Replay</span>
                      </button>
                    </div>

                    {draft.profileAnimationId && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            profileAnimationId: null,
                          }))
                        }
                        className="mt-3 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                      >
                        Reset to default open animation
                      </button>
                    )}

                    {/* Profile Open Animations Grid (hover to replay mini card entrance) */}
                    <div className="w-full mt-8 pt-6 border-t border-white/10">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                        {visibleAnimations.map((anim, idx) => {
                          const isHovered = hoveredAnimId === anim.id;
                          const isEquipped = draft.profileAnimationId === anim.id;
                          const isPreviewed = safeAnimIdx === idx;

                          return (
                            <button
                              key={anim.id}
                              type="button"
                              onMouseEnter={() => setHoveredAnimId(anim.id)}
                              onMouseLeave={() =>
                                setHoveredAnimId((curr) => (curr === anim.id ? null : curr))
                              }
                              onFocus={() => setHoveredAnimId(anim.id)}
                              onBlur={() =>
                                setHoveredAnimId((curr) => (curr === anim.id ? null : curr))
                              }
                              onClick={() => {
                                setPreviewAnimationIndex(idx);
                                setDraft((prev) => ({
                                  ...prev,
                                  profileAnimationId: anim.id,
                                }));
                                setAnimationReplayNonce((n) => n + 1);
                              }}
                              className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                isEquipped
                                  ? 'border-white/75 bg-white/[0.11]'
                                  : isPreviewed
                                    ? 'border-white/40 bg-white/[0.06]'
                                    : 'border-white/10 hover:border-white/30'
                              }`}
                            >
                              <div className="w-full text-center px-1">
                                <span className="block text-xs font-semibold text-white truncate">
                                  {anim.name}
                                </span>
                                <span className="block text-[10px] text-white/45 truncate">
                                  {anim.category}
                                </span>
                              </div>

                              <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/55 border border-white/10 flex items-center justify-center p-3">
                                <motion.div
                                  key={isHovered ? `${anim.id}_hover` : `${anim.id}_idle`}
                                  initial={isHovered ? anim.initial : false}
                                  animate={anim.animate}
                                  transition={anim.transition}
                                  className="w-[86px] h-[124px] rounded-lg bg-[#111111] border border-white/15 overflow-hidden shadow-lg"
                                >
                                  <div
                                    className="h-7"
                                    style={{ backgroundColor: draft.bannerColor || '#262626' }}
                                  />
                                  <div className="px-2">
                                    <div
                                      className="-mt-3 w-6 h-6 rounded-full border-2 border-[#111111]"
                                      style={{ backgroundColor: draft.avatarColor || '#262626' }}
                                    />
                                    <div className="mt-2 h-2 w-11 rounded bg-white/25" />
                                    <div className="mt-1.5 h-1.5 w-14 rounded bg-white/12" />
                                    <div className="mt-3 h-10 rounded bg-white/[0.05] border border-white/10 p-1.5 space-y-1">
                                      <div className="h-1 w-8 rounded bg-white/20" />
                                      <div className="h-1 w-12 rounded bg-white/10" />
                                    </div>
                                  </div>
                                </motion.div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-full max-w-[300px] min-h-[340px] flex items-center justify-center">
                      <AnimatePresence mode="wait">
                        {closePreviewVisible && (
                          <motion.div
                            key={previewedCloseAnimation.id}
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={previewedCloseAnimation.animate}
                            exit={{
                              ...previewedCloseAnimation.exit,
                              transition: previewedCloseAnimation.transition,
                            }}
                            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                            style={{ willChange: 'transform, opacity' }}
                            className="w-full"
                          >
                            <ProfileCard
                              profile={draft}
                              globalBadges={globalBadges}
                              globalRanks={resolvedGlobalRanks}
                              disableMusicAutoplay
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="mt-5 text-center space-y-1">
                      <p className="text-sm font-semibold text-white">
                        {previewedCloseAnimation.name}
                      </p>
                      <p className="text-xs text-white/50 tabular-nums">
                        {previewedCloseAnimation.category} · {safeCloseAnimIdx + 1} /{' '}
                        {visibleCloseAnimations.length}
                      </p>
                      <p className="text-xs text-white/60 max-w-xs mx-auto">
                        {previewedCloseAnimation.description}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        aria-label="Previous profile close animation"
                        onClick={() => {
                          setPreviewCloseAnimationIndex((idx) =>
                            idx <= 0 ? visibleCloseAnimations.length - 1 : idx - 1,
                          );
                          setClosePreviewVisible(true);
                        }}
                        className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({
                            ...prev,
                            profileCloseAnimationId: previewedCloseAnimation.id,
                          }));
                          triggerCloseAnimationPreview();
                        }}
                        className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                          isCloseAnimationSelected
                            ? 'bg-white/[0.18] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                            : 'mac-glass-button glass-sheen-layer text-white'
                        }`}
                      >
                        {isCloseAnimationSelected ? 'Selected' : 'Select'}
                      </button>

                      <button
                        type="button"
                        aria-label="Next profile close animation"
                        onClick={() => {
                          setPreviewCloseAnimationIndex((idx) =>
                            idx >= visibleCloseAnimations.length - 1 ? 0 : idx + 1,
                          );
                          setClosePreviewVisible(true);
                        }}
                        className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={triggerCloseAnimationPreview}
                        title="Play close animation"
                        className="h-10 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Play Close</span>
                      </button>
                    </div>

                    {draft.profileCloseAnimationId && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            profileCloseAnimationId: null,
                          }))
                        }
                        className="mt-3 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                      >
                        Reset to default close animation
                      </button>
                    )}

                    {/* Profile Close Animations Grid (hover to preview exit effect) */}
                    <div className="w-full mt-8 pt-6 border-t border-white/10">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                        {visibleCloseAnimations.map((anim, idx) => {
                          const isHovered = hoveredAnimId === anim.id;
                          const isEquipped = draft.profileCloseAnimationId === anim.id;
                          const isPreviewed = safeCloseAnimIdx === idx;

                          return (
                            <button
                              key={anim.id}
                              type="button"
                              onMouseEnter={() => setHoveredAnimId(anim.id)}
                              onMouseLeave={() =>
                                setHoveredAnimId((curr) => (curr === anim.id ? null : curr))
                              }
                              onFocus={() => setHoveredAnimId(anim.id)}
                              onBlur={() =>
                                setHoveredAnimId((curr) => (curr === anim.id ? null : curr))
                              }
                              onClick={() => {
                                setPreviewCloseAnimationIndex(idx);
                                setDraft((prev) => ({
                                  ...prev,
                                  profileCloseAnimationId: anim.id,
                                }));
                                triggerCloseAnimationPreview();
                              }}
                              className={`mac-glass-subtle rounded-xl p-2.5 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                isEquipped
                                  ? 'border-white/75 bg-white/[0.11]'
                                  : isPreviewed
                                    ? 'border-white/40 bg-white/[0.06]'
                                    : 'border-white/10 hover:border-white/30'
                              }`}
                            >
                              <div className="w-full text-center px-1">
                                <span className="block text-xs font-semibold text-white truncate">
                                  {anim.name}
                                </span>
                                <span className="block text-[10px] text-white/45 truncate">
                                  {anim.category}
                                </span>
                              </div>

                              <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/55 border border-white/10 flex items-center justify-center p-3">
                                <motion.div
                                  initial={false}
                                  animate={isHovered ? anim.exit : anim.animate}
                                  transition={anim.transition}
                                  className="w-[86px] h-[124px] rounded-lg bg-[#111111] border border-white/15 overflow-hidden shadow-lg"
                                >
                                  <div
                                    className="h-7"
                                    style={{ backgroundColor: draft.bannerColor || '#262626' }}
                                  />
                                  <div className="px-2">
                                    <div
                                      className="-mt-3 w-6 h-6 rounded-full border-2 border-[#111111]"
                                      style={{ backgroundColor: draft.avatarColor || '#262626' }}
                                    />
                                    <div className="mt-2 h-2 w-11 rounded bg-white/25" />
                                    <div className="mt-1.5 h-1.5 w-14 rounded bg-white/12" />
                                    <div className="mt-3 h-10 rounded bg-white/[0.05] border border-white/10 p-1.5 space-y-1">
                                      <div className="h-1 w-8 rounded bg-white/20" />
                                      <div className="h-1 w-12 rounded bg-white/10" />
                                    </div>
                                  </div>
                                </motion.div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'update-log' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Update Log
                    </h1>
                    <p className="mt-1 text-xs text-white/55">
                      Every update we have made to Talky v3, from the very first homepage to now.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {onOpenUpdateDrop && (
                      <button
                        type="button"
                        onClick={onOpenUpdateDrop}
                        className="h-8 px-3 rounded-lg bg-red-600/20 hover:bg-red-600/35 border border-red-400/30 text-xs font-semibold text-red-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Snowflake className="w-3.5 h-3.5 text-sky-200" />
                        <span>View Latest Drop</span>
                      </button>
                    )}
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50 tabular-nums">
                      {UPDATE_LOG.length} Updates
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {UPDATE_LOG.map((entry) => (
                    <article
                      key={entry.number}
                      className="mac-glass-subtle rounded-xl p-4 sm:p-5 space-y-2 border border-white/10"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-bold text-white/45 tabular-nums">
                            #{entry.number}
                          </span>
                          <h2 className="text-sm font-semibold text-white">
                            {entry.title}
                          </h2>
                        </div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                          {entry.tag}
                        </span>
                      </div>
                      <p className="text-[13px] leading-relaxed text-white/70">
                        {entry.summary}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'keybinds' && (
              <KeybindsSettingsTab userId={user.id} />
            )}

            {activeTab === 'bot-auth' && (
              <BotAuthSettingsTab user={user} servers={servers} />
            )}

            {activeTab === 'developer' && <DeveloperSettingsTab />}

            {activeTab === 'install-app' && (
              <div className="space-y-6">
                <div className="border-b border-white/10 pb-4">
                  <h1
                    className="text-[18px] font-bold uppercase tracking-wide text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Install App
                  </h1>
                  <p className="mt-1 text-xs text-white/55">
                    Install Talky v3 onto your Android phone, iPhone, or desktop for instant standalone launch and offline support.
                  </p>
                </div>
                <InstallAppContent />
              </div>
            )}

            {activeTab === 'verification' && (
              <VerificationApplicationTab user={user} />
            )}

            {activeTab === 'badge-applications' && (
              <BadgeApplicationTab user={user} globalBadges={globalBadges} />
            )}

            {activeTab === 'staff-applications' && (
              <StaffApplicationTab user={user} />
            )}

            {activeTab === 'suggestions' && (
              <SuggestionsTab
                user={user}
                suggestions={allSuggestions}
                globalBadges={globalBadges}
                feedbackConfig={feedbackConfig}
              />
            )}

            {activeTab === 'bug-reports' && (
              <BugReportsTab
                user={user}
                bugReports={allBugReports}
                globalBadges={globalBadges}
                feedbackConfig={feedbackConfig}
              />
            )}

            {activeTab === 'profile-accessories' && (
              <ProfileAccessoriesTab
                user={user}
                customAccessories={customAccessories}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
                guildTag={previewGuildTag}
                onUserUpdated={onUserUpdated}
                onEquipInDraft={syncEquippedAccessoryInDraft}
                onOpenArtStudio={onOpenArtStudio}
              />
            )}

            {activeTab === 'owned-marketplace-accessories' && (
              <OwnedMarketplaceAccessoriesTab
                user={user}
                customAccessories={customAccessories}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
                guildTag={previewGuildTag}
                onUserUpdated={onUserUpdated}
                onEquipInDraft={syncEquippedAccessoryInDraft}
                onOpenMarketplace={onOpenStore}
              />
            )}

            {activeTab === 'staff-accessory-approvals' && canReviewAccessories && (
              <AdminAccessoryApprovalsTab
                actingUser={user}
                customAccessories={customAccessories}
                globalRanks={resolvedGlobalRanks}
              />
            )}

            {activeTab === 'review-suggestions' && canReviewSuggestions && (
              <AdminSuggestionsInboxTab
                actingUser={user}
                suggestions={allSuggestions}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
                feedbackConfig={feedbackConfig}
              />
            )}

            {activeTab === 'review-bugs' && canReviewBugs && (
              <AdminBugReportsInboxTab
                actingUser={user}
                bugReports={allBugReports}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
                feedbackConfig={feedbackConfig}
              />
            )}

            {activeTab === 'admin-logs' && isAdmin && (
              <AdminLogsTab actingUser={user} />
            )}

            {activeTab === 'admin-access' && isAdmin && (
              <AdminAccessTab actingUser={user} globalRanks={resolvedGlobalRanks} />
            )}

            {activeTab === 'admin-users' && isAdmin && (
              <AdminUsersTab
                actingUser={user}
                globalBadges={globalBadges}
                globalRanks={resolvedGlobalRanks}
              />
            )}

            {activeTab === 'admin-ranks' && isAdmin && (
              <AdminRanksTab actingUser={user} globalRanks={resolvedGlobalRanks} />
            )}

            {activeTab === 'admin-badges' && isAdmin && (
              <AdminBadgesTab
                actingUser={user}
                globalBadges={globalBadges}
                onUserUpdated={onUserUpdated}
                onSyncDraftEquipped={(badgeIds) =>
                  setDraft((prev) => ({
                    ...prev,
                    equippedBadgeIds: badgeIds,
                  }))
                }
              />
            )}

            {activeTab === 'admin-verification' && isAdmin && (
              <AdminVerificationTab actingUser={user} />
            )}

            {activeTab === 'admin-staff-apps' && isAdmin && (
              <AdminStaffApplicationsTab
                actingUser={user}
                globalRanks={resolvedGlobalRanks}
                onOpenRanksTab={() => selectTab('admin-ranks')}
              />
            )}

            {activeTab === 'admin-cheat-menu' &&
              (isDeveloper || hasCheatTokenAccess) && (
                <CheatMenuTab user={user} onUserUpdated={onUserUpdated} />
              )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Classic Discord sticky ESC close circle anchored right beside the content (Desktop) */}
          <div className="hidden md:flex sticky top-10 shrink-0 flex-col items-center gap-1 pt-0.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="w-9 h-9 rounded-full border-2 border-white/35 hover:border-white/80 text-white/70 hover:text-white discord-glass-input flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold tracking-wider text-white/50">ESC</span>
          </div>
        </div>

      </main>

      {/* Centered Floating Unsaved Changes Bar portaled to body so it always stays at the bottom */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {hasUnsavedChanges && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-5 inset-x-0 z-40 px-3 sm:px-4 flex justify-center pointer-events-none"
              >
                <div className="pointer-events-auto discord-glass-popover w-full max-w-[600px] rounded-xl px-4 py-3 sm:py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-white truncate">
                      Unsaved changes
                    </p>
                    {saveError && (
                      <p className="text-xs font-medium text-rose-300 truncate">{saveError}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="h-10 sm:h-8 px-4 rounded-lg text-xs font-semibold text-black bg-white hover:bg-neutral-200 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Discord-style Crop/Resize Modal */}
      {pendingCrop && (
        <MediaCropModal
          kind={pendingCrop.kind}
          src={pendingCrop.src}
          isGif={pendingCrop.isGif}
          onCancel={() => setPendingCrop(null)}
          onApply={(result) => {
            const { kind, fileName } = pendingCrop;
            setPendingCrop(null);
            startBackgroundUpload(kind, result, fileName);
          }}
        />
      )}

      {/* Add Account Modal */}
      <AnimatePresence>
        {addAccountOpen && onSwitchAccount && onAccountAdded && onRemoveAccount && (
          <AccountSwitcherModal
            currentUser={user}
            savedAccounts={savedAccounts}
            initialView="add"
            onSwitchAccount={onSwitchAccount}
            onAccountAdded={onAccountAdded}
            onRemoveAccount={onRemoveAccount}
            onClose={() => setAddAccountOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Classic Discord Log Out Confirmation Modal */}
      <AnimatePresence>
        {logoutConfirmOpen && onRemoveAccount && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
            onClick={() => setLogoutConfirmOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 4 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="mac-glass w-full max-w-[420px] rounded-xl p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <h2
                  className="text-lg font-bold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Log Out
                </h2>
                <p className="text-sm text-white/65 leading-relaxed">
                  Are you sure you want to log out of{' '}
                  <span className="font-semibold text-white">@{user.username}</span>?
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="h-9 px-4 rounded-lg text-xs font-semibold text-white/75 hover:text-white hover:underline cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    onRemoveAccount(user.id);
                  }}
                  className="h-9 px-4 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  Log Out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <ImageSearchModal
        open={Boolean(profileImageSearchKind)}
        title={
          profileImageSearchKind === 'banner'
            ? 'Search Profile Banner'
            : profileImageSearchKind === 'profile-bg'
              ? 'Search Profile Backdrop'
              : 'Search Avatar Image'
        }
        onSelectFile={(file) => {
          if (!profileImageSearchKind) return;
          handleFilePicked(profileImageSearchKind, file);
        }}
        onClose={() => setProfileImageSearchKind(null)}
      />
    </div>
  );
}
