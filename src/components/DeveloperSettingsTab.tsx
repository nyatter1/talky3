import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Lock,
  ShieldAlert,
  Terminal,
  Unlock,
} from 'lucide-react';
import { useDeveloperMode } from '../lib/devMode';

const FULL_HQ_BLUEPRINT_SNIPPET = `await talky.createServer({
  name: "Talky HQ",
  description: "Official Talky HQ — built from scratch.",
  guildTag: { enabled: true, tag: "HQ", iconUrl: talky.listGuildTagBadges()[0]?.url || null },
  themePreset: "Obsidian Glass",
  nameStyle: { font: "outfit", fillMode: "gradient", colorStart: "#34d399", colorEnd: "#38bdf8", glowEnabled: true },
  roles: [
    { name: "Founder", preset: "admin", icon: "crown", font: "outfit", color: "#f59e0b", hoist: true, glowEnabled: true },
    { name: "Staff", preset: "moderator", icon: "shield", color: "#38bdf8", hoist: true },
    { name: "Member", preset: "member", color: "#a1a1aa", autoAssignOnJoin: true },
  ],
  categories: [
    {
      label: "Information",
      dividerStyle: "neon-bar",
      icon: "sparkles",
      font: "orbitron",
      colorStart: "#34d399",
      colorEnd: "#38bdf8",
      channels: [
        { name: "announcements", kind: "announcement", topic: "Official updates", locked: true, badgeText: "NEWS" },
        { name: "rules", kind: "text", topic: "Server guidelines", locked: true, iconStyle: "shield" },
      ],
    },
    {
      label: "Community",
      dividerStyle: "gradient-line",
      channels: [
        { name: "general", kind: "text", topic: "Hangout & chat" },
        { name: "media", kind: "media", topic: "Screenshots & clips" },
        { name: "Voice Lounge", kind: "voice", topic: "Drop in to talk" },
      ],
    },
  ],
  onboarding: {
    enabled: true,
    welcomeTitle: "Welcome to Talky HQ",
    welcomeMessage: "Pick your starter channels and roles.",
    defaultChannels: ["announcements", "general"],
    prompts: [
      {
        title: "What brings you here?",
        options: [
          { label: "Hangout", emoji: "💬", channels: ["general"], roles: ["Member"] },
          { label: "Media & Clips", emoji: "🎬", channels: ["media"] },
        ],
      },
    ],
  },
  bots: [{ displayName: "HQ Helper", bio: "Official server utility bot" }],
  seedMessages: [
    { channel: "announcements", content: "Welcome to the brand new Talky HQ!", pin: true, asBot: "HQ Helper" },
    { channel: "general", poll: { question: "Ready to explore Talky HQ?", options: ["Let's go!", "Building servers"] } },
  ],
});`;

const QUICK_COMMANDS_SNIPPET = `// 1. Discover every font, theme, divider style, channel icon, & preset
talky.help();
talky.listFonts();
talky.listDividerStyles();
talky.listChannelStyles();
talky.listThemePresets();

// 2. Style every divider & channel in your active server at once
await talky.styleAllDividers(undefined, { dividerStyle: "chevron-ribbon", font: "syne", fillMode: "gradient", colorStart: "#a855f7", colorEnd: "#38bdf8", glowEnabled: true });
await talky.styleAllChannels(undefined, { font: "outfit", borderStyle: "left-bar", borderColor: "#38bdf8" });

// 3. Configure Onboarding, Bots (owner/Administrator only), & Send Polls/Messages
await talky.applyOnboardingPreset(undefined, "community");
const bot = await talky.createBot(undefined, { displayName: "ModBot", bio: "Automated assistant" });
await talky.sendBotMessage(undefined, "general", bot.id, "ModBot is online!");
await talky.sendPoll(undefined, "general", { question: "Next event?", options: ["Game Night", "Design Jam"], durationHours: 24 });

// 4. Clone or Export any server as a reusable JSON blueprint
const blueprint = await talky.exportServer("Talky HQ");
console.log(JSON.stringify(blueprint, null, 2));`;

