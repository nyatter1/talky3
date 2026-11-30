/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { HeroTitle } from './components/HeroTitle';
import { GlassShowcase } from './components/GlassShowcase';
import { DiscordAuthPage, type AuthMode } from './components/DiscordAuthPage';
import { AppShellPage } from './components/AppShellPage';
import { SettingsPage } from './components/SettingsPage';
import { ServerSettingsPage } from './components/ServerSettingsPage';
import {
  clearSessionCache,
  fetchUserById,
  getCurrentUser,
  getSessionUserId,
  subscribeToUser,
  type UserProfile,
} from './lib/storage';
import {
  connectUserPresence,
  createDefaultServerProfile,
  DEFAULT_SERVER_ID,
  ensureDefaultServerAndMembership,
  subscribeToPresence,
  subscribeToServerMembers,
  subscribeToUserServers,
  syncUserPresence,
  type PresenceRecord,
  type ServerProfile,
} from './lib/servers';
import { canManageServer } from './lib/roles';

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
  const [servers, setServers] = useState<ServerProfile[]>(() => [
    createDefaultServerProfile(),
  ]);
  const [activeServerId, setActiveServerId] = useState<string>(DEFAULT_SERVER_ID);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [presence, setPresence] = useState<Record<string, PresenceRecord>>({});

  const [route, setRoute] = useState<Route>(() => {
    const initial = getRouteFromHash();
    const savedUser = getCurrentUser();
    if (
      (initial === 'app' || initial === 'settings' || initial === 'server-settings') &&
      !savedUser
    ) {
      return 'register';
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
    if (!servers.some((s) => s.id === activeServerId) && servers[0]) {
      setActiveServerId(servers[0].id);
    }
  }, [servers, activeServerId]);

  useEffect(() => {
    if (!currentUser?.id) return;
    const sessionId = currentUser.id ?? getSessionUserId();
    if (!sessionId) return;

    let active = true;
    fetchUserById(sessionId)
      .then((fresh) => {
        if (!active) return;
        if (!fresh) {
          clearSessionCache();
          setCurrentUser(null);
          const curr = getRouteFromHash();
          if (curr === 'app' || curr === 'settings' || curr === 'server-settings') {
            window.location.hash = '#/register';
            setRoute('register');
          }
          return;
        }
        setCurrentUser(fresh);
      })
      .catch(() => {
        // Keep cached user if offline momentarily
      });

    const unsubUser = subscribeToUser(sessionId, (liveUser) => {
      if (!active) return;
      if (liveUser) {
        setCurrentUser(liveUser);
      }
    });

    ensureDefaultServerAndMembership(sessionId).catch(() => {});
    const unsubServers = subscribeToUserServers(currentUser, (liveServers) => {
      if (!active) return;
      setServers(liveServers);
    });
    const unsubPresence = subscribeToPresence((livePresence) => {
      if (!active) return;
      setPresence(livePresence);
    });
    const disconnectPresence = connectUserPresence(
      sessionId,
      currentUser.status,
      currentUser.customStatus,
    );

    return () => {
      active = false;
      unsubUser();
      unsubServers();
      unsubPresence();
      disconnectPresence();
    };
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    if (!currentUser?.id) return;
    syncUserPresence(currentUser.id, currentUser.status, currentUser.customStatus);
  }, [currentUser?.id, currentUser?.status, currentUser?.customStatus]);

  useEffect(() => {
    if (!currentUser?.id) return;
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
        window.location.hash = '#/register';
        setRoute('register');
        return;
      }
      setRoute(next);
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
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
      next = 'register';
    }
    if (next === 'server-settings' && !canManageServer(activeUser, targetServer)) {
      next = 'app';
    }
    const nextHash = next === 'home' ? '#/' : `#/${next}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#050505] text-white overflow-x-hidden">
        {/* Deep dark monochrome ambient backdrop for macOS frosted glass refraction */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute -top-[20%] left-[12%] w-[640px] h-[640px] rounded-full opacity-35 blur-[140px]"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 255, 255, 0.14) 0%, rgba(20, 20, 20, 0) 70%)',
            }}
          />
          <div
            className="absolute top-[35%] -right-[10%] w-[580px] h-[580px] rounded-full opacity-30 blur-[150px]"
            style={{
              background:
                'radial-gradient(circle, rgba(200, 200, 200, 0.12) 0%, rgba(15, 15, 15, 0) 70%)',
            }}
          />
          <div
            className="absolute -bottom-[15%] left-[30%] w-[700px] h-[520px] rounded-full opacity-25 blur-[160px]"
            style={{
              background:
                'radial-gradient(circle, rgba(160, 160, 160, 0.12) 0%, rgba(5, 5, 5, 0) 72%)',
            }}
          />
        </div>

        {route === 'home' ? (
          <>
            <Navbar
              onOpenLogin={() => {
                if (currentUser) {
                  navigateTo('app', currentUser);
                } else {
                  navigateTo('login');
                }
              }}
            />
            <main className="relative z-10">
              <HeroTitle />
              <GlassShowcase userEmail={currentUser?.email ?? null} />
            </main>
          </>
        ) : route === 'app' && currentUser ? (
          <main className="relative z-10">
            <AppShellPage
              user={currentUser}
              servers={servers}
              server={activeServer}
              members={members}
              presence={presence}
              onSelectServer={(serverId) => setActiveServerId(serverId)}
              onServerCreated={(created) => {
                setServers((prev) =>
                  prev.some((s) => s.id === created.id) ? prev : [...prev, created],
                );
                setActiveServerId(created.id);
              }}
              onUserUpdated={(updated) => setCurrentUser(updated)}
              onOpenSettings={() => navigateTo('settings', currentUser)}
              onOpenServerSettings={() =>
                navigateTo('server-settings', currentUser, activeServer)
              }
            />
          </main>
        ) : route === 'settings' && currentUser ? (
          <main className="relative z-10">
            <SettingsPage
              user={currentUser}
              onUserUpdated={(updated) => setCurrentUser(updated)}
              onClose={() => navigateTo('app', currentUser)}
            />
          </main>
        ) : route === 'server-settings' && currentUser ? (
          canManageServer(currentUser, activeServer) ? (
            <main className="relative z-10">
              <ServerSettingsPage
                user={currentUser}
                server={activeServer}
                members={members}
                onServerUpdated={(updated) =>
                  setServers((prev) =>
                    prev.map((s) => (s.id === updated.id ? updated : s)),
                  )
                }
                onServerDeleted={(deletedId) => {
                  setServers((prev) => prev.filter((s) => s.id !== deletedId));
                  setActiveServerId(DEFAULT_SERVER_ID);
                  navigateTo('app', currentUser, createDefaultServerProfile());
                }}
                onClose={() => navigateTo('app', currentUser)}
              />
            </main>
          ) : (
            <main className="relative z-10">
              <AppShellPage
                user={currentUser}
                servers={servers}
                server={activeServer}
                members={members}
                presence={presence}
                onSelectServer={(serverId) => setActiveServerId(serverId)}
                onServerCreated={(created) => {
                  setServers((prev) =>
                    prev.some((s) => s.id === created.id) ? prev : [...prev, created],
                  );
                  setActiveServerId(created.id);
                }}
                onUserUpdated={(updated) => setCurrentUser(updated)}
                onOpenSettings={() => navigateTo('settings', currentUser)}
                onOpenServerSettings={() =>
                  navigateTo('server-settings', currentUser, activeServer)
                }
              />
            </main>
          )
        ) : (
          <main className="relative z-10">
            <DiscordAuthPage
              mode={(route === 'login' ? 'login' : 'register') as AuthMode}
              onChangeMode={(mode) => navigateTo(mode)}
              onAuthSuccess={(user) => {
                setCurrentUser(user);
                navigateTo('app', user);
              }}
            />
          </main>
        )}
      </div>
    </MotionConfig>
  );
}
