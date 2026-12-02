import { dbOnValue, dbPush, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { ADMIN_EMAIL, isAdminUser } from './badges';
import { recordAdminLog } from './adminLogs';
import { DEFAULT_CROP, safeMediaUrl, type MediaCrop, type UserProfile } from './storage';

export type StaffQuestionType = 'tick' | 'multi-tick' | 'text' | 'textarea';

export interface StaffQuestion {
  id: string;
  number: number;
  section: string;
  type: StaffQuestionType;
  prompt: string;
  hint?: string;
  options?: string[];
  placeholder?: string;
  maxLength?: number;
}

export type StaffAnswerValue = string | string[];
export type StaffApplicationStatus = 'pending' | 'reviewed' | 'accepted' | 'declined';

export interface StaffApplicationRecord {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  answers: Record<string, StaffAnswerValue>;
  answeredCount: number;
  status: StaffApplicationStatus;
  adminNote: string;
  submittedAt: number;
  reviewedAt: number | null;
  reviewedBy: string | null;
  recipientEmail: string;
  assignedRankId?: string | null;
  assignedRankName?: string | null;
}

export const STAFF_APPLICATION_SECTIONS = [
  'Basics & Availability',
  'Experience & Community',
  'Moderation Scenarios',
  'Communication & Discretion',
  'Integrity & Commitment',
] as const;

export const STAFF_APPLICATION_QUESTIONS: StaffQuestion[] = [
  // Section 1: Basics & Availability (Q1 - Q10)
  {
    id: 'q1',
    number: 1,
    section: 'Basics & Availability',
    type: 'text',
    prompt: 'What name or nickname do you prefer staff to call you?',
    placeholder: 'e.g. Alex / @alex',
    maxLength: 80,
  },
  {
    id: 'q2',
    number: 2,
    section: 'Basics & Availability',
    type: 'text',
    prompt: 'What is your current time zone?',
    placeholder: 'e.g. EST (UTC-5), GMT, PST',
    maxLength: 60,
  },
  {
    id: 'q3',
    number: 3,
    section: 'Basics & Availability',
    type: 'tick',
    prompt: 'Which age bracket do you fall into?',
    options: ['13–15', '16–17', '18–21', '22+'],
  },
  {
    id: 'q4',
    number: 4,
    section: 'Basics & Availability',
    type: 'tick',
    prompt: 'How long have you been active in Talky or similar chat communities?',
    options: ['Less than 3 months', '3–12 months', '1–3 years', '3+ years'],
  },
  {
    id: 'q5',
    number: 5,
    section: 'Basics & Availability',
    type: 'tick',
    prompt: 'How many hours per week can you reliably dedicate to staffing?',
    options: ['3–6 hours', '6–12 hours', '12–20 hours', '20+ hours'],
  },
  {
    id: 'q6',
    number: 6,
    section: 'Basics & Availability',
    type: 'multi-tick',
    prompt: 'Which times of day (in your time zone) are you most active?',
    hint: 'Tick all that apply.',
    options: ['Morning', 'Afternoon', 'Evening', 'Late Night'],
  },
  {
    id: 'q7',
    number: 7,
    section: 'Basics & Availability',
    type: 'multi-tick',
    prompt: 'Which days of the week can you cover most consistently?',
    hint: 'Tick all that apply.',
    options: ['Weekdays (Mon–Fri)', 'Friday Night', 'Saturday', 'Sunday'],
  },
  {
    id: 'q8',
    number: 8,
    section: 'Basics & Availability',
    type: 'tick',
    prompt: 'What device(s) do you primarily use to check Talky?',
    options: ['Both Desktop & Mobile', 'Desktop primarily', 'Mobile primarily'],
  },
  {
    id: 'q9',
    number: 9,
    section: 'Basics & Availability',
    type: 'tick',
    prompt: 'Which staff role track interests you most right now?',
    options: [
      'Helper / New-Member Support',
      'Chat Moderator',
      'Community / Events Host',
      'Wherever needed most',
    ],
  },
  {
    id: 'q10',
    number: 10,
    section: 'Basics & Availability',
    type: 'text',
    prompt: 'Which language(s) can you read and moderate fluently?',
    placeholder: 'e.g. English, Spanish',
    maxLength: 100,
  },

  // Section 2: Experience & Community (Q11 - Q20)
  {
    id: 'q11',
    number: 11,
    section: 'Experience & Community',
    type: 'tick',
    prompt: 'Have you ever served as staff or moderator in an online community before?',
    options: [
      'Yes — currently staff elsewhere',
      'Yes — in the past',
      'No — this would be my first staff role',
    ],
  },
  {
    id: 'q12',
    number: 12,
    section: 'Experience & Community',
    type: 'textarea',
    prompt:
      'Summarize any previous moderation, community, or leadership experience (or explain what prepares you if this is your first time).',
    placeholder: 'Share server sizes, responsibilities, or transferable skills...',
    maxLength: 700,
  },
  {
    id: 'q13',
    number: 13,
    section: 'Experience & Community',
    type: 'multi-tick',
    prompt: 'Which community tasks have you handled before?',
    hint: 'Tick all that apply.',
    options: [
      'Welcoming & guiding new members',
      'De-escalating arguments in chat',
      'Issuing warns, timeouts, or bans',
      'Organizing channels & roles',
      'Reviewing member reports',
      'None yet — ready to learn',
    ],
  },
  {
    id: 'q14',
    number: 14,
    section: 'Experience & Community',
    type: 'tick',
    prompt: 'Have you ever received a warning, timeout, or ban on Talky or another server?',
    options: ['No — clean record', 'Yes — minor warning', 'Yes — timeout or ban'],
  },
  {
    id: 'q15',
    number: 15,
    section: 'Experience & Community',
    type: 'text',
    prompt:
      'If you ticked "Yes" above, briefly explain what happened and what changed (or write "N/A").',
    placeholder: 'N/A or brief explanation...',
    maxLength: 200,
  },
  {
    id: 'q16',
    number: 16,
    section: 'Experience & Community',
    type: 'tick',
    prompt: 'How familiar are you with Talky channels, roles, reactions, and settings?',
    options: ['Very familiar', 'Moderately familiar', 'Still learning the ropes'],
  },
  {
    id: 'q17',
    number: 17,
    section: 'Experience & Community',
    type: 'multi-tick',
    prompt: 'Which parts of Talky do you use most often?',
    hint: 'Tick all that apply.',
    options: [
      'Talky HQ channels',
      'Custom community servers',
      'Direct messages',
      'Profile customization & emojis',
    ],
  },
  {
    id: 'q18',
    number: 18,
    section: 'Experience & Community',
    type: 'text',
    prompt: 'In one sentence, what makes a chat community feel genuinely welcoming?',
    placeholder: 'Write your answer...',
    maxLength: 220,
  },
  {
    id: 'q19',
    number: 19,
    section: 'Experience & Community',
    type: 'textarea',
    prompt: 'Why do you want to join the Talky staff team specifically?',
    placeholder: 'What motivates you to help out here?',
    maxLength: 600,
  },
  {
    id: 'q20',
    number: 20,
    section: 'Experience & Community',
    type: 'textarea',
    prompt: 'What is one practical improvement you would love to see for Talky members?',
    placeholder: 'Could be community culture, events, onboarding, or organization...',
    maxLength: 500,
  },

  // Section 3: Moderation Scenarios (Q21 - Q35)
  {
    id: 'q21',
    number: 21,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt:
      'Two members start insulting each other in #general. What should your very first action be?',
    options: [
      'Step in calmly, ask both to pause, and cool down the channel',
      'Instantly permaban both without reading context',
      'Pick whichever user you like more and defend them',
      'Wait 30 minutes to see who wins the argument',
    ],
  },
  {
    id: 'q22',
    number: 22,
    section: 'Moderation Scenarios',
    type: 'textarea',
    prompt:
      'Explain step-by-step how you would de-escalate two active, popular members having a heated argument in public chat.',
    placeholder: 'Describe tone, steps, and follow-up...',
    maxLength: 600,
  },
  {
    id: 'q23',
    number: 23,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt:
      'A brand-new account joins and floods multiple channels with scam or promo links. What do you do?',
    options: [
      'Remove the spam immediately, mute/ban the account, and log it',
      'Send a friendly hello and leave the links up',
      'Delete one message and ignore the other channels',
    ],
  },
  {
    id: 'q24',
    number: 24,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt: 'A close friend breaks a clear server rule in front of you. How do you handle it?',
    options: [
      'Enforce the exact same rule and consequence fairly',
      'Delete it quietly and let it slide because they are a friend',
      'Blame another user instead',
    ],
  },
  {
    id: 'q25',
    number: 25,
    section: 'Moderation Scenarios',
    type: 'textarea',
    prompt:
      'A member claims someone is harassing them in DMs and shares screenshots. How do you handle verification and action?',
    placeholder: 'How do you review evidence and escalate safely?',
    maxLength: 600,
  },
  {
    id: 'q26',
    number: 26,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt:
      'Someone makes repeated "edgy" jokes that clearly make people uncomfortable, even without a banned word. Best response?',
    options: [
      'Politely redirect the topic and remind everyone of community respect',
      'Joke along with them so they like you',
      'Immediately ban them with zero explanation',
    ],
  },
  {
    id: 'q27',
    number: 27,
    section: 'Moderation Scenarios',
    type: 'textarea',
    prompt:
      'How do you distinguish between intentional trolling and someone who genuinely misunderstood a channel rule?',
    placeholder: 'What clues do you look for?',
    maxLength: 500,
  },
  {
    id: 'q28',
    number: 28,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt:
      'A user is upset with your warning and complains publicly that staff is biased. How should you respond?',
    options: [
      'Stay composed, avoid arguing in public, and offer a private review or senior staff escalation',
      'Argue back in chat and double their punishment out of annoyance',
      'Delete all their messages without saying anything',
    ],
  },
  {
    id: 'q29',
    number: 29,
    section: 'Moderation Scenarios',
    type: 'multi-tick',
    prompt: 'Which situations should be escalated immediately to Head Admin or Developer?',
    hint: 'Tick all that apply.',
    options: [
      'Doxxing, real-world threats, or severe harassment',
      'Suspected platform bug or security exploit',
      'Abuse of permissions by another staff member',
      'Coordinated raid or repeated ban evasion',
      'Someone posting a harmless off-topic meme',
    ],
  },
  {
    id: 'q30',
    number: 30,
    section: 'Moderation Scenarios',
    type: 'textarea',
    prompt:
      'If another staff member takes an action you strongly disagree with, what do you do?',
    placeholder: 'Public chat vs staff channels...',
    maxLength: 500,
  },
  {
    id: 'q31',
    number: 31,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt: 'Should staff state a clear reason when issuing a warning or timeout?',
    options: [
      'Yes — keep it clear, brief, and respectful',
      'No — leave them guessing',
      'Only if they spam DMs asking why',
    ],
  },
  {
    id: 'q32',
    number: 32,
    section: 'Moderation Scenarios',
    type: 'textarea',
    prompt:
      'After an awkward incident or argument is resolved, how do you help bring the channel vibe back to normal?',
    placeholder: 'Write your approach...',
    maxLength: 450,
  },
  {
    id: 'q33',
    number: 33,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt: 'If 10+ spam accounts raid the server at once, what is your top priority?',
    options: [
      'Contain the spam fast, protect active channels, and alert senior staff',
      'Try to politely debate every raid account one by one',
      'Ping everyone to come watch',
    ],
  },
  {
    id: 'q34',
    number: 34,
    section: 'Moderation Scenarios',
    type: 'textarea',
    prompt: 'What should you do if you realize you moderated the wrong person or overreacted?',
    placeholder: 'Accountability and correction steps...',
    maxLength: 450,
  },
  {
    id: 'q35',
    number: 35,
    section: 'Moderation Scenarios',
    type: 'tick',
    prompt: 'Can you enforce rules fairly for someone you personally find annoying?',
    options: [
      'Yes — personal feelings stay separate from rules',
      'Yes, and I would ask another mod to step in if I feel biased',
      'Honestly, I find that difficult',
    ],
  },

  // Section 4: Communication & Discretion (Q36 - Q45)
  {
    id: 'q36',
    number: 36,
    section: 'Communication & Discretion',
    type: 'tick',
    prompt: 'How would others describe your tone in text when things get stressful?',
    options: [
      'Calm, clear, and respectful',
      'Direct, occasionally blunt, but fair',
      'Still working on keeping cool under stress',
    ],
  },
  {
    id: 'q37',
    number: 37,
    section: 'Communication & Discretion',
    type: 'multi-tick',
    prompt: 'Which personal strengths would you bring to the Talky staff team?',
    hint: 'Tick all that apply.',
    options: [
      'Patience & active listening',
      'Consistent daily presence',
      'Fair & unbiased judgment',
      'Writing clear announcements & guides',
      'Conflict de-escalation',
      'Technical / troubleshooting skill',
    ],
  },
  {
    id: 'q38',
    number: 38,
    section: 'Communication & Discretion',
    type: 'textarea',
    prompt: 'What is one area or habit you are actively trying to improve as a teammate?',
    placeholder: 'Be honest — self-awareness is a plus...',
    maxLength: 500,
  },
  {
    id: 'q39',
    number: 39,
    section: 'Communication & Discretion',
    type: 'tick',
    prompt:
      'Are you willing to keep private staff discussions, incident logs, and user info strictly confidential?',
    options: [
      'Yes — strict confidentiality at all times',
      'Mostly, except with trusted friends',
      'No',
    ],
  },
  {
    id: 'q40',
    number: 40,
    section: 'Communication & Discretion',
    type: 'tick',
    prompt:
      'If the Developer or Head Admin gives you constructive criticism on a call you made, how do you react?',
    options: [
      'Listen, learn from it, and apply the feedback',
      'Push back unless I get my way',
      'Stop helping out altogether',
    ],
  },
  {
    id: 'q41',
    number: 41,
    section: 'Communication & Discretion',
    type: 'textarea',
    prompt:
      'How do you strike a healthy balance between being approachable/fun in chat and being taken seriously as staff?',
    placeholder: 'Write your thoughts...',
    maxLength: 500,
  },
  {
    id: 'q42',
    number: 42,
    section: 'Communication & Discretion',
    type: 'tick',
    prompt: 'Is it ever okay to use staff tools as a prank on friends or to win a casual debate?',
    options: [
      'Never — permissions are strictly for moderation and support',
      'Yes, if everyone laughs after',
      'Only on close friends',
    ],
  },
  {
    id: 'q43',
    number: 43,
    section: 'Communication & Discretion',
    type: 'text',
    prompt: 'How do you respond when a new member asks a basic question that was answered 5 minutes ago?',
    placeholder: 'Briefly describe your response...',
    maxLength: 200,
  },
  {
    id: 'q44',
    number: 44,
    section: 'Communication & Discretion',
    type: 'multi-tick',
    prompt: 'Tick every behavior below that is UNACCEPTABLE for a staff member:',
    hint: 'Select all behaviors that break staff trust.',
    options: [
      'Leaking screenshots from staff-only channels',
      'Mocking warned or banned users in public chat',
      'Using roles to intimidate regular members',
      'Asking a second mod for a sanity check on a tough call',
      'Sharing private account details with others',
    ],
  },
  {
    id: 'q45',
    number: 45,
    section: 'Communication & Discretion',
    type: 'textarea',
    prompt: 'What does healthy communication inside a staff team look like to you?',
    placeholder: 'Handoffs, notes, backing each other up...',
    maxLength: 500,
  },

  // Section 5: Integrity & Commitment (Q46 - Q50)
  {
    id: 'q46',
    number: 46,
    section: 'Integrity & Commitment',
    type: 'tick',
    prompt:
      'If life gets busy (school, work, travel) for more than 3 days, will you give the staff team a heads-up?',
    options: ['Yes, always', 'When I remember to', 'Probably not'],
  },
  {
    id: 'q47',
    number: 47,
    section: 'Integrity & Commitment',
    type: 'tick',
    prompt:
      'Do you understand that being staff is a volunteer service to the community rather than a flex or status badge?',
    options: ['Yes, I completely understand', 'Not really'],
  },
  {
    id: 'q48',
    number: 48,
    section: 'Integrity & Commitment',
    type: 'text',
    prompt: 'Which account receives and oversees Talky staff applications and urgent escalations?',
    placeholder: 'e.g. developer@gmail.com',
    maxLength: 100,
  },
  {
    id: 'q49',
    number: 49,
    section: 'Integrity & Commitment',
    type: 'textarea',
    prompt:
      'Final pitch: anything else you want developer@gmail.com to know about you or why you belong on the team?',
    placeholder: 'Optional extra context or closing note...',
    maxLength: 800,
  },
  {
    id: 'q50',
    number: 50,
    section: 'Integrity & Commitment',
    type: 'tick',
    prompt:
      'Honesty check: I confirm that all 50 answers above are truthful, written in my own words, and that I agree to uphold Talky guidelines.',
    options: ['I confirm and agree'],
  },
];

export function isQuestionAnswered(
  question: StaffQuestion,
  value: StaffAnswerValue | undefined,
): boolean {
  if (question.type === 'multi-tick') {
    return Array.isArray(value) && value.length > 0;
  }
  return typeof value === 'string' && value.trim().length > 0;
}

export function countAnsweredQuestions(
  answers: Record<string, StaffAnswerValue>,
): number {
  let count = 0;
  for (const q of STAFF_APPLICATION_QUESTIONS) {
    if (isQuestionAnswered(q, answers[q.id])) count += 1;
  }
  return count;
}

function normalizeAnswersMap(
  raw: unknown,
): Record<string, StaffAnswerValue> {
  const out: Record<string, StaffAnswerValue> = {};
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;

  for (const q of STAFF_APPLICATION_QUESTIONS) {
    const val = src[q.id];
    if (q.type === 'multi-tick') {
      if (Array.isArray(val)) {
        out[q.id] = val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      } else if (val && typeof val === 'object') {
        out[q.id] = Object.values(val as Record<string, unknown>).filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0,
        );
      } else if (typeof val === 'string' && val.trim()) {
        out[q.id] = [val.trim()];
      } else {
        out[q.id] = [];
      }
    } else {
      out[q.id] = typeof val === 'string' ? val : '';
    }
  }
  return out;
}

