export type EventRsvpStatus = 'going' | 'maybe';

export interface TalkyEvent {
  id: string;
  serverId: string;
  title: string;
  description: string;
  location: string;
  channelId?: string | null;
  startsAt: number;
  createdById: string;
  createdByName: string;
  createdAt: number;
  rsvps: Record<string, EventRsvpStatus>;
}

const EVENTS_STORAGE_KEY = 'talky_events_v1';
const EVENTS_CHANGED_EVENT = 'talky-events-change';

function emitEventsChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENTS_CHANGED_EVENT));
}

export function loadAllEvents(): TalkyEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is TalkyEvent => Boolean(item && typeof item.id === 'string' && typeof item.serverId === 'string' && typeof item.title === 'string' && typeof item.startsAt === 'number'))
      .map((item) => ({
        ...item,
        description: typeof item.description === 'string' ? item.description : '',
        location: typeof item.location === 'string' ? item.location : '',
        rsvps: item.rsvps && typeof item.rsvps === 'object' ? item.rsvps : {},
      }))
      .sort((a, b) => a.startsAt - b.startsAt);
  } catch {
    return [];
  }
}

function saveAllEvents(events: TalkyEvent[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
    emitEventsChanged();
  } catch {
    // Ignore storage quota errors
  }
}

export function getServerEvents(serverId: string): TalkyEvent[] {
  return loadAllEvents().filter((ev) => ev.serverId === serverId);
}

export function getUpcomingServerEventsCount(serverId: string, now = Date.now()): number {
  return getServerEvents(serverId).filter((ev) => ev.startsAt >= now - 60 * 60 * 1000).length;
}

export function createTalkyEvent(input: {
  serverId: string;
  title: string;
  description?: string;
  location?: string;
  channelId?: string | null;
  startsAt: number;
  createdById: string;
  createdByName: string;
}): TalkyEvent {
  const all = loadAllEvents();
  const event: TalkyEvent = {
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    serverId: input.serverId,
    title: input.title.trim().slice(0, 80),
    description: (input.description ?? '').trim().slice(0, 400),
    location: (input.location ?? '').trim().slice(0, 80),
    channelId: input.channelId ?? null,
    startsAt: input.startsAt,
    createdById: input.createdById,
    createdByName: input.createdByName,
    createdAt: Date.now(),
    rsvps: {
      [input.createdById]: 'going',
    },
  };
  saveAllEvents([...all, event]);
  return event;
}

export function deleteTalkyEvent(eventId: string): void {
  saveAllEvents(loadAllEvents().filter((ev) => ev.id !== eventId));
}

export function toggleEventRsvp(
  eventId: string,
  userId: string,
  status: EventRsvpStatus,
): TalkyEvent | null {
  let updated: TalkyEvent | null = null;
  const next = loadAllEvents().map((ev) => {
    if (ev.id !== eventId) return ev;
    const rsvps = { ...ev.rsvps };
    if (rsvps[userId] === status) {
      delete rsvps[userId];
    } else {
      rsvps[userId] = status;
    }
    updated = { ...ev, rsvps };
    return updated;
  });
  saveAllEvents(next);
  return updated;
}

export function subscribeToEvents(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  const storageHandler = (event: StorageEvent) => {
    if (event.key === EVENTS_STORAGE_KEY) callback();
  };
  window.addEventListener(EVENTS_CHANGED_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(EVENTS_CHANGED_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

export function formatEventCountdown(startsAt: number, now = Date.now()): string {
  const diff = startsAt - now;
  if (diff <= 0 && diff > -2 * 60 * 60 * 1000) return 'Live now';
  if (diff <= -2 * 60 * 60 * 1000) return 'Ended';
  const totalMinutes = Math.floor(diff / 60000);
  if (totalMinutes < 1) return 'Starting now';
  if (totalMinutes < 60) return `In ${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `In ${hours}h ${mins}m` : `In ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `In ${days}d ${hours % 24}h`;
  return new Date(startsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
