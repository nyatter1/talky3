import {
  dbGet,
  dbOnValue,
  dbPush,
  dbRef,
  dbRunTransaction,
  dbSet,
} from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';

export type DuelGameType = 'connect4' | 'tictactoe' | 'rps';
export type DuelStatus = 'OPEN' | 'ACTIVE' | 'FINISHED' | 'CANCELLED';
export type RpsChoice = 'rock' | 'paper' | 'scissors';

export interface DuelRecord {
  id: string;
  serverId: string;
  channelId: string;
  gameType: DuelGameType;
  wager: number;
  creatorId: string;
  creatorName: string;
  targetOpponentId?: string | null;
  targetOpponentName?: string | null;
  opponentId: string | null;
  opponentName?: string | null;
  status: DuelStatus;
  board: string[];
  rpsPicks?: Record<string, RpsChoice>;
  rpsRound?: number;
  rpsScores?: { p1: number; p2: number };
  rpsLastReveal?: {
    p1Pick: RpsChoice;
    p2Pick: RpsChoice;
    roundWinner: '1' | '2' | 'draw';
  } | null;
  turnUserId: string | null;
  winnerId: string | 'DRAW' | null;
  winningCells?: number[];
  payoutSettled?: boolean;
  escrowCreatorPaid?: boolean;
  escrowOpponentPaid?: boolean;
  createdAt: number;
  updatedAt: number;
}

export const DUEL_GAME_LABELS: Record<DuelGameType, string> = {
  connect4: 'Connect 4',
  tictactoe: 'Tic-Tac-Toe',
  rps: 'Rock Paper Scissors',
};

export const DUEL_WAGER_OPTIONS = [0, 10, 25, 50, 100] as const;

function createInitialBoard(gameType: DuelGameType): string[] {
  if (gameType === 'connect4') return Array.from({ length: 42 }, () => '');
  if (gameType === 'tictactoe') return Array.from({ length: 9 }, () => '');
  return [];
}

function normalizeDuelBoard(raw: unknown, gameType: DuelGameType): string[] {
  const len = gameType === 'connect4' ? 42 : gameType === 'tictactoe' ? 9 : 0;
  if (len === 0) return [];
  const out = Array.from({ length: len }, () => '');
  if (Array.isArray(raw)) {
    for (let i = 0; i < Math.min(len, raw.length); i += 1) {
      if (raw[i] === '1' || raw[i] === '2') out[i] = raw[i];
    }
  } else if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && idx < len && (v === '1' || v === '2')) {
        out[idx] = v;
      }
    }
  }
  return out;
}

export function normalizeDuelRecord(raw: unknown, idFallback = ''): DuelRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<DuelRecord>;
  if (!r.creatorId || !r.gameType) return null;
  const gameType: DuelGameType =
    r.gameType === 'connect4' || r.gameType === 'tictactoe' || r.gameType === 'rps'
      ? r.gameType
      : 'tictactoe';
  return {
    id: r.id || idFallback,
    serverId: r.serverId || '',
    channelId: r.channelId || '',
    gameType,
    wager: typeof r.wager === 'number' && Number.isFinite(r.wager) ? Math.max(0, Math.floor(r.wager)) : 0,
    creatorId: r.creatorId,
    creatorName: r.creatorName || 'Player 1',
    targetOpponentId: r.targetOpponentId || null,
    targetOpponentName: r.targetOpponentName || null,
    opponentId: r.opponentId || null,
    opponentName: r.opponentName || null,
    status:
      r.status === 'ACTIVE' || r.status === 'FINISHED' || r.status === 'CANCELLED'
        ? r.status
        : 'OPEN',
    board: normalizeDuelBoard(r.board, gameType),
    rpsPicks: r.rpsPicks && typeof r.rpsPicks === 'object' ? { ...r.rpsPicks } : {},
    rpsRound: typeof r.rpsRound === 'number' ? r.rpsRound : 1,
    rpsScores: r.rpsScores ?? { p1: 0, p2: 0 },
    rpsLastReveal: r.rpsLastReveal ?? null,
    turnUserId: r.turnUserId || null,
    winnerId: r.winnerId || null,
    winningCells: Array.isArray(r.winningCells) ? r.winningCells : undefined,
    payoutSettled: Boolean(r.payoutSettled),
    escrowCreatorPaid: Boolean(r.escrowCreatorPaid),
    escrowOpponentPaid: Boolean(r.escrowOpponentPaid),
    createdAt: Number(r.createdAt) || 0,
    updatedAt: Number(r.updatedAt) || 0,
  };
}

