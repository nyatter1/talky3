import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Calendar, Check, Clock, MapPin, Plus, Trash2, Users, X } from 'lucide-react';
import {
  createTalkyEvent,
  deleteTalkyEvent,
  formatEventCountdown,
  getServerEvents,
  subscribeToEvents,
  toggleEventRsvp,
  type TalkyEvent,
} from '../lib/events';
import type { ServerProfile } from '../lib/servers';
import type { UserProfile } from '../lib/storage';

interface ServerEventsModalProps {
  server: ServerProfile;
  user: UserProfile;
  canManage: boolean;
  onJumpToChannel?: (channelId: string) => void;
  onClose: () => void;
}

function defaultDateTimeValue(): string {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ServerEventsModal({
  server,
  user,
  canManage,
  onJumpToChannel,
  onClose,
}: ServerEventsModalProps) {
  const [events, setEvents] = useState<TalkyEvent[]>(() => getServerEvents(server.id));
  const [filter, setFilter] = useState<'upcoming' | 'going' | 'all'>('upcoming');
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [channelId, setChannelId] = useState('');
  const [dateTime, setDateTime] = useState(defaultDateTimeValue);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const refresh = () => setEvents(getServerEvents(server.id));
    refresh();
    const unsub = subscribeToEvents(refresh);
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [server.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const channels = useMemo(
    () => server.items.filter((it) => it.type === 'channel'),
    [server.items],
  );

  const visibleEvents = useMemo(() => {
    if (filter === 'all') return events;
    if (filter === 'going') return events.filter((ev) => ev.rsvps[user.id] === 'going');
    return events.filter((ev) => ev.startsAt >= now - 2 * 60 * 60 * 1000);
  }, [events, filter, now, user.id]);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Give your event a title.');
      return;
    }
    const parsedTime = new Date(dateTime).getTime();
    if (!Number.isFinite(parsedTime)) {
      setError('Pick a valid date and time.');
      return;
    }
    const selectedChannel = channels.find((c) => c.id === channelId);
    createTalkyEvent({
      serverId: server.id,
      title: title.trim(),
      description: description.trim(),
      location:
        location.trim() || (selectedChannel ? `#${selectedChannel.name}` : 'Voice Room'),
      channelId: selectedChannel?.id ?? null,
      startsAt: parsedTime,
      createdById: user.id,
      createdByName: user.displayName || user.username,
    });
    setTitle('');
    setDescription('');
    setLocation('');
    setChannelId('');
    setDateTime(defaultDateTimeValue());
    setCreating(false);
    setFilter('upcoming');
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="discord-glass-popover w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[86dvh]"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              className="text-base font-bold text-white truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Events · {server.name}
            </h2>
            <p className="text-[11px] text-white/50">
              Schedule game nights, watch parties, and voice hangouts.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="h-8 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{creating ? 'Cancel' : 'New Event'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close events"
              className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {creating && (
            <form
              onSubmit={handleCreate}
              className="rounded-xl border border-white/12 bg-white/[0.03] p-4 space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="event-title" className="block text-xs text-white/65">
                    Title
                  </label>
                  <input
                    id="event-title"
                    type="text"
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Friday Game Night"
                    className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/45"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="event-when" className="block text-xs text-white/65">
                    Date &amp; Time
                  </label>
                  <input
                    id="event-when"
                    type="datetime-local"
                    value={dateTime}
                    onChange={(e) => setDateTime(e.target.value)}
                    className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/45"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="event-location" className="block text-xs text-white/65">
                    Where
                  </label>
                  <input
                    id="event-location"
                    type="text"
                    maxLength={80}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Voice lounge, game lobby..."
                    className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/45"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="event-channel" className="block text-xs text-white/65">
                    Link Channel (optional)
                  </label>
                  <select
                    id="event-channel"
                    value={channelId}
                    onChange={(e) => setChannelId(e.target.value)}
                    className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/45"
                  >
                    <option value="">None</option>
                    {channels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        #{ch.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="event-desc" className="block text-xs text-white/65">
                  Details
                </label>
                <textarea
                  id="event-desc"
                  rows={2}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What are we doing? Any rules or links?"
                  className="w-full p-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 resize-none"
                />
              </div>

              {error && <p className="text-xs text-rose-300">{error}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-white/80 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 sm:h-8 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold cursor-pointer"
                >
                  Create Event
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-white/[0.04] border border-white/[0.07] p-1">
              {(
                [
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'going', label: 'Going' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`h-7 px-3 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    filter === item.id
                      ? 'bg-white/[0.14] text-white'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-white/40 tabular-nums">
              {visibleEvents.length} {visibleEvents.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          {/* Events List */}
          {visibleEvents.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] py-12 px-4 text-center space-y-2">
              <Calendar className="w-6 h-6 text-white/30 mx-auto" />
              <p className="text-sm font-medium text-white/80">
                {filter === 'going' ? 'No RSVPs yet' : 'No events scheduled yet'}
              </p>
              <p className="text-xs text-white/45">
                Start a game night, movie stream, or study hangout for {server.name}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleEvents.map((ev) => {
                const myRsvp = ev.rsvps[user.id];
                const goingCount = Object.values(ev.rsvps).filter((s) => s === 'going').length;
                const maybeCount = Object.values(ev.rsvps).filter((s) => s === 'maybe').length;
                const countdown = formatEventCountdown(ev.startsAt, now);
                const isLive = countdown === 'Live now';
                const canDelete = canManage || ev.createdById === user.id;
                const dateLabel = new Date(ev.startsAt).toLocaleString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-white/[0.09] bg-white/[0.025] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-[11px] tabular-nums">
                          <span
                            className={
                              isLive ? 'text-emerald-300 font-semibold' : 'text-white/60'
                            }
                          >
                            {countdown}
                          </span>
                          <span className="text-white/25" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-white/50 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {dateLabel}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-white">{ev.title}</h3>
                        {ev.description && (
                          <p className="text-xs text-white/60 leading-relaxed">
                            {ev.description}
                          </p>
                        )}
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteTalkyEvent(ev.id)}
                          title="Delete event"
                          aria-label={`Delete ${ev.title}`}
                          className="w-7 h-7 rounded-md hover:bg-rose-500/20 text-white/45 hover:text-rose-300 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/50 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {ev.channelId && onJumpToChannel ? (
                            <button
                              type="button"
                              onClick={() => {
                                onJumpToChannel(ev.channelId!);
                                onClose();
                              }}
                              className="text-white/80 hover:text-white underline underline-offset-2 cursor-pointer"
                            >
                              {ev.location || 'Open channel'}
                            </button>
                          ) : (
                            ev.location || 'Voice Room'
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {goingCount} going
                          {maybeCount > 0 ? ` · ${maybeCount} maybe` : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleEventRsvp(ev.id, user.id, 'going')}
                          className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            myRsvp === 'going'
                              ? 'bg-white text-black font-semibold'
                              : 'bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white/80'
                          }`}
                        >
                          {myRsvp === 'going' && <Check className="w-3 h-3" />}
                          <span>Going</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEventRsvp(ev.id, user.id, 'maybe')}
                          className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                            myRsvp === 'maybe'
                              ? 'bg-white/[0.18] border border-white/35 text-white'
                              : 'bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-white/60 hover:text-white'
                          }`}
                        >
                          Maybe
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
