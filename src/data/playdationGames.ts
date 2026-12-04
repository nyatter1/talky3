import type { MinigameId, UserMinigameStats } from '../lib/minigames';

export interface PlayDationGameSpec {
  id: MinigameId;
  title: string;
  shortTitle: string;
  genre: string;
  description: string;
  rewardSummary: string;
  iconUrls: string[];
  iconFit: 'cover' | 'sprite';
  gradientBg: string;
  heroGlow: string;
  backdropImage?: string;
}

export const PLAYDATION_GAMES: PlayDationGameSpec[] = [
  {
    id: 'geometrydash',
    title: 'Geometry Dash',
    shortTitle: 'Geometry Dash',
    genre: 'Rhythm Action',
    description:
      'Stereo Madness with ship gravity portals, 3 secret coins, synced beat audio, and attempt tracking.',
    rewardSummary: '1 Star per 2% · +45 Clear Bonus · +5 per Coin',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c2/54/50/c25450dd-65ad-c273-fec0-1ef0469968cb/AppIcon-1x_U007emarketing-0-11-0-85-220-0.png/512x512bb.jpg',
      '/games/geometrydash/sprites/square_b_01_001.png',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#003a9b] via-[#071f54] to-[#020817]',
    heroGlow: 'rgba(34, 211, 238, 0.38)',
    backdropImage: '/games/geometrydash/game_bg_01_001.png',
  },
  {
    id: 'backrooms',
    title: 'The Backrooms (PSX)',
    shortTitle: 'Backrooms PSX',
    genre: '3D PS1 Survival Horror',
    description:
      'Explore dark Level 0 corridors through an authentic PS1 dithered filter. Grab your 3D flashlight and hunt randomly spawning keys.',
    rewardSummary: '+100 Shards (Stars) per Key Found · Infinite Respawns',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/58/b8/b9/58b8b9ce-1cc8-229e-0d39-03d22493840c/AppIcon-1x_U007emarketing-0-8-0-85-220-0.png/512x512bb.jpg',
      'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/eb/56/31/eb56317f-6a47-11a3-13f6-20b50b3b530c/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#6b5d1e] via-[#262009] to-[#070602]',
    heroGlow: 'rgba(234, 179, 8, 0.34)',
    backdropImage:
      'https://cdn.jsdelivr.net/gh/dirien/backrooms@main/public/graphics/wallpaper.webp',
  },
  {
    id: 'flappybird',
    title: 'Flappy Bird',
    shortTitle: 'Flappy Bird',
    genre: 'Arcade Flyer',
    description:
      'Glide through tight green pipes and spend 100 Stars after a crash for a 3-2-1 countdown revive right at your crash spot.',
    rewardSummary: '4 Stars per Pipe · 100 Star Revive',
    iconUrls: [
      '/games/flappybird/sprites/yellowbird-midflap.png',
      '/games/flappybird/sprites/redbird-midflap.png',
    ],
    iconFit: 'sprite',
    gradientBg: 'from-[#0c6978] via-[#093c4a] to-[#04131c]',
    heroGlow: 'rgba(250, 204, 21, 0.34)',
    backdropImage: '/games/flappybird/sprites/background-day.png',
  },
  {
    id: 'mcwordle',
    title: 'Minecraft Crafting Wordle',
    shortTitle: 'MC Wordle',
    genre: 'Crafting Puzzle',
    description:
      'Search every Minecraft item fetched live from online and deduce the mystery 3×3 crafting recipe in 5 tries.',
    rewardSummary: '+18 to +30 Stars per Win · +12 Streak Bonus',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/fb/a7/be/fba7bef5-248f-e255-da11-dd06a30e3828/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg',
      '/api/minecraft/icon?name=Crafting%20Table&id=crafting_table',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#14532d] via-[#0c2d1c] to-[#04100b]',
    heroGlow: 'rgba(52, 211, 153, 0.36)',
  },
  {
    id: 'stoptimer',
    title: 'Stop the Timer',
    shortTitle: 'Stop Timer',
    genre: 'Precision Reflex',
    description:
      'Lock your eye on the millisecond stopwatch and hit Stop right on the exact target mark before time slips away.',
    rewardSummary: 'Up to +25 Stars per Bullseye Stop',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/18/12/2b/18122bc9-c493-31be-1041-776efb0a9877/AppIcon-0-0-1x_U007ephone-0-1-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#1e40af] via-[#172554] to-[#060b1c]',
    heroGlow: 'rgba(56, 189, 248, 0.36)',
  },
  {
    id: 'basketball',
    title: 'Hoops Arcade',
    shortTitle: 'Basketball',
    genre: 'Sports Arcade',
    description:
      'Aim your parabolic arc and chain nothing-but-net streaks for escalating swish multipliers.',
    rewardSummary: '3 Stars per Basket · Swish Multiplier',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple126/v4/73/39/1a/73391a64-fbb8-73b8-bc80-e0a43ae21e43/AppIcon-0-0-1x_U007emarketing-0-0-0-7-0-0-sRGB-0-0-0-GLES2_U002c0-512MB-85-220-0-0.png/512x512bb.jpg',
      'https://is1-ssl.mzstatic.com/image/thumb/Purple111/v4/9d/fc/65/9dfc6539-949e-169c-1d24-a47179c0bcfd/mzl.byscbhsk.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#9a3412] via-[#451709] to-[#0f0604]',
    heroGlow: 'rgba(251, 146, 60, 0.38)',
  },
  {
    id: 'pacman',
    title: 'PAC-MAN',
    shortTitle: 'PAC-MAN',
    genre: 'Arcade Classic',
    description:
      'Outrun Blinky, Pinky, Inky, and Clyde across the neon maze, grab power pellets, and clear every dot.',
    rewardSummary: 'Up to 35 Stars per Run · +20 New Best',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/f0/93/4d/f0934dc4-e550-3eed-49d4-d55da3279311/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/e4/1a/ed/e41aed8d-58d4-601d-d590-1783e39aa372/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#854d0e] via-[#2b1a03] to-[#080603]',
    heroGlow: 'rgba(250, 204, 21, 0.38)',
  },
  {
    id: 'tetris',
    title: 'Tetris',
    shortTitle: 'Tetris',
    genre: 'Block Puzzle',
    description:
      'Rotate tetrominoes with hold queue, ghost landing preview, hard drops, and 4-line Tetris combos.',
    rewardSummary: 'Up to 30 Stars per Run · +15 New Best',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/3d/ad/a1/3dada1f6-6c5c-af32-2597-75283d331056/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#581c87] via-[#280c42] to-[#090412]',
    heroGlow: 'rgba(192, 132, 252, 0.36)',
  },
  {
    id: 'g2048',
    title: '2048',
    shortTitle: '2048',
    genre: 'Number Strategy',
    description:
      'Slide matching numbered tiles across the 4×4 board to forge the elusive 2048 tile and climb higher.',
    rewardSummary: 'Up to 30 Stars per Run · +15 New Best',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/7b/dd/0a/7bdd0a5b-27f3-6893-66dd-d4cc8a3adf83/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#a16207] via-[#3f2604] to-[#0e0902]',
    heroGlow: 'rgba(251, 191, 36, 0.35)',
  },
  {
    id: 'breakout',
    title: 'Brick Breaker: Breakout',
    shortTitle: 'Breakout',
    genre: 'Arcade Brick Breaker',
    description:
      'Deflect the high-speed ball off your paddle, slice through multi-layer brick walls, and chain combos.',
    rewardSummary: 'Up to 25 Stars per Run · +15 New Best',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/b3/47/6b/b3476bb8-fa1c-53c5-33a9-a0da12d77e0c/AppIcon-0-0-1x_U007emarketing-0-6-0-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#9f1239] via-[#3f091a] to-[#0f0308]',
    heroGlow: 'rgba(244, 63, 94, 0.36)',
  },
  {
    id: 'wordle',
    title: 'Wordle',
    shortTitle: 'Wordle',
    genre: 'Daily Word',
    description:
      'Crack the secret 5-letter English word within six guesses using classic green and amber letter hints.',
    rewardSummary: '+12 to +22 Stars per Win · Streak Bonus',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/ad/b5/0f/adb50f7b-4911-6a0f-c71f-f5a7b5e4447d/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/21/b6/fc/21b6fc25-d848-c53a-7813-7ec28af7ec1c/Release-0-0-1x_U007epad-0-1-0-0-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#166534] via-[#092a17] to-[#030e08]',
    heroGlow: 'rgba(74, 222, 128, 0.36)',
  },
  {
    id: 'hangman',
    title: 'Hangman',
    shortTitle: 'Hangman',
    genre: 'Word Guessing',
    description:
      'Uncover hidden phrases letter by letter while guarding your remaining attempts before the final stroke.',
    rewardSummary: '+8 to +16 Stars per Win · Streak Bonus',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/49/3e/c3/493ec35f-f965-e572-98e1-2d30a9a63921/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
      'https://is1-ssl.mzstatic.com/image/thumb/Purple126/v4/c0/37/06/c0370653-7aa6-5e9f-615b-ed25e7bfaeb0/AppIcon-0-0-1x_U007emarketing-0-0-0-7-0-0-sRGB-0-0-0-GLES2_U002c0-512MB-85-220-0-0.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#0e7490] via-[#082f40] to-[#030e16]',
    heroGlow: 'rgba(34, 211, 238, 0.34)',
  },
  {
    id: 'minesweeper',
    title: 'Minesweeper',
    shortTitle: 'Minesweeper',
    genre: 'Logic Grid',
    description:
      'Sweep the retro minefield by reading adjacency numbers, placing flags cleanly, and beating your best time.',
    rewardSummary: '+15 Stars per Clear · Speed Bonus',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/a5/13/17/a5131759-8d67-103c-203e-8d6d47ce85df/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#334155] via-[#131b29] to-[#05080f]',
    heroGlow: 'rgba(148, 163, 184, 0.34)',
  },
  {
    id: 'snake',
    title: 'Snake',
    shortTitle: 'Snake',
    genre: 'Arcade Classic',
    description:
      'Guide your growing serpent around the board, snap up crisp apples, and avoid every wall and tail turn.',
    rewardSummary: 'Up to 25 Stars per Run · +15 New Best',
    iconUrls: [
      'https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/1d/33/32/1d3332d0-2d00-a964-672c-04c76f8e34cc/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg',
      'https://is1-ssl.mzstatic.com/image/thumb/Purple112/v4/eb/2f/96/eb2f969d-ff97-4938-e69d-6926143d117d/AppIcon-0-0-1x_U007ephone-0-85-220.png/512x512bb.jpg',
      '/games/snake/graphics/apple.png',
    ],
    iconFit: 'cover',
    gradientBg: 'from-[#15803d] via-[#0a361a] to-[#031008]',
    heroGlow: 'rgba(34, 197, 94, 0.36)',
  },
];

