import {
  BASKETBALL_POINTS_PER_STAR,
  BREAKOUT_POINTS_PER_STAR,
  FLAPPY_PB_BONUS_STARS,
  FLAPPY_STARS_PER_PIPE,
  G2048_POINTS_PER_STAR,
  GD_CLEAR_BONUS_STARS,
  GD_STARS_PER_COIN,
  HANGMAN_WIN_BASE_STARS,
  MCWORDLE_WIN_BASE_STARS,
  PACMAN_POINTS_PER_STAR,
  SNAKE_PB_BONUS_STARS,
  SNAKE_STARS_PER_APPLE,
  STOP_TIMER_EXACT_STARS,
  TETRIS_POINTS_PER_STAR,
  WORDLE_WIN_BASE_STARS,
  type MinigameId,
  type UserMinigameStats,
} from '../lib/minigames';

export interface PlayDationGameSpec {
  id: MinigameId;
  title: string;
  shortTitle: string;
  genre: string;
  description: string;
  rewardSummary: string;
  iconUrls: string[];
  backdropImage?: string;
  gradientBg: string;
  heroGlow: string;
  accentColor: string;
}

export const PLAYDATION_GAMES: PlayDationGameSpec[] = [
  {
    id: 'geometrydash',
    title: 'Geometry Dash · Stereo Madness',
    shortTitle: 'Geometry Dash',
    genre: 'Rhythm Platformer',
    description:
      'Jump, fly, and survive spikes synced to Stereo Madness with 3 secret coins.',
    rewardSummary: `+1 Star / 2% · +${GD_STARS_PER_COIN} / coin · +${GD_CLEAR_BONUS_STARS} Clear`,
    iconUrls: [
      '/games/geometrydash/sprites/square_b_01_001.png',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f7e6.svg',
    ],
    backdropImage: '/games/geometrydash/game_bg_01_001.png',
    gradientBg: 'from-[#0d2275] via-[#13194f] to-[#040716]',
    heroGlow: 'rgba(0, 224, 255, 0.22)',
    accentColor: '#38bdf8',
  },
  {
    id: 'flappybird',
    title: 'Flappy Bird',
    shortTitle: 'Flappy Bird',
    genre: 'Arcade Flyer',
    description:
      'Tap to weave between classic green pipes and revive right at your crash spot for 100 Stars.',
    rewardSummary: `+${FLAPPY_STARS_PER_PIPE} Stars / pipe · +${FLAPPY_PB_BONUS_STARS} PB`,
    iconUrls: [
      '/games/flappybird/sprites/yellowbird-midflap.png',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f426.svg',
    ],
    backdropImage: '/games/flappybird/sprites/background-day.png',
    gradientBg: 'from-[#104e68] via-[#0c2d48] to-[#040914]',
    heroGlow: 'rgba(56, 189, 248, 0.24)',
    accentColor: '#facc15',
  },
  {
    id: 'mcwordle',
    title: 'Minecraft Wordle',
    shortTitle: 'Minecraft Wordle',
    genre: 'Crafting Puzzle',
    description:
      'Search every Minecraft item online and arrange the 3×3 crafting recipe in 5 tries.',
    rewardSummary: `+${MCWORDLE_WIN_BASE_STARS}+ Stars per craft`,
    iconUrls: [
      'https://minecraft.wiki/images/Invicon_Crafting_Table.png',
      'https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@1.21.4/assets/minecraft/textures/block/crafting_table_front.png',
      '/api/minecraft/icon?name=crafting_table',
    ],
    gradientBg: 'from-[#164227] via-[#0c2319] to-[#040907]',
    heroGlow: 'rgba(52, 211, 153, 0.22)',
    accentColor: '#34d399',
  },
  {
    id: 'stoptimer',
    title: 'Stop the Timer',
    shortTitle: 'Stop the Timer',
    genre: 'Precision Timing',
    description:
      'Lock in your reflexes and stop the clock on the exact millisecond target—or go Blind.',
    rewardSummary: `Up to +${STOP_TIMER_EXACT_STARS} Stars on exact hits`,
    iconUrls: [
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/23f1.svg',
    ],
    gradientBg: 'from-[#4d2f0b] via-[#241608] to-[#07060a]',
    heroGlow: 'rgba(251, 191, 36, 0.22)',
    accentColor: '#fbbf24',
  },
  {
    id: 'basketball',
    title: 'Basketball Shootout',
    shortTitle: 'Basketball',
    genre: 'Arcade Sports',
    description:
      'Aim arcs, sink clean swishes, and stack hot streaks before the shot clock runs dry.',
    rewardSummary: `+1 Star / ${BASKETBALL_POINTS_PER_STAR} pts`,
    iconUrls: [
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f3c0.svg',
    ],
    gradientBg: 'from-[#5c260a] via-[#2b1208] to-[#08060a]',
    heroGlow: 'rgba(251, 146, 60, 0.24)',
    accentColor: '#fb923c',
  },
  {
    id: 'pacman',
    title: 'Pac-Man',
    shortTitle: 'Pac-Man',
    genre: 'Retro Arcade',
    description:
      'Clear the 28×31 neon maze, gobble power pellets, and outsmart all four classic ghosts.',
    rewardSummary: `+1 Star / ${PACMAN_POINTS_PER_STAR} pts`,
    iconUrls: [
      'https://upload.wikimedia.org/wikipedia/commons/4/49/Pacman.svg',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f47e.svg',
    ],
    gradientBg: 'from-[#14206b] via-[#0c1342] to-[#030512]',
    heroGlow: 'rgba(250, 204, 21, 0.22)',
    accentColor: '#fde047',
  },
  {
    id: 'tetris',
    title: 'Tetris',
    shortTitle: 'Tetris',
    genre: 'Classic Puzzle',
    description:
      'Stack 7-bag SRS tetrominoes, chain line clears, and chase high-speed level multipliers.',
    rewardSummary: `+1 Star / ${TETRIS_POINTS_PER_STAR} pts`,
    iconUrls: [
      'https://upload.wikimedia.org/wikipedia/commons/7/7c/Tetris_logo.png',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f9e9.svg',
    ],
    gradientBg: 'from-[#0d3c59] via-[#0b1f3a] to-[#040712]',
    heroGlow: 'rgba(34, 211, 238, 0.22)',
    accentColor: '#22d3ee',
  },
  {
    id: 'g2048',
    title: '2048',
    shortTitle: '2048',
    genre: 'Number Strategy',
    description:
      'Slide numbered tiles on a 4×4 board to merge powers of two toward the golden 2048 tile.',
    rewardSummary: `+1 Star / ${G2048_POINTS_PER_STAR} pts`,
    iconUrls: [
      'https://upload.wikimedia.org/wikipedia/commons/1/18/2048_logo.svg',
    ],
    gradientBg: 'from-[#52380c] via-[#271b09] to-[#070609]',
    heroGlow: 'rgba(245, 158, 11, 0.24)',
    accentColor: '#f59e0b',
  },
  {
    id: 'breakout',
    title: 'Breakout',
    shortTitle: 'Breakout',
    genre: 'Brick Smasher',
    description:
      'Ricochet the plasma ball across rainbow brick waves with angled paddle physics.',
    rewardSummary: `+1 Star / ${BREAKOUT_POINTS_PER_STAR} pts`,
    iconUrls: [
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f9f1.svg',
    ],
    gradientBg: 'from-[#4a1a35] via-[#210f29] to-[#06050d]',
    heroGlow: 'rgba(244, 114, 182, 0.22)',
    accentColor: '#f472b6',
  },
  {
    id: 'wordle',
    title: 'Wordle',
    shortTitle: 'Wordle',
    genre: 'Word Deduction',
    description:
      'Crack the secret 5-letter word in six guesses using color-coded letter feedback.',
    rewardSummary: `+${WORDLE_WIN_BASE_STARS}+ Stars per solve`,
    iconUrls: [
      'https://upload.wikimedia.org/wikipedia/commons/e/ec/Wordle_196_example.svg',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f7e9.svg',
    ],
    gradientBg: 'from-[#11422e] via-[#0c241d] to-[#040908]',
    heroGlow: 'rgba(16, 185, 129, 0.22)',
    accentColor: '#10b981',
  },
  {
    id: 'hangman',
    title: 'Hangman',
    shortTitle: 'Hangman',
    genre: 'Word Challenge',
    description:
      'Uncover hidden phrases across five categories before your final life runs out.',
    rewardSummary: `+${HANGMAN_WIN_BASE_STARS}+ Stars per solve`,
    iconUrls: [
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f524.svg',
    ],
    gradientBg: 'from-[#321b5c] via-[#1a1036] to-[#060510]',
    heroGlow: 'rgba(167, 139, 250, 0.22)',
    accentColor: '#a78bfa',
  },
  {
    id: 'minesweeper',
    title: 'Minesweeper',
    shortTitle: 'Minesweeper',
    genre: 'Logic Tactics',
    description:
      'Sweep safe squares, flag hidden mines, and clear Beginner to Expert boards fast.',
    rewardSummary: '+25 to +120+ Stars per clear',
    iconUrls: [
      'https://upload.wikimedia.org/wikipedia/commons/8/83/Minesweeper_flag.svg',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4a3.svg',
    ],
    gradientBg: 'from-[#4d1423] via-[#240d16] to-[#080508]',
    heroGlow: 'rgba(251, 113, 133, 0.22)',
    accentColor: '#fb7185',
  },
  {
    id: 'snake',
    title: 'Classic Snake',
    shortTitle: 'Snake',
    genre: 'Retro Arcade',
    description:
      'Guide the pixel serpent across the meadow, crunch crisp apples, and avoid your tail.',
    rewardSummary: `+${SNAKE_STARS_PER_APPLE} Stars / apple · +${SNAKE_PB_BONUS_STARS} PB`,
    iconUrls: [
      '/games/snake/graphics/apple.png',
      '/games/snake/graphics/head_right.png',
      'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f40d.svg',
    ],
    gradientBg: 'from-[#16451e] via-[#0c2413] to-[#040a06]',
    heroGlow: 'rgba(74, 222, 128, 0.22)',
    accentColor: '#4ade80',
  },
];

