import React, { useState } from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import { createSupportTicket, replySupportTicket } from '../../lib/firestoreService';
import type { SupportTicket, TicketStatus, UserProfile } from '../../types/domain';

interface SupportWorkspaceProps {
  currentUser: UserProfile;
  tickets: SupportTicket[];
}

export const SupportWorkspace: React.FC<SupportWorkspaceProps> = ({ currentUser, tickets }) => {
  const isStaff = currentUser.role !== 'customer';
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Video Editing');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(tickets[0]?.id ?? null);
  const selected = tickets.find((t) => t.id === selectedId) || tickets[0] || null;
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setCreating(true);
    setFeedback(null);
    try {
      const created = await createSupportTicket({
        customer: currentUser,
        subject,
        category,
        message,
      });
      setSubject('');
      setMessage('');
      setSelectedId(created.id);
      setFeedback('Support ticket submitted.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to create ticket.');
    } finally {
      setCreating(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await replySupportTicket({
        ticket: selected,
        message: replyText,
        actor: currentUser,
        nextStatus: isStaff && selected.status === 'Open' ? 'In Progress' : selected.status,
      });
      setReplyText('');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <p className="text-xs font-medium text-cyan-400">Customer Support Department</p>
        <h1 className="mt-1 text-2xl font-bold text-white">Support Desk &amp; Help Tickets</h1>
        <p className="mt-1 text-xs text-slate-400">
          Direct assistance for Instagram connection, manual video editing, subscriptions, and
          account onboarding.
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {!isStaff && (
        <form
          onSubmit={handleCreateTicket}
          className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:grid-cols-12"
        >
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-slate-300">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Question about Reel revision timeline"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-300">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
            >
              <option value="Video Editing">Video Editing</option>
              <option value="UPI Payment & Subscription">UPI Payment &amp; Subscription</option>
              <option value="Instagram Meta OAuth">Instagram Meta OAuth</option>
              <option value="AI Content Studio">AI Content Studio</option>
              <option value="General Support">General Support</option>
            </select>
          </div>
          <div className="lg:col-span-4 flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {creating ? 'Submitting...' : 'Create Support Ticket'}
            </button>
          </div>
          <div className="lg:col-span-12">
            <textarea
              rows={2}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how our team can help..."
              className="w-full rounded-lg border border-white/10 bg-[#080C17] p-3 text-sm text-white"
            />
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-4 lg:col-span-4">
          <h2 className="text-sm font-semibold text-white">Tickets ({tickets.length})</h2>
          {tickets.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No support tickets yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    selected?.id === t.id
                      ? 'border-blue-500 bg-blue-950/30'
                      : 'border-white/10 bg-[#080C17] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-white">{t.subject}</span>
                    <span className="shrink-0 text-[11px] text-cyan-300">{t.status}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {t.customerName} · {t.category}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-8">
          {!selected ? (
            <div className="flex h-56 items-center justify-center text-sm text-slate-500">
              Select a ticket to read and reply.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <LifeBuoy className="h-3.5 w-3.5 text-cyan-400" />
                    <span>{selected.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selected.customerName}</span>
                  </div>
                  <h3 className="mt-0.5 text-lg font-semibold text-white">{selected.subject}</h3>
                </div>
                {isStaff && (
                  <select
                    value={selected.status}
                    onChange={(e) =>
                      replySupportTicket({
                        ticket: selected,
                        message: `Ticket status updated to ${e.target.value}.`,
                        actor: currentUser,
                        nextStatus: e.target.value as TicketStatus,
                      })
                    }
                    className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-cyan-300"
                  >
                    {(['Open', 'In Progress', 'Resolved', 'Closed'] as TicketStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                <div className="rounded-lg border border-white/10 bg-[#080C17] p-3 text-sm text-slate-200">
                  <div className="text-xs font-semibold text-cyan-300">{selected.customerName}</div>
                  <p className="mt-1 whitespace-pre-wrap">{selected.message}</p>
                </div>

                {selected.replies?.map((r, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-white/[0.06] bg-[#111A30] p-3 text-sm text-slate-200"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        {r.senderName} ({r.senderRole.replace(/_/g, ' ')})
                      </span>
                      <span className="text-slate-500">
                        {new Date(r.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap">{r.message}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendReply} className="mt-4 flex gap-2 border-t border-white/10 pt-3">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply..."
                  className="flex-1 rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
