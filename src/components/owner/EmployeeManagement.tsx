import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Mail,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  createEmployeeInvitation,
  ownerUpdateUser,
  sendCompanyEmail,
} from '../../lib/firestoreService';
import {
  buildJoiningLetterText,
  downloadJoiningLetterPdf,
  generateJoiningLetterPdfBase64,
} from '../../lib/joiningLetterPdf';
import type {
  CompanyDepartmentId,
  EmployeeInvitation,
  UserProfile,
  UserRole,
} from '../../types/domain';
import { COMPANY_DEPARTMENTS } from '../../types/domain';

interface EmployeeManagementProps {
  owner: UserProfile;
  employees: UserProfile[];
  invitations: EmployeeInvitation[];
}

export const EmployeeManagement: React.FC<EmployeeManagementProps> = ({
  owner,
  employees,
  invitations,
}) => {
  const [employeeName, setEmployeeName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<EmployeeInvitation['role']>('video_editor');
  const [jobTitle, setJobTitle] = useState('Video Editor');
  const [department, setDepartment] = useState<CompanyDepartmentId>('human_video_editing');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [authorizedRepresentative, setAuthorizedRepresentative] = useState('Lucky Sir');
  const [letterApproved, setLetterApproved] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [creating, setCreating] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    invitation: EmployeeInvitation;
    inviteUrl: string;
    emailResult: {
      sent: boolean;
      configured: boolean;
      status: 'sent' | 'failed' | 'config_required';
      error?: string;
    };
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const previewText = buildJoiningLetterText({
    employeeName: employeeName || '[Employee Name]',
    employeeId: 'SP-EMP-XXXX (Auto-Assigned on Issue)',
    email: email || '[Official Email]',
    jobTitle: jobTitle || '[Job Title]',
    role,
    department,
    joiningDate,
    authorizedRepresentative,
  });

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!letterApproved) {
      setStatusMessage('Please preview and approve the joining letter before issuing the invitation.');
      return;
    }

    setCreating(true);
    setStatusMessage(null);
    setCreatedResult(null);

    try {
      const { invitation, inviteUrl } = await createEmployeeInvitation({
        employeeName,
        email,
        role,
        jobTitle,
        department,
        joiningDate,
        authorizedRepresentative,
        joiningLetterApproved: true,
        actor: owner,
      });

      const deptName =
        COMPANY_DEPARTMENTS.find((d) => d.id === invitation.department)?.name ??
        invitation.department;

      // Automatically generate PDF joining letter attachment for email delivery
      const pdfAttachment = generateJoiningLetterPdfBase64(invitation);

      // Attempt transactional email delivery with PDF attachment — strictly reports real provider status & logs attempt
      const emailResult = await sendCompanyEmail({
        to: invitation.email,
        template: 'employee_invitation',
        payload: {
          employeeName: invitation.employeeName,
          employeeId: invitation.employeeId,
          jobTitle: invitation.jobTitle,
          department: deptName,
          joiningDate: invitation.joiningDate,
          inviteUrl,
          authorizedRepresentative: invitation.authorizedRepresentative,
        },
        attachment: pdfAttachment,
      });

      setCreatedResult({ invitation, inviteUrl, emailResult });
      setEmployeeName('');
      setEmail('');
      setLetterApproved(false);
      setShowPreview(false);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to create employee invitation.');
    } finally {
      setCreating(false);
    }
  };

  const handleResendJoiningLetterEmail = async (inv: EmployeeInvitation) => {
    setResendingId(inv.employeeId);
    setStatusMessage(null);
    try {
      const deptName =
        COMPANY_DEPARTMENTS.find((d) => d.id === inv.department)?.name ?? inv.department;
      const pdfAttachment = generateJoiningLetterPdfBase64(inv);
      const res = await sendCompanyEmail({
        to: inv.email,
        template: 'joining_letter',
        payload: {
          employeeName: inv.employeeName,
          employeeId: inv.employeeId,
          jobTitle: inv.jobTitle,
          department: deptName,
          joiningDate: inv.joiningDate,
          authorizedRepresentative: inv.authorizedRepresentative,
        },
        attachment: pdfAttachment,
      });
      if (res.sent) {
        setStatusMessage(
          `Joining letter PDF emailed to ${inv.email} (${inv.employeeId}). Recorded in Email Delivery Logs.`
        );
      } else if (!res.configured) {
        setStatusMessage(
          `Email configuration required: Joining letter PDF for ${inv.employeeId} could not be emailed until RESEND_API_KEY and COMPANY_FROM_EMAIL are configured. You can download the PDF manually.`
        );
      } else {
        setStatusMessage(res.error || 'Email delivery failed. Check Email Delivery Logs.');
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to send joining letter email.');
    } finally {
      setResendingId(null);
    }
  };

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage('Copy failed — please copy the link manually.');
    }
  };

  const handleRevokeInvitation = async (inv: EmployeeInvitation) => {
    try {
      await updateDoc(doc(db, 'employeeInvitations', inv.tokenHash), { status: 'revoked' });
      setStatusMessage(`Revoked unused onboarding token for ${inv.employeeId}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to revoke invitation.');
    }
  };

  const handleEmployeeStatusChange = async (
    emp: UserProfile,
    nextStatus: UserProfile['accountStatus']
  ) => {
    try {
      await ownerUpdateUser({
        targetUid: emp.uid,
        updates: { accountStatus: nextStatus, employeeId: emp.employeeId },
        actor: owner,
        auditSummary: `Changed employee ${emp.employeeId || emp.email} status to ${nextStatus}`,
      });
      if (nextStatus === 'suspended') {
        await sendCompanyEmail({
          to: emp.email,
          template: 'account_suspension',
          payload: {
            employeeName: emp.displayName,
            employeeId: emp.employeeId || '',
            reason: 'Account suspended by Lucky Sir.',
          },
        });
      }
      setStatusMessage(`Updated ${emp.displayName} status to ${nextStatus}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to update employee status.');
    }
  };

  const handleEmployeeRoleChange = async (emp: UserProfile, nextRole: UserRole) => {
    try {
      await ownerUpdateUser({
        targetUid: emp.uid,
        updates: { role: nextRole },
        actor: owner,
        auditSummary: `Changed employee ${emp.employeeId || emp.email} role to ${nextRole}`,
      });
      setStatusMessage(`Updated ${emp.displayName} role to ${nextRole}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to update employee role.');
    }
  };

  const handleToggleSuperAdmin = async (emp: UserProfile) => {
    if (owner.role !== 'owner') {
      setStatusMessage('Only the Founder & Owner can assign or change Super Admin privileges.');
      return;
    }
    const nextVal = !emp.isSuperAdmin;
    try {
      await ownerUpdateUser({
        targetUid: emp.uid,
        updates: { isSuperAdmin: nextVal },
        actor: owner,
        auditSummary: `${nextVal ? 'Granted' : 'Revoked'} Super Admin privilege for ${emp.displayName}`,
      });
      setStatusMessage(
        `${nextVal ? 'Granted' : 'Revoked'} Super Admin privilege for ${emp.displayName}.`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to update privilege.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <p className="text-xs font-medium text-cyan-400">
          Employee Management Department · Permanent SP-EMP-XXXX Registry
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">
          Employee Onboarding, Joining Letters &amp; Access Control
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Issue permanent Employee IDs, preview and export PDF joining letters, and send single-use
          expiring password setup invitations.
        </p>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-blue-500/30 bg-blue-950/30 px-4 py-2.5 text-xs text-blue-200">
          {statusMessage}
        </div>
      )}

      {/* Onboarding Creation & Joining Letter Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateEmployee}
          className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-6"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserPlus className="h-4 w-4 text-blue-400" />
            <span>Create Employee &amp; Issue Joining Letter</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Employee Full Name</label>
              <input
                type="text"
                required
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Official Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="employee@socialpilotai.com"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Authorized Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as EmployeeInvitation['role'])}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="manager">Manager</option>
                <option value="video_editor">Video Editor</option>
                <option value="social_media_manager">Social Media Manager</option>
                <option value="customer_support">Customer Support</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Job Title</label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Senior Reel Editor"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as CompanyDepartmentId)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {COMPANY_DEPARTMENTS.filter((d) => d.category === 'department').map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Joining Date</label>
              <input
                type="date"
                required
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Authorized Company Representative
            </label>
            <input
              type="text"
              required
              value={authorizedRepresentative}
              onChange={(e) => setAuthorizedRepresentative(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{showPreview ? 'Hide Joining Letter Preview' : 'Preview Joining Letter'}</span>
            </button>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={letterApproved}
                onChange={(e) => setLetterApproved(e.target.checked)}
                className="rounded border-white/20 bg-[#080C17]"
              />
              <span>Owner approves joining letter</span>
            </label>
          </div>

          {showPreview && (
            <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-[#080C17] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {previewText}
            </pre>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            {creating ? 'Issuing ID & Secure Token...' : 'Approve Letter & Create Employee Invitation'}
          </button>
        </form>

        {/* Issued Result & Email Transparency Card */}
        <div className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-6">
          <h2 className="text-sm font-semibold text-white">
            Joining Letter PDF &amp; Single-Use Onboarding Link
          </h2>

          {!createdResult ? (
            <div className="rounded-lg border border-white/[0.06] bg-[#080C17] p-5 text-xs leading-relaxed text-slate-400">
              <p className="font-medium text-slate-200">Zero-Plaintext Security Protocol</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-4">
                <li>Permanent unique Employee IDs are assigned sequentially (`SP-EMP-XXXX`).</li>
                <li>
                  Each invitation creates a cryptographic single-use 48-hour token hashed with
                  SHA-256 before storage.
                </li>
                <li>
                  Employees choose and confirm their own password during onboarding — default
                  passwords are never emailed.
                </li>
                <li>
                  Email delivery status is reported honestly based on server Resend configuration.
                </li>
              </ul>
            </div>
          ) : (
            <div className="space-y-4 rounded-lg border border-cyan-500/30 bg-[#080C17] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono text-sm font-semibold text-cyan-300">
                    {createdResult.invitation.employeeId}
                  </div>
                  <div className="text-xs text-slate-300">
                    {createdResult.invitation.employeeName} · {createdResult.invitation.jobTitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadJoiningLetterPdf(createdResult.invitation)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-500 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">
                  Single-Use Password Setup Link (Expires in 48h)
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={createdResult.inviteUrl}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1426] px-2.5 py-1.5 font-mono text-xs text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyLink(createdResult.inviteUrl)}
                    className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white hover:bg-white/10"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div
                className={`rounded-lg border p-3 text-xs ${
                  createdResult.emailResult.sent
                    ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-950/25 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2 font-medium">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {createdResult.emailResult.sent
                      ? `Invitation & Joining Letter PDF delivered to ${createdResult.invitation.email}.`
                      : !createdResult.emailResult.configured
                        ? 'Email configuration required — automated email was not sent.'
                        : 'Email delivery failed — provider rejected the message.'}
                  </span>
                </div>
                {!createdResult.emailResult.sent && createdResult.emailResult.error && (
                  <p className="mt-1 text-[11px] opacity-90">
                    {createdResult.emailResult.error} Use &ldquo;Download PDF&rdquo; above and
                    share the single-use onboarding link securely. Attempt recorded in Owner Email
                    Delivery Logs.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Pending & Historical Invitations */}
          <div className="pt-2">
            <h3 className="text-xs font-semibold text-slate-300">
              Issued Invitations ({invitations.length})
            </h3>
            {invitations.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No invitations issued yet.</p>
            ) : (
              <div className="mt-2 max-h-56 divide-y divide-white/[0.06] overflow-y-auto rounded-lg border border-white/10 bg-[#080C17]">
                {invitations.map((inv) => (
                  <div
                    key={inv.tokenHash}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono text-cyan-300">{inv.employeeId}</span>{' '}
                      <span className="text-white">{inv.employeeName}</span>
                      <div className="text-[11px] text-slate-400">
                        {inv.email} · {inv.status}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadJoiningLetterPdf(inv)}
                        className="rounded border border-white/10 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/5"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        disabled={resendingId === inv.employeeId}
                        onClick={() => handleResendJoiningLetterEmail(inv)}
                        className="rounded border border-cyan-500/30 px-2 py-1 text-[11px] text-cyan-300 hover:bg-cyan-950/40 disabled:opacity-50"
                      >
                        {resendingId === inv.employeeId ? 'Sending...' : 'Email PDF'}
                      </button>
                      {inv.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleRevokeInvitation(inv)}
                          className="rounded border border-rose-500/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/40"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Employees Directory */}
      <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
        <h2 className="text-base font-semibold text-white">
          Registered Employees ({employees.length})
        </h2>
        {employees.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">
            No activated employee accounts yet. Issue an invitation above to onboard your first
            Manager, Video Editor, Social Media Manager, or Support Specialist.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-2 pr-4 font-medium">Employee ID</th>
                  <th className="py-2 pr-4 font-medium">Name &amp; Email</th>
                  <th className="py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 pr-4 font-medium">Department</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 font-medium">Owner Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {employees.map((emp) => (
                  <tr key={emp.uid} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-mono text-cyan-300 whitespace-nowrap">
                      {emp.employeeId || 'UNASSIGNED'}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-white">{emp.displayName}</div>
                      <div className="text-slate-400">{emp.email}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={emp.role}
                        onChange={(e) => handleEmployeeRoleChange(emp, e.target.value as UserRole)}
                        className="rounded border border-white/10 bg-[#080C17] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="manager">Manager</option>
                        <option value="video_editor">Video Editor</option>
                        <option value="social_media_manager">Social Media Manager</option>
                        <option value="customer_support">Customer Support</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      {COMPANY_DEPARTMENTS.find((d) => d.id === emp.department)?.shortName ||
                        emp.department ||
                        '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={
                          emp.accountStatus === 'active'
                            ? 'text-emerald-400'
                            : emp.accountStatus === 'suspended'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }
                      >
                        {emp.accountStatus}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {emp.accountStatus === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleEmployeeStatusChange(emp, 'suspended')}
                            className="rounded border border-amber-500/30 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-950/30"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleEmployeeStatusChange(emp, 'active')}
                            className="rounded border border-emerald-500/30 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-950/30"
                          >
                            Reactivate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEmployeeStatusChange(emp, 'terminated')}
                          className="rounded border border-rose-500/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/30"
                        >
                          Terminate
                        </button>
                        {owner.role === 'owner' && (
                          <button
                            type="button"
                            onClick={() => handleToggleSuperAdmin(emp)}
                            className="inline-flex items-center gap-1 rounded border border-purple-500/30 px-2 py-1 text-[11px] text-purple-300 hover:bg-purple-950/30"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            <span>{emp.isSuperAdmin ? 'Revoke Super Admin' : 'Grant Super Admin'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
