export interface UpdateLogEntry {
  number: number;
  title: string;
  summary: string;
  tag: 'Design' | 'Features' | 'Fixes' | 'Backend';
}

export interface UpdateDrop {
  /** Bump this ID whenever a new update drops to show the centered UPDATES modal to everyone. */
  id: string;
  version: string;
  date: string;
  subtitle: string;
  entryNumbers: number[];
}

export const LATEST_UPDATE_DROP: UpdateDrop = {
  id: '2026-12-18-christmas-refresh-v3-4',
  version: 'Holiday Update · v3.4',
  date: 'December 18, 2026',
  subtitle: 'Fresh DMs, clearer notifications, revamped Talky Hub & 90 signup spots.',
  entryNumbers: [45, 44, 43, 42, 41, 40],
};

const SEEN_UPDATE_DROP_KEY = 'talky_seen_update_drop_v1';

export function hasSeenUpdateDrop(dropId: string): boolean {
  try {
    return window.localStorage.getItem(SEEN_UPDATE_DROP_KEY) === dropId;
  } catch {
    return true;
  }
}

export function markUpdateDropSeen(dropId: string): void {
  try {
    window.localStorage.setItem(SEEN_UPDATE_DROP_KEY, dropId);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export const UPDATE_LOG: UpdateLogEntry[] = [
  {
    number: 45,
    title: 'Christmas Update Log Popup',
    tag: 'Features',
    summary:
      'Added a centered holiday-themed UPDATES popup that automatically appears for everyone whenever a new update drops, listing all the newest patches and letting you browse older notes anytime.',
  },
  {
    number: 44,
    title: 'Minimalist DMs & Unified Messages',
    tag: 'Design',
    summary:
      'Streamlined the DM sidebar into one clean Messages list with message previews, compact timestamps, unread-first ordering, and a quick All / Unread toggle whenever you have new messages.',
  },
  {
    number: 43,
    title: 'Unmistakable Notifications Everywhere',
    tag: 'Fixes',
    summary:
      'Upgraded the inbox button with a tinted rose bell and inline unread count, brought the inbox to Talky Hub, added rose unread highlights in DMs, and put unread badges on mobile back buttons.',
  },
  {
    number: 42,
    title: 'Revamped Talky Hub & Leaderboards',
    tag: 'Design',
    summary:
      'Removed the old PlayDation and DBox console screens and rebuilt Talky Hub with a smooth top switcher, Quick Play shortcuts, a live Top 3 preview, and a fresh Leaderboards podium.',
  },
  {
    number: 41,
    title: '14-Game Minigames Hub & 90 Signup Spots',
    tag: 'Features',
    summary:
      'Gathered all 14 games (including The Backrooms) into a searchable Minigames Hub with direct Play buttons from Leaderboards, and expanded beta signups from 50 to 90 accounts.',
  },
  {
    number: 40,
    title: 'Removed Live Event & Cleaner Main Menu',
    tag: 'Fixes',
    summary:
      'Retired the live event flow to keep the site smooth and uncluttered, and refined the landing screen with a dark frosted glass navbar and a hairline signup progress bar.',
  },
  {
    number: 39,
    title: 'Community Star Leaders & Live Star Moments Feed',
    tag: 'Features',
    summary:
      'Added a real-time Community Star Leaders board ranking members by total Stars earned, current Star balance, active daily streaks, and equipped Star Flairs, alongside a live feed celebrating Supernova Jackpots, Day 7 Chest unlocks, Vault drops, and community Star tips.',
  },
  {
    number: 38,
    title: 'Member Star Tipping & Celebration Drops in Chat',
    tag: 'Features',
    summary:
      'Added Gift Stars quick-tipping directly from message hover toolbars and member Profile Cards (10, 25, 50, or 100 Stars) with real-time Firebase RTDB transfers, automatic star reaction stamps on tipped messages, and Star balances + Collector Flairs shown right on profiles.',
  },
  {
    number: 37,
    title: 'Star Vault Exchange & Daily Star Quests',
    tag: 'Features',
    summary:
      'Launched the Star Vault shop where you can spend earned Stars on exclusive Star-tier Profile Themes, animated Display Name Styles, Star Collector Flairs, Spin Tickets, Streak Shields, and 2x Daily Boosters—plus 5 UTC-resetting Daily Star Quests and a Full Daily Sweep bonus.',
  },
  {
    number: 36,
    title: 'The Star Spin Wheel Arcade with Sound FX & Jackpots',
    tag: 'Design',
    summary:
      'Built an interactive 10-wedge Star Spin Wheel with physics-eased rotation, spring-loaded perimeter peg pointer, synthesized Web Audio tick and win fanfare FX (with mute toggle), Free Ticket spins, 75-Star spins, Streak Shields, 2x Daily multipliers, and a 750-Star Supernova Jackpot.',
  },
  {
    number: 35,
    title: 'Stars Currency & 7-Day Escalating Daily Rewards',
    tag: 'Features',
    summary:
      'Introduced Stars (Talky’s new community currency) synced live in Firebase RTDB alongside a 7-day Daily Rewards streak calendar—complete with escalating Star payouts, Free Spin Tickets on Days 3, 5, and 7, a 500-Star Day 7 Supernova Chest, UTC reset countdowns, and a starter Free Spin Ticket for every account.',
  },
  {
    number: 34,
    title: 'Christmas Vitro Catalog: Festive Decorations, Effects & Custom Profile Frames',
    tag: 'Features',
    summary:
      'Expanded Vitro with 23 Christmas & Winter Avatar Decorations (Fresh Pine, String Lights, Snowglobes, Polar Bear & Snow Fox hats, Aurora, Candlelight), 15 layered animated Profile Effects (Deck the Halls, Snowy Shenanigans, Aurora Dreams, Penguins on Ice, Lofi Snow Angel), and 6 custom Christmas Profile Frames with a Christmas & Winter filter toggle.',
  },
  {
    number: 33,
    title: 'Christmas Winter Wonderland Update, Global Snowfall & Holiday Countdown',
    tag: 'Design',
    summary:
      'Transformed the entire Talky v3 theme into a frosty Christmas night aesthetic with draped fairy lights, evergreen and glacier aurora lighting, site-wide animated snowfall with Gentle / Blizzard / Off controls, a live Christmas Day countdown, holiday emoji snow flurries, and Christmas theme presets for servers including Talky HQ.',
  },
  {
    number: 32,
    title: 'User Status, Message Replies & Reactions, and Customizable Role Studio',
    tag: 'Features',
    summary:
      'Added Online, Idle, Do Not Disturb, and Invisible presence modes plus live custom status text from the bottom-left user bar. Added message replies with click-to-jump highlights and 16-emoji reactions synced in real time. Added a full Roles & Permissions studio in Server Settings where you can customize the role name itself—with fonts, icons, animated gradients, outer glow, and hoisted online-list grouping—while keeping player display names crisp white.',
  },
  {
    number: 31,
    title: 'Replaced Developer Mode with BotAUTH (Coming Soon)',
    tag: 'Features',
    summary:
      'Removed Developer Mode and the terminal console shortcut, and replaced the Advanced section in User Settings with BotAUTH (coming soon).',
  },
  {
    number: 30,
    title: 'Global Server List, Public Discovery & Join/Leave Controls',
    tag: 'Features',
    summary:
      'Added the classic Discord Compass button in the server rail to open the Global Server List, where you can browse all public servers, search by name or topic, filter by Joined or Not Joined, view live member and online counts, and join or leave servers with one click. Also added a Public vs. Private visibility setting when creating or editing a server.',
  },
  {
    number: 29,
    title: 'Custom Controls, Live Right-Side Theme Preview & Channel/Divider Duplication',
    tag: 'Design',
    summary:
      'Simplified the Appearance & Theme tab in Server Settings with a sticky live preview on the right, custom dark-glass color pickers and sliders across all editors, visual preview tiles for background effects, and one-click Duplicate buttons on hover for channels and dividers.',
  },
  {
    number: 28,
    title: 'Server Theme Studio, 11 Divider Styles, Channel Badges & Dev Console v2',
    tag: 'Features',
    summary:
      'Added a full Appearance & Theme tab in Server Settings with surface color pickers, glass opacity, 6 chat backdrop effects, row styles, banner controls, and 6 presets. Expanded channels with vector icons, prefix symbols, right-side badges, 3-stop gradients, row tints, 5 border styles, custom welcome banners, and read-only locks; added 11 divider styles with icons, thickness, opacity, spacing, and counts; and upgraded the Developer Console with an Inspector tab, bulk styling, layout templates, blueprints, and local script snippets.',
  },
  {
    number: 27,
    title: 'Developer Mode, Terminal Console & Server Automation API',
    tag: 'Features',
    summary:
      'Added a new Developer tab in User Settings with a Developer Mode toggle, full API docs, and copyable automation scripts. Once enabled, pressing t-e-r pops open an inspect-style Terminal Console and Script Editor where you can build entire servers, channels, gradient styles, dividers, and messages with code.',
  },
  {
    number: 26,
    title: 'Live Server Messaging, Quick Edit & Private Personal Servers',
    tag: 'Features',
    summary:
      'Added real-time messaging inside server channels with hover edit/delete controls and Up Arrow quick-edit when your message box is empty. You can also click the + button in the server rail to create your own private server complete with its own Server Settings, channels, and dividers.',
  },
  {
    number: 25,
    title: 'Added Update Log to Profile Settings',
    tag: 'Features',
    summary:
      'Put together this Update Log right inside User Settings so you can scroll back through every update we have made to Talky v3 from day one.',
  },
  {
    number: 24,
    title: 'Upload Emoji Modal Fix, Server Name Tab, Cleanup & No Voice Channels',
    tag: 'Fixes',
    summary:
      'Fixed the annoying bug where clicking Upload Emoji immediately closed the channel editor. Gave Server Name styling its own clean section in Server Settings, added duplicate/replaced file cleanup for Cloudinary plus instant avatar and banner deletion from the database, and removed voice channels completely.',
  },
  {
    number: 23,
    title: 'Uploadable Channel Emojis, Two-Column Modal & Drag-and-Drop',
    tag: 'Features',
    summary:
      'Swapped text emojis for actual image and GIF uploads that fall back to # if left blank. Rebuilt the channel and divider modal with a live preview on the left and controls on the right, and added drag-and-drop reordering with collapsible dividers.',
  },
  {
    number: 22,
    title: 'Custom Channels, Dividers & Server Name Style Studio',
    tag: 'Features',
    summary:
      'Added custom channels and five divider styles along with custom fonts, angled color gradients, animated shimmer, and outer glow effects for both dividers and the Talky HQ server name.',
  },
  {
    number: 21,
    title: 'Cleaner Server Sidebar & Solid Dropdown Menu',
    tag: 'Design',
    summary:
      'Hid bios and server descriptions from the server sidebar and member list, tucked the server banner right under the Talky HQ header with a smooth dark fade, and made the options dropdown solid dark so every button stays easy to read.',
  },
  {
    number: 20,
    title: 'Talky HQ Server, Owner Controls & Live Member List',
    tag: 'Features',
    summary:
      'Added Talky HQ as the default server everyone automatically joins, with a live Online/Offline member list, clickable member cards, and owner-only Server Settings to edit the icon, name, description, and banner.',
  },
  {
    number: 19,
    title: 'Went Live with Firebase Realtime Database & Cloudinary',
    tag: 'Backend',
    summary:
      'Replaced local-only storage with live Firebase Realtime Database sync for accounts and logins, and wired up instant Cloudinary uploads that compress static images to WebP and shrink heavy GIFs quietly in the background.',
  },
  {
    number: 18,
    title: 'Full-Size Profile Preview Card in Settings',
    tag: 'Design',
    summary:
      'Scaled the preview card in Settings up to full classic Discord size (340px wide) across Profiles and all Vitro tabs, and tuned frame sizing so borders wrap neatly without clipping or covering the Preview label.',
  },
  {
    number: 17,
    title: 'Added Avatar Decorations & Profile Frames to Vitro',
    tag: 'Features',
    summary:
      'Expanded Vitro with 50 Avatar Decorations and 50 Profile Frames (skipping nameplates), each with its own live profile preview, Prev/Select/Next buttons, and hover-animated grid.',
  },
  {
    number: 16,
    title: 'Hover-to-Play Grid Under Profile Effects',
    tag: 'Features',
    summary:
      'Added a full 50-item grid right under the Select button where each effect shows its name above a still preview that only starts animating when you hover over it.',
  },
  {
    number: 15,
    title: 'Pulled Real Multi-Layer Catalog Data for Profile Effects',
    tag: 'Features',
    summary:
      'Replaced placeholder effects with 50 real animated profile effects and their actual layered animation timelines, start delays, and loop timings.',
  },
  {
    number: 14,
    title: 'Added Vitro Section with 50 Profile Effects',
    tag: 'Features',
    summary:
      'Created the Vitro section in User Settings starting with 50 looping Profile Effects, a live profile card preview, and Prev / Select / Next controls.',
  },
  {
    number: 13,
    title: 'Tightened Settings Layout & Spacing',
    tag: 'Design',
    summary:
      'Trimmed down the extra whitespace around the Settings sidebar, inputs, and padding so the whole screen feels balanced and compact.',
  },
  {
    number: 12,
    title: 'Centered Classic Discord Settings Layout',
    tag: 'Design',
    summary:
      'Rebuilt Settings into a centered two-column split with the ESC button anchored next to the content, removed the background box behind active sidebar items so they just turn white, and centered the bottom unsaved changes bar.',
  },
  {
    number: 11,
    title: 'True Black & White Theme + Gray Save Button',
    tag: 'Design',
    summary:
      'Cleared out the blue tint across the entire app in favor of pure black, charcoal, and white frosted glass, and switched the Save Changes button to neutral gray.',
  },
  {
    number: 10,
    title: 'Full-Screen Profile Settings, GIFs & Crop Modal',
    tag: 'Features',
    summary:
      'Built full-screen User Settings with the Profiles editor—display name, username, pronouns, about me, banner colors, PNG/JPG/WEBP/GIF uploads with drag-and-zoom cropping, and the floating unsaved changes bar.',
  },
  {
    number: 9,
    title: 'Bigger Centered Logo Inside Avatar',
    tag: 'Design',
    summary:
      'Made the logo inside the bottom-left profile picture larger so it sits cleanly and stands out better.',
  },
  {
    number: 8,
    title: 'Settings Gear Button & Random Avatar Colors',
    tag: 'Features',
    summary:
      'Added the Settings button in the bottom-left user bar, bumped up the logo size across the app, and gave default avatars random solid colors with the logo centered inside.',
  },
  {
    number: 7,
    title: 'Full-Screen Classic Discord App Proportions',
    tag: 'Design',
    summary:
      'Rebuilt the post-signup layout to fill the screen edge-to-edge with sharp corners and classic proportions—a 72px left rail, a 240px sidebar with a 48px header, and a flush 52px user bar at the bottom.',
  },
  {
    number: 6,
    title: 'Minimal Post-Signup App Shell',
    tag: 'Features',
    summary:
      'Wired signup to open a minimal app shell featuring the top-left DMs button, an empty main area, and your username at the bottom left.',
  },
  {
    number: 5,
    title: 'Added Custom Talky v3 Logo',
    tag: 'Design',
    summary:
      'Added logo.png across the site as the browser favicon, above the homepage title with a hover lift, on top of the login/signup card, and in the workspace preview.',
  },
  {
    number: 4,
    title: 'Removed Back-to-Home Link on Auth Page',
    tag: 'Design',
    summary:
      'Took out the top-left Talky v3 back button from the login and signup page for a cleaner, more focused screen.',
  },
  {
    number: 3,
    title: 'Classic Discord-Style Login & Signup Page',
    tag: 'Features',
    summary:
      'Made the Log in button open a dedicated single-column login and signup page styled after classic Discord in our dark glass theme, with no QR code or quick sign-in clutter.',
  },
  {
    number: 2,
    title: 'Removed Top Bar & Explore Button',
    tag: 'Design',
    summary:
      'Stripped out the top navigation bar and the Explore Talky v3 button so only the floating Log in button at the top right and the centered title remain.',
  },
  {
    number: 1,
    title: 'Talky v3 Homepage Launch',
    tag: 'Design',
    summary:
      'Started Talky v3 with a dark macOS frosted glass homepage, a centered pure-white bold "Talky v3!" title with a wave hover animation, an animated Log in button, and an interactive glass workspace preview.',
  },
];
