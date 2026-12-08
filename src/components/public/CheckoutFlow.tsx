import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  checkPublicPaymentStatus,
  fetchPublicCatalog,
  submitPublicPayment,
} from '../../lib/firestoreService';
import type { CompanySettings, PaymentStatus, SubscriptionPlan } from '../../types/domain';
import { DEFAULT_COMPANY_SETTINGS } from '../../types/domain';
import { Footer } from '../common/Footer';

interface CheckoutFlowProps {
  initialPlanId?: string;
  initialStep?: 'pay' | 'status' | 'activate';
  onBackToHome: () => void;
  onNavigateLogin: () => void;
  onActivationSuccess: () => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export const CheckoutFlow: React.FC<CheckoutFlowProps> = ({
  initialPlanId,
  initialStep = 'pay',
  onBackToHome,
  onNavigateLogin,
  onActivationSuccess,
}) => {
  const { profile, activateVerifiedCustomerAccount, linkVerifiedPaymentToCurrentAccount } =
    useAuth();

  const [step, setStep] = useState<'pay' | 'status' | 'activate'>(initialStep);
  const [catalog, setCatalog] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlanId || 'creator_pro');

  // Step 1: Payment Submission
  const [customerName, setCustomerName] = useState(profile?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(profile?.email || '');
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState<{
    utr: string;
    email: string;
    message: string;
  } | null>(null);

  // Step 2: Check Status
  const [lookupEmail, setLookupEmail] = useState(profile?.email || '');
  const [lookupUtr, setLookupUtr] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusResult, setStatusResult] = useState<{
    found: boolean;
    status?: PaymentStatus;
    planName?: string;
    amountInr?: number;
    customerName?: string;
    reviewNotes?: string;
    canCreateAccount?: boolean;
    claimed?: boolean;
    submittedAt?: string;
  } | null>(null);

