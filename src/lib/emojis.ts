export type EmojiCategoryId =
  | 'recent'
  | 'smileys'
  | 'nature'
  | 'food'
  | 'activity'
  | 'travel'
  | 'objects'
  | 'symbols'
  | 'flags';

export interface EmojiEntry {
  char: string;
  name: string;
  aliases?: string[];
  keywords?: string[];
  category: Exclude<EmojiCategoryId, 'recent'>;
  skinTone?: boolean;
}

export interface EmojiCategoryMeta {
  id: EmojiCategoryId;
  label: string;
}

export const EMOJI_CATEGORIES: EmojiCategoryMeta[] = [
  { id: 'recent', label: 'Frequently Used' },
  { id: 'smileys', label: 'Smileys & People' },
  { id: 'nature', label: 'Animals & Nature' },
  { id: 'food', label: 'Food & Drink' },
  { id: 'activity', label: 'Activities' },
  { id: 'travel', label: 'Travel & Places' },
  { id: 'objects', label: 'Objects' },
  { id: 'symbols', label: 'Symbols' },
  { id: 'flags', label: 'Flags' },
];

export const SKIN_TONES: { id: number; label: string; modifier: string; swatch: string }[] = [
  { id: 0, label: 'Default', modifier: '', swatch: '#FFCC4D' },
  { id: 1, label: 'Light', modifier: '\u{1F3FB}', swatch: '#F7DECE' },
  { id: 2, label: 'Medium-Light', modifier: '\u{1F3FC}', swatch: '#F3D2A2' },
  { id: 3, label: 'Medium', modifier: '\u{1F3FD}', swatch: '#D5AB88' },
  { id: 4, label: 'Medium-Dark', modifier: '\u{1F3FE}', swatch: '#AF7E57' },
  { id: 5, label: 'Dark', modifier: '\u{1F3FF}', swatch: '#7C533E' },
];

export function applySkinTone(emoji: EmojiEntry, toneIndex: number): string {
  if (!emoji.skinTone || toneIndex <= 0 || toneIndex >= SKIN_TONES.length) {
    return emoji.char;
  }
  const mod = SKIN_TONES[toneIndex].modifier;
  const clean = emoji.char.replace(/\uFE0F/g, '');
  if (clean.includes('\u200D')) {
    const parts = clean.split('\u200D');
    return `${parts[0]}${mod}\u200D${parts.slice(1).join('\u200D')}`;
  }
  return `${clean}${mod}`;
}

