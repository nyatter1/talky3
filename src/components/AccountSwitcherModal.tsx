import { type FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Lock,
  LogOut,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BETA_MAX_ACCOUNTS,
  MAX_ACCOUNTS_PER_IP,
  createAccount,
  getIpAccountStatus,
  loginAccount,
  subscribeToBetaAccountCount,
  type UserProfile,
} from '../lib/storage';
import { resolveMemberPresence, type PresenceRecord } from '../lib/servers';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { getNameplateById } from '../lib/nameplates';
import { AvatarMedia } from './ProfileMedia';
import { NameplateBackdrop } from './NameplateBackdrop';
import { PresenceDot } from './StatusIndicator';

interface AccountSwitcherModalProps {
  currentUser: UserProfile;
  savedAccounts: UserProfile[];
  presence?: Record<string, PresenceRecord>;
  initialView?: 'list' | 'add';
  onSwitchAccount: (userId: string) => void;
  onAccountAdded: (user: UserProfile) => void;
  onRemoveAccount: (userId: string) => void;
  onClose: () => void;
}

export function AccountSwitcherModal({
  currentUser,
  savedAccounts,
  presence = {},
  initialView = 'list',
  onSwitchAccount,
  onAccountAdded,
  onRemoveAccount,
  onClose,
}: AccountSwitcherModalProps) {
  const [view, setView] = useState<'list' | 'add'>(initialView);
  const [addMode, setAddMode] = useState<'login' | 'register'>('login');
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [betaCount, setBetaCount] = useState<number | null>(null);
  const [ipLimited, setIpLimited] = useState(false);
  const [ipAccountCount, setIpAccountCount] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (view !== 'add' || addMode !== 'register') return;
    return subscribeToBetaAccountCount(setBetaCount);
  }, [view, addMode]);

  useEffect(() => {
    if (view !== 'add' || addMode !== 'register') return;
    let active = true;
    getIpAccountStatus()
      .then((status) => {
        if (!active) return;
        setIpLimited(status.limited);
        setIpAccountCount(status.count);
      })
      .catch(() => {
        // Handled on submit as well
      });
    return () => {
      active = false;
    };
  }, [view, addMode]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const isBetaFull = betaCount !== null && betaCount >= BETA_MAX_ACCOUNTS;
  const isRegistrationBlocked = isBetaFull || ipLimited;

  async function handleSubmitAdd(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      if (addMode === 'login') {
        const res = await loginAccount(identity, password);
        if (!res.user) {
          setError(res.error || 'Invalid login or password.');
          return;
        }
        onAccountAdded(res.user);
        onClose();
        return;
      }

      if (isBetaFull) {
        setError(
          `Beta registration is full (${BETA_MAX_ACCOUNTS} / ${BETA_MAX_ACCOUNTS} accounts).`,
        );
        return;
      }

      if (ipLimited) {
        setError(
          `Account limit reached: you cannot create more than ${MAX_ACCOUNTS_PER_IP} accounts from the same IP address.`,
        );
        return;
      }

      const res = await createAccount({
        email: regEmail,
        displayName: regDisplayName,
        username: regUsername,
        password: regPassword,
      });
      if (!res.user) {
        if (res.ipLimited) {
          setIpLimited(true);
        }
        setError(res.error || 'Could not create account.');
        return;
      }
      onAccountAdded(res.user);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Switch Accounts"
      className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.11, ease: [0.2, 0, 0, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="discord-glass-popover w-full max-w-[420px] rounded-2xl p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {view === 'add' ? (
              <button
                type="button"
                onClick={() => {
                  setView('list');
                  setError('');
                }}
                aria-label="Back to accounts"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/[0.08] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-white/[0.08] border border-white/15 flex items-center justify-center text-white/85 shrink-0">
                <ArrowLeftRight className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2
                className="text-base font-bold text-white leading-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {view === 'list' ? 'Switch Accounts' : 'Add Account'}
              </h2>
              <p className="text-[11px] text-white/50 truncate">
                {view === 'list'
                  ? `${savedAccounts.length} ${savedAccounts.length === 1 ? 'account' : 'accounts'} ready — instant switch`
                  : 'Sign into another account to switch anytime'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account switcher"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {view === 'list' ? (
          <>
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
              {savedAccounts.map((acc) => {
                const isActive = acc.id === currentUser.id;
                const deco = getAvatarDecorationById(acc.avatarDecorationId);
                const decoAsset = deco?.items?.[0]?.asset ?? null;
                const nameplate = getNameplateById(acc.nameplateId);
                const resolvedPresence = resolveMemberPresence(acc, presence, currentUser.id);

                return (
                  <div
                    key={acc.id}
                    className={`group relative rounded-xl border p-2.5 flex items-center gap-3 transition-colors ${
                      isActive
                        ? 'bg-white/[0.11] border-white/45'
                        : 'bg-black/35 border-white/10 hover:bg-white/[0.06] hover:border-white/25'
                    }`}
                  >
                    <NameplateBackdrop
                      nameplate={nameplate}
                      animate={isActive}
                      roundedClass="rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!isActive) {
                          onSwitchAccount(acc.id);
                        }
                        onClose();
                      }}
                      className="relative z-10 flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="relative shrink-0">
                        <AvatarMedia
                          avatarUrl={acc.avatarUrl}
                          avatarColor={acc.avatarColor}
                          avatarCrop={acc.avatarCrop}
                          sizeClass="w-10 h-10"
                          logoClass="w-7 h-7"
                          decorationAsset={decoAsset}
                        />
                        <PresenceDot
                          status={resolvedPresence.status}
                          size="sm"
                          ringColor="#0d0d0d"
                          className="absolute -bottom-0.5 -right-0.5"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white truncate">
                            {acc.displayName || acc.username}
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white text-black text-[10px] font-bold uppercase tracking-wider shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-white/55 truncate">
                          @{acc.username}
                          {acc.email ? ` · ${acc.email}` : ''}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveAccount(acc.id)}
                      title={isActive ? 'Log out of this account' : 'Remove account'}
                      aria-label={`Remove ${acc.username}`}
                      className="relative z-10 w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setAddMode('login');
                  setView('add');
                }}
                className="w-full h-10 mac-glass-button glass-sheen-layer rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Another Account</span>
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmitAdd} className="space-y-3.5" noValidate>
            <div className="mac-glass-subtle grid grid-cols-2 gap-1 p-1 rounded-xl border border-white/12">
              <button
                type="button"
                onClick={() => {
                  setAddMode('login');
                  setError('');
                }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  addMode === 'login'
                    ? 'bg-white/[0.15] text-white'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMode('register');
                  setError('');
                }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  addMode === 'register'
                    ? 'bg-white/[0.15] text-white'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {addMode === 'login' ? (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="switcher-login-identity"
                    className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                  >
                    Email or Username
                  </label>
                  <input
                    id="switcher-login-identity"
                    type="text"
                    value={identity}
                    onChange={(e) => {
                      setIdentity(e.target.value);
                      if (error) setError('');
                    }}
                    autoComplete="username"
                    autoFocus
                    className="w-full h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/30"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="switcher-login-password"
                    className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                  >
                    Password
                  </label>
                  <input
                    id="switcher-login-password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    autoComplete="current-password"
                    className="w-full h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/30"
                  />
                </div>
              </>
            ) : (
              <>
                {isBetaFull && (
                  <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-200">
                    <Lock className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>
                      Beta signups are full ({BETA_MAX_ACCOUNTS} / {BETA_MAX_ACCOUNTS}).
                    </span>
                  </div>
                )}
                {!isBetaFull && ipLimited && (
                  <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-200">
                    <Lock className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>
                      IP limit reached ({ipAccountCount ?? MAX_ACCOUNTS_PER_IP} / {MAX_ACCOUNTS_PER_IP} accounts). You cannot create a 3rd account from this IP.
                    </span>
                  </div>
                )}
                <div className="space-y-1.5">
                  <label
                    htmlFor="switcher-reg-email"
                    className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                  >
                    Email
                  </label>
                  <input
                    id="switcher-reg-email"
                    type="email"
                    disabled={isRegistrationBlocked}
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      if (error) setError('');
                    }}
                    className="w-full h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white disabled:opacity-45"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="switcher-reg-display"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Display Name
                    </label>
                    <input
                      id="switcher-reg-display"
                      type="text"
                      disabled={isRegistrationBlocked}
                      value={regDisplayName}
                      onChange={(e) => setRegDisplayName(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white disabled:opacity-45"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="switcher-reg-username"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Username
                    </label>
                    <input
                      id="switcher-reg-username"
                      type="text"
                      disabled={isRegistrationBlocked}
                      value={regUsername}
                      onChange={(e) => {
                        setRegUsername(e.target.value);
                        if (error) setError('');
                      }}
                      className="w-full h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white disabled:opacity-45"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="switcher-reg-password"
                    className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                  >
                    Password
                  </label>
                  <input
                    id="switcher-reg-password"
                    type="password"
                    disabled={isRegistrationBlocked}
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      if (error) setError('');
                    }}
                    className="w-full h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white disabled:opacity-45"
                  />
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || (addMode === 'register' && isRegistrationBlocked)}
              className="w-full h-10 bg-white hover:bg-neutral-200 border border-white rounded-xl text-xs font-semibold text-black transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? addMode === 'login'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : addMode === 'login'
                  ? 'Log In & Switch'
                  : 'Create & Switch'}
            </button>
          </form>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}
