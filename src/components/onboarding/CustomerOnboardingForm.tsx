import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { saveCustomerOnboarding } from '../../lib/firestoreService';
import type { CustomerOnboarding, UserProfile } from '../../types/domain';

interface CustomerOnboardingFormProps {
  customer: UserProfile;
}

const DEFAULT_ONBOARDING: CustomerOnboarding = {
  accountType: 'Personal Creator',
  contentType: 'Face',
  niche: '',
  mainGoal: 'Grow Reel reach & inbound leads',
  postingFrequency: '4 Reels / week',
  accountAge: '6–12 months',
  followerRange: '1K – 10K',
  preferredLanguage: 'Hinglish',
  targetAudience: '',
  region: 'India',
  aiTopics: '',
  aiLanguage: 'Hinglish',
  aiVoiceStyle: 'Energetic & conversational',
  aiContentStyle: 'Educational',
};

export const CustomerOnboardingForm: React.FC<CustomerOnboardingFormProps> = ({ customer }) => {
  const [form, setForm] = useState<CustomerOnboarding>({
    ...DEFAULT_ONBOARDING,
    ...(customer.onboarding || {}),
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await saveCustomerOnboarding(customer.uid, form);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save onboarding details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <p className="text-xs font-medium text-cyan-400">
          Customer Onboarding Profile · Synced with AI Content Studio
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Instagram Creator &amp; Brand Profile</h1>
        <p className="mt-1 text-xs text-slate-400">
          Your saved onboarding profile guides our human video editors and every AI Content Studio
          tool automatically. You can update it anytime.
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>Onboarding profile saved to Firebase and synced with AI Content Studio.</span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-white/10 bg-[#0D1426] p-6"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-300">Account Type</label>
            <select
              value={form.accountType}
              onChange={(e) =>
                setForm({
                  ...form,
                  accountType: e.target.value as CustomerOnboarding['accountType'],
                })
              }
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            >
              <option value="Personal Creator">Personal Creator</option>
              <option value="Business">Business</option>
              <option value="Brand/Company">Brand/Company</option>
              <option value="Influencer">Influencer</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Content Type</label>
            <select
              value={form.contentType}
              onChange={(e) =>
                setForm({
                  ...form,
                  contentType: e.target.value as CustomerOnboarding['contentType'],
                })
              }
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            >
              <option value="Face">Face</option>
              <option value="Faceless">Faceless</option>
              <option value="AI-generated">AI-generated</option>
              <option value="Product">Product</option>
              <option value="Mixed">Mixed</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Niche</label>
            <input
              type="text"
              required
              value={form.niche}
              onChange={(e) => setForm({ ...form, niche: e.target.value })}
              placeholder="e.g. Fitness, Real Estate, Tech, Skincare"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Main Goal</label>
            <input
              type="text"
              required
              value={form.mainGoal}
              onChange={(e) => setForm({ ...form, mainGoal: e.target.value })}
              placeholder="e.g. Reach 50K followers & drive DM inquiries"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Posting Frequency</label>
            <input
              type="text"
              value={form.postingFrequency}
              onChange={(e) => setForm({ ...form, postingFrequency: e.target.value })}
              placeholder="e.g. Daily / 4 Reels per week"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Account Age</label>
            <input
              type="text"
              value={form.accountAge}
              onChange={(e) => setForm({ ...form, accountAge: e.target.value })}
              placeholder="e.g. New / 1 year / 3+ years"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Follower Range</label>
            <select
              value={form.followerRange}
              onChange={(e) => setForm({ ...form, followerRange: e.target.value })}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            >
              <option value="0 – 1K">0 – 1K</option>
              <option value="1K – 10K">1K – 10K</option>
              <option value="10K – 50K">10K – 50K</option>
              <option value="50K – 250K">50K – 250K</option>
              <option value="250K+">250K+</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Preferred Language</label>
            <select
              value={form.preferredLanguage}
              onChange={(e) =>
                setForm({
                  ...form,
                  preferredLanguage: e.target.value as CustomerOnboarding['preferredLanguage'],
                })
              }
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Target Region</label>
            <input
              type="text"
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              placeholder="e.g. India (Tier-1 & Tier-2 cities)"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-300">Target Audience</label>
            <input
              type="text"
              required
              value={form.targetAudience}
              onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
              placeholder="e.g. Young entrepreneurs, college students, and D2C buyers aged 18–34"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {/* AI Creator Workflow Preferences */}
        <div className="border-t border-white/10 pt-5">
          <h2 className="text-sm font-semibold text-white">AI Creator Workflow Preferences</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tailors AI script hooks, voiceover direction, and storytelling tone.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Core Topics</label>
              <input
                type="text"
                value={form.aiTopics || ''}
                onChange={(e) => setForm({ ...form, aiTopics: e.target.value })}
                placeholder="e.g. AI tools, productivity, storytelling, brand case studies"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Voice Style</label>
              <input
                type="text"
                value={form.aiVoiceStyle || ''}
                onChange={(e) => setForm({ ...form, aiVoiceStyle: e.target.value })}
                placeholder="e.g. Calm authority, fast-paced energetic, dramatic narrator"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">AI Script Language</label>
              <select
                value={form.aiLanguage || form.preferredLanguage}
                onChange={(e) =>
                  setForm({
                    ...form,
                    aiLanguage: e.target.value as CustomerOnboarding['preferredLanguage'],
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Hinglish">Hinglish</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Content Style</label>
              <select
                value={form.aiContentStyle || 'Educational'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    aiContentStyle: e.target.value as CustomerOnboarding['aiContentStyle'],
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
              >
                <option value="Funny">Funny</option>
                <option value="Cinematic">Cinematic</option>
                <option value="Educational">Educational</option>
                <option value="Storytelling">Storytelling</option>
                <option value="Promotional">Promotional</option>
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Saving Profile...' : 'Save Onboarding Profile'}</span>
        </button>
      </form>
    </div>
  );
};