export function normalizeStaffApplication(
  id: string,
  raw: Partial<StaffApplicationRecord>,
): StaffApplicationRecord | null {
  if (!raw || typeof raw !== 'object' || !raw.userId) return null;
  const answers = normalizeAnswersMap(raw.answers);
  const validStatus: StaffApplicationStatus =
    raw.status === 'reviewed' ||
    raw.status === 'accepted' ||
    raw.status === 'declined'
      ? raw.status
      : 'pending';

  return {
    id,
    userId: String(raw.userId),
    username: String(raw.username || 'user'),
    displayName: String(raw.displayName || raw.username || 'User'),
    email: String(raw.email || ''),
    avatarUrl: safeMediaUrl(raw.avatarUrl),
    avatarColor: String(raw.avatarColor || '#262626'),
    avatarCrop: raw.avatarCrop || { ...DEFAULT_CROP },
    answers,
    answeredCount:
      typeof raw.answeredCount === 'number'
        ? raw.answeredCount
        : countAnsweredQuestions(answers),
    status: validStatus,
    adminNote: typeof raw.adminNote === 'string' ? raw.adminNote : '',
    submittedAt: Number(raw.submittedAt) || Date.now(),
    reviewedAt: typeof raw.reviewedAt === 'number' ? raw.reviewedAt : null,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : null,
    recipientEmail: String(raw.recipientEmail || ADMIN_EMAIL),
    assignedRankId:
      typeof raw.assignedRankId === 'string' && raw.assignedRankId.trim()
        ? raw.assignedRankId.trim()
        : null,
    assignedRankName:
      typeof raw.assignedRankName === 'string' && raw.assignedRankName.trim()
        ? raw.assignedRankName.trim()
        : null,
  };
}