export function getPlayDationGameStatLabel(
  gameId: MinigameId,
  stats: UserMinigameStats,
): string {
  switch (gameId) {
    case 'geometrydash':
      return stats.gdBestPercent > 0
        ? `Best ${stats.gdBestPercent}%${stats.gdClears > 0 ? ` · ${stats.gdClears} clear${stats.gdClears === 1 ? '' : 's'}` : ''}`
        : 'Ready to play';
    case 'basketball':
      return stats.basketballBestScore > 0
        ? `Best ${stats.basketballBestScore} pts`
        : 'Ready to play';
    case 'pacman':
      return stats.pacmanBestScore > 0
        ? `High Score ${stats.pacmanBestScore.toLocaleString()}`
        : 'Ready to play';
    case 'tetris':
      return stats.tetrisBestScore > 0
        ? `High Score ${stats.tetrisBestScore.toLocaleString()}`
        : 'Ready to play';
    case 'g2048':
      return stats.g2048BestScore > 0
        ? `Best ${stats.g2048BestScore.toLocaleString()}`
        : 'Ready to play';
    case 'breakout':
      return stats.breakoutBestScore > 0
        ? `High Score ${stats.breakoutBestScore.toLocaleString()}`
        : 'Ready to play';
    case 'wordle':
      return stats.wordleWins > 0
        ? `${stats.wordleWins} win${stats.wordleWins === 1 ? '' : 's'} · ${stats.wordleBestStreak} streak`
        : 'Ready to play';
    case 'hangman':
      return stats.hangmanWins > 0
        ? `${stats.hangmanWins} win${stats.hangmanWins === 1 ? '' : 's'} · ${stats.hangmanBestStreak} streak`
        : 'Ready to play';
    case 'minesweeper':
      return stats.minesweeperWins > 0
        ? `${stats.minesweeperWins} win${stats.minesweeperWins === 1 ? '' : 's'}${stats.minesweeperBestTimeSec ? ` · ${stats.minesweeperBestTimeSec}s best` : ''}`
        : 'Ready to play';
    case 'flappybird':
      return stats.flappyBestScore > 0
        ? `Best ${stats.flappyBestScore} pipe${stats.flappyBestScore === 1 ? '' : 's'}`
        : 'Ready to play';
    case 'stoptimer':
      return stats.stopTimerBestScore > 0
        ? `Best ${stats.stopTimerBestScore} pts · ${stats.stopTimerExactHits} exact`
        : 'Ready to play';
    case 'mcwordle':
      return stats.mcWordleWins > 0
        ? `${stats.mcWordleWins} crafted · ${stats.mcWordleBestStreak} streak`
        : 'Ready to play';
    case 'backrooms':
      return stats.backroomsKeysFound > 0
        ? `${stats.backroomsKeysFound} key${stats.backroomsKeysFound === 1 ? '' : 's'} · Best ${stats.backroomsBestKeys}`
        : 'Ready to explore';
    case 'snake':
    default:
      return stats.snakeBestScore > 0
        ? `Best ${stats.snakeBestScore}`
        : 'Ready to play';
  }
}
