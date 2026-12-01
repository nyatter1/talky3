import { memo, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  CornerUpLeft,
  Crown,
  Pencil,
  Pin,
  PinOff,
  SmilePlus,
  Star,
  Trash2,
} from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import { isServerOwner, type ServerProfile } from '../lib/servers';
import {
  canEmbedLinks,
  canMentionEveryone,
  getMemberHoistedRole,
} from '../lib/roles';
import { hexToRgba } from '../lib/serverStyles';
import { buildUserNamePresentation } from '../lib/userStyles';
import type { ChannelMessage } from '../lib/messages';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import { isJumboEmojiOnly } from '../lib/emojis';
import {
  doesMessageMentionUser,
  parseMarkdownInline,
  parseMessageSegmentsWithMap,
} from '../lib/mentions';
import { AvatarMedia } from './ProfileMedia';
import { UserBadgesInline } from './BadgeStrip';
import { ChatMediaGallery } from './ChatMediaGallery';
import { PollMessageCard } from './PollMessageCard';
import { TwemojiImg, TwemojiText } from './Twemoji';

function formatMessageTimestamp(ts: number): string {
  if (!ts) return '';
  const date = new Date(ts);
  const now = new Date();
  const timeStr = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isSameDay) {
    return `Today at ${timeStr}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) {
    return `Yesterday at ${timeStr}`;
  }

  return `${date.toLocaleDateString()} ${timeStr}`;
}

function formatShortTime(ts: number): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function RichFormattedText({
  text,
  emojiSize,
}: {
  text: string;
  emojiSize: string;
}) {
  const tokens = useMemo(() => parseMarkdownInline(text), [text]);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<number, boolean>>({});

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.type === 'code') {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 mx-0.5 rounded bg-black/55 border border-white/10 font-mono text-[0.88em] text-sky-200"
            >
              {tok.value}
            </code>
          );
        }
        if (tok.type === 'spoiler') {
          const isOpen = Boolean(revealedSpoilers[idx]);
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRevealedSpoilers((prev) => ({ ...prev, [idx]: !prev[idx] }));
              }}
              title={isOpen ? 'Click to hide spoiler' : 'Spoiler — click to reveal'}
              className={`px-1 rounded transition-colors cursor-pointer ${
                isOpen
                  ? 'bg-white/10 text-white/90'
                  : 'bg-[#202229] text-transparent hover:bg-[#2a2d36] select-none'
              }`}
            >
              <TwemojiText text={tok.value} emojiClassName={emojiSize} />
            </button>
          );
        }
        if (tok.type === 'bold') {
          return (
            <strong key={idx} className="font-bold text-white">
              <TwemojiText text={tok.value} emojiClassName={emojiSize} />
            </strong>
          );
        }
        if (tok.type === 'italic') {
          return (
            <em key={idx} className="italic text-white/95">
              <TwemojiText text={tok.value} emojiClassName={emojiSize} />
            </em>
          );
        }
        if (tok.type === 'strike') {
          return (
            <del key={idx} className="line-through text-white/55">
              <TwemojiText text={tok.value} emojiClassName={emojiSize} />
            </del>
          );
        }
        return (
          <TwemojiText key={idx} text={tok.value} emojiClassName={emojiSize} />
        );
      })}
    </>
  );
}

export interface ChatMessageRowProps {
  msg: ChannelMessage;
  isGrouped: boolean;
  authorProfile?: UserProfile;
  currentUser: UserProfile;
  server: ServerProfile;
  channelId: string;
  globalBadges: GlobalBadge[];
  membersByUsername: Map<string, UserProfile>;
  canReact: boolean;
  canReply: boolean;
  canEditOwn?: boolean;
  canDeleteOwn?: boolean;
  canModerate: boolean;
  canPin: boolean;
  isEditing: boolean;
  editingText: string;
  savingEdit: boolean;
  isTapped: boolean;
  pickerOpen: boolean;
  isHighlighted: boolean;
  editTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  registerMessageRef: (msgId: string, el: HTMLDivElement | null) => void;
  onTapMessage: (msgId: string) => void;
  onSelectAuthor: (authorId: string) => void;
  onJumpToMessage: (messageId: string) => void;
  onToggleReaction: (msg: ChannelMessage, emoji: string) => void;
  onOpenReactionBoard: (msgId: string) => void;
  onStartReply: (msg: ChannelMessage, authorDisplay: string) => void;
  onStartEdit: (msg: ChannelMessage) => void;
  onChangeEditText: (text: string) => void;
  onCancelEdit: () => void;
  onCommitEdit: (msg: ChannelMessage) => void;
  onDelete: (msg: ChannelMessage) => void;
  onTogglePin: (msg: ChannelMessage) => void;
  onTipAuthor?: (msg: ChannelMessage, amount: number) => Promise<{ ok: boolean; error?: string }>;
}

export const ChatMessageRow = memo(function ChatMessageRow({
  msg,
  isGrouped,
  authorProfile,
  currentUser,
  server,
  channelId,
  globalBadges,
  membersByUsername,
  canReact,
  canReply,
  canEditOwn = true,
  canDeleteOwn = true,
  canModerate,
  canPin,
  isEditing,
  editingText,
  savingEdit,
  isTapped,
  pickerOpen,
  isHighlighted,
  editTextareaRef,
  registerMessageRef,
  onTapMessage,
  onSelectAuthor,
  onJumpToMessage,
  onToggleReaction,
  onOpenReactionBoard,
  onStartReply,
  onStartEdit,
  onChangeEditText,
  onCancelEdit,
  onCommitEdit,
  onDelete,
  onTogglePin,
  onTipAuthor,
}: ChatMessageRowProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tipMenuOpen, setTipMenuOpen] = useState(false);
  const [tipBusy, setTipBusy] = useState(false);

  const displayName =
    authorProfile?.displayName ||
    authorProfile?.username ||
    msg.authorName ||
    msg.authorUsername ||
    'User';
  const authorNamePres = useMemo(
    () => buildUserNamePresentation(authorProfile?.nameStyle, { compact: true }),
    [authorProfile?.nameStyle],
  );
  const authorDeco = authorProfile
    ? getAvatarDecorationById(authorProfile.avatarDecorationId)
    : null;
  const authorDecoAsset = authorDeco?.items?.[0]?.asset ?? null;
  const isAuthorOwner = authorProfile
    ? isServerOwner(authorProfile, server)
    : false;
  const authorBadges = useMemo(
    () => (authorProfile ? getUserEquippedBadges(globalBadges, authorProfile) : []),
    [globalBadges, authorProfile],
  );

  const isOwn = msg.authorId === currentUser.id;
  const authorCanEmbedLinks = authorProfile
    ? canEmbedLinks(authorProfile, server)
    : true;
  const allowEveryoneRender =
    msg.mentions !== undefined
      ? Boolean(msg.mentions.everyone)
      : authorProfile
        ? canMentionEveryone(authorProfile, server)
        : false;

  const isMentioningMe = useMemo(
    () => !isOwn && doesMessageMentionUser(msg, currentUser, allowEveryoneRender),
    [isOwn, msg, currentUser, allowEveryoneRender],
  );
  const canEdit = isOwn && canEditOwn && Boolean(msg.content);
  const canDelete = (isOwn && canDeleteOwn) || canModerate;

  const reactionEntries = useMemo(
    () =>
      msg.reactions
        ? Object.entries(msg.reactions)
            .map(([emoji, voters]) => ({
              emoji,
              count: Object.keys(voters).length,
              reacted: Boolean(voters[currentUser.id]),
            }))
            .filter((r) => r.count > 0)
        : [],
    [msg.reactions, currentUser.id],
  );

  const hasAttachments = Boolean(msg.attachments && msg.attachments.length > 0);
  const jumbo = useMemo(
    () => Boolean(msg.content && !hasAttachments && !msg.poll && isJumboEmojiOnly(msg.content)),
    [msg.content, hasAttachments, msg.poll],
  );
  const emojiSize = jumbo
    ? 'w-9 h-9 mx-0.5 align-middle'
    : 'w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em]';

  const segments = useMemo(
    () =>
      msg.content
        ? parseMessageSegmentsWithMap(
            msg.content,
            membersByUsername,
            allowEveryoneRender,
          )
        : [],
    [msg.content, membersByUsername, allowEveryoneRender],
  );

  async function handleCopy() {
    const textToCopy = msg.content || msg.poll?.question || '';
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div
      data-msg-id={msg.id}
      ref={(el) => registerMessageRef(msg.id, el)}
      onMouseEnter={() => {
        if (authorDecoAsset) setIsHovered(true);
      }}
      onMouseLeave={() => {
        if (isHovered) setIsHovered(false);
      }}
      onClick={(e) => {
        const targetEl = e.target as HTMLElement | null;
        if (
          targetEl?.closest(
            'button, a, video, img, textarea, input, [data-reaction-picker="true"]',
          )
        ) {
          return;
        }
        const sel = window.getSelection()?.toString();
        if (sel && sel.length > 0) return;
        onTapMessage(msg.id);
      }}
      className={`group relative rounded-md px-2.5 sm:px-3 mx-0 transition-colors ${
        isHighlighted
          ? 'bg-emerald-500/15 py-1.5 ring-1 ring-emerald-400/35'
          : isEditing
            ? 'bg-white/[0.06] py-1.5'
            : msg.pinned
              ? 'border-l-2 border-amber-400/70 bg-amber-500/[0.06] hover:bg-amber-500/[0.11]'
              : isMentioningMe
                ? 'border-l-2 border-amber-400 bg-amber-500/[0.11] hover:bg-amber-500/[0.16]'
                : isTapped
                  ? 'bg-white/[0.05]'
                  : 'hover:bg-white/[0.04]'
      } ${isGrouped ? 'py-0.5' : 'mt-3.5 pt-1 pb-0.5'}`}
    >
      {/* Floating hover / tap toolbar */}
      {!isEditing && (canReact || canReply || canEdit || canDelete || canPin || msg.content || (!isOwn && onTipAuthor)) && (
        <div
          data-reaction-picker="true"
          className={`transition-opacity absolute -top-4 right-1 sm:right-2 z-20 flex items-center gap-0.5 rounded-lg bg-[#0e0f11]/95 border border-white/15 p-0.5 shadow-xl ${
            pickerOpen || isTapped || tipMenuOpen
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto'
          }`}
        >
          {canReact && (
            <>
              {['👍', '❤️', '😂'].map((quickEmoji) => (
                <button
                  key={quickEmoji}
                  type="button"
                  onClick={() => onToggleReaction(msg, quickEmoji)}
                  title={`React with ${quickEmoji}`}
                  aria-label={`React with ${quickEmoji}`}
                  className="hidden sm:flex w-7 h-7 rounded-md items-center justify-center hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <TwemojiImg emoji={quickEmoji} className="w-4 h-4" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpenReactionBoard(msg.id)}
                title="Add Reaction"
                aria-label="Open reaction emoji board"
                className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                <SmilePlus className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </>
          )}

          {canReply && (
            <button
              type="button"
              onClick={() => onStartReply(msg, displayName)}
              title="Reply"
              aria-label="Reply to message"
              className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              <CornerUpLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          )}

          {!isOwn && onTipAuthor && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setTipMenuOpen((v) => !v)}
                title={`Gift Stars to ${displayName}`}
                aria-label={`Gift Stars to ${displayName}`}
                className={`w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                  tipMenuOpen
                    ? 'text-amber-300 bg-amber-500/20'
                    : 'text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/15'
                }`}
              >
                <Star className="w-4 h-4 md:w-3.5 md:h-3.5 fill-current" />
              </button>
              {tipMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-30 rounded-xl bg-[#101218]/98 border border-amber-400/35 p-2 shadow-2xl flex items-center gap-1 whitespace-nowrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80 px-1">
                    Gift
                  </span>
                  {[10, 25, 50, 100].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={tipBusy}
                      onClick={async () => {
                        setTipBusy(true);
                        await onTipAuthor(msg, amt);
                        setTipBusy(false);
                        setTipMenuOpen(false);
                      }}
                      className="px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/35 text-[11px] font-bold text-amber-200 tabular-nums transition-colors cursor-pointer disabled:opacity-50"
                    >
                      +{amt} ⭐
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {canPin && (
            <button
              type="button"
              onClick={() => onTogglePin(msg)}
              title={msg.pinned ? 'Unpin message' : 'Pin message'}
              aria-label={msg.pinned ? 'Unpin message' : 'Pin message'}
              className={`w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                msg.pinned
                  ? 'text-amber-300 bg-amber-500/15 hover:bg-amber-500/25'
                  : 'text-white/75 hover:text-amber-200 hover:bg-white/[0.1]'
              }`}
            >
              {msg.pinned ? (
                <PinOff className="w-4 h-4 md:w-3.5 md:h-3.5" />
              ) : (
                <Pin className="w-4 h-4 md:w-3.5 md:h-3.5" />
              )}
            </button>
          )}

          {(msg.content || msg.poll?.question) && (
            <button
              type="button"
              onClick={handleCopy}
              title={copied ? 'Copied!' : 'Copy text'}
              aria-label="Copy message text"
              className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 md:w-3.5 md:h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-4 h-4 md:w-3.5 md:h-3.5" />
              )}
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => onStartEdit(msg)}
              title="Edit"
              aria-label="Edit message"
              className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(msg)}
              title="Delete"
              aria-label="Delete message"
              className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Pinned indicator line */}
      {msg.pinned && (
        <div className="flex items-center gap-1.5 ml-14 mb-1 text-[11px] font-medium text-amber-300/90">
          <Pin className="w-3 h-3 shrink-0" />
          <span>Pinned{msg.pinnedBy ? ` by ${msg.pinnedBy}` : ''}</span>
        </div>
      )}

      {/* Reply reference spine */}
      {msg.replyTo && (
        <button
          type="button"
          onClick={() => onJumpToMessage(msg.replyTo!.messageId)}
          className="flex items-center gap-2 ml-5 mb-1 pl-3 border-l-2 border-t-2 border-white/20 rounded-tl-md pt-0.5 text-left text-xs text-white/55 hover:text-white/85 transition-colors max-w-full cursor-pointer"
        >
          <span className="font-semibold text-white/75 shrink-0">
            @{msg.replyTo.authorName}
          </span>
          <span className="truncate">
            <TwemojiText text={msg.replyTo.text} />
          </span>
        </button>
      )}

      <div className="flex items-start gap-3.5">
        {isGrouped ? (
          <div className="w-10 shrink-0 flex items-center justify-center pt-0.5">
            <span className="opacity-0 group-hover:opacity-100 text-[10px] text-white/40 tabular-nums select-none">
              {formatShortTime(msg.createdAt)}
            </span>
          </div>
        ) : (
          <button
            type="button"
            data-member-row="true"
            onClick={() => onSelectAuthor(msg.authorId)}
            className="shrink-0 mt-0.5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-white"
          >
            <AvatarMedia
              avatarUrl={authorProfile?.avatarUrl ?? null}
              avatarColor={authorProfile?.avatarColor ?? '#5865F2'}
              avatarCrop={authorProfile?.avatarCrop ?? DEFAULT_CROP}
              sizeClass="w-10 h-10"
              logoClass="w-7 h-7"
              decorationAsset={authorDecoAsset}
              decorationAnimate={isHovered}
            />
          </button>
        )}

        <div className="min-w-0 flex-1">
          {!isGrouped && (
            <div className="flex items-center gap-2 flex-wrap leading-tight mb-0.5">
              <button
                type="button"
                data-member-row="true"
                onClick={() => onSelectAuthor(msg.authorId)}
                style={authorNamePres.style}
                className={`text-[14.5px] font-semibold text-white hover:underline cursor-pointer ${authorNamePres.className}`}
              >
                {displayName}
              </button>
              <UserBadgesInline badges={authorBadges} size="sm" />
              {isAuthorOwner && (
                <span title="Server Owner" className="shrink-0">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                </span>
              )}
              <span className="text-[11px] text-white/40 tabular-nums select-none">
                {formatMessageTimestamp(msg.createdAt)}
              </span>
            </div>
          )}

          {isEditing ? (
            <div className="mt-1 space-y-1.5">
              <textarea
                ref={editTextareaRef}
                rows={1}
                value={editingText}
                onChange={(e) => {
                  onChangeEditText(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onCancelEdit();
                  } else if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onCommitEdit(msg);
                  }
                }}
                className="w-full rounded-lg bg-black/50 border border-white/25 px-3 py-2 text-[16px] md:text-[14.5px] leading-[1.4] text-white focus:outline-none focus:border-white/50 resize-none no-scrollbar select-text"
              />
              <div className="flex items-center gap-1.5 text-[11px] text-white/55">
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="text-white/80 hover:underline cursor-pointer"
                >
                  escape
                </button>
                <span>to cancel</span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => onCommitEdit(msg)}
                  disabled={savingEdit || !editingText.trim()}
                  className="text-white/80 hover:underline cursor-pointer disabled:opacity-50"
                >
                  enter
                </button>
                <span>to {savingEdit ? 'saving...' : 'save'}</span>
              </div>
            </div>
          ) : (
            <>
              {msg.content && (
                <p
                  className={`${
                    jumbo ? 'py-0.5 leading-normal' : 'text-[14.5px] leading-[1.4]'
                  } text-white/90 whitespace-pre-wrap break-words select-text`}
                >
                  {segments.map((seg, sIdx) => {
                    if (seg.type === 'mention-special') {
                      return (
                        <span
                          key={sIdx}
                          className="inline-flex items-center px-1 rounded bg-amber-500/25 text-amber-200 font-semibold border border-amber-400/25"
                        >
                          {seg.raw}
                        </span>
                      );
                    }
                    if (seg.type === 'mention-user') {
                      const isMe = seg.user.id === currentUser.id;
                      const hoisted = getMemberHoistedRole(server, seg.user.id);
                      return (
                        <button
                          key={sIdx}
                          type="button"
                          data-member-row="true"
                          onClick={() => onSelectAuthor(seg.user.id)}
                          style={
                            !isMe &&
                            hoisted?.colorStart &&
                            hoisted.colorStart.toLowerCase() !== '#ffffff'
                              ? {
                                  color: hoisted.colorStart,
                                  backgroundColor: hexToRgba(hoisted.colorStart, 0.16),
                                }
                              : undefined
                          }
                          className={`inline px-1 rounded font-semibold transition-colors cursor-pointer ${
                            isMe
                              ? 'bg-amber-500/30 text-amber-100 hover:bg-amber-500/40'
                              : 'bg-indigo-500/25 text-indigo-200 hover:bg-indigo-500/40'
                          }`}
                        >
                          @{seg.user.displayName || seg.user.username}
                        </button>
                      );
                    }
                    if (seg.type === 'url') {
                      if (!authorCanEmbedLinks) {
                        return <span key={sIdx}>{seg.raw}</span>;
                      }
                      return (
                        <a
                          key={sIdx}
                          href={seg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-300 hover:text-sky-200 underline underline-offset-2 break-all"
                        >
                          {seg.raw}
                        </a>
                      );
                    }
                    return (
                      <RichFormattedText
                        key={sIdx}
                        text={seg.value}
                        emojiSize={emojiSize}
                      />
                    );
                  })}
                  {msg.editedAt ? (
                    <span className="ml-1.5 text-[10px] text-white/40 select-none">
                      (edited)
                    </span>
                  ) : null}
                </p>
              )}

              {!msg.content && msg.editedAt ? (
                <span className="text-[10px] text-white/40 select-none">
                  (edited)
                </span>
              ) : null}

              {msg.attachments && msg.attachments.length > 0 && (
                <ChatMediaGallery attachments={msg.attachments} />
              )}

              {msg.poll && (
                <PollMessageCard
                  serverId={server.id}
                  channelId={channelId}
                  message={msg}
                  poll={msg.poll}
                  currentUser={currentUser}
                  canModerate={canModerate}
                />
              )}

              {reactionEntries.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {reactionEntries.map((r) => (
                    <button
                      key={r.emoji}
                      type="button"
                      disabled={!canReact}
                      onClick={() => onToggleReaction(msg, r.emoji)}
                      className={`px-2 py-0.5 rounded-md border text-xs inline-flex items-center gap-1.5 transition-colors ${
                        canReact ? 'cursor-pointer' : 'cursor-default opacity-80'
                      } ${
                        r.reacted
                          ? 'bg-emerald-500/20 border-emerald-400/45 text-white'
                          : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-white/80'
                      }`}
                    >
                      <TwemojiImg emoji={r.emoji} className="w-4 h-4" />
                      <span className="text-[11px] font-semibold tabular-nums">
                        {r.count}
                      </span>
                    </button>
                  ))}
                  {canReact && (
                    <button
                      type="button"
                      data-reaction-picker="true"
                      onClick={() => onOpenReactionBoard(msg.id)}
                      title="Add reaction"
                      aria-label="Add reaction from emoji board"
                      className="px-2 py-0.5 rounded-md border border-white/10 bg-white/[0.04] hover:bg-white/[0.12] text-white/60 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <SmilePlus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
});
