import { useEffect, useState, FormEvent } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronDown, Lock } from 'lucide-react';
import {
  BETA_MAX_ACCOUNTS,
  createAccount,
  loginAccount,
  subscribeToBetaAccountCount,
  type UserProfile,
} from '../lib/storage';
import { ChristmasLightsBar } from './ChristmasLightsBar';

export type AuthMode = 'login' | 'register';

interface DiscordAuthPageProps {
  mode: AuthMode;
  betaCount?: number | null;
  onChangeMode: (mode: AuthMode) => void;
  onAuthSuccess: (user: UserProfile) => void;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));
const YEARS = Array.from({ length: 100 }, (_, i) => String(new Date().getFullYear() - 13 - i));

export function DiscordAuthPage({
  mode,
  betaCount: externalBetaCount,
  onChangeMode,
  onAuthSuccess,
}: DiscordAuthPageProps) {
  const [loginIdentity, setLoginIdentity] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regEmail, setRegEmail] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [optInUpdates, setOptInUpdates] = useState(false);

  const [internalBetaCount, setInternalBetaCount] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (externalBetaCount !== undefined) return;
    return subscribeToBetaAccountCount(setInternalBetaCount);
  }, [externalBetaCount]);

  const effectiveBetaCount =
    externalBetaCount !== undefined ? externalBetaCount : internalBetaCount;
  const isBetaFull =
    effectiveBetaCount !== null && effectiveBetaCount >= BETA_MAX_ACCOUNTS;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (mode === 'register' && isBetaFull) {
      setError(
        `Beta registration is full (${BETA_MAX_ACCOUNTS} / ${BETA_MAX_ACCOUNTS} accounts). No new signups are allowed right now.`,
      );
      return;
    }

    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await loginAccount(loginIdentity, loginPassword);
        if (!res.user) {
          setError(res.error || 'Invalid credentials.');
          return;
        }
        onAuthSuccess(res.user);
        return;
      }

      const res = await createAccount({
        email: regEmail,
        displayName: regDisplayName,
        username: regUsername,
        password: regPassword,
      });

      if (!res.user) {
        setError(res.error || 'Could not create account.');
        return;
      }

      onAuthSuccess(res.user);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh w-full flex flex-col items-center justify-center px-3.5 sm:px-4 py-8 sm:py-16">
      {/* Classic single-column Discord auth card styled in dark macOS glass (no QR, no quick sign-in) */}
      <motion.div
        key={mode}
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="mac-glass relative w-full max-w-[480px] rounded-2xl p-5 sm:p-8 pt-8 sm:pt-9 shadow-2xl overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 pointer-events-none">
          <ChristmasLightsBar bulbCount={12} />
        </div>
        {mode === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="text-center space-y-1.5 pb-1">
              <img
                src="/logo.png"
                alt="Talky v3 logo"
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-contain mx-auto mb-3 drop-shadow-[0_0_16px_rgba(186,230,253,0.45)]"
              />
              <h1
                className="text-2xl font-bold text-white tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Welcome back!
              </h1>
              <p className="text-sm text-sky-100/70">
                Happy Holidays — we&apos;re so excited to see you again!
              </p>
            </div>

            {/* Email or Username */}
            <div className="space-y-2">
              <label
                htmlFor="discord-login-identity"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Email or Username <span className="text-rose-400">*</span>
              </label>
              <input
                id="discord-login-identity"
                type="text"
                value={loginIdentity}
                onChange={(e) => {
                  setLoginIdentity(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="username"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label
                htmlFor="discord-login-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Password <span className="text-rose-400">*</span>
              </label>
              <input
                id="discord-login-password"
                type="password"
                value={loginPassword}
                onChange={(e) => {
                  setLoginPassword(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="current-password"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
              />
              <div>
                <button
                  type="button"
                  onClick={(e) => e.preventDefault()}
                  className="text-xs font-medium text-white/80 hover:text-white hover:underline cursor-pointer"
                >
                  Forgot your password?
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-300">
                {error}
              </p>
            )}

            {/* Primary Log In button */}
            <motion.button
              type="submit"
              disabled={submitting}
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              className="w-full h-11 mac-glass-button glass-sheen-layer rounded-lg text-sm font-semibold text-white cursor-pointer mt-1 disabled:opacity-60"
            >
              {submitting ? 'Logging In...' : 'Log In'}
            </motion.button>

            <p className="text-xs text-white/55 pt-0.5">
              Need an account?{' '}
              {isBetaFull ? (
                <span className="font-medium text-rose-300/90">
                  Beta full ({BETA_MAX_ACCOUNTS} / {BETA_MAX_ACCOUNTS})
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    onChangeMode('register');
                  }}
                  className="font-medium text-white/85 hover:text-white hover:underline cursor-pointer"
                >
                  Register
                </button>
              )}
            </p>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="text-center pb-1 space-y-1">
              <img
                src="/logo.png"
                alt="Talky v3 logo"
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain mx-auto mb-2.5"
              />
              <h1
                className="text-2xl font-bold text-white tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Create an account
              </h1>
              <p
                className={`text-xs font-medium tabular-nums ${
                  isBetaFull ? 'text-rose-300' : 'text-white/55'
                }`}
              >
                Closed Beta:{' '}
                {effectiveBetaCount !== null
                  ? `${Math.min(BETA_MAX_ACCOUNTS, effectiveBetaCount)} / ${BETA_MAX_ACCOUNTS}`
                  : `— / ${BETA_MAX_ACCOUNTS}`}{' '}
                accounts signed up
              </p>
            </div>

            {isBetaFull && (
              <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-4 py-3 flex items-start gap-2.5 text-left">
                <Lock className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-rose-200">
                    Beta signups are full ({BETA_MAX_ACCOUNTS} / {BETA_MAX_ACCOUNTS})
                  </p>
                  <p className="text-rose-200/75 leading-relaxed">
                    All {BETA_MAX_ACCOUNTS} beta tester slots have been claimed. New accounts cannot be created right now.
                  </p>
                </div>
              </div>
            )}

            {/* Email */}
            <div className="space-y-1.5">
              <label
                htmlFor="discord-reg-email"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Email <span className="text-rose-400">*</span>
              </label>
              <input
                id="discord-reg-email"
                type="email"
                disabled={isBetaFull}
                value={regEmail}
                onChange={(e) => {
                  setRegEmail(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="email"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors disabled:opacity-45"
              />
            </div>

            {/* Display Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="discord-reg-display"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Display Name
              </label>
              <input
                id="discord-reg-display"
                type="text"
                disabled={isBetaFull}
                value={regDisplayName}
                onChange={(e) => setRegDisplayName(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors disabled:opacity-45"
              />
            </div>

            {/* Username */}
            <div className="space-y-1.5">
              <label
                htmlFor="discord-reg-username"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Username <span className="text-rose-400">*</span>
              </label>
              <input
                id="discord-reg-username"
                type="text"
                disabled={isBetaFull}
                value={regUsername}
                onChange={(e) => {
                  setRegUsername(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="username"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors disabled:opacity-45"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="discord-reg-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Password <span className="text-rose-400">*</span>
              </label>
              <input
                id="discord-reg-password"
                type="password"
                disabled={isBetaFull}
                value={regPassword}
                onChange={(e) => {
                  setRegPassword(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="new-password"
                className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors disabled:opacity-45"
              />
            </div>

            {/* Date of Birth */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                Date of Birth <span className="text-rose-400">*</span>
              </span>
              <div className="grid grid-cols-3 gap-2">
                <div className="relative">
                  <select
                    aria-label="Birth month"
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                    className="w-full h-11 sm:h-10 px-2.5 sm:px-3 pr-7 sm:pr-8 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white appearance-none focus:outline-none focus:border-white/45 cursor-pointer"
                  >
                    <option value="" className="bg-[#111111] text-white/60">
                      Month
                    </option>
                    {MONTHS.map((m) => (
                      <option key={m} value={m} className="bg-[#111111] text-white">
                        {m}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 pointer-events-none absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Birth day"
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    className="w-full h-11 sm:h-10 px-2.5 sm:px-3 pr-7 sm:pr-8 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white appearance-none focus:outline-none focus:border-white/45 cursor-pointer"
                  >
                    <option value="" className="bg-[#111111] text-white/60">
                      Day
                    </option>
                    {DAYS.map((d) => (
                      <option key={d} value={d} className="bg-[#111111] text-white">
                        {d}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 pointer-events-none absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Birth year"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="w-full h-11 sm:h-10 px-2.5 sm:px-3 pr-7 sm:pr-8 rounded-lg bg-black/35 border border-white/15 text-[16px] sm:text-sm text-white appearance-none focus:outline-none focus:border-white/45 cursor-pointer"
                  >
                    <option value="" className="bg-[#111111] text-white/60">
                      Year
                    </option>
                    {YEARS.map((y) => (
                      <option key={y} value={y} className="bg-[#111111] text-white">
                        {y}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 pointer-events-none absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            {/* Optional email opt-in checkbox */}
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <button
                type="button"
                role="checkbox"
                aria-checked={optInUpdates}
                onClick={() => setOptInUpdates((v) => !v)}
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  optInUpdates
                    ? 'bg-white/25 border-white/50 text-white'
                    : 'bg-black/35 border-white/25 text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs text-white/55 leading-snug">
                (Optional) It&apos;s okay to send me emails with Talky v3 updates, tips, and special offers.
              </span>
            </label>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-300">
                {error}
              </p>
            )}

            {/* Primary Continue button */}
            <motion.button
              type="submit"
              disabled={submitting || isBetaFull}
              whileHover={isBetaFull ? undefined : { scale: 1.015 }}
              whileTap={isBetaFull ? undefined : { scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              className={`w-full h-11 rounded-lg text-sm font-semibold text-white transition-colors ${
                isBetaFull
                  ? 'bg-white/[0.06] border border-white/10 text-white/45 cursor-not-allowed'
                  : 'mac-glass-button glass-sheen-layer cursor-pointer disabled:opacity-60'
              }`}
            >
              {isBetaFull
                ? `Beta Full (${BETA_MAX_ACCOUNTS} / ${BETA_MAX_ACCOUNTS})`
                : submitting
                  ? 'Creating Account...'
                  : 'Continue'}
            </motion.button>

            <p className="text-[11px] text-white/45 leading-relaxed">
              By registering, you agree to Talky v3&apos;s Terms of Service and Privacy Policy.
            </p>

            <p className="text-xs text-white/55 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  onChangeMode('login');
                }}
                className="font-medium text-white/85 hover:text-white hover:underline cursor-pointer"
              >
                Already have an account?
              </button>
            </p>
          </form>
        )}
      </motion.div>
    </div>
  );
}
