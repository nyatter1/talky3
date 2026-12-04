import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { RecordMinigameRunResult } from '../lib/minigames';

type GamePhase = 'TITLE_MENU' | 'READY' | 'PLAYING' | 'PAUSED' | 'DYING' | 'LEVEL_CLEAR' | 'GAME_OVER';
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type GhostMode = 'SCATTER' | 'CHASE' | 'FRIGHTENED' | 'EATEN' | 'HOUSE';
type GhostName = 'blinky' | 'pinky' | 'inky' | 'clyde';

interface PacManGameProps {
  bestScore: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
  ) => Promise<RecordMinigameRunResult | null>;
}

// Authentic 28x31 Pac-Man Maze Layout
// '#' = wall, '.' = pellet, 'o' = power pellet, '-' = ghost gate, ' ' = empty, 'G' = ghost house interior, 'T' = tunnel
const RAW_MAZE: string[] = [
  '############################',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#o####.#####.##.#####.####o#',
  '#.####.#####.##.#####.####.#',
  '#..........................#',
  '#.####.##.########.##.####.#',
  '#.####.##.########.##.####.#',
  '#......##....##....##......#',
  '######.##### ## #####.######',
  '     #.##### ## #####.#     ',
  '     #.##          ##.#     ',
  '     #.## ###--### ##.#     ',
  '######.## #GGGGGG# ##.######',
  'T     .   #GGGGGG#   .     T',
  '######.## #GGGGGG# ##.######',
  '     #.## ######## ##.#     ',
  '     #.##          ##.#     ',
  '     #.## ######## ##.#     ',
  '######.## ######## ##.######',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#.####.#####.##.#####.####.#',
  '#o..##.......  .......##..o#',
  '###.##.##.########.##.##.###',
  '###.##.##.########.##.##.###',
  '#......##....##....##......#',
  '#.##########.##.##########.#',
  '#.##########.##.##########.#',
  '#..........................#',
  '############################',
];

const COLS = 28;
const ROWS = 31;
const TILE = 16;
const CANVAS_W = COLS * TILE; // 448
const CANVAS_H = ROWS * TILE; // 496

const DIR_VEC: Record<Dir, { dx: number; dy: number }> = {
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
  LEFT: { dx: -1, dy: 0 },
  RIGHT: { dx: 1, dy: 0 },
};

const OPPOSITE_DIR: Record<Dir, Dir> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

const GHOST_COLORS: Record<GhostName, string> = {
  blinky: '#FF0000',
  pinky: '#FFB8FF',
  inky: '#00FFFF',
  clyde: '#FFB852',
};

const SCATTER_TARGETS: Record<GhostName, { x: number; y: number }> = {
  blinky: { x: 25, y: -3 },
  pinky: { x: 2, y: -3 },
  inky: { x: 27, y: 34 },
  clyde: { x: 0, y: 34 },
};

// Authentic arcade forbidden upward-turn tiles above ghost house & below Pac-Man spawn
const NO_UP_TILES = new Set(['12,11', '15,11', '12,23', '15,23']);

const AUDIO_PATHS = {
  opening: '/games/pacman/audio/opening_song.mp3',
  chomp: '/games/pacman/audio/eating.short.mp3',
  pill: '/games/pacman/audio/eatpill.mp3',
  eatGhost: '/games/pacman/audio/eatghost.mp3',
  die: '/games/pacman/audio/die.mp3',
  extraLife: '/games/pacman/audio/extra_lives.mp3',
  intermission: '/games/pacman/audio/intermission.mp3',
};

