import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Calendar, Hash, Headphones, MessageCircle, Snowflake, Volume2 } from 'lucide-react';
import { BETA_MAX_ACCOUNTS } from '../lib/storage';
import { getChristmasCountdown, triggerSnowBurst, useSnowMode } from '../lib/snowfall';
import {
  PRESET_SITE_THEMES,
  getActiveSiteTheme,
  setActiveSiteThemeId,
  subscribeToSiteTheme,
  type SiteTheme,
} from '../lib/siteThemes';

interface HeroTitleProps {
  betaCount: number | null;
  maxBetaCount?: number;
  isSignedIn?: boolean;
  onPrimaryAction?: () => void;
  onCreateAccount?: () => void;
  onOpenInstall?: () => void;
}

type PreviewChannelId = 'general' | 'events' | 'late-night';

const PREVIEW_CHANNELS: Array<{
  id: PreviewChannelId;
  label: string;
  kind: 'text' | 'events' | 'voice';
  topic: string;
  messages: Array<{ author: string; time: string; text: string }>;
}> = [
  {
    id: 'general',
    label: 'general',
    kind: 'text',
    topic: 'Main hangout room',
    messages: [
      {
        author: 'Maya',
        time: '9:14 PM',
        text: 'Switched my theme to Christmas Pine and it actually looks clean.',
      },
      {
        author: 'Devon',
        time: '9:15 PM',
        text: 'Drop the share code, I want to try it on mine.',
      },
      {
        author: 'Sam',
        time: '9:16 PM',
        text: 'Hopping into voice after dinner if anyone is running games.',
      },
    ],
  },
  {
    id: 'events',
    label: 'events',
    kind: 'events',
    topic: 'Upcoming hangouts & RSVPs',
    messages: [
      {
        author: 'Friday Movie Night',
        time: 'Tomorrow · 8:00 PM',
        text: 'Voice Lounge · 11 going · 3 maybe',
      },
      {
        author: 'Late Night Arcade',
        time: 'Sat · 10:30 PM',
        text: 'Minigames Hub · 7 going · High score reset at midnight',
      },
    ],
  },
  {
    id: 'late-night',
    label: 'late-night',
    kind: 'voice',
    topic: 'Voice channel · 3 connected',
    messages: [
      {
        author: 'Jordan',
        time: 'Speaking',
        text: 'Sharing screen — picking the next map.',
      },
      {
        author: 'Tessa',
        time: 'Connected',
        text: 'Muted for a sec, grabbing coffee.',
      },
      {
        author: 'Devon',
        time: 'Connected',
        text: 'Audio is crystal clear tonight.',
      },
    ],
  },
];

