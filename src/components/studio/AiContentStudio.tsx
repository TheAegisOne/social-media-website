import React, { useEffect, useState } from 'react';
import { Copy, Check, History, Sparkles, Wand2 } from 'lucide-react';
import {
  fetchCustomerAiHistory,
  getAuthHeader,
  recordAiGeneration,
  setAiAgentStatus,
} from '../../lib/firestoreService';
import type {
  AiAgent,
  AiGenerationRecord,
  AiStudioToolId,
  UserProfile,
} from '../../types/domain';

interface AiContentStudioProps {
  user: UserProfile;
  aiAgents: AiAgent[];
}

const TOOLS: Array<{ id: AiStudioToolId; label: string; desc: string }> = [
  { id: 'reel_ideas', label: 'Reel Ideas', desc: 'High-retention Instagram Reel concepts & hooks' },
  { id: 'reel_script', label: 'Reel Script & Voiceover', desc: 'Timestamped visual cues + spoken voiceover' },
  { id: 'caption_writer', label: 'Caption Writer', desc: 'Scroll-stopping captions & conversion CTAs' },
  { id: 'hashtag_generator', label: 'Hashtag Generator', desc: 'Categorized niche & discovery hashtag sets' },
  { id: 'content_strategist', label: 'Content Strategist', desc: 'Weekly Instagram pillars & growth roadmap' },
  { id: 'instagram_analyst', label: 'Instagram Analyst', desc: 'Analyzes officially connected Meta insights only' },
  { id: 'editor_brief', label: 'Editor Brief Summary', desc: 'Production brief for your human video editor' },
];

const LANGUAGES: Array<AiGenerationRecord['language']> = ['English', 'Hindi', 'Hinglish'];
const TONES: Array<AiGenerationRecord['tone']> = [
  'Professional',
  'Funny',
  'Cinematic',
  'Educational',
  'Promotional',
  'Storytelling',
];
const LENGTHS: Array<AiGenerationRecord['length']> = ['Short', 'Medium', 'Long'];

