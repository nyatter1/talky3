import { useCallback, useEffect, useRef, useState } from 'react';
import type { UserProfile } from '../lib/storage';
import {
  CHEAT_TOKEN_DEV_EMAIL,
  CHEAT_TOKEN_SECRET_WORD,
  grantCheatToken,
  rollCheatTokenChance,
  type MinigameId,
} from '../lib/minigames';

export interface CheatTokenOverlayState {
  open: boolean;
  totalTokens: number;
}

export function useCheatTokenUnlock({
  user,
  activeGame,
  keyboardActive,
  onUserUpdated,
}: {
  user: UserProfile;
  activeGame: MinigameId;
  keyboardActive: boolean;
  onUserUpdated: (updated: UserProfile) => void;
}) {
  const [overlayState, setOverlayState] = useState<CheatTokenOverlayState>({
    open: false,
    totalTokens: user.cheatTokens ?? 0,
  });

  const userRef = useRef(user);
  userRef.current = user;
  const activeGameRef = useRef(activeGame);
  activeGameRef.current = activeGame;
  const onUserUpdatedRef = useRef(onUserUpdated);
  onUserUpdatedRef.current = onUserUpdated;
  const isPlayingCinematicRef = useRef(false);
  isPlayingCinematicRef.current = overlayState.open;
  const grantingRef = useRef(false);
  const keyBufferRef = useRef('');

  const triggerCheatTokenCinematic = useCallback((totalTokens: number) => {
    setOverlayState({
      open: true,
      totalTokens: Math.max(1, totalTokens),
    });
  }, []);

  const closeCheatTokenCinematic = useCallback(() => {
    setOverlayState((prev) => ({ ...prev, open: false }));
  }, []);

  // Grant token & trigger animation (used by developer shortcut and early-death roll)
  const awardAndTriggerCheatToken = useCallback(
    async (source: 'drop' | 'developer_code', gameOverride?: MinigameId) => {
      if (grantingRef.current || isPlayingCinematicRef.current) return;
      grantingRef.current = true;
      try {
        const res = await grantCheatToken(
          userRef.current,
          source,
          gameOverride ?? activeGameRef.current,
        );
        if (res.ok && res.user) {
          onUserUpdatedRef.current(res.user);
          triggerCheatTokenCinematic(res.cheatTokens);
        }
      } finally {
        grantingRef.current = false;
      }
    },
    [triggerCheatTokenCinematic],
  );

  // Used for runs/deaths that don't invoke recordMinigameRun (e.g. <4% deaths in Geometry Dash)
  const rollEarlyRoundDeath = useCallback(() => {
    if (isPlayingCinematicRef.current || grantingRef.current) return;
    if (rollCheatTokenChance()) {
      void awardAndTriggerCheatToken('drop');
    }
  }, [awardAndTriggerCheatToken]);

  // Secret sequence for developer@gmail.com: type "developer" in order in any minigame
  useEffect(() => {
    if (!keyboardActive) {
      keyBufferRef.current = '';
      return;
    }

    const isDeveloperAccount =
      (userRef.current.email || '').trim().toLowerCase() ===
      CHEAT_TOKEN_DEV_EMAIL;
    if (!isDeveloperAccount) {
      keyBufferRef.current = '';
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isPlayingCinematicRef.current || grantingRef.current) return;
      if (e.key.length !== 1 || !/^[a-z]$/i.test(e.key)) return;

      const next = (keyBufferRef.current + e.key.toLowerCase()).slice(
        -CHEAT_TOKEN_SECRET_WORD.length,
      );
      keyBufferRef.current = next;

      if (next === CHEAT_TOKEN_SECRET_WORD) {
        keyBufferRef.current = '';
        void awardAndTriggerCheatToken('developer_code');
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [awardAndTriggerCheatToken, keyboardActive, user.email]);

  return {
    overlayState,
    triggerCheatTokenCinematic,
    closeCheatTokenCinematic,
    rollEarlyRoundDeath,
  };
}
