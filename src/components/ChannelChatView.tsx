import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  ArrowDown,
  BarChart2,
  Bold,
  CheckCircle2,
  Clock,
  Code,
  Copy,
  CornerUpLeft,
  EyeOff,
  Film,
  Globe,
  Hash,
  ImagePlus,
  Italic,
  Lock,
  Mic,
  Music,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Quote,
  RotateCcw,
  SendHorizontal,
  ShieldAlert,
  Smile,
  Square,
  Strikethrough,
  Swords,
  Trash2,
  Type,
  Underline,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import { type ServerProfile } from '../lib/servers';
import { getServerBoostPerks } from '../lib/serverBoosts';
import {
  canDeleteOwnMessages,
  canEditOwnMessages,
  canSendInLocked,
  canUserAttachInChannel,
  canUserCreatePollsInChannel,
  canUserManageMessagesInChannel,
  canUserMentionEveryoneInChannel,
  canUserPinMessagesInChannel,
  canUserReactInChannel,
  canUserReadHistoryInChannel,
  canUserReplyInChannel,
  canUserSendGifsInChannel,
  canUserSendInChannel,
  canUserSendVoiceInChannel,
  canUserStartDuelsInChannel,
  canUserUseBotComponentsInChannel,
  canUserUseRichFormattingInChannel,
  canUserUseSlashInChannel,
  canUserViewChannel,
  checkIsOwner,
  resolveChannelPermission,
} from '../lib/roles';
import {
  markDmRead,
  subscribeToDmPeerReceipt,
  type DmReceiptState,
  type GroupDmThread,
} from '../lib/social';
import { MESSAGE_XP_AMOUNT, awardUserXp } from '../lib/xp';
import {
  evaluateBannedWords,
  evaluateOutgoingMessageAutoMod,
  getAutoModExemptions,
  getEffectiveCooldownSeconds,
  getRemainingCooldownMs,
  getRemainingSpamMuteMs,
  recordMessageSentForAutoMod,
} from '../lib/automod';
import {
  buildChannelTextPresentation,
  hexToRgba,
  type ServerChannelItem,
} from '../lib/serverStyles';
import {
  compareMessageChronology,
  createChannelMessageKey,
  deleteChannelMessage,
  editChannelMessage,
  sendChannelMessage,
  setChannelTypingStatus,
  subscribeToChannelMessages,
  subscribeToChannelTyping,
  toggleMessageReaction,
  togglePinChannelMessage,
  wipeAllServerMessages,
  type ChannelMessage,
  type MessageAttachment,
  type MessagePoll,
  type MessageReplyRef,
  type MessageSlashCommandMeta,
  type TypingUserEntry,
} from '../lib/messages';
import {
  isSupportedChatAudio,
  isSupportedChatImage,
  isSupportedChatVideo,
  uploadChatAttachmentToCloudinary,
} from '../lib/cloudinary';
import { type GlobalBadge } from '../lib/badges';
import {
  buildCustomEmojiToken,
  buildCustomReactionKey,
  EMOJI_CATALOG,
  extractActiveEmojiQuery,
  formatEmojiTokensForCopy,
  getCustomEmojiByShortcode,
  getEmojiByShortcode,
  getTwemojiUrlCandidates,
  loadRecentEmojis,
  parseCustomEmojiToken,
  recordRecentEmoji,
  replaceEmojiShortcodes,
  searchCustomEmojis,
  searchEmojis,
  splitTextByEmojis,
  type EmojiEntry,
  type ServerCustomEmoji,
} from '../lib/emojis';
import {
  buildChannelNameMap,
  buildMemberUsernameMap,
  extractActiveChannelMentionQuery,
  extractActiveMentionQuery,
  extractMessageMentions,
  searchChannelMentionCandidates,
  searchMentionCandidates,
  type MentionCandidate,
} from '../lib/mentions';
import { EmojiAutocompletePopup, EmojiBoard } from './EmojiBoard';
import {
  ChannelMentionAutocompletePopup,
  MentionAutocompletePopup,
} from './MentionAutocompletePopup';
import { ChatMessageRow } from './ChatMessageRow';
import { DuelChallengeModal } from './DuelChallengeModal';
import { PollModal } from './PollModal';
import { createDuel, type DuelGameType } from '../lib/duels';
import { sendStarTip } from '../lib/starTips';
import { AvatarMedia } from './ProfileMedia';
import { BotBadgeInline, RankBadgeInline, VerifiedBadgeInline } from './BadgeStrip';
import { GifPicker, type KlipyGifResult } from './GifPicker';
import { ImageSearchModal } from './ImageSearchModal';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { Tooltip } from './Tooltip';
import { TwemojiText } from './Twemoji';
import { renderChannelGlyph } from './ServerSidebarItemView';
import { FESTIVE_EMOJI_REGEX, triggerSnowBurst } from '../lib/snowfall';
import { isAdminUser } from '../lib/badges';
import {
  getCachedGlobalRanks,
  getUserGlobalRank,
  getUserGlobalRankPermissions,
  type GlobalRank,
} from '../lib/ranks';
import {
  subscribeToServerBotCommands,
  type BotCommandOption,
  type ServerBotSlashCommand,
} from '../lib/botRuntime';
import type { ContextMenuEntry, ContextMenuState } from './ContextMenu';

interface PendingAttachment {
  id: string;
  file: File;
  kind: 'image' | 'video' | 'audio';
  previewUrl: string;
  progress: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface PendingOutgoingMessage {
  msg: ChannelMessage;
  status: 'sending' | 'failed';
  error?: string;
  serverId: string;
  channelId: string;
  replyTo?: MessageReplyRef | null;
}

export interface DmChatContext {
  peer?: UserProfile;
  isGroup?: boolean;
  group?: GroupDmThread;
  groupMembers?: UserProfile[];
  onManageGroup?: () => void;
  canSend: boolean;
  blockedReason?: string;
  isBlockedBySelf?: boolean;
  onUnblock?: () => void;
  canAddFriend?: boolean;
  onAddFriend?: () => void;
  onAfterMessageSent?: (previewText: string) => void;
}

interface ChannelChatViewProps {
  user: UserProfile;
  server: ServerProfile;
  availableCustomEmojis?: ServerCustomEmoji[];
  channel: ServerChannelItem;
  members: UserProfile[];
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  resolveGuildTag?: (targetUser: UserProfile) => ResolvedGuildTag | null;
  jumpTarget?: { messageId: string; nonce: number } | null;
  pendingInsertText?: { text: string; nonce: number } | null;
  dmContext?: DmChatContext;
  onUserUpdated?: (updated: UserProfile) => void;
  onMessagesChange?: (messages: ChannelMessage[]) => void;
  onSelectAuthor: (authorId: string) => void;
  onSelectChannel?: (channelId: string) => void;
  onOpenContextMenu?: (menu: ContextMenuState) => void;
  onOpenUserContextMenu?: (
    userId: string,
    coords: { x: number; y: number },
  ) => void;
}

const SLASH_TEXT_COMMANDS: Record<string, string> = {
  '/shrug': '¯\\_(ツ)_/¯',
  '/tableflip': '(╯°□°)╯︵ ┻━┻',
  '/unflip': '┬─┬ノ( º _ ºノ)',
  '/lenny': '( ͡° ͜ʖ ͡°)',
  '/smirk': '(¬‿¬)',
  '/disapproval': '(ಠ_ಠ)',
  '/crying': '(ಥ﹏ಥ)',
  '/unimpressed': '(; —_—)',
  '/fight': "(ง'̀-'́)ง",
  '/rageflip': '(ノಠ益ಠ)ノ彡┻━┻',
};

function createComposerEmojiNode(emoji: string): HTMLImageElement {
  const img = document.createElement('img');
  img.alt = emoji;
  img.dataset.emoji = emoji;
  img.draggable = false;
  img.className =
    'inline-block w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em] select-none pointer-events-none';
  const candidates = getTwemojiUrlCandidates(emoji);
  let candidateIdx = 0;
  if (candidates.length > 0) {
    img.src = candidates[0];
  }
  img.onerror = () => {
    candidateIdx += 1;
    if (candidateIdx < candidates.length) {
      img.src = candidates[candidateIdx];
    } else {
      img.replaceWith(document.createTextNode(emoji));
    }
  };
  return img;
}

function createComposerCustomEmojiNode(
  token: string,
  name: string,
  url: string,
): HTMLImageElement {
  const img = document.createElement('img');
  img.alt = `:${name}:`;
  img.title = `:${name}:`;
  img.dataset.emoji = token;
  img.draggable = false;
  img.className =
    'inline-block w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em] object-contain select-none pointer-events-none';
  img.src = url;
  img.onerror = () => {
    img.replaceWith(document.createTextNode(`:${name}:`));
  };
  return img;
}

function getComposerNodeTextLength(node: Node): number {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.nodeValue || '').replace(/\u200B/g, '').length;
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as HTMLElement;
    if (el.tagName === 'IMG') {
      return (el.dataset.emoji || el.getAttribute('alt') || '').length;
    }
    if (el.tagName === 'BR') {
      return el.dataset.trailing === 'true' ? 0 : 1;
    }
  }
  return 0;
}

function serializeComposerDom(root: HTMLElement): string {
  let out = '';
  const children = Array.from(root.childNodes);
  for (let i = 0; i < children.length; i += 1) {
    const node = children[i];
    if (node.nodeType === Node.TEXT_NODE) {
      out += (node.nodeValue || '').replace(/\u200B/g, '');
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName;
      if (tag === 'IMG') {
        out += el.dataset.emoji || el.getAttribute('alt') || '';
      } else if (tag === 'BR') {
        if (el.dataset.trailing !== 'true') {
          out += '\n';
        }
      } else if (tag === 'DIV' || tag === 'P' || tag === 'LI') {
        if (i > 0 && !out.endsWith('\n')) {
          out += '\n';
        }
        out += serializeComposerDom(el);
      } else {
        out += serializeComposerDom(el);
      }
    }
  }
  return out;
}

function composerDomNeedsRender(
  root: HTMLElement,
  targetText: string,
  customEmojis?: ServerCustomEmoji[],
): boolean {
  if (serializeComposerDom(root) !== targetText) return true;
  if (root.querySelector('div, p, span, font, b, i, u')) return true;
  const allowedIds = new Set((customEmojis || []).map((ce) => ce.id));
  const customImgs = root.querySelectorAll('img[data-emoji^="<:"]');
  for (const imgEl of Array.from(customImgs)) {
    const rawToken = (imgEl as HTMLElement).dataset.emoji || '';
    const parsed = parseCustomEmojiToken(rawToken);
    if (!parsed || !allowedIds.has(parsed.id)) {
      return true;
    }
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let curr = walker.nextNode();
  while (curr) {
    const val = curr.nodeValue || '';
    if (
      val &&
      splitTextByEmojis(val, customEmojis).some(
        (p) =>
          p.type === 'emoji' ||
          (p.type === 'custom-emoji' && Boolean(p.url)),
      )
    ) {
      return true;
    }
    curr = walker.nextNode();
  }
  return false;
}

function getComposerSelectionOffsets(root: HTMLElement): { start: number; end: number } {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) {
    const len = serializeComposerDom(root).length;
    return { start: len, end: len };
  }
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    const len = serializeComposerDom(root).length;
    return { start: len, end: len };
  }

  function resolvePoint(container: Node, offset: number): number {
    if (container === root) {
      let total = 0;
      const limit = Math.min(offset, root.childNodes.length);
      for (let i = 0; i < limit; i += 1) {
        total += getComposerNodeTextLength(root.childNodes[i]);
      }
      return total;
    }

    let total = 0;
    let found = false;
    function walk(node: Node): void {
      if (found) return;
      if (node === container) {
        if (node.nodeType === Node.TEXT_NODE) {
          const slice = (node.nodeValue || '').slice(0, offset).replace(/\u200B/g, '');
          total += slice.length;
        } else {
          const limit = Math.min(offset, node.childNodes.length);
          for (let i = 0; i < limit; i += 1) {
            total += getComposerNodeTextLength(node.childNodes[i]);
          }
        }
        found = true;
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        total += (node.nodeValue || '').replace(/\u200B/g, '').length;
        return;
      }
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        if (el.tagName === 'IMG' || el.tagName === 'BR') {
          total += getComposerNodeTextLength(el);
          return;
        }
      }
      for (const child of Array.from(node.childNodes)) {
        walk(child);
        if (found) return;
      }
    }

    for (const child of Array.from(root.childNodes)) {
      walk(child);
      if (found) break;
    }
    return total;
  }

  const start = resolvePoint(range.startContainer, range.startOffset);
  const end = range.collapsed
    ? start
    : resolvePoint(range.endContainer, range.endOffset);
  return { start: Math.min(start, end), end: Math.max(start, end) };
}

function setComposerCaretOffset(root: HTMLElement, rawOffset: number): void {
  const sel = window.getSelection();
  if (!sel) return;
  const totalLen = serializeComposerDom(root).length;
  const target = Math.max(0, Math.min(rawOffset, totalLen));
  const range = document.createRange();

  let remaining = target;
  const children = Array.from(root.childNodes);
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child.nodeType === Node.TEXT_NODE) {
      const len = (child.nodeValue || '').length;
      if (remaining <= len) {
        range.setStart(child, remaining);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      remaining -= len;
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const len = getComposerNodeTextLength(el);
      if (remaining === 0) {
        range.setStart(root, i);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      if (remaining <= len) {
        range.setStart(root, i + 1);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      remaining -= len;
    }
  }

  range.selectNodeContents(root);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

function renderComposerDom(
  root: HTMLElement,
  text: string,
  customEmojis?: ServerCustomEmoji[],
): void {
  root.innerHTML = '';
  if (!text) return;
  const lines = text.split('\n');
  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) {
      root.appendChild(document.createElement('br'));
    }
    if (line.length > 0) {
      const parts = splitTextByEmojis(line, customEmojis);
      for (const part of parts) {
        if (part.type === 'emoji') {
          root.appendChild(createComposerEmojiNode(part.value));
        } else if (part.type === 'custom-emoji' && part.url) {
          root.appendChild(
            createComposerCustomEmojiNode(part.value, part.name, part.url),
          );
        } else if (part.value.length > 0) {
          root.appendChild(document.createTextNode(part.value));
        }
      }
    }
  });
  if (text.endsWith('\n')) {
    const trailing = document.createElement('br');
    trailing.dataset.trailing = 'true';
    root.appendChild(trailing);
  }
}

