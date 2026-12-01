import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  Clock,
  CornerUpLeft,
  Crown,
  Film,
  ImagePlus,
  Lock,
  Pencil,
  Play,
  SendHorizontal,
  ShieldAlert,
  Smile,
  SmilePlus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import { isServerOwner, type ServerProfile } from '../lib/servers';
import {
  canAddReactions,
  canManageMessages,
  canReplyMessages,
  canSendInLocked,
  canSendMessages,
  getMemberHoistedRole,
} from '../lib/roles';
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
  deleteChannelMessage,
  editChannelMessage,
  sendChannelMessage,
  subscribeToChannelMessages,
  toggleMessageReaction,
  wipeAllServerMessages,
  type ChannelMessage,
  type MessageAttachment,
  type MessageReplyRef,
} from '../lib/messages';
import {
  isSupportedChatImage,
  isSupportedChatVideo,
  uploadChatAttachmentToCloudinary,
} from '../lib/cloudinary';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import {
  EMOJI_CATALOG,
  extractActiveEmojiQuery,
  getEmojiByShortcode,
  isJumboEmojiOnly,
  loadRecentEmojis,
  recordRecentEmoji,
  replaceEmojiShortcodes,
  searchEmojis,
  type EmojiEntry,
} from '../lib/emojis';
import {
  doesMessageMentionUser,
  extractActiveMentionQuery,
  extractMessageMentions,
  parseMessageSegments,
  searchMentionCandidates,
  type MentionCandidate,
} from '../lib/mentions';
import { AvatarMedia } from './ProfileMedia';
import { UserBadgesInline } from './BadgeStrip';
import { EmojiAutocompletePopup, EmojiBoard } from './EmojiBoard';
import { MentionAutocompletePopup } from './MentionAutocompletePopup';
import { ChatMediaGallery } from './ChatMediaGallery';
import { TwemojiImg, TwemojiText } from './Twemoji';
import { renderChannelGlyph } from './ServerSidebarItemView';
import { FESTIVE_EMOJI_REGEX, triggerSnowBurst } from '../lib/snowfall';

interface PendingAttachment {
  id: string;
  file: File;
  kind: 'image' | 'video';
  previewUrl: string;
  progress: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface ChannelChatViewProps {
  user: UserProfile;
  server: ServerProfile;
  channel: ServerChannelItem;
  members: UserProfile[];
  globalBadges?: GlobalBadge[];
  onSelectAuthor: (authorId: string) => void;
}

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

export function ChannelChatView({
  user,
  server,
  channel,
  members,
  globalBadges = [],
  onSelectAuthor,
}: ChannelChatViewProps) {
  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const [replyingTo, setReplyingTo] = useState<MessageReplyRef | null>(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [composerCursor, setComposerCursor] = useState(0);
  const [autocompleteIndex, setAutocompleteIndex] = useState(0);
  const [dismissedTriggerAt, setDismissedTriggerAt] = useState<number | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [dismissedMentionAt, setDismissedMentionAt] = useState<number | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [hoveredMsgId, setHoveredMsgId] = useState<string | null>(null);
  const [tappedMsgId, setTappedMsgId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [commandNotice, setCommandNotice] = useState('');
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  const isDeveloper = user.email.trim().toLowerCase() === 'developer@gmail.com';

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const streamContentRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shouldStickBottomRef = useRef(true);
  const pendingAttachmentsRef = useRef<PendingAttachment[]>([]);
  pendingAttachmentsRef.current = pendingAttachments;

  const canModerate = canManageMessages(user, server);
  const canSpeakInLocked = canSendInLocked(user, server);
  const canSendBase = canSendMessages(user, server);
  const canSpeak = canSendBase && (!channel.locked || canSpeakInLocked);
  const canReply = canReplyMessages(user, server) && canSpeak;
  const canReact = canAddReactions(user, server);
  const { exemptCooldown } = getAutoModExemptions(user, server);
  const effectiveCooldownSec = getEffectiveCooldownSeconds(server, channel);

  const lastOwnChannelMessageAt = useMemo(() => {
    let latest = 0;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].authorId === user.id && messages[i].createdAt > latest) {
        latest = messages[i].createdAt;
        break;
      }
    }
    return latest;
  }, [messages, user.id]);

