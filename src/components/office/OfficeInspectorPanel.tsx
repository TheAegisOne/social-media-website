import React from 'react';
import { ArrowRight, Bot, Crown, FolderKanban, ShieldCheck, Users, X } from 'lucide-react';
import type {
  AiAgent,
  CompanyDepartmentId,
  EditingRequest,
  UserProfile,
  WorkTask,
} from '../../types/domain';
import { COMPANY_DEPARTMENTS } from '../../types/domain';

interface OfficeInspectorPanelProps {
  departmentId: CompanyDepartmentId;
  currentUser: UserProfile;
  employees: UserProfile[];
  aiAgents: AiAgent[];
  tasks: WorkTask[];
  editingRequests: EditingRequest[];
  onClose: () => void;
  onNavigateModule: (tab: string) => void;
}

const DEPT_TO_TAB: Partial<Record<CompanyDepartmentId, string>> = {
  owner_cabin: 'control_room',
  administration: 'control_room',
  ai_content_studio: 'ai_studio',
  content_strategy: 'ai_studio',
  instagram_analytics: 'instagram',
  human_video_editing: 'editing',
  quality_review: 'editing',
  customer_support: 'support',
  payment_subscription: 'payments',
  employee_management: 'employees',
};

export const OfficeInspectorPanel: React.FC<OfficeInspectorPanelProps> = ({
  departmentId,
  currentUser,
  employees,
  aiAgents,
  tasks,
  editingRequests,
  onClose,
  onNavigateModule,
}) => {
  const dept = COMPANY_DEPARTMENTS.find((d) => d.id === departmentId);
  if (!dept) return null;

  const isOwner = currentUser.role === 'owner' || Boolean(currentUser.isSuperAdmin);
  const deptStaff = employees.filter((e) => e.department === departmentId);
  const deptAgents = aiAgents.filter((a) => a.department === departmentId);
  const deptTasks = tasks.filter((t) => t.department === departmentId);
  const relevantEdits =
    departmentId === 'human_video_editing'
      ? editingRequests
      : departmentId === 'quality_review'
        ? editingRequests.filter(
            (r) => r.status === 'Under Review' || r.status === 'Revision Requested'
          )
        : [];

  const targetTab = DEPT_TO_TAB[departmentId];

  return (
    <div className="flex h-full flex-col rounded-xl border border-white/10 bg-[#0D1426] p-5">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: dept.accentHex }}
            />
            <span>{dept.nameHi}</span>
          </div>
          <h3 className="mt-1 text-lg font-semibold text-white">{dept.name}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{dept.description}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
        {/* Owner Executive Cabin Special View */}
        {departmentId === 'owner_cabin' && (
          <div className="rounded-lg border border-purple-500/30 bg-purple-950/20 p-4">
            <div className="flex items-center gap-2.5">
              <Crown className="h-5 w-5 text-purple-400" />
              <div>
                <div className="text-sm font-semibold text-white">Lucky Sir</div>
                <div className="text-xs text-purple-300">Founder &amp; Owner · SocialPilot AI</div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Private Executive Suite with panoramic skyline view, multi-monitor governance deck,
              and company-wide oversight.
            </p>
            {isOwner ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateModule('control_room')}
                  className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-500 transition-colors"
                >
                  Open Master Control Room
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateModule('employees')}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
                >
                  Manage Employees
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateModule('payments')}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
                >
                  Verify UPI Payments
                </button>
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="h-4 w-4 text-purple-400" />
                <span>Owner-only controls are restricted to Lucky Sir.</span>
              </div>
            )}
          </div>
        )}

        {/* Assigned Human Staff */}
        {departmentId !== 'owner_cabin' && (
          <section>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-blue-400" />
                Assigned Team ({deptStaff.length})
              </span>
            </div>
            {deptStaff.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                {currentUser.role === 'customer'
                  ? currentUser.assignedEditorName && departmentId === 'human_video_editing'
                    ? `Your assigned human editor: ${currentUser.assignedEditorName}`
                    : 'No employees currently assigned to this desk.'
                  : 'No employees assigned to this department yet. Lucky Sir can onboard staff in Employee Management.'}
              </p>
            ) : (
              <div className="mt-2 divide-y divide-white/[0.06] rounded-lg border border-white/10 bg-[#0A1020]">
                {deptStaff.map((emp) => (
                  <div key={emp.uid} className="px-3 py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-white">{emp.displayName}</span>
                      <span className="font-mono text-xs text-cyan-400">
                        {emp.employeeId || emp.role}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {emp.jobTitle || emp.role.replace(/_/g, ' ')} · Status: {emp.accountStatus}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Configured AI Agents (Real Backend Execution Status Only) */}
        <section>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5 text-cyan-400" />
              AI Agents ({deptAgents.length})
            </span>
          </div>
          {deptAgents.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No AI agents configured for this department. Statuses are strictly backed by real task
              records.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-white/[0.06] rounded-lg border border-white/10 bg-[#0A1020]">
              {deptAgents.map((agent) => (
                <div key={agent.id} className="px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{agent.name}</span>
                    <span className="text-xs font-medium text-cyan-300">{agent.status}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">{agent.assignedTask}</div>
                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    Completed Runs: {agent.totalRuns}
                    {agent.lastRunAt ? ` · Last run ${new Date(agent.lastRunAt).toLocaleString()}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Department Tasks & Editing Requests */}
        <section>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <FolderKanban className="h-3.5 w-3.5 text-purple-400" />
              Active Work ({deptTasks.length + relevantEdits.length})
            </span>
          </div>
          {deptTasks.length === 0 && relevantEdits.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No active tasks recorded in this department right now.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {relevantEdits.slice(0, 5).map((req) => (
                <div
                  key={req.id}
                  className="rounded-lg border border-white/10 bg-[#0A1020] px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-white">{req.title}</span>
                    <span className="shrink-0 text-xs text-blue-300">{req.status}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {req.customerName}
                    {req.assignedEditorName ? ` · Editor: ${req.assignedEditorName}` : ' · Unassigned'}
                  </div>
                </div>
              ))}
              {deptTasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  className="rounded-lg border border-white/10 bg-[#0A1020] px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-white">{task.title}</span>
                    <span className="shrink-0 text-xs text-cyan-300">{task.status}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {task.assignedToName || 'Unassigned'} · Priority: {task.priority}
                    {task.deadline ? ` · Due ${task.deadline}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {targetTab && (
        <div className="mt-4 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => onNavigateModule(targetTab)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors"
          >
            <span>Open {dept.shortName} Workspace</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