async function adjustUserStars(
  userId: string,
  delta: number,
  actingUser?: UserProfile,
): Promise<{ ok: boolean; updatedUser?: UserProfile; error?: string }> {
  if (!userId || delta === 0) return { ok: true, updatedUser: actingUser };
  try {
    await dbGet(dbRef(`users/${userId}`)).catch(() => null);
    let insufficient = false;
    const tx = await dbRunTransaction(dbRef(`users/${userId}`), (raw) => {
      const base =
        raw && typeof raw === 'object'
          ? (raw as Partial<UserProfile>)
          : actingUser && actingUser.id === userId
            ? actingUser
            : { id: userId, stars: DEFAULT_STARTING_STARS };
      const curr =
        typeof base.stars === 'number' && Number.isFinite(base.stars)
          ? Math.max(0, Math.floor(base.stars))
          : DEFAULT_STARTING_STARS;
      if (delta < 0 && curr + delta < 0) {
        insufficient = true;
        return undefined;
      }
      return {
        ...base,
        stars: Math.max(0, curr + delta),
        updatedAt: Date.now(),
      };
    });
    if (insufficient || !tx.committed) {
      return {
        ok: false,
        error: insufficient ? 'Not enough Stars for this wager.' : 'Could not update Stars.',
      };
    }
    if (actingUser && actingUser.id === userId && tx.value && typeof tx.value === 'object') {
      const updated = normalizeUserProfile({
        ...actingUser,
        ...(tx.value as Partial<UserProfile>),
        id: userId,
      });
      syncUserProfileLocalCache(updated);
      return { ok: true, updatedUser: updated };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Star balance update failed.',
    };
  }
}

async function settleDuelPayoutIfNeeded(duel: DuelRecord): Promise<void> {
  if (duel.status !== 'FINISHED' || duel.wager <= 0 || duel.payoutSettled) return;
  const tx = await dbRunTransaction(dbRef(`duels/${duel.id}`), (raw) => {
    const curr = normalizeDuelRecord(raw, duel.id);
    if (!curr || curr.status !== 'FINISHED' || curr.payoutSettled) return undefined;
    return {
      ...curr,
      payoutSettled: true,
      updatedAt: Date.now(),
    };
  });
  if (!tx.committed) return;

  const w = duel.wager;
  if (duel.winnerId === 'DRAW') {
    if (duel.escrowCreatorPaid) await adjustUserStars(duel.creatorId, w);
    if (duel.escrowOpponentPaid && duel.opponentId) await adjustUserStars(duel.opponentId, w);
  } else if (duel.winnerId) {
    const pot =
      (duel.escrowCreatorPaid ? w : 0) + (duel.escrowOpponentPaid ? w : 0);
    if (pot > 0) {
      await adjustUserStars(duel.winnerId, pot);
    }
  }
}

export async function createDuel(params: {
  creator: UserProfile;
  serverId: string;
  channelId: string;
  gameType: DuelGameType;
  wager: number;
  targetOpponent?: UserProfile | null;
}): Promise<{ ok: boolean; duel?: DuelRecord; updatedCreator?: UserProfile; error?: string }> {
  const wager = Math.max(0, Math.floor(params.wager));
  let updatedCreator = params.creator;

  if (wager > 0) {
    const payRes = await adjustUserStars(params.creator.id, -wager, params.creator);
    if (!payRes.ok) {
      return { ok: false, error: payRes.error || 'Not enough Stars for this wager.' };
    }
    if (payRes.updatedUser) updatedCreator = payRes.updatedUser;
  }

  const duelsListRef = dbRef('duels');
  const pushed = dbPush(duelsListRef);
  const now = Date.now();
  const id = pushed.key || `duel_${now}_${Math.random().toString(36).slice(2, 7)}`;

  const duel: DuelRecord = {
    id,
    serverId: params.serverId,
    channelId: params.channelId,
    gameType: params.gameType,
    wager,
    creatorId: params.creator.id,
    creatorName: params.creator.displayName || params.creator.username,
    targetOpponentId: params.targetOpponent?.id || null,
    targetOpponentName: params.targetOpponent
      ? params.targetOpponent.displayName || params.targetOpponent.username
      : null,
    opponentId: null,
    opponentName: null,
    status: 'OPEN',
    board: createInitialBoard(params.gameType),
    rpsPicks: {},
    rpsRound: 1,
    rpsScores: { p1: 0, p2: 0 },
    rpsLastReveal: null,
    turnUserId: params.creator.id,
    winnerId: null,
    payoutSettled: false,
    escrowCreatorPaid: wager > 0,
    escrowOpponentPaid: false,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await dbSet(dbRef(`duels/${id}`), duel);
    return { ok: true, duel, updatedCreator };
  } catch (err) {
    if (wager > 0) {
      await adjustUserStars(params.creator.id, wager, params.creator);
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to create duel.',
    };
  }
}

