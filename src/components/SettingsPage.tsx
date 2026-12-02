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
  Lightbulb,
  LogOut,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { ProfileLinksAndWidgetsEditor } from './ProfileLinksAndWidgetsEditor';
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
} from '../lib/cloudinary';
import { PROFILE_EFFECTS } from '../lib/profileEffects';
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
  MAX_EQUIPPED_BADGES,
  subscribeToAllBadgeApplications,
  type GlobalBadge,
} from '../lib/badges';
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
import { AvatarMedia } from './ProfileMedia';
import { PresenceDot } from './StatusIndicator';
import {
  MediaCropModal,
  type CropApplyResult,
} from './MediaCropModal';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import {
  DEFAULT_USER_NAME_STYLE,
  USER_NAME_EFFECTS,
  USER_NAME_FONTS,
  USER_NAME_STYLE_PRESETS,
  USER_PROFILE_THEME_PRESETS,
  buildUserNamePresentation,
  type UserNameStyle,
  type UserProfileTheme,
} from '../lib/userStyles';

import { resolveUserGuildTag, type ServerProfile } from '../lib/servers';
import { GuildTagInline } from './BadgeStrip';

interface SettingsPageProps {
  user: UserProfile;
  servers?: ServerProfile[];
  savedAccounts?: UserProfile[];
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  onUserUpdated: (updated: UserProfile) => void;
  onSwitchAccount?: (userId: string) => void;
  onAccountAdded?: (user: UserProfile) => void;
  onRemoveAccount?: (userId: string) => void;
  onClose: () => void;
}

