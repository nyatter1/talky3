import { useMemo, useState } from 'react';
import { getTwemojiUrlCandidates, splitTextByEmojis } from '../lib/emojis';

interface TwemojiImgProps {
  emoji: string;
  className?: string;
  alt?: string;
  eager?: boolean;
}

export function TwemojiImg({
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
}

interface TwemojiTextProps {
  text: string;
  emojiClassName?: string;
}

export function TwemojiText({
  text,
  emojiClassName = 'w-[1.22em] h-[1.22em] align-[-0.22em] mx-[0.04em]',
}: TwemojiTextProps) {
  const parts = splitTextByEmojis(text);
  if (parts.length === 0) return null;

  return (
    <>
      {parts.map((part, idx) =>
        part.type === 'emoji' ? (
          <TwemojiImg key={`${idx}_${part.value}`} emoji={part.value} className={emojiClassName} />
        ) : (
          <span key={idx}>{part.value}</span>
        ),
      )}
    </>
  );
}
