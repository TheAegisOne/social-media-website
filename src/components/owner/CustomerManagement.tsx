import React, { useState } from 'react';
import { Ban, CheckCircle2, Search, UserCheck } from 'lucide-react';
import { ownerUpdateUser } from '../../lib/firestoreService';
import type { EditingRequest, UserProfile } from '../../types/domain';

interface CustomerManagementProps {
  actor: UserProfile;
  customers: UserProfile[];
  employees: UserProfile[];
  editingRequests: EditingRequest[];
}

export const CustomerManagement: React.FC<CustomerManagementProps> = ({
  actor,
  customers,
  employees,
  editingRequests,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<UserProfile | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isOwner = actor.role === 'owner' || Boolean(actor.isSuperAdmin);
  const editors = employees.filter(
    (e) => e.role === 'video_editor' && e.accountStatus === 'active'
  );
  const managers = employees.filter(
    (e) => e.role === 'manager' && e.accountStatus === 'active'
  );

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.displayName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.onboarding?.niche || '').toLowerCase().includes(q)
    );
  });

  const handleAssign = async (
    customer: UserProfile,
    field: 'assignedEditorId' | 'assignedManagerId',
    empUid: string
  ) => {
    setFeedback(null);
    const emp = employees.find((e) => e.uid === empUid);
    const updates: Partial<UserProfile> =
      field === 'assignedEditorId'
        ? { assignedEditorId: empUid || '', assignedEditorName: emp?.displayName || '' }
        : { assignedManagerId: empUid || '' };

    try {
      await ownerUpdateUser({
        targetUid: customer.uid,
        updates,
        actor,
        auditSummary: `Assigned ${field} = ${emp?.displayName || 'Unassigned'} for customer ${customer.displayName}`,
      });
      setFeedback(`Updated assignment for ${customer.displayName}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update assignment.');
    }
  };

  const handleToggleBlock = async (customer: UserProfile) => {
    if (!isOwner) return;
    const nextStatus = customer.accountStatus === 'blocked' ? 'active' : 'blocked';
    try {
      await ownerUpdateUser({
        targetUid: customer.uid,
        updates: { accountStatus: nextStatus },
        actor,
        auditSummary: `${nextStatus === 'blocked' ? 'Blocked' : 'Unblocked'} customer ${customer.email}`,
      });
      setFeedback(`Customer ${customer.displayName} is now ${nextStatus}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update customer access.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-medium text-cyan-400">Customer Directory &amp; Isolation</p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Customer Management ({customers.length})
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect onboarding profiles, subscription status, assigned editors, and access state.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, email, niche..."
            className="w-full rounded-lg border border-white/10 bg-[#0D1426] py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-8">
          {filtered.length === 0 ? (
            <p className="text-sm text-slate-400">No customers match your filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Customer</th>
                    <th className="py-2 pr-3 font-medium">Subscription</th>
                    <th className="py-2 pr-3 font-medium">AI Quota</th>
                    <th className="py-2 pr-3 font-medium">Assigned Editor</th>
                    <th className="py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filtered.map((c) => {
                    const reqCount = editingRequests.filter((r) => r.customerId === c.uid).length;
                    return (
                      <tr
                        key={c.uid}
                        onClick={() => setSelectedCustomer(c)}
                        className={`cursor-pointer hover:bg-white/[0.03] ${
                          selectedCustomer?.uid === c.uid ? 'bg-blue-950/30' : ''
                        }`}
                      >
                        <td className="py-3 pr-3">
                          <div className="font-medium text-white">{c.displayName}</div>
                          <div className="text-slate-400">{c.email}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                            {c.accountStatus} · {reqCount} editing requests
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="text-slate-200">{c.subscriptionPlanName || 'No Plan'}</div>
                          <div className="text-[11px] text-cyan-400">
                            {c.subscriptionStatus || 'none'}
                          </div>
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-300 tabular-nums">
                          {c.aiUsageCount} / {c.aiMonthlyQuota}
                        </td>
                        <td className="py-3 pr-3" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={c.assignedEditorId || ''}
                            onChange={(e) => handleAssign(c, 'assignedEditorId', e.target.value)}
                            className="rounded border border-white/10 bg-[#080C17] px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="">Unassigned</option>
                            {editors.map((ed) => (
                              <option key={ed.uid} value={ed.uid}>
                                {ed.displayName}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3" onClick={(e) => e.stopPropagation()}>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(c)}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] ${
                                c.accountStatus === 'blocked'
                                  ? 'border-emerald-500/30 text-emerald-300 hover:bg-emerald-950/30'
                                  : 'border-rose-500/30 text-rose-300 hover:bg-rose-950/30'
                              }`}
                            >
                              {c.accountStatus === 'blocked' ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>Unblock</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="h-3 w-3" />
                                  <span>Block</span>
                                </>
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Customer Onboarding & Manager Detail */}
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserCheck className="h-4 w-4 text-purple-400" />
            <span>Customer Profile &amp; Onboarding</span>
          </div>

          {!selectedCustomer ? (
            <p className="mt-4 text-xs text-slate-400">
              Select a customer row to inspect their saved onboarding profile, Meta OAuth status,
              and Manager assignment.
            </p>
          ) : (
            <div className="mt-4 space-y-4 text-xs">
              <div>
                <div className="text-base font-semibold text-white">
                  {selectedCustomer.displayName}
                </div>
                <div className="text-slate-400">{selectedCustomer.email}</div>
              </div>

              <div>
                <label className="block text-slate-400">Assigned Manager</label>
                <select
                  value={selectedCustomer.assignedManagerId || ''}
                  onChange={(e) =>
                    handleAssign(selectedCustomer, 'assignedManagerId', e.target.value)
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Unassigned</option>
                  {managers.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName} ({m.employeeId || 'Manager'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-white/10 pt-3">
                <div className="font-semibold text-slate-200">Instagram Connection</div>
                <p className="mt-1 text-slate-400">
                  {selectedCustomer.instagramConnection?.connected
                    ? `Connected as @${selectedCustomer.instagramConnection.igUsername} (${selectedCustomer.instagramConnection.pageName})`
                    : 'Not connected via Meta OAuth'}
                </p>
              </div>

              <div className="border-t border-white/10 pt-3">
                <div className="font-semibold text-slate-200">Saved Onboarding Profile</div>
                {!selectedCustomer.onboarding ? (
                  <p className="mt-1 text-slate-500">Customer has not completed onboarding yet.</p>
                ) : (
                  <dl className="mt-2 space-y-1.5 text-slate-300">
                    <div>
                      <span className="text-slate-500">Account Type:</span>{' '}
                      {selectedCustomer.onboarding.accountType}
                    </div>
                    <div>
                      <span className="text-slate-500">Content Type:</span>{' '}
                      {selectedCustomer.onboarding.contentType}
                    </div>
                    <div>
                      <span className="text-slate-500">Niche:</span>{' '}
                      {selectedCustomer.onboarding.niche}
                    </div>
                    <div>
                      <span className="text-slate-500">Main Goal:</span>{' '}
                      {selectedCustomer.onboarding.mainGoal}
                    </div>
                    <div>
                      <span className="text-slate-500">Posting Cadence:</span>{' '}
                      {selectedCustomer.onboarding.postingFrequency}
                    </div>
                    <div>
                      <span className="text-slate-500">Followers:</span>{' '}
                      {selectedCustomer.onboarding.followerRange}
                    </div>
                    <div>
                      <span className="text-slate-500">Language &amp; Region:</span>{' '}
                      {selectedCustomer.onboarding.preferredLanguage} ·{' '}
                      {selectedCustomer.onboarding.region}
                    </div>
                  </dl>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
