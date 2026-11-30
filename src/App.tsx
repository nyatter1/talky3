/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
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
  ensureDefaultServerAndMembership,
  isServerOwner,
  subscribeToDefaultServer,
  subscribeToPresence,
  subscribeToServerMembers,
  type PresenceRecord,
  type ServerProfile,
} from './lib/servers';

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
  const [server, setServer] = useState<ServerProfile>(() => createDefaultServerProfile());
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

  useEffect(() => {
    const sessionId = currentUser?.id ?? getSessionUserId();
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
    const unsubServer = subscribeToDefaultServer((liveServer) => {
      if (!active) return;
      setServer(liveServer);
    });
    const unsubMembers = subscribeToServerMembers((liveMembers) => {
      if (!active) return;
      setMembers(liveMembers);
    });
    const unsubPresence = subscribeToPresence((livePresence) => {
      if (!active) return;
      setPresence(livePresence);
    });
    const disconnectPresence = connectUserPresence(sessionId);

    return () => {
      active = false;
      unsubUser();
      unsubServer();
      unsubMembers();
      unsubPresence();
      disconnectPresence();
    };
  }, [currentUser?.id]);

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

  function navigateTo(next: Route, activeUser: UserProfile | null = currentUser) {
    if (
      (next === 'app' || next === 'settings' || next === 'server-settings') &&
      !activeUser
    ) {
      next = 'register';
    }
    if (next === 'server-settings' && !isServerOwner(activeUser, server)) {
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
              server={server}
              members={members}
              presence={presence}
              onOpenSettings={() => navigateTo('settings', currentUser)}
              onOpenServerSettings={() => navigateTo('server-settings', currentUser)}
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
          isServerOwner(currentUser, server) ? (
            <main className="relative z-10">
              <ServerSettingsPage
                user={currentUser}
                server={server}
                onServerUpdated={(updated) => setServer(updated)}
                onClose={() => navigateTo('app', currentUser)}
              />
            </main>
          ) : (
            <main className="relative z-10">
              <AppShellPage
                user={currentUser}
                server={server}
                members={members}
                presence={presence}
                onOpenSettings={() => navigateTo('settings', currentUser)}
                onOpenServerSettings={() => navigateTo('server-settings', currentUser)}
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