export async function joinDuel(
  duelId: string,
  joiningUser: UserProfile,
): Promise<{ ok: boolean; updatedUser?: UserProfile; error?: string }> {
  const snap = await dbGet(dbRef(`duels/${duelId}`));
  const existing = normalizeDuelRecord(snap.val(), duelId);
  if (!existing) return { ok: false, error: 'Game not found.' };
  if (existing.status !== 'OPEN') return { ok: false, error: 'This match already started.' };
  if (existing.creatorId === joiningUser.id) {
    return { ok: false, error: 'Wait for another player to accept your challenge.' };
  }
  if (existing.targetOpponentId && existing.targetOpponentId !== joiningUser.id) {
    return {
      ok: false,
      error: `Only ${existing.targetOpponentName || 'the challenged player'} can accept this invite.`,
    };
  }

  let updatedUser = joiningUser;
  if (existing.wager > 0) {
    const payRes = await adjustUserStars(joiningUser.id, -existing.wager, joiningUser);
    if (!payRes.ok) {
      return { ok: false, error: payRes.error || 'Not enough Stars for this wager.' };
    }
    if (payRes.updatedUser) updatedUser = payRes.updatedUser;
  }

  let raceLost = false;
  const tx = await dbRunTransaction(dbRef(`duels/${duelId}`), (raw) => {
    const curr = normalizeDuelRecord(raw, duelId);
    if (!curr || curr.status !== 'OPEN' || curr.opponentId) {
      raceLost = true;
      return undefined;
    }
    return {
      ...curr,
      opponentId: joiningUser.id,
      opponentName: joiningUser.displayName || joiningUser.username,
      status: 'ACTIVE' as DuelStatus,
      escrowOpponentPaid: curr.wager > 0,
      turnUserId: curr.gameType === 'rps' ? null : curr.creatorId,
      updatedAt: Date.now(),
    };
  });

  if (raceLost || !tx.committed) {
    if (existing.wager > 0) {
      await adjustUserStars(joiningUser.id, existing.wager, joiningUser);
    }
    return { ok: false, error: 'Someone else already joined this match.' };
  }

  return { ok: true, updatedUser };
}

export async function cancelDuel(
  duelId: string,
  actingUser: UserProfile,
): Promise<{ ok: boolean; error?: string }> {
  let refundCreator = 0;
  const tx = await dbRunTransaction(dbRef(`duels/${duelId}`), (raw) => {
    const curr = normalizeDuelRecord(raw, duelId);
    if (!curr || curr.status !== 'OPEN' || curr.creatorId !== actingUser.id) {
      return undefined;
    }
    if (curr.escrowCreatorPaid && curr.wager > 0 && !curr.payoutSettled) {
      refundCreator = curr.wager;
    }
    return {
      ...curr,
      status: 'CANCELLED' as DuelStatus,
      payoutSettled: true,
      updatedAt: Date.now(),
    };
  });
  if (!tx.committed) {
    return { ok: false, error: 'Cannot cancel match right now.' };
  }
  if (refundCreator > 0) {
    await adjustUserStars(actingUser.id, refundCreator, actingUser);
  }
  return { ok: true };
}

function checkTicTacToeWinner(board: string[]): { winnerMark: '1' | '2' | 'DRAW' | null; cells?: number[] } {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winnerMark: board[a] as '1' | '2', cells: [a, b, c] };
    }
  }
  if (board.every((cell) => cell === '1' || cell === '2')) {
    return { winnerMark: 'DRAW' };
  }
  return { winnerMark: null };
}

