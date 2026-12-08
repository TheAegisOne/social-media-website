import React from 'react';
import { Briefcase, CalendarClock, CheckCircle2, Film, Users } from 'lucide-react';
import { updateWorkTaskStatus } from '../../lib/firestoreService';
import type { EditingRequest, TaskStatus, UserProfile, WorkTask } from '../../types/domain';
import { COMPANY_DEPARTMENTS } from '../../types/domain';

interface EmployeeDashboardProps {
  employee: UserProfile;
  assignedCustomers: UserProfile[];
  assignedTasks: WorkTask[];
  assignedEdits: EditingRequest[];
  onOpenEditingTab: () => void;
}

const STATUSES: TaskStatus[] = [
  'Pending',
  'In Progress',
  'Under Review',
  'Revision Requested',
  'Completed',
  'Needs Attention',
];

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({
  employee,
  assignedCustomers,
  assignedTasks,
  assignedEdits,
  onOpenEditingTab,
}) => {
  const pendingTasks = assignedTasks.filter((t) => t.status !== 'Completed');
  const completedTasks = assignedTasks.filter((t) => t.status === 'Completed');
  const completedEdits = assignedEdits.filter((r) => r.status === 'Completed');
  const deptName =
    COMPANY_DEPARTMENTS.find((d) => d.id === employee.department)?.name ||
    employee.department ||
    'Operations';

  return (
    <div className="space-y-6">
      {/* Employee Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
            <span>{employee.employeeId || 'EMPLOYEE'}</span>
            <span aria-hidden="true">·</span>
            <span>{deptName}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">{employee.displayName}</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            {employee.jobTitle || employee.role.replace(/_/g, ' ')}
            {employee.joiningDate ? ` · Joined ${employee.joiningDate}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenEditingTab}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Film className="h-4 w-4" />
          <span>Open Video Editing Queue</span>
        </button>
      </div>

      {/* Authorized Employee Performance Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Assigned Customers</span>
            <Users className="h-4 w-4 text-blue-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {assignedCustomers.length}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Tasks</span>
            <Briefcase className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {pendingTasks.length}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Completed Work</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {completedTasks.length + completedEdits.length}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Assigned Video Edits</span>
            <CalendarClock className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {assignedEdits.length}
          </div>
        </div>
      </div>

      {/* Assigned Tasks & Authorized Customers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-white">Your Assigned Tasks</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Update task status as you progress through authorized deliverables.
          </p>
          {assignedTasks.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">No tasks assigned to you right now.</p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {assignedTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{task.title}</div>
                    {task.description && (
                      <div className="mt-0.5 text-xs text-slate-400">{task.description}</div>
                    )}
                    <div className="mt-1 text-[11px] text-slate-500">
                      Priority: {task.priority}
                      {task.deadline ? ` · Deadline: ${task.deadline}` : ''}
                    </div>
                  </div>
                  <select
                    value={task.status}
                    onChange={(e) => updateWorkTaskStatus(task.id, e.target.value as TaskStatus)}
                    className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-white">Authorized Customers</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Strictly limited to accounts assigned to your role.
          </p>
          {assignedCustomers.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">No customers assigned to you yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {assignedCustomers.map((c) => (
                <div key={c.uid} className="py-3">
                  <div className="text-sm font-medium text-white">{c.displayName}</div>
                  <div className="text-xs text-slate-400">
                    {c.onboarding?.niche || 'Onboarding pending'} ·{' '}
                    {c.onboarding?.preferredLanguage || 'English'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
