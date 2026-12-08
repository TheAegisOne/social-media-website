import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  QrCode,
  RefreshCw,
  Settings2,
  Upload,
  X,
} from 'lucide-react';
import {
  fetchOwnerPaymentScreenshotBlobUrl,
  fetchOwnerPublicPayments,
  getCompanySettings,
  reviewOwnerPublicPayment,
  reviewPaymentRequest,
  saveCompanySettings,
  submitPaymentRequest,
  uploadPrivateFile,
} from '../../lib/firestoreService';
import type {
  CompanySettings,
  PaymentRequest,
  PaymentStatus,
  PublicPaymentSubmission,
  SubscriptionPlan,
  UserProfile,
} from '../../types/domain';
import { DEFAULT_COMPANY_SETTINGS } from '../../types/domain';

interface PaymentsWorkspaceProps {
  currentUser: UserProfile;
  payments: PaymentRequest[];
}

const PAYMENT_STATUSES: PaymentStatus[] = [
  'Pending',
  'Under Review',
  'Verified',
  'Rejected',
  'Suspicious',
];

export const PaymentsWorkspace: React.FC<PaymentsWorkspaceProps> = ({
  currentUser,
  payments,
}) => {
  const isOwner = currentUser.role === 'owner' || Boolean(currentUser.isSuperAdmin);
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('creator_pro');

  // Customer payment form
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Owner settings & review state
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  // Owner Public Checkout Verification Queue
  const [publicPayments, setPublicPayments] = useState<PublicPaymentSubmission[]>([]);
  const [loadingPublicPayments, setLoadingPublicPayments] = useState(false);
  const [previewScreenshot, setPreviewScreenshot] = useState<{
    utr: string;
    blobUrl: string;
  } | null>(null);

  const loadPublicPayments = async () => {
    if (!isOwner) return;
    setLoadingPublicPayments(true);
    try {
      const list = await fetchOwnerPublicPayments();
      setPublicPayments(list);
    } finally {
      setLoadingPublicPayments(false);
    }
  };

  useEffect(() => {
    getCompanySettings().then((s) => {
      setSettings(s);
      if (s.plans?.[0] && !s.plans.find((p) => p.id === selectedPlanId)) {
        setSelectedPlanId(s.plans[0].id);
      }
    });
    if (isOwner) {
      loadPublicPayments();
    }
  }, [isOwner]);

  useEffect(() => {
    return () => {
      if (previewScreenshot?.blobUrl) {
        URL.revokeObjectURL(previewScreenshot.blobUrl);
      }
    };
  }, [previewScreenshot]);

  const selectedPlan: SubscriptionPlan =
    settings.plans.find((p) => p.id === selectedPlanId) || settings.plans[0];

  const handleCustomerSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenshotFile) {
      setFeedback('Please upload your UPI payment screenshot before submitting.');
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await submitPaymentRequest({
        customer: currentUser,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        amountInr: selectedPlan.priceInr,
        utrNumber,
        paymentDate,
        screenshotFile,
      });
      setUtrNumber('');
      setScreenshotFile(null);
      setFeedback(
        'Payment request submitted. Your subscription activates once Lucky Sir verifies your UTR record.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to submit payment request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadQrImage = async (file: File | null) => {
    if (!file || !isOwner) return;
    setUploadingQr(true);
    setFeedback(null);
    try {
      const uploaded = await uploadPrivateFile(file, `company/upi_qr_${Date.now()}_${file.name}`);
      const next = { ...settings, upiQrUrl: uploaded.url };
      setSettings(next);
      await saveCompanySettings(next, currentUser);
      setFeedback('Active UPI QR code updated.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to upload QR image.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      await saveCompanySettings(settings, currentUser);
      setFeedback('UPI payment configuration and subscription plans saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save payment settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePlanFieldChange = <K extends keyof SubscriptionPlan>(
    planId: string,
    field: K,
    value: SubscriptionPlan[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === planId ? { ...p, [field]: value } : p)),
    }));
  };

  const handleViewPublicScreenshot = async (sub: PublicPaymentSubmission) => {
    setFeedback(null);
    try {
      if (previewScreenshot?.blobUrl) {
        URL.revokeObjectURL(previewScreenshot.blobUrl);
      }
      const blobUrl = await fetchOwnerPaymentScreenshotBlobUrl(sub.id);
      setPreviewScreenshot({ utr: sub.utrNumber, blobUrl });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load payment proof screenshot.');
    }
  };

  const handleReviewPublicPayment = async (sub: PublicPaymentSubmission, status: PaymentStatus) => {
    setFeedback(null);
    try {
      const updated = await reviewOwnerPublicPayment({
        id: sub.id,
        status,
        reviewNotes: reviewNotesMap[sub.id] ?? sub.reviewNotes ?? '',
      });
      setPublicPayments((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setFeedback(
        `Public checkout UTR ${sub.utrNumber} marked as ${status}.${
          status === 'Verified'
            ? ' Customer can now create their verified SocialPilot AI account.'
            : ''
        }`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update public payment status.');
    }
  };

  const handleOwnerReview = async (payment: PaymentRequest, status: PaymentStatus) => {
    const plan = settings.plans.find((p) => p.id === payment.planId);
    setFeedback(null);
    try {
      await reviewPaymentRequest({
        payment,
        newStatus: status,
        reviewNotes: reviewNotesMap[payment.id] || '',
        planQuota: plan?.monthlyAiQuota || 100,
        actor: currentUser,
      });
      setFeedback(
        `Payment UTR ${payment.utrNumber} marked as ${status}.${status === 'Verified' ? ' Customer subscription activated.' : ''}`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to review payment.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <p className="text-xs font-medium text-cyan-400">
          Payment &amp; Subscription Department · Manual UPI QR Verification
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">
          {isOwner ? 'UPI QR Configuration & Payment Verification' : 'Subscription Plans & UPI Payment'}
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Duplicate UTR numbers are automatically rejected. Payment screenshots remain private and
          only Owner verification activates a subscription.
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Owner Settings & Plan Price Editor */}
      {isOwner && (
        <form
          onSubmit={handleSaveSettings}
          className="grid grid-cols-1 gap-5 rounded-xl border border-purple-500/25 bg-[#0D1426] p-5 lg:grid-cols-12"
        >
          <div className="flex items-center justify-between lg:col-span-12">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Settings2 className="h-4 w-4 text-purple-400" />
              <span>Owner Payment Controls (UPI QR &amp; Editable Plans)</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={settings.qrPaymentsEnabled}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, qrPaymentsEnabled: e.target.checked }))
                }
              />
              <span>Enable Manual UPI QR Payments</span>
            </label>
          </div>

          <div className="space-y-3 lg:col-span-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">UPI Receiver Name</label>
              <input
                type="text"
                value={settings.upiReceiverName}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, upiReceiverName: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">UPI ID</label>
              <input
                type="text"
                value={settings.upiId}
                onChange={(e) => setSettings((prev) => ({ ...prev, upiId: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Upload / Replace UPI QR Image
              </label>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingQr}
                onChange={(e) => handleUploadQrImage(e.target.files?.[0] || null)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-slate-300"
              />
            </div>
          </div>

          <div className="space-y-2 lg:col-span-8">
            <div className="text-xs font-medium text-slate-300">
              Editable Subscription Plans (Synced Live to Public Homepage &amp; Checkout)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {settings.plans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-lg border border-white/10 bg-[#080C17] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={plan.name}
                      onChange={(e) => handlePlanFieldChange(plan.id, 'name', e.target.value)}
                      className="w-full rounded border border-white/10 bg-[#0D1426] px-2 py-1 text-xs font-semibold text-white"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={plan.available !== false}
                      onChange={(e) =>
                        handlePlanFieldChange(plan.id, 'available', e.target.checked)
                      }
                    />
                    <span>Available on website</span>
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[10px] text-slate-400">Price (₹ / mo)</label>
                      <input
                        type="number"
                        min={1}
                        value={plan.priceInr}
                        onChange={(e) =>
                          handlePlanFieldChange(plan.id, 'priceInr', Number(e.target.value))
                        }
                        className="mt-0.5 w-full rounded border border-white/10 bg-[#0D1426] px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400">AI Runs / mo</label>
                      <input
                        type="number"
                        min={1}
                        value={plan.monthlyAiQuota}
                        onChange={(e) =>
                          handlePlanFieldChange(plan.id, 'monthlyAiQuota', Number(e.target.value))
                        }
                        className="mt-0.5 w-full rounded border border-white/10 bg-[#0D1426] px-2 py-1 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Human Video Edits / mo</label>
                    <input
                      type="number"
                      min={0}
                      value={plan.monthlyEdits}
                      onChange={(e) =>
                        handlePlanFieldChange(plan.id, 'monthlyEdits', Number(e.target.value))
                      }
                      className="mt-0.5 w-full rounded border border-white/10 bg-[#0D1426] px-2 py-1 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Features (1 per line)</label>
                    <textarea
                      rows={3}
                      value={plan.features.join('\n')}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          plan.id,
                          'features',
                          e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                        )
                      }
                      className="mt-0.5 w-full rounded border border-white/10 bg-[#0D1426] px-2 py-1 text-[11px] text-slate-200"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-medium text-white hover:bg-purple-500 disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Payment Settings & Sync Public Plans'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Owner Public Storefront Checkout Verification Queue */}
      {isOwner && (
        <div className="rounded-xl border border-cyan-500/25 bg-[#0D1426] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Public Website Checkout Submissions ({publicPayments.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                New customers who paid on the public website. Verifying a UTR here unlocks their
                customer account creation.
              </p>
            </div>
            <button
              type="button"
              onClick={loadPublicPayments}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPublicPayments ? 'animate-spin' : ''}`} />
              <span>Refresh Queue</span>
            </button>
          </div>

          {publicPayments.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {loadingPublicPayments
                ? 'Loading public checkout submissions...'
                : 'No public checkout UPI submissions yet.'}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {publicPayments.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {sub.planName} · ₹{sub.amountInr.toLocaleString('en-IN')}
                      </span>
                      <span className="font-mono text-cyan-300">UTR: {sub.utrNumber}</span>
                      <span
                        className={`font-semibold ${
                          sub.status === 'Verified'
                            ? 'text-emerald-400'
                            : sub.status === 'Rejected' || sub.status === 'Suspicious'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                        }`}
                      >
                        · {sub.status}
                      </span>
                      {sub.claimed && (
                        <span className="text-emerald-300">· Customer Account Created</span>
                      )}
                    </div>
                    <div className="text-slate-400">
                      {sub.customerName} ({sub.customerEmail}) · Paid {sub.paymentDate}
                    </div>
                    {sub.reviewNotes && (
                      <div className="text-slate-400">Note: {sub.reviewNotes}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {sub.hasScreenshot && (
                      <button
                        type="button"
                        onClick={() => handleViewPublicScreenshot(sub)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Private Proof</span>
                      </button>
                    )}

                    <input
                      type="text"
                      value={reviewNotesMap[sub.id] ?? sub.reviewNotes ?? ''}
                      onChange={(e) =>
                        setReviewNotesMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                      }
                      placeholder="Verification note"
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-white"
                    />

                    <select
                      value={sub.status}
                      onChange={(e) =>
                        handleReviewPublicPayment(sub, e.target.value as PaymentStatus)
                      }
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-purple-300"
                    >
                      {PAYMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    {sub.status !== 'Verified' && (
                      <button
                        type="button"
                        onClick={() => handleReviewPublicPayment(sub, 'Verified')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Verify Payment</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Authenticated Private Payment Proof Viewer Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-xl border border-white/15 bg-[#0A1020]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="font-mono text-xs text-cyan-300">
                Private Payment Proof · UTR {previewScreenshot.utr}
              </div>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewScreenshot.blobUrl);
                  setPreviewScreenshot(null);
                }}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center overflow-auto bg-[#060913] p-4">
              <img
                src={previewScreenshot.blobUrl}
                alt={`Private payment screenshot for UTR ${previewScreenshot.utr}`}
                className="max-h-[70vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Customer Plan Selection + UPI QR Submission */}
      {!isOwner && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {settings.plans.map((plan) => {
              const active = selectedPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-950/30'
                      : 'border-white/10 bg-[#0D1426] hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="text-xs text-slate-400">{plan.audience}</div>
                    <h3 className="mt-1 text-lg font-bold text-white">{plan.name}</h3>
                    <div className="mt-3 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                      ₹{plan.priceInr.toLocaleString('en-IN')}
                      <span className="text-xs font-normal text-slate-400"> / month</span>
                    </div>
                    <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                      {plan.features.map((f, idx) => (
                        <li key={idx}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/[0.06] text-xs font-medium text-blue-300">
                    {active ? 'Selected Plan' : 'Select Plan'}
                  </div>
                </button>
              );
            })}
          </div>

          {!settings.qrPaymentsEnabled ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-5 text-sm text-amber-200">
              Manual UPI QR payments are currently paused by SocialPilot AI administration.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0D1426] p-6 text-center lg:col-span-5">
                <div className="text-xs font-medium text-cyan-400">Active Official UPI QR</div>
                <div className="mt-1 text-base font-semibold text-white">
                  {settings.upiReceiverName}
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-300">{settings.upiId}</div>

                {settings.upiQrUrl ? (
                  <img
                    src={settings.upiQrUrl}
                    alt="Official SocialPilot AI UPI QR"
                    referrerPolicy="no-referrer"
                    className="mt-4 h-52 w-52 rounded-xl border border-white/15 bg-white object-contain p-2"
                  />
                ) : (
                  <div className="mt-4 flex h-52 w-52 flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#080C17] p-4 text-xs text-slate-400">
                    <QrCode className="h-10 w-10 text-slate-500" />
                    <span className="mt-2">
                      Pay ₹{selectedPlan.priceInr} to UPI ID above. Owner can upload QR image in
                      Payment Settings.
                    </span>
                  </div>
                )}

                <div className="mt-4 font-mono text-sm font-semibold text-white tabular-nums">
                  Amount Payable: ₹{selectedPlan.priceInr.toLocaleString('en-IN')} ({selectedPlan.name})
                </div>
              </div>

              <form
                onSubmit={handleCustomerSubmitPayment}
                className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-7"
              >
                <h2 className="text-sm font-semibold text-white">
                  Submit UPI Payment Proof for Verification
                </h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      UTR / UPI Reference Number
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      placeholder="12-digit UTR number"
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 font-mono text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Payment Date</label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Payment Screenshot (Stored Privately)
                  </label>
                  <input
                    type="file"
                    required
                    accept="image/*"
                    onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-2 text-xs text-slate-300"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  <span>
                    {submitting ? 'Submitting UTR & Proof...' : 'Submit Payment Request'}
                  </span>
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Payment History / Owner Verification Queue */}
      <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
        <h2 className="text-base font-semibold text-white">
          {isOwner ? `Payment Verification Ledger (${payments.length})` : `Your Payment Submissions (${payments.length})`}
        </h2>

        {payments.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No payment requests recorded yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-white/[0.06]">
            {payments.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {p.planName} · ₹{p.amountInr.toLocaleString('en-IN')}
                    </span>
                    <span className="font-mono text-cyan-300">UTR: {p.utrNumber}</span>
                  </div>
                  <div className="text-slate-400">
                    {p.customerName} ({p.customerEmail}) · Paid {p.paymentDate} · Status:{' '}
                    <strong className="text-white">{p.status}</strong>
                  </div>
                  {p.reviewNotes && (
                    <div className="text-slate-400">Review note: {p.reviewNotes}</div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {p.screenshotUrl && (
                    <a
                      href={p.screenshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Screenshot</span>
                    </a>
                  )}

                  {isOwner && (
                    <>
                      <input
                        type="text"
                        value={reviewNotesMap[p.id] ?? p.reviewNotes ?? ''}
                        onChange={(e) =>
                          setReviewNotesMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="Verification note"
                        className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-white"
                      />
                      <select
                        value={p.status}
                        onChange={(e) => handleOwnerReview(p, e.target.value as PaymentStatus)}
                        className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-purple-300"
                      >
                        {PAYMENT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      {p.status !== 'Verified' && (
                        <button
                          type="button"
                          onClick={() => handleOwnerReview(p, 'Verified')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Verify &amp; Activate</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