function checkConnect4Winner(board: string[]): { winnerMark: '1' | '2' | 'DRAW' | null; cells?: number[] } {
  const ROWS = 6;
  const COLS = 7;
  const idx = (r: number, c: number) => r * COLS + c;
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const mark = board[idx(r, c)];
      if (mark !== '1' && mark !== '2') continue;
      for (const [dr, dc] of dirs) {
        const r3 = r + dr * 3;
        const c3 = c + dc * 3;
        if (r3 < 0 || r3 >= ROWS || c3 < 0 || c3 >= COLS) continue;
        const line = [
          idx(r, c),
          idx(r + dr, c + dc),
          idx(r + dr * 2, c + dc * 2),
          idx(r3, c3),
        ];
        if (line.every((pos) => board[pos] === mark)) {
          return { winnerMark: mark, cells: line };
        }
      }
    }
  }
  if (board.every((cell) => cell === '1' || cell === '2')) {
    return { winnerMark: 'DRAW' };
  }
  return { winnerMark: null };
}

function resolveRpsRound(p1: RpsChoice, p2: RpsChoice): '1' | '2' | 'draw' {
  if (p1 === p2) return 'draw';
  if (
    (p1 === 'rock' && p2 === 'scissors') ||
    (p1 === 'paper' && p2 === 'rock') ||
    (p1 === 'scissors' && p2 === 'paper')
  ) {
    return '1';
  }
  return '2';
}

export async function playDuelMove(
  duelId: string,
  actingUser: UserProfile,
  move: { cellOrCol?: number; rpsChoice?: RpsChoice },
): Promise<{ ok: boolean; error?: string }> {
  let finishedSnapshot: DuelRecord | null = null;

  const tx = await dbRunTransaction(dbRef(`duels/${duelId}`), (raw) => {
    const curr = normalizeDuelRecord(raw, duelId);
    if (!curr || curr.status !== 'ACTIVE' || !curr.opponentId) return undefined;

    const isCreator = actingUser.id === curr.creatorId;
    const isOpponent = actingUser.id === curr.opponentId;
    if (!isCreator && !isOpponent) return undefined;
    const mark: '1' | '2' = isCreator ? '1' : '2';

    if (curr.gameType === 'tictactoe') {
      if (curr.turnUserId !== actingUser.id) return undefined;
      const cell = move.cellOrCol;
      if (cell === undefined || cell < 0 || cell >= 9 || curr.board[cell]) return undefined;
      const nextBoard = [...curr.board];
      nextBoard[cell] = mark;
      const check = checkTicTacToeWinner(nextBoard);
      const nextStatus: DuelStatus = check.winnerMark ? 'FINISHED' : 'ACTIVE';
      const winnerId =
        check.winnerMark === 'DRAW'
          ? 'DRAW'
          : check.winnerMark === '1'
            ? curr.creatorId
            : check.winnerMark === '2'
              ? curr.opponentId
              : null;
      const updated: DuelRecord = {
        ...curr,
        board: nextBoard,
        status: nextStatus,
        winnerId,
        winningCells: check.cells,
        turnUserId: nextStatus === 'FINISHED' ? null : isCreator ? curr.opponentId : curr.creatorId,
        updatedAt: Date.now(),
      };
      if (nextStatus === 'FINISHED') finishedSnapshot = updated;
      return updated;
    }

    if (curr.gameType === 'connect4') {
      if (curr.turnUserId !== actingUser.id) return undefined;
      const col = move.cellOrCol;
      if (col === undefined || col < 0 || col >= 7) return undefined;
      let targetIdx = -1;
      for (let r = 5; r >= 0; r -= 1) {
        const pos = r * 7 + col;
        if (!curr.board[pos]) {
          targetIdx = pos;
          break;
        }
      }
      if (targetIdx < 0) return undefined;
      const nextBoard = [...curr.board];
      nextBoard[targetIdx] = mark;
      const check = checkConnect4Winner(nextBoard);
      const nextStatus: DuelStatus = check.winnerMark ? 'FINISHED' : 'ACTIVE';
      const winnerId =
        check.winnerMark === 'DRAW'
          ? 'DRAW'
          : check.winnerMark === '1'
            ? curr.creatorId
            : check.winnerMark === '2'
              ? curr.opponentId
              : null;
      const updated: DuelRecord = {
        ...curr,
        board: nextBoard,
        status: nextStatus,
        winnerId,
        winningCells: check.cells,
        turnUserId: nextStatus === 'FINISHED' ? null : isCreator ? curr.opponentId : curr.creatorId,
        updatedAt: Date.now(),
      };
      if (nextStatus === 'FINISHED') finishedSnapshot = updated;
      return updated;
    }

    // RPS (Best of 3: first to 2 round wins)
    const choice = move.rpsChoice;
    if (!choice) return undefined;
    const picks = { ...(curr.rpsPicks ?? {}) };
    if (picks[actingUser.id]) return undefined; // already locked in this round
    picks[actingUser.id] = choice;

    const p1Pick = picks[curr.creatorId];
    const p2Pick = picks[curr.opponentId];
    if (!p1Pick || !p2Pick) {
      return {
        ...curr,
        rpsPicks: picks,
        updatedAt: Date.now(),
      };
    }

    const roundWinner = resolveRpsRound(p1Pick, p2Pick);
    const prevScores = curr.rpsScores ?? { p1: 0, p2: 0 };
    const nextScores = {
      p1: prevScores.p1 + (roundWinner === '1' ? 1 : 0),
      p2: prevScores.p2 + (roundWinner === '2' ? 1 : 0),
    };
    const matchFinished = nextScores.p1 >= 2 || nextScores.p2 >= 2;
    const winnerId = matchFinished
      ? nextScores.p1 > nextScores.p2
        ? curr.creatorId
        : curr.opponentId
      : null;

    const updated: DuelRecord = {
      ...curr,
      rpsPicks: {},
      rpsRound: matchFinished ? curr.rpsRound ?? 1 : (curr.rpsRound ?? 1) + 1,
      rpsScores: nextScores,
      rpsLastReveal: { p1Pick, p2Pick, roundWinner },
      status: matchFinished ? 'FINISHED' : 'ACTIVE',
      winnerId,
      updatedAt: Date.now(),
    };
    if (matchFinished) finishedSnapshot = updated;
    return updated;
  });

  if (!tx.committed) {
    return { ok: false, error: 'Invalid or out-of-turn move.' };
  }

  if (finishedSnapshot) {
    await settleDuelPayoutIfNeeded(finishedSnapshot);
  }
  return { ok: true };
}

