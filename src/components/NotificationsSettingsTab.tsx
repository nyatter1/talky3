import { useEffect, useState } from 'react';
import { Bell, BellOff, Check, Volume2, VolumeX } from 'lucide-react';
import {
  getNotificationPermissionState,
  getTargetNotificationMode,
  loadNotificationPrefs,
  playNotificationChime,
  requestBrowserNotificationPermission,
  saveNotificationPrefs,
  setTargetNotificationMode,
  showPwaOrDesktopNotification,
  subscribeToNotificationPrefs,
  type NotificationPrefs,
  type TargetNotificationMode,
} from '../lib/notifications';
import type { ServerProfile } from '../lib/servers';

interface NotificationsSettingsTabProps {
  servers: ServerProfile[];
}

const MODE_OPTIONS: Array<{ id: TargetNotificationMode; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'mentions', label: '@Mentions' },
  { id: 'muted', label: 'Muted' },
];

export function NotificationsSettingsTab({ servers }: NotificationsSettingsTabProps) {
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState(),
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    return subscribeToNotificationPrefs(setPrefs);
  }, []);

  function updatePrefs(patch: Partial<NotificationPrefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveNotificationPrefs(next);
  }

  function showBriefNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => {
      setNotice((curr) => (curr === text ? null : curr));
    }, 2400);
  }

  async function handleEnableBrowser() {
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      updatePrefs({ desktopEnabled: true });
      showBriefNotice('Browser notifications enabled');
    } else if (res === 'denied') {
      showBriefNotice('Blocked in browser settings — allow notifications for this site');
    }
  }

  async function handleTestNotification() {
    if (permission === 'default') {
      const res = await requestBrowserNotificationPermission();
      setPermission(res);
    }
    const shown = await showPwaOrDesktopNotification({
      title: 'Talky Notifications',
      body: 'Alerts are working cleanly.',
      forceShow: true,
      tag: 'talky-test-notif',
    });
    if (!shown) {
      playNotificationChime();
      showBriefNotice('Sound tested (enable browser permission for popups)');
    } else {
      showBriefNotice('Sent test notification');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            className="text-[20px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Notifications
          </h1>
          <p className="text-xs text-white/50 mt-0.5">
            Control desktop popups, chime sounds, and per-server alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleTestNotification()}
          className="h-9 sm:h-8 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-white cursor-pointer"
        >
          Send Test Alert
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-white/90 flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Global Controls */}
      <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] divide-y divide-white/[0.07]">
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {prefs.desktopEnabled && permission === 'granted' ? (
              <Bell className="w-4 h-4 text-white/80 mt-0.5 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 text-white/45 mt-0.5 shrink-0" />
            )}
            <div>
              <p className="text-sm font-medium text-white">Desktop &amp; Mobile Alerts</p>
              <p className="text-xs text-white/45 mt-0.5">
                {permission === 'unsupported'
                  ? 'Not supported in this browser.'
                  : permission === 'denied'
                    ? 'Blocked in browser settings. Enable them in your site permissions.'
                    : permission === 'default'
                      ? 'Grant permission to get alerts when Talky is in the background.'
                      : 'Pop up notifications for new DMs and mentions.'}
              </p>
            </div>
          </div>

          {permission !== 'granted' && permission !== 'unsupported' ? (
            <button
              type="button"
              onClick={() => void handleEnableBrowser()}
              className="h-9 sm:h-8 px-3.5 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold shrink-0 cursor-pointer"
            >
              Allow Alerts
            </button>
          ) : (
            <button
              type="button"
              onClick={() => updatePrefs({ desktopEnabled: !prefs.desktopEnabled })}
              className={`h-9 sm:h-8 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                prefs.desktopEnabled
                  ? 'bg-white text-black'
                  : 'bg-white/[0.08] text-white/65 hover:text-white'
              }`}
            >
              {prefs.desktopEnabled ? 'On' : 'Off'}
            </button>
          )}
        </div>

        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {prefs.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-white/80 mt-0.5 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/45 mt-0.5 shrink-0" />
            )}
            <div>
              <p className="text-sm font-medium text-white">Message Chime</p>
              <p className="text-xs text-white/45 mt-0.5">
                Play a subtle two-note chime when a message arrives.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !prefs.soundEnabled;
              updatePrefs({ soundEnabled: next });
              if (next) playNotificationChime();
            }}
            className={`h-9 sm:h-8 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
              prefs.soundEnabled
                ? 'bg-white text-black'
                : 'bg-white/[0.08] text-white/65 hover:text-white'
            }`}
          >
            {prefs.soundEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Default Server Mode</p>
            <p className="text-xs text-white/45 mt-0.5">
              When turned on, new servers only ping you on direct @mentions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => updatePrefs({ mentionsOnlyDefault: !prefs.mentionsOnlyDefault })}
            className={`h-9 sm:h-8 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
              prefs.mentionsOnlyDefault
                ? 'bg-white text-black'
                : 'bg-white/[0.08] text-white/65 hover:text-white'
            }`}
          >
            {prefs.mentionsOnlyDefault ? '@Mentions only' : 'All messages'}
          </button>
        </div>
      </section>

      {/* Per-server Overrides */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-white/50">Server Alert Rules</h2>
          <span className="text-[11px] text-white/40 tabular-nums">
            {servers.length} {servers.length === 1 ? 'server' : 'servers'}
          </span>
        </div>

        {servers.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 text-xs text-white/45">
            Join a server to customize its alert level.
          </div>
        ) : (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] divide-y divide-white/[0.07]">
            {servers.map((srv) => {
              const mode = getTargetNotificationMode('server', srv.id, prefs);
              return (
                <div
                  key={srv.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {srv.iconUrl ? (
                      <img
                        src={srv.iconUrl}
                        alt={srv.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-white/[0.08] text-xs font-bold text-white flex items-center justify-center shrink-0">
                        {(srv.name || 'S').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span className="text-sm font-medium text-white truncate">
                      {srv.name}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-lg bg-white/[0.04] p-1 border border-white/[0.06] shrink-0">
                    {MODE_OPTIONS.map((opt) => {
                      const active = mode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const next = setTargetNotificationMode('server', srv.id, opt.id);
                            setPrefs(next);
                          }}
                          className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                            active
                              ? 'bg-white text-black'
                              : 'text-white/60 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
