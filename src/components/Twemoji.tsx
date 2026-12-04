import { memo, useMemo, useState } from 'react';
import { optimizeCloudinaryUrlForDisplay } from '../lib/cloudinary';
import {
  getTwemojiUrlCandidates,
  splitTextByEmojis,
  type ServerCustomEmoji,
} from '../lib/emojis';

interface CustomEmojiImgProps {
  name: string;
  url: string | null;
  className?: string;
  eager?: boolean;
}

export const CustomEmojiImg = memo(function CustomEmojiImg({
  name,
  url,
  className = 'w-5 h-5',
  eager = false,
}: CustomEmojiImgProps) {
  if (!url) {
    return (
      <span className="font-mono text-[0.9em] text-white/75" aria-label={`:${name}:`}>
        :{name}:
      </span>
    );
  }
  return (
    <img
      src={optimizeCloudinaryUrlForDisplay(url, 'emoji')}
      alt={`:${name}:`}
      title={`:${name}:`}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`inline-block object-contain select-none pointer-events-none ${className}`}
    />
  );
});

interface TwemojiImgProps {
  emoji: string;
  className?: string;
  alt?: string;
  eager?: boolean;
}

export const TwemojiImg = memo(function TwemojiImg({
  emoji,
  className = 'w-5 h-5',
  alt,
  eager = false,
}: TwemojiImgProps) {
  const candidates = useMemo(() => getTwemojiUrlCandidates(emoji), [emoji]);
  const [errorState, setErrorState] = useState<{ emoji: string; idx: number }>({
    emoji,
    idx: 0,
  });

  const activeIdx = errorState.emoji === emoji ? errorState.idx : 0;
  const src = candidates[activeIdx];

  if (!emoji || !src) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        aria-label={alt || emoji}
      >
        {emoji}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt || emoji}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() =>
        setErrorState((prev) => ({
          emoji,
          idx: prev.emoji === emoji ? prev.idx + 1 : 1,
        }))
      }
      className={`inline-block object-contain select-none pointer-events-none ${className}`}
    />
  );
});

interface TwemojiTextProps {
  text: string;
  emojiClassName?: string;
  customEmojis?: ServerCustomEmoji[];
}

export const TwemojiText = memo(function TwemojiText({
  text,
  emojiClassName = 'w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em]',
  customEmojis,
}: TwemojiTextProps) {
  const parts = useMemo(() => splitTextByEmojis(text, customEmojis), [text, customEmojis]);
  if (parts.length === 0) return null;

  return (
    <>
      {parts.map((part, idx) =>
        part.type === 'emoji' ? (
          <TwemojiImg key={`${idx}_${part.value}`} emoji={part.value} className={emojiClassName} />
        ) : part.type === 'custom-emoji' ? (
          <CustomEmojiImg
            key={`${idx}_${part.id}`}
            name={part.name}
            url={part.url}
            className={emojiClassName}
          />
        ) : (
          <span key={idx}>{part.value}</span>
        ),
      )}
    </>
  );
});
