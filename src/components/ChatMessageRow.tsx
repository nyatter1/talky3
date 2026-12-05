import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  Crown,
  Pencil,
  Pin,
  PinOff,
  SmilePlus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import { isServerOwner, type ServerProfile } from '../lib/servers';
import { getUserServerBoostCount, userHasBoostedServer } from '../lib/serverBoosts';
import {
  canUserEmbedLinksInChannel,
  canUserMentionEveryoneInChannel,
  getMemberHoistedRole,
} from '../lib/roles';
import { hexToRgba, type ServerChannelItem } from '../lib/serverStyles';
import { buildUserNamePresentation } from '../lib/userStyles';
import type { ChannelMessage } from '../lib/messages';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import {
  getCachedGlobalRanks,
  getUserGlobalRank,
  type GlobalRank,
} from '../lib/ranks';
import {
  formatEmojiTokensForCopy,
  isJumboEmojiOnly,
  parseCustomReactionKey,
  type ServerCustomEmoji,
} from '../lib/emojis';
import {
  doesMessageMentionUser,
  parseMarkdownInline,
  parseMessageSegmentsWithMap,
  splitMarkdownCodeBlocks,
  type MessageSegment,
} from '../lib/mentions';
import { AvatarMedia } from './ProfileMedia';
import { getPetById } from '../lib/pets';
import {
  BotBadgeInline,
  GuildTagInline,
  LevelBadgeInline,
  PetInline,
  RankBadgeInline,
  ServerBoosterBadgeInline,
  UserBadgesInline,
  VerifiedBadgeInline,
} from './BadgeStrip';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { ChatMediaGallery } from './ChatMediaGallery';
import { ChatDuelCard } from './ChatDuelCard';
import { PollMessageCard } from './PollMessageCard';
import { BotComponentsView, BotEmbedsView } from './BotMessageComponents';
import { STAR_TIP_PRESETS } from '../lib/starTips';
import { Tooltip } from './Tooltip';
import { CustomEmojiImg, TwemojiImg, TwemojiText } from './Twemoji';
import { useContextMenuBinder } from './ContextMenu';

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

