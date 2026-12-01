import { useState } from 'react';
import { getTwemojiUrl, splitTextByEmojis } from '../lib/emojis';

interface TwemojiImgProps {
  emoji: string;
  className?: string;
  alt?: string;
}

export function TwemojiImg({
  emoji,
  className = 'w-5 h-5',
  alt,
}: TwemojiImgProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !emoji) {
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
      src={getTwemojiUrl(emoji)}
      alt={alt || emoji}
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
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
          <TwemojiImg key={idx} emoji={part.value} className={emojiClassName} />
        ) : (
          <span key={idx}>{part.value}</span>
        ),
      )}
    </>
  );
}