  const cooldownMsLeft = useMemo(() => {
    void nowTick;
    return getRemainingCooldownMs(user, server, channel, lastOwnChannelMessageAt);
  }, [user, server, channel, lastOwnChannelMessageAt, nowTick]);

  const spamMuteMsLeft = useMemo(() => {
    void nowTick;
    return getRemainingSpamMuteMs(user, server);
  }, [user, server, nowTick]);

  const cooldownSecLeft = Math.ceil(cooldownMsLeft / 1000);
  const spamMuteSecLeft = Math.ceil(spamMuteMsLeft / 1000);

  useEffect(() => {
    if (cooldownMsLeft <= 0 && spamMuteMsLeft <= 0) return;
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 450);
    return () => window.clearInterval(id);
  }, [cooldownMsLeft > 0, spamMuteMsLeft > 0]);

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

  useEffect(() => {
    return () => {
      for (const att of pendingAttachmentsRef.current) {
        if (att.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(att.previewUrl);
        }
      }
    };
  }, []);

  function scrollToBottom(behavior: ScrollBehavior = 'auto') {
    const el = scrollContainerRef.current;
    if (!el) return;
    shouldStickBottomRef.current = true;
    setIsScrolledUp(false);
    if (behavior === 'smooth') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }

  useEffect(() => {
    setMessages([]);
    setEditingId(null);
    setEditingText('');
    setReplyingTo(null);
    setReactionPickerMsgId(null);
    setComposerEmojiOpen(false);
    setTappedMsgId(null);
    setSendError('');
    setCommandNotice('');
    setIsScrolledUp(false);
    setDismissedMentionAt(null);
    setPendingAttachments((prev) => {
      for (const att of prev) {
        if (att.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(att.previewUrl);
        }
      }
      return [];
    });
    shouldStickBottomRef.current = true;

    const unsub = subscribeToChannelMessages(server.id, channel.id, (nextMsgs) => {
      setMessages(nextMsgs);
    });
    return () => unsub();
  }, [server.id, channel.id]);

  const lastMessageId = messages[messages.length - 1]?.id ?? null;

  useEffect(() => {
    if (!shouldStickBottomRef.current) return;
    const raf1 = requestAnimationFrame(() => {
      scrollToBottom('auto');
      requestAnimationFrame(() => {
        if (shouldStickBottomRef.current) {
          scrollToBottom('auto');
        }
      });
    });
    return () => cancelAnimationFrame(raf1);
  }, [messages.length, lastMessageId, channel.id]);

  useEffect(() => {
    const contentEl = streamContentRef.current;
    const scrollEl = scrollContainerRef.current;
    if (!contentEl || !scrollEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (shouldStickBottomRef.current) {
        scrollEl.scrollTop = scrollEl.scrollHeight;
      }
    });
    ro.observe(contentEl);
    return () => ro.disconnect();
  }, []);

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
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [composerText]);

  useEffect(() => {
    if (!reactionPickerMsgId && !composerEmojiOpen && !tappedMsgId) return;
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
      if (tappedMsgId && !target?.closest(`[data-msg-id="${tappedMsgId}"]`)) {
        setTappedMsgId(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setReactionPickerMsgId(null);
        setComposerEmojiOpen(false);
      }
    }
    document.addEventListener('mousedown', closePicker);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', closePicker);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [reactionPickerMsgId, composerEmojiOpen, tappedMsgId]);

  const activeEmojiMatch = useMemo(() => {
    if (!canSpeak) return null;
    const match = extractActiveEmojiQuery(composerText, composerCursor);
    if (!match) return null;
    if (dismissedTriggerAt !== null && dismissedTriggerAt === match.startIndex) {
      return null;
    }
    return match;
  }, [canSpeak, composerText, composerCursor, dismissedTriggerAt]);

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
    );
  }, [activeMentionMatch, allMembersList, user.id]);

  useEffect(() => {
    setMentionIndex(0);
  }, [activeMentionMatch?.query, activeMentionMatch?.startIndex]);

  useEffect(() => {
    if (!activeMentionMatch && dismissedMentionAt !== null) {
      setDismissedMentionAt(null);
    }
  }, [activeMentionMatch, dismissedMentionAt]);

  function openReactionBoardForMessage(msgId: string) {
    setReactionPickerMsgId((curr) => (curr === msgId ? null : msgId));
    setComposerEmojiOpen(false);
  }

  function insertEmojiIntoComposer(emojiChar: string) {
    const el = composerRef.current;
    const start = el?.selectionStart ?? composerText.length;
    const end = el?.selectionEnd ?? composerText.length;
    const nextText =
      composerText.slice(0, start) + emojiChar + composerText.slice(end);
    const nextCursor = start + emojiChar.length;
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    if (sendError) setSendError('');
    requestAnimationFrame(() => {
      const target = composerRef.current;
      if (target) {
        target.focus();
        target.setSelectionRange(nextCursor, nextCursor);
      }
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
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    setDismissedTriggerAt(null);
    requestAnimationFrame(() => {
      const target = composerRef.current;
      if (target) {
        target.focus();
        target.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  function applyAutocompleteMention(candidate: MentionCandidate) {
    if (!activeMentionMatch) return;
    const before = composerText.slice(0, activeMentionMatch.startIndex);
    const after = composerText.slice(activeMentionMatch.endIndex);
    const inserted = `@${candidate.handle}`;
    const spacer = after.startsWith(' ') ? '' : ' ';
    const nextText = `${before}${inserted}${spacer}${after}`;
    const nextCursor = before.length + inserted.length + spacer.length;
    setComposerText(nextText);
    setComposerCursor(nextCursor);
    setDismissedMentionAt(null);
    requestAnimationFrame(() => {
      const target = composerRef.current;
      if (target) {
        target.focus();
        target.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  function queueAttachmentFiles(files: FileList | File[]) {
    if (!canSpeak) {
      setSendError('You do not have permission to upload media in this channel.');
      return;
    }
    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    const remainingSlots = Math.max(0, 10 - pendingAttachments.length);
    if (remainingSlots === 0) {
      setSendError('You can attach up to 10 images or videos per message.');
      return;
    }

    const toAdd: PendingAttachment[] = [];
    const skipped: string[] = [];

    for (const file of incoming.slice(0, remainingSlots)) {
      const isVideo = isSupportedChatVideo(file);
      const isImage = !isVideo && isSupportedChatImage(file);
      if (!isVideo && !isImage) {
        skipped.push(file.name);
        continue;
      }
      const maxBytes = isVideo ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
      if (file.size > maxBytes) {
        setSendError(
          isVideo
            ? `"${file.name}" is too large (max 50 MB for videos).`
            : `"${file.name}" is too large (max 15 MB for images).`,
        );
        continue;
      }
      toAdd.push({
        id: `pending_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        kind: isVideo ? 'video' : 'image',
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
      setPendingAttachments((prev) => [...prev, ...toAdd].slice(0, 10));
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

  function handleComposerTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    let nextValue = e.target.value;
    let nextCursor = e.target.selectionStart ?? nextValue.length;

    // Live convert completed `:shortcode:` or `::shortcode:` right when closing colon is typed
    const beforeCursor = nextValue.slice(0, nextCursor);
    const completedMatch = beforeCursor.match(/(^|[\s(])::?([a-zA-Z0-9_+-]{1,32}):$/);
    if (completedMatch) {
      const found = getEmojiByShortcode(completedMatch[2]);
      if (found) {
        recordRecentEmoji(found.char);
        const tokenLen = completedMatch[0].length - completedMatch[1].length;
        const replaceStart = nextCursor - tokenLen;
        nextValue =
          nextValue.slice(0, replaceStart) + found.char + nextValue.slice(nextCursor);
        nextCursor = replaceStart + found.char.length;
        requestAnimationFrame(() => {
          const target = composerRef.current;
          if (target) {
            target.setSelectionRange(nextCursor, nextCursor);
          }
        });
      }
    }

    setComposerText(nextValue);
    setComposerCursor(nextCursor);
    if (dismissedTriggerAt !== null && nextCursor <= dismissedTriggerAt) {
      setDismissedTriggerAt(null);
    }
    if (dismissedMentionAt !== null && nextCursor <= dismissedMentionAt) {
      setDismissedMentionAt(null);
    }
    if (sendError) setSendError('');
  }

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldStickBottomRef.current = distanceFromBottom < 80;
    setIsScrolledUp(distanceFromBottom > 140);
  }

  function jumpToMessage(messageId: string) {
    const el = messageRefs.current[messageId];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    setTimeout(() => {
      setHighlightedMsgId((curr) => (curr === messageId ? null : curr));
    }, 1500);
  }

  function startReplying(msg: ChannelMessage, authorDisplay: string) {
    setReplyingTo({
      messageId: msg.id,
      authorId: msg.authorId,
      authorName: authorDisplay,
      text:
        msg.content ||
        (msg.attachments && msg.attachments.length > 0
          ? `[${msg.attachments.length} attachment${msg.attachments.length > 1 ? 's' : ''}]`
          : ''),
    });
    setReactionPickerMsgId(null);
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function startEditing(msg: ChannelMessage) {
    if (msg.authorId !== user.id) return;
    setEditingId(msg.id);
    setEditingText(msg.content);
    setReactionPickerMsgId(null);
    setSendError('');
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingText('');
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  async function commitEdit(msg: ChannelMessage) {
    if (savingEdit) return;
    const trimmed = replaceEmojiShortcodes(editingText.trim());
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
  }

  async function handleClearServerChatCommand() {
    if (sending) return;
    setComposerEmojiOpen(false);
    setDismissedMentionAt(null);
    setDismissedTriggerAt(null);

    if (!isDeveloper) {
      setSendError('Only developer@gmail.com can use /ear to clear server chat.');
      return;
    }

    setSending(true);
    setSendError('');
    setCommandNotice('');
    const wipeRes = await wipeAllServerMessages(server.id, user);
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
    setIsScrolledUp(false);
    shouldStickBottomRef.current = true;
    const msg = `Permanently wiped all messages for ${server.name}.`;
    setCommandNotice(msg);
    window.setTimeout(() => {
      setCommandNotice((curr) => (curr === msg ? '' : curr));
    }, 4500);
  }

  async function handleSend() {
    if (sending) return;
    const rawTrimmed = composerText.trim();
    if (rawTrimmed.toLowerCase() === '/ear') {
      await handleClearServerChatCommand();
      return;
    }

    if (!canSpeak) {
      setSendError('You do not have permission to send messages in this channel.');
      return;
    }
    const trimmed = replaceEmojiShortcodes(rawTrimmed);
    const queuedAttachments = [...pendingAttachments];
    if (!trimmed && queuedAttachments.length === 0) return;

    const autoModRes = evaluateOutgoingMessageAutoMod(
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

    setSending(true);
    setSendError('');
    setCommandNotice('');
    setComposerEmojiOpen(false);
    shouldStickBottomRef.current = true;
    setIsScrolledUp(false);

    let uploadedAttachments: MessageAttachment[] = [];
    if (queuedAttachments.length > 0) {
      try {
        uploadedAttachments = await Promise.all(
          queuedAttachments.map(async (item) => {
            setPendingAttachments((curr) =>
              curr.map((p) =>
                p.id === item.id ? { ...p, status: 'uploading', progress: 10 } : p,
              ),
            );
            const result = await uploadChatAttachmentToCloudinary(item.file, (pct) => {
              setPendingAttachments((curr) =>
                curr.map((p) =>
                  p.id === item.id ? { ...p, progress: pct } : p,
                ),
              );
            });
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
    }

    const prevDraft = composerText;
    const prevReply = replyingTo;
    const prevAttachments = queuedAttachments;
    setComposerText('');
    setReplyingTo(null);
    setPendingAttachments([]);

    const resolvedMentions = extractMessageMentions(autoModRes.content, allMembersList);

    const res = await sendChannelMessage(
      server.id,
      channel.id,
      user,
      autoModRes.content,
      prevReply,
      {
        attachments: uploadedAttachments,
        mentions: resolvedMentions,
      },
    );
    setSending(false);

    if (!res.ok) {
      setComposerText(prevDraft);
      setReplyingTo(prevReply);
      setPendingAttachments(prevAttachments);
      setSendError(res.error || 'Could not send message.');
      return;
    }

    for (const att of prevAttachments) {
      if (att.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(att.previewUrl);
      }
    }

    recordMessageSentForAutoMod(trimmed || 'media', user, server);
    if (FESTIVE_EMOJI_REGEX.test(autoModRes.content)) {
      triggerSnowBurst();
    }
    setNowTick(Date.now());
  }

  async function handleDelete(msg: ChannelMessage) {
    if (editingId === msg.id) {
      setEditingId(null);
      setEditingText('');
    }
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
  }

  async function handleToggleReaction(msg: ChannelMessage, emoji: string) {
    if (!canReact) return;
    recordRecentEmoji(emoji);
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
  }

  function handleComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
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

    if (activeEmojiMatch && emojiAutocompleteResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAutocompleteIndex((prev) => (prev + 1) % emojiAutocompleteResults.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAutocompleteIndex((prev) =>
          prev === 0 ? emojiAutocompleteResults.length - 1 : prev - 1,
        );
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        const picked =
          emojiAutocompleteResults[autocompleteIndex] ?? emojiAutocompleteResults[0];
        if (picked) applyAutocompleteEmoji(picked);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissedTriggerAt(activeEmojiMatch.startIndex);
        return;
      }
    }

    if (e.key === 'Escape' && composerEmojiOpen) {
      e.preventDefault();
      setComposerEmojiOpen(false);
      return;
    }

    if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      setReplyingTo(null);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
      return;
    }

    if (e.key === 'ArrowUp' && composerText.length === 0) {
      const latestOwn = [...messages]
        .reverse()
        .find((m) => m.authorId === user.id);
      if (latestOwn) {
        e.preventDefault();
        startEditing(latestOwn);
      }
    }
  }

  return (
    <div
      onDragOver={(e) => {
        if (!canSpeak) return;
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
        if (!canSpeak) return;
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
        <div className="pointer-events-none absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-sky-400/70 bg-black/75 backdrop-blur-md flex flex-col items-center justify-center gap-2 text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-300 flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-white">
            Drop images or videos to upload to #{channel.name}
          </p>
          <p className="text-xs text-white/55">
            Supports multiple PNG, JPG, GIF, WebP, MP4, WebM, and MOV files
          </p>
        </div>
      )}
      {/* Scrollable Message Stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4"
      >
        <div
          ref={streamContentRef}
          className="min-h-full flex flex-col justify-end space-y-5"
        >
          {/* Classic Discord Welcome Banner at top of channel history */}
          <div className="max-w-xl space-y-2 pb-4 border-b border-white/[0.08]">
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
          </div>

          {/* Messages */}
          <div className="space-y-0.5">
            {messages.map((msg, index) => {
              const prev = index > 0 ? messages[index - 1] : null;
              const isGrouped =
                Boolean(prev) &&
                !msg.replyTo &&
                prev!.authorId === msg.authorId &&
                msg.createdAt - prev!.createdAt < 5 * 60 * 1000 &&
                msg.createdAt - prev!.createdAt >= 0;

              const authorProfile = memberMap.get(msg.authorId);
              const displayName =
                authorProfile?.displayName ||
                authorProfile?.username ||
                msg.authorName ||
                msg.authorUsername ||
                'User';
              const authorDeco = authorProfile
                ? getAvatarDecorationById(authorProfile.avatarDecorationId)
                : null;
              const authorDecoAsset = authorDeco?.items?.[0]?.asset ?? null;
              const isAuthorOwner = authorProfile
                ? isServerOwner(authorProfile, server)
                : false;
              const authorBadges = authorProfile
                ? getUserEquippedBadges(globalBadges, authorProfile)
                : [];

              const isOwn = msg.authorId === user.id;
              const isMentioningMe = !isOwn && doesMessageMentionUser(msg, user);
              const canDelete = isOwn || canModerate;
              const isEditing = editingId === msg.id;
              const isHovered = hoveredMsgId === msg.id;
              const isTapped = tappedMsgId === msg.id;
              const pickerOpen = reactionPickerMsgId === msg.id;
              const isHighlighted = highlightedMsgId === msg.id;

              const reactionEntries = msg.reactions
                ? Object.entries(msg.reactions)
                    .map(([emoji, voters]) => ({
                      emoji,
                      count: Object.keys(voters).length,
                      reacted: Boolean(voters[user.id]),
                    }))
                    .filter((r) => r.count > 0)
                : [];

              return (
                <div
                  key={msg.id}
                  data-msg-id={msg.id}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el;
                  }}
                  onMouseEnter={() => setHoveredMsgId(msg.id)}
                  onMouseLeave={() =>
                    setHoveredMsgId((curr) => (curr === msg.id ? null : curr))
                  }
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
                    setTappedMsgId((curr) => (curr === msg.id ? null : msg.id));
                  }}
                  className={`group relative rounded-md px-2.5 sm:px-3 mx-0 transition-colors ${
                    isHighlighted
                      ? 'bg-emerald-500/15 py-1.5'
                      : isEditing
                        ? 'bg-white/[0.06] py-1.5'
                        : isMentioningMe
                          ? 'border-l-2 border-amber-400 bg-amber-500/[0.11] hover:bg-amber-500/[0.16]'
                          : isTapped
                            ? 'bg-white/[0.05]'
                            : 'hover:bg-white/[0.04]'
                  } ${isGrouped ? 'py-0.5' : 'mt-3.5 pt-1 pb-0.5'}`}
                >
                  {/* Floating hover / tap toolbar for react / reply / edit / delete */}
                  {!isEditing && (canReact || canReply || isOwn || canDelete) && (
                    <div
                      data-reaction-picker="true"
                      className={`transition-opacity absolute -top-4 right-1 sm:right-2 z-20 flex items-center gap-0.5 rounded-lg bg-[#0e0f11]/95 border border-white/15 p-0.5 shadow-xl ${
                        pickerOpen || isTapped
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
                              onClick={() => handleToggleReaction(msg, quickEmoji)}
                              title={`React with ${quickEmoji}`}
                              aria-label={`React with ${quickEmoji}`}
                              className="hidden sm:flex w-7 h-7 rounded-md items-center justify-center hover:bg-white/[0.1] transition-colors cursor-pointer"
                            >
                              <TwemojiImg emoji={quickEmoji} className="w-4 h-4" />
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => openReactionBoardForMessage(msg.id)}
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
                          onClick={() => startReplying(msg, displayName)}
                          title="Reply"
                          aria-label="Reply to message"
                          className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                        >
                          <CornerUpLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>
                      )}

                      {isOwn && (
                        <button
                          type="button"
                          onClick={() => startEditing(msg)}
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
                          onClick={() => handleDelete(msg)}
                          title="Delete"
                          aria-label="Delete message"
                          className="w-8 h-8 md:w-7 md:h-7 rounded-md flex items-center justify-center text-white/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Reply reference spine above message */}
                  {msg.replyTo && (
                    <button
                      type="button"
                      onClick={() => jumpToMessage(msg.replyTo!.messageId)}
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
                    {/* Avatar or compact hover timestamp */}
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

                    {/* Message Content / Inline Editor */}
                    <div className="min-w-0 flex-1">
                      {!isGrouped && (
                        <div className="flex items-center gap-2 flex-wrap leading-tight mb-0.5">
                          <button
                            type="button"
                            data-member-row="true"
                            onClick={() => onSelectAuthor(msg.authorId)}
                            className="text-[14.5px] font-semibold text-white hover:underline cursor-pointer"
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
                              setEditingText(e.target.value);
                              e.target.style.height = 'auto';
                              e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                cancelEditing();
                              } else if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                commitEdit(msg);
                              }
                            }}
                            className="w-full rounded-lg bg-black/50 border border-white/25 px-3 py-2 text-[16px] md:text-[14.5px] leading-[1.4] text-white focus:outline-none focus:border-white/50 resize-none no-scrollbar select-text"
                          />
                          <div className="flex items-center gap-1.5 text-[11px] text-white/55">
                            <button
                              type="button"
                              onClick={cancelEditing}
                              className="text-white/80 hover:underline cursor-pointer"
                            >
                              escape
                            </button>
                            <span>to cancel</span>
                            <span>•</span>
                            <button
                              type="button"
                              onClick={() => commitEdit(msg)}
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
                          {msg.content && (() => {
                            const hasAttachments = Boolean(
                              msg.attachments && msg.attachments.length > 0,
                            );
                            const jumbo = !hasAttachments && isJumboEmojiOnly(msg.content);
                            const emojiSize = jumbo
                              ? 'w-9 h-9 mx-0.5 align-middle'
                              : 'w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em]';
                            const segments = parseMessageSegments(
                              msg.content,
                              allMembersList,
                            );

                            return (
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
                                    const isMe = seg.user.id === user.id;
                                    const hoisted = getMemberHoistedRole(
                                      server,
                                      seg.user.id,
                                    );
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
                                                backgroundColor: hexToRgba(
                                                  hoisted.colorStart,
                                                  0.16,
                                                ),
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
                                    <TwemojiText
                                      key={sIdx}
                                      text={seg.value}
                                      emojiClassName={emojiSize}
                                    />
                                  );
                                })}
                                {msg.editedAt ? (
                                  <span className="ml-1.5 text-[10px] text-white/40 select-none">
                                    (edited)
                                  </span>
                                ) : null}
                              </p>
                            );
                          })()}

                          {!msg.content && msg.editedAt ? (
                            <span className="text-[10px] text-white/40 select-none">
                              (edited)
                            </span>
                          ) : null}

                          {msg.attachments && msg.attachments.length > 0 && (
                            <ChatMediaGallery attachments={msg.attachments} />
                          )}

                          {reactionEntries.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {reactionEntries.map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  disabled={!canReact}
                                  onClick={() => handleToggleReaction(msg, r.emoji)}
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
                                  onClick={() => openReactionBoardForMessage(msg.id)}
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
            })}
          </div>
          <div ref={bottomAnchorRef} />
        </div>
      </div>

      {/* Bottom Message Composer or Read-Only Notice */}
      <div className="shrink-0 relative px-3 sm:px-6 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-5">
        {/* Jump to Latest Messages floating button when scrolled up */}
        {isScrolledUp && messages.length > 0 && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 z-30">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="px-3.5 py-1.5 rounded-full bg-[#14151a]/95 hover:bg-[#1b1d24] border border-white/20 shadow-xl backdrop-blur-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Jump to latest messages</span>
              <ArrowDown className="w-3.5 h-3.5 text-emerald-300" />
            </button>
          </div>
        )}

        {/* Shared Discord-style Emoji Board Anchor (for composer & message reactions) */}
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
                  onSelect={(emojiChar) => handleToggleReaction(targetMsg, emojiChar)}
                />
              ) : (
                <EmojiBoard
                  onSelect={(emojiChar) => {
                    insertEmojiIntoComposer(emojiChar);
                  }}
                />
              )}
            </div>
          );
        })()}

        {sendError && (
          <p className="text-xs font-medium text-rose-300 mb-1.5 px-1">{sendError}</p>
        )}
        {commandNotice && (
          <p className="text-xs font-medium text-emerald-300 mb-1.5 px-1 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{commandNotice}</span>
          </p>
        )}
        {!canSpeak ? (
          <div className="mac-glass-subtle rounded-xl px-4 py-3 flex items-center gap-2.5 border border-white/12 text-xs text-white/55">
            <Lock className="w-4 h-4 text-white/50 shrink-0" />
            <span>
              {channel.locked && !canSpeakInLocked
                ? 'This channel is read-only. You do not have permission to send messages here.'
                : 'You do not have permission to send messages in this channel.'}
            </span>
          </div>
        ) : (
          <div className="space-y-1.5 relative">
            {/* Developer /ear Permanent Clear Slash Command Hint */}
            {isDeveloper && /^\/(?:e(?:a(?:r)?)?)?$/i.test(composerText.trim()) && (
              <div className="mb-1.5 rounded-xl bg-[#111216]/98 border border-rose-400/30 shadow-2xl backdrop-blur-2xl overflow-hidden">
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
                      Permanently wipe all messages in <strong className="text-white">{server.name}</strong> from Realtime Database
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-rose-300 shrink-0">
                    Enter to run
                  </span>
                </button>
              </div>
            )}

            {/* Composer Mention Autocomplete Popup (@user / @everyone / @here) */}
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

            {/* Composer Emoji Autocomplete Popup (:query or ::) */}
            {!activeMentionMatch && activeEmojiMatch && emojiAutocompleteResults.length > 0 && (
              <EmojiAutocompletePopup
                query={activeEmojiMatch.query}
                results={emojiAutocompleteResults}
                selectedIndex={autocompleteIndex}
                onHoverIndex={setAutocompleteIndex}
                onSelect={applyAutocompleteEmoji}
              />
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/*,.mp4,.webm,.mov,.m4v,.gif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  queueAttachmentFiles(e.target.files);
                }
                e.currentTarget.value = '';
              }}
            />

            <div className="mac-glass-subtle rounded-xl border border-white/15 focus-within:border-white/35 transition-colors overflow-hidden">
              {replyingTo && (
                <div className="px-3.5 py-2 bg-white/[0.05] border-b border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <CornerUpLeft className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-white/60 shrink-0">Replying to</span>
                    <span className="font-semibold text-white shrink-0">
                      {replyingTo.authorName}
                    </span>
                    <span className="text-white/45 truncate">
                      <TwemojiText text={replyingTo.text} />
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Cancel reply"
                    className="w-8 h-8 md:w-auto md:h-auto flex items-center justify-center text-white/50 hover:text-white cursor-pointer shrink-0"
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
                      {att.kind === 'video' ? (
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
                          <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/70 text-[9px] font-bold text-sky-300 flex items-center gap-0.5">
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
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 hover:bg-rose-500 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-3 h-3" />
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
                            className="h-full bg-emerald-400 transition-all duration-150"
                            style={{ width: `${att.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ))}

                  {pendingAttachments.length < 10 && !sending && (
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

              <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-end gap-1.5">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload images or videos"
                  title="Upload images or videos (multiple supported)"
                  className="w-10 h-10 md:w-8 md:h-8 md:mb-0.5 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/[0.1] disabled:opacity-35 transition-colors shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-5 h-5 md:w-[18px] md:h-[18px]" />
                </button>
                <textarea
                  ref={composerRef}
                  rows={1}
                  value={composerText}
                  onChange={handleComposerTextChange}
                  onPaste={(e) => {
                    const files = e.clipboardData?.files;
                    if (files && files.length > 0) {
                      const hasMedia = Array.from(files).some(
                        (f) => isSupportedChatImage(f) || isSupportedChatVideo(f),
                      );
                      if (hasMedia) {
                        e.preventDefault();
                        queueAttachmentFiles(files);
                      }
                    }
                  }}
                  onClick={(e) =>
                    setComposerCursor(e.currentTarget.selectionStart ?? composerText.length)
                  }
                  onKeyUp={(e) =>
                    setComposerCursor(e.currentTarget.selectionStart ?? composerText.length)
                  }
                  onSelect={(e) =>
                    setComposerCursor(e.currentTarget.selectionStart ?? composerText.length)
                  }
                  onKeyDown={handleComposerKeyDown}
                  placeholder={
                    channel.locked
                      ? `Message #${channel.name} (staff only)`
                      : `Message #${channel.name} • type @ to mention`
                  }
                  className="flex-1 bg-transparent py-1.5 text-[16px] md:text-[14.5px] leading-[1.4] text-white placeholder:text-white/40 focus:outline-none resize-none max-h-[160px] no-scrollbar select-text"
                />
                <button
                  type="button"
                  data-composer-emoji="true"
                  onClick={() => {
                    setComposerEmojiOpen((v) => !v);
                    setReactionPickerMsgId(null);
                  }}
                  aria-label="Open emoji board"
                  title="Emoji board (or type ::)"
                  className={`w-10 h-10 md:w-8 md:h-8 md:mb-0.5 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    composerEmojiOpen
                      ? 'text-white bg-white/[0.15]'
                      : 'text-white/65 hover:text-white hover:bg-white/[0.1]'
                  }`}
                >
                  <Smile className="w-5 h-5 md:w-[18px] md:h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={
                    sending ||
                    (!composerText.trim() && pendingAttachments.length === 0) ||
                    cooldownSecLeft > 0 ||
                    spamMuteSecLeft > 0
                  }
                  aria-label="Send message"
                  title={sending && pendingAttachments.length > 0 ? 'Uploading media...' : 'Send message'}
                  style={
                    (composerText.trim() || pendingAttachments.length > 0) &&
                    cooldownSecLeft === 0 &&
                    spamMuteSecLeft === 0 &&
                    server.theme?.accentColor
                      ? { color: server.theme.accentColor }
                      : undefined
                  }
                  className="w-10 h-10 md:w-8 md:h-8 md:mb-0.5 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/[0.1] disabled:opacity-30 disabled:hover:bg-transparent transition-colors shrink-0 cursor-pointer"
                >
                  <SendHorizontal className="w-5 h-5 md:w-4 md:h-4" />
                </button>
              </div>
            </div>

            {(spamMuteSecLeft > 0 ||
              cooldownSecLeft > 0 ||
              (effectiveCooldownSec > 0 && !exemptCooldown)) && (
              <div className="px-1 flex items-center justify-between text-[11px] text-white/50">
                {spamMuteSecLeft > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium tabular-nums">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    AutoMod Anti-Spam timeout: {spamMuteSecLeft}s remaining
                  </span>
                ) : cooldownSecLeft > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-sky-300 font-medium tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Message cooldown: {cooldownSecLeft}s remaining
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-white/45 tabular-nums">
                    <Clock className="w-3 h-3 shrink-0" />
                    Slowmode enabled ({effectiveCooldownSec}s cooldown per message)
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