const RichFormattedText = memo(function RichFormattedText({
  text,
  emojiSize,
  customEmojis,
  depth = 0,
}: {
  text: string;
  emojiSize: string;
  customEmojis?: ServerCustomEmoji[];
  depth?: number;
}) {
  const tokens = useMemo(
    () => (depth >= 4 ? [{ type: 'text' as const, value: text }] : parseMarkdownInline(text)),
    [text, depth],
  );
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<number, boolean>>({});

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.type === 'code') {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 mx-0.5 rounded bg-black/65 border border-white/15 font-mono text-[0.88em] text-white/90"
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
                  : 'bg-white/[0.12] border border-white/[0.06] text-transparent hover:bg-white/[0.18] select-none [&_*]:opacity-0'
              }`}
            >
              <RichFormattedText
                text={tok.value}
                emojiSize={emojiSize}
                customEmojis={customEmojis}
                depth={depth + 1}
              />
            </button>
          );
        }
        if (tok.type === 'bolditalic') {
          return (
            <strong key={idx} className="font-bold italic text-white">
              <RichFormattedText
                text={tok.value}
                emojiSize={emojiSize}
                customEmojis={customEmojis}
                depth={depth + 1}
              />
            </strong>
          );
        }
        if (tok.type === 'bold') {
          return (
            <strong key={idx} className="font-bold text-white">
              <RichFormattedText
                text={tok.value}
                emojiSize={emojiSize}
                customEmojis={customEmojis}
                depth={depth + 1}
              />
            </strong>
          );
        }
        if (tok.type === 'underline') {
          return (
            <span key={idx} className="underline underline-offset-2 decoration-white/80">
              <RichFormattedText
                text={tok.value}
                emojiSize={emojiSize}
                customEmojis={customEmojis}
                depth={depth + 1}
              />
            </span>
          );
        }
        if (tok.type === 'italic') {
          return (
            <em key={idx} className="italic text-white/95">
              <RichFormattedText
                text={tok.value}
                emojiSize={emojiSize}
                customEmojis={customEmojis}
                depth={depth + 1}
              />
            </em>
          );
        }
        if (tok.type === 'strike') {
          return (
            <del key={idx} className="line-through text-white/55">
              <RichFormattedText
                text={tok.value}
                emojiSize={emojiSize}
                customEmojis={customEmojis}
                depth={depth + 1}
              />
            </del>
          );
        }
        return (
          <TwemojiText
            key={idx}
            text={tok.value}
            emojiClassName={emojiSize}
            customEmojis={customEmojis}
          />
        );
      })}
    </>
  );
});

const FencedCodeBlock = memo(function FencedCodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copiedCode, setCopiedCode] = useState(false);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1400);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="my-1.5 rounded-xl bg-black/70 border border-white/15 overflow-hidden max-w-2xl">
      <div className="px-3 py-1.5 bg-white/[0.04] border-b border-white/[0.08] flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-white/55">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
        >
          {copiedCode ? (
            <>
              <Check className="w-3 h-3 text-emerald-300" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="px-3 py-2.5 text-[12.5px] leading-[1.45] font-mono text-white/90 overflow-x-auto select-text">
        <code>{code}</code>
      </pre>
    </div>
  );
});

export interface ChatMessageRowProps {
  msg: ChannelMessage;
  isGrouped: boolean;
  authorProfile?: UserProfile;
  authorGuildTag?: ResolvedGuildTag | null;
  currentUser: UserProfile;
  server: ServerProfile;
  customEmojis?: ServerCustomEmoji[];
  channel?: ServerChannelItem | null;
  channelId: string;
  globalBadges: GlobalBadge[];
  globalRanks?: GlobalRank[];
  membersByUsername: Map<string, UserProfile>;
  channelsByName?: Map<string, ServerChannelItem>;
  onSelectChannel?: (channelId: string) => void;
  dmReceiptStatus?: 'sending' | 'sent' | 'delivered' | 'read' | null;
  showDmReceiptLabel?: boolean;
  canReact: boolean;
  canReply: boolean;
  canEditOwn?: boolean;
  canDeleteOwn?: boolean;
  canModerate: boolean;
  canPin: boolean;
  canUseBotComponents?: boolean;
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
  onSendStarTip?: (
    msg: ChannelMessage,
    amount: number,
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenContextMenu?: (
    msg: ChannelMessage,
    coords: { x: number; y: number },
  ) => void;
  onOpenUserContextMenu?: (
    userId: string,
    coords: { x: number; y: number },
  ) => void;
}

export const ChatMessageRow = memo(function ChatMessageRow({
  msg,
  isGrouped,
  authorProfile,
  authorGuildTag,
  currentUser,
  server,
  customEmojis,
  channel,
  channelId,
  globalBadges,
  globalRanks,
  membersByUsername,
  channelsByName,
  onSelectChannel,
  dmReceiptStatus = null,
  showDmReceiptLabel = false,
  canReact,
  canReply,
  canEditOwn = true,
  canDeleteOwn = true,
  canModerate,
  canPin,
  canUseBotComponents = true,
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
  onSendStarTip,
  onOpenContextMenu,
  onOpenUserContextMenu,
}: ChatMessageRowProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tipMenuOpen, setTipMenuOpen] = useState(false);
  const [tipBusy, setTipBusy] = useState(false);
  const [tipFeedback, setTipFeedback] = useState<string | null>(null);
  const { bind: bindContextMenu, consumeLongPressClick } = useContextMenuBinder();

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
  const authorPet = authorProfile ? getPetById(authorProfile.petId) : null;
  const isAuthorOwner = authorProfile
    ? isServerOwner(authorProfile, server)
    : false;
  const authorBadges = useMemo(
    () => (authorProfile ? getUserEquippedBadges(globalBadges, authorProfile) : []),
    [globalBadges, authorProfile],
  );
  const resolvedRanks = globalRanks ?? getCachedGlobalRanks();
  const authorRank = useMemo(
    () => (authorProfile ? getUserGlobalRank(authorProfile, resolvedRanks) : null),
    [authorProfile, resolvedRanks],
  );

  const isOwn = msg.authorId === currentUser.id;
  const authorCanEmbedLinks = authorProfile
    ? canUserEmbedLinksInChannel(authorProfile, server, channel)
    : true;
  const allowEveryoneRender =
    msg.mentions !== undefined
      ? Boolean(msg.mentions.everyone)
      : authorProfile
        ? canUserMentionEveryoneInChannel(authorProfile, server, channel)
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

  const serverCustomEmojis = customEmojis ?? server.customEmojis;
  const hasAttachments = Boolean(msg.attachments && msg.attachments.length > 0);
  const hasEmbedsOrUi = Boolean(
    (msg.embeds && msg.embeds.length > 0) || (msg.components && msg.components.length > 0),
  );
  const jumbo = useMemo(
    () =>
      Boolean(
        msg.content &&
          !hasAttachments &&
          !hasEmbedsOrUi &&
          !msg.poll &&
          isJumboEmojiOnly(msg.content, serverCustomEmojis),
      ),
    [msg.content, hasAttachments, hasEmbedsOrUi, msg.poll, serverCustomEmojis],
  );
  const emojiSize = jumbo
    ? 'w-9 h-9 mx-0.5 align-middle'
    : 'w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em]';

  const blockSegments = useMemo(
    () => (msg.content ? splitMarkdownCodeBlocks(msg.content) : []),
    [msg.content],
  );

  async function handleCopy() {
    const raw = msg.content || msg.poll?.question || '';
    const textToCopy = formatEmojiTokensForCopy(raw);
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  const canTipAuthor = Boolean(onSendStarTip && !isOwn && !authorProfile?.isBot);

  async function handleTipAmount(amount: number) {
    if (!onSendStarTip || tipBusy) return;
    setTipBusy(true);
    setTipFeedback(null);
    const res = await onSendStarTip(msg, amount);
    setTipBusy(false);
    if (res.ok) {
      setTipMenuOpen(false);
      setTipFeedback(`Sent ${amount} ⭐`);
      window.setTimeout(() => setTipFeedback(null), 2200);
    } else {
      setTipFeedback(res.error || 'Could not send tip.');
    }
  }

  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    registerMessageRef(msg.id, rowRef.current);
    return () => {
      registerMessageRef(msg.id, null);
    };
  }, [msg.id, registerMessageRef]);

  const boosterCount = useMemo(
    () =>
      userHasBoostedServer(server, msg.authorId)
        ? getUserServerBoostCount(server, msg.authorId)
        : 0,
    [server, msg.authorId],
  );

  return (
    <div
      data-msg-id={msg.id}
      ref={rowRef}
      {...(onOpenContextMenu && !isEditing
        ? bindContextMenu((coords) => onOpenContextMenu(msg, coords))
        : {})}
      onMouseEnter={() => {
        if (authorDecoAsset) setIsHovered(true);
      }}
      onMouseLeave={() => {
        if (isHovered) setIsHovered(false);
      }}
      onClick={(e) => {
        if (consumeLongPressClick()) return;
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
      className={`context-menu-target ${
        isEditing || isHighlighted || pickerOpen || tipMenuOpen ? '' : 'perf-row '
      }group relative rounded-md px-3 sm:px-4 mx-0 transition-colors ${
        isHighlighted
          ? 'bg-white/[0.14] py-1.5 ring-1 ring-white/45'
          : isEditing
            ? 'bg-white/[0.06] py-1.5'
            : msg.pinned
              ? 'border-l-2 border-amber-400/70 bg-amber-500/[0.06] hover:bg-amber-500/[0.11]'
              : isMentioningMe
                ? 'border-l-2 border-amber-400 bg-amber-500/[0.11] hover:bg-amber-500/[0.16]'
                : isTapped
                  ? 'bg-white/[0.05]'
                  : 'hover:bg-white/[0.04]'
      } ${isGrouped ? 'py-[2px]' : 'mt-[17px] pt-0.5 pb-[2px]'}`}
    >
      {/* Floating hover / tap toolbar */}
      {!isEditing && (canReact || canReply || canEdit || canDelete || canPin || canTipAuthor || msg.content) && (
        <div
          data-reaction-picker="true"
          className={`transition-opacity absolute -top-4 right-2 sm:right-3 z-20 max-w-[calc(100vw-1.5rem)] flex flex-wrap items-center gap-0.5 rounded-lg discord-glass-popover p-0.5 ${
            pickerOpen || isTapped || tipMenuOpen
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto'
          }`}
        >
          {canReact && (
            <>
              {['👍', '❤️', '😂'].map((quickEmoji) => (
                <Tooltip key={quickEmoji} content={`React ${quickEmoji}`} side="top">
                  <button
                    type="button"
                    onClick={() => onToggleReaction(msg, quickEmoji)}
                    aria-label={`React with ${quickEmoji}`}
                    className="hidden sm:flex w-7 h-7 rounded-md items-center justify-center hover:bg-white/[0.1] transition-colors cursor-pointer"
                  >
                    <TwemojiImg emoji={quickEmoji} className="w-4 h-4" />
                  </button>
                </Tooltip>
              ))}
              <Tooltip content="Add Reaction" side="top">
                <button
                  type="button"
                  onClick={() => onOpenReactionBoard(msg.id)}
                  aria-label="Open reaction emoji board"
                  className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <SmilePlus className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
              </Tooltip>
            </>
          )}

          {canReply && (
            <Tooltip content="Reply" side="top">
              <button
                type="button"
                onClick={() => onStartReply(msg, displayName)}
                aria-label="Reply to message"
                className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                <CornerUpLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </Tooltip>
          )}

          {canTipAuthor && (
            <div className="relative">
              <Tooltip content="Gift Stars" side="top">
                <button
                  type="button"
                  onClick={() => {
                    setTipFeedback(null);
                    setTipMenuOpen((v) => !v);
                  }}
                  aria-label="Gift Stars to author"
                  className={`w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                    tipMenuOpen
                      ? 'bg-amber-400/20 text-amber-200'
                      : 'text-amber-300/85 hover:text-amber-200 hover:bg-white/[0.1]'
                  }`}
                >
                  <Sparkles className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
              </Tooltip>

              {tipMenuOpen && (
                <div className="absolute right-0 top-9 z-40 rounded-xl discord-glass-popover border border-white/15 p-2 shadow-2xl w-52 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-white/80">
                    <span>Gift Stars to {displayName}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {STAR_TIP_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={tipBusy}
                        onClick={() => handleTipAmount(amt)}
                        className="h-7 rounded-lg bg-amber-500/15 hover:bg-amber-400 hover:text-black border border-amber-400/30 text-[11px] font-bold text-amber-200 transition-colors cursor-pointer disabled:opacity-50 tabular-nums"
                      >
                        {amt}
                      </button>
                    ))}
                  </div>
                  {tipFeedback && (
                    <p className="text-[10.5px] text-rose-300">{tipFeedback}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {canPin && (
            <Tooltip content={msg.pinned ? 'Unpin' : 'Pin'} side="top">
              <button
                type="button"
                onClick={() => onTogglePin(msg)}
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
            </Tooltip>
          )}

          {(msg.content || msg.poll?.question) && (
            <Tooltip content={copied ? 'Copied!' : 'Copy'} side="top">
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy message text"
                className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 md:w-3.5 md:h-3.5 text-white" />
                ) : (
                  <Copy className="w-4 h-4 md:w-3.5 md:h-3.5" />
                )}
              </button>
            </Tooltip>
          )}

          {canEdit && (
            <Tooltip content="Edit" side="top">
              <button
                type="button"
                onClick={() => onStartEdit(msg)}
                aria-label="Edit message"
                className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </Tooltip>
          )}

          {canDelete && (
            <Tooltip content="Delete" side="top">
              <button
                type="button"
                onClick={() => onDelete(msg)}
                aria-label="Delete message"
                className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </Tooltip>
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

      {/* Slash command invocation indicator */}
      {msg.slashCommand && (
        <div className="flex flex-wrap items-center gap-1.5 ml-5 mb-1 pl-3 border-l-2 border-t-2 border-sky-400/35 rounded-tl-md pt-0.5 text-[11px] text-white/65">
          <span className="font-mono font-bold text-sky-300">
            /{msg.slashCommand.commandName}
          </span>
          {msg.slashCommand.options &&
            Object.entries(msg.slashCommand.options).map(([k, v]) => (
              <span
                key={k}
                className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-white/[0.08] border border-white/10 text-[10.5px] text-white/80"
              >
                <span className="text-white/45">{k}:</span>
                <span className="font-medium max-w-[160px] truncate">{v}</span>
              </span>
            ))}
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
            <TwemojiText text={msg.replyTo.text} customEmojis={serverCustomEmojis} />
          </span>
        </button>
      )}

      <div className="flex items-start gap-3 sm:gap-3.5">
        {isGrouped ? (
          <div className="w-9 sm:w-10 shrink-0 flex items-center justify-center pt-0.5">
            <span className="opacity-0 group-hover:opacity-100 text-[10px] text-white/40 tabular-nums select-none">
              {formatShortTime(msg.createdAt)}
            </span>
          </div>
        ) : (
          <button
            type="button"
            data-member-row="true"
            {...(onOpenUserContextMenu
              ? bindContextMenu((coords) => onOpenUserContextMenu(msg.authorId, coords), {
                  stopPropagation: true,
                })
              : {})}
            onClick={() => {
              if (consumeLongPressClick()) return;
              onSelectAuthor(msg.authorId);
            }}
            className="context-menu-target shrink-0 mt-0.5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-white"
          >
            <AvatarMedia
              avatarUrl={authorProfile?.avatarUrl ?? null}
              avatarColor={authorProfile?.avatarColor ?? '#262626'}
              avatarCrop={authorProfile?.avatarCrop ?? DEFAULT_CROP}
              sizeClass="w-9 h-9 sm:w-10 sm:h-10"
              logoClass="w-6 h-6 sm:w-7 sm:h-7"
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
                {...(onOpenUserContextMenu
                  ? bindContextMenu(
                      (coords) => onOpenUserContextMenu(msg.authorId, coords),
                      { stopPropagation: true },
                    )
                  : {})}
                onClick={() => {
                  if (consumeLongPressClick()) return;
                  onSelectAuthor(msg.authorId);
                }}
                style={authorNamePres.style}
                className={`context-menu-target text-[14.5px] font-semibold text-white hover:underline cursor-pointer ${authorNamePres.className}`}
              >
                {displayName}
              </button>
              <PetInline pet={authorPet} size="xs" />
              <BotBadgeInline isBot={authorProfile?.isBot} compact />
              <VerifiedBadgeInline verified={authorProfile?.verified} size="xs" />
              {!authorProfile?.isBot && (
                <LevelBadgeInline xp={authorProfile?.xp} compact />
              )}
              <GuildTagInline guildTag={authorGuildTag} compact />
              <RankBadgeInline rank={authorRank} compact />
              <ServerBoosterBadgeInline boosts={boosterCount} compact />
              <UserBadgesInline badges={authorBadges} size="sm" />
              {isAuthorOwner && (
                <Tooltip content="Server Owner" side="top">
                  <span className="shrink-0 inline-flex items-center">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                  </span>
                </Tooltip>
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
                className="w-full rounded-lg discord-glass-input px-3 py-2 text-[16px] md:text-[14.5px] leading-[1.4] text-white focus:outline-none focus:border-white/40 resize-none no-scrollbar select-text"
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
                <div
                  className={`${
                    jumbo ? 'py-0.5 leading-normal' : 'text-[14.5px] leading-[1.4]'
                  } text-white/90 whitespace-pre-wrap break-words max-md:select-none md:select-text context-menu-target`}
                >
                  {(() => {
                    const renderInlineText = (rawText: string) => {
                      const lineSegs: MessageSegment[] = parseMessageSegmentsWithMap(
                        rawText,
                        membersByUsername,
                        allowEveryoneRender,
                        channelsByName,
                      );
                      return lineSegs.map((seg, sIdx) => {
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
                              {...(onOpenUserContextMenu
                                ? bindContextMenu(
                                    (coords) =>
                                      onOpenUserContextMenu(seg.user.id, coords),
                                    { stopPropagation: true },
                                  )
                                : {})}
                              onClick={() => {
                                if (consumeLongPressClick()) return;
                                onSelectAuthor(seg.user.id);
                              }}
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
                              className={`context-menu-target inline px-1 rounded font-semibold transition-colors cursor-pointer ${
                                isMe
                                  ? 'bg-amber-500/30 text-amber-100 hover:bg-amber-500/40'
                                  : 'bg-white/[0.14] text-white hover:bg-white/[0.22]'
                              }`}
                            >
                              @{seg.user.displayName || seg.user.username}
                            </button>
                          );
                        }
                        if (seg.type === 'mention-channel') {
                          const canJump = Boolean(onSelectChannel);
                          return (
                            <button
                              key={sIdx}
                              type="button"
                              disabled={!canJump}
                              onClick={() => onSelectChannel?.(seg.channel.id)}
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-white/[0.13] border border-white/15 text-white font-semibold transition-colors ${
                                canJump
                                  ? 'hover:bg-white/[0.22] hover:border-white/30 cursor-pointer'
                                  : 'cursor-default'
                              }`}
                            >
                              <span className="text-white/60">#</span>
                              <span>{seg.channel.name}</span>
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
                              className="text-white/90 hover:text-white underline underline-offset-2 break-all"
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
                            customEmojis={serverCustomEmojis}
                          />
                        );
                      });
                    };

                    return blockSegments.map((blk, bIdx) => {
                      const isLastBlock = bIdx === blockSegments.length - 1;
                      if (blk.type === 'codeblock') {
                        return (
                          <div key={bIdx}>
                            <FencedCodeBlock
                              language={blk.language}
                              code={blk.code}
                            />
                            {isLastBlock && msg.editedAt ? (
                              <span className="text-[10px] text-white/40 select-none">
                                (edited)
                              </span>
                            ) : null}
                          </div>
                        );
                      }

                      // Split block into contiguous blockquote groups vs regular text lines
                      const rawLines = blk.content.split('\n');
                      const groups: { quote: boolean; lines: string[] }[] = [];
                      for (const line of rawLines) {
                        const isQuote = line.startsWith('> ') || line === '>';
                        const cleanLine = isQuote
                          ? line.startsWith('> ')
                            ? line.slice(2)
                            : ''
                          : line;
                        const last = groups[groups.length - 1];
                        if (last && last.quote === isQuote) {
                          last.lines.push(cleanLine);
                        } else {
                          groups.push({ quote: isQuote, lines: [cleanLine] });
                        }
                      }

                      return (
                        <span key={bIdx}>
                          {groups.map((grp, gIdx) => {
                            const isLastGroup = isLastBlock && gIdx === groups.length - 1;
                            const joined = grp.lines.join('\n');
                            if (grp.quote) {
                              return (
                                <blockquote
                                  key={gIdx}
                                  className="my-1 pl-3 border-l-[3px] border-white/35 text-white/85"
                                >
                                  {renderInlineText(joined)}
                                  {isLastGroup && msg.editedAt ? (
                                    <span className="ml-1.5 text-[10px] text-white/40 select-none">
                                      (edited)
                                    </span>
                                  ) : null}
                                </blockquote>
                              );
                            }
                            return (
                              <span key={gIdx}>
                                {renderInlineText(joined)}
                                {gIdx < groups.length - 1 && !groups[gIdx + 1]?.quote ? '\n' : null}
                                {isLastGroup && msg.editedAt ? (
                                  <span className="ml-1.5 text-[10px] text-white/40 select-none">
                                    (edited)
                                  </span>
                                ) : null}
                              </span>
                            );
                          })}
                        </span>
                      );
                    });
                  })()}
                </div>
              )}

              {!msg.content && msg.editedAt ? (
                <span className="text-[10px] text-white/40 select-none">
                  (edited)
                </span>
              ) : null}

              {msg.attachments && msg.attachments.length > 0 && (
                <ChatMediaGallery attachments={msg.attachments} userId={currentUser.id} />
              )}

              {msg.embeds && msg.embeds.length > 0 && (
                <BotEmbedsView embeds={msg.embeds} />
              )}

              {msg.components && msg.components.length > 0 && (
                <BotComponentsView
                  message={msg}
                  currentUser={currentUser}
                  canInteract={canUseBotComponents}
                />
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

              {msg.duelId && (
                <ChatDuelCard duelId={msg.duelId} currentUser={currentUser} />
              )}

              {((msg.starTipsTotal && msg.starTipsTotal > 0) || tipFeedback) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {msg.starTipsTotal && msg.starTipsTotal > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-[11px] font-semibold text-amber-200 tabular-nums">
                      <img src="/stars.png" alt="" className="w-3 h-3 object-contain" />
                      <span>{msg.starTipsTotal.toLocaleString()} Stars gifted</span>
                    </span>
                  ) : null}
                  {tipFeedback && !tipMenuOpen && (
                    <span className="text-[11px] font-medium text-amber-200">
                      {tipFeedback}
                    </span>
                  )}
                </div>
              )}

              {reactionEntries.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {reactionEntries.map((r) => {
                    const customReaction = parseCustomReactionKey(
                      r.emoji,
                      serverCustomEmojis,
                    );
                    return (
                      <button
                        key={r.emoji}
                        type="button"
                        disabled={!canReact}
                        onClick={() => onToggleReaction(msg, r.emoji)}
                        title={customReaction ? customReaction.label : undefined}
                        className={`px-2 py-0.5 rounded-md border text-xs inline-flex items-center gap-1.5 transition-colors ${
                          canReact ? 'cursor-pointer' : 'cursor-default opacity-80'
                        } ${
                          r.reacted
                            ? 'bg-white/[0.18] border-white/50 text-white'
                            : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-white/80'
                        }`}
                      >
                        {customReaction ? (
                          <CustomEmojiImg
                            name={customReaction.emoji?.name || 'emoji'}
                            url={customReaction.emoji?.url ?? null}
                            className="w-4 h-4"
                          />
                        ) : (
                          <TwemojiImg emoji={r.emoji} className="w-4 h-4" />
                        )}
                        <span className="text-[11px] font-semibold tabular-nums">
                          {r.count}
                        </span>
                      </button>
                    );
                  })}
                  {canReact && (
                    <Tooltip content="Add Reaction" side="top">
                      <button
                        type="button"
                        data-reaction-picker="true"
                        onClick={() => onOpenReactionBoard(msg.id)}
                        aria-label="Add reaction from emoji board"
                        className="px-2 py-0.5 rounded-md border border-white/10 bg-white/[0.04] hover:bg-white/[0.12] text-white/60 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <SmilePlus className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                  )}
                </div>
              )}

              {dmReceiptStatus && (
                <div
                  className={`${
                    showDmReceiptLabel
                      ? 'flex'
                      : isTapped
                        ? 'flex'
                        : 'hidden group-hover:flex'
                  } mt-1 items-center gap-1 text-[10.5px] select-none ${
                    dmReceiptStatus === 'read'
                      ? 'text-sky-300/95 font-medium'
                      : dmReceiptStatus === 'delivered'
                        ? 'text-white/60'
                        : 'text-white/45'
                  }`}
                >
                  {dmReceiptStatus === 'sending' ? (
                    <Clock className="w-3 h-3 shrink-0" />
                  ) : dmReceiptStatus === 'sent' ? (
                    <Check className="w-3 h-3 shrink-0" />
                  ) : (
                    <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {dmReceiptStatus === 'sending'
                      ? 'Sending...'
                      : dmReceiptStatus === 'read'
                        ? 'Read'
                        : dmReceiptStatus === 'delivered'
                          ? 'Delivered'
                          : 'Sent'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
});