function LaunchCountdown() {
  const [countdown, setCountdown] = useState(() => getChristmasCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getChristmasCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return <span className="tabular-nums">{countdown.label}</span>;
}

export function HeroTitle({
  betaCount,
  maxBetaCount = BETA_MAX_ACCOUNTS,
  isSignedIn = false,
  onPrimaryAction,
  onCreateAccount,
  onOpenInstall,
}: HeroTitleProps) {
  const [activeChannel, setActiveChannel] = useState<PreviewChannelId>('general');
  const [activeTheme, setActiveTheme] = useState<SiteTheme>(() => getActiveSiteTheme());
  const [snowMode, , cycleSnow] = useSnowMode();

  useEffect(() => {
    return subscribeToSiteTheme((theme) => setActiveTheme(theme));
  }, []);

  const safeCount =
    betaCount !== null ? Math.min(maxBetaCount, Math.max(0, betaCount)) : null;
  const isFull = safeCount !== null && safeCount >= maxBetaCount;
  const spotsLeft = safeCount !== null ? Math.max(0, maxBetaCount - safeCount) : null;
  const progressPct =
    safeCount !== null && maxBetaCount > 0
      ? Math.min(100, Math.round((safeCount / maxBetaCount) * 100))
      : 0;

  const currentPreview =
    PREVIEW_CHANNELS.find((c) => c.id === activeChannel) ?? PREVIEW_CHANNELS[0];

  const featuredThemes = PRESET_SITE_THEMES.slice(0, 6);

  return (
    <div className="min-h-dvh w-full text-white">
      {/* Hero Section */}
      <section
        id="top"
        className="mx-auto max-w-6xl px-5 sm:px-8 pt-28 sm:pt-32 pb-16 sm:pb-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-12 lg:gap-14 items-center">
          {/* Left Editorial Column */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => triggerSnowBurst()}
                title="Trigger snow flurry"
                className="shrink-0 cursor-pointer focus:outline-none"
              >
                <img
                  src="/logo.png?v=5"
                  alt="Talky"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 object-contain"
                />
              </button>
              <div className="text-xs text-white/50 tabular-nums">
                <span>Winter Edition</span>
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                <LaunchCountdown />
              </div>
            </div>

            <div className="space-y-4">
              <h1
                className="font-bold tracking-tight text-white leading-[1.06]"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(2.35rem, 4.4vw, 3.85rem)',
                  textWrap: 'balance',
                }}
              >
                Your servers, voice, and DMs without the noise.
              </h1>

              <p className="text-[15px] sm:text-base text-white/60 leading-relaxed max-w-[46ch]">
                Built for small crews who want fast chat, working voice rooms, scheduled hangouts, and shareable themes that actually make the app yours.
              </p>
            </div>

            {/* Primary CTA Row */}
            {onPrimaryAction && (
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="group h-11 px-6 rounded-lg bg-white hover:bg-neutral-200 text-black text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <span>{isSignedIn ? 'Open Talky' : 'Sign in'}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>

                {!isSignedIn && onCreateAccount && !isFull && (
                  <button
                    type="button"
                    onClick={onCreateAccount}
                    className="h-11 px-2 text-sm font-medium text-white/75 hover:text-white underline underline-offset-4 decoration-white/25 hover:decoration-white/70 cursor-pointer transition-colors"
                  >
                    Create account
                  </button>
                )}
              </div>
            )}

            {/* Unboxed Live Signup Progress */}
            <div className="pt-2 max-w-[280px] space-y-2 tabular-nums">
              <div className="flex items-center justify-between text-xs text-white/55">
                <span className="text-white/90 font-medium">
                  {safeCount !== null ? `${safeCount} / ${maxBetaCount}` : `— / ${maxBetaCount}`} joined
                </span>
                <span className={isFull ? 'text-rose-300 font-medium' : ''}>
                  {isFull ? 'Beta full' : `${spotsLeft !== null ? spotsLeft : '—'} spots left`}
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    isFull ? 'bg-rose-400' : ''
                  }`}
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: isFull ? undefined : activeTheme.tokens.accent,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right Live Interactive Client Preview */}
          <div id="preview" className="scroll-mt-24">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl overflow-hidden border"
              style={{
                backgroundColor: activeTheme.tokens.bg,
                borderColor: activeTheme.tokens.border,
              }}
            >
              {/* Window Top Strip */}
              <div
                className="h-10 px-4 flex items-center justify-between border-b text-xs text-white/55"
                style={{
                  backgroundColor: activeTheme.tokens.rail,
                  borderColor: activeTheme.tokens.border,
                }}
              >
                <span className="font-medium text-white/85 truncate">
                  Talky · Winter Lounge
                </span>
                <span className="tabular-nums text-[11px] text-white/40">
                  {activeTheme.name}
                </span>
              </div>

              <div className="grid grid-cols-[64px_150px_minmax(0,1fr)] sm:grid-cols-[56px_170px_minmax(0,1fr)] h-[320px] sm:h-[348px]">
                {/* Server Rail */}
                <div
                  className="border-r flex flex-col items-center gap-2.5 py-3"
                  style={{
                    backgroundColor: activeTheme.tokens.rail,
                    borderColor: activeTheme.tokens.border,
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-black"
                    style={{ backgroundColor: activeTheme.tokens.accent }}
                  >
                    W
                  </div>
                  <div className="w-6 h-px bg-white/10" />
                  <div className="w-9 h-9 rounded-full bg-white/[0.08] flex items-center justify-center text-white/70">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-xs font-semibold text-white/55">
                    N
                  </div>
                  <div className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-xs font-semibold text-white/55">
                    A
                  </div>
                </div>

                {/* Channel Sidebar */}
                <div
                  className="border-r p-2.5 flex flex-col justify-between"
                  style={{
                    backgroundColor: activeTheme.tokens.sidebar,
                    borderColor: activeTheme.tokens.border,
                  }}
                >
                  <div className="space-y-1">
                    <p className="px-2 pb-1 text-[11px] font-medium text-white/40">
                      Channels
                    </p>
                    {PREVIEW_CHANNELS.map((ch) => {
                      const active = ch.id === activeChannel;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setActiveChannel(ch.id)}
                          className={`w-full h-9 px-2.5 rounded-lg flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white/[0.11] text-white'
                              : 'text-white/55 hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          {ch.kind === 'events' ? (
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                          ) : ch.kind === 'voice' ? (
                            <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Hash className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">{ch.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Mini Voice Bar */}
                  <div className="rounded-lg bg-white/[0.04] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] text-white/60">
                    <span className="truncate">Voice ready</span>
                    <Headphones className="w-3.5 h-3.5 shrink-0 text-white/45" />
                  </div>
                </div>

                {/* Chat Canvas */}
                <div
                  className="flex flex-col min-w-0"
                  style={{ backgroundColor: activeTheme.tokens.chat }}
                >
                  <div
                    className="h-11 px-4 border-b flex items-center justify-between gap-2 shrink-0"
                    style={{ borderColor: activeTheme.tokens.border }}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-white truncate">
                        {currentPreview.kind === 'text'
                          ? `#${currentPreview.label}`
                          : currentPreview.label}
                      </span>
                      <span className="text-white/25 hidden sm:inline" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[11px] text-white/45 truncate hidden sm:inline">
                        {currentPreview.topic}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 p-4 space-y-4 overflow-hidden">
                    {currentPreview.messages.map((msg, idx) => (
                      <div key={`${currentPreview.id}-${idx}`} className="flex items-start gap-2.5">
                        <div
                          className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold"
                          style={{
                            backgroundColor:
                              idx === 0
                                ? activeTheme.tokens.accentSoft
                                : 'rgba(255,255,255,0.08)',
                            color: idx === 0 ? activeTheme.tokens.accent : '#ffffff',
                          }}
                        >
                          {msg.author.slice(0, 1)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-white truncate">
                              {msg.author}
                            </span>
                            <span className="text-[11px] text-white/40 tabular-nums shrink-0">
                              {msg.time}
                            </span>
                          </div>
                          <p className="text-xs text-white/70 leading-relaxed mt-0.5">
                            {msg.text}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="px-4 pb-3 shrink-0">
                    <div
                      className="h-9 px-3 rounded-lg border flex items-center text-xs text-white/35"
                      style={{
                        backgroundColor: activeTheme.tokens.card,
                        borderColor: activeTheme.tokens.border,
                      }}
                    >
                      Message #{currentPreview.label}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Live Theme Switcher Band */}
      <section
        id="themes"
        className="scroll-mt-20 border-t border-white/[0.06] mx-auto max-w-6xl px-5 sm:px-8 py-14 sm:py-16"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="space-y-2 max-w-xl">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Pick a theme right here.
            </h2>
            <p className="text-sm text-white/55">
              It updates the entire site immediately. Build your own inside Settings and share a code with friends—servers with custom themes keep their look.
            </p>
          </div>
          <span className="text-xs text-white/45 tabular-nums shrink-0">
            Active: {activeTheme.name}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {featuredThemes.map((t) => {
            const selected = activeTheme.id === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveSiteThemeId(t.id)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-2.5 ${
                  selected
                    ? 'border-white/55 bg-white/[0.08]'
                    : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
                }`}
              >
                <div className="flex h-6 rounded-md overflow-hidden border border-white/10">
                  <span className="flex-1" style={{ backgroundColor: t.tokens.bg }} />
                  <span className="flex-1" style={{ backgroundColor: t.tokens.sidebar }} />
                  <span className="flex-1" style={{ backgroundColor: t.tokens.chat }} />
                  <span className="w-3" style={{ backgroundColor: t.tokens.accent }} />
                </div>
                <span className="block text-xs font-medium text-white truncate">
                  {t.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Capabilities List (Clean Hairline Rows, Zero Card Triad Clichés) */}
      <section
        id="features"
        className="scroll-mt-20 border-t border-white/[0.06] mx-auto max-w-6xl px-5 sm:px-8 py-14 sm:py-20"
      >
        <div className="divide-y divide-white/[0.07]">
          <div className="py-7 grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-3 md:gap-10">
            <h3 className="text-base font-semibold text-white">
              01. Voice rooms &amp; quiet DMs
            </h3>
            <p className="text-sm text-white/60 leading-relaxed max-w-2xl">
              Jump into server voice channels with friends, switch between servers and direct messages cleanly, and set per-server alert rules to All messages, @Mentions only, or Muted so nothing spams your screen.
            </p>
          </div>

          <div className="py-7 grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-3 md:gap-10">
            <h3 className="text-base font-semibold text-white">
              02. Scheduled server events
            </h3>
            <p className="text-sm text-white/60 leading-relaxed max-w-2xl">
              Plan movie nights, tournaments, and voice hangouts right inside every server with live countdowns, linked channels, and one-tap Going or Maybe RSVPs.
            </p>
          </div>

          <div className="py-7 grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-3 md:gap-10">
            <h3 className="text-base font-semibold text-white">
              03. Minigames, profiles &amp; themes
            </h3>
            <p className="text-sm text-white/60 leading-relaxed max-w-2xl">
              Play 14 built-in minigames in Talky Hub, customize your profile with music, banners, and layouts, and import or export shareable theme codes with one click.
            </p>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-white/45">
          <span
            className="text-sm font-bold text-white/85"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Talky
          </span>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={cycleSnow}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>
                Snow: {snowMode === 'blizzard' ? 'Blizzard' : snowMode === 'gentle' ? 'Gentle' : 'Off'}
              </span>
            </button>
            {onOpenInstall && (
              <button
                type="button"
                onClick={onOpenInstall}
                className="hover:text-white transition-colors cursor-pointer"
              >
                App Shortcut
              </button>
            )}
            {onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {isSignedIn ? 'Open App' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