export async function submitStaffApplication(
  user: UserProfile,
  answers: Record<string, StaffAnswerValue>,
): Promise<{ ok: boolean; application?: StaffApplicationRecord; error?: string }> {
  try {
    const cleanAnswers: Record<string, StaffAnswerValue> = {};
    for (const q of STAFF_APPLICATION_QUESTIONS) {
      const rawVal = answers[q.id];
      if (q.type === 'multi-tick') {
        cleanAnswers[q.id] = Array.isArray(rawVal)
          ? Array.from(new Set(rawVal.map((item) => item.trim()).filter(Boolean)))
          : [];
      } else {
        cleanAnswers[q.id] =
          typeof rawVal === 'string' ? rawVal.trim().slice(0, q.maxLength ?? 1000) : '';
      }
    }

    const answeredCount = countAnsweredQuestions(cleanAnswers);
    if (answeredCount < STAFF_APPLICATION_QUESTIONS.length) {
      return {
        ok: false,
        error: `Please answer all ${STAFF_APPLICATION_QUESTIONS.length} questions (${answeredCount}/${STAFF_APPLICATION_QUESTIONS.length} completed).`,
      };
    }

    const ref = dbPush(dbRef('staffApplications'));
    const id = ref.key || `app_${Date.now().toString(36)}`;
    const record: StaffApplicationRecord = {
      id,
      userId: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: safeMediaUrl(user.avatarUrl),
      avatarColor: user.avatarColor || '#262626',
      avatarCrop: user.avatarCrop || { ...DEFAULT_CROP },
      answers: cleanAnswers,
      answeredCount,
      status: 'pending',
      adminNote: '',
      submittedAt: Date.now(),
      reviewedAt: null,
      reviewedBy: null,
      recipientEmail: ADMIN_EMAIL,
    };

    await dbSet(dbRef(`staffApplications/${id}`), record);
    return { ok: true, application: record };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to submit application.';
    return { ok: false, error: msg };
  }
}

