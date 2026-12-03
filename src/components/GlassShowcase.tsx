import { useState, FormEvent } from 'react';
import { motion } from 'motion/react';
import { Hash, Lock, Mic, Send, Volume2 } from 'lucide-react';

interface Message {
  id: string;
  author: string;
  time: string;
  body: string;
}

type ChannelId = 'general' | 'glass-ui' | 'voice-lounge';

const INITIAL_CHANNELS: Record<
  ChannelId,
  {
    name: string;
    topic: string;
    messages: Message[];
  }
> = {
  general: {
    name: 'general',
    topic: 'Everyday rooms built with translucent macOS layers and zero clutter.',
    messages: [
      {
        id: 'g-1',
        author: 'Maya Lin',
        time: '09:41',
        body: 'The frosted glass sidebar feels effortless over dark wallpapers.',
      },
      {
        id: 'g-2',
        author: 'Devon Cole',
        time: '09:42',
        body: 'Switched the workspace to Talky v3 this morning — latency is under 18ms.',
      },
      {
        id: 'g-3',
        author: 'Sora Takahashi',
        time: '09:44',
        body: 'Drop your audio clip here when the review starts.',
      },
    ],
  },
  'glass-ui': {
    name: 'glass-ui',
    topic: 'Specular highlights, vibrant backdrop saturation, and crisp typography.',
    messages: [
      {
        id: 'u-1',
        author: 'Elena Vance',
        time: '10:12',
        body: 'Refined the 1px top rim light so panels stay legible over deep obsidian.',
      },
      {
        id: 'u-2',
        author: 'Noah Reed',
        time: '10:15',
        body: 'Hover physics on the top bar feel tactile without distracting motion.',
      },
    ],
  },
  'voice-lounge': {
    name: 'voice-lounge',
    topic: 'Low-latency spatial voice rooms with hardware noise suppression.',
    messages: [
      {
        id: 'v-1',
        author: 'Lucas Meyer',
        time: '11:03',
        body: 'Spatial audio staging is live for up to 24 concurrent speakers.',
      },
    ],
  },
};