export function getPlayDationGameStatLabel(
  gameId: MinigameId,
  stats: UserMinigameStats,
): string {
  switch (gameId) {
    case 'geometrydash':
      return `Best ${stats.gdBestPercent}% · ${stats.gdBestCoins}/3 coins`;
    case 'flappybird':
      return `Best ${stats.flappyBestScore} pipes`;
    case 'mcwordle':
      return `Best streak ${stats.mcWordleBestStreak} · ${stats.mcWordleWins} crafts`;
    case 'stoptimer':
      return `Best ${stats.stopTimerBestScore} · ${stats.stopTimerExactHits} exact`;
    case 'basketball':
      return `Best ${stats.basketballBestScore} pts`;
    case 'pacman':
      return `Best ${stats.pacmanBestScore.toLocaleString()} pts`;
    case 'tetris':
      return `Best ${stats.tetrisBestScore.toLocaleString()} pts`;
    case 'g2048':
      return `Best ${stats.g2048BestScore.toLocaleString()} pts`;
    case 'breakout':
      return `Best ${stats.breakoutBestScore.toLocaleString()} pts`;
    case 'wordle':
      return `Best streak ${stats.wordleBestStreak} · ${stats.wordleWins} solves`;
    case 'hangman':
      return `Best streak ${stats.hangmanBestStreak} · ${stats.hangmanWins} wins`;
    case 'minesweeper':
      return stats.minesweeperBestTimeSec > 0
        ? `${stats.minesweeperWins} clears · Best ${stats.minesweeperBestTimeSec}s`
        : `${stats.minesweeperWins} clears`;
    case 'snake':
      return `Best ${stats.snakeBestScore} apples`;
    default:
      return '';
  }
}
