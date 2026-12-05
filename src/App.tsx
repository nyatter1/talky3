/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Navbar } from './components/Navbar';
import { HeroTitle } from './components/HeroTitle';
import type { AuthMode } from './components/DiscordAuthPage';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { OfflineIndicator } from './components/PWAInstallModal';
import { GlobalCheatTokenBanner } from './components/GlobalCheatTokenBanner';
import { LiveEventHud } from './components/LiveEventHud';
import { LiveEventOverlay } from './components/LiveEventOverlay';
import { settleExpiredCheatTokenIfNeeded } from './lib/cheatMenu';
import { useLiveEventState } from './lib/liveEvent';

import type { ServerSettingsTab } from './components/ServerSettingsPage';
import type { SettingsTab } from './components/SettingsPage';

const DiscordAuthPage = lazy(() =>
  import('./components/DiscordAuthPage').then((m) => ({ default: m.DiscordAuthPage })),
);
const AppShellPage = lazy(() =>
  import('./components/AppShellPage').then((m) => ({ default: m.AppShellPage })),
);
const SettingsPage = lazy(() =>
  import('./components/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const ServerSettingsPage = lazy(() =>
  import('./components/ServerSettingsPage').then((m) => ({
    default: m.ServerSettingsPage,
  })),
);
import {
  BETA_MAX_ACCOUNTS,
  clearSessionCache,
  fetchUserById,
  getCurrentUser,
  getSavedAccounts,
  getSessionUserId,
  removeSavedAccount,
  subscribeToBetaAccountCount,
  subscribeToUser,
  switchToSavedAccount,
  type UserProfile,
  type UserStatus,
} from './lib/storage';
import {
  connectUserPresence,
  createDefaultServerProfile,
  ensureDefaultServerAndMembership,
  subscribeToPresence,
  subscribeToServerMembers,
  subscribeToUserServers,
  type PresenceRecord,
  type ServerProfile,
} from './lib/servers';
import { useDeveloperMode } from './lib/devMode';
import { mountTalkyDevConsoleApi } from './lib/devConsoleApi';
import { startBotRuntimeEngine } from './lib/botRuntime';
import { enforceOwnedServerBotsPolicy } from './lib/bots';
import { canAccessServerSettings } from './lib/roles';
import {
  subscribeToGlobalBadges,
  subscribeToPlatformAdminIds,
  type GlobalBadge,
} from './lib/badges';
import { subscribeToGlobalRanks, type GlobalRank } from './lib/ranks';
import {
  subscribeToCustomAccessories,
  type CustomAccessoryRecord,
} from './lib/customAccessories';

type Route = 'home' | 'login' | 'register' | 'app' | 'settings' | 'server-settings';

function getRouteFromHash(): Route {
  const hash = window.location.hash;
  if (hash === '#/login') return 'login';
  if (hash === '#/register') return 'register';
  if (hash === '#/app') return 'app';
  if (hash === '#/settings') return 'settings';
  if (hash === '#/server-settings') return 'server-settings';
  return 'home';
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => getCurrentUser());
  const [savedAccounts, setSavedAccounts] = useState<UserProfile[]>(() => getSavedAccounts());
  const [servers, setServers] = useState<ServerProfile[]>([]);
  const [activeServerId, setActiveServerId] = useState<string>('');
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [developerMode] = useDeveloperMode();
  const [presence, setPresence] = useState<Record<string, PresenceRecord>>({});
  const [globalBadges, setGlobalBadges] = useState<GlobalBadge[]>([]);
  const [globalRanks, setGlobalRanks] = useState<GlobalRank[]>([]);
  const [customAccessories, setCustomAccessories] = useState<CustomAccessoryRecord[]>([]);
  const [, setPlatformAdminIds] = useState<string[]>([]);
  const [betaAccountCount, setBetaAccountCount] = useState<number | null>(null);
  const [serverSettingsInitialTab, setServerSettingsInitialTab] =
    useState<ServerSettingsTab | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] =
    useState<SettingsTab | null>(null);
  const [openDmStoreNonce, setOpenDmStoreNonce] = useState(0);
  const [openArtStudioNonce, setOpenArtStudioNonce] = useState(0);
  const liveEventState = useLiveEventState();
  const [liveEventMuted, setLiveEventMuted] = useState(false);

  const userServersCacheRef = useRef<Map<string, ServerProfile[]>>(new Map());
  const userActiveServerRef = useRef<Map<string, string>>(new Map());
  const presenceMetaRef = useRef<{
    status: UserStatus;
    customStatusText: string;
    customStatusEmoji: string | null;
  }>({
    status: currentUser?.status ?? 'online',
    customStatusText: currentUser?.customStatusText ?? '',
    customStatusEmoji: currentUser?.customStatusEmoji ?? null,
  });

  useEffect(() => {
    presenceMetaRef.current = {
      status: currentUser?.status ?? 'online',
      customStatusText: currentUser?.customStatusText ?? '',
      customStatusEmoji: currentUser?.customStatusEmoji ?? null,
    };
  }, [
    currentUser?.status,
    currentUser?.customStatusText,
    currentUser?.customStatusEmoji,
  ]);

  const [route, setRoute] = useState<Route>(() => {
    const initial = getRouteFromHash();
    const savedUser = getCurrentUser();
    if (
      (initial === 'app' || initial === 'settings' || initial === 'server-settings') &&
      !savedUser
    ) {
      return 'login';
    }
    return initial;
  });

  const activeServer = useMemo(
    () =>
      servers.find((s) => s.id === activeServerId) ??
      servers[0] ??
      createDefaultServerProfile(),
    [servers, activeServerId],
  );

  useEffect(() => {
    if (servers.length === 0) {
      if (activeServerId !== '') {
        setActiveServerId('');
      }
      return;
    }
    if (!servers.some((s) => s.id === activeServerId)) {
      setActiveServerId(servers[0].id);
    }
  }, [servers, activeServerId]);

  useEffect(() => {
    if (route !== 'home' && route !== 'login' && route !== 'register') return;
    return subscribeToBetaAccountCount(setBetaAccountCount);
  }, [route]);

  useEffect(() => {
    if (!currentUser?.id) return;
    const sessionId = currentUser.id ?? getSessionUserId();
    if (!sessionId) return;

    let active = true;
    const applyLiveUser = (incoming: UserProfile) => {
      setCurrentUser((prev) => {
        if (prev && prev.id === incoming.id && JSON.stringify(prev) === JSON.stringify(incoming)) {
          return prev;
        }
        return incoming;
      });
      setSavedAccounts(getSavedAccounts());

      void settleExpiredCheatTokenIfNeeded(incoming).then((res) => {
        if (!active || !res.settled) return;
        setCurrentUser(res.user);
        setSavedAccounts(getSavedAccounts());
      });
    };

    fetchUserById(sessionId)
      .then((fresh) => {
        if (!active) return;
        if (!fresh) {
          clearSessionCache();
          setCurrentUser(null);
          const curr = getRouteFromHash();
          if (curr === 'app' || curr === 'settings' || curr === 'server-settings') {
            window.location.hash = '#/login';
            setRoute('login');
          }
          return;
        }
        applyLiveUser(fresh);
      })
      .catch(() => {
        // Keep cached user if offline momentarily
      });

    const unsubUser = subscribeToUser(sessionId, (liveUser) => {
      if (!active) return;
      if (liveUser) {
        applyLiveUser(liveUser);
      }
    });

    const cheatExpiryCheckTimer = window.setInterval(() => {
      const latest = devUserRef.current;
      if (!latest || latest.id !== sessionId) return;
      void settleExpiredCheatTokenIfNeeded(latest).then((res) => {
        if (!active || !res.settled) return;
        setCurrentUser(res.user);
        setSavedAccounts(getSavedAccounts());
      });
    }, 60_000);

    ensureDefaultServerAndMembership(sessionId).catch((err) => {
      console.warn('[Server] Failed to sync Talky HQ membership:', err);
    });
    enforceOwnedServerBotsPolicy().catch((err) => {
      console.warn('[Bots] Failed to enforce owned-server bot policy:', err);
    });
    const unsubServers = subscribeToUserServers(currentUser, (liveServers) => {
      if (!active) return;
      userServersCacheRef.current.set(sessionId, liveServers);
      setServers(liveServers);
    });
    const unsubPresence = subscribeToPresence((livePresence) => {
      if (!active) return;
      setPresence(livePresence);
    });
    const unsubBadges = subscribeToGlobalBadges((liveBadges) => {
      if (!active) return;
      setGlobalBadges(liveBadges);
    });
    const unsubRanks = subscribeToGlobalRanks((liveRanks) => {
      if (!active) return;
      setGlobalRanks(liveRanks);
    });
    const unsubPlatformAdmins = subscribeToPlatformAdminIds((ids) => {
      if (!active) return;
      setPlatformAdminIds(ids);
    });
    const unsubCustomAccessories = subscribeToCustomAccessories((items) => {
      if (!active) return;
      setCustomAccessories(items);
    });
    const disconnectPresence = connectUserPresence(sessionId, () => presenceMetaRef.current);

    return () => {
      active = false;
      window.clearInterval(cheatExpiryCheckTimer);
      unsubUser();
      unsubServers();
      unsubPresence();
      unsubBadges();
      unsubRanks();
      unsubPlatformAdmins();
      unsubCustomAccessories();
      disconnectPresence();
    };
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    if (!currentUser?.id || !activeServer.id) {
      setMembers([]);
      return;
    }
    let active = true;
    const unsubMembers = subscribeToServerMembers(activeServer.id, (liveMembers) => {
      if (!active) return;
      setMembers(liveMembers);
    });
    return () => {
      active = false;
      unsubMembers();
    };
  }, [currentUser?.id, activeServer.id]);

  useEffect(() => {
    function handleHashChange() {
      const next = getRouteFromHash();
      const savedUser = getCurrentUser();
      setCurrentUser(savedUser);
      if (
        (next === 'app' || next === 'settings' || next === 'server-settings') &&
        !savedUser
      ) {
        window.location.hash = '#/login';
        setRoute('login');
        return;
      }
      setRoute(next);
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (developerMode) {
      // Developer Mode ON: allow right-click Inspect and DevTools keyboard shortcuts
      return;
    }

    function handleGlobalContextMenu(e: MouseEvent) {
      e.preventDefault();
    }

    function handleBlockedKeyDown(e: KeyboardEvent) {
      const key = (e.key || '').toLowerCase();
      const code = e.code || '';
      const hasPrimary = e.ctrlKey || e.metaKey;
      const isInspectCombo =
        (e.ctrlKey && e.shiftKey) ||
        (e.metaKey && e.altKey) ||
        (e.metaKey && e.shiftKey);

      const isF12 = key === 'f12' || code === 'F12';
      const isViewSource = hasPrimary && (key === 'u' || code === 'KeyU');
      const isSavePage = hasPrimary && !e.altKey && (key === 's' || code === 'KeyS');
      const isInspectKey =
        isInspectCombo &&
        (key === 'i' ||
          key === 'j' ||
          key === 'c' ||
          key === 'k' ||
          key === 'e' ||
          code === 'KeyI' ||
          code === 'KeyJ' ||
          code === 'KeyC' ||
          code === 'KeyK' ||
          code === 'KeyE');

      if (isF12 || isViewSource || isSavePage || isInspectKey) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    document.addEventListener('contextmenu', handleGlobalContextMenu);
    window.addEventListener('keydown', handleBlockedKeyDown, true);
    return () => {
      document.removeEventListener('contextmenu', handleGlobalContextMenu);
      window.removeEventListener('keydown', handleBlockedKeyDown, true);
    };
  }, [developerMode]);

  const devUserRef = useRef<UserProfile | null>(currentUser);
  const devServersRef = useRef<ServerProfile[]>(servers);
  const devActiveServerRef = useRef<ServerProfile>(activeServer);
  const devMembersRef = useRef<UserProfile[]>(members);

  useEffect(() => {
    devUserRef.current = currentUser;
  }, [currentUser]);
  useEffect(() => {
    devServersRef.current = servers;
  }, [servers]);
  useEffect(() => {
    devActiveServerRef.current = activeServer;
  }, [activeServer]);
  useEffect(() => {
    devMembersRef.current = members;
  }, [members]);

  useEffect(() => {
    return mountTalkyDevConsoleApi(developerMode, {
      getUser: () => devUserRef.current,
      getServers: () => devServersRef.current,
      getActiveServer: () =>
        devActiveServerRef.current?.id ? devActiveServerRef.current : null,
      getMembers: () => devMembersRef.current,
      selectServer: (serverId) => setActiveServerId(serverId),
      onServerCreated: (created) => {
        setServers((prev) =>
          prev.some((s) => s.id === created.id) ? prev : [...prev, created],
        );
        setActiveServerId(created.id);
      },
    });
  }, [developerMode]);

  const botRuntimeRef = useRef<ReturnType<typeof startBotRuntimeEngine> | null>(null);
  const botRuntimeUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      botRuntimeRef.current?.stop();
      botRuntimeRef.current = null;
      botRuntimeUserIdRef.current = null;
      return;
    }
    if (
      botRuntimeRef.current &&
      botRuntimeUserIdRef.current !== currentUser.id
    ) {
      botRuntimeRef.current.stop();
      botRuntimeRef.current = null;
    }
    if (!botRuntimeRef.current) {
      botRuntimeUserIdRef.current = currentUser.id;
      botRuntimeRef.current = startBotRuntimeEngine({
        currentUser,
        servers,
        presence,
      });
    } else {
      botRuntimeRef.current.update({
        currentUser,
        servers,
        presence,
      });
    }
  }, [currentUser, servers, presence]);

  useEffect(() => {
    return () => {
      botRuntimeRef.current?.stop();
      botRuntimeRef.current = null;
      botRuntimeUserIdRef.current = null;
    };
  }, []);

  function navigateTo(
    next: Route,
    activeUser: UserProfile | null = currentUser,
    targetServer: ServerProfile = activeServer,
  ) {
    if (
      (next === 'app' || next === 'settings' || next === 'server-settings') &&
      !activeUser
    ) {
      next = 'login';
    }
    if (
      next === 'server-settings' &&
      (!targetServer?.id || !canAccessServerSettings(activeUser, targetServer))
    ) {
      next = 'app';
    }
    const nextHash = next === 'home' ? '#/' : `#/${next}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }

  function handleSwitchAccount(targetUserId: string) {
    if (currentUser?.id) {
      userServersCacheRef.current.set(currentUser.id, servers);
      userActiveServerRef.current.set(currentUser.id, activeServerId);
    }
    const targetUser = switchToSavedAccount(targetUserId);
    if (!targetUser) return;

    const cachedServers = userServersCacheRef.current.get(targetUser.id);
    if (cachedServers) {
      setServers(cachedServers);
    } else {
      setServers([]);
    }
    const cachedActiveServer = userActiveServerRef.current.get(targetUser.id);
    const nextServerId = cachedActiveServer || cachedServers?.[0]?.id || '';
    setActiveServerId(nextServerId);

    setCurrentUser(targetUser);
    setSavedAccounts(getSavedAccounts());

    if (route === 'server-settings') {
      const nextSrv =
        cachedServers?.find((s) => s.id === nextServerId) ??
        createDefaultServerProfile();
      if (!nextSrv.id || !canAccessServerSettings(targetUser, nextSrv)) {
        navigateTo('app', targetUser, nextSrv);
      }
    }
  }

  function handleAccountAdded(newUser: UserProfile) {
    if (currentUser?.id) {
      userServersCacheRef.current.set(currentUser.id, servers);
      userActiveServerRef.current.set(currentUser.id, activeServerId);
    }
    setCurrentUser(newUser);
    setSavedAccounts(getSavedAccounts());
    if (route === 'login' || route === 'register' || route === 'home') {
      navigateTo('app', newUser);
    } else if (route === 'server-settings') {
      navigateTo('app', newUser);
    }
  }

  function handleRemoveAccount(targetUserId: string) {
    userServersCacheRef.current.delete(targetUserId);
    userActiveServerRef.current.delete(targetUserId);
    const { nextActiveUser, accounts } = removeSavedAccount(targetUserId);
    setSavedAccounts(accounts);
    setCurrentUser(nextActiveUser);

    if (!nextActiveUser) {
      navigateTo('login', null);
      return;
    }

    const cachedServers = userServersCacheRef.current.get(nextActiveUser.id);
    if (cachedServers) {
      setServers(cachedServers);
    } else {
      setServers([]);
    }
    const nextServerId =
      userActiveServerRef.current.get(nextActiveUser.id) ||
      cachedServers?.[0]?.id ||
      '';
    setActiveServerId(nextServerId);

    if (route === 'server-settings') {
      navigateTo('app', nextActiveUser);
    }
  }

  const handleUserUpdatedStable = useCallback((updated: UserProfile) => {
    setCurrentUser(updated);
    setSavedAccounts(getSavedAccounts());
  }, []);

  const handleSelectServerStable = useCallback((serverId: string) => {
    setActiveServerId(serverId);
  }, []);

  const handleServerUpdatedStable = useCallback((updated: ServerProfile) => {
    setServers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }, []);

  const handleServerCreatedStable = useCallback((created: ServerProfile) => {
    setServers((prev) =>
      prev.some((s) => s.id === created.id) ? prev : [...prev, created],
    );
    setActiveServerId(created.id);
  }, []);

  const handleOpenSettingsStable = useCallback(
    (tab?: SettingsTab) => {
      setSettingsInitialTab(tab ?? null);
      navigateTo('settings', devUserRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleOpenServerSettingsStable = useCallback(
    (tab?: ServerSettingsTab) => {
      setServerSettingsInitialTab(tab ?? null);
      navigateTo('server-settings', devUserRef.current, devActiveServerRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // When the Live Event starts for a signed-in user, return them to the live server screen right before the crack
  const prevEventPhaseRef = useRef(liveEventState.phase);
  useEffect(() => {
    const prev = prevEventPhaseRef.current;
    prevEventPhaseRef.current = liveEventState.phase;
    if (
      prev !== 'live' &&
      liveEventState.phase === 'live' &&
      currentUser &&
      (route === 'settings' || route === 'server-settings')
    ) {
      setSettingsInitialTab(null);
      setServerSettingsInitialTab(null);
      navigateTo('app', currentUser, activeServer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveEventState.phase, currentUser?.id, route]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-dvh bg-[#050505] text-white overflow-x-hidden">
        {/* Monochrome ambient spotlight backdrop (pure radial-gradient, zero blur lag) */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute -top-[22%] left-[8%] w-[680px] h-[680px] rounded-full opacity-50"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 255, 255, 0.055) 0%, rgba(5, 5, 5, 0) 68%)',
            }}
          />
          <div
            className="absolute top-[25%] -right-[12%] w-[620px] h-[620px] rounded-full opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 255, 255, 0.04) 0%, rgba(5, 5, 5, 0) 68%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28"
            style={{
              background:
                'linear-gradient(to top, rgba(255, 255, 255, 0.025), transparent)',
            }}
          />
        </div>

        <SnowfallOverlay />

        {route === 'home' ? (
          <>
            <Navbar
              isSignedIn={Boolean(currentUser)}
              onOpenLogin={() => {
                if (currentUser) {
                  navigateTo('app', currentUser);
                } else {
                  navigateTo('login');
                }
              }}
            />
            <main className="relative z-10">
              <HeroTitle
                betaCount={betaAccountCount}
                maxBetaCount={BETA_MAX_ACCOUNTS}
                isSignedIn={Boolean(currentUser)}
                onPrimaryAction={() => {
                  if (currentUser) {
                    navigateTo('app', currentUser);
                  } else {
                    navigateTo('login');
                  }
                }}
                onCreateAccount={() => navigateTo('register')}
              />
            </main>
          </>
        ) : (route === 'app' ||
            route === 'settings' ||
            route === 'server-settings') &&
          currentUser ? (
          <main className="relative z-10">
            <Suspense fallback={<div className="h-dvh w-full bg-[#050505]" />}>
              <AppShellPage
                user={currentUser}
                savedAccounts={savedAccounts}
                servers={servers}
                server={activeServer}
                members={members}
                presence={presence}
                globalBadges={globalBadges}
                globalRanks={globalRanks}
                customAccessories={customAccessories}
                openDmStoreNonce={openDmStoreNonce}
                openArtStudioNonce={openArtStudioNonce}
                onUserUpdated={handleUserUpdatedStable}
                onSelectServer={handleSelectServerStable}
                onServerUpdated={handleServerUpdatedStable}
                onServerCreated={handleServerCreatedStable}
                onSwitchAccount={handleSwitchAccount}
                onAccountAdded={handleAccountAdded}
                onRemoveAccount={handleRemoveAccount}
                onOpenSettings={handleOpenSettingsStable}
                onOpenServerSettings={handleOpenServerSettingsStable}
              />
            </Suspense>

            <AnimatePresence>
              {route === 'settings' && (
                <motion.div
                  key="settings-overlay"
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  style={{ willChange: 'transform, opacity' }}
                  className="fixed inset-0 z-50 bg-[#050505]/95"
                >
                  <Suspense fallback={<div className="h-dvh w-full bg-[#080808]/95" />}>
                    <SettingsPage
                      user={currentUser}
                      servers={servers}
                      savedAccounts={savedAccounts}
                      globalBadges={globalBadges}
                      globalRanks={globalRanks}
                      customAccessories={customAccessories}
                      initialTab={settingsInitialTab}
                      onOpenStore={() => {
                        setSettingsInitialTab(null);
                        navigateTo('app', currentUser);
                        setOpenDmStoreNonce((n) => n + 1);
                      }}
                      onOpenArtStudio={() => {
                        setSettingsInitialTab(null);
                        navigateTo('app', currentUser);
                        setOpenArtStudioNonce((n) => n + 1);
                      }}
                      onUserUpdated={(updated) => {
                        setCurrentUser(updated);
                        setSavedAccounts(getSavedAccounts());
                      }}
                      onSwitchAccount={handleSwitchAccount}
                      onAccountAdded={handleAccountAdded}
                      onRemoveAccount={handleRemoveAccount}
                      onClose={() => {
                        setSettingsInitialTab(null);
                        navigateTo('app', currentUser);
                      }}
                    />
                  </Suspense>
                </motion.div>
              )}

              {route === 'server-settings' &&
                Boolean(activeServer.id) &&
                canAccessServerSettings(currentUser, activeServer) && (
                  <motion.div
                    key="server-settings-overlay"
                    initial={{ opacity: 0, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    style={{ willChange: 'transform, opacity' }}
                    className="fixed inset-0 z-50 bg-[#050505]/95"
                  >
                    <Suspense fallback={<div className="h-dvh w-full bg-[#080808]/95" />}>
                      <ServerSettingsPage
                        user={currentUser}
                        server={activeServer}
                        members={members}
                        initialTab={serverSettingsInitialTab}
                        onUserUpdated={(updated) => {
                          setCurrentUser(updated);
                          setSavedAccounts(getSavedAccounts());
                        }}
                        onServerUpdated={(updated) =>
                          setServers((prev) =>
                            prev.map((s) => (s.id === updated.id ? updated : s)),
                          )
                        }
                        onServerDeleted={(deletedId) => {
                          setServerSettingsInitialTab(null);
                          const remaining = servers.filter((s) => s.id !== deletedId);
                          setServers(remaining);
                          const nextSrv = remaining[0] ?? createDefaultServerProfile();
                          setActiveServerId(nextSrv.id);
                          navigateTo('app', currentUser, nextSrv);
                        }}
                        onClose={() => {
                          setServerSettingsInitialTab(null);
                          navigateTo('app', currentUser);
                        }}
                      />
                    </Suspense>
                  </motion.div>
                )}
            </AnimatePresence>
          </main>
        ) : (
          <main className="relative z-10">
            <Suspense fallback={<div className="h-dvh w-full bg-[#050505]" />}>
              <DiscordAuthPage
                mode={(route === 'login' ? 'login' : 'register') as AuthMode}
                betaCount={betaAccountCount}
                onChangeMode={(mode) => navigateTo(mode)}
                onBackHome={() => navigateTo('home')}
                onAuthSuccess={(user) => {
                  handleAccountAdded(user);
                  navigateTo('app', user);
                }}
              />
            </Suspense>
          </main>
        )}

        {currentUser && <GlobalCheatTokenBanner />}
        <LiveEventHud
          liveState={liveEventState}
          currentUser={currentUser}
          muted={liveEventMuted}
          onToggleMute={() => setLiveEventMuted((v) => !v)}
        />
        <LiveEventOverlay
          liveState={liveEventState}
          currentUser={currentUser}
          muted={liveEventMuted}
          onToggleMute={() => setLiveEventMuted((v) => !v)}
          onUnlockAudio={() => setLiveEventMuted(false)}
        />
        <OfflineIndicator />
      </div>
    </MotionConfig>
  );
}