export function ChannelChatView({
  user,
  server,
  availableCustomEmojis,
  channel,
  members,
  globalBadges = [],
  globalRanks,
  resolveGuildTag,
  jumpTarget = null,
  pendingInsertText = null,
  dmContext,
  onUserUpdated,
  onMessagesChange,
  onSelectAuthor,
  onSelectChannel,
  onOpenContextMenu,
  onOpenUserContextMenu,
}: ChannelChatViewProps) {
  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [pendingOutgoing, setPendingOutgoing] = useState<PendingOutgoingMessage[]>([]);
  const [lastLocalSentAt, setLastLocalSentAt] = useState(0);
  const [typingUsers, setTypingUsers] = useState<TypingUserEntry[]>([]);
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const [replyingTo, setReplyingTo] = useState<MessageReplyRef | null>(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [duelModalOpen, setDuelModalOpen] = useState(false);
  const [composerGifOpen, setComposerGifOpen] = useState(false);
  const [chatImageSearchOpen, setChatImageSearchOpen] = useState(false);
  const [formattingBarOpen, setFormattingBarOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceRecordMs, setVoiceRecordMs] = useState(0);
  const [voiceSending, setVoiceSending] = useState(false);
  const [voiceLevels, setVoiceLevels] = useState<number[]>(() =>
    Array.from({ length: 18 }, () => 0.16),
  );
  const [composerCursor, setComposerCursor] = useState(0);
  const [autocompleteIndex, setAutocompleteIndex] = useState(0);
  const [dismissedTriggerAt, setDismissedTriggerAt] = useState<number | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [dismissedMentionAt, setDismissedMentionAt] = useState<number | null>(null);
  const [channelMentionIndex, setChannelMentionIndex] = useState(0);
  const [dismissedChannelAt, setDismissedChannelAt] = useState<number | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [tappedMsgId, setTappedMsgId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [commandNotice, setCommandNotice] = useState('');
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [botSlashCommands, setBotSlashCommands] = useState<ServerBotSlashCommand[]>([]);
  const [activeSlashCommand, setActiveSlashCommand] = useState<ServerBotSlashCommand | null>(null);
  const [slashOptionValues, setSlashOptionValues] = useState<Record<string, string>>({});
  const sessionOpenedAtRef = useRef<number>(Date.now());
  const slashFieldInputRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});
  const [dmPeerReceipt, setDmPeerReceipt] = useState<DmReceiptState>({
    lastDeliveredAt: 0,
    lastReadAt: 0,
  });

  const resolvedRanks = globalRanks ?? getCachedGlobalRanks();
  const isDeveloper =
    isAdminUser(user) ||
    getUserGlobalRankPermissions(user, resolvedRanks).fullAccessAnyServer;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const streamContentRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const desiredCursorRef = useRef<{ offset: number; focus: boolean } | null>(null);
  const isComposingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shouldStickBottomRef = useRef(true);
  const isScrolledUpRef = useRef(false);
  const pendingStickRafRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const lastScrollHeightRef = useRef(0);
  const lastClientHeightRef = useRef(0);
  const setScrolledUpSafe = useCallback((next: boolean) => {
    if (isScrolledUpRef.current !== next) {
      isScrolledUpRef.current = next;
      setIsScrolledUp(next);
    }
  }, []);
  const pendingAttachmentsRef = useRef<PendingAttachment[]>([]);
  pendingAttachmentsRef.current = pendingAttachments;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceStartedAtRef = useRef<number>(0);
  const voiceAnalyserRafRef = useRef<number | null>(null);
  const voiceAudioCtxRef = useRef<AudioContext | null>(null);
  const discardVoiceNoteRef = useRef(false);

  const lastTypingPingAtRef = useRef(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const isTypingActiveRef = useRef(false);

  const onMessagesChangeRef = useRef(onMessagesChange);
  onMessagesChangeRef.current = onMessagesChange;

  const isDm = Boolean(dmContext);
  useEffect(() => {
    if (isDm || !server?.id) {
      setBotSlashCommands([]);
      return;
    }
    return subscribeToServerBotCommands(server.id, members, setBotSlashCommands);
  }, [isDm, server?.id, members]);

  const boostPerks = useMemo(
    () => getServerBoostPerks(isDm ? null : server),
    [isDm, server],
  );
  const serverCustomEmojis = useMemo(
    () => availableCustomEmojis ?? (isDm ? [] : server.customEmojis || []),
    [availableCustomEmojis, isDm, server.customEmojis],
  );
  const canModerate = isDm ? false : canUserManageMessagesInChannel(user, server, channel);
  const canEditOwn = isDm ? true : canEditOwnMessages(user, server);
  const canDeleteOwn = isDm ? true : canDeleteOwnMessages(user, server);
  const canPin = isDm ? true : canUserPinMessagesInChannel(user, server, channel);
  const canSpeakInLocked = isDm
    ? true
    : resolveChannelPermission(
        user,
        server,
        channel,
        'sendInLocked',
        canSendInLocked(user, server),
      );
  const canSpeak = isDm
    ? Boolean(dmContext?.canSend)
    : canUserSendInChannel(user, server, channel);
  const canReply = isDm
    ? Boolean(dmContext?.canSend)
    : canUserReplyInChannel(user, server, channel) && canSpeak;
  const canReact = isDm
    ? Boolean(dmContext?.canSend)
    : canUserReactInChannel(user, server, channel);
  const canUploadMedia = isDm
    ? Boolean(dmContext?.canSend)
    : canUserAttachInChannel(user, server, channel);
  const canSendGifs = isDm
    ? Boolean(dmContext?.canSend)
    : canUserSendGifsInChannel(user, server, channel);
  const canSendVoice = isDm
    ? Boolean(dmContext?.canSend)
    : canUserSendVoiceInChannel(user, server, channel);
  const canStartPoll = isDm
    ? Boolean(dmContext?.canSend)
    : canUserCreatePollsInChannel(user, server, channel);
  const canStartDuel = isDm
    ? Boolean(dmContext?.canSend)
    : canUserStartDuelsInChannel(user, server, channel);
  const canSlash = isDm ? true : canUserUseSlashInChannel(user, server, channel);
  const canUseBotComponents = isDm ? true : canUserUseBotComponentsInChannel(user, server, channel);
  const canRichFormat = isDm ? true : canUserUseRichFormattingInChannel(user, server, channel);
  const canReadHistory = isDm ? true : canUserReadHistoryInChannel(user, server, channel);
  const canPingEveryone = isDm
    ? false
    : canUserMentionEveryoneInChannel(user, server, channel);
  const { exemptCooldown } = isDm
    ? { exemptCooldown: true }
    : getAutoModExemptions(user, server);
  const effectiveCooldownSec = isDm ? 0 : getEffectiveCooldownSeconds(server, channel);

  const lastOwnChannelMessageAt = useMemo(() => {
    let latest = lastLocalSentAt;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].authorId === user.id && messages[i].createdAt > latest) {
        latest = messages[i].createdAt;
        break;
      }
    }
    return latest;
  }, [messages, user.id, lastLocalSentAt]);

  const cooldownMsLeft = useMemo(() => {
    void nowTick;
    if (isDm) return 0;
    return getRemainingCooldownMs(user, server, channel, lastOwnChannelMessageAt);
  }, [isDm, user, server, channel, lastOwnChannelMessageAt, nowTick]);

  const spamMuteMsLeft = useMemo(() => {
    void nowTick;
    if (isDm) return 0;
    return getRemainingSpamMuteMs(user, server);
  }, [isDm, user, server, nowTick]);

  const modTimeoutMsLeft = useMemo(() => {
    void nowTick;
    if (isDm) return 0;
    if (checkIsOwner(user, server)) return 0;
    const until = server.memberTimeouts?.[user.id] ?? 0;
    return until > Date.now() ? until - Date.now() : 0;
  }, [isDm, user, server, nowTick]);

  const cooldownSecLeft = Math.ceil(cooldownMsLeft / 1000);
  const spamMuteSecLeft = Math.ceil(spamMuteMsLeft / 1000);
  const modTimeoutSecLeft = Math.ceil(modTimeoutMsLeft / 1000);

  const hasTempTimer = Boolean(!isDm && channel.isTemporary && channel.expiresAt);
  useEffect(() => {
    if (cooldownMsLeft <= 0 && spamMuteMsLeft <= 0 && modTimeoutMsLeft <= 0 && !hasTempTimer) return;
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, hasTempTimer ? 5000 : 1000);
    return () => window.clearInterval(id);
  }, [cooldownMsLeft > 0, spamMuteMsLeft > 0, modTimeoutMsLeft > 0, hasTempTimer]);

  const memberMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const m of members) {
      map.set(m.id, m);
    }
    map.set(user.id, user);
    return map;
  }, [members, user]);

  const allMembersList = useMemo(
    () => Array.from(memberMap.values()),
    [memberMap],
  );

  const membersByUsername = useMemo(
    () => buildMemberUsernameMap(allMembersList),
    [allMembersList],
  );

  const visibleServerChannels = useMemo(
    () =>
      isDm
        ? []
        : server.items.filter(
            (it): it is ServerChannelItem =>
              it.type === 'channel' && canUserViewChannel(user, server, it),
          ),
    [isDm, server, user],
  );

  const channelsByName = useMemo(
    () => (isDm ? undefined : buildChannelNameMap(visibleServerChannels)),
    [isDm, visibleServerChannels],
  );

  const cleanupVoiceRecorderResources = useCallback(() => {
    if (voiceTimerRef.current !== null) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceAnalyserRafRef.current !== null) {
      cancelAnimationFrame(voiceAnalyserRafRef.current);
      voiceAnalyserRafRef.current = null;
    }
    if (voiceAudioCtxRef.current) {
      voiceAudioCtxRef.current.close().catch(() => {});
      voiceAudioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    setVoiceRecording(false);
    setVoiceRecordMs(0);
    setVoiceLevels(Array.from({ length: 18 }, () => 0.16));
  }, []);

  useEffect(() => {
    return () => {
      discardVoiceNoteRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop error on unmount
        }
      }
      cleanupVoiceRecorderResources();
      for (const att of pendingAttachmentsRef.current) {
        if (att.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(att.previewUrl);
        }
      }
    };
  }, [cleanupVoiceRecorderResources]);

  function clearLocalTyping(srvId = server.id, chId = channel.id) {
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (isTypingActiveRef.current) {
      isTypingActiveRef.current = false;
      lastTypingPingAtRef.current = 0;
      void setChannelTypingStatus(srvId, chId, user, false);
    }
  }

  function pingTypingStatus() {
    if (!canSpeak) return;
    const now = Date.now();
    if (!isTypingActiveRef.current || now - lastTypingPingAtRef.current >= 2500) {
      isTypingActiveRef.current = true;
      lastTypingPingAtRef.current = now;
      void setChannelTypingStatus(server.id, channel.id, user, true);
    }
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      typingStopTimerRef.current = null;
      if (isTypingActiveRef.current) {
        isTypingActiveRef.current = false;
        void setChannelTypingStatus(server.id, channel.id, user, false);
      }
    }, 4000);
  }

  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = 'auto') => {
      const el = scrollContainerRef.current;
      if (!el) return;
      shouldStickBottomRef.current = true;
      setScrolledUpSafe(false);
      const scrollHeight = el.scrollHeight;
      const clientHeight = el.clientHeight;
      const delta = scrollHeight - el.scrollTop - clientHeight;
      if (behavior === 'smooth') {
        isProgrammaticScrollRef.current = true;
        el.scrollTo({ top: scrollHeight, behavior: 'smooth' });
      } else if (delta > 1) {
        isProgrammaticScrollRef.current = true;
        el.scrollTop = scrollHeight;
      }
      lastScrollTopRef.current = el.scrollTop;
      lastScrollHeightRef.current = scrollHeight;
      lastClientHeightRef.current = clientHeight;
      if (pendingStickRafRef.current !== null) {
        cancelAnimationFrame(pendingStickRafRef.current);
      }
      pendingStickRafRef.current = requestAnimationFrame(() => {
        pendingStickRafRef.current = null;
        isProgrammaticScrollRef.current = false;
        const curr = scrollContainerRef.current;
        if (curr) {
          lastScrollTopRef.current = curr.scrollTop;
          lastScrollHeightRef.current = curr.scrollHeight;
          lastClientHeightRef.current = curr.clientHeight;
        }
      });
    },
    [setScrolledUpSafe],
  );

  useEffect(() => {
    const srvId = server.id;
    const chId = channel.id;

    setMessages([]);
    setPendingOutgoing([]);
    setLastLocalSentAt(0);
    setSending(false);
    isComposingRef.current = false;
    setTypingUsers([]);
    onMessagesChangeRef.current?.([]);
    setEditingId(null);
    setEditingText('');
    setReplyingTo(null);
    setReactionPickerMsgId(null);
    setComposerEmojiOpen(false);
    setComposerGifOpen(false);
    setChatImageSearchOpen(false);
    setMobileToolsOpen(false);
    setPollModalOpen(false);
    setActiveSlashCommand(null);
    setSlashOptionValues({});
    sessionOpenedAtRef.current = Date.now();
    discardVoiceNoteRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore recorder stop on channel change
      }
    }
    cleanupVoiceRecorderResources();
    setTappedMsgId(null);
    setSendError('');
    setCommandNotice('');
    setScrolledUpSafe(false);
    setDismissedMentionAt(null);
    setDismissedChannelAt(null);
    setPendingAttachments((prev) => {
      for (const att of prev) {
        if (att.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(att.previewUrl);
        }
      }
      return [];
    });
    shouldStickBottomRef.current = true;
    lastScrollTopRef.current = 0;
    lastScrollHeightRef.current = 0;
    lastClientHeightRef.current = 0;

    const unsubMsgs = subscribeToChannelMessages(srvId, chId, (nextMsgs) => {
      setMessages(nextMsgs);
      onMessagesChangeRef.current?.(nextMsgs);
      if (nextMsgs.length > 0) {
        const syncedIds = new Set(nextMsgs.map((m) => m.id));
        setPendingOutgoing((prev) =>
          prev.filter(
            (item) =>
              item.serverId === srvId &&
              item.channelId === chId &&
              !syncedIds.has(item.msg.id),
          ),
        );
      }
    });
    const unsubTyping = subscribeToChannelTyping(srvId, chId, user.id, (typers) => {
      setTypingUsers(typers);
    });

    return () => {
      unsubMsgs();
      unsubTyping();
      clearLocalTyping(srvId, chId);
    };
  }, [server.id, channel.id, user.id]);

  // Subscribe to peer DM delivered/read receipts (1:1 DMs only)
  useEffect(() => {
    if (!isDm || dmContext?.isGroup || !dmContext?.peer?.id) {
      setDmPeerReceipt({ lastDeliveredAt: 0, lastReadAt: 0 });
      return;
    }
    return subscribeToDmPeerReceipt(channel.id, dmContext.peer.id, setDmPeerReceipt);
  }, [isDm, dmContext?.isGroup, dmContext?.peer?.id, channel.id]);

  // Mark incoming DM messages as delivered and read while this DM is actively viewed
  useEffect(() => {
    if (!isDm || !channel.id || !user.id) return;
    let latestIncomingAt = 0;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m.authorId !== user.id && m.createdAt > latestIncomingAt) {
        latestIncomingAt = m.createdAt;
        break;
      }
    }
    if (latestIncomingAt <= 0) return;

    const markVisibleRead = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        void markDmRead(channel.id, user.id, latestIncomingAt);
      }
    };
    markVisibleRead();
    document.addEventListener('visibilitychange', markVisibleRead);
    window.addEventListener('focus', markVisibleRead);
    return () => {
      document.removeEventListener('visibilitychange', markVisibleRead);
      window.removeEventListener('focus', markVisibleRead);
    };
  }, [isDm, channel.id, user.id, messages]);

  // Periodically prune expired typing indicators locally
  useEffect(() => {
    if (typingUsers.length === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => prev.filter((t) => now - t.updatedAt <= 6000));
    }, 2000);
    return () => window.clearInterval(id);
  }, [typingUsers.length]);

  const { visibleMessages, pendingStatusMap } = useMemo(() => {
    const baseMessages = canReadHistory
      ? messages
      : messages.filter((m) => m.createdAt >= sessionOpenedAtRef.current);
    const syncedIds = new Set(baseMessages.map((m) => m.id));
    const statusMap = new Map<string, PendingOutgoingMessage>();
    const activePending = pendingOutgoing.filter(
      (p) =>
        p.serverId === server.id &&
        p.channelId === channel.id &&
        !syncedIds.has(p.msg.id),
    );
    for (const p of activePending) {
      statusMap.set(p.msg.id, p);
    }
    if (activePending.length === 0) {
      return { visibleMessages: baseMessages, pendingStatusMap: statusMap };
    }
    const merged = [...baseMessages, ...activePending.map((p) => p.msg)].sort(
      compareMessageChronology,
    );
    return { visibleMessages: merged, pendingStatusMap: statusMap };
  }, [messages, pendingOutgoing, server.id, channel.id, canReadHistory]);

  const lastMessageId = visibleMessages[visibleMessages.length - 1]?.id ?? null;

  const latestOwnDmMsgId = useMemo(() => {
    if (!isDm) return null;
    for (let i = visibleMessages.length - 1; i >= 0; i -= 1) {
      if (visibleMessages[i].authorId === user.id) {
        return visibleMessages[i].id;
      }
    }
    return null;
  }, [isDm, visibleMessages, user.id]);

  useLayoutEffect(() => {
    if (!shouldStickBottomRef.current) return;
    scrollToBottom('auto');
    const raf = requestAnimationFrame(() => {
      if (shouldStickBottomRef.current) {
        scrollToBottom('auto');
      }
    });
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [visibleMessages.length, lastMessageId, server.id, channel.id, scrollToBottom]);

  useEffect(() => {
    const contentEl = streamContentRef.current;
    const scrollEl = scrollContainerRef.current;
    if (!contentEl || !scrollEl || typeof ResizeObserver === 'undefined') return;
    let resizeRaf: number | null = null;
    const ro = new ResizeObserver(() => {
      if (!shouldStickBottomRef.current || resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        if (shouldStickBottomRef.current) {
          scrollToBottom('auto');
        }
      });
    });
    ro.observe(contentEl);
    ro.observe(scrollEl);
    return () => {
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [scrollToBottom]);

  const handledJumpNonceRef = useRef<number | null>(null);

  const jumpToMessage = useCallback((messageId: string) => {
    const el = messageRefs.current[messageId];
    if (!el) return;
    shouldStickBottomRef.current = false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    setTimeout(() => {
      setHighlightedMsgId((curr) => (curr === messageId ? null : curr));
    }, 1700);
  }, []);

  useEffect(() => {
    if (!jumpTarget?.messageId) return;
    if (handledJumpNonceRef.current === jumpTarget.nonce) return;
    if (!messageRefs.current[jumpTarget.messageId]) return;
    handledJumpNonceRef.current = jumpTarget.nonce;
    const raf = requestAnimationFrame(() => {
      jumpToMessage(jumpTarget.messageId);
    });
    return () => cancelAnimationFrame(raf);
  }, [jumpTarget?.messageId, jumpTarget?.nonce, messages, jumpToMessage]);

  useEffect(() => {
    if (editingId && editTextareaRef.current) {
      const el = editTextareaRef.current;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    }
  }, [editingId]);

  useEffect(() => {
    const el = composerRef.current;
    if (!el || isComposingRef.current) return;
    const pendingCursor = desiredCursorRef.current;
    if (composerDomNeedsRender(el, composerText, serverCustomEmojis)) {
      const wasFocused = document.activeElement === el;
      const prevCursor = pendingCursor?.offset ?? getComposerSelectionOffsets(el).start;
      renderComposerDom(el, composerText, serverCustomEmojis);
      if (pendingCursor?.focus) {
        el.focus();
      }
      if (wasFocused || pendingCursor?.focus) {
        setComposerCaretOffset(el, prevCursor);
      }
    } else if (pendingCursor) {
      if (pendingCursor.focus) {
        el.focus();
      }
      if (document.activeElement === el || pendingCursor.focus) {
        setComposerCaretOffset(el, pendingCursor.offset);
      }
    }
    desiredCursorRef.current = null;
  }, [composerText, serverCustomEmojis]);

  useEffect(() => {
    if (!reactionPickerMsgId && !composerEmojiOpen && !composerGifOpen && !tappedMsgId) {
      return;
    }
    function closePicker(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (reactionPickerMsgId && !target?.closest('[data-reaction-picker="true"]')) {
        setReactionPickerMsgId(null);
      }
      if (
        composerEmojiOpen &&
        !target?.closest('[data-composer-emoji="true"]') &&
        !target?.closest('[data-reaction-picker="true"]')
      ) {
        setComposerEmojiOpen(false);
      }
      if (
        composerGifOpen &&
        !target?.closest('[data-composer-gif="true"]') &&
        !target?.closest('[data-gif-picker="true"]')
      ) {
        setComposerGifOpen(false);
      }
      if (tappedMsgId && !target?.closest(`[data-msg-id="${tappedMsgId}"]`)) {
        setTappedMsgId(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setReactionPickerMsgId(null);
        setComposerEmojiOpen(false);
        setComposerGifOpen(false);
      }
    }
    document.addEventListener('mousedown', closePicker);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', closePicker);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [reactionPickerMsgId, composerEmojiOpen, composerGifOpen, tappedMsgId]);

  const activeEmojiMatch = useMemo(() => {
    if (!canSpeak) return null;
    const match = extractActiveEmojiQuery(composerText, composerCursor);
    if (!match) return null;
    if (dismissedTriggerAt !== null && dismissedTriggerAt === match.startIndex) {
      return null;
    }
    return match;
  }, [canSpeak, composerText, composerCursor, dismissedTriggerAt]);

  const customEmojiAutocompleteResults = useMemo<ServerCustomEmoji[]>(() => {
    if (!activeEmojiMatch || serverCustomEmojis.length === 0) return [];
    return searchCustomEmojis(activeEmojiMatch.query, serverCustomEmojis, 10);
  }, [activeEmojiMatch, serverCustomEmojis]);

  const emojiAutocompleteResults = useMemo<EmojiEntry[]>(() => {
    if (!activeEmojiMatch) return [];
    if (!activeEmojiMatch.query) {
      const recent = loadRecentEmojis();
      const byChar = new Map(EMOJI_CATALOG.map((e) => [e.char, e]));
      const list: EmojiEntry[] = [];
      for (const ch of recent) {
        const found = byChar.get(ch);
        if (found) list.push(found);
      }
      return (list.length > 0 ? list : EMOJI_CATALOG).slice(0, 8);
    }
    return searchEmojis(activeEmojiMatch.query, 8);
  }, [activeEmojiMatch]);

  useEffect(() => {
    setAutocompleteIndex(0);
  }, [activeEmojiMatch?.query, activeEmojiMatch?.startIndex]);

  useEffect(() => {
    if (!activeEmojiMatch && dismissedTriggerAt !== null) {
      setDismissedTriggerAt(null);
    }
  }, [activeEmojiMatch, dismissedTriggerAt]);

  const activeMentionMatch = useMemo(() => {
    if (!canSpeak) return null;
    const match = extractActiveMentionQuery(composerText, composerCursor);
    if (!match) return null;
    if (dismissedMentionAt !== null && dismissedMentionAt === match.startIndex) {
      return null;
    }
    return match;
  }, [canSpeak, composerText, composerCursor, dismissedMentionAt]);

  const mentionAutocompleteResults = useMemo<MentionCandidate[]>(() => {
    if (!activeMentionMatch) return [];
    return searchMentionCandidates(
      activeMentionMatch.query,
      allMembersList,
      user.id,
      10,
      canPingEveryone,
    );
  }, [activeMentionMatch, allMembersList, user.id, canPingEveryone]);

  useEffect(() => {
    setMentionIndex(0);
  }, [activeMentionMatch?.query, activeMentionMatch?.startIndex]);

  useEffect(() => {
    if (!activeMentionMatch && dismissedMentionAt !== null) {
      setDismissedMentionAt(null);
    }
  }, [activeMentionMatch, dismissedMentionAt]);

  const activeChannelMatch = useMemo(() => {
    if (isDm || !canSpeak) return null;
    const match = extractActiveChannelMentionQuery(composerText, composerCursor);
    if (!match) return null;
    if (dismissedChannelAt !== null && dismissedChannelAt === match.startIndex) {
      return null;
    }
    return match;
  }, [isDm, canSpeak, composerText, composerCursor, dismissedChannelAt]);

  const channelAutocompleteResults = useMemo<ServerChannelItem[]>(() => {
    if (!activeChannelMatch) return [];
    return searchChannelMentionCandidates(
      activeChannelMatch.query,
      visibleServerChannels,
      10,
    );
  }, [activeChannelMatch, visibleServerChannels]);

  useEffect(() => {
    setChannelMentionIndex(0);
  }, [activeChannelMatch?.query, activeChannelMatch?.startIndex]);

  useEffect(() => {
    if (!activeChannelMatch && dismissedChannelAt !== null) {
      setDismissedChannelAt(null);
    }
  }, [activeChannelMatch, dismissedChannelAt]);

  const registerMessageRef = useCallback(
    (msgId: string, el: HTMLDivElement | null) => {
      if (el) {
        messageRefs.current[msgId] = el;
      } else {
        delete messageRefs.current[msgId];
      }
    },
    [],
  );

  const handleTapMessage = useCallback((msgId: string) => {
    setTappedMsgId((curr) => (curr === msgId ? null : msgId));
  }, []);

  const openReactionBoardForMessage = useCallback((msgId: string) => {
    setReactionPickerMsgId((curr) => (curr === msgId ? null : msgId));
    setComposerEmojiOpen(false);
  }, []);

  function insertEmojiIntoComposer(emojiChar: string) {
    const el = composerRef.current;
    const offsets =
      el && document.activeElement === el
        ? getComposerSelectionOffsets(el)
        : { start: composerCursor, end: composerCursor };
    const start = Math.max(0, Math.min(offsets.start, composerText.length));
    const end = Math.max(start, Math.min(offsets.end, composerText.length));
    const nextText =
      composerText.slice(0, start) + emojiChar + composerText.slice(end);
    const nextCursor = start + emojiChar.length;
    desiredCursorRef.current = { offset: nextCursor, focus: true };
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    if (sendError) setSendError('');
  }

  function wrapComposerSelection(prefix: string, suffix = prefix) {
    const el = composerRef.current;
    const liveRaw = el ? serializeComposerDom(el) : composerText;
    const offsets = el
      ? getComposerSelectionOffsets(el)
      : { start: composerCursor, end: composerCursor };
    const start = Math.max(0, Math.min(offsets.start, liveRaw.length));
    const end = Math.max(start, Math.min(offsets.end, liveRaw.length));
    const selected = liveRaw.slice(start, end);
    const nextText =
      liveRaw.slice(0, start) + prefix + selected + suffix + liveRaw.slice(end);
    const nextCursor =
      selected.length > 0
        ? start + prefix.length + selected.length + suffix.length
        : start + prefix.length;
    applyRawComposerText(nextText, nextCursor, true);
  }

  function insertLinePrefixInComposer(prefix: string) {
    const el = composerRef.current;
    const liveRaw = el ? serializeComposerDom(el) : composerText;
    const offsets = el
      ? getComposerSelectionOffsets(el)
      : { start: composerCursor, end: composerCursor };
    const start = Math.max(0, Math.min(offsets.start, liveRaw.length));
    const lineStart = liveRaw.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    if (liveRaw.slice(lineStart).startsWith(prefix)) {
      const nextText =
        liveRaw.slice(0, lineStart) + liveRaw.slice(lineStart + prefix.length);
      applyRawComposerText(
        nextText,
        Math.max(lineStart, start - prefix.length),
        true,
      );
      return;
    }
    const nextText =
      liveRaw.slice(0, lineStart) + prefix + liveRaw.slice(lineStart);
    applyRawComposerText(nextText, start + prefix.length, true);
  }

  async function startVoiceNoteRecording() {
    if (voiceRecording || voiceSending) return;
    if (!canSpeak || !canUploadMedia) {
      setSendError('You do not have permission to send voice notes here.');
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setSendError('Voice recording is not supported in this browser.');
      return;
    }

    setSendError('');
    setComposerEmojiOpen(false);
    setComposerGifOpen(false);
    discardVoiceNoteRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const chosenMime = preferredTypes.find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      const targetServerId = server.id;
      const targetChannelId = channel.id;
      const targetDm = isDm ? dmContext : undefined;
      const prevReply = replyingTo;

      recorder.onstop = async () => {
        const shouldDiscard = discardVoiceNoteRef.current;
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        const chunks = [...audioChunksRef.current];
        cleanupVoiceRecorderResources();

        if (shouldDiscard || chunks.length === 0) return;

        const ext = mimeType.includes('mp4')
          ? 'm4a'
          : mimeType.includes('ogg')
            ? 'ogg'
            : 'webm';
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 400) {
          setSendError('Voice note was too short.');
          return;
        }

        const voiceFile = new File(
          [blob],
          `voice-note-${Date.now()}.${ext}`,
          { type: mimeType },
        );

        setVoiceSending(true);
        try {
          const uploaded = await uploadChatAttachmentToCloudinary(
            voiceFile,
            undefined,
            {
              maxImageBytes: boostPerks.maxImageBytes,
              maxAudioBytes: boostPerks.maxAudioBytes,
              maxVideoBytes: boostPerks.maxVideoBytes,
            },
          );
          const clientMessageId = createChannelMessageKey(
            targetServerId,
            targetChannelId,
          );
          const now = Date.now();
          setLastLocalSentAt(now);
          setReplyingTo(null);
          shouldStickBottomRef.current = true;

          const optimisticMsg: ChannelMessage = {
            id: clientMessageId,
            serverId: targetServerId,
            channelId: targetChannelId,
            authorId: user.id,
            authorName: user.displayName || user.username,
            authorUsername: user.username,
            content: '',
            createdAt: now,
            editedAt: null,
            replyTo: prevReply,
            attachments: [uploaded],
          };

          setPendingOutgoing((prev) => [
            ...prev,
            {
              msg: optimisticMsg,
              status: 'sending',
              serverId: targetServerId,
              channelId: targetChannelId,
              replyTo: prevReply,
            },
          ]);

          await dispatchOutgoingMessage({
            targetServerId,
            targetChannelId,
            messageId: clientMessageId,
            content: '',
            replyTo: prevReply,
            attachments: [uploaded],
            rawForAutoMod: 'voice note',
            targetDmContext: targetDm,
          });
        } catch (err) {
          setSendError(
            err instanceof Error ? err.message : 'Could not send voice note.',
          );
        } finally {
          setVoiceSending(false);
        }
      };

      mediaRecorderRef.current = recorder;
      voiceStartedAtRef.current = Date.now();
      setVoiceRecordMs(0);
      setVoiceRecording(true);
      recorder.start(120);

      voiceTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - voiceStartedAtRef.current;
        setVoiceRecordMs(elapsed);
        if (elapsed >= 120_000 && mediaRecorderRef.current?.state === 'recording') {
          discardVoiceNoteRef.current = false;
          mediaRecorderRef.current.stop();
        }
      }, 100);

      // Live frequency meter for visual feedback
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        voiceAudioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);
        const freq = new Uint8Array(analyser.frequencyBinCount);
        const sampleLevels = () => {
          analyser.getByteFrequencyData(freq);
          const bars: number[] = [];
          const count = 18;
          for (let i = 0; i < count; i += 1) {
            const idx = Math.min(freq.length - 1, Math.floor((i * freq.length) / count));
            bars.push(Math.max(0.14, Math.min(1, freq[idx] / 210)));
          }
          setVoiceLevels(bars);
          voiceAnalyserRafRef.current = requestAnimationFrame(sampleLevels);
        };
        voiceAnalyserRafRef.current = requestAnimationFrame(sampleLevels);
      }
    } catch (err) {
      cleanupVoiceRecorderResources();
      setSendError(
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission denied.'
          : 'Could not start voice recording.',
      );
    }
  }

  function cancelVoiceNoteRecording() {
    discardVoiceNoteRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupVoiceRecorderResources();
      }
    } else {
      cleanupVoiceRecorderResources();
    }
  }

  function stopAndSendVoiceNote() {
    discardVoiceNoteRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupVoiceRecorderResources();
      }
    }
  }

  async function handleSendGif(gif: KlipyGifResult) {
    if (!canSpeak || !canUploadMedia) {
      setSendError('You do not have permission to send GIFs in this channel.');
      return;
    }
    if (modTimeoutSecLeft > 0) {
      setSendError(`You are timed out by a moderator for ${modTimeoutSecLeft}s.`);
      return;
    }
    setComposerGifOpen(false);
    clearLocalTyping();
    setSendError('');
    shouldStickBottomRef.current = true;
    setIsScrolledUp(false);

    const targetServerId = server.id;
    const targetChannelId = channel.id;
    const prevReply = replyingTo;
    const clientMessageId = createChannelMessageKey(targetServerId, targetChannelId);
    const now = Date.now();
    setLastLocalSentAt(now);

    const gifAttachment: MessageAttachment = {
      id: `gif_${gif.id}_${now}`,
      kind: 'image',
      url: gif.url,
      fileName: `${(gif.title || 'klipy').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'klipy'}.gif`,
      mimeType: 'image/gif',
      size: 0,
      ...(gif.width ? { width: gif.width } : {}),
      ...(gif.height ? { height: gif.height } : {}),
    };

    const optimisticMsg: ChannelMessage = {
      id: clientMessageId,
      serverId: targetServerId,
      channelId: targetChannelId,
      authorId: user.id,
      authorName: user.displayName || user.username,
      authorUsername: user.username,
      content: '',
      createdAt: now,
      editedAt: null,
      replyTo: prevReply,
      attachments: [gifAttachment],
    };

    setPendingOutgoing((prev) => [
      ...prev,
      {
        msg: optimisticMsg,
        status: 'sending',
        serverId: targetServerId,
        channelId: targetChannelId,
        replyTo: prevReply,
      },
    ]);
    setReplyingTo(null);
    scrollToBottom('auto');

    await dispatchOutgoingMessage({
      targetServerId,
      targetChannelId,
      messageId: clientMessageId,
      content: '',
      replyTo: prevReply,
      attachments: [gifAttachment],
      rawForAutoMod: gif.title || 'gif',
      targetDmContext: isDm ? dmContext : undefined,
    });
  }

  function applyAutocompleteEmoji(entry: EmojiEntry) {
    if (!activeEmojiMatch) return;
    recordRecentEmoji(entry.char);
    const before = composerText.slice(0, activeEmojiMatch.startIndex);
    const after = composerText.slice(activeEmojiMatch.endIndex);
    const spacer = after.startsWith(' ') ? '' : ' ';
    const nextText = `${before}${entry.char}${spacer}${after}`;
    const nextCursor = before.length + entry.char.length + spacer.length;
    desiredCursorRef.current = { offset: nextCursor, focus: true };
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    setDismissedTriggerAt(null);
  }

  function applyAutocompleteCustomEmoji(emoji: ServerCustomEmoji) {
    if (!activeEmojiMatch) return;
    const token = buildCustomEmojiToken(emoji);
    const before = composerText.slice(0, activeEmojiMatch.startIndex);
    const after = composerText.slice(activeEmojiMatch.endIndex);
    const spacer = after.startsWith(' ') ? '' : ' ';
    const nextText = `${before}${token}${spacer}${after}`;
    const nextCursor = before.length + token.length + spacer.length;
    desiredCursorRef.current = { offset: nextCursor, focus: true };
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    setDismissedTriggerAt(null);
  }

  function applyAutocompleteMention(candidate: MentionCandidate) {
    if (!activeMentionMatch) return;
    const before = composerText.slice(0, activeMentionMatch.startIndex);
    const after = composerText.slice(activeMentionMatch.endIndex);
    const inserted = `@${candidate.handle}`;
    const spacer = after.startsWith(' ') ? '' : ' ';
    const nextText = `${before}${inserted}${spacer}${after}`;
    const nextCursor = before.length + inserted.length + spacer.length;
    desiredCursorRef.current = { offset: nextCursor, focus: true };
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    setDismissedMentionAt(null);
  }

  function applyAutocompleteChannel(targetChannel: ServerChannelItem) {
    if (!activeChannelMatch) return;
    const before = composerText.slice(0, activeChannelMatch.startIndex);
    const after = composerText.slice(activeChannelMatch.endIndex);
    const inserted = `#${targetChannel.name}`;
    const spacer = after.startsWith(' ') ? '' : ' ';
    const nextText = `${before}${inserted}${spacer}${after}`;
    const nextCursor = before.length + inserted.length + spacer.length;
    desiredCursorRef.current = { offset: nextCursor, focus: true };
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    setDismissedChannelAt(null);
  }

  function queueAttachmentFiles(files: FileList | File[]) {
    if (!canSpeak || !canUploadMedia) {
      setSendError('You do not have permission to attach images, videos, or audio here.');
      return;
    }
    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    const maxAttachments = boostPerks.maxAttachmentsPerMessage;
    const remainingSlots = Math.max(0, maxAttachments - pendingAttachments.length);
    if (remainingSlots === 0) {
      setSendError(`You can attach up to ${maxAttachments} files per message.`);
      return;
    }

    const toAdd: PendingAttachment[] = [];
    const skipped: string[] = [];

    for (const file of incoming.slice(0, remainingSlots)) {
      const isAudio = isSupportedChatAudio(file);
      const isVideo = !isAudio && isSupportedChatVideo(file);
      const isImage = !isAudio && !isVideo && isSupportedChatImage(file);
      if (!isAudio && !isVideo && !isImage) {
        skipped.push(file.name);
        continue;
      }
      const maxBytes = isVideo
        ? boostPerks.maxVideoBytes
        : isAudio
          ? boostPerks.maxAudioBytes
          : boostPerks.maxImageBytes;
      if (file.size > maxBytes) {
        setSendError(
          isVideo
            ? `"${file.name}" is too large (max ${boostPerks.maxVideoMb} MB for videos).`
            : isAudio
              ? `"${file.name}" is too large (max ${boostPerks.maxAudioMb} MB for audio).`
              : `"${file.name}" is too large (max ${boostPerks.maxImageMb} MB for images).`,
        );
        continue;
      }
      toAdd.push({
        id: `pending_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        kind: isAudio ? 'audio' : isVideo ? 'video' : 'image',
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        status: 'queued',
      });
    }

    if (skipped.length > 0) {
      setSendError(`Skipped unsupported file(s): ${skipped.join(', ')}.`);
    } else if (toAdd.length > 0) {
      setSendError('');
    }

    if (toAdd.length > 0) {
      setPendingAttachments((prev) => [...prev, ...toAdd].slice(0, maxAttachments));
      requestAnimationFrame(() => composerRef.current?.focus());
    }
  }

  function removePendingAttachment(id: string) {
    setPendingAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
  }

  function syncComposerCursorFromDom() {
    const el = composerRef.current;
    if (!el) return;
    const { start } = getComposerSelectionOffsets(el);
    setComposerCursor(start);
  }

  function applyRawComposerText(rawValue: string, rawCursor: number, focus = false) {
    let nextValue = rawValue;
    let nextCursor = rawCursor;

    const beforeCursor = nextValue.slice(0, nextCursor);
    const completedMatch = beforeCursor.match(/(^|[\s(])::?([a-zA-Z0-9_+-]{1,32}):$/);
    if (completedMatch) {
      const customFound = getCustomEmojiByShortcode(
        completedMatch[2],
        serverCustomEmojis,
      );
      if (customFound) {
        const token = buildCustomEmojiToken(customFound);
        const tokenLen = completedMatch[0].length - completedMatch[1].length;
        const replaceStart = nextCursor - tokenLen;
        nextValue =
          nextValue.slice(0, replaceStart) + token + nextValue.slice(nextCursor);
        nextCursor = replaceStart + token.length;
      } else {
        const found = getEmojiByShortcode(completedMatch[2]);
        if (found) {
          recordRecentEmoji(found.char);
          const tokenLen = completedMatch[0].length - completedMatch[1].length;
          const replaceStart = nextCursor - tokenLen;
          nextValue =
            nextValue.slice(0, replaceStart) + found.char + nextValue.slice(nextCursor);
          nextCursor = replaceStart + found.char.length;
        }
      }
    }

    desiredCursorRef.current = { offset: nextCursor, focus };
    setComposerText(nextValue);
    setComposerCursor(nextCursor);
    if (dismissedTriggerAt !== null && nextCursor <= dismissedTriggerAt) {
      setDismissedTriggerAt(null);
    }
    if (dismissedMentionAt !== null && nextCursor <= dismissedMentionAt) {
      setDismissedMentionAt(null);
    }
    if (dismissedChannelAt !== null && nextCursor <= dismissedChannelAt) {
      setDismissedChannelAt(null);
    }
    if (sendError) setSendError('');

    if (nextValue.trim().length > 0 && !nextValue.trim().startsWith('/')) {
      pingTypingStatus();
    } else if (nextValue.trim().length === 0) {
      clearLocalTyping();
    }
  }

  function handleComposerDomInput() {
    const el = composerRef.current;
    if (!el) return;
    const rawValue = serializeComposerDom(el);
    if (isComposingRef.current) {
      // Keep React composer state in sync during mobile IME composition so Send enables & Enter never drops the active word
      setComposerText(rawValue);
      if (sendError) setSendError('');
      return;
    }
    const { start } = getComposerSelectionOffsets(el);
    applyRawComposerText(rawValue, start, false);
  }

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (isProgrammaticScrollRef.current) {
      lastScrollTopRef.current = el.scrollTop;
      lastScrollHeightRef.current = el.scrollHeight;
      lastClientHeightRef.current = el.clientHeight;
      return;
    }

    const contentGrew = el.scrollHeight > lastScrollHeightRef.current + 2;
    const viewportShrank = el.clientHeight < lastClientHeightRef.current - 2;
    const movedUp = el.scrollTop < lastScrollTopRef.current - 4;
    lastScrollTopRef.current = el.scrollTop;
    lastScrollHeightRef.current = el.scrollHeight;
    lastClientHeightRef.current = el.clientHeight;

    if (shouldStickBottomRef.current && !movedUp && (contentGrew || viewportShrank)) {
      scrollToBottom('auto');
      return;
    }

    shouldStickBottomRef.current = distanceFromBottom < 80;
    setScrolledUpSafe(distanceFromBottom > 140);
  }

  const startReplying = useCallback((msg: ChannelMessage, authorDisplay: string) => {
    setReplyingTo({
      messageId: msg.id,
      authorId: msg.authorId,
      authorName: authorDisplay,
      text:
        msg.content ||
        (msg.poll
          ? `[Poll: ${msg.poll.question}]`
          : msg.attachments && msg.attachments.length > 0
            ? `[${msg.attachments.length} attachment${msg.attachments.length > 1 ? 's' : ''}]`
            : ''),
    });
    setReactionPickerMsgId(null);
    requestAnimationFrame(() => composerRef.current?.focus());
  }, []);

  const startEditing = useCallback(
    (msg: ChannelMessage) => {
      if (msg.authorId !== user.id || !canEditOwn) return;
      setEditingId(msg.id);
      setEditingText(msg.content);
      setReactionPickerMsgId(null);
      setSendError('');
    },
    [user.id, canEditOwn],
  );

  const cancelEditing = useCallback(() => {
    setEditingId(null);
    setEditingText('');
    requestAnimationFrame(() => composerRef.current?.focus());
  }, []);

  const commitEdit = useCallback(
    async (msg: ChannelMessage) => {
      if (savingEdit) return;
      const trimmed = replaceEmojiShortcodes(
        editingText.trim(),
        serverCustomEmojis,
      );
      if (!trimmed) {
        return;
      }
      if (trimmed === msg.content) {
        cancelEditing();
        return;
      }

      const wordsCheck = evaluateBannedWords(trimmed, user, server);
      if (!wordsCheck.ok) {
        setSendError(wordsCheck.error || 'AutoMod blocked this edit.');
        return;
      }

      setSavingEdit(true);
      const res = await editChannelMessage(
        server.id,
        channel.id,
        msg,
        user,
        wordsCheck.content,
      );
      setSavingEdit(false);

      if (!res.ok) {
        setSendError(res.error || 'Could not save edit.');
        return;
      }

      setEditingId(null);
      setEditingText('');
      requestAnimationFrame(() => composerRef.current?.focus());
    },
    [
      savingEdit,
      editingText,
      serverCustomEmojis,
      user,
      server,
      channel.id,
      cancelEditing,
    ],
  );

  const handleDelete = useCallback(
    async (msg: ChannelMessage) => {
      setEditingId((curr) => {
        if (curr === msg.id) {
          setEditingText('');
          return null;
        }
        return curr;
      });
      const res = await deleteChannelMessage(
        server.id,
        channel.id,
        msg,
        user,
        canModerate,
      );
      if (!res.ok) {
        setSendError(res.error || 'Could not delete message.');
      }
    },
    [server.id, channel.id, user, canModerate],
  );

  const handleTogglePin = useCallback(
    async (msg: ChannelMessage) => {
      const res = await togglePinChannelMessage(
        server.id,
        channel.id,
        msg,
        user,
        canPin,
      );
      if (!res.ok) {
        setSendError(res.error || 'Could not update pin.');
        return;
      }
      const notice = res.pinned
        ? 'Message pinned to channel.'
        : 'Message unpinned.';
      setCommandNotice(notice);
      window.setTimeout(() => {
        setCommandNotice((curr) => (curr === notice ? '' : curr));
      }, 2600);
    },
    [server.id, channel.id, user, canPin],
  );

  const handleToggleReaction = useCallback(
    async (msg: ChannelMessage, emoji: string) => {
      if (!canReact) return;
      if (!emoji.startsWith('ce:')) {
        recordRecentEmoji(emoji);
      }
      setReactionPickerMsgId(null);
      const res = await toggleMessageReaction(
        server.id,
        channel.id,
        msg,
        user.id,
        emoji,
      );
      if (!res.ok) {
        setSendError(res.error || 'Could not react to message.');
        return;
      }
      if (FESTIVE_EMOJI_REGEX.test(emoji)) {
        triggerSnowBurst();
      }
    },
    [canReact, server.id, channel.id, user],
  );

  const lastHandledInsertNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!pendingInsertText?.text || pendingInsertText.nonce === lastHandledInsertNonceRef.current) {
      return;
    }
    if (!canSpeak) return;
    lastHandledInsertNonceRef.current = pendingInsertText.nonce;

    const rawSnippet = pendingInsertText.text;
    const el = composerRef.current;
    const offsets =
      el && document.activeElement === el
        ? getComposerSelectionOffsets(el)
        : { start: composerText.length, end: composerText.length };
    const start = Math.max(0, Math.min(offsets.start, composerText.length));
    const end = Math.max(start, Math.min(offsets.end, composerText.length));
    const before = composerText.slice(0, start);
    const after = composerText.slice(end);
    const leadSpace = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const trailSpace =
      after.length > 0 && !/^\s/.test(after) && !/\s$/.test(rawSnippet) ? ' ' : '';
    const inserted = `${leadSpace}${rawSnippet}${trailSpace}`;
    const nextText = `${before}${inserted}${after}`;
    const nextCursor = before.length + inserted.length;
    desiredCursorRef.current = { offset: nextCursor, focus: true };
    setComposerText(nextText);
    setComposerCursor(nextCursor);
  }, [pendingInsertText, canSpeak, composerText]);

  const handleOpenMessageContextMenu = useCallback(
    (msg: ChannelMessage, coords: { x: number; y: number }) => {
      if (!onOpenContextMenu) return;
      const authorProfile = memberMap.get(msg.authorId);
      const authorDisplay =
        authorProfile?.displayName ||
        authorProfile?.username ||
        msg.authorName ||
        msg.authorUsername ||
        'User';
      const isOwn = msg.authorId === user.id;
      const canEditMsg = isOwn && canEditOwn && Boolean(msg.content);
      const canDeleteMsg = (isOwn && canDeleteOwn) || canModerate;
      const rawCopyText = msg.content || msg.poll?.question || '';
      const formattedCopyText = rawCopyText
        ? formatEmojiTokensForCopy(rawCopyText)
        : '';
      const selectedText =
        typeof window !== 'undefined'
          ? window.getSelection()?.toString()?.trim() || ''
          : '';

      const items: ContextMenuEntry[] = [];

      if (canReact) {
        items.push({
          type: 'reactions',
          id: 'quick-react',
          emojis: ['👍', '❤️', '😂'],
          onReact: (emoji) => void handleToggleReaction(msg, emoji),
          onOpenMore: () => openReactionBoardForMessage(msg.id),
        });
        items.push({ type: 'separator', id: 'sep-react' });
      }

      if (canReply) {
        items.push({
          type: 'item',
          id: 'reply',
          label: 'Reply',
          icon: <CornerUpLeft className="w-4 h-4" />,
          onSelect: () => startReplying(msg, authorDisplay),
        });
      }

      if (canEditMsg) {
        items.push({
          type: 'item',
          id: 'edit',
          label: 'Edit Message',
          icon: <Pencil className="w-4 h-4" />,
          onSelect: () => startEditing(msg),
        });
      }

      if (canPin) {
        items.push({
          type: 'item',
          id: 'pin',
          label: msg.pinned ? 'Unpin Message' : 'Pin Message',
          icon: msg.pinned ? (
            <PinOff className="w-4 h-4" />
          ) : (
            <Pin className="w-4 h-4" />
          ),
          onSelect: () => void handleTogglePin(msg),
        });
      }

      if (selectedText) {
        items.push({
          type: 'item',
          id: 'copy-selected',
          label: 'Copy Selected Text',
          icon: <Copy className="w-4 h-4" />,
          onSelect: () => {
            void navigator.clipboard?.writeText(selectedText);
          },
        });
      }

      if (formattedCopyText) {
        items.push({
          type: 'item',
          id: 'copy-text',
          label: selectedText ? 'Copy Full Message' : 'Copy Text',
          icon: <Copy className="w-4 h-4" />,
          onSelect: () => {
            void navigator.clipboard?.writeText(formattedCopyText);
          },
        });
      }

      if (items.length > 0 && items[items.length - 1].type !== 'separator') {
        items.push({ type: 'separator', id: 'sep-meta' });
      }

      items.push({
        type: 'item',
        id: 'view-author',
        label: 'View Author Profile',
        icon: <User className="w-4 h-4" />,
        onSelect: () => onSelectAuthor(msg.authorId),
      });

      items.push({
        type: 'item',
        id: 'copy-id',
        label: 'Copy Message ID',
        icon: <Hash className="w-4 h-4" />,
        hint: 'ID',
        onSelect: () => {
          void navigator.clipboard?.writeText(msg.id);
        },
      });

      if (canDeleteMsg) {
        items.push({ type: 'separator', id: 'sep-danger' });
        items.push({
          type: 'item',
          id: 'delete',
          label: 'Delete Message',
          icon: <Trash2 className="w-4 h-4" />,
          danger: true,
          onSelect: () => void handleDelete(msg),
        });
      }

      onOpenContextMenu({
        x: coords.x,
        y: coords.y,
        items,
      });
    },
    [
      onOpenContextMenu,
      memberMap,
      user.id,
      canEditOwn,
      canDeleteOwn,
      canModerate,
      canReact,
      canReply,
      canPin,
      handleToggleReaction,
      openReactionBoardForMessage,
      startReplying,
      startEditing,
      handleTogglePin,
      onSelectAuthor,
      handleDelete,
    ],
  );

  async function handleClearServerChatCommand() {
    if (sending) return;
    setComposerEmojiOpen(false);
    setDismissedMentionAt(null);
    setDismissedChannelAt(null);
    setDismissedTriggerAt(null);
    clearLocalTyping();

    if (!isDeveloper) {
      setSendError('Only admins or full-power staff can use /ear to clear server chat.');
      return;
    }

    setSending(true);
    setSendError('');
    setCommandNotice('');
    const wipeRes = await wipeAllServerMessages(server.id, user, server.name);
    setSending(false);

    if (!wipeRes.ok) {
      setSendError(wipeRes.error || 'Could not clear server messages.');
      return;
    }

    setComposerText('');
    setReplyingTo(null);
    setPendingAttachments((prev) => {
      for (const att of prev) {
        if (att.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(att.previewUrl);
        }
      }
      return [];
    });
    setMessages([]);
    onMessagesChangeRef.current?.([]);
    setIsScrolledUp(false);
    shouldStickBottomRef.current = true;
    const msg = `Permanently wiped all messages for ${server.name}.`;
    setCommandNotice(msg);
    window.setTimeout(() => {
      setCommandNotice((curr) => (curr === msg ? '' : curr));
    }, 4500);
  }

  async function handleSendPoll(poll: MessagePoll) {
    if (modTimeoutMsLeft > 0) {
      throw new Error(`You are timed out for ${modTimeoutSecLeft}s.`);
    }
    if (!canSpeak || !canStartPoll) {
      throw new Error('You do not have permission to create polls here.');
    }
    const autoModRes = evaluateOutgoingMessageAutoMod(
      poll.question,
      user,
      server,
      channel,
      lastOwnChannelMessageAt,
    );
    if (!autoModRes.ok) {
      throw new Error(autoModRes.error || 'Blocked by server AutoMod.');
    }

    shouldStickBottomRef.current = true;
    setIsScrolledUp(false);
    const res = await sendChannelMessage(server.id, channel.id, user, '', replyingTo, {
      poll: {
        ...poll,
        question: autoModRes.content,
      },
    });
    if (!res.ok) {
      throw new Error(res.error || 'Could not post poll.');
    }
    setReplyingTo(null);
    setPollModalOpen(false);
    recordMessageSentForAutoMod(poll.question, user, server);
    setNowTick(Date.now());
  }

  async function handleSendDuel(params: {
    gameType: DuelGameType;
    wager: number;
    targetOpponent: UserProfile | null;
  }) {
    if (!canSpeak) {
      throw new Error('You do not have permission to start games in this channel.');
    }
    const created = await createDuel({
      creator: user,
      serverId: server.id,
      channelId: channel.id,
      gameType: params.gameType,
      wager: params.wager,
      targetOpponent:
        isDm && !dmContext?.isGroup ? dmContext?.peer ?? null : params.targetOpponent,
    });
    if (!created.ok || !created.duel) {
      throw new Error(created.error || 'Could not create 1v1 game.');
    }
    shouldStickBottomRef.current = true;
    setIsScrolledUp(false);
    const res = await sendChannelMessage(server.id, channel.id, user, '', replyingTo, {
      duelId: created.duel.id,
    });
    if (!res.ok) {
      throw new Error(res.error || 'Could not post 1v1 challenge.');
    }
    setReplyingTo(null);
    setDuelModalOpen(false);
    setNowTick(Date.now());
  }

  const handleSendStarTip = useCallback(
    async (targetMsg: ChannelMessage, amount: number) => {
      const recipient =
        members.find((m) => m.id === targetMsg.authorId) ??
        (isDm && dmContext?.peer?.id === targetMsg.authorId ? dmContext.peer : undefined);
      const recipientName =
        recipient?.displayName ||
        recipient?.username ||
        targetMsg.authorName ||
        targetMsg.authorUsername ||
        'Member';
      return sendStarTip({
        sender: user,
        recipientId: targetMsg.authorId,
        recipientName,
        amount,
        serverId: server.id,
        channelId: channel.id,
        messageId: targetMsg.id,
        preview: targetMsg.content || targetMsg.poll?.question || 'Message',
      });
    },
    [members, isDm, dmContext?.peer, user, server.id, channel.id],
  );

  const activateBotSlashCommand = useCallback((cmd: ServerBotSlashCommand) => {
    if (!cmd.options || cmd.options.length === 0) {
      const fullCmd = `/${cmd.name} `;
      desiredCursorRef.current = { offset: fullCmd.length, focus: true };
      setComposerText(fullCmd);
      setComposerCursor(fullCmd.length);
      return;
    }
    const initialVals: Record<string, string> = {};
    for (const opt of cmd.options) {
      if (opt.defaultValue !== undefined) {
        initialVals[opt.name] = opt.defaultValue;
      } else if (opt.type === 'choice' && opt.required && opt.choices && opt.choices.length > 0) {
        const first = opt.choices[0];
        initialVals[opt.name] = typeof first === 'string' ? first : first.value;
      }
    }
    setActiveSlashCommand(cmd);
    setSlashOptionValues(initialVals);
    setComposerText('');
    setComposerCursor(0);
    if (composerRef.current) composerRef.current.innerHTML = '';
    setSendError('');
    const firstOptName = cmd.options[0]?.name;
    if (firstOptName) {
      requestAnimationFrame(() => {
        slashFieldInputRefs.current[firstOptName]?.focus();
      });
    }
  }, []);

  async function dispatchOutgoingMessage(params: {
    targetServerId: string;
    targetChannelId: string;
    messageId: string;
    content: string;
    replyTo: MessageReplyRef | null;
    attachments: MessageAttachment[];
    mentions?: ReturnType<typeof extractMessageMentions>;
    slashCommand?: MessageSlashCommandMeta | null;
    rawForAutoMod: string;
    targetDmContext?: DmChatContext;
  }) {
    const res = await sendChannelMessage(
      params.targetServerId,
      params.targetChannelId,
      user,
      params.content,
      params.replyTo,
      {
        clientMessageId: params.messageId,
        attachments: params.attachments,
        mentions: params.mentions,
        slashCommand: params.slashCommand,
      },
    );

    if (!res.ok) {
      const errMsg = res.error || 'Could not send message.';
      setPendingOutgoing((prev) =>
        prev.map((item) =>
          item.msg.id === params.messageId
            ? { ...item, status: 'failed', error: errMsg }
            : item,
        ),
      );
      setSendError(errMsg);
      return;
    }

    setPendingOutgoing((prev) =>
      prev.filter((item) => item.msg.id !== params.messageId),
    );

    if (!params.targetDmContext) {
      recordMessageSentForAutoMod(params.rawForAutoMod, user, server);
    } else {
      const preview =
        params.content ||
        (params.attachments.length > 0
          ? `Sent ${params.attachments.length} attachment${params.attachments.length > 1 ? 's' : ''}`
          : 'Message');
      params.targetDmContext.onAfterMessageSent?.(preview);
    }
    if (!user.isBot) {
      void awardUserXp(user, MESSAGE_XP_AMOUNT, {
        source: 'message',
        enforceMessageCooldown: true,
      }).then((xpRes) => {
        if (xpRes.ok && xpRes.user && (xpRes.xpEarned > 0 || xpRes.leveledUp)) {
          onUserUpdated?.(xpRes.user);
        }
      });
    }
    if (FESTIVE_EMOJI_REGEX.test(params.content)) {
      triggerSnowBurst();
    }
    setNowTick(Date.now());
  }

  const handleRetryOutgoing = useCallback(
    async (pending: PendingOutgoingMessage) => {
      setSendError('');
      setPendingOutgoing((prev) =>
        prev.map((item) =>
          item.msg.id === pending.msg.id
            ? { ...item, status: 'sending', error: undefined }
            : item,
        ),
      );
      await dispatchOutgoingMessage({
        targetServerId: pending.serverId,
        targetChannelId: pending.channelId,
        messageId: pending.msg.id,
        content: pending.msg.content,
        replyTo: pending.replyTo ?? null,
        attachments: pending.msg.attachments ?? [],
        mentions: pending.msg.mentions,
        rawForAutoMod: pending.msg.content || 'media',
        targetDmContext: isDm ? dmContext : undefined,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDm, dmContext, user, server],
  );

  const handleDismissFailedOutgoing = useCallback((messageId: string) => {
    setPendingOutgoing((prev) => prev.filter((item) => item.msg.id !== messageId));
  }, []);

  async function handleSend() {
    isComposingRef.current = false;
    const liveRaw = composerRef.current
      ? serializeComposerDom(composerRef.current)
      : composerText;
    const rawTrimmed = liveRaw.trim();
    const lowerCmd = rawTrimmed.toLowerCase();

    if (lowerCmd === '/ear') {
      if (isDm) {
        setSendError('Clearing channel chat is only available in servers.');
        return;
      }
      await handleClearServerChatCommand();
      return;
    }
    if (modTimeoutSecLeft > 0) {
      setSendError(`You are timed out by a moderator for ${modTimeoutSecLeft}s.`);
      return;
    }
    if (lowerCmd === '/poll') {
      if (!canSpeak || !canStartPoll) {
        setSendError('You do not have permission to create polls in this channel.');
        return;
      }
      setComposerText('');
      setComposerCursor(0);
      if (composerRef.current) composerRef.current.innerHTML = '';
      clearLocalTyping();
      setPollModalOpen(true);
      return;
    }
    if (lowerCmd === '/duel') {
      if (!canSpeak || !canStartDuel) {
        setSendError('You do not have permission to start games in this channel.');
        return;
      }
      setComposerText('');
      setComposerCursor(0);
      if (composerRef.current) composerRef.current.innerHTML = '';
      clearLocalTyping();
      setDuelModalOpen(true);
      return;
    }

    if (!canSpeak) {
      setSendError(
        dmContext?.blockedReason || 'You do not have permission to send messages in this channel.',
      );
      return;
    }

    let preparedText = rawTrimmed;
    let outgoingSlashMeta: MessageSlashCommandMeta | null = null;

    if (activeSlashCommand) {
      const cleanedOptions: Record<string, string> = {};
      for (const opt of activeSlashCommand.options || []) {
        const val = (slashOptionValues[opt.name] || '').trim();
        if (opt.required && !val) {
          setSendError(`Fill in the required "${opt.name}" field for /${activeSlashCommand.name}.`);
          slashFieldInputRefs.current[opt.name]?.focus();
          return;
        }
        if (val) cleanedOptions[opt.name] = val;
      }
      const argTokens = Object.entries(cleanedOptions).map(([k, v]) =>
        /\s/.test(v) ? `${k}:"${v}"` : `${k}:${v}`,
      );
      const extraSuffix = rawTrimmed ? ` ${rawTrimmed}` : '';
      preparedText = `/${activeSlashCommand.name}${argTokens.length ? ' ' + argTokens.join(' ') : ''}${extraSuffix}`;
      outgoingSlashMeta = {
        commandName: activeSlashCommand.name,
        botId: activeSlashCommand.botId,
        botName: activeSlashCommand.botName,
        options: cleanedOptions,
      };
    } else {
      const cmdTokens = rawTrimmed.split(/\s+/);
      const slashKey = cmdTokens[0]?.toLowerCase() ?? '';
      if (canSlash && slashKey && SLASH_TEXT_COMMANDS[slashKey]) {
        const rest = rawTrimmed.slice(cmdTokens[0].length).trim();
        preparedText = rest
          ? `${rest} ${SLASH_TEXT_COMMANDS[slashKey]}`
          : SLASH_TEXT_COMMANDS[slashKey];
      }
    }

    const trimmed = replaceEmojiShortcodes(preparedText, serverCustomEmojis);
    const queuedAttachments = [...pendingAttachments];
    if (!trimmed && queuedAttachments.length === 0) return;

    if (queuedAttachments.length > 0 && sending) {
      return;
    }

    const autoModRes = isDm
      ? { ok: true, content: trimmed }
      : evaluateOutgoingMessageAutoMod(
          trimmed,
          user,
          server,
          channel,
          lastOwnChannelMessageAt,
        );
    if (!autoModRes.ok) {
      setSendError(autoModRes.error || 'Blocked by server AutoMod.');
      setNowTick(Date.now());
      return;
    }

    clearLocalTyping();
    setSendError('');
    setCommandNotice('');
    setComposerEmojiOpen(false);
    shouldStickBottomRef.current = true;
    setIsScrolledUp(false);

    let uploadedAttachments: MessageAttachment[] = [];
    if (queuedAttachments.length > 0) {
      setSending(true);
      try {
        uploadedAttachments = await Promise.all(
          queuedAttachments.map(async (item) => {
            setPendingAttachments((curr) =>
              curr.map((p) =>
                p.id === item.id ? { ...p, status: 'uploading', progress: 10 } : p,
              ),
            );
            const result = await uploadChatAttachmentToCloudinary(
              item.file,
              (pct) => {
                setPendingAttachments((curr) =>
                  curr.map((p) =>
                    p.id === item.id ? { ...p, progress: pct } : p,
                  ),
                );
              },
              {
                maxImageBytes: boostPerks.maxImageBytes,
                maxAudioBytes: boostPerks.maxAudioBytes,
                maxVideoBytes: boostPerks.maxVideoBytes,
              },
            );
            setPendingAttachments((curr) =>
              curr.map((p) =>
                p.id === item.id ? { ...p, status: 'done', progress: 100 } : p,
              ),
            );
            return result;
          }),
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to upload attachment(s).';
        setPendingAttachments((curr) =>
          curr.map((p) => ({ ...p, status: 'queued', progress: 0 })),
        );
        setSendError(msg);
        setSending(false);
        return;
      }
      setSending(false);
    }

    const targetServerId = server.id;
    const targetChannelId = channel.id;
    const prevReply = replyingTo;
    const prevAttachments = queuedAttachments;
    const resolvedMentions = extractMessageMentions(
      autoModRes.content,
      allMembersList,
      canPingEveryone,
    );
    const clientMessageId = createChannelMessageKey(targetServerId, targetChannelId);
    const now = Date.now();
    setLastLocalSentAt(now);

    const optimisticMsg: ChannelMessage = {
      id: clientMessageId,
      serverId: targetServerId,
      channelId: targetChannelId,
      authorId: user.id,
      authorName: user.displayName || user.username,
      authorUsername: user.username,
      content: autoModRes.content,
      createdAt: now,
      editedAt: null,
      replyTo: prevReply,
      attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
      mentions: resolvedMentions,
      ...(outgoingSlashMeta ? { slashCommand: outgoingSlashMeta } : {}),
    };

    setPendingOutgoing((prev) => [
      ...prev,
      {
        msg: optimisticMsg,
        status: 'sending',
        serverId: targetServerId,
        channelId: targetChannelId,
        replyTo: prevReply,
      },
    ]);

    setComposerText('');
    setComposerCursor(0);
    setActiveSlashCommand(null);
    setSlashOptionValues({});
    if (composerRef.current) {
      composerRef.current.innerHTML = '';
    }
    setReplyingTo(null);
    setPendingAttachments([]);
    for (const att of prevAttachments) {
      if (att.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(att.previewUrl);
      }
    }

    scrollToBottom('auto');

    await dispatchOutgoingMessage({
      targetServerId,
      targetChannelId,
      messageId: clientMessageId,
      content: autoModRes.content,
      replyTo: prevReply,
      attachments: uploadedAttachments,
      mentions: resolvedMentions,
      slashCommand: outgoingSlashMeta,
      rawForAutoMod: trimmed || 'media',
      targetDmContext: isDm ? dmContext : undefined,
    });
  }

  function handleComposerKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (activeSlashCommand && e.key === 'Escape') {
      e.preventDefault();
      setActiveSlashCommand(null);
      setSlashOptionValues({});
      return;
    }

    if (showSlashCommandsMenu && !isDm && e.key === 'Tab') {
      const needle = composerText.trim().slice(1).toLowerCase();
      const matched = botSlashCommands.find((c) => !needle || c.name.startsWith(needle));
      if (matched) {
        e.preventDefault();
        activateBotSlashCommand(matched);
        return;
      }
    }

    if (activeMentionMatch && mentionAutocompleteResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex((prev) => (prev + 1) % mentionAutocompleteResults.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex((prev) =>
          prev === 0 ? mentionAutocompleteResults.length - 1 : prev - 1,
        );
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        const picked =
          mentionAutocompleteResults[mentionIndex] ?? mentionAutocompleteResults[0];
        if (picked) applyAutocompleteMention(picked);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissedMentionAt(activeMentionMatch.startIndex);
        return;
      }
    }

    if (activeChannelMatch && channelAutocompleteResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setChannelMentionIndex(
          (prev) => (prev + 1) % channelAutocompleteResults.length,
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setChannelMentionIndex((prev) =>
          prev === 0 ? channelAutocompleteResults.length - 1 : prev - 1,
        );
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        const picked =
          channelAutocompleteResults[channelMentionIndex] ??
          channelAutocompleteResults[0];
        if (picked) applyAutocompleteChannel(picked);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissedChannelAt(activeChannelMatch.startIndex);
        return;
      }
    }

    const totalEmojiResults =
      customEmojiAutocompleteResults.length + emojiAutocompleteResults.length;
    if (activeEmojiMatch && totalEmojiResults > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAutocompleteIndex((prev) => (prev + 1) % totalEmojiResults);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAutocompleteIndex((prev) =>
          prev === 0 ? totalEmojiResults - 1 : prev - 1,
        );
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        if (autocompleteIndex < customEmojiAutocompleteResults.length) {
          const pickedCustom = customEmojiAutocompleteResults[autocompleteIndex];
          if (pickedCustom) applyAutocompleteCustomEmoji(pickedCustom);
        } else {
          const stdIdx = autocompleteIndex - customEmojiAutocompleteResults.length;
          const picked =
            emojiAutocompleteResults[stdIdx] ?? emojiAutocompleteResults[0];
          if (picked) applyAutocompleteEmoji(picked);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissedTriggerAt(activeEmojiMatch.startIndex);
        return;
      }
    }

    if (e.key === 'Escape' && (composerEmojiOpen || composerGifOpen)) {
      e.preventDefault();
      setComposerEmojiOpen(false);
      setComposerGifOpen(false);
      return;
    }

    if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      setReplyingTo(null);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const lowerKey = e.key.toLowerCase();
      if (lowerKey === 'b' && !e.shiftKey) {
        e.preventDefault();
        wrapComposerSelection('**');
        return;
      }
      if (lowerKey === 'i' && !e.shiftKey) {
        e.preventDefault();
        wrapComposerSelection('*');
        return;
      }
      if (lowerKey === 'u' && !e.shiftKey) {
        e.preventDefault();
        wrapComposerSelection('__');
        return;
      }
      if (lowerKey === 'x' && e.shiftKey) {
        e.preventDefault();
        wrapComposerSelection('~~');
        return;
      }
      if (lowerKey === 'e' && !e.shiftKey) {
        e.preventDefault();
        wrapComposerSelection('`');
        return;
      }
    }

    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      const el = composerRef.current;
      const offsets = el
        ? getComposerSelectionOffsets(el)
        : { start: composerText.length, end: composerText.length };
      const start = Math.max(0, Math.min(offsets.start, composerText.length));
      const end = Math.max(start, Math.min(offsets.end, composerText.length));
      const nextText = `${composerText.slice(0, start)}\n${composerText.slice(end)}`;
      applyRawComposerText(nextText, start + 1, true);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
      return;
    }

    if (e.key === 'ArrowUp' && composerText.length === 0 && canEditOwn) {
      const latestOwn = [...messages]
        .reverse()
        .find((m) => m.authorId === user.id && m.content);
      if (latestOwn) {
        e.preventDefault();
        startEditing(latestOwn);
      }
    }
  }

  const typingText = useMemo(() => {
    if (typingUsers.length === 0) return '';
    if (typingUsers.length === 1) return `${typingUsers[0].name} is typing...`;
    if (typingUsers.length === 2) {
      return `${typingUsers[0].name} and ${typingUsers[1].name} are typing...`;
    }
    if (typingUsers.length === 3) {
      return `${typingUsers[0].name}, ${typingUsers[1].name}, and ${typingUsers[2].name} are typing...`;
    }
    return 'Several people are typing...';
  }, [typingUsers]);

  const renderedMessageList = useMemo(
    () =>
      visibleMessages.map((msg, index) => {
        const prev = index > 0 ? visibleMessages[index - 1] : null;
        const pendingEntry = pendingStatusMap.get(msg.id);
        const isGrouped =
          Boolean(prev) &&
          !msg.replyTo &&
          !msg.pinned &&
          prev!.authorId === msg.authorId &&
          msg.createdAt - prev!.createdAt < 5 * 60 * 1000 &&
          msg.createdAt - prev!.createdAt >= 0;

        const isEditingThis = editingId === msg.id;
        const authorProf = memberMap.get(msg.authorId);
        const authorGuildTag =
          authorProf && resolveGuildTag ? resolveGuildTag(authorProf) : null;
        const dmReceiptStatus: 'sending' | 'sent' | 'delivered' | 'read' | null =
          isDm && !dmContext?.isGroup && msg.authorId === user.id
            ? pendingEntry?.status === 'sending'
              ? 'sending'
              : pendingEntry?.status === 'failed'
                ? null
                : msg.createdAt <= dmPeerReceipt.lastReadAt
                  ? 'read'
                  : msg.createdAt <= dmPeerReceipt.lastDeliveredAt
                    ? 'delivered'
                    : 'sent'
            : null;

        return (
          <div
            key={msg.id}
            className={
              pendingEntry?.status === 'sending'
                ? 'opacity-70 transition-opacity'
                : undefined
            }
          >
            <ChatMessageRow
              msg={msg}
              isGrouped={isGrouped}
              authorProfile={authorProf}
              authorGuildTag={authorGuildTag}
              currentUser={user}
              server={server}
              customEmojis={serverCustomEmojis}
              channel={isDm ? null : channel}
              channelId={channel.id}
              globalBadges={globalBadges}
              globalRanks={resolvedRanks}
              membersByUsername={membersByUsername}
              channelsByName={channelsByName}
              dmReceiptStatus={dmReceiptStatus}
              showDmReceiptLabel={isDm && msg.id === latestOwnDmMsgId}
              canReact={canReact && !pendingEntry}
              canReply={canReply && !pendingEntry}
              canEditOwn={canEditOwn && !pendingEntry}
              canDeleteOwn={canDeleteOwn && !pendingEntry}
              canModerate={canModerate && !pendingEntry}
              canPin={canPin && !pendingEntry}
              canUseBotComponents={canUseBotComponents && !pendingEntry}
              isEditing={isEditingThis}
              editingText={isEditingThis ? editingText : ''}
              savingEdit={isEditingThis ? savingEdit : false}
              isTapped={tappedMsgId === msg.id}
              pickerOpen={reactionPickerMsgId === msg.id}
              isHighlighted={highlightedMsgId === msg.id}
              editTextareaRef={editTextareaRef}
              registerMessageRef={registerMessageRef}
              onTapMessage={handleTapMessage}
              onSelectAuthor={onSelectAuthor}
              onSelectChannel={onSelectChannel}
              onJumpToMessage={jumpToMessage}
              onToggleReaction={handleToggleReaction}
              onOpenReactionBoard={openReactionBoardForMessage}
              onStartReply={startReplying}
              onStartEdit={startEditing}
              onChangeEditText={setEditingText}
              onCancelEdit={cancelEditing}
              onCommitEdit={commitEdit}
              onDelete={handleDelete}
              onTogglePin={handleTogglePin}
              onSendStarTip={!pendingEntry ? handleSendStarTip : undefined}
              onOpenContextMenu={
                onOpenContextMenu && !pendingEntry
                  ? handleOpenMessageContextMenu
                  : undefined
              }
              onOpenUserContextMenu={onOpenUserContextMenu}
            />
            {pendingEntry?.status === 'failed' && (
              <div className="pl-[52px] sm:pl-[56px] pr-3 pb-1 flex flex-wrap items-center gap-2 text-[11px] text-rose-300">
                <span>{pendingEntry.error || 'Failed to send.'}</span>
                <button
                  type="button"
                  onClick={() => void handleRetryOutgoing(pendingEntry)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-100 font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDismissFailedOutgoing(pendingEntry.msg.id)}
                  className="text-white/50 hover:text-white cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        );
      }),
    [
      visibleMessages,
      pendingStatusMap,
      editingId,
      editingText,
      savingEdit,
      memberMap,
      resolveGuildTag,
      isDm,
      dmContext?.isGroup,
      user,
      dmPeerReceipt.lastReadAt,
      dmPeerReceipt.lastDeliveredAt,
      latestOwnDmMsgId,
      server,
      serverCustomEmojis,
      channel,
      globalBadges,
      resolvedRanks,
      membersByUsername,
      channelsByName,
      canReact,
      canReply,
      canEditOwn,
      canDeleteOwn,
      canModerate,
      canPin,
      canUseBotComponents,
      tappedMsgId,
      reactionPickerMsgId,
      highlightedMsgId,
      registerMessageRef,
      handleTapMessage,
      onSelectAuthor,
      onSelectChannel,
      jumpToMessage,
      handleToggleReaction,
      openReactionBoardForMessage,
      startReplying,
      startEditing,
      cancelEditing,
      commitEdit,
      handleDelete,
      handleTogglePin,
      handleSendStarTip,
      onOpenContextMenu,
      handleOpenMessageContextMenu,
      onOpenUserContextMenu,
      handleRetryOutgoing,
      handleDismissFailedOutgoing,
    ],
  );

  const showSlashCommandsMenu =
    canSpeak &&
    !activeSlashCommand &&
    (isDeveloper || canStartPoll || canSlash || botSlashCommands.length > 0) &&
    composerText.startsWith('/') &&
    !composerText.includes(' ') &&
    !composerText.includes('\n') &&
    composerText.length <= 32;

  return (
    <div
      onDragOver={(e) => {
        if (!canSpeak || !canUploadMedia) return;
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setIsDraggingFiles(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingFiles(false);
        }
      }}
      onDrop={(e) => {
        if (!canSpeak || !canUploadMedia) return;
        if (e.dataTransfer?.files?.length) {
          e.preventDefault();
          setIsDraggingFiles(false);
          queueAttachmentFiles(e.dataTransfer.files);
        }
      }}
      className="flex-1 min-h-0 flex flex-col relative"
    >
      {/* Drag-and-Drop Media Overlay */}
      {isDraggingFiles && (
        <div className="pointer-events-none absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-white/60 bg-black/85 flex flex-col items-center justify-center gap-2 text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.12] border border-white/30 text-white flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-white">
            {dmContext
              ? dmContext.isGroup && dmContext.group
                ? `Drop images, videos, or audio to send to ${dmContext.group.name}`
                : dmContext.peer
                  ? `Drop images, videos, or audio to send to @${dmContext.peer.username}`
                  : 'Drop images, videos, or audio to upload'
              : `Drop images, videos, or audio to upload to #${channel.name}`}
          </p>
          <p className="text-xs text-white/55">
            Supports PNG, JPG, GIF, WebP, MP4, WebM, MOV, MP3, WAV, OGG, and M4A
          </p>
        </div>
      )}

      {/* Scrollable Message Stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col [overflow-anchor:none] px-3 sm:px-5 pt-4 sm:pt-6 pb-3 sm:pb-4"
      >
        <div
          ref={streamContentRef}
          className="mt-auto w-full flex flex-col space-y-4"
        >
          {/* Classic Discord Welcome Banner */}
          {dmContext?.isGroup && dmContext.group ? (
            <div className="max-w-xl space-y-3 pb-4 px-1 border-b border-white/[0.08]">
              <div
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-white/20 flex items-center justify-center text-white shadow-lg"
                style={{ backgroundColor: dmContext.group.iconColor || '#3b82f6' }}
              >
                <Users className="w-8 h-8 sm:w-9 sm:h-9" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-white break-words">
                    {dmContext.group.name}
                  </h2>
                  {dmContext.onManageGroup && (
                    <button
                      type="button"
                      onClick={dmContext.onManageGroup}
                      className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      Manage Group
                    </button>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-white/55 tabular-nums">
                  Welcome to the beginning of{' '}
                  <span className="font-semibold text-white/85">
                    {dmContext.group.name}
                  </span>{' '}
                  ({dmContext.group.memberIds.length} members).
                </p>
              </div>
            </div>
          ) : dmContext?.peer ? (
            <div className="max-w-xl space-y-3 pb-4 px-1 border-b border-white/[0.08]">
              <button
                type="button"
                onClick={() => onSelectAuthor(dmContext.peer!.id)}
                className="cursor-pointer inline-block rounded-full"
                title={`View ${dmContext.peer.displayName || dmContext.peer.username}'s profile`}
              >
                <AvatarMedia
                  avatarUrl={dmContext.peer.avatarUrl}
                  avatarColor={dmContext.peer.avatarColor}
                  avatarCrop={dmContext.peer.avatarCrop ?? DEFAULT_CROP}
                  sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                  logoClass="w-10 h-10"
                />
              </button>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-white break-words">
                    {dmContext.peer.displayName || dmContext.peer.username}
                  </h2>
                  <BotBadgeInline isBot={dmContext.peer.isBot} />
                  <VerifiedBadgeInline verified={dmContext.peer.verified} size="md" />
                  <RankBadgeInline
                    rank={getUserGlobalRank(dmContext.peer, resolvedRanks)}
                  />
                </div>
                <p className="text-sm font-medium text-white/60">
                  @{dmContext.peer.username}
                </p>
                <p className="text-xs sm:text-sm text-white/55 pt-1">
                  This is the beginning of your direct message history with{' '}
                  <span className="font-semibold text-white/85">
                    @{dmContext.peer.username}
                  </span>
                  .
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-xl space-y-2.5 pb-4 px-1 border-b border-white/[0.08]">
              <div
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/[0.08] border border-white/15 flex items-center justify-center text-white/80 overflow-hidden"
                style={
                  server.theme?.accentColor && server.theme.accentColor !== '#ffffff'
                    ? {
                        borderColor: hexToRgba(server.theme.accentColor, 0.35),
                        backgroundColor: hexToRgba(server.theme.accentColor, 0.12),
                      }
                    : undefined
                }
              >
                {renderChannelGlyph(channel, 'w-6 h-6 sm:w-7 sm:h-7') || (
                  <span className="text-lg sm:text-xl font-bold text-white/70">
                    {channel.prefixSymbol || '#'}
                  </span>
                )}
              </div>
              <h2
                className={`text-xl sm:text-2xl font-bold text-white break-words ${buildChannelTextPresentation(channel).className}`}
                style={buildChannelTextPresentation(channel).style}
              >
                Welcome to #{channel.name}!
              </h2>
              <p className="text-xs sm:text-sm text-white/55">
                {channel.welcomeMessage?.trim() ||
                  channel.topic.trim() ||
                  `This is the start of the #${channel.name} channel.`}
              </p>
              {channel.isTemporary && channel.expiresAt && (() => {
                const remMs = Math.max(0, channel.expiresAt - nowTick);
                const mins = Math.floor(remMs / 60_000);
                const hrs = Math.floor(mins / 60);
                const remMins = mins % 60;
                const remText =
                  remMs <= 0
                    ? 'Expired — deleting soon'
                    : hrs > 0
                      ? `${hrs}h ${remMins}m remaining`
                      : mins > 0
                        ? `${mins}m remaining`
                        : `${Math.ceil(remMs / 1000)}s remaining`;
                return (
                  <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/25 text-xs text-amber-200">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-semibold">Temporary Channel</span>
                    <span className="text-amber-200/80 tabular-nums">• {remText}</span>
                    {channel.tempReason && (
                      <span className="text-amber-100/75">• {channel.tempReason}</span>
                    )}
                  </div>
                );
              })()}
              {!canReadHistory && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/15 text-xs text-white/70">
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Older message history is hidden in this channel by server permissions.</span>
                </div>
              )}
            </div>
          )}

          {/* Memoized Messages */}
          <div className="space-y-0.5">{renderedMessageList}</div>
          <div ref={bottomAnchorRef} />
        </div>
      </div>

      {/* Bottom Message Composer */}
      <div className="shrink-0 relative px-2.5 sm:px-4 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom))] md:pb-1">
        {isScrolledUp && visibleMessages.length > 0 && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 z-30">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="min-h-[38px] px-4 py-1.5 rounded-full discord-glass-popover hover:bg-white/[0.14] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Jump to latest messages</span>
              <ArrowDown className="w-3.5 h-3.5 text-white/80" />
            </button>
          </div>
        )}

        {(composerEmojiOpen || reactionPickerMsgId) && (() => {
          const targetMsg = reactionPickerMsgId
            ? messages.find((m) => m.id === reactionPickerMsgId)
            : null;
          if (reactionPickerMsgId && !targetMsg) return null;
          return (
            <div className="absolute right-2 sm:right-6 bottom-full mb-2 z-40 max-w-[calc(100vw-1rem)]">
              {targetMsg ? (
                <EmojiBoard
                  title="Add a reaction"
                  customEmojis={serverCustomEmojis}
                  serverName={isDm ? undefined : server.name}
                  onSelect={(emojiChar) => handleToggleReaction(targetMsg, emojiChar)}
                  onSelectCustomEmoji={(ce) =>
                    handleToggleReaction(targetMsg, buildCustomReactionKey(ce.id))
                  }
                />
              ) : (
                <EmojiBoard
                  customEmojis={serverCustomEmojis}
                  serverName={isDm ? undefined : server.name}
                  onSelect={(emojiChar) => {
                    insertEmojiIntoComposer(emojiChar);
                  }}
                  onSelectCustomEmoji={(ce) => {
                    insertEmojiIntoComposer(buildCustomEmojiToken(ce));
                  }}
                />
              )}
            </div>
          );
        })()}

        {composerGifOpen && (
          <div className="absolute right-2 sm:right-6 bottom-full mb-2 z-40 max-w-[calc(100vw-1rem)]">
            <GifPicker
              userId={user.id}
              onSelectGif={(gif) => void handleSendGif(gif)}
              onClose={() => setComposerGifOpen(false)}
            />
          </div>
        )}

        {sendError && (
          <p className="text-xs font-medium text-rose-300 mb-1.5 px-1">{sendError}</p>
        )}
        {commandNotice && (
          <p className="text-xs font-medium text-white/90 mb-1.5 px-1 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-white" />
            <span>{commandNotice}</span>
          </p>
        )}

        {!canSpeak ? (
          <div className="space-y-0.5">
            <div className="rounded-lg discord-glass-input px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white/65">
              <div className="flex items-center gap-2.5 min-w-0">
                <Lock className="w-4 h-4 text-white/50 shrink-0" />
                <span className="min-w-0">
                  {dmContext
                    ? dmContext.blockedReason || 'You cannot send direct messages to this user.'
                    : channel.locked && !canSpeakInLocked
                      ? 'This channel is read-only. You do not have permission to send messages here.'
                      : 'You do not have permission to send messages in this channel.'}
                </span>
              </div>
              {dmContext?.isBlockedBySelf && dmContext.onUnblock && (
                <button
                  type="button"
                  onClick={dmContext.onUnblock}
                  className="px-3 py-1.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                >
                  Unblock
                </button>
              )}
              {dmContext && !dmContext.isBlockedBySelf && dmContext.canAddFriend && dmContext.onAddFriend && (
                <button
                  type="button"
                  onClick={dmContext.onAddFriend}
                  className="px-3 py-1.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                >
                  Send Friend Request
                </button>
              )}
            </div>
            <div className="h-6 px-1 flex items-center text-[11px] leading-none text-white/55 select-none" />
          </div>
        ) : (
          <div className="relative">
            {/* Slash Command Palette (/poll, /shrug, /tableflip, /unflip, /lenny, /ear) */}
            {showSlashCommandsMenu && (
              <div className="mb-1.5 rounded-xl discord-glass-popover overflow-hidden divide-y divide-white/[0.06]">
                {!isDm && isDeveloper && '/ear'.startsWith(composerText.trim().toLowerCase()) && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      void handleClearServerChatCommand();
                    }}
                    className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/35 text-xs font-mono font-bold text-rose-200 shrink-0">
                        /ear
                      </span>
                      <span className="text-xs text-white/85 truncate">
                        Permanently wipe all messages in <strong className="text-white">{server.name}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-rose-300 shrink-0">
                      Developer
                    </span>
                  </button>
                )}

                {canStartPoll && '/poll'.startsWith(composerText.trim().toLowerCase()) && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setComposerText('');
                      clearLocalTyping();
                      setPollModalOpen(true);
                    }}
                    className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.12] border border-white/25 text-xs font-mono font-bold text-white shrink-0">
                        /poll
                      </span>
                      <span className="text-xs text-white/85 truncate">
                        Create an interactive poll in #{channel.name}
                      </span>
                    </div>
                  </button>
                )}

                {canSlash &&
                  Object.entries(SLASH_TEXT_COMMANDS)
                    .filter(([cmd]) =>
                      cmd.startsWith(composerText.trim().toLowerCase()),
                    )
                    .map(([cmd, expansion]) => (
                      <button
                        key={cmd}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          desiredCursorRef.current = {
                            offset: cmd.length + 1,
                            focus: true,
                          };
                          setComposerText(`${cmd} `);
                          setComposerCursor(cmd.length + 1);
                        }}
                        className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-white/[0.08] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/15 text-xs font-mono font-bold text-white shrink-0">
                            {cmd}
                          </span>
                          <span className="text-xs text-white/60 truncate">{expansion}</span>
                        </div>
                      </button>
                    ))}

                {!isDm &&
                  botSlashCommands
                    .filter((c) => {
                      const needle = composerText.trim().slice(1).toLowerCase();
                      return !needle || c.name.startsWith(needle);
                    })
                    .map((botCmd) => {
                      const fullCmd = `/${botCmd.name}`;
                      return (
                        <button
                          key={`${botCmd.botId}_${botCmd.name}`}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            activateBotSlashCommand(botCmd);
                          }}
                          className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-emerald-500/12 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-xs font-mono font-bold text-emerald-200 shrink-0">
                              {fullCmd}
                            </span>
                            {botCmd.options && botCmd.options.length > 0 && (
                              <span className="inline-flex items-center gap-1 flex-wrap">
                                {botCmd.options.map((opt: BotCommandOption) => (
                                  <span
                                    key={opt.name}
                                    className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15 text-[10px] font-mono text-white/75"
                                  >
                                    {opt.name}
                                    {opt.required ? '*' : ''}
                                  </span>
                                ))}
                              </span>
                            )}
                            <span className="text-xs text-white/85 truncate">
                              {botCmd.usage ? `${botCmd.usage} — ` : ''}
                              {botCmd.description}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-300/85 shrink-0">
                            {botCmd.botName}
                          </span>
                        </button>
                      );
                    })}
              </div>
            )}

            {/* Composer Mention Autocomplete */}
            {activeMentionMatch && mentionAutocompleteResults.length > 0 && (
              <MentionAutocompletePopup
                query={activeMentionMatch.query}
                candidates={mentionAutocompleteResults}
                server={server}
                selectedIndex={mentionIndex}
                onHoverIndex={setMentionIndex}
                onSelect={applyAutocompleteMention}
              />
            )}

            {/* Composer #Channel Mention Autocomplete */}
            {!activeMentionMatch &&
              activeChannelMatch &&
              channelAutocompleteResults.length > 0 && (
                <ChannelMentionAutocompletePopup
                  query={activeChannelMatch.query}
                  channels={channelAutocompleteResults}
                  selectedIndex={channelMentionIndex}
                  onHoverIndex={setChannelMentionIndex}
                  onSelect={applyAutocompleteChannel}
                />
              )}

            {/* Composer Emoji Autocomplete */}
            {!activeMentionMatch &&
              !activeChannelMatch &&
              activeEmojiMatch &&
              (customEmojiAutocompleteResults.length > 0 ||
                emojiAutocompleteResults.length > 0) && (
                <EmojiAutocompletePopup
                  query={activeEmojiMatch.query}
                  results={emojiAutocompleteResults}
                  customResults={customEmojiAutocompleteResults}
                  selectedIndex={autocompleteIndex}
                  onHoverIndex={setAutocompleteIndex}
                  onSelect={applyAutocompleteEmoji}
                  onSelectCustom={applyAutocompleteCustomEmoji}
                />
              )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*,audio/*,.mp4,.webm,.mov,.m4v,.gif,.mp3,.wav,.ogg,.m4a,.aac,.flac"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  queueAttachmentFiles(e.target.files);
                }
                e.currentTarget.value = '';
              }}
            />

            <div className="rounded-xl sm:rounded-lg discord-glass-input focus-within:border-white/25 transition-colors overflow-hidden">
              {replyingTo && (
                <div className="px-3.5 py-2 bg-white/[0.05] border-b border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <CornerUpLeft className="w-3.5 h-3.5 text-white/80 shrink-0" />
                    <span className="text-white/60 shrink-0">Replying to</span>
                    <span className="font-semibold text-white shrink-0">
                      {replyingTo.authorName}
                    </span>
                    <span className="text-white/45 truncate">
                      <TwemojiText
                        text={replyingTo.text}
                        customEmojis={serverCustomEmojis}
                      />
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Cancel reply"
                    className="w-9 h-9 md:w-6 md:h-6 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
                  </button>
                </div>
              )}

              {/* Staged Multi-Image & Video Attachment Strip */}
              {pendingAttachments.length > 0 && (
                <div className="px-3 py-2.5 bg-black/30 border-b border-white/[0.08] flex items-center gap-2.5 overflow-x-auto no-scrollbar">
                  {pendingAttachments.map((att) => (
                    <div
                      key={att.id}
                      className="relative w-24 h-24 rounded-xl bg-black/60 border border-white/15 overflow-hidden shrink-0 group/att"
                    >
                      {att.kind === 'audio' ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-white/[0.08] to-black/70 p-2">
                          <div className="w-8 h-8 rounded-lg bg-white/[0.1] border border-white/20 flex items-center justify-center text-white mb-1">
                            <Music className="w-4 h-4" />
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-white/85 uppercase tracking-wider">
                            AUDIO
                          </span>
                        </div>
                      ) : att.kind === 'video' ? (
                        <>
                          <video
                            src={att.previewUrl}
                            muted
                            playsInline
                            className="w-full h-full object-cover opacity-80"
                          />
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <span className="w-7 h-7 rounded-full bg-black/70 border border-white/25 text-white flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 ml-0.5" />
                            </span>
                          </div>
                          <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white/85 flex items-center gap-0.5">
                            <Film className="w-2.5 h-2.5" />
                            VID
                          </span>
                        </>
                      ) : (
                        <img
                          src={att.previewUrl}
                          alt={att.file.name}
                          className="w-full h-full object-cover"
                        />
                      )}

                      {!sending && (
                        <button
                          type="button"
                          onClick={() => removePendingAttachment(att.id)}
                          aria-label={`Remove ${att.file.name}`}
                          className="absolute top-1 right-1 w-7 h-7 sm:w-5 sm:h-5 rounded-full bg-black/80 hover:bg-rose-500 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        </button>
                      )}

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-1.5 py-1">
                        <p className="text-[10px] text-white/85 truncate">
                          {att.file.name}
                        </p>
                      </div>

                      {att.status === 'uploading' && (
                        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
                          <div
                            className="h-full bg-white transition-all duration-150"
                            style={{ width: `${att.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ))}

                  {pendingAttachments.length < boostPerks.maxAttachmentsPerMessage && !sending && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Add more images or videos"
                      aria-label="Add more images or videos"
                      className="w-24 h-24 rounded-xl border border-dashed border-white/20 hover:border-white/45 bg-white/[0.03] hover:bg-white/[0.07] text-white/55 hover:text-white flex flex-col items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-5 h-5" />
                      <span className="text-[10px] font-medium">Add more</span>
                    </button>
                  )}
                </div>
              )}

              {/* Discord-style Interactive Slash Command Field Boxes */}
              {activeSlashCommand && !voiceRecording && (
                <div className="px-2.5 py-2 bg-emerald-500/[0.06] border-b border-emerald-400/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-xs font-mono font-bold text-emerald-200 shrink-0">
                        /{activeSlashCommand.name}
                      </span>
                      <span className="text-[11px] text-white/65 truncate">
                        {activeSlashCommand.description} · {activeSlashCommand.botName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSlashCommand(null);
                        setSlashOptionValues({});
                        setSendError('');
                        requestAnimationFrame(() => composerRef.current?.focus());
                      }}
                      title="Cancel command (Esc)"
                      className="p-1 rounded-md text-white/50 hover:text-white hover:bg-white/[0.1] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(activeSlashCommand.options || []).map((opt, optIdx) => {
                      const val = slashOptionValues[opt.name] ?? '';
                      const optsList = activeSlashCommand.options || [];
                      const handleFieldKeyDown = (
                        ev: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
                      ) => {
                        if (ev.key === 'Escape') {
                          ev.preventDefault();
                          setActiveSlashCommand(null);
                          setSlashOptionValues({});
                          requestAnimationFrame(() => composerRef.current?.focus());
                          return;
                        }
                        if (ev.key === 'Enter') {
                          ev.preventDefault();
                          void handleSend();
                          return;
                        }
                        if (ev.key === 'Tab' && !ev.shiftKey && optIdx < optsList.length - 1) {
                          ev.preventDefault();
                          slashFieldInputRefs.current[optsList[optIdx + 1].name]?.focus();
                        } else if (ev.key === 'Tab' && ev.shiftKey && optIdx > 0) {
                          ev.preventDefault();
                          slashFieldInputRefs.current[optsList[optIdx - 1].name]?.focus();
                        }
                      };

                      return (
                        <div
                          key={opt.name}
                          title={opt.description || opt.name}
                          className={`inline-flex items-stretch rounded-lg border overflow-hidden text-xs ${
                            opt.required && !val.trim()
                              ? 'border-amber-400/45 bg-black/50'
                              : 'border-white/20 bg-black/45'
                          }`}
                        >
                          <span className="px-2 py-1 bg-white/[0.08] border-r border-white/10 font-mono text-[11px] font-semibold text-white/80 flex items-center gap-0.5 shrink-0">
                            {opt.name}
                            {opt.required && <span className="text-rose-400">*</span>}
                          </span>
                          {opt.type === 'choice' && opt.choices && opt.choices.length > 0 ? (
                            <select
                              ref={(el) => {
                                slashFieldInputRefs.current[opt.name] = el;
                              }}
                              value={val}
                              onChange={(e) =>
                                setSlashOptionValues((prev) => ({
                                  ...prev,
                                  [opt.name]: e.target.value,
                                }))
                              }
                              onKeyDown={handleFieldKeyDown}
                              className="bg-transparent px-2 py-1 text-xs text-white focus:outline-none cursor-pointer max-w-[160px]"
                            >
                              {!opt.required && (
                                <option value="" className="bg-[#111]">
                                  Select...
                                </option>
                              )}
                              {opt.choices.map((ch) => {
                                const cLabel = typeof ch === 'string' ? ch : ch.name;
                                const cVal = typeof ch === 'string' ? ch : ch.value;
                                return (
                                  <option key={cVal} value={cVal} className="bg-[#111]">
                                    {cLabel}
                                  </option>
                                );
                              })}
                            </select>
                          ) : opt.type === 'boolean' ? (
                            <select
                              ref={(el) => {
                                slashFieldInputRefs.current[opt.name] = el;
                              }}
                              value={val}
                              onChange={(e) =>
                                setSlashOptionValues((prev) => ({
                                  ...prev,
                                  [opt.name]: e.target.value,
                                }))
                              }
                              onKeyDown={handleFieldKeyDown}
                              className="bg-transparent px-2 py-1 text-xs text-white focus:outline-none cursor-pointer"
                            >
                              <option value="" className="bg-[#111]">
                                Select...
                              </option>
                              <option value="true" className="bg-[#111]">
                                True
                              </option>
                              <option value="false" className="bg-[#111]">
                                False
                              </option>
                            </select>
                          ) : opt.type === 'user' ? (
                            <select
                              ref={(el) => {
                                slashFieldInputRefs.current[opt.name] = el;
                              }}
                              value={val}
                              onChange={(e) =>
                                setSlashOptionValues((prev) => ({
                                  ...prev,
                                  [opt.name]: e.target.value,
                                }))
                              }
                              onKeyDown={handleFieldKeyDown}
                              className="bg-transparent px-2 py-1 text-xs text-white focus:outline-none cursor-pointer max-w-[170px]"
                            >
                              <option value="" className="bg-[#111]">
                                Pick user...
                              </option>
                              {allMembersList.map((m) => (
                                <option key={m.id} value={m.id} className="bg-[#111]">
                                  @{m.username} ({m.displayName})
                                </option>
                              ))}
                            </select>
                          ) : opt.type === 'channel' ? (
                            <select
                              ref={(el) => {
                                slashFieldInputRefs.current[opt.name] = el;
                              }}
                              value={val}
                              onChange={(e) =>
                                setSlashOptionValues((prev) => ({
                                  ...prev,
                                  [opt.name]: e.target.value,
                                }))
                              }
                              onKeyDown={handleFieldKeyDown}
                              className="bg-transparent px-2 py-1 text-xs text-white focus:outline-none cursor-pointer max-w-[170px]"
                            >
                              <option value="" className="bg-[#111]">
                                Pick channel...
                              </option>
                              {visibleServerChannels.map((c) => (
                                <option key={c.id} value={c.id} className="bg-[#111]">
                                  #{c.name}
                                </option>
                              ))}
                            </select>
                          ) : opt.type === 'role' ? (
                            <select
                              ref={(el) => {
                                slashFieldInputRefs.current[opt.name] = el;
                              }}
                              value={val}
                              onChange={(e) =>
                                setSlashOptionValues((prev) => ({
                                  ...prev,
                                  [opt.name]: e.target.value,
                                }))
                              }
                              onKeyDown={handleFieldKeyDown}
                              className="bg-transparent px-2 py-1 text-xs text-white focus:outline-none cursor-pointer max-w-[170px]"
                            >
                              <option value="" className="bg-[#111]">
                                Pick role...
                              </option>
                              {server.roles.map((r) => (
                                <option key={r.id} value={r.id} className="bg-[#111]">
                                  @{r.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              ref={(el) => {
                                slashFieldInputRefs.current[opt.name] = el;
                              }}
                              type={
                                opt.type === 'number' || opt.type === 'integer'
                                  ? 'number'
                                  : 'text'
                              }
                              value={val}
                              onChange={(e) =>
                                setSlashOptionValues((prev) => ({
                                  ...prev,
                                  [opt.name]: e.target.value,
                                }))
                              }
                              onKeyDown={handleFieldKeyDown}
                              placeholder={opt.placeholder || opt.description || opt.name}
                              className="bg-transparent px-2 py-1 text-xs text-white placeholder:text-white/35 focus:outline-none min-w-[110px] max-w-[240px]"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expandable Quick Tools Tray (keeps composer clean across desktop & mobile) */}
              {mobileToolsOpen && !voiceRecording && (
                <div className="px-2.5 py-2 bg-white/[0.025] border-b border-white/[0.06] flex flex-wrap items-center gap-1.5">
                  {canUploadMedia && (
                    <button
                      type="button"
                      disabled={sending || voiceSending}
                      onClick={() => {
                        setMobileToolsOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Upload</span>
                    </button>
                  )}
                  {canSendGifs && (
                    <>
                      <button
                        type="button"
                        disabled={sending || voiceSending}
                        onClick={() => {
                          setMobileToolsOpen(false);
                          setComposerEmojiOpen(false);
                          setComposerGifOpen(false);
                          setChatImageSearchOpen(true);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Images</span>
                      </button>
                      <button
                        type="button"
                        data-composer-gif="true"
                        disabled={sending || voiceSending}
                        onClick={() => {
                          setMobileToolsOpen(false);
                          setComposerEmojiOpen(false);
                          setReactionPickerMsgId(null);
                          setComposerGifOpen((v) => !v);
                        }}
                        className={`sm:hidden h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                          composerGifOpen
                            ? 'bg-white text-black'
                            : 'bg-white/[0.06] text-white/80'
                        }`}
                      >
                        <span>GIF</span>
                      </button>
                    </>
                  )}
                  {canSendVoice && (
                    <button
                      type="button"
                      disabled={sending || voiceSending}
                      onClick={() => {
                        setMobileToolsOpen(false);
                        void startVoiceNoteRecording();
                      }}
                      className="sm:hidden h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Voice</span>
                    </button>
                  )}
                  {canStartPoll && (
                    <button
                      type="button"
                      disabled={sending || voiceSending}
                      onClick={() => {
                        setMobileToolsOpen(false);
                        setComposerEmojiOpen(false);
                        setComposerGifOpen(false);
                        setPollModalOpen(true);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <BarChart2 className="w-3.5 h-3.5" />
                      <span>Poll</span>
                    </button>
                  )}
                  {canStartDuel && (
                    <button
                      type="button"
                      disabled={sending || voiceSending}
                      onClick={() => {
                        setMobileToolsOpen(false);
                        setComposerEmojiOpen(false);
                        setComposerGifOpen(false);
                        setDuelModalOpen(true);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      <span>1v1 Game</span>
                    </button>
                  )}
                  {canRichFormat && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setFormattingBarOpen((v) => !v)}
                      className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        formattingBarOpen
                          ? 'bg-white text-black font-semibold'
                          : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span>Format</span>
                    </button>
                  )}
                </div>
              )}

              {formattingBarOpen && !voiceRecording && (
                <div className="px-2.5 py-1.5 bg-white/[0.03] border-b border-white/[0.08] flex flex-wrap items-center gap-1">
                  <Tooltip content="Bold (**text**) · Ctrl+B" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('**')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Italic (*text*) · Ctrl+I" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('*')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Underline (__text__) · Ctrl+U" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('__')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Strikethrough (~~text~~)" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('~~')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Strikethrough className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Inline Code (`code`) · Ctrl+E" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('`')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Code className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Code Block (```)" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('```\n', '\n```')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-[10px] font-mono font-bold text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      {'{ }'}
                    </button>
                  </Tooltip>
                  <Tooltip content="Spoiler (||text||)" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => wrapComposerSelection('||')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Blockquote (> )" side="top">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertLinePrefixInComposer('> ')}
                      className="h-9 sm:h-7 px-2.5 sm:px-2 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Quote className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                </div>
              )}

              {voiceRecording ? (
                <div className="px-3 py-2 flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-pulse shrink-0" />
                  <span className="text-xs font-semibold text-white tabular-nums shrink-0 w-10">
                    {`${Math.floor(voiceRecordMs / 60000)}:${String(
                      Math.floor((voiceRecordMs % 60000) / 1000),
                    ).padStart(2, '0')}`}
                  </span>
                  <div
                    className="flex-1 h-7 flex items-center gap-1 overflow-hidden"
                    aria-hidden="true"
                  >
                    {voiceLevels.map((lvl, idx) => (
                      <span
                        key={idx}
                        className="flex-1 rounded-full bg-white/80 transition-all duration-75"
                        style={{
                          height: `${Math.round(lvl * 24)}px`,
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={cancelVoiceNoteRecording}
                    className="h-9 sm:h-auto px-3 py-1.5 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={stopAndSendVoiceNote}
                    className="h-9 sm:h-auto px-3.5 py-1.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Send</span>
                  </button>
                </div>
              ) : (
                <div className="px-2 sm:px-2.5 py-1.5 flex items-end gap-1">
                  <Tooltip content="Attach & message tools" side="top">
                    <button
                      type="button"
                      onClick={() => setMobileToolsOpen((v) => !v)}
                      aria-label="Message tools"
                      aria-expanded={mobileToolsOpen}
                      className={`w-9 h-10 md:w-8 md:h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                        mobileToolsOpen
                          ? 'text-white bg-white/[0.14]'
                          : 'text-white/60 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      <Plus
                        className={`w-[18px] h-[18px] transition-transform duration-150 ${
                          mobileToolsOpen ? 'rotate-45' : ''
                        }`}
                      />
                    </button>
                  </Tooltip>
                  <div className="relative flex-1 min-w-0">
                    {composerText.length === 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 py-2.5 md:py-1.5 px-1 text-[16px] md:text-[14.5px] leading-[1.35] text-white/40 truncate select-none"
                      >
                        {voiceSending
                          ? 'Sending voice note...'
                          : dmContext
                            ? dmContext.isGroup && dmContext.group
                              ? `Message ${dmContext.group.name}`
                              : dmContext.peer
                                ? `Message @${dmContext.peer.username}`
                                : 'Message'
                            : channel.locked
                              ? `Message #${channel.name} (staff only)`
                              : `Message #${channel.name}`}
                      </span>
                    )}
                    <div
                      ref={composerRef}
                      role="textbox"
                      aria-multiline="true"
                      aria-label={
                        dmContext
                          ? dmContext.isGroup && dmContext.group
                            ? `Message ${dmContext.group.name}`
                            : dmContext.peer
                              ? `Message @${dmContext.peer.username}`
                              : 'Message'
                          : channel.locked
                            ? `Message #${channel.name} (staff only)`
                            : `Message #${channel.name}`
                      }
                      contentEditable
                      suppressContentEditableWarning
                      onInput={handleComposerDomInput}
                      onCompositionStart={() => {
                        isComposingRef.current = true;
                      }}
                      onCompositionEnd={() => {
                        isComposingRef.current = false;
                        handleComposerDomInput();
                      }}
                      onBlur={() => {
                        if (isComposingRef.current) {
                          isComposingRef.current = false;
                          const el = composerRef.current;
                          if (el) {
                            setComposerText(serializeComposerDom(el));
                          }
                        }
                      }}
                      onPaste={(e) => {
                        const files = e.clipboardData?.files;
                        if (files && files.length > 0) {
                          const hasMedia = Array.from(files).some(
                            (f) =>
                              isSupportedChatImage(f) ||
                              isSupportedChatVideo(f) ||
                              isSupportedChatAudio(f),
                          );
                          if (hasMedia) {
                            e.preventDefault();
                            queueAttachmentFiles(files);
                            return;
                          }
                        }
                        const pastedText = e.clipboardData?.getData('text/plain');
                        if (typeof pastedText === 'string' && pastedText.length > 0) {
                          e.preventDefault();
                          const el = composerRef.current;
                          const offsets = el
                            ? getComposerSelectionOffsets(el)
                            : { start: composerText.length, end: composerText.length };
                          const start = Math.max(0, Math.min(offsets.start, composerText.length));
                          const end = Math.max(start, Math.min(offsets.end, composerText.length));
                          const nextText =
                            composerText.slice(0, start) +
                            pastedText +
                            composerText.slice(end);
                          applyRawComposerText(nextText, start + pastedText.length, true);
                        }
                      }}
                      onClick={syncComposerCursorFromDom}
                      onKeyUp={syncComposerCursorFromDom}
                      onKeyDown={handleComposerKeyDown}
                      className="w-full min-h-[40px] md:min-h-[32px] py-2.5 md:py-1.5 px-1 text-[16px] md:text-[14.5px] leading-[1.35] text-white focus:outline-none max-h-[160px] overflow-y-auto no-scrollbar whitespace-pre-wrap break-words select-text"
                    />
                  </div>
                  {canSendVoice && (
                    <Tooltip content="Record Voice Note" side="top">
                      <button
                        type="button"
                        disabled={sending || voiceSending}
                        onClick={() => void startVoiceNoteRecording()}
                        aria-label="Record voice note"
                        className="hidden sm:flex w-8 h-8 rounded-lg items-center justify-center text-white/65 hover:text-white hover:bg-white/[0.1] disabled:opacity-35 transition-colors shrink-0 cursor-pointer"
                      >
                        <Mic className="w-[18px] h-[18px]" />
                      </button>
                    </Tooltip>
                  )}
                  {canSendGifs && (
                    <Tooltip content="Send a GIF (KLIPY)" side="top">
                      <button
                        type="button"
                        data-composer-gif="true"
                        disabled={sending || voiceSending}
                        onClick={() => {
                          setComposerEmojiOpen(false);
                          setReactionPickerMsgId(null);
                          setComposerGifOpen((v) => !v);
                        }}
                        aria-label="Open KLIPY GIF picker"
                        className={`hidden sm:flex h-8 px-1.5 rounded-lg items-center justify-center text-[11px] font-extrabold tracking-tight transition-colors shrink-0 cursor-pointer disabled:opacity-35 ${
                          composerGifOpen
                            ? 'text-white bg-white/[0.15]'
                            : 'text-white/65 hover:text-white hover:bg-white/[0.1]'
                        }`}
                      >
                        GIF
                      </button>
                    </Tooltip>
                  )}
                  <Tooltip content="Emoji Board (::)" side="top">
                    <button
                      type="button"
                      data-composer-emoji="true"
                      onClick={() => {
                        setComposerGifOpen(false);
                        setMobileToolsOpen(false);
                        setComposerEmojiOpen((v) => !v);
                        setReactionPickerMsgId(null);
                      }}
                      aria-label="Open emoji board"
                      className={`w-9 h-10 md:w-8 md:h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                        composerEmojiOpen
                          ? 'text-white bg-white/[0.15]'
                          : 'text-white/65 hover:text-white hover:bg-white/[0.1]'
                      }`}
                    >
                      <Smile className="w-[18px] h-[18px]" />
                    </button>
                  </Tooltip>
                  <Tooltip
                    content={
                      sending && pendingAttachments.length > 0
                        ? 'Uploading media...'
                        : activeSlashCommand
                          ? `Run /${activeSlashCommand.name}`
                          : 'Send Message'
                    }
                    side="top"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleSend}
                      disabled={
                        (sending && pendingAttachments.length > 0) ||
                        voiceSending ||
                        (!activeSlashCommand && !composerText.trim() && pendingAttachments.length === 0) ||
                        cooldownSecLeft > 0 ||
                        spamMuteSecLeft > 0 ||
                        modTimeoutSecLeft > 0
                      }
                      aria-label="Send message"
                      className="w-10 h-10 md:w-8 md:h-8 rounded-lg flex items-center justify-center text-white hover:bg-white/[0.1] disabled:opacity-25 disabled:hover:bg-transparent transition-colors shrink-0 cursor-pointer"
                    >
                      <SendHorizontal className="w-[18px] h-[18px] md:w-4 md:h-4" />
                    </button>
                  </Tooltip>
                </div>
              )}
            </div>

            {/* Fixed-height Typing Indicator + Slowmode Status Strip (never shifts composer vertically) */}
            <div className="px-1 h-6 flex items-center justify-between gap-2 text-[11px] leading-none text-white/55 select-none">
              <div className="min-w-0 truncate">
                <span
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 text-white/75 font-medium transition-opacity duration-150 ${
                    typingText ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  {typingText ? (
                    <>
                      <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
                        <span className="w-1 h-1 rounded-full bg-white/80 animate-bounce [animation-delay:0ms]" />
                        <span className="w-1 h-1 rounded-full bg-white/80 animate-bounce [animation-delay:120ms]" />
                        <span className="w-1 h-1 rounded-full bg-white/80 animate-bounce [animation-delay:240ms]" />
                      </span>
                      <span className="truncate">{typingText}</span>
                    </>
                  ) : (
                    <span>{'\u00A0'}</span>
                  )}
                </span>
              </div>

              <div className="shrink-0">
                {modTimeoutSecLeft > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-rose-300 font-medium tabular-nums">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    Timed out by moderator: {modTimeoutSecLeft}s
                  </span>
                ) : spamMuteSecLeft > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium tabular-nums">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    AutoMod timeout: {spamMuteSecLeft}s
                  </span>
                ) : cooldownSecLeft > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-white/80 font-medium tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Cooldown: {cooldownSecLeft}s
                  </span>
                ) : effectiveCooldownSec > 0 && !exemptCooldown ? (
                  <span className="inline-flex items-center gap-1.5 text-white/45 tabular-nums">
                    <Clock className="w-3 h-3 shrink-0" />
                    Slowmode: {effectiveCooldownSec}s
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Poll Modal */}
      <AnimatePresence>
        {pollModalOpen && (
          <PollModal
            channelName={channel.name}
            maxOptions={boostPerks.maxPollOptions}
            onCancel={() => setPollModalOpen(false)}
            onSubmit={handleSendPoll}
          />
        )}
      </AnimatePresence>

      {/* 1v1 Chat Duel Challenge Modal */}
      {duelModalOpen && (
        <DuelChallengeModal
          channelName={
            isDm
              ? dmContext?.isGroup
                ? dmContext.group?.name || 'Group DM'
                : `@${dmContext?.peer?.username ?? 'user'}`
              : channel.name
          }
          currentUser={user}
          members={members}
          fixedOpponent={
            isDm && !dmContext?.isGroup ? dmContext?.peer ?? null : null
          }
          onCancel={() => setDuelModalOpen(false)}
          onSubmit={handleSendDuel}
        />
      )}

      {/* Google Image Search Attachment Picker */}
      <ImageSearchModal
        open={chatImageSearchOpen}
        title="Search Google Images"
        onSelectFile={(file) => {
          queueAttachmentFiles([file]);
          setChatImageSearchOpen(false);
        }}
        onClose={() => setChatImageSearchOpen(false)}
      />
    </div>
  );
}
