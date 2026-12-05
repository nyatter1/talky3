import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ExternalLink, Loader2 } from 'lucide-react';
import { dbPush, dbRef, dbSet } from '../lib/rtdb';
import type {
  BotButtonStyle,
  BotComponentRow,
  BotMessageButton,
  BotMessageEmbed,
  BotMessageSelect,
  ChannelMessage,
} from '../lib/messages';
import { TwemojiText } from './Twemoji';
import type { UserProfile } from '../lib/storage';

export interface BotInteractionEventRecord {
  id: string;
  botId: string;
  serverId: string;
  channelId: string;
  messageId: string;
  userId: string;
  userName: string;
  userUsername: string;
  type: 'button' | 'select';
  customId: string;
  label?: string;
  values?: string[];
  createdAt: number;
}

export async function dispatchBotComponentInteraction(params: {
  message: ChannelMessage;
  currentUser: UserProfile;
  type: 'button' | 'select';
  customId: string;
  label?: string;
  values?: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const { message, currentUser, type, customId, label, values } = params;
  if (!message.serverId || !message.channelId || !message.id || !currentUser?.id) {
    return { ok: false, error: 'Invalid message interaction context.' };
  }
  try {
    const listRef = dbRef(`botInteractions/${message.serverId}`);
    const newRef = dbPush(listRef);
    const id = newRef.key || `int_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: BotInteractionEventRecord = {
      id,
      botId: message.authorId,
      serverId: message.serverId,
      channelId: message.channelId,
      messageId: message.id,
      userId: currentUser.id,
      userName: currentUser.displayName || currentUser.username,
      userUsername: currentUser.username,
      type,
      customId,
      ...(label ? { label } : {}),
      ...(values && values.length > 0 ? { values } : {}),
      createdAt: Date.now(),
    };
    await dbSet(dbRef(`botInteractions/${message.serverId}/${id}`), payload);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to send interaction.',
    };
  }
}

function getButtonStyleClasses(style: BotButtonStyle | undefined): string {
  switch (style) {
    case 'primary':
      return 'bg-white text-black hover:bg-neutral-200 border-white shadow-[0_2px_10px_rgba(255,255,255,0.16)]';
    case 'success':
      return 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/45';
    case 'danger':
      return 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 border-rose-400/45';
    case 'link':
      return 'bg-white/[0.08] hover:bg-white/[0.15] text-sky-200 border-white/15';
    case 'secondary':
    default:
      return 'bg-white/[0.09] hover:bg-white/[0.16] text-white border-white/15';
  }
}

function formatEmbedTimestamp(ts: number | string | null | undefined): string | null {
  if (ts === null || ts === undefined) return null;
  const date = typeof ts === 'number' ? new Date(ts) : new Date(String(ts));
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function BotEmbedsView({ embeds }: { embeds: BotMessageEmbed[] }) {
  if (!embeds || embeds.length === 0) return null;
  return (
    <div className="mt-2 space-y-2 max-w-xl">
      {embeds.map((embed, idx) => {
        const accent = embed.color || '#60a5fa';
        const formattedTime = formatEmbedTimestamp(embed.timestamp);
        return (
          <div
            key={idx}
            className="rounded-xl bg-black/50 border border-white/12 overflow-hidden shadow-lg backdrop-blur-md"
            style={{ borderLeftWidth: '4px', borderLeftColor: accent }}
          >
            <div className="p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  {embed.author && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-white/85">
                      {embed.author.iconUrl && (
                        <img
                          src={embed.author.iconUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover shrink-0 border border-white/15"
                        />
                      )}
                      {embed.author.url ? (
                        <a
                          href={embed.author.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline truncate"
                        >
                          <TwemojiText text={embed.author.name} />
                        </a>
                      ) : (
                        <span className="truncate">
                          <TwemojiText text={embed.author.name} />
                        </span>
                      )}
                    </div>
                  )}

                  {embed.title && (
                    <div className="text-[14.5px] font-bold text-white leading-snug">
                      {embed.url ? (
                        <a
                          href={embed.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-300 hover:underline inline-flex items-center gap-1"
                        >
                          <TwemojiText text={embed.title} />
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <TwemojiText text={embed.title} />
                      )}
                    </div>
                  )}

                  {embed.description && (
                    <div className="text-[13.5px] leading-[1.45] text-white/85 whitespace-pre-wrap break-words">
                      <TwemojiText text={embed.description} />
                    </div>
                  )}
                </div>

                {embed.thumbnail && (
                  <img
                    src={embed.thumbnail}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover border border-white/12 shrink-0 bg-black/40"
                  />
                )}
              </div>

              {embed.fields && embed.fields.length > 0 && (
                <div className="grid grid-cols-12 gap-2.5 pt-1">
                  {embed.fields.map((fld, fIdx) => (
                    <div
                      key={fIdx}
                      className={fld.inline ? 'col-span-12 sm:col-span-4' : 'col-span-12'}
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                        <TwemojiText text={fld.name} />
                      </p>
                      <p className="text-[13px] text-white/90 whitespace-pre-wrap break-words mt-0.5 leading-snug">
                        <TwemojiText text={fld.value} />
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {embed.image && (
                <div className="pt-1">
                  <img
                    src={embed.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-auto max-w-full rounded-lg border border-white/12 object-contain bg-black/40"
                  />
                </div>
              )}

              {(embed.footer || formattedTime) && (
                <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-white/50">
                  {embed.footer?.iconUrl && (
                    <img
                      src={embed.footer.iconUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover shrink-0"
                    />
                  )}
                  {embed.footer?.text && (
                    <span>
                      <TwemojiText text={embed.footer.text} />
                    </span>
                  )}
                  {embed.footer?.text && formattedTime && <span>•</span>}
                  {formattedTime && <span className="tabular-nums">{formattedTime}</span>}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BotSelectControl({
  el,
  disabled,
  busy,
  onSelect,
}: {
  el: BotMessageSelect;
  disabled: boolean;
  busy: boolean;
  onSelect: (values: string[], labelSummary: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedValues, setSelectedValues] = useState<string[]>(() =>
    el.options.filter((o) => o.default).map((o) => o.value),
  );
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener('mousedown', onDocDown);
    return () => window.removeEventListener('mousedown', onDocDown);
  }, [open]);

  const maxValues = Math.max(1, el.maxValues || 1);
  const minValues = Math.max(1, el.minValues || 1);
  const isMulti = maxValues > 1;

  const selectedLabel =
    selectedValues.length > 0
      ? selectedValues
          .map((v) => el.options.find((o) => o.value === v)?.label || v)
          .join(', ')
      : el.placeholder || 'Make a selection...';

  function handleOptionClick(optValue: string, optLabel: string) {
    if (!isMulti) {
      setSelectedValues([optValue]);
      setOpen(false);
      onSelect([optValue], optLabel);
      return;
    }
    setSelectedValues((prev) => {
      const exists = prev.includes(optValue);
      if (exists) {
        return prev.filter((v) => v !== optValue);
      }
      if (prev.length >= maxValues) return prev;
      return [...prev, optValue];
    });
  }

  return (
    <div ref={wrapRef} className="relative w-full max-w-sm">
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => setOpen((v) => !v)}
        className="w-full h-9 px-3 rounded-lg bg-black/55 border border-white/15 hover:border-white/30 text-xs text-white flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className={`truncate ${selectedValues.length === 0 ? 'text-white/55' : 'text-white font-medium'}`}>
          <TwemojiText text={selectedLabel} />
        </span>
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-white/70 shrink-0" />
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-white/60 shrink-0 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        )}
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl discord-glass-popover border border-white/15 shadow-2xl overflow-hidden">
          <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
            {el.options.map((opt) => {
              const checked = selectedValues.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleOptionClick(opt.value, opt.label)}
                  className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    checked
                      ? 'bg-white/[0.14] text-white'
                      : 'text-white/80 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    {opt.emoji && (
                      <span className="text-sm shrink-0">
                        <TwemojiText text={opt.emoji} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        <TwemojiText text={opt.label} />
                      </p>
                      {opt.description && (
                        <p className="text-[11px] text-white/50 truncate">
                          <TwemojiText text={opt.description} />
                        </p>
                      )}
                    </div>
                  </div>
                  {checked && <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                </button>
              );
            })}
          </div>
          {isMulti && (
            <div className="px-2.5 py-2 border-t border-white/10 bg-black/40 flex items-center justify-between gap-2">
              <span className="text-[10.5px] text-white/55 tabular-nums">
                {selectedValues.length}/{maxValues} selected
              </span>
              <button
                type="button"
                disabled={selectedValues.length < minValues}
                onClick={() => {
                  setOpen(false);
                  const summary = selectedValues
                    .map((v) => el.options.find((o) => o.value === v)?.label || v)
                    .join(', ');
                  onSelect(selectedValues, summary);
                }}
                className="px-2.5 py-1 rounded-md bg-white text-black text-[11px] font-semibold hover:bg-neutral-200 disabled:opacity-40 cursor-pointer"
              >
                Submit
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BotComponentsView({
  message,
  currentUser,
  canInteract = true,
}: {
  message: ChannelMessage;
  currentUser: UserProfile;
  canInteract?: boolean;
}) {
  const rows: BotComponentRow[] = message.components || [];
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!rows || rows.length === 0) return null;

  async function handleButtonClick(btn: BotMessageButton) {
    if (btn.style === 'link' && btn.url) {
      return;
    }
    if (!canInteract) {
      setFeedback('Your role cannot interact with bot UI here.');
      window.setTimeout(() => setFeedback(null), 2200);
      return;
    }
    if (btn.disabled || busyId) return;
    setBusyId(btn.customId);
    setFeedback(null);
    const res = await dispatchBotComponentInteraction({
      message,
      currentUser,
      type: 'button',
      customId: btn.customId,
      label: btn.label,
    });
    window.setTimeout(() => {
      setBusyId((curr) => (curr === btn.customId ? null : curr));
    }, 900);
    if (!res.ok) {
      setFeedback(res.error || 'Could not trigger button.');
      window.setTimeout(() => setFeedback(null), 2500);
    }
  }

  async function handleSelectSubmit(
    el: BotMessageSelect,
    values: string[],
    labelSummary: string,
  ) {
    if (!canInteract) {
      setFeedback('Your role cannot interact with bot UI here.');
      window.setTimeout(() => setFeedback(null), 2200);
      return;
    }
    if (el.disabled || busyId) return;
    setBusyId(el.customId);
    setFeedback(null);
    const res = await dispatchBotComponentInteraction({
      message,
      currentUser,
      type: 'select',
      customId: el.customId,
      label: labelSummary,
      values,
    });
    window.setTimeout(() => {
      setBusyId((curr) => (curr === el.customId ? null : curr));
    }, 900);
    if (!res.ok) {
      setFeedback(res.error || 'Could not submit selection.');
      window.setTimeout(() => setFeedback(null), 2500);
    }
  }

  return (
    <div className="mt-2 space-y-2 max-w-xl">
      {rows.map((row, rIdx) => (
        <div key={row.id || rIdx} className="flex flex-wrap items-center gap-2">
          {row.components.map((el, eIdx) => {
            if (el.type === 'select') {
              return (
                <BotSelectControl
                  key={el.customId || eIdx}
                  el={el}
                  disabled={Boolean(el.disabled) || !canInteract}
                  busy={busyId === el.customId}
                  onSelect={(vals, summary) => void handleSelectSubmit(el, vals, summary)}
                />
              );
            }

            if (el.style === 'link' && el.url) {
              return (
                <a
                  key={el.customId || eIdx}
                  href={el.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${getButtonStyleClasses(
                    el.style,
                  )}`}
                >
                  {el.emoji && (
                    <span>
                      <TwemojiText text={el.emoji} />
                    </span>
                  )}
                  <span>
                    <TwemojiText text={el.label} />
                  </span>
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>
              );
            }

            const isBusy = busyId === el.customId;
            return (
              <button
                key={el.customId || eIdx}
                type="button"
                disabled={Boolean(el.disabled) || isBusy || !canInteract}
                onClick={() => void handleButtonClick(el)}
                className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${getButtonStyleClasses(
                  el.style,
                )}`}
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : el.emoji ? (
                  <span>
                    <TwemojiText text={el.emoji} />
                  </span>
                ) : null}
                <span>
                  <TwemojiText text={el.label} />
                </span>
              </button>
            );
          })}
        </div>
      ))}
      {feedback && (
        <p className="text-[11px] text-rose-300 font-medium">{feedback}</p>
      )}
    </div>
  );
}
