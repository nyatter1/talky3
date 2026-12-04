import { useState } from 'react';
import { Swords, X } from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import {
  DUEL_GAME_LABELS,
  DUEL_WAGER_OPTIONS,
  type DuelGameType,
} from '../lib/duels';

interface DuelChallengeModalProps {
  channelName: string;
  currentUser: UserProfile;
  members: UserProfile[];
  fixedOpponent?: UserProfile | null;
  onCancel: () => void;
  onSubmit: (params: {
    gameType: DuelGameType;
    wager: number;
    targetOpponent: UserProfile | null;
  }) => Promise<void>;
}

const GAME_OPTIONS: {
  id: DuelGameType;
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'connect4',
    title: 'Connect 4',
    subtitle: '7×6 drop grid · First to 4 in a row',
  },
  {
    id: 'tictactoe',
    title: 'Tic-Tac-Toe',
    subtitle: 'Classic 3×3 grid · Fast turn duel',
  },
  {
    id: 'rps',
    title: 'Rock Paper Scissors',
    subtitle: 'Best of 3 · Simultaneous secret picks',
  },
];

export function DuelChallengeModal({
  channelName,
  currentUser,
  members,
  fixedOpponent = null,
  onCancel,
  onSubmit,
}: DuelChallengeModalProps) {
  const [gameType, setGameType] = useState<DuelGameType>('connect4');
  const [wager, setWager] = useState<number>(0);
  const [targetId, setTargetId] = useState<string>(fixedOpponent?.id ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const userStars =
    typeof currentUser.stars === 'number' && Number.isFinite(currentUser.stars)
      ? Math.max(0, Math.floor(currentUser.stars))
      : DEFAULT_STARTING_STARS;

  const eligibleOpponents = members
    .filter((m) => m.id !== currentUser.id && !m.isBot)
    .sort((a, b) =>
      (a.displayName || a.username).localeCompare(b.displayName || b.username),
    );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (wager > userStars) {
      setError(`You only have ${userStars.toLocaleString()} Stars available.`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const targetOpponent =
        fixedOpponent ||
        eligibleOpponents.find((m) => m.id === targetId) ||
        null;
      await onSubmit({ gameType, wager, targetOpponent });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send challenge.');
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Start 1v1 game in chat"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl discord-glass-popover border border-white/15 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/[0.08] border border-white/12 flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                Challenge to a 1v1 Game
              </h2>
              <p className="text-[11px] text-white/50 truncate">
                Posting in #{channelName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">
              Choose Game
            </p>
            <div className="space-y-1.5">
              {GAME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGameType(opt.id)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    gameType === opt.id
                      ? 'bg-white/[0.12] border-white/45 text-white'
                      : 'bg-white/[0.03] border-white/10 text-white/75 hover:bg-white/[0.07]'
                  }`}
                >
                  <p className="text-xs font-bold">{opt.title}</p>
                  <p className="text-[11px] text-white/55">{opt.subtitle}</p>
                </button>
              ))}
            </div>
          </div>

          {!fixedOpponent && (
            <div className="space-y-1.5">
              <label
                htmlFor="duel-opponent-select"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/55"
              >
                Opponent
              </label>
              <select
                id="duel-opponent-select"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg discord-glass-input border text-xs text-white focus:outline-none focus:border-white/40"
              >
                <option value="" className="bg-[#121212] text-white">
                  Open Challenge (anyone can accept)
                </option>
                {eligibleOpponents.map((m) => (
                  <option
                    key={m.id}
                    value={m.id}
                    className="bg-[#121212] text-white"
                  >
                    @{m.username} ({m.displayName || m.username})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold uppercase tracking-wider text-white/55">
                Star Wager
              </span>
              <span className="text-amber-200 font-semibold tabular-nums">
                Balance: {userStars.toLocaleString()} ⭐
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {DUEL_WAGER_OPTIONS.map((amt) => {
                const disabled = amt > userStars;
                const active = wager === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={disabled}
                    onClick={() => setWager(amt)}
                    className={`h-8 rounded-lg border text-xs font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-amber-400 text-black border-amber-300'
                        : 'bg-white/[0.04] hover:bg-white/[0.1] text-white/80 border-white/12'
                    }`}
                  >
                    {amt === 0 ? 'Free' : `${amt} ⭐`}
                  </button>
                );
              })}
            </div>
            {wager > 0 && (
              <p className="text-[11px] text-white/50">
                Both players put up {wager} Stars. Winner takes {(wager * 2).toLocaleString()} Stars!
              </p>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-300">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 px-3 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Posting...'
                : `Post ${DUEL_GAME_LABELS[gameType]} Invite`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