export const AiContentStudio: React.FC<AiContentStudioProps> = ({ user, aiAgents }) => {
  const [tool, setTool] = useState<AiStudioToolId>('reel_ideas');
  const [language, setLanguage] = useState<AiGenerationRecord['language']>(
    user.onboarding?.preferredLanguage || 'English'
  );
  const [tone, setTone] = useState<AiGenerationRecord['tone']>(
    user.onboarding?.aiContentStyle || 'Professional'
  );
  const [length, setLength] = useState<AiGenerationRecord['length']>('Medium');
  const [topic, setTopic] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<AiGenerationRecord[]>([]);

  const quotaRemaining = Math.max(0, (user.aiMonthlyQuota || 0) - (user.aiUsageCount || 0));

  useEffect(() => {
    fetchCustomerAiHistory(user.uid)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [user.uid]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (user.role === 'customer' && quotaRemaining <= 0) {
      setError(
        `Monthly AI Content Studio quota reached (${user.aiUsageCount}/${user.aiMonthlyQuota}). Upgrade your plan to continue.`
      );
      return;
    }

    if (tool === 'instagram_analyst' && !user.instagramConnection?.connected) {
      setError(
        'Connect your official Instagram Professional account via Meta OAuth first. SocialPilot AI never invents Instagram metrics.'
      );
      return;
    }

    setLoading(true);
    // Find a configured AI agent in AI Content Studio / Content Strategy to reflect real backend execution status
    const targetAgent =
      aiAgents.find((a) => a.department === 'ai_content_studio') ||
      aiAgents.find((a) => a.department === 'content_strategy');

    if (targetAgent) {
      await setAiAgentStatus(targetAgent.id, 'Working');
    }

    try {
      const headers = await getAuthHeader();
      const resp = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          toolType: tool,
          topic,
          language,
          tone,
          length,
          onboarding: user.onboarding || null,
          instagram: user.instagramConnection || null,
        }),
      });

      const data = (await resp.json()) as { output?: string; error?: string };
      if (!resp.ok || !data.output) {
        if (targetAgent) await setAiAgentStatus(targetAgent.id, 'Needs Attention');
        throw new Error(data.error || 'AI generation failed.');
      }

      setOutput(data.output);

      const newRecord: Omit<AiGenerationRecord, 'id'> = {
        customerId: user.uid,
        toolType: tool,
        language,
        tone,
        length,
        topic: topic.trim() || 'Connected Instagram Insights Analysis',
        output: data.output,
        status: 'Completed',
        createdAt: new Date().toISOString(),
      };

      const savedId = await recordAiGeneration({
        customerId: user.uid,
        record: newRecord,
        agentId: targetAgent?.id,
      });

      setHistory((prev) => [{ id: savedId, ...newRecord }, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate content.');
    } finally {
      setLoading(false);
    }
  };

  const copyOutput = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-medium text-cyan-400">
            AI Content Studio · Instagram Exclusive
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Instagram Strategy, Scripts &amp; Editor Briefs
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            AI assists with planning, writing, analysis, and editor handoff briefs. Actual video
            editing is performed offline by human video editors.
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#0D1426] px-4 py-2 text-right">
          <div className="text-[11px] text-slate-400">Monthly AI Usage Quota</div>
          <div className="font-mono text-sm font-semibold text-white tabular-nums">
            {user.aiUsageCount} / {user.aiMonthlyQuota} used
          </div>
        </div>
      </div>

      {/* 7 Tool Selector Tabs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {TOOLS.map((item) => {
          const active = tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'border-blue-500 bg-blue-950/40 text-white'
                  : 'border-white/10 bg-[#0D1426] text-slate-300 hover:border-white/25'
              }`}
            >
              <div className="text-xs font-semibold leading-snug">{item.label}</div>
              <div className="mt-1 line-clamp-2 text-[11px] text-slate-400">{item.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Input Controls */}
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-5"
        >
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-300">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as AiGenerationRecord['language'])}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-2 text-xs text-white"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as AiGenerationRecord['tone'])}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-2 text-xs text-white"
              >
                {TONES.map((tn) => (
                  <option key={tn} value={tn}>
                    {tn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Length</label>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value as AiGenerationRecord['length'])}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-2 text-xs text-white"
              >
                {LENGTHS.map((len) => (
                  <option key={len} value={len}>
                    {len}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-[#080C17] px-3 py-2 text-xs text-slate-400">
            {user.onboarding ? (
              <span>
                Using saved profile: <strong className="text-slate-200">{user.onboarding.niche}</strong>{' '}
                · {user.onboarding.accountType} · Goal: {user.onboarding.mainGoal}
              </span>
            ) : (
              <span>
                Complete your Onboarding Profile for niche-tailored outputs automatically.
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              {tool === 'instagram_analyst'
                ? 'Analysis Focus (Optional)'
                : 'Topic, Hook Idea, or Campaign Goal'}
            </label>
            <textarea
              rows={5}
              required={tool !== 'instagram_analyst'}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                tool === 'editor_brief'
                  ? 'Describe raw clips, vibe, pacing, reference captions, and CTA for your human editor...'
                  : 'e.g. 30-second Hinglish Reel explaining morning skincare mistakes for Indian creators...'
              }
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] p-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            <Wand2 className="h-4 w-4" />
            <span>
              {loading
                ? 'Generating with SocialPilot AI...'
                : `Generate ${TOOLS.find((t) => t.id === tool)?.label}`}
            </span>
          </button>
        </form>

        {/* Live Output Panel */}
        <div className="flex flex-col rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <span>Generated Output</span>
            </div>
            {output && (
              <button
                type="button"
                onClick={copyOutput}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>

          <div className="mt-4 flex-1 overflow-y-auto">
            {!output ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-sm text-slate-500">
                <p>Select a tool, language, tone, and topic to generate Instagram content.</p>
                <p className="mt-1 text-xs">
                  All outputs are saved in your Firebase history below.
                </p>
              </div>
            ) : (
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {output}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Generation History */}
      <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <History className="h-4 w-4 text-purple-400" />
          <span>Recent Saved Generations ({history.length})</span>
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No generations recorded yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-white/[0.06]">
            {history.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setOutput(item.output)}
                className="flex w-full items-center justify-between gap-4 py-2.5 text-left hover:bg-white/[0.02]"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-white">{item.topic}</div>
                  <div className="text-xs text-slate-400">
                    {TOOLS.find((t) => t.id === item.toolType)?.label || item.toolType} ·{' '}
                    {item.language} · {item.tone} · {item.length}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
