import type { TargetAndTransition, Transition } from 'motion/react';

export type ProfileAnimationCategory =
  | 'Classic'
  | 'Bounce & Spring'
  | 'Slide & Glide'
  | '3D & Flip'
  | 'Dramatic';

export interface ProfileAnimationPreset {
  id: string;
  name: string;
  category: ProfileAnimationCategory;
  description: string;
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
  transition: Transition;
}

export const DEFAULT_PROFILE_ANIMATION: Pick<
  ProfileAnimationPreset,
  'initial' | 'animate' | 'exit' | 'transition'
> = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.96 },
  transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
};

export const PROFILE_ANIMATIONS: ProfileAnimationPreset[] = [
  {
    id: 'fade-in',
    name: 'Fade In',
    category: 'Classic',
    description: 'Smooth, effortless opacity dissolve into view.',
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.28, ease: 'easeOut' },
  },
  {
    id: 'scale-pop',
    name: 'Scale Pop',
    category: 'Classic',
    description: 'Crisp macOS-style zoom from compact scale to full size.',
    initial: { opacity: 0, scale: 0.84 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.9 },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'soft-bloom',
    name: 'Soft Bloom',
    category: 'Classic',
    description: 'Emerges out of a frosted blur haze into crystal clarity.',
    initial: { opacity: 0, scale: 0.94, filter: 'blur(14px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 0.96, filter: 'blur(10px)' },
    transition: { duration: 0.34, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'micro-zoom',
    name: 'Micro Zoom',
    category: 'Classic',
    description: 'Subtle, refined 96% to 100% editorial reveal.',
    initial: { opacity: 0, scale: 0.96, y: 6 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.97, y: 4 },
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'bounce-pop',
    name: 'Bounce Pop',
    category: 'Bounce & Spring',
    description: 'Playful spring overshoot that bounces cheerfully into place.',
    initial: { opacity: 0, scale: 0.65 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.8 },
    transition: { type: 'spring', stiffness: 420, damping: 16, mass: 0.85 },
  },
  {
    id: 'elastic-drop',
    name: 'Elastic Drop',
    category: 'Bounce & Spring',
    description: 'Drops in from above with an energetic rubbery rebound.',
    initial: { opacity: 0, y: -56, scale: 0.94 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -28, scale: 0.96 },
    transition: { type: 'spring', stiffness: 360, damping: 15, mass: 0.9 },
  },
  {
    id: 'squash-stretch',
    name: 'Squash & Stretch',
    category: 'Bounce & Spring',
    description: 'Cartoon-inspired vertical squash snapping upright.',
    initial: { opacity: 0, scaleX: 1.24, scaleY: 0.7, y: 20 },
    animate: { opacity: 1, scaleX: 1, scaleY: 1, y: 0 },
    exit: { opacity: 0, scaleX: 1.1, scaleY: 0.85 },
    transition: { type: 'spring', stiffness: 460, damping: 17 },
  },
  {
    id: 'jelly-wobble',
    name: 'Jelly Wobble',
    category: 'Bounce & Spring',
    description: 'Tilts at an angle and wobbles like jelly as it settles.',
    initial: { opacity: 0, scale: 0.78, rotate: -9 },
    animate: { opacity: 1, scale: 1, rotate: 0 },
    exit: { opacity: 0, scale: 0.86, rotate: 5 },
    transition: { type: 'spring', stiffness: 380, damping: 13 },
  },
  {
    id: 'slide-up',
    name: 'Slide Up',
    category: 'Slide & Glide',
    description: 'Rises cleanly from below into center focus.',
    initial: { opacity: 0, y: 48 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 32 },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'slide-down',
    name: 'Slide Down',
    category: 'Slide & Glide',
    description: 'Glides smoothly downward from the top.',
    initial: { opacity: 0, y: -48 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -32 },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'slide-from-left',
    name: 'Slide From Left',
    category: 'Slide & Glide',
    description: 'Sweeps gracefully across from the left edge.',
    initial: { opacity: 0, x: -56 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -36 },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'slide-from-right',
    name: 'Slide From Right',
    category: 'Slide & Glide',
    description: 'Sweeps gracefully across from the right edge.',
    initial: { opacity: 0, x: 56 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 36 },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'diagonal-swoop',
    name: 'Diagonal Swoop',
    category: 'Slide & Glide',
    description: 'Swoops diagonally from the lower corner with a slight tilt.',
    initial: { opacity: 0, x: -42, y: 42, rotate: -4, scale: 0.92 },
    animate: { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 },
    exit: { opacity: 0, x: 24, y: 24, scale: 0.94 },
    transition: { type: 'spring', stiffness: 320, damping: 24 },
  },
  {
    id: 'flip-card',
    name: '3D Card Flip',
    category: '3D & Flip',
    description: 'Rotates across the Y-axis like flipping a collector card.',
    initial: { opacity: 0, rotateY: 82, scale: 0.92, transformPerspective: 1100 },
    animate: { opacity: 1, rotateY: 0, scale: 1, transformPerspective: 1100 },
    exit: { opacity: 0, rotateY: -60, scale: 0.92, transformPerspective: 1100 },
    transition: { type: 'spring', stiffness: 280, damping: 22 },
  },
  {
    id: 'tilt-rise',
    name: '3D Tilt Rise',
    category: '3D & Flip',
    description: 'Pitches forward on the X-axis as it lifts into view.',
    initial: { opacity: 0, rotateX: 40, y: 36, scale: 0.92, transformPerspective: 1100 },
    animate: { opacity: 1, rotateX: 0, y: 0, scale: 1, transformPerspective: 1100 },
    exit: { opacity: 0, rotateX: -25, y: 20, scale: 0.94, transformPerspective: 1100 },
    transition: { type: 'spring', stiffness: 300, damping: 24 },
  },
  {
    id: 'spin-reveal',
    name: 'Spin Reveal',
    category: '3D & Flip',
    description: 'Spirals smoothly from a tilted quarter-turn with zoom.',
    initial: { opacity: 0, scale: 0.72, rotate: -24 },
    animate: { opacity: 1, scale: 1, rotate: 0 },
    exit: { opacity: 0, scale: 0.8, rotate: 16 },
    transition: { type: 'spring', stiffness: 310, damping: 22 },
  },
  {
    id: 'whirl-pop',
    name: 'Whirl Pop',
    category: '3D & Flip',
    description: 'Full 360-degree playful spin while scaling up to full size.',
    initial: { opacity: 0, scale: 0.52, rotate: -180 },
    animate: { opacity: 1, scale: 1, rotate: 0 },
    exit: { opacity: 0, scale: 0.7, rotate: 90 },
    transition: { type: 'spring', stiffness: 260, damping: 20 },
  },
  {
    id: 'dramatic-zoom',
    name: 'Dramatic Zoom',
    category: 'Dramatic',
    description: 'Drops in from oversized scale and locks sharply into focus.',
    initial: { opacity: 0, scale: 1.24, filter: 'blur(6px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 1.12, filter: 'blur(4px)' },
    transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'curtain-unfold',
    name: 'Curtain Unfold',
    category: 'Dramatic',
    description: 'Unfolds vertically from a slim center beam.',
    initial: { opacity: 0, scaleY: 0.14, scaleX: 0.94 },
    animate: { opacity: 1, scaleY: 1, scaleX: 1 },
    exit: { opacity: 0, scaleY: 0.2, scaleX: 0.95 },
    transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
  },
  {
    id: 'glitch-snap',
    name: 'Cyber Snap',
    category: 'Dramatic',
    description: 'High-energy skewed entrance that snaps crisply onto the grid.',
    initial: { opacity: 0, skewX: 14, x: -24, scale: 0.92 },
    animate: { opacity: 1, skewX: 0, x: 0, scale: 1 },
    exit: { opacity: 0, skewX: -10, x: 18, scale: 0.94 },
    transition: { type: 'spring', stiffness: 520, damping: 22 },
  },
];

export const PROFILE_ANIMATION_CATEGORIES: Array<'all' | ProfileAnimationCategory> = [
  'all',
  'Classic',
  'Bounce & Spring',
  'Slide & Glide',
  '3D & Flip',
  'Dramatic',
];

export function getProfileAnimationById(
  animationId: string | null | undefined,
): ProfileAnimationPreset | null {
  if (!animationId) return null;
  return PROFILE_ANIMATIONS.find((a) => a.id === animationId) ?? null;
}