export function DeveloperSettingsTab() {
  const [devMode, setDevMode] = useDeveloperMode();
  const [copiedId, setCopiedId] = useState<'hq' | 'quick' | null>(null);

  async function copyCode(id: 'hq' | 'quick', code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white flex items-center gap-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Terminal className="w-4 h-4 text-white/85" />
            <span>Developer Mode</span>
          </h1>
          <p className="mt-1 text-xs text-white/55 max-w-xl">
            Unlock browser Inspect shortcuts and expose the full{' '}
            <code className="text-white/85 font-mono">window.talky</code> JavaScript automation
            API inside the Inspect Console to build, theme, and manage servers purely with code.
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase tracking-wider border inline-flex items-center gap-1.5 ${
            devMode
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
              : 'bg-white/[0.05] border-white/15 text-white/55'
          }`}
        >
          {devMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          <span>{devMode ? 'Inspect Unlocked' : 'Inspect Locked'}</span>
        </span>
      </div>

      {/* Main Toggle Card */}
      <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <h2 className="text-sm font-semibold text-white">Enable Developer Mode</h2>
          </div>
          <p className="text-xs text-white/55 leading-relaxed">
            When ON: <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/80 font-mono text-[10px]">F12</kbd>,{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/80 font-mono text-[10px]">Ctrl+Shift+I / Cmd+Option+I</kbd>,{' '}
            right-click Inspect, and <code className="text-emerald-300 font-mono">window.talky</code> are enabled.
            When OFF: all Inspect shortcuts and console APIs stay disabled.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={devMode}
          aria-label="Toggle Developer Mode"
          onClick={() => setDevMode(!devMode)}
          className={`relative self-end sm:self-auto w-12 h-7 rounded-full border transition-colors shrink-0 cursor-pointer ${
            devMode
              ? 'bg-emerald-500 border-emerald-300/60'
              : 'bg-white/10 border-white/20 hover:border-white/35'
          }`}
        >
          <span
            className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
              devMode ? 'translate-x-6' : 'translate-x-0.5'
            }`}
          />
        </button>
      </section>

      {!devMode ? (
        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] px-4 py-3.5 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100/80 space-y-1">
            <p className="font-semibold text-amber-200">
              Developer Mode is currently OFF
            </p>
            <p className="text-amber-100/65 leading-relaxed">
              Inspect keyboard shortcuts and right-click context menu are blocked, and{' '}
              <code className="font-mono text-amber-200">window.talky</code> is detached. Turn
              Developer Mode ON above to unlock DevTools shortcuts and server scripting.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* API Capabilities Grid */}
          <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/75">
              Available Console APIs (<code className="font-mono text-emerald-300 lowercase">window.talky</code> / <code className="font-mono text-emerald-300">window.TalkyDev</code>)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                <p className="font-semibold text-white">Catalogs &amp; Every Font / Style</p>
                <p className="text-white/55 font-mono text-[11px] leading-relaxed">
                  catalogs, listFonts, listThemePresets, listTextStylePresets,
                  listDividerStyles, listChannelStyles, listRoleIcons,
                  listRolePermissions, listGuildTagBadges
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                <p className="font-semibold text-white">Servers, Presets &amp; AutoMod</p>
                <p className="text-white/55 font-mono text-[11px] leading-relaxed">
                  createServer, cloneServer, applyBlueprint, updateServer,
                  applyThemePreset, applyTextStylePreset, setTheme, setNameStyle,
                  setGuildTag, setAutoMod, exportServer, deleteServer
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                <p className="font-semibold text-white">Dividers (11 Styles) &amp; Channels</p>
                <p className="text-white/55 font-mono text-[11px] leading-relaxed">
                  listItems, listChannels, listDividers, createDivider, styleDivider,
                  styleAllDividers, createChannel, styleChannel, styleAllChannels,
                  updateItem, deleteItem, setItems, reorderItems, clearItems
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                <p className="font-semibold text-white">Onboarding Flows</p>
                <p className="text-white/55 font-mono text-[11px] leading-relaxed">
                  getOnboarding, setOnboarding, applyOnboardingPreset, enableOnboarding,
                  setOnboardingWelcome, addOnboardingPrompt, updateOnboardingPrompt,
                  deleteOnboardingPrompt, clearOnboarding
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                <p className="font-semibold text-white">Roles &amp; Members</p>
                <p className="text-white/55 font-mono text-[11px] leading-relaxed">
                  listRoles, createRole, updateRole, styleRole, deleteRole, setRoles,
                  assignRole, removeRole, setMemberRoles, listMembers, findMember,
                  addMember, joinAllUsers, kickMember, timeoutMember
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                <p className="font-semibold text-white">Bots (Owner/Admin Only) &amp; Messaging</p>
                <p className="text-white/55 font-mono text-[11px] leading-relaxed">
                  listBots, createBot, updateBot, inviteBot, removeBot, deleteBot,
                  sendBotMessage, sendMessage, sendMessagesBatch, sendPoll, editMessage,
                  pinMessage, reactMessage, votePoll, closePoll, listEmojis, addEmoji
                </p>
              </div>
            </div>
          </section>

          {/* Copyable Example 1: Full Talky HQ Blueprint */}
          <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-2.5 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Example: Build Full Server From Scratch in Console
                </h3>
                <p className="text-[11px] text-white/45 mt-0.5">
                  Server names must be unique. Naming a server <code className="text-emerald-300 font-mono">&quot;Talky HQ&quot;</code> automatically adds every existing account (keeping offline accounts offline) and all future new accounts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyCode('hq', FULL_HQ_BLUEPRINT_SNIPPET)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white text-white hover:text-black border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                {copiedId === 'hq' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Script</span>
                  </>
                )}
              </button>
            </div>
            <pre className="w-full max-w-full rounded-xl bg-black/55 border border-white/10 p-3.5 text-[11px] leading-relaxed text-emerald-200/90 font-mono overflow-x-auto select-text">
              {FULL_HQ_BLUEPRINT_SNIPPET}
            </pre>
          </section>

          {/* Copyable Example 2: Quick Helpers */}
          <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-2.5 min-w-0 max-w-full overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/80">
                Style, Onboarding, Bot &amp; Poll Console Commands
              </h3>
              <button
                type="button"
                onClick={() => copyCode('quick', QUICK_COMMANDS_SNIPPET)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white text-white hover:text-black border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                {copiedId === 'quick' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="w-full max-w-full rounded-xl bg-black/55 border border-white/10 p-3.5 text-[11px] leading-relaxed text-white/80 font-mono overflow-x-auto select-text">
              {QUICK_COMMANDS_SNIPPET}
            </pre>
          </section>
        </div>
      )}
    </div>
  );
}