const RAW_EMOJIS: EmojiEntry[] = [
  // Smileys & Emotion
  { char: '😀', name: 'grinning', keywords: ['happy', 'smile', 'face'], category: 'smileys' },
  { char: '😃', name: 'smiley', keywords: ['happy', 'joy'], category: 'smileys' },
  { char: '😄', name: 'smile', keywords: ['happy', 'joy', 'laugh'], category: 'smileys' },
  { char: '😁', name: 'grin', keywords: ['happy', 'teeth'], category: 'smileys' },
  { char: '😆', name: 'laughing', aliases: ['satisfied'], keywords: ['haha', 'lol'], category: 'smileys' },
  { char: '😅', name: 'sweat_smile', keywords: ['phew', 'nervous', 'laugh'], category: 'smileys' },
  { char: '🤣', name: 'rofl', keywords: ['lol', 'lmao', 'laugh'], category: 'smileys' },
  { char: '😂', name: 'joy', keywords: ['lol', 'tears', 'laugh', 'crying'], category: 'smileys' },
  { char: '🙂', name: 'slightly_smiling_face', keywords: ['smile'], category: 'smileys' },
  { char: '🙃', name: 'upside_down', keywords: ['silly', 'sarcasm'], category: 'smileys' },
  { char: '🫠', name: 'melting_face', keywords: ['melt', 'hot', 'embarrassed'], category: 'smileys' },
  { char: '😉', name: 'wink', keywords: ['flirt'], category: 'smileys' },
  { char: '😊', name: 'blush', keywords: ['happy', 'warm'], category: 'smileys' },
  { char: '😇', name: 'innocent', keywords: ['angel', 'halo'], category: 'smileys' },
  { char: '🥰', name: 'smiling_face_with_3_hearts', aliases: ['love_hearts'], keywords: ['love', 'adore'], category: 'smileys' },
  { char: '😍', name: 'heart_eyes', keywords: ['love', 'crush'], category: 'smileys' },
  { char: '🤩', name: 'star_struck', keywords: ['wow', 'amazed'], category: 'smileys' },
  { char: '😘', name: 'kissing_heart', keywords: ['kiss', 'love'], category: 'smileys' },
  { char: '😋', name: 'yum', keywords: ['delicious', 'tasty'], category: 'smileys' },
  { char: '😛', name: 'stuck_out_tongue', keywords: ['tongue', 'playful'], category: 'smileys' },
  { char: '😜', name: 'stuck_out_tongue_winking_eye', keywords: ['wink', 'crazy'], category: 'smileys' },
  { char: '🤪', name: 'zany_face', keywords: ['goofy', 'wild'], category: 'smileys' },
  { char: '🤑', name: 'money_mouth', keywords: ['rich', 'dollar'], category: 'smileys' },
  { char: '🤗', name: 'hugging', keywords: ['hug'], category: 'smileys' },
  { char: '🤭', name: 'hand_over_mouth', keywords: ['oops', 'giggle'], category: 'smileys' },
  { char: '🫢', name: 'face_with_open_eyes_and_hand_over_mouth', aliases: ['gasp'], keywords: ['shock', 'omg'], category: 'smileys' },
  { char: '🫣', name: 'peeking_eye', aliases: ['peek'], keywords: ['shy', 'scared'], category: 'smileys' },
  { char: '🤫', name: 'shushing_face', aliases: ['shh'], keywords: ['quiet', 'secret'], category: 'smileys' },
  { char: '🤔', name: 'thinking', keywords: ['hmm', 'wonder', 'thonk'], category: 'smileys' },
  { char: '🫡', name: 'saluting_face', aliases: ['salute'], keywords: ['respect', 'o7'], category: 'smileys' },
  { char: '🤐', name: 'zipper_mouth', keywords: ['quiet', 'secret'], category: 'smileys' },
  { char: '🤨', name: 'raised_eyebrow', keywords: ['sus', 'doubt', 'rock'], category: 'smileys' },
  { char: '😐', name: 'neutral_face', keywords: ['meh', 'blank'], category: 'smileys' },
  { char: '😑', name: 'expressionless', keywords: ['deadpan'], category: 'smileys' },
  { char: '😶', name: 'no_mouth', keywords: ['speechless', 'silent'], category: 'smileys' },
  { char: '🫥', name: 'dotted_line_face', keywords: ['invisible', 'introvert'], category: 'smileys' },
  { char: '😏', name: 'smirk', keywords: ['smug', 'flirt'], category: 'smileys' },
  { char: '😒', name: 'unamused', keywords: ['annoyed', 'meh'], category: 'smileys' },
  { char: '🙄', name: 'roll_eyes', keywords: ['eyeroll', 'whatever'], category: 'smileys' },
  { char: '😬', name: 'grimacing', keywords: ['awkward', 'yikes'], category: 'smileys' },
  { char: '😮‍💨', name: 'face_exhaling', aliases: ['sigh'], keywords: ['relief', 'phew'], category: 'smileys' },
  { char: '🤥', name: 'lying_face', keywords: ['pinocchio', 'cap'], category: 'smileys' },
  { char: '😌', name: 'relieved', keywords: ['calm', 'peace'], category: 'smileys' },
  { char: '😔', name: 'pensive', keywords: ['sad', 'thoughtful'], category: 'smileys' },
  { char: '😪', name: 'sleepy', keywords: ['tired'], category: 'smileys' },
  { char: '🤤', name: 'drooling_face', keywords: ['hungry', 'want'], category: 'smileys' },
  { char: '😴', name: 'sleeping', keywords: ['sleep', 'zzz', 'tired'], category: 'smileys' },
  { char: '😷', name: 'mask', keywords: ['sick'], category: 'smileys' },
  { char: '🤒', name: 'thermometer_face', keywords: ['sick', 'fever'], category: 'smileys' },
  { char: '🤕', name: 'head_bandage', keywords: ['hurt', 'ouch'], category: 'smileys' },
  { char: '🤢', name: 'nauseated_face', keywords: ['gross', 'sick'], category: 'smileys' },
  { char: '🤮', name: 'vomiting_face', keywords: ['barf', 'puke'], category: 'smileys' },
  { char: '🤧', name: 'sneezing_face', keywords: ['achoo'], category: 'smileys' },
  { char: '🥵', name: 'hot_face', keywords: ['heat', 'sweat'], category: 'smileys' },
  { char: '🥶', name: 'cold_face', keywords: ['freeze', 'ice'], category: 'smileys' },
  { char: '🥴', name: 'woozy_face', keywords: ['dizzy', 'drunk'], category: 'smileys' },
  { char: '😵', name: 'dizzy_face', keywords: ['ko', 'shock'], category: 'smileys' },
  { char: '🤯', name: 'exploding_head', aliases: ['mind_blown'], keywords: ['wow', 'shock'], category: 'smileys' },
  { char: '🤠', name: 'cowboy', keywords: ['yeehaw'], category: 'smileys' },
  { char: '🥳', name: 'partying_face', aliases: ['party'], keywords: ['celebrate', 'bday'], category: 'smileys' },
  { char: '🥸', name: 'disguised_face', keywords: ['incognito'], category: 'smileys' },
  { char: '😎', name: 'sunglasses', keywords: ['cool', 'chill'], category: 'smileys' },
  { char: '🤓', name: 'nerd', keywords: ['geek', 'glasses', 'actually'], category: 'smileys' },
  { char: '🧐', name: 'monocle_face', keywords: ['inspect', 'curious'], category: 'smileys' },
  { char: '😕', name: 'confused', keywords: ['unsure'], category: 'smileys' },
  { char: '🫤', name: 'face_with_diagonal_mouth', keywords: ['meh', 'skeptical'], category: 'smileys' },
  { char: '😟', name: 'worried', keywords: ['nervous'], category: 'smileys' },
  { char: '🙁', name: 'slightly_frowning_face', keywords: ['sad'], category: 'smileys' },
  { char: '😮', name: 'open_mouth', keywords: ['surprised', 'pog'], category: 'smileys' },
  { char: '😯', name: 'hushed', keywords: ['shock'], category: 'smileys' },
  { char: '😲', name: 'astonished', keywords: ['amazed', 'gasp'], category: 'smileys' },
  { char: '😳', name: 'flushed', keywords: ['shy', 'embarrassed', 'blush'], category: 'smileys' },
  { char: '🥺', name: 'pleading_face', aliases: ['pleading'], keywords: ['puppy', 'please', 'uwu'], category: 'smileys' },
  { char: '🥹', name: 'holding_back_tears', keywords: ['emotional', 'proud'], category: 'smileys' },
  { char: '😦', name: 'frowning', keywords: ['sad'], category: 'smileys' },
  { char: '😨', name: 'fearful', keywords: ['scared'], category: 'smileys' },
  { char: '😰', name: 'cold_sweat', keywords: ['anxious'], category: 'smileys' },
  { char: '😥', name: 'disappointed_relieved', keywords: ['sad'], category: 'smileys' },
  { char: '😢', name: 'cry', keywords: ['sad', 'tear'], category: 'smileys' },
  { char: '😭', name: 'sob', keywords: ['cry', 'laugh', 'sad', 'bawl'], category: 'smileys' },
  { char: '😱', name: 'scream', keywords: ['omg', 'horror'], category: 'smileys' },
  { char: '😖', name: 'confounded', keywords: ['frustrated'], category: 'smileys' },
  { char: '😣', name: 'persevere', keywords: ['struggle'], category: 'smileys' },
  { char: '😞', name: 'disappointed', keywords: ['sad'], category: 'smileys' },
  { char: '😓', name: 'sweat', keywords: ['tired'], category: 'smileys' },
  { char: '😩', name: 'weary', keywords: ['exhausted'], category: 'smileys' },
  { char: '😫', name: 'tired_face', keywords: ['ugh'], category: 'smileys' },
  { char: '🥱', name: 'yawning_face', keywords: ['bored', 'sleepy'], category: 'smileys' },
  { char: '😤', name: 'triumph', keywords: ['hmph', 'mad'], category: 'smileys' },
  { char: '😡', name: 'rage', keywords: ['angry', 'mad'], category: 'smileys' },
  { char: '😠', name: 'angry', keywords: ['mad'], category: 'smileys' },
  { char: '🤬', name: 'cursing_face', aliases: ['symbols_over_mouth'], keywords: ['swear', 'mad'], category: 'smileys' },
  { char: '😈', name: 'smiling_imp', keywords: ['devil', 'evil'], category: 'smileys' },
  { char: '👿', name: 'imp', keywords: ['devil', 'angry'], category: 'smileys' },
  { char: '💀', name: 'skull', keywords: ['dead', 'lmao', 'rip'], category: 'smileys' },
  { char: '☠️', name: 'skull_crossbones', keywords: ['pirate', 'danger'], category: 'smileys' },
  { char: '💩', name: 'poop', aliases: ['hankey'], keywords: ['crap'], category: 'smileys' },
  { char: '🤡', name: 'clown', keywords: ['joker', 'fool'], category: 'smileys' },
  { char: '👹', name: 'japanese_ogre', keywords: ['oni', 'monster'], category: 'smileys' },
  { char: '👻', name: 'ghost', keywords: ['boo', 'spooky'], category: 'smileys' },
  { char: '👽', name: 'alien', keywords: ['ufo', 'space'], category: 'smileys' },
  { char: '👾', name: 'space_invader', keywords: ['game', 'retro'], category: 'smileys' },
  { char: '🤖', name: 'robot', keywords: ['bot', 'ai'], category: 'smileys' },
  { char: '😺', name: 'smiley_cat', keywords: ['cat'], category: 'smileys' },
  { char: '😹', name: 'joy_cat', keywords: ['cat', 'laugh'], category: 'smileys' },
  { char: '😻', name: 'heart_eyes_cat', keywords: ['cat', 'love'], category: 'smileys' },
  { char: '🙈', name: 'see_no_evil', keywords: ['monkey', 'shy'], category: 'smileys' },
  { char: '🙉', name: 'hear_no_evil', keywords: ['monkey'], category: 'smileys' },
  { char: '🙊', name: 'speak_no_evil', keywords: ['monkey', 'oops'], category: 'smileys' },
  { char: '🎅', name: 'santa', aliases: ['santa_claus'], keywords: ['christmas', 'xmas', 'holiday', 'winter'], category: 'smileys', skinTone: true },
  { char: '🤶', name: 'mrs_claus', aliases: ['mother_christmas'], keywords: ['christmas', 'xmas', 'holiday'], category: 'smileys', skinTone: true },

  // Hands & People
  { char: '👋', name: 'wave', keywords: ['hello', 'hi', 'bye'], category: 'smileys', skinTone: true },
  { char: '🤚', name: 'raised_back_of_hand', keywords: ['stop'], category: 'smileys', skinTone: true },
  { char: '🖐️', name: 'hand_splayed', keywords: ['five'], category: 'smileys', skinTone: true },
  { char: '✋', name: 'raised_hand', keywords: ['stop', 'highfive'], category: 'smileys', skinTone: true },
  { char: '👌', name: 'ok_hand', keywords: ['nice', 'perfect'], category: 'smileys', skinTone: true },
  { char: '🤌', name: 'pinched_fingers', keywords: ['chef_kiss', 'italian'], category: 'smileys', skinTone: true },
  { char: '✌️', name: 'v', aliases: ['peace'], keywords: ['two', 'victory'], category: 'smileys', skinTone: true },
  { char: '🤞', name: 'fingers_crossed', keywords: ['luck', 'hope'], category: 'smileys', skinTone: true },
  { char: '🫰', name: 'hand_with_index_finger_and_thumb_crossed', keywords: ['finger_heart', 'money'], category: 'smileys', skinTone: true },
  { char: '🤟', name: 'love_you_gesture', keywords: ['ily'], category: 'smileys', skinTone: true },
  { char: '🤘', name: 'metal', keywords: ['rock'], category: 'smileys', skinTone: true },
  { char: '🤙', name: 'call_me', keywords: ['shaka'], category: 'smileys', skinTone: true },
  { char: '👈', name: 'point_left', keywords: ['left'], category: 'smileys', skinTone: true },
  { char: '👉', name: 'point_right', keywords: ['right'], category: 'smileys', skinTone: true },
  { char: '👆', name: 'point_up_2', keywords: ['up'], category: 'smileys', skinTone: true },
  { char: '👇', name: 'point_down', keywords: ['down'], category: 'smileys', skinTone: true },
  { char: '👍', name: 'thumbsup', aliases: ['+1', 'like'], keywords: ['yes', 'approve'], category: 'smileys', skinTone: true },
  { char: '👎', name: 'thumbsdown', aliases: ['-1', 'dislike'], keywords: ['no', 'bad'], category: 'smileys', skinTone: true },
  { char: '✊', name: 'fist', keywords: ['power'], category: 'smileys', skinTone: true },
  { char: '👊', name: 'punch', keywords: ['brofist'], category: 'smileys', skinTone: true },
  { char: '👏', name: 'clap', keywords: ['applause', 'bravo'], category: 'smileys', skinTone: true },
  { char: '🙌', name: 'raised_hands', keywords: ['hype', 'yay'], category: 'smileys', skinTone: true },
  { char: '🫶', name: 'heart_hands', keywords: ['love'], category: 'smileys', skinTone: true },
  { char: '🤝', name: 'handshake', keywords: ['deal', 'agree'], category: 'smileys' },
  { char: '🙏', name: 'pray', keywords: ['please', 'thanks', 'hope'], category: 'smileys', skinTone: true },
  { char: '💪', name: 'muscle', keywords: ['strong', 'flex', 'gym'], category: 'smileys', skinTone: true },
  { char: '🧠', name: 'brain', keywords: ['smart', 'big_brain'], category: 'smileys' },
  { char: '👀', name: 'eyes', keywords: ['look', 'watch', 'sus'], category: 'smileys' },
  { char: '👁️', name: 'eye', keywords: ['look'], category: 'smileys' },
  { char: '🫂', name: 'people_hugging', keywords: ['hug', 'comfort'], category: 'smileys' },
  { char: '💃', name: 'dancer', keywords: ['dance', 'party'], category: 'smileys', skinTone: true },
  { char: '🕺', name: 'man_dancing', keywords: ['dance', 'party'], category: 'smileys', skinTone: true },

  // Animals & Nature
  { char: '🐶', name: 'dog', keywords: ['puppy', 'pet'], category: 'nature' },
  { char: '🐱', name: 'cat', keywords: ['kitty', 'pet'], category: 'nature' },
  { char: '🐭', name: 'mouse', keywords: ['pet'], category: 'nature' },
  { char: '🐹', name: 'hamster', keywords: ['cute'], category: 'nature' },
  { char: '🐰', name: 'rabbit', keywords: ['bunny'], category: 'nature' },
  { char: '🦊', name: 'fox', keywords: ['animal'], category: 'nature' },
  { char: '🐻', name: 'bear', keywords: ['animal'], category: 'nature' },
  { char: '🐼', name: 'panda_face', keywords: ['bear'], category: 'nature' },
  { char: '🐻‍❄️', name: 'polar_bear', keywords: ['white'], category: 'nature' },
  { char: '🐨', name: 'koala', keywords: ['australia'], category: 'nature' },
  { char: '🐯', name: 'tiger', keywords: ['cat'], category: 'nature' },
  { char: '🦁', name: 'lion', keywords: ['king'], category: 'nature' },
  { char: '🐮', name: 'cow', keywords: ['moo'], category: 'nature' },
  { char: '🐷', name: 'pig', keywords: ['oink'], category: 'nature' },
  { char: '🐸', name: 'frog', keywords: ['pepe', 'ribbit'], category: 'nature' },
  { char: '🐵', name: 'monkey_face', keywords: ['ape'], category: 'nature' },
  { char: '🐔', name: 'chicken', keywords: ['bird'], category: 'nature' },
  { char: '🐧', name: 'penguin', keywords: ['linux', 'bird'], category: 'nature' },
  { char: '🐦', name: 'bird', keywords: ['tweet'], category: 'nature' },
  { char: '🦅', name: 'eagle', keywords: ['freedom'], category: 'nature' },
  { char: '🦆', name: 'duck', keywords: ['quack'], category: 'nature' },
  { char: '🦉', name: 'owl', keywords: ['wise', 'night'], category: 'nature' },
  { char: '🦇', name: 'bat', keywords: ['night', 'vampire'], category: 'nature' },
  { char: '🐺', name: 'wolf', keywords: ['dog'], category: 'nature' },
  { char: '🐴', name: 'horse', keywords: ['pony'], category: 'nature' },
  { char: '🦄', name: 'unicorn', keywords: ['magic'], category: 'nature' },
  { char: '🐝', name: 'bee', keywords: ['honey', 'buzz'], category: 'nature' },
  { char: '🦋', name: 'butterfly', keywords: ['pretty'], category: 'nature' },
  { char: '🐢', name: 'turtle', keywords: ['slow'], category: 'nature' },
  { char: '🐍', name: 'snake', keywords: ['python'], category: 'nature' },
  { char: '🦖', name: 't_rex', keywords: ['dino', 'dinosaur'], category: 'nature' },
  { char: '🦕', name: 'sauropod', keywords: ['dino'], category: 'nature' },
  { char: '🐙', name: 'octopus', keywords: ['sea'], category: 'nature' },
  { char: '🦈', name: 'shark', keywords: ['ocean'], category: 'nature' },
  { char: '🐳', name: 'whale', keywords: ['ocean'], category: 'nature' },
  { char: '🐬', name: 'dolphin', keywords: ['sea'], category: 'nature' },
  { char: '🐟', name: 'fish', keywords: ['sea'], category: 'nature' },
  { char: '🐉', name: 'dragon', keywords: ['fantasy'], category: 'nature' },
  { char: '🌸', name: 'cherry_blossom', keywords: ['flower', 'sakura', 'spring'], category: 'nature' },
  { char: '🌹', name: 'rose', keywords: ['flower', 'love'], category: 'nature' },
  { char: '🌻', name: 'sunflower', keywords: ['flower'], category: 'nature' },
  { char: '🌺', name: 'hibiscus', keywords: ['flower'], category: 'nature' },
  { char: '🌷', name: 'tulip', keywords: ['flower'], category: 'nature' },
  { char: '🌱', name: 'seedling', keywords: ['plant', 'sprout'], category: 'nature' },
  { char: '🌲', name: 'evergreen_tree', keywords: ['pine', 'forest'], category: 'nature' },
  { char: '🌴', name: 'palm_tree', keywords: ['beach', 'tropical'], category: 'nature' },
  { char: '🌵', name: 'cactus', keywords: ['desert'], category: 'nature' },
  { char: '🍀', name: 'four_leaf_clover', keywords: ['luck'], category: 'nature' },
  { char: '🍁', name: 'maple_leaf', keywords: ['autumn', 'canada'], category: 'nature' },
  { char: '🍄', name: 'mushroom', keywords: ['shroom'], category: 'nature' },
  { char: '🌍', name: 'earth_africa', aliases: ['earth'], keywords: ['world', 'globe'], category: 'nature' },
  { char: '🌕', name: 'full_moon', aliases: ['moon'], keywords: ['night'], category: 'nature' },
  { char: '🌙', name: 'crescent_moon', keywords: ['night'], category: 'nature' },
  { char: '☀️', name: 'sunny', aliases: ['sun'], keywords: ['weather'], category: 'nature' },
  { char: '⭐', name: 'star', keywords: ['favorite'], category: 'nature' },
  { char: '🌟', name: 'star2', keywords: ['glow', 'shine'], category: 'nature' },
  { char: '⚡', name: 'zap', aliases: ['lightning'], keywords: ['fast', 'energy'], category: 'nature' },
  { char: '🔥', name: 'fire', aliases: ['lit', 'flame'], keywords: ['hot', 'cool'], category: 'nature' },
  { char: '🌈', name: 'rainbow', keywords: ['pride'], category: 'nature' },
  { char: '☁️', name: 'cloud', keywords: ['weather'], category: 'nature' },
  { char: '❄️', name: 'snowflake', keywords: ['cold', 'snow', 'winter', 'christmas', 'xmas'], category: 'nature' },
  { char: '☃️', name: 'snowman2', aliases: ['snowman_with_snow'], keywords: ['snow', 'winter', 'christmas', 'frosty'], category: 'nature' },
  { char: '⛄', name: 'snowman', keywords: ['snow', 'winter', 'christmas', 'frosty'], category: 'nature' },
  { char: '🦌', name: 'deer', aliases: ['reindeer', 'rudolph'], keywords: ['christmas', 'winter', 'santa'], category: 'nature' },
  { char: '💧', name: 'droplet', keywords: ['water'], category: 'nature' },
  { char: '🌊', name: 'ocean', aliases: ['wave_ocean'], keywords: ['water', 'surf'], category: 'nature' },

  // Food & Drink
  { char: '🍎', name: 'apple', keywords: ['fruit', 'red'], category: 'food' },
  { char: '🍏', name: 'green_apple', keywords: ['fruit'], category: 'food' },
  { char: '🍊', name: 'tangerine', aliases: ['orange'], keywords: ['fruit'], category: 'food' },
  { char: '🍋', name: 'lemon', keywords: ['sour'], category: 'food' },
  { char: '🍌', name: 'banana', keywords: ['fruit'], category: 'food' },
  { char: '🍉', name: 'watermelon', keywords: ['summer'], category: 'food' },
  { char: '🍇', name: 'grapes', keywords: ['fruit'], category: 'food' },
  { char: '🍓', name: 'strawberry', keywords: ['berry'], category: 'food' },
  { char: '🍒', name: 'cherries', keywords: ['fruit'], category: 'food' },
  { char: '🍑', name: 'peach', keywords: ['fruit'], category: 'food' },
  { char: '🥭', name: 'mango', keywords: ['fruit'], category: 'food' },
  { char: '🍍', name: 'pineapple', keywords: ['fruit'], category: 'food' },
  { char: '🥑', name: 'avocado', keywords: ['guac'], category: 'food' },
  { char: '🌶️', name: 'hot_pepper', keywords: ['spicy'], category: 'food' },
  { char: '🍞', name: 'bread', keywords: ['toast'], category: 'food' },
  { char: '🥐', name: 'croissant', keywords: ['pastry'], category: 'food' },
  { char: '🥞', name: 'pancakes', keywords: ['breakfast'], category: 'food' },
  { char: '🧀', name: 'cheese', keywords: ['dairy'], category: 'food' },
  { char: '🥓', name: 'bacon', keywords: ['breakfast'], category: 'food' },
  { char: '🍔', name: 'hamburger', aliases: ['burger'], keywords: ['fast_food'], category: 'food' },
  { char: '🍟', name: 'fries', keywords: ['chips'], category: 'food' },
  { char: '🍕', name: 'pizza', keywords: ['slice', 'party'], category: 'food' },
  { char: '🌭', name: 'hotdog', keywords: ['food'], category: 'food' },
  { char: '🥪', name: 'sandwich', keywords: ['lunch'], category: 'food' },
  { char: '🌮', name: 'taco', keywords: ['mexican'], category: 'food' },
  { char: '🌯', name: 'burrito', keywords: ['wrap'], category: 'food' },
  { char: '🍜', name: 'ramen', keywords: ['noodles', 'soup'], category: 'food' },
  { char: '🍣', name: 'sushi', keywords: ['japanese'], category: 'food' },
  { char: '🍙', name: 'rice_ball', keywords: ['onigiri'], category: 'food' },
  { char: '🍿', name: 'popcorn', keywords: ['movie', 'drama'], category: 'food' },
  { char: '🍦', name: 'icecream', keywords: ['dessert'], category: 'food' },
  { char: '🍩', name: 'doughnut', aliases: ['donut'], keywords: ['sweet'], category: 'food' },
  { char: '🍪', name: 'cookie', keywords: ['sweet', 'snack'], category: 'food' },
  { char: '🎂', name: 'birthday', keywords: ['cake', 'party'], category: 'food' },
  { char: '🍰', name: 'cake', keywords: ['dessert'], category: 'food' },
  { char: '🧁', name: 'cupcake', keywords: ['dessert'], category: 'food' },
  { char: '🍫', name: 'chocolate_bar', keywords: ['candy'], category: 'food' },
  { char: '🍬', name: 'candy', keywords: ['sweet'], category: 'food' },
  { char: '🍭', name: 'lollipop', keywords: ['sweet'], category: 'food' },
  { char: '☕', name: 'coffee', keywords: ['espresso', 'morning', 'cafe'], category: 'food' },
  { char: '🍵', name: 'tea', keywords: ['matcha'], category: 'food' },
  { char: '🧋', name: 'bubble_tea', aliases: ['boba'], keywords: ['drink'], category: 'food' },
  { char: '🍺', name: 'beer', keywords: ['drink'], category: 'food' },
  { char: '🍻', name: 'beers', keywords: ['cheers'], category: 'food' },
  { char: '🥂', name: 'clinking_glasses', aliases: ['cheers'], keywords: ['toast', 'celebrate'], category: 'food' },
  { char: '🍷', name: 'wine_glass', keywords: ['drink'], category: 'food' },
  { char: '🍸', name: 'cocktail', keywords: ['drink'], category: 'food' },
  { char: '🍾', name: 'champagne', keywords: ['celebrate'], category: 'food' },

  // Activities & Gaming
  { char: '⚽', name: 'soccer', keywords: ['football', 'sport'], category: 'activity' },
  { char: '🏀', name: 'basketball', keywords: ['hoops', 'sport'], category: 'activity' },
  { char: '🏈', name: 'football', keywords: ['nfl', 'sport'], category: 'activity' },
  { char: '⚾', name: 'baseball', keywords: ['sport'], category: 'activity' },
  { char: '🎾', name: 'tennis', keywords: ['sport'], category: 'activity' },
  { char: '🏐', name: 'volleyball', keywords: ['sport'], category: 'activity' },
  { char: '🎱', name: '8ball', keywords: ['pool', 'billiards'], category: 'activity' },
  { char: '🎮', name: 'video_game', aliases: ['gaming'], keywords: ['controller', 'play'], category: 'activity' },
  { char: '🕹️', name: 'joystick', keywords: ['arcade', 'game'], category: 'activity' },
  { char: '🎲', name: 'game_die', aliases: ['dice'], keywords: ['rng', 'roll'], category: 'activity' },
  { char: '🧩', name: 'jigsaw', aliases: ['puzzle'], category: 'activity' },
  { char: '♟️', name: 'chess_pawn', aliases: ['chess'], category: 'activity' },
  { char: '🎯', name: 'dart', keywords: ['target', 'bullseye'], category: 'activity' },
  { char: '🎳', name: 'bowling', keywords: ['strike'], category: 'activity' },
  { char: '🏆', name: 'trophy', keywords: ['winner', 'win', 'champ'], category: 'activity' },
  { char: '🥇', name: 'first_place', aliases: ['1st_place_medal'], keywords: ['gold', 'win'], category: 'activity' },
  { char: '🥈', name: 'second_place', aliases: ['2nd_place_medal'], keywords: ['silver'], category: 'activity' },
  { char: '🥉', name: 'third_place', aliases: ['3rd_place_medal'], keywords: ['bronze'], category: 'activity' },
  { char: '🏅', name: 'medal', keywords: ['award'], category: 'activity' },
  { char: '🎨', name: 'art', keywords: ['paint', 'draw', 'design'], category: 'activity' },
  { char: '🎵', name: 'musical_note', keywords: ['music', 'song'], category: 'activity' },
  { char: '🎶', name: 'notes', keywords: ['music', 'song'], category: 'activity' },
  { char: '🎤', name: 'microphone', keywords: ['sing', 'voice'], category: 'activity' },
  { char: '🎧', name: 'headphones', keywords: ['music', 'listen'], category: 'activity' },
  { char: '🎸', name: 'guitar', keywords: ['rock', 'music'], category: 'activity' },
  { char: '🎹', name: 'musical_keyboard', keywords: ['piano'], category: 'activity' },
  { char: '🥁', name: 'drum', keywords: ['beat'], category: 'activity' },
  { char: '🎬', name: 'clapper', keywords: ['movie', 'film'], category: 'activity' },
  { char: '🎟️', name: 'tickets', aliases: ['ticket'], keywords: ['event'], category: 'activity' },
  { char: '🎭', name: 'performing_arts', keywords: ['theater', 'drama'], category: 'activity' },
  { char: '🎄', name: 'christmas_tree', aliases: ['xmas_tree'], keywords: ['christmas', 'xmas', 'holiday', 'pine', 'winter'], category: 'activity' },
  { char: '🎁', name: 'gift', aliases: ['present'], keywords: ['present', 'birthday', 'christmas', 'xmas'], category: 'activity' },
  { char: '🛷', name: 'sled', aliases: ['sleigh'], keywords: ['christmas', 'snow', 'winter', 'santa'], category: 'activity' },
  { char: '🎈', name: 'balloon', keywords: ['party'], category: 'activity' },
  { char: '🎉', name: 'tada', aliases: ['party_popper'], keywords: ['celebrate', 'congrats', 'gg'], category: 'activity' },
  { char: '🎊', name: 'confetti_ball', keywords: ['celebrate'], category: 'activity' },

  // Travel & Places
  { char: '🚗', name: 'car', aliases: ['red_car'], keywords: ['drive'], category: 'travel' },
  { char: '🚕', name: 'taxi', keywords: ['cab'], category: 'travel' },
  { char: '🏎️', name: 'race_car', keywords: ['fast', 'f1'], category: 'travel' },
  { char: '🚓', name: 'police_car', keywords: ['cop', 'siren'], category: 'travel' },
  { char: '🚑', name: 'ambulance', keywords: ['medic'], category: 'travel' },
  { char: '🚒', name: 'fire_engine', keywords: ['truck'], category: 'travel' },
  { char: '🚲', name: 'bike', keywords: ['bicycle'], category: 'travel' },
  { char: '🏍️', name: 'motorcycle', keywords: ['moto'], category: 'travel' },
  { char: '🚀', name: 'rocket', keywords: ['launch', 'ship', 'moon'], category: 'travel' },
  { char: '🛸', name: 'flying_saucer', aliases: ['ufo'], keywords: ['alien'], category: 'travel' },
  { char: '✈️', name: 'airplane', keywords: ['flight', 'travel'], category: 'travel' },
  { char: '🚁', name: 'helicopter', keywords: 'fly' as unknown as string[], category: 'travel' },
  { char: '⛵', name: 'sailboat', keywords: ['boat'], category: 'travel' },
  { char: '🚢', name: 'ship', keywords: ['cruise'], category: 'travel' },
  { char: '⚓', name: 'anchor', keywords: ['sea'], category: 'travel' },
  { char: '🏠', name: 'house', keywords: ['home'], category: 'travel' },
  { char: '🏢', name: 'office', keywords: ['building'], category: 'travel' },
  { char: '🏰', name: 'european_castle', aliases: ['castle'], keywords: ['king'], category: 'travel' },
  { char: '🏖️', name: 'beach', keywords: ['vacation', 'summer'], category: 'travel' },
  { char: '🏝️', name: 'desert_island', keywords: ['island'], category: 'travel' },
  { char: '🏔️', name: 'mountain_snow', keywords: ['mountain'], category: 'travel' },
  { char: '🌋', name: 'volcano', keywords: ['lava'], category: 'travel' },
  { char: '🌅', name: 'sunrise', keywords: ['morning'], category: 'travel' },
  { char: '🌆', name: 'city_sunset', keywords: ['evening'], category: 'travel' },
  { char: '🌃', name: 'night_with_stars', keywords: ['city', 'night'], category: 'travel' },
  { char: '🌌', name: 'milky_way', keywords: ['galaxy', 'space'], category: 'travel' },

  // Objects
  { char: '👑', name: 'crown', keywords: ['king', 'queen', 'royal', 'boss'], category: 'objects' },
  { char: '💎', name: 'gem', aliases: ['diamond'], keywords: ['og', 'rich', 'crystal'], category: 'objects' },
  { char: '💍', name: 'ring', keywords: ['wedding'], category: 'objects' },
  { char: '👓', name: 'eyeglasses', keywords: ['glasses'], category: 'objects' },
  { char: '🕶️', name: 'dark_sunglasses', keywords: ['cool'], category: 'objects' },
  { char: '⌚', name: 'watch', keywords: ['time'], category: 'objects' },
  { char: '📱', name: 'iphone', aliases: ['phone'], keywords: ['mobile'], category: 'objects' },
  { char: '💻', name: 'laptop', aliases: ['computer'], keywords: ['code', 'dev', 'mac'], category: 'objects' },
  { char: '🖥️', name: 'desktop', keywords: ['pc', 'monitor'], category: 'objects' },
  { char: '⌨️', name: 'keyboard', keywords: ['type', 'code'], category: 'objects' },
  { char: '🖱️', name: 'computer_mouse', keywords: ['click'], category: 'objects' },
  { char: '📷', name: 'camera', keywords: ['photo'], category: 'objects' },
  { char: '📸', name: 'camera_flash', keywords: ['caught_in_4k', 'snap'], category: 'objects' },
  { char: '📺', name: 'tv', keywords: ['watch'], category: 'objects' },
  { char: '💡', name: 'bulb', aliases: ['idea'], keywords: ['light'], category: 'objects' },
  { char: '🔦', name: 'flashlight', keywords: ['light'], category: 'objects' },
  { char: '🕯️', name: 'candle', keywords: ['light', 'christmas', 'cozy'], category: 'objects' },
  { char: '🧣', name: 'scarf', keywords: ['winter', 'cold', 'cozy', 'christmas'], category: 'objects' },
  { char: '🧤', name: 'gloves', keywords: ['winter', 'cold', 'snow'], category: 'objects' },
  { char: '🧦', name: 'socks', aliases: ['stocking'], keywords: ['christmas', 'cozy'], category: 'objects' },
  { char: '🥛', name: 'milk', aliases: ['glass_of_milk'], keywords: ['santa', 'cookies', 'christmas'], category: 'objects' },
  { char: '💰', name: 'moneybag', keywords: ['cash', 'rich'], category: 'objects' },
  { char: '💵', name: 'dollar', keywords: ['money', 'cash'], category: 'objects' },
  { char: '💳', name: 'credit_card', keywords: ['pay'], category: 'objects' },
  { char: '🔧', name: 'wrench', keywords: ['tool', 'fix'], category: 'objects' },
  { char: '🔨', name: 'hammer', keywords: ['ban', 'build'], category: 'objects' },
  { char: '⚙️', name: 'gear', keywords: ['settings', 'config'], category: 'objects' },
  { char: '🛡️', name: 'shield', keywords: ['mod', 'protect', 'staff'], category: 'objects' },
  { char: '⚔️', name: 'crossed_swords', keywords: ['battle', 'pvp'], category: 'objects' },
  { char: '🔗', name: 'link', keywords: ['url'], category: 'objects' },
  { char: '✂️', name: 'scissors', keywords: ['cut'], category: 'objects' },
  { char: '🔒', name: 'lock', keywords: ['private', 'secure'], category: 'objects' },
  { char: '🔓', name: 'unlock', keywords: ['open'], category: 'objects' },
  { char: '🔑', name: 'key', keywords: ['password', 'access'], category: 'objects' },
  { char: '🔔', name: 'bell', keywords: ['notify', 'ping'], category: 'objects' },
  { char: '📢', name: 'loudspeaker', aliases: ['announce'], keywords: ['mega'], category: 'objects' },
  { char: '🔍', name: 'mag', aliases: ['search'], keywords: ['find'], category: 'objects' },
  { char: '📚', name: 'books', keywords: ['study', 'read'], category: 'objects' },
  { char: '📝', name: 'memo', aliases: ['note'], keywords: ['write'], category: 'objects' },
  { char: '✏️', name: 'pencil2', aliases: ['pencil'], keywords: ['edit'], category: 'objects' },
  { char: '📌', name: 'pushpin', aliases: ['pin'], keywords: ['stick'], category: 'objects' },
  { char: '📅', name: 'date', aliases: ['calendar'], keywords: ['schedule'], category: 'objects' },
  { char: '✉️', name: 'envelope', aliases: ['mail'], keywords: ['dm'], category: 'objects' },
  { char: '📦', name: 'package', keywords: ['box', 'ship'], category: 'objects' },
  { char: '🗑️', name: 'wastebasket', aliases: ['trash'], keywords: ['delete'], category: 'objects' },
  { char: '⏳', name: 'hourglass', keywords: ['wait', 'time'], category: 'objects' },
  { char: '⏰', name: 'alarm_clock', keywords: ['time'], category: 'objects' },

  // Symbols
  { char: '❤️', name: 'heart', aliases: ['red_heart'], keywords: ['love', 'like'], category: 'symbols' },
  { char: '🧡', name: 'orange_heart', keywords: ['love'], category: 'symbols' },
  { char: '💛', name: 'yellow_heart', keywords: ['love'], category: 'symbols' },
  { char: '💚', name: 'green_heart', keywords: ['love'], category: 'symbols' },
  { char: '🩵', name: 'light_blue_heart', keywords: ['love'], category: 'symbols' },
  { char: '💙', name: 'blue_heart', keywords: ['love'], category: 'symbols' },
  { char: '💜', name: 'purple_heart', keywords: ['love'], category: 'symbols' },
  { char: '🖤', name: 'black_heart', keywords: ['love'], category: 'symbols' },
  { char: '🤍', name: 'white_heart', keywords: ['love', 'pure'], category: 'symbols' },
  { char: '🤎', name: 'brown_heart', keywords: ['love'], category: 'symbols' },
  { char: '💔', name: 'broken_heart', keywords: ['sad'], category: 'symbols' },
  { char: '💖', name: 'sparkling_heart', keywords: ['love'], category: 'symbols' },
  { char: '💗', name: 'heartpulse', keywords: ['love'], category: 'symbols' },
  { char: '💓', name: 'heartbeat', keywords: ['love'], category: 'symbols' },
  { char: '💞', name: 'revolving_hearts', keywords: ['love'], category: 'symbols' },
  { char: '💕', name: 'two_hearts', keywords: ['love'], category: 'symbols' },
  { char: '❤️‍🔥', name: 'heart_on_fire', keywords: ['passion', 'love'], category: 'symbols' },
  { char: '✨', name: 'sparkles', keywords: ['shine', 'magic', 'clean'], category: 'symbols' },
  { char: '💯', name: '100', aliases: ['hundred'], keywords: ['facts', 'real', 'true'], category: 'symbols' },
  { char: '💥', name: 'boom', aliases: ['collision'], keywords: ['explode'], category: 'symbols' },
  { char: '💫', name: 'dizzy', keywords: ['star'], category: 'symbols' },
  { char: '💢', name: 'anger', keywords: ['mad'], category: 'symbols' },
  { char: '💦', name: 'sweat_drops', keywords: ['water'], category: 'symbols' },
  { char: '💨', name: 'dash', keywords: ['fast', 'run'], category: 'symbols' },
  { char: '💤', name: 'zzz', keywords: ['sleep'], category: 'symbols' },
  { char: '💬', name: 'speech_balloon', keywords: ['chat', 'talk'], category: 'symbols' },
  { char: '💭', name: 'thought_balloon', keywords: ['think'], category: 'symbols' },
  { char: '✅', name: 'white_check_mark', aliases: ['check'], keywords: ['yes', 'done', 'verified'], category: 'symbols' },
  { char: '✔️', name: 'heavy_check_mark', keywords: ['yes'], category: 'symbols' },
  { char: '❌', name: 'x', aliases: ['cross'], keywords: ['no', 'wrong', 'cancel'], category: 'symbols' },
  { char: '⚠️', name: 'warning', keywords: ['alert', 'caution'], category: 'symbols' },
  { char: '🚫', name: 'no_entry_sign', aliases: ['ban'], keywords: ['stop', 'forbidden'], category: 'symbols' },
  { char: '❓', name: 'question', keywords: ['what'], category: 'symbols' },
  { char: '❗', name: 'exclamation', keywords: ['alert'], category: 'symbols' },
  { char: '‼️', name: 'bangbang', keywords: ['shock'], category: 'symbols' },
  { char: '⁉️', name: 'interrobang', keywords: ['what'], category: 'symbols' },
  { char: '♾️', name: 'infinity', keywords: ['forever'], category: 'symbols' },
  { char: '♻️', name: 'recycle', keywords: ['green'], category: 'symbols' },
  { char: '🆕', name: 'new', keywords: ['fresh'], category: 'symbols' },
  { char: '🆒', name: 'cool', keywords: ['nice'], category: 'symbols' },
  { char: '🆗', name: 'ok', keywords: ['yes'], category: 'symbols' },
  { char: '🆙', name: 'up', keywords: ['level'], category: 'symbols' },
  { char: '🔝', name: 'top', keywords: ['best'], category: 'symbols' },
  { char: '🆘', name: 'sos', keywords: ['help'], category: 'symbols' },
  { char: '🔴', name: 'red_circle', keywords: ['dot'], category: 'symbols' },
  { char: '🟠', name: 'orange_circle', keywords: ['dot'], category: 'symbols' },
  { char: '🟡', name: 'yellow_circle', keywords: ['dot'], category: 'symbols' },
  { char: '🟢', name: 'green_circle', keywords: ['online', 'dot'], category: 'symbols' },
  { char: '🔵', name: 'blue_circle', keywords: ['dot'], category: 'symbols' },
  { char: '🟣', name: 'purple_circle', keywords: ['dot'], category: 'symbols' },
  { char: '⚫', name: 'black_circle', keywords: ['dot'], category: 'symbols' },
  { char: '⚪', name: 'white_circle', keywords: ['dot'], category: 'symbols' },
  { char: '⬆️', name: 'arrow_up', keywords: ['up'], category: 'symbols' },
  { char: '⬇️', name: 'arrow_down', keywords: ['down'], category: 'symbols' },
  { char: '⬅️', name: 'arrow_left', keywords: ['left'], category: 'symbols' },
  { char: '➡️', name: 'arrow_right', keywords: ['right'], category: 'symbols' },
  { char: '🔄', name: 'arrows_counterclockwise', aliases: ['refresh'], keywords: ['sync'], category: 'symbols' },
  { char: '🎵', name: 'eight_note', aliases: ['music'], keywords: ['song'], category: 'symbols' },

  // Flags
  { char: '🏁', name: 'checkered_flag', keywords: ['race', 'finish'], category: 'flags' },
  { char: '🚩', name: 'triangular_flag_on_post', aliases: ['red_flag'], keywords: ['flag'], category: 'flags' },
  { char: '🏳️', name: 'white_flag', keywords: ['surrender'], category: 'flags' },
  { char: '🏴', name: 'black_flag', keywords: ['flag'], category: 'flags' },
  { char: '🏳️‍🌈', name: 'rainbow_flag', aliases: ['pride_flag'], keywords: ['lgbt'], category: 'flags' },
  { char: '🏴‍☠️', name: 'pirate_flag', keywords: ['pirate'], category: 'flags' },
  { char: '🇺🇸', name: 'flag_us', aliases: ['us'], keywords: ['america', 'usa'], category: 'flags' },
  { char: '🇬🇧', name: 'flag_gb', aliases: ['uk', 'gb'], keywords: ['britain', 'england'], category: 'flags' },
  { char: '🇨🇦', name: 'flag_ca', aliases: ['ca'], keywords: ['canada'], category: 'flags' },
  { char: '🇦🇺', name: 'flag_au', aliases: ['au'], keywords: ['australia'], category: 'flags' },
  { char: '🇩🇪', name: 'flag_de', aliases: ['de'], keywords: ['germany'], category: 'flags' },
  { char: '🇫🇷', name: 'flag_fr', aliases: ['fr'], keywords: ['france'], category: 'flags' },
  { char: '🇪🇸', name: 'flag_es', aliases: ['es'], keywords: ['spain'], category: 'flags' },
  { char: '🇮🇹', name: 'flag_it', aliases: ['it'], keywords: ['italy'], category: 'flags' },
  { char: '🇯🇵', name: 'flag_jp', aliases: ['jp'], keywords: ['japan'], category: 'flags' },
  { char: '🇰🇷', name: 'flag_kr', aliases: ['kr'], keywords: ['korea'], category: 'flags' },
  { char: '🇧🇷', name: 'flag_br', aliases: ['br'], keywords: ['brazil'], category: 'flags' },
  { char: '🇲🇽', name: 'flag_mx', aliases: ['mx'], keywords: ['mexico'], category: 'flags' },
  { char: '🇮🇳', name: 'flag_in', aliases: ['in'], keywords: ['india'], category: 'flags' },
  { char: '🇸🇪', name: 'flag_se', aliases: ['se'], keywords: ['sweden'], category: 'flags' },
  { char: '🇳🇴', name: 'flag_no', aliases: ['no'], keywords: ['norway'], category: 'flags' },
];