interface GhostState {
  name: GhostName;
  x: number; // pixel center X
  y: number; // pixel center Y
  dir: Dir;
  mode: GhostMode;
  homeDelayTicks: number;
  houseBobDir: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

function makeRunId(): string {
  return `pm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function isWallTile(grid: string[][], col: number, row: number): boolean {
  if (row < 0 || row >= ROWS) return true;
  if (col < 0 || col >= COLS) {
    // Allow warp tunnel on row 14
    return row !== 14;
  }
  const ch = grid[row][col];
  return ch === '#';
}

function canGhostEnterTile(
  grid: string[][],
  col: number,
  row: number,
  canCrossGate: boolean,
): boolean {
  if (row < 0 || row >= ROWS) return false;
  if (col < 0 || col >= COLS) {
    return row === 14;
  }
  const ch = grid[row][col];
  if (ch === '#') return false;
  if (ch === '-') return canCrossGate;
  return true;
}

function canPacManEnterTile(grid: string[][], col: number, row: number): boolean {
  if (row < 0 || row >= ROWS) return false;
  if (col < 0 || col >= COLS) {
    return row === 14;
  }
  const ch = grid[row][col];
  return ch !== '#' && ch !== '-';
}

function tileCenterPx(col: number, row: number): { x: number; y: number } {
  return {
    x: col * TILE + TILE / 2,
    y: row * TILE + TILE / 2,
  };
}

function createMazeState(): { grid: string[][]; totalDots: number } {
  const grid = RAW_MAZE.map((r) => r.split(''));
  let totalDots = 0;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (grid[r][c] === '.' || grid[r][c] === 'o') {
        totalDots += 1;
      }
    }
  }
  return { grid, totalDots };
}

function createInitialGhosts(level: number): GhostState[] {
  const speedScale = Math.max(0.45, 1 - (level - 1) * 0.14);
  return [
    {
      name: 'blinky',
      x: 14 * TILE,
      y: 11 * TILE + TILE / 2,
      dir: 'LEFT',
      mode: 'SCATTER',
      homeDelayTicks: 0,
      houseBobDir: 1,
    },
    {
      name: 'pinky',
      x: 14 * TILE,
      y: 14 * TILE + TILE / 2,
      dir: 'DOWN',
      mode: 'HOUSE',
      homeDelayTicks: Math.round(35 * speedScale),
      houseBobDir: 1,
    },
    {
      name: 'inky',
      x: 12 * TILE,
      y: 14 * TILE + TILE / 2,
      dir: 'UP',
      mode: 'HOUSE',
      homeDelayTicks: Math.round(160 * speedScale),
      houseBobDir: -1,
    },
    {
      name: 'clyde',
      x: 16 * TILE,
      y: 14 * TILE + TILE / 2,
      dir: 'UP',
      mode: 'HOUSE',
      homeDelayTicks: Math.round(300 * speedScale),
      houseBobDir: 1,
    },
  ];
}

function getFruitSpec(level: number): {
  name: string;
  points: number;
  color: string;
} {
  if (level === 1) return { name: 'cherry', points: 100, color: '#ef4444' };
  if (level === 2) return { name: 'strawberry', points: 300, color: '#fb7185' };
  if (level <= 4) return { name: 'orange', points: 500, color: '#f97316' };
  if (level <= 6) return { name: 'apple', points: 700, color: '#dc2626' };
  return { name: 'melon', points: 1000, color: '#22c55e' };
}

export function PacManGame({
  bestScore,
  muted,
  onRunComplete,
}: PacManGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const mutedRef = useRef(muted);
  const onRunCompleteRef = useRef(onRunComplete);
  mutedRef.current = muted;
  onRunCompleteRef.current = onRunComplete;

  const lastChompAtRef = useRef(0);

  const setPhaseSync = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const playSound = useCallback((key: keyof typeof AUDIO_PATHS, vol = 0.55) => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      if (key === 'chomp') {
        const now = performance.now();
        if (now - lastChompAtRef.current < 135) return;
        lastChompAtRef.current = now;
      }
      const audio = new Audio(AUDIO_PATHS[key]);
      audio.volume = vol;
      void audio.play().catch(() => {});
    } catch {
      // Ignore audio errors
    }
  }, []);

  const initialBoard = createMazeState();
  const simRef = useRef({
    grid: initialBoard.grid,
    dotsRemaining: initialBoard.totalDots,
    totalDots: initialBoard.totalDots,
    pacX: 14 * TILE,
    pacY: 23 * TILE + TILE / 2,
    pacDir: 'LEFT' as Dir,
    pacNextDir: 'LEFT' as Dir,
    mouthAngle: 0.2,
    mouthOpening: true,
    pacFreezeTicks: 0,
    ghosts: createInitialGhosts(1),
    globalMode: 'SCATTER' as 'SCATTER' | 'CHASE',
    modeTicks: 0,
    waveIndex: 0,
    frightenedTicks: 0,
    ghostCombo: 0,
    score: 0,
    lives: 3,
    level: 1,
    extraLifeAwarded: false,
    fruitTicks: 0,
    fruitSpawned70: false,
    fruitSpawned170: false,
    stateTicks: 0,
    flashTicks: 0,
    popups: [] as FloatingPopup[],
    runId: makeRunId(),
    reportedGameOver: false,
  });

  const finishRun = useCallback((finalScore: number, runId: string) => {
    setSavingReward(true);
    void onRunCompleteRef
      .current(finalScore, runId)
      .then((res) => {
        if (res) setLastResult(res);
      })
      .finally(() => {
        setSavingReward(false);
      });
  }, []);

  const resetActorsForLife = useCallback((lvl: number) => {
    const sim = simRef.current;
    sim.pacX = 14 * TILE;
    sim.pacY = 23 * TILE + TILE / 2;
    sim.pacDir = 'LEFT';
    sim.pacNextDir = 'LEFT';
    sim.mouthAngle = 0.2;
    sim.pacFreezeTicks = 0;
    sim.ghosts = createInitialGhosts(lvl);
    sim.globalMode = 'SCATTER';
    sim.modeTicks = 0;
    sim.waveIndex = 0;
    sim.frightenedTicks = 0;
    sim.ghostCombo = 0;
    sim.fruitTicks = 0;
    sim.stateTicks = 75;
  }, []);

  const startNewGame = useCallback(() => {
    const board = createMazeState();
    simRef.current = {
      grid: board.grid,
      dotsRemaining: board.totalDots,
      totalDots: board.totalDots,
      pacX: 14 * TILE,
      pacY: 23 * TILE + TILE / 2,
      pacDir: 'LEFT',
      pacNextDir: 'LEFT',
      mouthAngle: 0.2,
      mouthOpening: true,
      pacFreezeTicks: 0,
      ghosts: createInitialGhosts(1),
      globalMode: 'SCATTER',
      modeTicks: 0,
      waveIndex: 0,
      frightenedTicks: 0,
      ghostCombo: 0,
      score: 0,
      lives: 3,
      level: 1,
      extraLifeAwarded: false,
      fruitTicks: 0,
      fruitSpawned70: false,
      fruitSpawned170: false,
      stateTicks: 115,
      flashTicks: 0,
      popups: [],
      runId: makeRunId(),
      reportedGameOver: false,
    };
    setScore(0);
    setLives(3);
    setLevel(1);
    setLastResult(null);
    setSavingReward(false);
    setPhaseSync('READY');
    playSound('opening', 0.48);
  }, [playSound, setPhaseSync]);

  const queueDirection = useCallback(
    (dir: Dir) => {
      if (phaseRef.current === 'TITLE_MENU') {
        startNewGame();
        simRef.current.pacNextDir = dir;
        return;
      }
      if (phaseRef.current === 'PLAYING' || phaseRef.current === 'READY') {
        simRef.current.pacNextDir = dir;
      }
    },
    [startNewGame],
  );

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      setPhaseSync('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setPhaseSync('PLAYING');
    }
  }, [setPhaseSync]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        queueDirection('UP');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        queueDirection('DOWN');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        queueDirection('LEFT');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        queueDirection('RIGHT');
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (
          phaseRef.current === 'TITLE_MENU' ||
          phaseRef.current === 'GAME_OVER'
        ) {
          startNewGame();
        } else {
          togglePause();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, startNewGame, togglePause]);

  // Fixed-step 60fps simulation + authentic Pac-Man Canvas renderer
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const STEP_MS = 1000 / 60;

    const addPoints = (pts: number) => {
      const sim = simRef.current;
      sim.score += pts;
      setScore(sim.score);
      if (!sim.extraLifeAwarded && sim.score >= 10000) {
        sim.extraLifeAwarded = true;
        sim.lives += 1;
        setLives(sim.lives);
        playSound('extraLife', 0.6);
      }
    };

    const getGhostTarget = (ghost: GhostState): { x: number; y: number } => {
      const sim = simRef.current;
      const pacCol = Math.floor(sim.pacX / TILE);
      const pacRow = Math.floor(sim.pacY / TILE);
      const pacVec = DIR_VEC[sim.pacDir];

      if (ghost.mode === 'EATEN') {
        return { x: 13.5, y: 11.5 };
      }
      if (ghost.mode === 'SCATTER') {
        return SCATTER_TARGETS[ghost.name];
      }

      if (ghost.name === 'blinky') {
        return { x: pacCol, y: pacRow };
      }
      if (ghost.name === 'pinky') {
        return {
          x: pacCol + pacVec.dx * 4,
          y: pacRow + pacVec.dy * 4,
        };
      }
      if (ghost.name === 'inky') {
        const blinky = sim.ghosts[0];
        const bCol = Math.floor(blinky.x / TILE);
        const bRow = Math.floor(blinky.y / TILE);
        const pivotX = pacCol + pacVec.dx * 2;
        const pivotY = pacRow + pacVec.dy * 2;
        return {
          x: pivotX + (pivotX - bCol),
          y: pivotY + (pivotY - bRow),
        };
      }
      // Clyde: chase when > 8 tiles away, scatter when close
      const gCol = Math.floor(ghost.x / TILE);
      const gRow = Math.floor(ghost.y / TILE);
      const dist = Math.hypot(pacCol - gCol, pacRow - gRow);
      if (dist > 8) {
        return { x: pacCol, y: pacRow };
      }
      return SCATTER_TARGETS.clyde;
    };

    const chooseGhostDir = (ghost: GhostState, col: number, row: number): Dir => {
      const sim = simRef.current;
      const dirs: Dir[] = ['UP', 'LEFT', 'DOWN', 'RIGHT'];
      const canCrossGate = ghost.mode === 'EATEN';

      const validDirs = dirs.filter((d) => {
        if (d === OPPOSITE_DIR[ghost.dir]) return false;
        if (
          d === 'UP' &&
          ghost.mode !== 'FRIGHTENED' &&
          ghost.mode !== 'EATEN' &&
          NO_UP_TILES.has(`${col},${row}`)
        ) {
          return false;
        }
        const vec = DIR_VEC[d];
        return canGhostEnterTile(sim.grid, col + vec.dx, row + vec.dy, canCrossGate);
      });

      if (validDirs.length === 0) {
        const back = OPPOSITE_DIR[ghost.dir];
        const bVec = DIR_VEC[back];
        if (canGhostEnterTile(sim.grid, col + bVec.dx, row + bVec.dy, canCrossGate)) {
          return back;
        }
        return ghost.dir;
      }

      if (ghost.mode === 'FRIGHTENED') {
        return validDirs[Math.floor(Math.random() * validDirs.length)];
      }

      const target = getGhostTarget(ghost);
      let bestDir = validDirs[0];
      let bestDist = Infinity;
      for (const d of validDirs) {
        const vec = DIR_VEC[d];
        const nx = col + vec.dx;
        const ny = row + vec.dy;
        const dist = (nx - target.x) ** 2 + (ny - target.y) ** 2;
        if (dist < bestDist) {
          bestDist = dist;
          bestDir = d;
        }
      }
      return bestDir;
    };

    const stepSimulation = () => {
      const sim = simRef.current;
      const curPhase = phaseRef.current;

      // Update floating score popups
      sim.popups = sim.popups
        .map((p) => ({ ...p, ttl: p.ttl - 1 }))
        .filter((p) => p.ttl > 0);

      if (curPhase === 'READY') {
        sim.stateTicks -= 1;
        if (sim.stateTicks <= 0) {
          setPhaseSync('PLAYING');
        }
        return;
      }

      if (curPhase === 'DYING') {
        sim.stateTicks -= 1;
        if (sim.stateTicks <= 0) {
          sim.lives -= 1;
          setLives(sim.lives);
          if (sim.lives <= 0) {
            setPhaseSync('GAME_OVER');
            if (!sim.reportedGameOver) {
              sim.reportedGameOver = true;
              finishRun(sim.score, sim.runId);
            }
          } else {
            resetActorsForLife(sim.level);
            setPhaseSync('READY');
          }
        }
        return;
      }

      if (curPhase === 'LEVEL_CLEAR') {
        sim.stateTicks -= 1;
        sim.flashTicks += 1;
        if (sim.stateTicks <= 0) {
          const nextLevel = sim.level + 1;
          const nextBoard = createMazeState();
          sim.level = nextLevel;
          sim.grid = nextBoard.grid;
          sim.dotsRemaining = nextBoard.totalDots;
          sim.totalDots = nextBoard.totalDots;
          sim.fruitSpawned70 = false;
          sim.fruitSpawned170 = false;
          setLevel(nextLevel);
          resetActorsForLife(nextLevel);
          setPhaseSync('READY');
        }
        return;
      }

      if (curPhase !== 'PLAYING') return;

      // Global scatter/chase waves when not frightened
      if (sim.frightenedTicks > 0) {
        sim.frightenedTicks -= 1;
        if (sim.frightenedTicks === 0) {
          sim.ghostCombo = 0;
          for (const g of sim.ghosts) {
            if (g.mode === 'FRIGHTENED') {
              g.mode = sim.globalMode;
            }
          }
        }
      } else {
        sim.modeTicks += 1;
        // Authentic wave durations at 60fps: 7s scatter, 20s chase, 7s scatter, 20s chase, 5s scatter, 20s chase, 5s scatter, infinite chase
        const waveFrames = [420, 1200, 420, 1200, 300, 1200, 300];
        if (
          sim.waveIndex < waveFrames.length &&
          sim.modeTicks >= waveFrames[sim.waveIndex]
        ) {
          sim.modeTicks = 0;
          sim.waveIndex += 1;
          sim.globalMode = sim.globalMode === 'SCATTER' ? 'CHASE' : 'SCATTER';
          for (const g of sim.ghosts) {
            if (g.mode === 'SCATTER' || g.mode === 'CHASE') {
              g.mode = sim.globalMode;
              g.dir = OPPOSITE_DIR[g.dir];
            }
          }
        }
      }

      if (sim.fruitTicks > 0) {
        sim.fruitTicks -= 1;
      }

      // Move Pac-Man
      if (sim.pacFreezeTicks > 0) {
        sim.pacFreezeTicks -= 1;
      } else {
        const pacSpeed = Math.min(2.05, 1.55 + (sim.level - 1) * 0.05);
        const curCol = Math.floor(sim.pacX / TILE);
        const curRow = Math.floor(sim.pacY / TILE);
        const center = tileCenterPx(curCol, curRow);

        // Allow immediate 180 reversal anywhere
        if (sim.pacNextDir === OPPOSITE_DIR[sim.pacDir]) {
          sim.pacDir = sim.pacNextDir;
        }

        // Check if aligned closely to tile center to turn 90 degrees
        if (sim.pacNextDir !== sim.pacDir) {
          const nv = DIR_VEC[sim.pacNextDir];
          if (
            Math.abs(sim.pacX - center.x) <= pacSpeed &&
            Math.abs(sim.pacY - center.y) <= pacSpeed &&
            canPacManEnterTile(sim.grid, curCol + nv.dx, curRow + nv.dy)
          ) {
            sim.pacX = center.x;
            sim.pacY = center.y;
            sim.pacDir = sim.pacNextDir;
          }
        }

        const dv = DIR_VEC[sim.pacDir];
        const nextX = sim.pacX + dv.dx * pacSpeed;
        const nextY = sim.pacY + dv.dy * pacSpeed;

        // Check ahead tile
        const aheadCol = Math.floor((nextX + dv.dx * (TILE / 2 - 0.5)) / TILE);
        const aheadRow = Math.floor((nextY + dv.dy * (TILE / 2 - 0.5)) / TILE);

        if (canPacManEnterTile(sim.grid, aheadCol, aheadRow)) {
          sim.pacX = nextX;
          sim.pacY = nextY;

          // Keep aligned orthogonally along corridor
          if (dv.dx !== 0) {
            sim.pacY += (center.y - sim.pacY) * 0.35;
          } else {
            sim.pacX += (center.x - sim.pacX) * 0.35;
          }

          // Animate mouth chomp
          if (sim.mouthOpening) {
            sim.mouthAngle += 0.09;
            if (sim.mouthAngle >= 0.72) sim.mouthOpening = false;
          } else {
            sim.mouthAngle -= 0.09;
            if (sim.mouthAngle <= 0.05) sim.mouthOpening = true;
          }
        } else {
          // Snap neatly to tile center when stopped at a wall
          sim.pacX = center.x;
          sim.pacY = center.y;
        }

        // Tunnel wrap
        if (sim.pacX < -TILE / 2) sim.pacX = CANVAS_W + TILE / 2;
        if (sim.pacX > CANVAS_W + TILE / 2) sim.pacX = -TILE / 2;

        // Collect dots / energizers
        const pCol = Math.floor(sim.pacX / TILE);
        const pRow = Math.floor(sim.pacY / TILE);
        if (pRow >= 0 && pRow < ROWS && pCol >= 0 && pCol < COLS) {
          const cell = sim.grid[pRow][pCol];
          if (cell === '.' || cell === 'o') {
            sim.grid[pRow][pCol] = ' ';
            sim.dotsRemaining -= 1;

            const dotsEaten = sim.totalDots - sim.dotsRemaining;
            if (!sim.fruitSpawned70 && dotsEaten >= 70) {
              sim.fruitSpawned70 = true;
              sim.fruitTicks = 540; // ~9s
            } else if (!sim.fruitSpawned170 && dotsEaten >= 170) {
              sim.fruitSpawned170 = true;
              sim.fruitTicks = 540;
            }

            if (cell === '.') {
              addPoints(10);
              sim.pacFreezeTicks = 1;
              playSound('chomp', 0.4);
            } else {
              addPoints(50);
              sim.pacFreezeTicks = 3;
              sim.frightenedTicks = Math.max(180, 420 - (sim.level - 1) * 45);
              sim.ghostCombo = 0;
              playSound('pill', 0.55);
              for (const g of sim.ghosts) {
                if (g.mode === 'SCATTER' || g.mode === 'CHASE') {
                  g.mode = 'FRIGHTENED';
                  g.dir = OPPOSITE_DIR[g.dir];
                }
              }
            }

            if (sim.dotsRemaining <= 0) {
              playSound('intermission', 0.5);
              sim.stateTicks = 110;
              sim.flashTicks = 0;
              setPhaseSync('LEVEL_CLEAR');
              return;
            }
          }
        }

        // Collect Bonus Fruit at (14 * TILE, 17 * TILE + 8)
        if (sim.fruitTicks > 0) {
          const fx = 14 * TILE;
          const fy = 17 * TILE + TILE / 2;
          if (Math.hypot(sim.pacX - fx, sim.pacY - fy) < TILE * 0.75) {
            const spec = getFruitSpec(sim.level);
            addPoints(spec.points);
            sim.fruitTicks = 0;
            sim.popups.push({
              x: fx,
              y: fy,
              text: String(spec.points),
              color: '#FFB8FF',
              ttl: 55,
            });
            playSound('pill', 0.55);
          }
        }
      }

      // Move Ghosts
      const baseGhostSpeed = Math.min(1.95, 1.42 + (sim.level - 1) * 0.06);
      for (const ghost of sim.ghosts) {
        if (ghost.mode === 'HOUSE') {
          ghost.homeDelayTicks -= 1;
          ghost.y += ghost.houseBobDir * 0.45;
          if (ghost.y <= 14 * TILE + 2) ghost.houseBobDir = 1;
          if (ghost.y >= 15 * TILE - 2) ghost.houseBobDir = -1;

          if (ghost.homeDelayTicks <= 0) {
            // Guide horizontally to center x = 14 * TILE, then up to exit at y = 11.5 * TILE
            const gateX = 14 * TILE;
            const exitY = 11 * TILE + TILE / 2;
            if (Math.abs(ghost.x - gateX) > 1.2) {
              ghost.x += ghost.x < gateX ? 1.1 : -1.1;
            } else {
              ghost.x = gateX;
              ghost.y -= 1.2;
              if (ghost.y <= exitY) {
                ghost.y = exitY;
                ghost.dir = 'LEFT';
                ghost.mode =
                  sim.frightenedTicks > 0 ? 'FRIGHTENED' : sim.globalMode;
              }
            }
          }
          continue;
        }

        // Determine ghost speed
        const gCol = Math.floor(ghost.x / TILE);
        const gRow = Math.floor(ghost.y / TILE);
        const inTunnel = gRow === 14 && (gCol <= 5 || gCol >= 22);
        let speed = baseGhostSpeed;
        if (ghost.mode === 'EATEN') {
          speed = 2.85;
        } else if (ghost.mode === 'FRIGHTENED') {
          speed = baseGhostSpeed * 0.58;
        } else if (inTunnel) {
          speed = baseGhostSpeed * 0.52;
        } else if (ghost.name === 'blinky' && sim.dotsRemaining <= 20) {
          speed = baseGhostSpeed * 1.09; // Cruise Elroy
        }

        const prevX = ghost.x;
        const prevY = ghost.y;
        const vec = DIR_VEC[ghost.dir];
        ghost.x += vec.dx * speed;
        ghost.y += vec.dy * speed;

        // Tunnel wrap
        if (ghost.x < -TILE / 2) ghost.x = CANVAS_W + TILE / 2;
        if (ghost.x > CANVAS_W + TILE / 2) ghost.x = -TILE / 2;

        // Check if eaten ghost reached inside ghost house
        if (ghost.mode === 'EATEN') {
          const homeX = 14 * TILE;
          const homeY = 14 * TILE + TILE / 2;
          if (Math.hypot(ghost.x - homeX, ghost.y - homeY) <= TILE * 0.6) {
            ghost.x = homeX;
            ghost.y = homeY;
            ghost.mode = 'HOUSE';
            ghost.homeDelayTicks = 20;
            continue;
          }
        }

        // Check if ghost crossed tile center -> make intersection choice
        const curCol = Math.floor(ghost.x / TILE);
        const curRow = Math.floor(ghost.y / TILE);
        const center = tileCenterPx(curCol, curRow);
        const crossedX =
          (vec.dx > 0 && prevX < center.x && ghost.x >= center.x) ||
          (vec.dx < 0 && prevX > center.x && ghost.x <= center.x);
        const crossedY =
          (vec.dy > 0 && prevY < center.y && ghost.y >= center.y) ||
          (vec.dy < 0 && prevY > center.y && ghost.y <= center.y);

        if (crossedX || crossedY) {
          const nextDir = chooseGhostDir(ghost, curCol, curRow);
          if (nextDir !== ghost.dir) {
            ghost.x = center.x;
            ghost.y = center.y;
            ghost.dir = nextDir;
          }
        } else {
          // Safety wall check in case ghost spawned near edge
          const nextCol = Math.floor((ghost.x + vec.dx * (TILE / 2)) / TILE);
          const nextRow = Math.floor((ghost.y + vec.dy * (TILE / 2)) / TILE);
          if (
            !canGhostEnterTile(
              sim.grid,
              nextCol,
              nextRow,
              ghost.mode === 'EATEN',
            )
          ) {
            ghost.x = center.x;
            ghost.y = center.y;
            ghost.dir = chooseGhostDir(ghost, curCol, curRow);
          }
        }
      }

      // Check Pac-Man <-> Ghost collisions
      for (const ghost of sim.ghosts) {
        if (ghost.mode === 'HOUSE' || ghost.mode === 'EATEN') continue;
        const dist = Math.hypot(sim.pacX - ghost.x, sim.pacY - ghost.y);
        if (dist < TILE * 0.72) {
          if (ghost.mode === 'FRIGHTENED') {
            sim.ghostCombo = Math.min(3, sim.ghostCombo);
            const pts = 200 * Math.pow(2, sim.ghostCombo);
            sim.ghostCombo += 1;
            addPoints(pts);
            ghost.mode = 'EATEN';
            sim.popups.push({
              x: ghost.x,
              y: ghost.y,
              text: String(pts),
              color: '#00FFFF',
              ttl: 45,
            });
            playSound('eatGhost', 0.65);
          } else {
            // Pac-Man caught!
            playSound('die', 0.6);
            sim.stateTicks = 80;
            setPhaseSync('DYING');
            return;
          }
        }
      }
    };

    const drawMazeWalls = (
      ctx: CanvasRenderingContext2D,
      grid: string[][],
      flashWhite: boolean,
    ) => {
      const wallColor = flashWhite ? '#FFFFFF' : '#2121DE';
      ctx.strokeStyle = wallColor;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';

      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const ch = grid[r][c];
          if (ch === '-') {
            // Ghost house gate
            ctx.fillStyle = '#FFB8FF';
            ctx.fillRect(c * TILE, r * TILE + TILE / 2 - 1.5, TILE, 3);
            continue;
          }
          if (ch !== '#') continue;

          const x = c * TILE;
          const y = r * TILE;
          const up = isWallTile(grid, c, r - 1);
          const down = isWallTile(grid, c, r + 1);
          const left = isWallTile(grid, c - 1, r);
          const right = isWallTile(grid, c + 1, r);

          ctx.beginPath();
          if (!up) {
            ctx.moveTo(x + 2, y + 3);
            ctx.lineTo(x + TILE - 2, y + 3);
          }
          if (!down) {
            ctx.moveTo(x + 2, y + TILE - 3);
            ctx.lineTo(x + TILE - 2, y + TILE - 3);
          }
          if (!left) {
            ctx.moveTo(x + 3, y + 2);
            ctx.lineTo(x + 3, y + TILE - 2);
          }
          if (!right) {
            ctx.moveTo(x + TILE - 3, y + 2);
            ctx.lineTo(x + TILE - 3, y + TILE - 2);
          }
          ctx.stroke();
        }
      }
    };

    const drawGhost = (
      ctx: CanvasRenderingContext2D,
      ghost: GhostState,
      nowMs: number,
      frightenedTicks: number,
    ) => {
      const x = ghost.x;
      const y = ghost.y;
      const r = TILE * 0.45;

      const isFlashing =
        ghost.mode === 'FRIGHTENED' &&
        frightenedTicks < 120 &&
        Math.floor(frightenedTicks / 12) % 2 === 0;

      if (ghost.mode !== 'EATEN') {
        ctx.fillStyle =
          ghost.mode === 'FRIGHTENED'
            ? isFlashing
              ? '#FFFFFF'
              : '#2121DE'
            : GHOST_COLORS[ghost.name];

        ctx.beginPath();
        ctx.arc(x, y - 1, r, Math.PI, 0, false);
        ctx.lineTo(x + r, y + r);
        const waveShift = Math.floor(nowMs / 130) % 2 === 0 ? 0 : 1.5;
        ctx.lineTo(x + r * 0.5, y + r - 2.5 + waveShift);
        ctx.lineTo(x, y + r - waveShift);
        ctx.lineTo(x - r * 0.5, y + r - 2.5 + waveShift);
        ctx.lineTo(x - r, y + r);
        ctx.closePath();
        ctx.fill();
      }

      if (ghost.mode === 'FRIGHTENED') {
        const faceColor = isFlashing ? '#FF0000' : '#FFB897';
        ctx.fillStyle = faceColor;
        ctx.fillRect(x - 3.5, y - 2.5, 2, 2);
        ctx.fillRect(x + 1.5, y - 2.5, 2, 2);
        ctx.strokeStyle = faceColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - 4.5, y + 2.5);
        ctx.lineTo(x - 2.5, y + 1);
        ctx.lineTo(x, y + 2.5);
        ctx.lineTo(x + 2.5, y + 1);
        ctx.lineTo(x + 4.5, y + 2.5);
        ctx.stroke();
        return;
      }

      // Eyes looking in current movement direction
      const dv = DIR_VEC[ghost.dir];
      const lookX = dv.dx * 1.4;
      const lookY = dv.dy * 1.4;
      for (const ex of [-2.8, 2.8]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(x + ex, y - 1.8, 2.4, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1133CC';
        ctx.beginPath();
        ctx.arc(x + ex + lookX, y - 1.8 + lookY, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawBonusFruit = (
      ctx: CanvasRenderingContext2D,
      lvl: number,
    ) => {
      const fx = 14 * TILE;
      const fy = 17 * TILE + TILE / 2;
      const spec = getFruitSpec(lvl);
      if (spec.name === 'cherry') {
        ctx.strokeStyle = '#84cc16';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(fx - 3, fy + 2);
        ctx.quadraticCurveTo(fx, fy - 7, fx + 3, fy - 6);
        ctx.lineTo(fx + 3, fy + 2);
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(fx - 3.2, fy + 2.8, 3.2, 0, Math.PI * 2);
        ctx.arc(fx + 3.2, fy + 3.2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.arc(fx, fy + 1, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(fx - 1.5, fy - 6, 3, 2.5);
      }
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(80, Math.max(1, now - lastTime));
      lastTime = now;
      accumulator += dt;
      while (accumulator >= STEP_MS) {
        stepSimulation();
        accumulator -= STEP_MS;
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const sim = simRef.current;
        const curPhase = phaseRef.current;

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        const flashWhite =
          curPhase === 'LEVEL_CLEAR' && Math.floor(sim.flashTicks / 10) % 2 === 0;
        drawMazeWalls(ctx, sim.grid, flashWhite);

        // Dots & blinking Power Pellets
        const blinkOn = Math.floor(now / 220) % 2 === 0;
        for (let r = 0; r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            const cell = sim.grid[r][c];
            if (cell === '.') {
              ctx.fillStyle = '#FFB897';
              ctx.fillRect(c * TILE + TILE / 2 - 1.5, r * TILE + TILE / 2 - 1.5, 3, 3);
            } else if (cell === 'o' && blinkOn) {
              ctx.fillStyle = '#FFB897';
              ctx.beginPath();
              ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 4.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        if (sim.fruitTicks > 0) {
          drawBonusFruit(ctx, sim.level);
        }

        // Pac-Man
        if (curPhase === 'DYING') {
          const progress = 1 - Math.max(0, sim.stateTicks) / 80;
          const mouth = 0.25 + progress * Math.PI;
          if (mouth < Math.PI) {
            ctx.fillStyle = '#FFFF00';
            ctx.beginPath();
            ctx.moveTo(sim.pacX, sim.pacY);
            ctx.arc(
              sim.pacX,
              sim.pacY,
              TILE * 0.45,
              -Math.PI / 2 + mouth,
              Math.PI * 1.5 - mouth,
            );
            ctx.closePath();
            ctx.fill();
          }
        } else if (curPhase !== 'GAME_OVER') {
          const dirRot: Record<Dir, number> = {
            RIGHT: 0,
            DOWN: Math.PI / 2,
            LEFT: Math.PI,
            UP: -Math.PI / 2,
          };
          const baseRot = dirRot[sim.pacDir];
          const mouth = curPhase === 'READY' ? 0.28 : sim.mouthAngle;
          ctx.fillStyle = '#FFFF00';
          ctx.beginPath();
          ctx.moveTo(sim.pacX, sim.pacY);
          ctx.arc(
            sim.pacX,
            sim.pacY,
            TILE * 0.45,
            baseRot + mouth,
            baseRot + Math.PI * 2 - mouth,
          );
          ctx.closePath();
          ctx.fill();
        }

        // Ghosts
        if (curPhase !== 'DYING' && curPhase !== 'LEVEL_CLEAR') {
          for (const g of sim.ghosts) {
            drawGhost(ctx, g, now, sim.frightenedTicks);
          }
        }

        // Score Popups
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const p of sim.popups) {
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        }

        // READY! / GAME OVER arcade banner inside maze center
        if (curPhase === 'READY') {
          ctx.fillStyle = '#FFFF00';
          ctx.font = 'bold 13px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('READY!', 14 * TILE, 17 * TILE + 9);
        } else if (curPhase === 'GAME_OVER') {
          ctx.fillStyle = '#FF0000';
          ctx.font = 'bold 13px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('GAME OVER', 14 * TILE, 17 * TILE + 9);
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [finishRun, playSound, resetActorsForLife, setPhaseSync]);

  const effectiveBest = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
    score,
  );
  const fruitSpec = getFruitSpec(level);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Authentic Arcade Top HUD */}
      <div className="w-full max-w-[448px] flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-3 text-xs text-white/80 tabular-nums">
          <span>
            Score{' '}
            <strong className="text-white font-semibold">
              {score.toLocaleString()}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best{' '}
            <strong className="text-amber-200 font-semibold">
              {effectiveBest.toLocaleString()}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Lv <strong className="text-sky-300 font-semibold">{level}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Remaining Lives icons */}
          <div
            className="flex items-center gap-1"
            aria-label={`${lives} lives remaining`}
          >
            {Array.from({ length: Math.max(0, lives) }).map((_, idx) => (
              <span
                key={idx}
                className="w-3.5 h-3.5 rounded-full bg-yellow-400 inline-block"
                style={{
                  clipPath:
                    'polygon(100% 25%, 50% 50%, 100% 75%, 100% 100%, 0 100%, 0 0, 100% 0)',
                }}
              />
            ))}
          </div>

          <span className="text-[11px] text-white/50 capitalize">
            {fruitSpec.name}
          </span>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              {phase === 'PAUSED' ? (
                <>
                  <Play className="w-3 h-3" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Maze Stage */}
      <div
        className="relative w-full max-w-[448px] aspect-[28/31] rounded-2xl overflow-hidden border-2 border-[#2121DE]/70 bg-black shadow-2xl select-none touch-none"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) {
            touchStartRef.current = { x: touch.clientX, y: touch.clientY };
          }
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const touch = e.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.hypot(dx, dy) < 16) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            queueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
          } else {
            queueDirection(dy > 0 ? 'DOWN' : 'UP');
          }
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-full block"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-5 text-center">
            <div className="rounded-2xl mac-glass border border-[#2121DE]/50 px-6 py-5 max-w-xs w-full space-y-4 shadow-2xl">
              <div className="space-y-1">
                <h3
                  className="text-xl font-extrabold tracking-wider text-yellow-300"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  PAC-MAN
                </h3>
                <p className="text-xs text-white/70">
                  Clear all 240 pellets and 4 power energizers while dodging
                  Blinky, Pinky, Inky, and Clyde.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-[10px] text-white/75 pt-1">
                <div className="rounded-lg bg-white/[0.04] py-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-t-full bg-[#FF0000] mb-0.5" />
                  <div>Blinky</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] py-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-t-full bg-[#FFB8FF] mb-0.5" />
                  <div>Pinky</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] py-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-t-full bg-[#00FFFF] mb-0.5" />
                  <div>Inky</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] py-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-t-full bg-[#FFB852] mb-0.5" />
                  <div>Clyde</div>
                </div>
              </div>

              <button
                type="button"
                onClick={startNewGame}
                className="w-full h-10 rounded-xl bg-yellow-400 text-black text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-yellow-300 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Insert Coin / Start</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <h3 className="text-lg font-bold text-white">Paused</h3>
            <p className="text-xs text-white/65">
              Press Space or P to continue.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={togglePause}
                className="h-9 px-4 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={startNewGame}
                className="h-9 px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-x-4 bottom-5 rounded-2xl mac-glass border border-white/20 p-4 shadow-2xl space-y-3 text-center">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-3">
                <div className="text-[11px] text-white/55">Final Score</div>
                <div className="text-lg font-bold text-white tabular-nums">
                  {score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-3">
                <div className="text-[11px] text-white/55">High Score</div>
                <div className="text-lg font-bold text-amber-200 tabular-nums">
                  {effectiveBest.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-2 flex items-center justify-center gap-2 text-xs">
              <img
                src="/stars.png"
                alt=""
                className="w-4 h-4 object-contain shrink-0"
              />
              {savingReward ? (
                <span className="text-amber-100/80">Crediting Stars...</span>
              ) : lastResult && lastResult.starsEarned > 0 ? (
                <span className="text-amber-100 font-semibold tabular-nums">
                  +{lastResult.starsEarned.toLocaleString()} Stars earned
                  {lastResult.newBestBonus > 0
                    ? ` (incl. +${lastResult.newBestBonus} PB bonus)`
                    : ''}
                </span>
              ) : (
                <span className="text-white/70">
                  Score 100+ pts to earn Stars (+1 Star per 100 pts)
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={startNewGame}
              className="w-full h-9 rounded-xl bg-yellow-400 text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-yellow-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Compact On-Screen D-Pad */}
      <div className="grid grid-cols-3 gap-1.5 w-36 select-none">
        <div />
        <button
          type="button"
          aria-label="Move up"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('UP');
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move left"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('LEFT');
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Move down"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('DOWN');
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Move right"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('RIGHT');
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-white/50 text-center">
        Use Arrow keys, WASD, swipe, or D-Pad · +1 Star per 100 pts
      </p>
    </div>
  );
}