export function subscribeToAllStaffApplications(
  onChange: (apps: StaffApplicationRecord[]) => void,
): () => void {
  return dbOnValue(dbRef('staffApplications'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<StaffApplicationRecord>>;
    const list: StaffApplicationRecord[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      const normalized = normalizeStaffApplication(id, entry);
      if (normalized) list.push(normalized);
    }
    list.sort((a, b) => b.submittedAt - a.submittedAt);
    onChange(list);
  });
}

export function subscribeToUserStaffApplications(
  userId: string,
  onChange: (apps: StaffApplicationRecord[]) => void,
): () => void {
  return subscribeToAllStaffApplications((all) => {
    onChange(all.filter((app) => app.userId === userId));
  });
}

export async function updateStaffApplicationReview(
  actingUser: UserProfile,
  applicationId: string,
  status: StaffApplicationStatus,
  adminNote: string,
  options?: {
    rankId?: string | null;
    rankName?: string | null;
    applicantUserId?: string;
    applicantUsername?: string;
    applicantDisplayName?: string;
  },
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can review staff applications.' };
  }
  const now = Date.now();
  try {
    const updates: Record<string, unknown> = {
      [`staffApplications/${applicationId}/status`]: status,
      [`staffApplications/${applicationId}/adminNote`]: adminNote.trim().slice(0, 600),
      [`staffApplications/${applicationId}/reviewedAt`]: now,
      [`staffApplications/${applicationId}/reviewedBy`]: actingUser.email || actingUser.username,
    };

    if (status === 'accepted' && options?.rankId && options?.applicantUserId) {
      updates[`staffApplications/${applicationId}/assignedRankId`] = options.rankId;
      updates[`staffApplications/${applicationId}/assignedRankName`] =
        options.rankName || null;
      updates[`users/${options.applicantUserId}/staffRankId`] = options.rankId;
      updates[`users/${options.applicantUserId}/updatedAt`] = now;
    } else if (status === 'accepted' && options?.rankId === null) {
      updates[`staffApplications/${applicationId}/assignedRankId`] = null;
      updates[`staffApplications/${applicationId}/assignedRankName`] = null;
    }

    await dbUpdate(dbRef(), updates);
    await recordAdminLog({
      category: 'applications',
      action:
        status === 'accepted' && options?.rankName
          ? `Accepted @${options.applicantUsername || 'applicant'}'s staff app → Rank: ${options.rankName}`
          : `Updated @${options?.applicantUsername || 'applicant'}'s staff app to "${status}"`,
      actor: actingUser,
      targetId: options?.applicantUserId || applicationId,
      targetName: options?.applicantUsername
        ? `${options.applicantDisplayName || options.applicantUsername} (@${options.applicantUsername})`
        : applicationId,
      details: adminNote.trim() || null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update application.';
    return { ok: false, error: msg };
  }
}

export async function deleteStaffApplication(
  actingUser: UserProfile,
  applicationId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete staff applications.' };
  }
  try {
    await dbRemove(dbRef(`staffApplications/${applicationId}`));
    await recordAdminLog({
      category: 'applications',
      action: 'Deleted staff application record',
      actor: actingUser,
      targetId: applicationId,
      targetName: applicationId,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not delete application.';
    return { ok: false, error: msg };
  }
}