export const EMOJI_CATALOG: EmojiEntry[] = RAW_EMOJIS.map((entry) => ({
  ...entry,
  keywords: Array.isArray(entry.keywords)
    ? entry.keywords
    : typeof entry.keywords === 'string'
      ? [entry.keywords]
      : [],
}));

export const EMOJI_BY_SHORTCODE = new Map<string, EmojiEntry>();
for (const entry of EMOJI_CATALOG) {
  EMOJI_BY_SHORTCODE.set(entry.name.toLowerCase(), entry);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      EMOJI_BY_SHORTCODE.set(alias.toLowerCase(), entry);
    }
  }
}

export const DEFAULT_RECENT_EMOJIS = [
  '👍',
  '❤️',
  '😂',
  '🔥',
  '😭',
  '💀',
  '✨',
  '👀',
  '🎉',
  '💯',
  '🙏',
  '🚀',
];

const RECENT_STORAGE_KEY = 'talky_recent_emojis_v1';
const TONE_STORAGE_KEY = 'talky_emoji_skin_tone_v1';

export function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT_EMOJIS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_RECENT_EMOJIS;
    return parsed.filter((c): c is string => typeof c === 'string' && c.length > 0).slice(0, 24);
  } catch {
    return DEFAULT_RECENT_EMOJIS;
  }
}