export async function forfeitDuel(
  duelId: string,
  actingUser: UserProfile,
): Promise<{ ok: boolean; error?: string }> {
  let finishedSnapshot: DuelRecord | null = null;
  const tx = await dbRunTransaction(dbRef(`duels/${duelId}`), (raw) => {
    const curr = normalizeDuelRecord(raw, duelId);
    if (!curr || curr.status !== 'ACTIVE' || !curr.opponentId) return undefined;
    if (actingUser.id !== curr.creatorId && actingUser.id !== curr.opponentId) {
      return undefined;
    }
    const winnerId = actingUser.id === curr.creatorId ? curr.opponentId : curr.creatorId;
    const updated: DuelRecord = {
      ...curr,
      status: 'FINISHED',
      winnerId,
      turnUserId: null,
      updatedAt: Date.now(),
    };
    finishedSnapshot = updated;
    return updated;
  });

  if (!tx.committed) {
    return { ok: false, error: 'Could not forfeit match.' };
  }
  if (finishedSnapshot) {
    await settleDuelPayoutIfNeeded(finishedSnapshot);
  }
  return { ok: true };
}

export function subscribeToDuel(
  duelId: string,
  onUpdate: (duel: DuelRecord | null) => void,
): () => void {
  if (!duelId) {
    onUpdate(null);
    return () => {};
  }
  return dbOnValue(dbRef(`duels/${duelId}`), (snap) => {
    if (!snap.exists()) {
      onUpdate(null);
      return;
    }
    const duel = normalizeDuelRecord(snap.val(), duelId);
    onUpdate(duel);
    if (duel && duel.status === 'FINISHED' && duel.wager > 0 && !duel.payoutSettled) {
      void settleDuelPayoutIfNeeded(duel);
    }
  });
}
