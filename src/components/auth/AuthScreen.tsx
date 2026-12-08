import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { parseFirebaseAuthError } from '../../lib/authDiagnostics';
import type { ParsedAuthError } from '../../lib/authDiagnostics';
import { downloadJoiningLetterPdf } from '../../lib/joiningLetterPdf';
import type { EmployeeInvitation } from '../../types/domain';
import { COMPANY_DEPARTMENTS } from '../../types/domain';
import { Footer } from '../common/Footer';

interface AuthScreenProps {
  onBackToHome: () => void;
  onGoToPricing: () => void;
  onGoToCheckoutActivate: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onBackToHome,
  onGoToPricing,
  onGoToCheckoutActivate,
}) => {
  const {
    signInWithGoogle,
    signInWithEmailOrEmployeeId,
    requestPasswordReset,
    loadInvitationByToken,
    completeEmployeeInvite,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'invite' | 'forgot'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Employee Invite State
  const [rawInviteToken, setRawInviteToken] = useState('');
  const [verifiedInvite, setVerifiedInvite] = useState<EmployeeInvitation | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authErrorDetail, setAuthErrorDetail] = useState<ParsedAuthError | null>(null);
  const [copiedHostname, setCopiedHostname] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('invite');
    if (token) {
      setRawInviteToken(token);
      setMode('invite');
      setLoadingInvite(true);
      loadInvitationByToken(token)
        .then((inv) => {
          setVerifiedInvite(inv);
          setError(null);
          setAuthErrorDetail(null);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Invalid invitation link.');
          setAuthErrorDetail(null);
        })
        .finally(() => setLoadingInvite(false));
    }
  }, [loadInvitationByToken]);

  const handleCopyHostname = async (hostname: string) => {
    if (!hostname) return;
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedHostname(true);
      setTimeout(() => setCopiedHostname(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission is unavailable
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setAuthErrorDetail(null);
    try {
      await signInWithEmailOrEmployeeId(identifier, password);
    } catch (err) {
      const parsed = parseFirebaseAuthError(err, 'Sign-in failed.');
      setError(parsed.message);
      setAuthErrorDetail(parsed);
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setAuthErrorDetail(null);
    setNotice(null);
    try {
      const targetEmail = await requestPasswordReset(identifier);
      setNotice(`Password reset email sent to ${targetEmail}. Check your inbox.`);
    } catch (err) {
      const parsed = parseFirebaseAuthError(err, 'Unable to send password reset email.');
      setError(parsed.message);
      setAuthErrorDetail(parsed);
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setAuthErrorDetail(null);
    try {
      await completeEmployeeInvite({
        rawToken: rawInviteToken,
        password,
        confirmPassword,
      });
      window.history.replaceState({}, '', '/');
    } catch (err) {
      const parsed = parseFirebaseAuthError(err, 'Unable to activate employee account.');
      setError(parsed.message);
      setAuthErrorDetail(parsed);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setAuthErrorDetail(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const parsed = parseFirebaseAuthError(err, 'Google sign-in failed.');
      setError(parsed.message);
      setAuthErrorDetail(parsed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#080C17] text-slate-100">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            SocialPilot AI
          </span>
        </div>

        <button
          type="button"
          onClick={onGoToPricing}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
        >
          View Plans
        </button>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-12">
        {/* Left Role-Based Access Overview */}
        <div className="space-y-6 lg:col-span-5">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
            Role-Based Workspace Access
          </div>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
            Sign in to Your SocialPilot AI Workspace
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Customers, invited SocialPilot AI employees (`SP-EMP-XXXX`), and Founder &amp; Owner
            Lucky Sir sign in here. Routing and permissions are strictly enforced by role.
          </p>

          <div className="space-y-4 border-t border-white/10 pt-6 text-xs text-slate-400">
            <div className="flex items-start gap-3">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
              <div>
                <div className="font-semibold text-white">New Customers</div>
                <p className="mt-0.5 leading-relaxed">
                  Choose a subscription plan and complete manual UPI payment first. Customer
                  account creation unlocks automatically once Lucky Sir verifies your UTR.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
              <div>
                <div className="font-semibold text-white">Employees (Invitation Only)</div>
                <p className="mt-0.5 leading-relaxed">
                  There is no public employee sign-up. Activate your permanent `SP-EMP-XXXX` ID
                  using the single-use onboarding token issued by the Owner.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
              <div>
                <div className="font-semibold text-white">Existing Accounts Preserved</div>
                <p className="mt-0.5 leading-relaxed">
                  Existing SocialPilot AI accounts on Firebase project `socialpilot-ai-f2139`
                  continue signing in normally via Email, Employee ID, or Google.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Authentication & Invite Activation Card */}
        <div className="rounded-2xl border border-white/10 bg-[#0D1426] p-6 sm:p-8 lg:col-span-7">
          <div className="flex items-center gap-1 rounded-lg bg-[#080C17] p-1 text-xs">
            {(
              [
                ['login', 'Sign In'],
                ['invite', 'Employee Token'],
                ['forgot', 'Reset Password'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setAuthErrorDetail(null);
                  setNotice(null);
                }}
                className={`flex-1 rounded-md px-2.5 py-2 font-medium transition-colors whitespace-nowrap ${
                  mode === m ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 space-y-3 rounded-lg border border-rose-500/30 bg-rose-950/30 p-3.5 text-xs text-rose-200">
              <div>{error}</div>
              {authErrorDetail?.isUnauthorizedDomain && (
                <div className="space-y-2 rounded-md border border-white/10 bg-[#080C17]/80 p-3 text-slate-300">
                  <div className="font-semibold text-white">
                    Add this exact hostname in Firebase Console → Authentication → Settings → Authorized domains:
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded border border-cyan-500/30 bg-[#0D1426] px-2.5 py-1.5">
                    <code className="break-all font-mono text-[11px] text-cyan-300">
                      {authErrorDetail.runtime.hostname || '(unavailable)'}
                    </code>
                    {authErrorDetail.runtime.hostname && (
                      <button
                        type="button"
                        onClick={() => handleCopyHostname(authErrorDetail.runtime.hostname)}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                      >
                        {copiedHostname ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Runtime origin:{' '}
                    <code className="break-all font-mono text-slate-200">
                      {authErrorDetail.runtime.origin}
                    </code>
                  </div>
                  <div className="text-[11px] text-emerald-300/90">
                    Email / Employee ID + Password sign-in works immediately without changing Authorized Domains.
                  </div>
                </div>
              )}
            </div>
          )}
          {notice && (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-3 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Email Address or Permanent Employee ID
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@domain.com or SP-EMP-1001"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                <span>{busy ? 'Signing In...' : 'Sign In to Workspace'}</span>
              </button>

              <div className="relative py-2 text-center text-xs text-slate-500">
                <span className="bg-[#0D1426] px-2">or sign in with existing Google account</span>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 disabled:opacity-50"
              >
                <span>Continue with Google</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onGoToPricing}
                  className="rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2.5 text-left text-xs hover:border-blue-500/40 transition-colors"
                >
                  <div className="font-semibold text-white">New Customer?</div>
                  <div className="mt-0.5 text-slate-400">Choose a subscription plan first →</div>
                </button>
                <button
                  type="button"
                  onClick={onGoToCheckoutActivate}
                  className="rounded-lg border border-cyan-500/25 bg-cyan-950/20 px-3.5 py-2.5 text-left text-xs hover:border-cyan-400/50 transition-colors"
                >
                  <div className="font-semibold text-cyan-200">Payment Verified?</div>
                  <div className="mt-0.5 text-slate-400">Create your verified account →</div>
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="mt-5 space-y-4">
              <p className="text-xs text-slate-400">
                Enter your registered email address or permanent Employee ID (`SP-EMP-XXXX`) to
                receive a secure password reset link.
              </p>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@domain.com or SP-EMP-1001"
                className="w-full rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy ? 'Sending Reset Email...' : 'Send Password Reset Email'}
              </button>
            </form>
          )}

          {mode === 'invite' && (
            <div className="mt-5 space-y-4">
              {!verifiedInvite ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    Paste your single-use employee invitation token issued by Lucky Sir to verify
                    your Joining Letter and set your private password.
                  </p>
                  <input
                    type="text"
                    value={rawInviteToken}
                    onChange={(e) => setRawInviteToken(e.target.value)}
                    placeholder="Paste onboarding token"
                    className="w-full rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2.5 font-mono text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={loadingInvite || !rawInviteToken.trim()}
                    onClick={() => {
                      setLoadingInvite(true);
                      setError(null);
                      loadInvitationByToken(rawInviteToken)
                        .then(setVerifiedInvite)
                        .catch((err) =>
                          setError(err instanceof Error ? err.message : 'Invalid token.')
                        )
                        .finally(() => setLoadingInvite(false));
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-purple-500 disabled:opacity-50"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>{loadingInvite ? 'Verifying Token...' : 'Verify Onboarding Token'}</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCompleteInvite} className="space-y-4">
                  <div className="rounded-lg border border-cyan-500/30 bg-[#080C17] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-cyan-300">
                        {verifiedInvite.employeeId}
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadJoiningLetterPdf(verifiedInvite)}
                        className="inline-flex items-center gap-1 text-purple-300 hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download Joining Letter PDF</span>
                      </button>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      Welcome, {verifiedInvite.employeeName}
                    </div>
                    <div className="mt-0.5 text-slate-400">
                      {verifiedInvite.jobTitle} ·{' '}
                      {COMPANY_DEPARTMENTS.find((d) => d.id === verifiedInvite.department)?.name ||
                        verifiedInvite.department}
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      Official Email: {verifiedInvite.email} · Joining Date:{' '}
                      {verifiedInvite.joiningDate}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Choose Private Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3.5 py-2 text-sm text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {busy ? 'Activating Account...' : 'Set Password & Activate Employee Account'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};