export function recordRecentEmoji(char: string): string[] {
  const prev = loadRecentEmojis();
  const next = [char, ...prev.filter((c) => c !== char)].slice(0, 24);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function loadSavedSkinTone(): number {
  try {
    const raw = localStorage.getItem(TONE_STORAGE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isInteger(num) && num >= 0 && num < SKIN_TONES.length ? num : 0;
  } catch {
    return 0;
  }
}

export function saveSkinTone(toneIndex: number): void {
  try {
    localStorage.setItem(TONE_STORAGE_KEY, String(toneIndex));
  } catch {
    // Ignore storage errors
  }
}

export function getEmojiByShortcode(code: string): EmojiEntry | undefined {
  return EMOJI_BY_SHORTCODE.get(code.trim().toLowerCase());
}

export function searchEmojis(query: string, limit = 40): EmojiEntry[] {
  const q = query.trim().toLowerCase().replace(/^:+|:+$/g, '');
  if (!q) {
    return EMOJI_CATALOG.slice(0, limit);
  }

  const exact: EmojiEntry[] = [];
  const prefix: EmojiEntry[] = [];
  const contains: EmojiEntry[] = [];
  const keywordMatch: EmojiEntry[] = [];

  for (const entry of EMOJI_CATALOG) {
    const names = [entry.name.toLowerCase(), ...(entry.aliases || []).map((a) => a.toLowerCase())];
    if (names.some((n) => n === q)) {
      exact.push(entry);
    } else if (names.some((n) => n.startsWith(q))) {
      prefix.push(entry);
    } else if (names.some((n) => n.includes(q))) {
      contains.push(entry);
    } else if (entry.keywords?.some((k) => k.toLowerCase().includes(q))) {
      keywordMatch.push(entry);
    }
  }

  return [...exact, ...prefix, ...contains, ...keywordMatch].slice(0, limit);
}

export interface ActiveEmojiQueryMatch {
  query: string;
  startIndex: number;
  endIndex: number;
  isDoubleColon: boolean;
}

/**
 * Detects an in-progress `:shortcode` or `::` / `::shortcode` trigger right before the caret.
 */
export function extractActiveEmojiQuery(
  text: string,
  cursorPos: number,
): ActiveEmojiQueryMatch | null {
  const clamped = Math.max(0, Math.min(text.length, cursorPos));
  const before = text.slice(0, clamped);
  const match = before.match(/(?:^|[\s(])(::?)([a-zA-Z0-9_+-]{0,32})$/);
  if (!match) return null;

  const colons = match[1];
  const query = match[2];
  const isDoubleColon = colons.length === 2;

  // Single `:` requires at least 1 character typed (`:f`) so normal colons don't pop up
  // Double `::` pops up immediately even with 0 extra chars (`::` -> shows emojis!)
  if (!isDoubleColon && query.length === 0) {
    return null;
  }

  const triggerLen = colons.length + query.length;
  return {
    query,
    startIndex: clamped - triggerLen,
    endIndex: clamped,
    isDoubleColon,
  };
}

export const MAX_SERVER_EMOJIS = 5;
export const MAX_BOOSTED_SERVER_EMOJIS = 50;

export interface ServerCustomEmoji {
  id: string;
  name: string;
  url: string;
  animated?: boolean;
  createdBy?: string;
  createdAt?: number;
  serverId?: string;
  serverName?: string;
  serverIconUrl?: string | null;
}

export interface CustomEmojiSourceServer {
  id: string;
  name: string;
  iconUrl?: string | null;
  customEmojis?: ServerCustomEmoji[];
}

export function collectJoinedServerCustomEmojis(
  servers: CustomEmojiSourceServer[],
  activeServerId?: string | null,
): ServerCustomEmoji[] {
  if (!servers || servers.length === 0) return [];
  const orderedServers =
    activeServerId && servers.some((s) => s.id === activeServerId)
      ? [
          ...servers.filter((s) => s.id === activeServerId),
          ...servers.filter((s) => s.id !== activeServerId),
        ]
      : servers;

  const seenIds = new Set<string>();
  const collected: ServerCustomEmoji[] = [];
  for (const srv of orderedServers) {
    const emojis = srv.customEmojis;
    if (!emojis || emojis.length === 0) continue;
    for (const ce of emojis) {
      if (!ce?.id || !ce?.url || seenIds.has(ce.id)) continue;
      seenIds.add(ce.id);
      collected.push({
        ...ce,
        serverId: srv.id,
        serverName: srv.name,
        serverIconUrl: srv.iconUrl ?? null,
      });
    }
  }
  return collected;
}

export const CUSTOM_EMOJI_TOKEN_REGEX =
  /<:([a-zA-Z0-9_]{1,32}):([a-zA-Z0-9_-]{3,64})>/g;

export function sanitizeEmojiShortcode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

export function buildCustomEmojiToken(
  emoji: Pick<ServerCustomEmoji, 'id' | 'name'>,
): string {
  const safeName = sanitizeEmojiShortcode(emoji.name) || 'emoji';
  return `<:${safeName}:${emoji.id}>`;
}

export function parseCustomEmojiToken(
  token: string,
): { name: string; id: string } | null {
  const match = token.match(/^<:([a-zA-Z0-9_]{1,32}):([a-zA-Z0-9_-]{3,64})>$/);
  if (!match) return null;
  return { name: match[1], id: match[2] };
}

export function buildCustomReactionKey(emojiId: string): string {
  return `ce:${emojiId}`;
}

export function parseCustomReactionKey(
  key: string,
  customEmojis?: ServerCustomEmoji[],
): { id: string; emoji?: ServerCustomEmoji; label: string } | null {
  if (!key.startsWith('ce:')) return null;
  const id = key.slice(3).trim();
  if (!id) return null;
  const found = customEmojis?.find((e) => e.id === id);
  return {
    id,
    emoji: found,
    label: found ? `:${found.name}:` : ':custom_emoji:',
  };
}

export function getCustomEmojiByShortcode(
  code: string,
  customEmojis?: ServerCustomEmoji[],
): ServerCustomEmoji | undefined {
  if (!customEmojis || customEmojis.length === 0) return undefined;
  const clean = code.trim().toLowerCase();
  return customEmojis.find((e) => e.name.toLowerCase() === clean);
}

export function searchCustomEmojis(
  query: string,
  customEmojis?: ServerCustomEmoji[],
  limit = 20,
): ServerCustomEmoji[] {
  if (!customEmojis || customEmojis.length === 0) return [];
  const q = query.trim().toLowerCase().replace(/^:+|:+$/g, '');
  if (!q) return customEmojis.slice(0, limit);

  const exact: ServerCustomEmoji[] = [];
  const prefix: ServerCustomEmoji[] = [];
  const contains: ServerCustomEmoji[] = [];

  for (const entry of customEmojis) {
    const name = entry.name.toLowerCase();
    if (name === q) {
      exact.push(entry);
    } else if (name.startsWith(q)) {
      prefix.push(entry);
    } else if (name.includes(q)) {
      contains.push(entry);
    }
  }

  return [...exact, ...prefix, ...contains].slice(0, limit);
}

export function formatEmojiTokensForCopy(text: string): string {
  return text.replace(CUSTOM_EMOJI_TOKEN_REGEX, (_full, name: string) => `:${name}:`);
}

/**
 * Replaces completed `:shortcode:` and `::shortcode:` tokens with Unicode or custom server emojis.
 */
export function replaceEmojiShortcodes(
  text: string,
  customEmojis?: ServerCustomEmoji[],
): string {
  return text.replace(
    /(^|[\s(])::?([a-zA-Z0-9_+-]{1,32})::?(?=$|[\s.,!?;:)])/g,
    (full, prefix: string, code: string) => {
      const customFound = getCustomEmojiByShortcode(code, customEmojis);
      if (customFound) {
        return `${prefix}${buildCustomEmojiToken(customFound)}`;
      }
      const found = getEmojiByShortcode(code);
      if (!found) return full;
      return `${prefix}${found.char}`;
    },
  );
}

const U200D = '\u200D';
const UFE0Fg = /\uFE0F/g;

function toCodePoint(unicodeSurrogates: string): string {
  const parts: string[] = [];
  let c = 0;
  let p = 0;
  let i = 0;
  while (i < unicodeSurrogates.length) {
    c = unicodeSurrogates.charCodeAt(i++);
    if (p) {
      parts.push((0x10000 + ((p - 0xd800) << 10) + (c - 0xdc00)).toString(16));
      p = 0;
    } else if (0xd800 <= c && c <= 0xdbff) {
      p = c;
    } else {
      parts.push(c.toString(16));
    }
  }
  return parts.join('-');
}

export function emojiToTwemojiCodePoint(emoji: string): string {
  const cleaned = emoji.includes(U200D) ? emoji : emoji.replace(UFE0Fg, '');
  return toCodePoint(cleaned);
}

const TWEMOJI_CANDIDATES_CACHE = new Map<string, string[]>();
const PLAIN_EMOJI_SPLIT_CACHE = new Map<string, TextOrEmojiPart[]>();
const MAX_EMOJI_CACHE = 600;
const NON_ASCII_RE = /[^\x00-\x7F]/;

export function getTwemojiUrlCandidates(emoji: string): string[] {
  if (!emoji) return [];
  const cached = TWEMOJI_CANDIDATES_CACHE.get(emoji);
  if (cached) return cached;
  const primaryCp = emojiToTwemojiCodePoint(emoji);
  const strippedCp = toCodePoint(emoji.replace(UFE0Fg, ''));
  const rawCp = toCodePoint(emoji);

  const codepoints = Array.from(
    new Set([primaryCp, strippedCp, rawCp].filter((cp) => cp.length > 0)),
  );

  const urls: string[] = [];
  for (const cp of codepoints) {
    urls.push(`https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/${cp}.svg`);
  }
  for (const cp of codepoints) {
    urls.push(`https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/${cp}.svg`);
  }
  for (const cp of codepoints) {
    urls.push(`https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/${cp}.svg`);
  }
  if (TWEMOJI_CANDIDATES_CACHE.size >= MAX_EMOJI_CACHE) {
    const oldest = TWEMOJI_CANDIDATES_CACHE.keys().next().value;
    if (oldest !== undefined) TWEMOJI_CANDIDATES_CACHE.delete(oldest);
  }
  TWEMOJI_CANDIDATES_CACHE.set(emoji, urls);
  return urls;
}

export function getTwemojiUrl(emoji: string): string {
  const cp = emojiToTwemojiCodePoint(emoji);
  return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/${cp}.svg`;
}

export const EMOJI_TOKEN_REGEX =
  /(?:[\u{1F1E6}-\u{1F1FF}]{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])?)*)/gu;

export type TextOrEmojiPart =
  | { type: 'text'; value: string }
  | { type: 'emoji'; value: string }
  | {
      type: 'custom-emoji';
      value: string;
      id: string;
      name: string;
      url: string | null;
    };

function splitPlainTextByUnicodeEmojis(text: string): TextOrEmojiPart[] {
  if (!text) return [];
  if (!NON_ASCII_RE.test(text)) {
    return [{ type: 'text', value: text }];
  }
  const cacheable = text.length <= 240;
  if (cacheable) {
    const cached = PLAIN_EMOJI_SPLIT_CACHE.get(text);
    if (cached) return cached;
  }
  const parts: TextOrEmojiPart[] = [];
  EMOJI_TOKEN_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = EMOJI_TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'emoji', value: match[0] });
    lastIndex = EMOJI_TOKEN_REGEX.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }
  if (cacheable) {
    if (PLAIN_EMOJI_SPLIT_CACHE.size >= MAX_EMOJI_CACHE) {
      const oldest = PLAIN_EMOJI_SPLIT_CACHE.keys().next().value;
      if (oldest !== undefined) PLAIN_EMOJI_SPLIT_CACHE.delete(oldest);
    }
    PLAIN_EMOJI_SPLIT_CACHE.set(text, parts);
  }
  return parts;
}

export function splitTextByEmojis(
  text: string,
  customEmojis?: ServerCustomEmoji[],
): TextOrEmojiPart[] {
  if (!text) return [];
  if (!text.includes('<:')) {
    return splitPlainTextByUnicodeEmojis(text);
  }
  const customMap = new Map<string, ServerCustomEmoji>();
  if (customEmojis) {
    for (const ce of customEmojis) {
      customMap.set(ce.id, ce);
    }
  }

  const parts: TextOrEmojiPart[] = [];
  CUSTOM_EMOJI_TOKEN_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CUSTOM_EMOJI_TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(...splitPlainTextByUnicodeEmojis(text.slice(lastIndex, match.index)));
    }
    const name = match[1];
    const id = match[2];
    const found = customMap.get(id);
    parts.push({
      type: 'custom-emoji',
      value: match[0],
      id,
      name: found?.name || name,
      url: found?.url || null,
    });
    lastIndex = CUSTOM_EMOJI_TOKEN_REGEX.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(...splitPlainTextByUnicodeEmojis(text.slice(lastIndex)));
  }
  return parts;
}

export function isJumboEmojiOnly(
  text: string,
  customEmojis?: ServerCustomEmoji[],
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const parts = splitTextByEmojis(trimmed, customEmojis);
  let emojiCount = 0;
  for (const part of parts) {
    if (part.type === 'text') {
      if (part.value.trim().length > 0) return false;
    } else if (part.type === 'custom-emoji') {
      if (!part.url) return false;
      emojiCount += 1;
    } else {
      emojiCount += 1;
    }
  }
  return emojiCount >= 1 && emojiCount <= 6;
}