type SettingsTab =
  | 'profiles'
  | 'privacy'
  | 'switch-accounts'
  | 'install-app'
  | 'avatar-decorations'
  | 'profile-effects'
  | 'profile-frames'
  | 'profile-animations'
  | 'verification'
  | 'badge-applications'
  | 'staff-applications'
  | 'suggestions'
  | 'bug-reports'
  | 'update-log'
  | 'bot-auth'
  | 'review-suggestions'
  | 'review-bugs'
  | 'admin-logs'
  | 'admin-access'
  | 'admin-users'
  | 'admin-ranks'
  | 'admin-badges'
  | 'admin-verification'
  | 'admin-staff-apps';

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
  onUserUpdated,
  onSwitchAccount,
  onAccountAdded,
  onRemoveAccount,
  onClose,
}: SettingsPageProps) {
  const isAdmin = isAdminUser(user);
  const resolvedGlobalRanks = globalRanks ?? getCachedGlobalRanks();
  const openBadgesCount = useMemo(
    () => globalBadges.filter((b) => b.allowApplications).length,
    [globalBadges],
  );
  const { isInstalled: isAppInstalled } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profiles');
  const [profileSectionTab, setProfileSectionTab] = useState<
    'identity' | 'appearance' | 'links-widgets' | 'status-badges'
  >('identity');
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [mobileShowNav, setMobileShowNav] = useState(true);
  const [draft, setDraft] = useState<UserProfile>(user);
  const [pendingCrop, setPendingCrop] = useState<PendingCrop | null>(null);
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

  const [previewFrameIndex, setPreviewFrameIndex] = useState<number>(() => {
    if (!user.profileFrameId) return 0;
    const idx = PROFILE_FRAMES.findIndex((f) => f.sku_id === user.profileFrameId);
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
  const [animationTargetTab, setAnimationTargetTab] = useState<'open' | 'close'>('open');
  const [animationCategory, setAnimationCategory] = useState<
    'all' | ProfileAnimationCategory
  >('all');
  const [animationReplayNonce, setAnimationReplayNonce] = useState(0);
  const [closePreviewVisible, setClosePreviewVisible] = useState(true);
  const closePreviewTimerRef = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const profileBgInputRef = useRef<HTMLInputElement>(null);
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
    if (user.profileFrameId) {
      const idx = PROFILE_FRAMES.findIndex((f) => f.sku_id === user.profileFrameId);
      if (idx >= 0) setPreviewFrameIndex(idx);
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
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pendingCrop) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, pendingCrop]);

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
      draft.profileBgUrl !== user.profileBgUrl ||
      Number((draft.profileBgOpacity ?? 1).toFixed(2)) !==
        Number((user.profileBgOpacity ?? 1).toFixed(2)) ||
      JSON.stringify(draft.profileTheme ?? null) !==
        JSON.stringify(user.profileTheme ?? null) ||
      JSON.stringify(draft.nameStyle ?? null) !==
        JSON.stringify(user.nameStyle ?? null) ||
      draft.profileEffectId !== user.profileEffectId ||
      draft.avatarDecorationId !== user.avatarDecorationId ||
      draft.profileFrameId !== user.profileFrameId ||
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
    if (user.profileFrameId) {
      const idx = PROFILE_FRAMES.findIndex((f) => f.sku_id === user.profileFrameId);
      if (idx >= 0) setPreviewFrameIndex(idx);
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
        draftRef.current.username.trim().replace(/^@+/, '') || user.username;
      const cleanDisplayName = draftRef.current.displayName.trim() || cleanUsername;
      const nextUser: UserProfile = {
        ...draftRef.current,
        username: cleanUsername,
        displayName: cleanDisplayName,
        avatarUrl: resolvedAvatarUrl,
        bannerUrl: resolvedBannerUrl,
        profileBgUrl: resolvedProfileBgUrl,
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
  const visibleEffects = PROFILE_EFFECTS;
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

  const safeFrameIdx = Math.min(previewFrameIndex, Math.max(0, visibleFrames.length - 1));
  const previewedFrame = visibleFrames[safeFrameIdx] ?? PROFILE_FRAMES[0];
  const isFrameSelected = draft.profileFrameId === previewedFrame.sku_id;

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
    profiles: 'Profiles',
    privacy: 'Privacy & Safety',
    'switch-accounts': 'Switch Accounts',
    'install-app': 'Install App',
    'avatar-decorations': 'Avatar Decorations',
    'profile-effects': 'Profile Effects',
    'profile-frames': 'Profile Frames',
    'profile-animations': 'Profile Animations',
    verification: 'Verification',
    'badge-applications': 'Badge Applications',
    'staff-applications': 'Staff Applications',
    suggestions: 'Suggestions',
    'bug-reports': 'Bug Reports',
    'update-log': 'Update Log',
    'bot-auth': 'BotAUTH',
    'review-suggestions': 'Suggestions Inbox',
    'review-bugs': 'Bug Reports Inbox',
    'admin-logs': 'Admin Logs',
    'admin-access': 'Admin Access',
    'admin-users': 'User Data',
    'admin-ranks': 'Staff Ranks',
    'admin-badges': 'Badges',
    'admin-verification': 'Verification',
    'admin-staff-apps': 'Staff Applications',
  };

  function selectTab(next: SettingsTab) {
    setHoveredSku(null);
    setHoveredAnimId(null);
    setActiveTab(next);
    setMobileShowNav(false);
    if (next === 'profile-animations') {
      setAnimationReplayNonce((n) => n + 1);
    }
  }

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
        } md:flex-none md:w-[232px] lg:w-[260px] shrink-0 h-full discord-glass-sidebar flex-col md:flex-row md:justify-end overflow-y-auto`}
      >
        {/* Mobile Top Bar for Settings Menu */}
        <div className="md:hidden h-12 shrink-0 px-4 pt-[env(safe-area-inset-top)] flex items-center justify-between discord-glass-header sticky top-0 z-10">
          <span
            className="text-sm font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            User Settings
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full md:max-w-[208px] py-5 md:py-12 px-3 space-y-0.5">
          <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
            User Settings
          </p>
          <button
            type="button"
            onClick={() => selectTab('profiles')}
            className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
              activeTab === 'profiles'
                ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
            }`}
          >
            <span>Profiles</span>
            <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
          </button>
          <button
            type="button"
            onClick={() => selectTab('privacy')}
            className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
              activeTab === 'privacy'
                ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
            }`}
          >
            <span>Privacy &amp; Safety</span>
            <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
          </button>
          <button
            type="button"
            onClick={() => selectTab('switch-accounts')}
            className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
              activeTab === 'switch-accounts'
                ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
            }`}
          >
            <span>Switch Accounts</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {savedAccounts.length > 1 && (
                <span className="px-1.5 py-0.5 rounded bg-white text-[10px] font-bold text-black tabular-nums">
                  {savedAccounts.length}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </div>
          </button>
          <button
            type="button"
            onClick={() => selectTab('install-app')}
            className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
              activeTab === 'install-app'
                ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
            }`}
          >
            <span>Install App</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isAppInstalled && (
                <span className="px-1.5 py-0.5 rounded bg-white/15 border border-white/30 text-[10px] font-bold text-white">
                  On
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </div>
          </button>

          <div className="border-t border-white/[0.08] pt-3 mt-3 space-y-0.5">
            <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
              Vitro Collectibles
            </p>
            <button
              type="button"
              onClick={() => selectTab('avatar-decorations')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'avatar-decorations'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Avatar Decorations</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
            <button
              type="button"
              onClick={() => selectTab('profile-effects')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'profile-effects'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Profile Effects</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
            <button
              type="button"
              onClick={() => selectTab('profile-frames')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'profile-frames'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Profile Frames</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
            <button
              type="button"
              onClick={() => selectTab('profile-animations')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'profile-animations'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Profile Animations</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
          </div>

          <div className="border-t border-white/[0.08] pt-3 mt-3 space-y-0.5">
            <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
              Community &amp; App
            </p>
            <button
              type="button"
              onClick={() => selectTab('verification')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'verification'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Verification</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {user.verified && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-400/20 border border-sky-400/35 text-[10px] font-bold text-sky-200">
                    Verified
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </div>
            </button>
            <button
              type="button"
              onClick={() => selectTab('badge-applications')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'badge-applications'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Badge Applications</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {openBadgesCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/35 text-[10px] font-bold text-amber-200 tabular-nums">
                    {openBadgesCount}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </div>
            </button>
            <button
              type="button"
              onClick={() => selectTab('staff-applications')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'staff-applications'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Staff Applications</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
            <button
              type="button"
              onClick={() => selectTab('suggestions')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'suggestions'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Lightbulb className="w-3.5 h-3.5 text-amber-300/85 shrink-0" />
                <span className="truncate">Suggestions</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {acceptedSuggestionsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-400/35 text-[10px] font-bold text-emerald-200 tabular-nums">
                    {acceptedSuggestionsCount}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </div>
            </button>
            <button
              type="button"
              onClick={() => selectTab('bug-reports')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'bug-reports'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Bug className="w-3.5 h-3.5 text-rose-300/85 shrink-0" />
                <span className="truncate">Bug Reports</span>
              </span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
            <button
              type="button"
              onClick={() => selectTab('update-log')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'update-log'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>Update Log</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
            <button
              type="button"
              onClick={() => selectTab('bot-auth')}
              className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === 'bot-auth'
                  ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
              }`}
            >
              <span>BotAUTH</span>
              <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
            </button>
          </div>

          {!isAdmin && (canReviewSuggestions || canReviewBugs) && (
            <div className="border-t border-white/[0.08] pt-3 mt-3 space-y-0.5 pb-8 md:pb-0">
              <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/65">
                Staff Review
              </p>
              {canReviewSuggestions && (
                <button
                  type="button"
                  onClick={() => selectTab('review-suggestions')}
                  className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                    activeTab === 'review-suggestions'
                      ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>Suggestions Inbox</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pendingSuggestionsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[11px] font-bold text-black tabular-nums">
                        {pendingSuggestionsCount}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </div>
                </button>
              )}
              {canReviewBugs && (
                <button
                  type="button"
                  onClick={() => selectTab('review-bugs')}
                  className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                    activeTab === 'review-bugs'
                      ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>Bug Reports Inbox</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pendingBugReportsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-400 text-[11px] font-bold text-black tabular-nums">
                        {pendingBugReportsCount}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </div>
                </button>
              )}
            </div>
          )}

          {isAdmin && (
            <div className="border-t border-white/[0.08] pt-3 mt-3 space-y-0.5 pb-8 md:pb-0">
              <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/65">
                Admin
              </p>
              <button
                type="button"
                onClick={() => selectTab('admin-logs')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-logs'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Admin Logs</span>
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </button>
              <button
                type="button"
                onClick={() => selectTab('admin-access')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-access'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Admin Access</span>
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </button>
              <button
                type="button"
                onClick={() => selectTab('admin-users')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-users'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>User Data</span>
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </button>
              <button
                type="button"
                onClick={() => selectTab('admin-ranks')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-ranks'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Staff Ranks</span>
                <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
              </button>
              <button
                type="button"
                onClick={() => selectTab('admin-badges')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-badges'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Badges</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingBadgeAppsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[11px] font-bold text-black tabular-nums">
                      {pendingBadgeAppsCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectTab('admin-verification')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-verification'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Verification</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingVerificationCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-400 text-[11px] font-bold text-black tabular-nums">
                      {pendingVerificationCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectTab('admin-staff-apps')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'admin-staff-apps'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Staff Applications</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingStaffAppsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-white text-[11px] font-bold text-black tabular-nums">
                      {pendingStaffAppsCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectTab('review-suggestions')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'review-suggestions'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Suggestions Inbox</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingSuggestionsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[11px] font-bold text-black tabular-nums">
                      {pendingSuggestionsCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectTab('review-bugs')}
                className={`w-full text-left px-2.5 py-2 md:py-1.5 rounded-[6px] text-[15px] flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'review-bugs'
                    ? 'font-semibold text-white bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                }`}
              >
                <span>Bug Reports Inbox</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pendingBugReportsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-400 text-[11px] font-bold text-black tabular-nums">
                      {pendingBugReportsCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                </div>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Settings Content Pane */}
      <main
        className={`${
          mobileShowNav ? 'hidden md:block' : 'flex-1 min-h-0 flex flex-col md:block'
        } md:flex-1 h-full overflow-y-auto discord-glass-chat relative`}
      >
        {/* Mobile Active Section Header */}
        <div className="md:hidden sticky top-0 z-20 min-h-12 px-3 pt-[env(safe-area-inset-top)] discord-glass-header flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileShowNav(true)}
            className="h-9 px-2 -ml-1 rounded-lg flex items-center gap-1 text-sm font-semibold text-white/85 hover:text-white cursor-pointer"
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
            className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-w-[900px] mx-auto flex items-start justify-between px-4 sm:px-10 py-6 md:py-10 pb-32 gap-8">
          <div className="flex-1 min-w-0 max-w-[780px]">
            {activeTab === 'profiles' && (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                  <div>
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Profiles
                    </h1>
                    <p className="text-xs text-white/50 mt-0.5">
                      Customize your identity, card style, status, and equipped badges.
                    </p>
                  </div>

                  <div className="mac-glass-subtle p-1 rounded-xl inline-flex flex-wrap gap-1 border border-white/10">
                    {(
                      [
                        { id: 'identity', label: 'Identity' },
                        { id: 'appearance', label: 'Style & Media' },
                        { id: 'links-widgets', label: 'Links & Widgets' },
                        { id: 'status-badges', label: 'Status & Badges' },
                      ] as const
                    ).map((tab) => {
                      const active = profileSectionTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setProfileSectionTab(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-black shadow-sm'
                              : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {saveError && !hasUnsavedChanges && (
                  <div className="mb-4 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200 flex items-center justify-between gap-2">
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

                {/* Two-column Discord Profile Editor + Compact Discord-Sized Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
                  <div className="space-y-4">
                    {profileSectionTab === 'identity' && (
                      <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="profile-display-name"
                              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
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
                              className="w-full h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="profile-username"
                              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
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
                              className="w-full h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="profile-pronouns"
                            className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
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
                            placeholder="Add your pronouns"
                            className="w-full h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="profile-about"
                            className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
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
                              placeholder="Share a little about yourself or paste a Spotify song / playlist link..."
                              className="w-full p-3 pb-7 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors resize-none"
                            />
                            <span className="absolute right-3 bottom-2 text-[11px] text-white/45 tabular-nums">
                              {280 - draft.aboutMe.length}
                            </span>
                          </div>
                          <p className="text-[11px] text-white/45">
                            Tip: Paste any Spotify song, album, or playlist link in your bio to render a playable mini player on your profile.
                          </p>
                        </div>

                        <div className="border-t border-white/10 pt-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                                Server Guild Tag
                              </span>
                              <p className="text-[11px] text-white/45 mt-0.5">
                                Equip a guild tag from any server you&apos;ve joined that has one enabled.
                              </p>
                            </div>
                            {draft.equippedGuildTagServerId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    equippedGuildTagServerId: null,
                                  }))
                                }
                                className="text-[11px] font-medium text-white/60 hover:text-white cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>

                          {availableGuildTagServers.length === 0 ? (
                            <p className="text-xs text-white/40 italic rounded-lg bg-black/30 border border-white/10 px-3 py-2.5">
                              None of your servers have an active Guild Tag yet. Server admins can enable one in Server Settings → Guild Tag.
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
                                className={`px-3 py-2 rounded-lg border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  !draft.equippedGuildTagServerId
                                    ? 'bg-white/[0.14] border-white/45 text-white'
                                    : 'bg-black/30 border-white/10 text-white/65 hover:text-white hover:bg-white/[0.06]'
                                }`}
                              >
                                <span>No Guild Tag</span>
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
                                    className={`px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-white/[0.14] border-white/45 text-white'
                                        : 'bg-black/30 border-white/10 text-white/80 hover:text-white hover:bg-white/[0.06]'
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
                        </div>
                      </div>
                    )}

                    {profileSectionTab === 'appearance' && (
                      <>
                        {/* Avatar, Banner & Backdrop Media Card */}
                        <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                            <div>
                              <h2 className="text-xs font-bold uppercase tracking-wider text-white/85">
                                Profile Media
                              </h2>
                              <p className="text-[11px] text-white/45">
                                Supports PNG, JPG, WEBP, and animated .GIF — or click directly on the preview.
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-2">
                              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                                Avatar
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => avatarInputRef.current?.click()}
                                  className="mac-glass-button glass-sheen-layer px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                                >
                                  Change Avatar
                                </button>
                                {draft.avatarUrl && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMediaImmediate('avatar')}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-2">
                              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                                Profile Backdrop
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => profileBgInputRef.current?.click()}
                                  className="mac-glass-button glass-sheen-layer px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                                >
                                  {draft.profileBgUrl ? 'Change Backdrop' : 'Upload Backdrop'}
                                </button>
                                {draft.profileBgUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveMediaImmediate('profile-bg')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {draft.profileBgUrl && (
                            <div className="pt-1">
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
                            </div>
                          )}

                          <div className="border-t border-white/10 pt-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                                Profile Banner
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => bannerInputRef.current?.click()}
                                  className="mac-glass-button glass-sheen-layer px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                                >
                                  Change Banner
                                </button>
                                {draft.bannerUrl && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMediaImmediate('banner')}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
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
                                    className={`w-6 h-6 rounded-md cursor-pointer transition-transform hover:scale-105 ${
                                      active
                                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#161616]'
                                        : ''
                                    }`}
                                    style={{ backgroundColor: color }}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Two-Tone Profile Theme Card */}
                        <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="block text-xs font-bold uppercase tracking-wider text-white/85">
                                Profile Theme
                              </span>
                              <p className="text-[11px] text-white/45 mt-0.5">
                                Pick two colors to tint your profile card.
                              </p>
                            </div>
                            {draft.profileTheme && (
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, profileTheme: null })}
                                className="px-2.5 py-1 rounded-md text-[11px] font-medium text-white/65 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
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
                                  className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                                    active
                                      ? 'border-white bg-white/[0.12] text-white'
                                      : 'border-white/12 bg-black/30 text-white/70 hover:border-white/30 hover:text-white'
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

                          <div className="grid grid-cols-2 gap-3 pt-1">
                            <CustomColorPicker
                              label="Primary Color"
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
                              label="Accent Color"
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
                        </div>

                        {/* Display Name Style Card */}
                        <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-3">
                          {(() => {
                            const activeNameStyle: UserNameStyle =
                              draft.nameStyle ?? DEFAULT_USER_NAME_STYLE;
                            const namePreview = buildUserNamePresentation(draft.nameStyle);
                            const updateNameStyle = (patch: Partial<UserNameStyle>) =>
                              setDraft((prev) => ({
                                ...prev,
                                nameStyle: {
                                  ...(prev.nameStyle ?? DEFAULT_USER_NAME_STYLE),
                                  ...patch,
                                },
                              }));

                            return (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <span className="block text-xs font-bold uppercase tracking-wider text-white/85">
                                      Display Name Style
                                    </span>
                                    <p className="text-[11px] text-white/45 mt-0.5">
                                      Customize font, effect, and colors across Talky.
                                    </p>
                                  </div>
                                  {draft.nameStyle && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDraft({ ...draft, nameStyle: null })
                                      }
                                      className="px-2.5 py-1 rounded-md text-[11px] font-medium text-white/65 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 cursor-pointer"
                                    >
                                      Reset
                                    </button>
                                  )}
                                </div>

                                <div className="rounded-lg bg-black/40 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3">
                                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
                                    Live Name
                                  </span>
                                  <span
                                    className={`text-base font-bold text-white truncate ${namePreview.className}`}
                                    style={namePreview.style}
                                  >
                                    {draft.displayName.trim() ||
                                      draft.username.trim() ||
                                      'Display Name'}
                                  </span>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                  {USER_NAME_STYLE_PRESETS.map((preset) => {
                                    const pres = buildUserNamePresentation(preset.style, {
                                      compact: true,
                                    });
                                    return (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() =>
                                          setDraft({
                                            ...draft,
                                            nameStyle: { ...preset.style },
                                          })
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-black/35 hover:bg-white/[0.08] border border-white/12 hover:border-white/25 text-xs font-bold transition-colors cursor-pointer"
                                      >
                                        <span className={pres.className} style={pres.style}>
                                          {preset.name}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="space-y-1.5">
                                  <span className="block text-[10px] font-bold uppercase tracking-wider text-white/55">
                                    Font
                                  </span>
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                                    {USER_NAME_FONTS.map((f) => {
                                      const selected = activeNameStyle.font === f.id;
                                      return (
                                        <button
                                          key={f.id}
                                          type="button"
                                          onClick={() => updateNameStyle({ font: f.id })}
                                          style={{ fontFamily: f.fontFamily }}
                                          className={`px-2 py-1.5 rounded-lg border text-xs font-semibold truncate transition-colors cursor-pointer ${
                                            selected
                                              ? 'bg-white/[0.14] border-white/55 text-white'
                                              : 'bg-black/35 border-white/10 text-white/70 hover:text-white hover:border-white/25'
                                          }`}
                                        >
                                          {f.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <span className="block text-[10px] font-bold uppercase tracking-wider text-white/55">
                                    Effect
                                  </span>
                                  <div className="grid grid-cols-5 gap-1.5">
                                    {USER_NAME_EFFECTS.map((eff) => {
                                      const selected = activeNameStyle.effect === eff.id;
                                      return (
                                        <button
                                          key={eff.id}
                                          type="button"
                                          title={eff.description}
                                          onClick={() =>
                                            updateNameStyle({
                                              effect: eff.id,
                                              animated:
                                                eff.id === 'gradient'
                                                  ? activeNameStyle.animated
                                                  : false,
                                            })
                                          }
                                          className={`px-2 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                                            selected
                                              ? 'bg-white/[0.14] border-white/55 text-white'
                                              : 'bg-black/35 border-white/10 text-white/65 hover:text-white hover:border-white/25'
                                          }`}
                                        >
                                          {eff.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-1">
                                  <CustomColorPicker
                                    label={
                                      activeNameStyle.effect === 'solid'
                                        ? 'Name Color'
                                        : activeNameStyle.effect === 'gradient'
                                          ? 'Gradient Start'
                                          : 'Primary Color'
                                    }
                                    value={activeNameStyle.colorStart}
                                    onChange={(hex) =>
                                      updateNameStyle({ colorStart: hex })
                                    }
                                  />
                                  {activeNameStyle.effect !== 'solid' && (
                                    <CustomColorPicker
                                      label={
                                        activeNameStyle.effect === 'gradient'
                                          ? 'Gradient End'
                                          : activeNameStyle.effect === 'neon'
                                            ? 'Glow Color'
                                            : 'Shadow Color'
                                      }
                                      align="right"
                                      value={activeNameStyle.colorEnd}
                                      onChange={(hex) =>
                                        updateNameStyle({ colorEnd: hex })
                                      }
                                    />
                                  )}
                                </div>

                                {activeNameStyle.effect === 'gradient' && (
                                  <label className="inline-flex items-center gap-2 text-xs text-white/75 cursor-pointer select-none pt-0.5">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(activeNameStyle.animated)}
                                      onChange={(e) =>
                                        updateNameStyle({ animated: e.target.checked })
                                      }
                                      className="rounded border-white/25 bg-black/40 accent-white cursor-pointer"
                                    />
                                    <span>Animated shimmer</span>
                                  </label>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </>
                    )}

                    {profileSectionTab === 'links-widgets' && (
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
                    )}

                    {profileSectionTab === 'status-badges' && (
                      <>
                        <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-3.5">
                          <span className="block text-xs font-bold uppercase tracking-wider text-white/85">
                            Online Status
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {USER_STATUS_OPTIONS.map((opt) => {
                              const selected = normalizeUserStatus(draft.status) === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setDraft({ ...draft, status: opt.id })}
                                  className={`px-3 py-2 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-white/[0.14] border-white/45 text-white'
                                      : 'bg-black/30 border-white/12 text-white/70 hover:text-white hover:border-white/25'
                                  }`}
                                >
                                  <PresenceDot
                                    status={opt.id === 'invisible' ? 'offline' : opt.id}
                                    size="sm"
                                    ringColor="#111111"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold truncate">
                                      {opt.label}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <label
                              htmlFor="profile-custom-status"
                              className="block text-[10px] font-bold uppercase tracking-wider text-white/55"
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
                                placeholder="✨"
                                className="w-11 h-9 px-2 rounded-lg discord-glass-input text-center text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/45"
                              />
                              <input
                                id="profile-custom-status"
                                type="text"
                                maxLength={80}
                                value={draft.customStatusText ?? ''}
                                onChange={(e) =>
                                  setDraft({ ...draft, customStatusText: e.target.value })
                                }
                                placeholder="What's on your mind?"
                                className="flex-1 min-w-0 h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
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
                                  className="h-9 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs text-white/70 hover:text-white cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="block text-xs font-bold uppercase tracking-wider text-white/85">
                              Badges
                            </span>
                            <span className="text-[11px] font-semibold text-white/55 tabular-nums">
                              {(draft.equippedBadgeIds ?? []).length} /{' '}
                              {MAX_EQUIPPED_BADGES} Equipped
                            </span>
                          </div>
                          {assignedBadges.length === 0 ? (
                            <p className="text-xs text-white/45">
                              You haven&apos;t unlocked any badges yet. Apply for badges, submit accepted suggestions, or report valid bugs to earn badges!
                            </p>
                          ) : (
                            <>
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
                                          ? `Maximum of ${MAX_EQUIPPED_BADGES} badges can be equipped`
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
                                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                                        atLimit
                                          ? 'opacity-45 cursor-not-allowed border-white/10 bg-black/25 text-white/50'
                                          : isEquipped
                                            ? 'cursor-pointer border-white bg-white/[0.16] text-white'
                                            : 'cursor-pointer border-white/12 bg-black/30 text-white/75 hover:border-white/35 hover:text-white'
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
                              <p className="text-[11px] text-white/45">
                                Click a badge to equip or unequip it (up to{' '}
                                {MAX_EQUIPPED_BADGES}).
                              </p>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Live Compact Discord Profile Card Preview */}
                  <div className="space-y-2 lg:sticky lg:top-8 w-full max-w-[300px]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Preview
                    </p>
                    <ProfileCard
                      profile={draft}
                      globalBadges={globalBadges}
                      globalRanks={resolvedGlobalRanks}
                      guildTag={previewGuildTag}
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
              </>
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
                              className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white text-xs font-semibold text-white hover:text-black border border-white/15 transition-colors cursor-pointer disabled:opacity-50"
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
                    className="mac-glass-button glass-sheen-layer px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add Account</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {savedAccounts.map((acc) => {
                    const isActive = acc.id === user.id;
                    const deco = getAvatarDecorationById(acc.avatarDecorationId);
                    const decoAsset = deco?.items?.[0]?.asset ?? null;

                    return (
                      <div
                        key={acc.id}
                        className={`mac-glass-subtle rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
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
                              className="mac-glass-button glass-sheen-layer px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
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
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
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

                <div className="mb-6 inline-flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/12">
                  <button
                    type="button"
                    onClick={() => switchVitroFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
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
                    {visibleDecorations.map((deco, idx) => {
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
                </div>
              </div>
            )}

            {activeTab === 'profile-effects' && (
              <div className="flex flex-col items-center">
                <h1
                  className="text-[20px] font-bold tracking-tight text-white mb-5 text-center"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Profile Effects
                </h1>

                <div className="w-full max-w-[300px]">
                  <ProfileCard
                    profile={draft}
                    globalBadges={globalBadges}
                    globalRanks={resolvedGlobalRanks}
                    effectIdOverride={previewedEffect.sku_id}
                  />
                </div>

                <div className="mt-5 text-center space-y-0.5">
                  <p className="text-sm font-semibold text-white">{previewedEffect.name}</p>
                  <p className="text-xs text-white/50 tabular-nums">
                    {previewedEffect.category_name} · {safeEffectIdx + 1} /{' '}
                    {visibleEffects.length}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous profile effect"
                    onClick={() =>
                      setPreviewEffectIndex((idx) =>
                        idx <= 0 ? visibleEffects.length - 1 : idx - 1,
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
                        profileEffectId: previewedEffect.sku_id,
                      }))
                    }
                    className={`min-w-[132px] h-10 px-6 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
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
                    onClick={() =>
                      setPreviewEffectIndex((idx) =>
                        idx >= visibleEffects.length - 1 ? 0 : idx + 1,
                      )
                    }
                    className="mac-glass-button w-10 h-10 rounded-xl flex items-center justify-center text-white cursor-pointer"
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

                {/* Profile Effects Grid: Name on top, Preview underneath (plays only on hover) */}
                <div className="w-full mt-8 pt-6 border-t border-white/10">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                    {visibleEffects.map((effect, idx) => {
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
                </div>
              </div>
            )}

            {activeTab === 'profile-frames' && (
              <div className="flex flex-col items-center">
                <h1
                  className="text-[20px] font-bold tracking-tight text-white mb-3 text-center"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Profile Frames
                </h1>

                <div className="mb-4 inline-flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/12">
                  <button
                    type="button"
                    onClick={() => switchVitroFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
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
                <div className="mb-3 inline-flex items-center gap-1 p-1 rounded-xl bg-black/50 border border-white/15">
                  <button
                    type="button"
                    onClick={() => {
                      setAnimationTargetTab('open');
                      setAnimationReplayNonce((n) => n + 1);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50 tabular-nums">
                    {UPDATE_LOG.length} Updates
                  </span>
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

            {activeTab === 'bot-auth' && (
              <div className="space-y-6">
                <div className="border-b border-white/10 pb-4">
                  <h1
                    className="text-[18px] font-bold tracking-tight text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    BotAUTH
                  </h1>
                  <p className="mt-1 text-xs text-white/55">
                    Bot accounts, application tokens, and automated integrations for your servers.
                  </p>
                </div>

                <div className="mac-glass-subtle rounded-xl p-8 border border-white/10 flex flex-col items-center text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/[0.07] border border-white/12 flex items-center justify-center text-white/85">
                    <Bot className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h2 className="text-base font-semibold text-white">Coming Soon</h2>
                    <p className="text-xs text-white/55 leading-relaxed">
                      BotAUTH is currently in development. Soon you will be able to create bot credentials and authorize apps for your servers here.
                    </p>
                  </div>
                </div>
              </div>
            )}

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
                <div className="pointer-events-auto discord-glass-popover w-full max-w-[660px] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-white">
                      Careful — you have unsaved changes!
                    </p>
                    {saveError && (
                      <p className="text-xs font-medium text-rose-300">{saveError}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/75 hover:text-white hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="px-4 py-1.5 rounded-lg text-xs font-semibold text-black bg-white hover:bg-neutral-200 border border-white transition-colors shadow-sm cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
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

    </div>
  );
}
