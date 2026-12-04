import { useEffect, useState } from 'react';
import { Swords, Trophy } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  DUEL_GAME_LABELS,
  cancelDuel,
  forfeitDuel,
  joinDuel,
  playDuelMove,
  subscribeToDuel,
  type DuelRecord,
  type RpsChoice,
} from '../lib/duels';

interface ChatDuelCardProps {
  duelId: string;
  currentUser: UserProfile;
}

const RPS_META: Record<RpsChoice, { label: string; emoji: string }> = {
  rock: { label: 'Rock', emoji: '🪨' },
  paper: { label: 'Paper', emoji: '📄' },
  scissors: { label: 'Scissors', emoji: '✂️' },
};

export function ChatDuelCard({ duelId, currentUser }: ChatDuelCardProps) {
  const [duel, setDuel] = useState<DuelRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return subscribeToDuel(duelId, setDuel);
  }, [duelId]);

  if (!duel) {
    return (
      <div className="mt-1.5 max-w-sm rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white/55">
        Loading 1v1 game...
      </div>
    );
  }

  const isCreator = currentUser.id === duel.creatorId;
  const isOpponent = currentUser.id === duel.opponentId;
  const isParticipant = isCreator || isOpponent;
  const isMyTurn = duel.status === 'ACTIVE' && duel.turnUserId === currentUser.id;

  const canJoin =
    duel.status === 'OPEN' &&
    !isCreator &&
    (!duel.targetOpponentId || duel.targetOpponentId === currentUser.id);

  async function runAction(fn: () => Promise<{ ok: boolean; error?: string }>) {
    if (busy) return;
    setBusy(true);
    setError('');
    const res = await fn();
    setBusy(false);
    if (!res.ok && res.error) setError(res.error);
  }

  const winnerName =
    duel.winnerId === 'DRAW'
      ? 'Draw'
      : duel.winnerId === duel.creatorId
        ? duel.creatorName
        : duel.winnerId === duel.opponentId
          ? duel.opponentName || 'Opponent'
          : null;

  return (
    <div className="mt-2 w-full max-w-[360px] rounded-2xl border border-white/15 bg-black/50 p-3.5 space-y-3 shadow-lg">
      {/* Card Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/12 flex items-center justify-center shrink-0">
            <Swords className="w-3.5 h-3.5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {DUEL_GAME_LABELS[duel.gameType]}
            </p>
            <p className="text-[11px] text-white/55 truncate">
              {duel.creatorName}
              {duel.opponentName
                ? ` vs ${duel.opponentName}`
                : duel.targetOpponentName
                  ? ` challenged ${duel.targetOpponentName}`
                  : ' · Open challenge'}
            </p>
          </div>
        </div>

        {duel.wager > 0 && (
          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
            {duel.status === 'FINISHED' && duel.winnerId !== 'DRAW'
              ? `${(duel.wager * 2).toLocaleString()} ⭐ pot`
              : `${duel.wager} ⭐ wager`}
          </span>
        )}
      </div>

      {/* OPEN STATE */}
      {duel.status === 'OPEN' && (
        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex items-center justify-between gap-2">
          <span className="text-xs text-white/70">
            {isCreator
              ? 'Waiting for opponent...'
              : duel.targetOpponentId && duel.targetOpponentId !== currentUser.id
                ? `Waiting for ${duel.targetOpponentName || 'challenged player'}`
                : duel.wager > 0
                  ? `Accept for ${duel.wager} ⭐`
                  : 'Ready to play'}
          </span>

          {canJoin && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(() => joinDuel(duel.id, currentUser))}
              className="h-8 px-3 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
            >
              {busy ? 'Joining...' : 'Accept'}
            </button>
          )}

          {isCreator && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(() => cancelDuel(duel.id, currentUser))}
              className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-rose-500/20 border border-white/12 text-xs font-medium text-white/75 hover:text-rose-200 disabled:opacity-50 cursor-pointer shrink-0"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {duel.status === 'CANCELLED' && (
        <div className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 text-xs text-white/45">
          Challenge cancelled{duel.wager > 0 ? ' · Wager refunded' : ''}.
        </div>
      )}

      {/* GAME BOARDS (ACTIVE OR FINISHED) */}
      {(duel.status === 'ACTIVE' || duel.status === 'FINISHED') && (
        <>
          {duel.gameType === 'tictactoe' && (
            <div className="grid grid-cols-3 gap-1.5 max-w-[216px] mx-auto">
              {duel.board.map((cell, idx) => {
                const isWin = duel.winningCells?.includes(idx);
                const playable = duel.status === 'ACTIVE' && isMyTurn && !cell;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!playable || busy}
                    onClick={() =>
                      runAction(() => playDuelMove(duel.id, currentUser, { cellOrCol: idx }))
                    }
                    className={`aspect-square rounded-xl border text-2xl font-black flex items-center justify-center transition-colors ${
                      isWin
                        ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                        : playable
                          ? 'bg-white/[0.06] hover:bg-white/[0.14] border-white/15 cursor-pointer'
                          : 'bg-white/[0.03] border-white/10 cursor-default'
                    }`}
                  >
                    {cell === '1' ? (
                      <span className="text-sky-300">X</span>
                    ) : cell === '2' ? (
                      <span className="text-rose-300">O</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {duel.gameType === 'connect4' && (
            <div className="rounded-xl bg-blue-950/60 border border-blue-400/25 p-2 space-y-1.5">
              {duel.status === 'ACTIVE' && isMyTurn && (
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 7 }, (_, col) => {
                    const colFull = Boolean(duel.board[col]);
                    return (
                      <button
                        key={col}
                        type="button"
                        disabled={colFull || busy}
                        onClick={() =>
                          runAction(() => playDuelMove(duel.id, currentUser, { cellOrCol: col }))
                        }
                        aria-label={`Drop piece in column ${col + 1}`}
                        className="h-6 rounded-md bg-white/[0.1] hover:bg-white/[0.22] disabled:opacity-25 text-[10px] font-bold text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        ↓
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-7 gap-1">
                {duel.board.map((cell, idx) => {
                  const col = idx % 7;
                  const isWin = duel.winningCells?.includes(idx);
                  const playable = duel.status === 'ACTIVE' && isMyTurn && !duel.board[col];
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!playable || busy}
                      onClick={() =>
                        runAction(() => playDuelMove(duel.id, currentUser, { cellOrCol: col }))
                      }
                      aria-label={`Column ${col + 1}`}
                      className={`aspect-square rounded-full border transition-transform ${
                        cell === '1'
                          ? 'bg-rose-500 border-rose-300 shadow-[inset_0_-2px_4px_rgba(0,0,0,0.4)]'
                          : cell === '2'
                            ? 'bg-amber-400 border-amber-200 shadow-[inset_0_-2px_4px_rgba(0,0,0,0.35)]'
                            : 'bg-black/65 border-white/10'
                      } ${isWin ? 'ring-2 ring-white scale-105' : ''} ${
                        playable ? 'cursor-pointer hover:border-white/40' : 'cursor-default'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {duel.gameType === 'rps' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs bg-white/[0.04] rounded-lg px-3 py-1.5 border border-white/10 tabular-nums">
                <span className="font-semibold text-white/85 truncate">
                  {duel.creatorName}: {duel.rpsScores?.p1 ?? 0}
                </span>
                <span className="text-white/40 text-[11px]">
                  {duel.status === 'FINISHED' ? 'Final' : `Round ${duel.rpsRound ?? 1} · FT2`}
                </span>
                <span className="font-semibold text-white/85 truncate">
                  {duel.opponentName}: {duel.rpsScores?.p2 ?? 0}
                </span>
              </div>

              {duel.rpsLastReveal && (
                <div className="rounded-lg bg-white/[0.03] border border-white/10 px-3 py-1.5 flex items-center justify-between text-xs">
                  <span>
                    {RPS_META[duel.rpsLastReveal.p1Pick]?.emoji}{' '}
                    <span className="text-white/50">vs</span>{' '}
                    {RPS_META[duel.rpsLastReveal.p2Pick]?.emoji}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-200">
                    {duel.rpsLastReveal.roundWinner === 'draw'
                      ? 'Tie round'
                      : duel.rpsLastReveal.roundWinner === '1'
                        ? `${duel.creatorName} won round`
                        : `${duel.opponentName} won round`}
                  </span>
                </div>
              )}

              {duel.status === 'ACTIVE' && isParticipant && (
                duel.rpsPicks?.[currentUser.id] ? (
                  <p className="text-center text-xs text-white/65 py-1">
                    Locked in {RPS_META[duel.rpsPicks[currentUser.id]].emoji} — waiting for opponent...
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['rock', 'paper', 'scissors'] as RpsChoice[]).map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(() => playDuelMove(duel.id, currentUser, { rpsChoice: choice }))
                        }
                        className="h-10 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <span>{RPS_META[choice].emoji}</span>
                        <span>{RPS_META[choice].label}</span>
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {/* Status Footer */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            {duel.status === 'FINISHED' ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {duel.winnerId === 'DRAW'
                    ? 'Match ended in a draw'
                    : `${winnerName} won!`}
                </span>
              </span>
            ) : duel.gameType === 'rps' ? (
              <span className="text-white/60">
                {isParticipant ? 'Pick your move secretly' : 'Match in progress'}
              </span>
            ) : (
              <span className={isMyTurn ? 'text-emerald-300 font-semibold' : 'text-white/60'}>
                {isMyTurn
                  ? 'Your turn!'
                  : `${
                      duel.turnUserId === duel.creatorId
                        ? duel.creatorName
                        : duel.opponentName || 'Opponent'
                    }'s turn`}
              </span>
            )}

            {duel.status === 'ACTIVE' && isParticipant && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(() => forfeitDuel(duel.id, currentUser))}
                className="text-white/45 hover:text-rose-300 transition-colors cursor-pointer"
              >
                Forfeit
              </button>
            )}
          </div>
        </>
      )}

      {error && <p className="text-[11px] text-rose-300">{error}</p>}
    </div>
  );
}