  // Step 3: Create Verified Customer Account
  const [actEmail, setActEmail] = useState(profile?.email || '');
  const [actUtr, setActUtr] = useState('');
  const [actName, setActName] = useState('');
  const [actPassword, setActPassword] = useState('');
  const [actConfirmPassword, setActConfirmPassword] = useState('');
  const [activating, setActivating] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchPublicCatalog().then((data) => {
      setCatalog(data);
      const avail = (data.plans || []).filter((p) => p.available !== false);
      if (initialPlanId && avail.some((p) => p.id === initialPlanId)) {
        setSelectedPlanId(initialPlanId);
      } else if (avail.length > 0 && !avail.some((p) => p.id === selectedPlanId)) {
        setSelectedPlanId(avail[0].id);
      }
    });
  }, [initialPlanId]);

  const availablePlans: SubscriptionPlan[] = useMemo(
    () => (catalog.plans || DEFAULT_COMPANY_SETTINGS.plans).filter((p) => p.available !== false),
    [catalog.plans]
  );

  const selectedPlan = useMemo(
    () => availablePlans.find((p) => p.id === selectedPlanId) || availablePlans[0],
    [availablePlans, selectedPlanId]
  );

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!selectedPlan) {
      setError('Please choose an available subscription plan.');
      return;
    }
    if (!screenshotFile) {
      setError('Please upload your UPI payment proof screenshot (PNG, JPG, or WEBP).');
      return;
    }
    if (screenshotFile.size > 6 * 1024 * 1024) {
      setError('Payment screenshot must be under 6 MB.');
      return;
    }

    setSubmittingPayment(true);
    try {
      const screenshotDataUrl = await readFileAsDataUrl(screenshotFile);
      const res = await submitPublicPayment({
        customerName,
        customerEmail,
        planId: selectedPlan.id,
        utrNumber,
        paymentDate,
        screenshotDataUrl,
      });

      const normalizedEmail = res.submission.customerEmail;
      const normalizedUtr = res.submission.utrNumber;
      setPaymentSuccess({
        utr: normalizedUtr,
        email: normalizedEmail,
        message: res.message,
      });
      setLookupEmail(normalizedEmail);
      setLookupUtr(normalizedUtr);
      setActEmail(normalizedEmail);
      setActUtr(normalizedUtr);
      setActName(res.submission.customerName);
      setUtrNumber('');
      setScreenshotFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit payment proof.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setCheckingStatus(true);
    try {
      const res = await checkPublicPaymentStatus(lookupEmail, lookupUtr);
      setStatusResult(res);
      if (res.found && res.canCreateAccount) {
        setActEmail(lookupEmail.trim().toLowerCase());
        setActUtr(lookupUtr.trim().toUpperCase());
        if (res.customerName) setActName(res.customerName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up payment status.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleActivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setActivating(true);
    try {
      if (profile) {
        const res = await linkVerifiedPaymentToCurrentAccount(actUtr);
        setNotice(`Verified ${res.planName} subscription linked to your existing account.`);
        onActivationSuccess();
      } else {
        const res = await activateVerifiedCustomerAccount({
          email: actEmail,
          utr: actUtr,
          password: actPassword,
          confirmPassword: actConfirmPassword,
          displayName: actName,
        });
        setNotice(`Verified ${res.planName} account created. Opening your onboarding workspace...`);
        onActivationSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate verified account.');
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#080C17] text-slate-100">
      {/* Header */}
      <header className="border-b border-white/[0.08] bg-[#080C17]/95 px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Home</span>
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <Building2 className="h-4 w-4 text-cyan-400" />
              <span className="font-display text-sm font-bold text-white">SocialPilot AI</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateLogin}
            className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
          >
            Already have an account? Login →
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Verified Customer Purchase &amp; Onboarding
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Choose Plan, Complete UPI Payment &amp; Activate After Verification
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
            Flow: Select Plan → Submit Manual UPI Proof → Owner Verification → Create Verified
            Customer Account → Onboarding &amp; Meta Instagram Connection.
          </p>
        </div>

        {/* 3-Step Switcher */}
        <div className="mt-8 grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-[#0C1324] p-1.5 sm:grid-cols-3">
          {(
            [
              ['pay', '1. Pay via Manual UPI QR'],
              ['status', '2. Check Verification Status'],
              ['activate', '3. Create Verified Account'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setStep(id);
                setError(null);
                setNotice(null);
              }}
              className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                step === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        {/* STEP 1: MANUAL UPI PAYMENT */}
        {step === 'pay' && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Plan Selection & UPI QR Details */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-2xl border border-white/10 bg-[#0C1324] p-6">
                <h2 className="font-display text-base font-bold text-white">Selected Plan</h2>
                <div className="mt-4 space-y-2.5">
                  {availablePlans.map((plan) => {
                    const active = selectedPlan?.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-blue-500 bg-blue-950/35'
                            : 'border-white/10 bg-[#080D1B] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">{plan.name}</div>
                          <div className="text-xs text-slate-400">
                            {plan.monthlyAiQuota} AI runs · Up to {plan.monthlyEdits} human edits
                          </div>
                        </div>
                        <div className="font-display text-lg font-bold text-cyan-300 tabular-nums">
                          ₹{plan.priceInr.toLocaleString('en-IN')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0C1324] p-6">
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-cyan-400" />
                  <h2 className="font-display text-base font-bold text-white">
                    Official Manual UPI QR Details
                  </h2>
                </div>

                {!catalog.qrPaymentsEnabled ? (
                  <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/30 p-4 text-xs text-amber-200">
                    Manual UPI QR payments are currently paused by the Owner. Please check back
                    shortly or contact support.
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {catalog.upiQrUrl ? (
                      <div className="flex justify-center rounded-xl border border-white/10 bg-white p-4">
                        <img
                          src={catalog.upiQrUrl}
                          alt="SocialPilot AI official UPI payment QR code"
                          className="h-52 w-52 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/15 bg-[#080D1B] p-6 text-center text-xs text-slate-400">
                        Use the official UPI ID below to transfer the exact plan amount, or wait
                        for the Owner to upload a scannable QR image in Company Settings.
                      </div>
                    )}

                    <div className="space-y-2 rounded-xl border border-white/10 bg-[#080D1B] p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Receiver Name</span>
                        <span className="font-semibold text-white">{catalog.upiReceiverName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Official UPI ID</span>
                        <span className="font-mono font-semibold text-cyan-300">
                          {catalog.upiId}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                        <span className="text-slate-400">Exact Amount</span>
                        <span className="font-display text-base font-bold text-white tabular-nums">
                          ₹{(selectedPlan?.priceInr || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-blue-500/20 bg-blue-950/25 p-3 text-xs text-slate-300">
                      Security guarantee: Uploading a screenshot never auto-activates a plan.
                      Duplicate UTRs are rejected automatically, and payment proofs remain strictly
                      private to the Owner.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Payment Proof Submission Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-white/10 bg-[#0C1324] p-6 sm:p-8">
                <h2 className="font-display text-lg font-bold text-white">
                  Submit Your Payment Proof for Verification
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  After transferring via UPI, enter your details, UTR/Reference ID, and upload your
                  private screenshot below.
                </p>

                {paymentSuccess ? (
                  <div className="mt-6 space-y-5 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-6">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      <div>
                        <h3 className="text-base font-semibold text-white">
                          Payment Proof Submitted — Status: Pending Verification
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {paymentSuccess.message}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 rounded-lg border border-white/10 bg-[#080D1B] p-4 text-xs sm:grid-cols-2">
                      <div>
                        <div className="text-slate-400">Registered Email</div>
                        <div className="mt-0.5 font-semibold text-white">
                          {paymentSuccess.email}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Submitted UTR</div>
                        <div className="mt-0.5 font-mono font-semibold text-cyan-300">
                          {paymentSuccess.utr}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setStep('status')}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
                      >
                        <span>Check Verification Status</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentSuccess(null)}
                        className="rounded-lg border border-white/15 px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white"
                      >
                        Submit Another Payment
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handlePaymentSubmit} className="mt-6 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Full Name / Brand Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Customer Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="you@domain.com"
                          className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Use this exact email when creating your account after verification.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          UTR / UPI Transaction Reference Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder="e.g., 434298765432"
                          className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 font-mono text-sm text-white uppercase focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Payment Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={paymentDate}
                          onChange={(e) => setPaymentDate(e.target.value)}
                          className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Private Payment Proof Screenshot (PNG / JPG / WEBP, max 6 MB) *
                      </label>
                      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-white/20 bg-[#080D1B] px-4 py-4 hover:border-blue-400/60 transition-colors">
                        <div className="flex items-center gap-3">
                          <Upload className="h-5 w-5 text-cyan-400" />
                          <div className="text-xs">
                            <div className="font-medium text-white">
                              {screenshotFile
                                ? screenshotFile.name
                                : 'Click to attach UPI payment screenshot'}
                            </div>
                            <div className="text-slate-500">
                              Stored privately — visible only to Lucky Sir (Owner) for verification
                            </div>
                          </div>
                        </div>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingPayment || !catalog.qrPaymentsEnabled}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:from-blue-500 hover:to-cyan-400 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>
                        {submittingPayment
                          ? 'Submitting Private Payment Proof...'
                          : `Submit ₹${(selectedPlan?.priceInr || 0).toLocaleString('en-IN')} Payment Proof for Verification`}
                      </span>
                    </button>

                    <div className="border-t border-white/10 pt-4 text-center text-xs text-slate-400">
                      Already have an existing SocialPilot AI customer account?{' '}
                      <button
                        type="button"
                        onClick={onNavigateLogin}
                        className="font-semibold text-cyan-300 hover:underline"
                      >
                        Login here
                      </button>{' '}
                      to purchase from your billing tab or link a verified UTR.
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: CHECK VERIFICATION STATUS */}
        {step === 'status' && (
          <div className="mt-6 max-w-2xl rounded-2xl border border-white/10 bg-[#0C1324] p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-white">
              Check Payment Verification Status
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter the email and UTR reference number you submitted to check whether the Owner has
              verified your payment.
            </p>

            <form onSubmit={handleCheckStatus} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Submitted Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    UTR Reference Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={lookupUtr}
                    onChange={(e) => setLookupUtr(e.target.value)}
                    placeholder="434298765432"
                    className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 font-mono text-sm text-white uppercase"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={checkingStatus}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                <Search className="h-4 w-4" />
                <span>{checkingStatus ? 'Checking...' : 'Check Status'}</span>
              </button>
            </form>

            {statusResult && (
              <div className="mt-6 rounded-xl border border-white/10 bg-[#080D1B] p-5">
                {!statusResult.found ? (
                  <p className="text-sm text-slate-300">
                    No payment submission matched that email and UTR combination. Double-check your
                    UTR reference or submit your payment proof in Step 1.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div>
                        <div className="text-xs text-slate-400">Plan &amp; Amount</div>
                        <div className="text-sm font-semibold text-white tabular-nums">
                          {statusResult.planName} · ₹
                          {(statusResult.amountInr || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div
                        className={`text-xs font-semibold ${
                          statusResult.status === 'Verified'
                            ? 'text-emerald-400'
                            : statusResult.status === 'Rejected' ||
                                statusResult.status === 'Suspicious'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                        }`}
                      >
                        Status: {statusResult.status}
                      </div>
                    </div>

                    {statusResult.reviewNotes && (
                      <div className="text-xs text-slate-300">
                        <span className="text-slate-500">Owner Note: </span>
                        {statusResult.reviewNotes}
                      </div>
                    )}

                    {statusResult.claimed ? (
                      <div className="space-y-3">
                        <p className="text-xs text-emerald-300">
                          This verified payment has already been linked to an active customer
                          account.
                        </p>
                        <button
                          type="button"
                          onClick={onNavigateLogin}
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                        >
                          <span>Go to Login</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : statusResult.canCreateAccount ? (
                      <div className="space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-950/25 p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Payment Verified by Owner! Ready for Account Creation.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep('activate')}
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <UserCheck className="h-4 w-4" />
                          <span>Proceed to Create Customer Account</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Clock className="h-4 w-4 text-amber-300" />
                        <span>
                          Account creation unlocks automatically as soon as Lucky Sir verifies this
                          UTR.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: CREATE CUSTOMER ACCOUNT (VERIFIED PAYMENTS ONLY) */}
        {step === 'activate' && (
          <div className="mt-6 max-w-2xl rounded-2xl border border-white/10 bg-[#0C1324] p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-white">
              {profile
                ? 'Link Verified Payment to Your Existing Account'
                : 'Create Your Verified Customer Account'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {profile
                ? `Signed in as ${profile.email}. Enter your Owner-verified UTR to activate your subscription on this account.`
                : 'Available strictly after Owner payment verification. Choose your private password to unlock onboarding, Meta Instagram connection, and your personal dashboard.'}
            </p>

            <form onSubmit={handleActivateAccount} className="mt-5 space-y-4">
              {!profile && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Verified Payment Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={actEmail}
                      onChange={(e) => setActEmail(e.target.value)}
                      placeholder="Email used during UPI submission"
                      className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={actName}
                      onChange={(e) => setActName(e.target.value)}
                      placeholder="Your name or brand name"
                      className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Verified UTR Reference Number *
                </label>
                <input
                  type="text"
                  required
                  value={actUtr}
                  onChange={(e) => setActUtr(e.target.value)}
                  placeholder="Enter your Owner-verified UTR"
                  className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 font-mono text-sm text-white uppercase"
                />
              </div>

              {!profile && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Choose Private Password (min 8 chars) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={actPassword}
                      onChange={(e) => setActPassword(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={actConfirmPassword}
                      onChange={(e) => setActConfirmPassword(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={activating}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                <span>
                  {activating
                    ? 'Verifying & Activating...'
                    : profile
                      ? 'Verify UTR & Activate Plan on My Account'
                      : 'Verify Payment & Create Customer Account'}
                </span>
              </button>
            </form>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};
