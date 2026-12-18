import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Disc3, Loader2, Lock, X } from 'lucide-react';
import { cmsApi } from '../lib/cmsApi';
import { trackLogin, trackSignUp } from '../lib/analytics';
import type { AuthUser } from '../types/auth';
import type { TranslationDict } from '../i18n/translations';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'login' | 'register';
  reasonMessage?: string | null;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
  t: TranslationDict;
}

export function AuthModal({
  isOpen,
  initialTab = 'login',
  reasonMessage,
  onClose,
  onSuccess,
  t,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setError(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await cmsApi.login({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      trackLogin(res.user.id);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await cmsApi.register({
        username: username.trim().toLowerCase(),
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        confirmPassword,
      });
      trackSignUp(res.user.id);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Z Music Account"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--p-border)] px-5 py-4">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
                <Disc3 className="h-4 w-4" />
                <span>Z Music · Account</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close authentication modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[82vh] overflow-y-auto p-5">
              {/* Gate notice when guest attempts playlist/queue action */}
              {reasonMessage && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--brand-text)]/35 bg-[var(--brand)]/10 px-3.5 py-3 text-[12.5px] leading-snug text-[var(--p-fg)]">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-text)]" />
                  <span>{reasonMessage}</span>
                </div>
              )}

              {/* Segmented tab bar */}
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 font-mono text-[11px] transition-colors ${
                    tab === 'login'
                      ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                      : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                  }`}
                >
                  {t.auth.signInTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 font-mono text-[11px] transition-colors ${
                    tab === 'register'
                      ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                      : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                  }`}
                >
                  {t.auth.registerTab}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12.5px] text-red-500 dark:text-red-400"
                >
                  {error}
                </div>
              )}

              {tab === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="zmusic-login-identifier"
                      className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                    >
                      {t.auth.identifierLabel}
                    </label>
                    <input
                      id="zmusic-login-identifier"
                      name="identifier"
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={t.auth.identifierPlaceholder}
                      className="h-11 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="zmusic-login-password"
                      className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                    >
                      {t.auth.passwordLabel}
                    </label>
                    <input
                      id="zmusic-login-password"
                      name="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="h-11 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--p-fg)] font-mono text-[11.5px] font-medium text-[var(--p-bg)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{submitting ? t.auth.submitting : t.auth.signInSubmit}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="zmusic-reg-username"
                        className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                      >
                        {t.auth.usernameLabel} *
                      </label>
                      <input
                        id="zmusic-reg-username"
                        name="username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. alya_music"
                        className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="zmusic-reg-fullname"
                        className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                      >
                        {t.auth.fullNameLabel} *
                      </label>
                      <input
                        id="zmusic-reg-fullname"
                        name="fullName"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t.auth.fullNamePlaceholder}
                        className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="zmusic-reg-email"
                      className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                    >
                      {t.auth.emailLabel} *
                    </label>
                    <input
                      id="zmusic-reg-email"
                      name="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="zmusic-reg-phone"
                      className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                    >
                      {t.auth.phoneLabel} *
                    </label>
                    <input
                      id="zmusic-reg-phone"
                      name="phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.auth.phonePlaceholder}
                      className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="zmusic-reg-password"
                        className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                      >
                        {t.auth.passwordLabel} *
                      </label>
                      <input
                        id="zmusic-reg-password"
                        name="password"
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.auth.passwordPlaceholder}
                        className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="zmusic-reg-confirm"
                        className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]"
                      >
                        {t.auth.confirmPasswordLabel} *
                      </label>
                      <input
                        id="zmusic-reg-confirm"
                        name="confirmPassword"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={t.auth.confirmPasswordPlaceholder}
                        className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--p-fg)] font-mono text-[11.5px] font-medium text-[var(--p-bg)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{submitting ? t.auth.submitting : t.auth.registerSubmit}</span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
