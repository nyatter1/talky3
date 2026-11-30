import { useState, FormEvent } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { createAccount, loginAccount, type UserProfile } from '../lib/storage';

export type AuthMode = 'login' | 'register';

interface DiscordAuthPageProps {
  mode: AuthMode;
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

export function DiscordAuthPage({ mode, onChangeMode, onAuthSuccess }: DiscordAuthPageProps) {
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

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await loginAccount(loginIdentity, loginPassword);
        if (res.noAccountsExist) {
          onChangeMode('register');
          return;
        }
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
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-4 py-16">
      {/* Classic single-column Discord auth card styled in dark macOS glass (no QR, no quick sign-in) */}
      <motion.div
        key={mode}
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="mac-glass w-full max-w-[480px] rounded-2xl p-8 shadow-2xl"
      >
        {mode === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="text-center space-y-1.5 pb-1">
              <img
                src="/logo.png"
                alt="Talky v3 logo"
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-contain mx-auto mb-3"
              />
              <h1
                className="text-2xl font-bold text-white tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Welcome back!
              </h1>
              <p className="text-sm text-white/60">
                We&apos;re so excited to see you again!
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
                className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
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
                className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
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
            </p>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="text-center pb-1">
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
            </div>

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
                value={regEmail}
                onChange={(e) => {
                  setRegEmail(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="email"
                className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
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
                value={regDisplayName}
                onChange={(e) => setRegDisplayName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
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
                value={regUsername}
                onChange={(e) => {
                  setRegUsername(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="username"
                className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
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
                value={regPassword}
                onChange={(e) => {
                  setRegPassword(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="new-password"
                className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white focus:outline-none focus:border-white/45 focus:bg-black/45 transition-colors"
              />
            </div>

            {/* Date of Birth */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                Date of Birth <span className="text-rose-400">*</span>
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="relative">
                  <select
                    aria-label="Birth month"
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                    className="w-full h-10 px-3 pr-8 rounded-lg bg-black/35 border border-white/15 text-sm text-white appearance-none focus:outline-none focus:border-white/45 cursor-pointer"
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
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Birth day"
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    className="w-full h-10 px-3 pr-8 rounded-lg bg-black/35 border border-white/15 text-sm text-white appearance-none focus:outline-none focus:border-white/45 cursor-pointer"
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
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Birth year"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="w-full h-10 px-3 pr-8 rounded-lg bg-black/35 border border-white/15 text-sm text-white appearance-none focus:outline-none focus:border-white/45 cursor-pointer"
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
                  <ChevronDown className="w-3.5 h-3.5 text-white/50 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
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
              disabled={submitting}
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              className="w-full h-11 mac-glass-button glass-sheen-layer rounded-lg text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Continue'}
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