export function GlassShowcase({ userEmail }: { userEmail: string | null }) {
  const [activeChannel, setActiveChannel] = useState<ChannelId>('general');
  const [channels, setChannels] = useState(INITIAL_CHANNELS);
  const [draft, setDraft] = useState('');
  const [micMuted, setMicMuted] = useState(false);
  const [spatialAudio, setSpatialAudio] = useState(true);

  const current = channels[activeChannel];

  function handleSend(e: FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const authorName = userEmail ? userEmail.split('@')[0] : 'Guest';

    setChannels((prev) => ({
      ...prev,
      [activeChannel]: {
        ...prev[activeChannel],
        messages: [
          ...prev[activeChannel].messages,
          {
            id: `msg-${Date.now()}`,
            author: authorName,
            time,
            body: trimmed,
          },
        ],
      },
    }));
    setDraft('');
  }

  return (
    <section id="workspace" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pb-28 space-y-24">
      {/* Interactive macOS Glass Window */}
      <div className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2
            className="text-3xl sm:text-4xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Built like native desktop glass
          </h2>
          <p className="text-base text-white/65 leading-relaxed">
            Every pane, drawer, and composer in Talky v3 blends dark translucent acrylic with crisp white typography. Try switching rooms or sending a message below.
          </p>
        </div>

        <div className="mac-glass rounded-[28px] overflow-hidden">
          {/* macOS Window Titlebar */}
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4 bg-white/[0.03]">
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="w-3 h-3 rounded-full bg-white/20 border border-white/25" />
              <span className="w-3 h-3 rounded-full bg-white/15 border border-white/20" />
              <span className="w-3 h-3 rounded-full bg-white/15 border border-white/20" />
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-white/75 tracking-wide">
              <img
                src="/logo.png?v=4"
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              <span>Talky v3 — #{current.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMicMuted((m) => !m)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  micMuted
                    ? 'bg-white/10 text-white/55 border border-white/10'
                    : 'bg-white/15 text-white border border-white/25'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{micMuted ? 'Muted' : 'Mic On'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSpatialAudio((s) => !s)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  spatialAudio
                    ? 'bg-white/15 text-white border border-white/25'
                    : 'bg-white/10 text-white/55 border border-white/10'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{spatialAudio ? 'Spatial' : 'Stereo'}</span>
              </button>
            </div>
          </div>

          {/* Window Split Content */}
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] min-h-[380px]">
            {/* Frosted Sidebar */}
            <aside className="border-b md:border-b-0 md:border-r border-white/10 p-4 space-y-6 bg-white/[0.02]">
              <div className="space-y-1.5">
                <p className="px-2.5 text-xs font-semibold text-white/45">Rooms</p>
                {(['general', 'glass-ui', 'voice-lounge'] as ChannelId[]).map((id) => {
                  const active = activeChannel === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveChannel(id)}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer text-left ${
                        active
                          ? 'bg-white/16 text-white border border-white/20 shadow-sm'
                          : 'text-white/65 hover:text-white hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <Hash className="w-4 h-4 text-white/60 shrink-0" />
                      <span className="truncate">{id}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-white/10 px-2 space-y-1">
                <p className="text-xs font-medium text-white/80">Encrypted Sessions</p>
                <p className="text-xs text-white/50 leading-relaxed">
                  Keys remain local on your device across desktop and web.
                </p>
              </div>
            </aside>

            {/* Message Pane */}
            <div className="flex flex-col justify-between p-5 sm:p-6 gap-6">
              <div className="space-y-4">
                <p className="text-xs text-white/55 pb-3 border-b border-white/10">
                  {current.topic}
                </p>

                <div className="space-y-4 max-h-[260px] overflow-y-auto pr-1">
                  {current.messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-1"
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-sm font-semibold text-white">{msg.author}</span>
                        <span className="text-xs text-white/40 tabular-nums">{msg.time}</span>
                      </div>
                      <p className="text-sm text-white/80 leading-relaxed">{msg.body}</p>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Glass Message Composer */}
              <form onSubmit={handleSend} className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message #${current.name}...`}
                  className="flex-1 bg-white/[0.07] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/40 focus:bg-white/[0.1] transition-colors"
                />
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  className="mac-glass-button glass-sheen-layer px-4 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" />
                </motion.button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Architectural Bento Highlights */}
      <div id="glass-ui" className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 mac-glass-subtle rounded-[24px] p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <p className="text-xs font-medium text-white/55">01 · Translucent Architecture</p>
            <h3
              className="text-2xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Frosted layers calibrated for dark screens
            </h3>
            <p className="text-sm text-white/65 leading-relaxed">
              Multi-stage backdrop blur, 180% background saturation, and crisp 1px top specular rims create genuine depth without heavy drop shadows or visual noise.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs text-white/60 pt-4 border-t border-white/10">
            <span className="tabular-nums">60fps compositor motion</span>
            <span aria-hidden="true">·</span>
            <span>Zero solid-card clutter</span>
          </div>
        </div>

        <div id="privacy" className="mac-glass-subtle rounded-[24px] p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Lock className="w-4 h-4 text-white" />
            </div>
            <h3
              className="text-xl font-bold text-white tracking-tight pt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Private by default
            </h3>
            <p className="text-sm text-white/65 leading-relaxed">
              Every message stream and voice channel negotiates ephemeral session keys directly between participants.
            </p>
          </div>
          <div className="text-xs text-white/55 pt-4 border-t border-white/10">
            End-to-end encrypted rooms
          </div>
        </div>
      </div>

      {/* Changelog / Quiet Footer */}
      <footer
        id="changelog"
        className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/50"
      >
        <div className="flex items-center gap-2 text-white/75 font-medium">
          <img
            src="/logo.png?v=4"
            alt="Talky v3 logo"
            referrerPolicy="no-referrer"
            className="w-4 h-4 object-contain"
          />
          <span>Talky v3 · Dark Glass Edition</span>
        </div>
        <div className="flex items-center gap-5">
          <a href="#top" className="hover:text-white transition-colors">
            Back to top
          </a>
          <a href="#workspace" className="hover:text-white transition-colors">
            Workspace
          </a>
          <span>© {new Date().getFullYear()} Talky</span>
        </div>
      </footer>
    </section>
  );
}
