import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Crown,
  FileClock,
  FolderPlus,
  Inbox,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type {
  AiAgent,
  AiAgentStatus,
  AuditLog,
  CompanyDepartmentId,
  ContactInquiry,
  EditingRequest,
  EmailDeliveryLog,
  PaymentRequest,
  SupportTicket,
  UserProfile,
  WorkTask,
} from '../../types/domain';
import { COMPANY_DEPARTMENTS } from '../../types/domain';
import {
  createWorkTask,
  fetchAuditLogs,
  fetchEmailDeliveryLogs,
  fetchOwnerInquiries,
  saveAiAgent,
  updateWorkTaskStatus,
} from '../../lib/firestoreService';

interface OwnerControlRoomProps {
  owner: UserProfile;
  users: UserProfile[];
  payments: PaymentRequest[];
  editingRequests: EditingRequest[];
  supportTickets: SupportTicket[];
  aiAgents: AiAgent[];
  tasks: WorkTask[];
  connectionStatus: 'checking' | 'connected' | 'offline';
}

interface HealthData {
  status: string;
  projectId: string;
  integrations: {
    geminiConfigured: boolean;
    emailConfigured: boolean;
    metaOAuthConfigured: boolean;
  };
  timestamp: string;
}

const AGENT_STATUSES: AiAgentStatus[] = [
  'Idle',
  'Working',
  'Waiting',
  'Completed',
  'Needs Attention',
];

export const OwnerControlRoom: React.FC<OwnerControlRoomProps> = ({
  owner,
  users,
  payments,
  editingRequests,
  supportTickets,
  aiAgents,
  tasks,
  connectionStatus,
}) => {
  const [section, setSection] = useState<
    'overview' | 'agents' | 'tasks' | 'email_logs' | 'inquiries' | 'audit' | 'health'
  >('overview');
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [emailLogs, setEmailLogs] = useState<EmailDeliveryLog[]>([]);
  const [loadingEmailLogs, setLoadingEmailLogs] = useState(false);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [health, setHealth] = useState<HealthData | null>(null);

  // Configure AI Agent state
  const [agentName, setAgentName] = useState('');
  const [agentSpecialty, setAgentSpecialty] = useState('');
  const [agentDept, setAgentDept] = useState<CompanyDepartmentId>('ai_content_studio');
  const [agentTask, setAgentTask] = useState('');
  const [agentStatus, setAgentStatus] = useState<AiAgentStatus>('Idle');
  const [savingAgent, setSavingAgent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Department Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDept, setTaskDept] = useState<CompanyDepartmentId>('content_strategy');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskPriority, setTaskPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  const customers = users.filter((u) => u.role === 'customer');
  const activeCustomers = customers.filter((u) => u.accountStatus === 'active');
  const blockedCustomers = customers.filter((u) => u.accountStatus === 'blocked');
  const employees = users.filter((u) => u.role !== 'customer' && u.role !== 'owner');
  const activeEmployees = employees.filter((u) => u.accountStatus === 'active');
  const managers = employees.filter((u) => u.role === 'manager');
  const activeSubs = customers.filter((u) => u.subscriptionStatus === 'active');

  const pendingPayments = payments.filter(
    (p) => p.status === 'Pending' || p.status === 'Under Review'
  );
  const verifiedPayments = payments.filter((p) => p.status === 'Verified');
  const verifiedRevenue = verifiedPayments.reduce((sum, p) => sum + (Number(p.amountInr) || 0), 0);
  const totalAiUsage = users.reduce((sum, u) => sum + (Number(u.aiUsageCount) || 0), 0);
  const openTickets = supportTickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  );

  const loadHealth = async () => {
    try {
      const resp = await fetch('/api/health');
      if (resp.ok) {
        setHealth((await resp.json()) as HealthData);
      }
    } catch {
      setHealth(null);
    }
  };

  const loadAudits = async () => {
    setLoadingAudit(true);
    try {
      const rows = await fetchAuditLogs();
      setAuditLogs(rows);
    } catch {
      setAuditLogs([]);
    } finally {
      setLoadingAudit(false);
    }
  };

  const loadEmailLogs = async () => {
    setLoadingEmailLogs(true);
    try {
      const rows = await fetchEmailDeliveryLogs();
      setEmailLogs(rows);
    } catch {
      setEmailLogs([]);
    } finally {
      setLoadingEmailLogs(false);
    }
  };

  const loadInquiries = async () => {
    setLoadingInquiries(true);
    try {
      const rows = await fetchOwnerInquiries();
      setInquiries(rows);
    } catch {
      setInquiries([]);
    } finally {
      setLoadingInquiries(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  useEffect(() => {
    if (section === 'audit') {
      loadAudits();
    } else if (section === 'email_logs') {
      loadEmailLogs();
    } else if (section === 'inquiries') {
      loadInquiries();
    }
  }, [section]);

  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName.trim() || !agentTask.trim()) return;
    setSavingAgent(true);
    setFeedback(null);
    try {
      await saveAiAgent(
        {
          name: agentName,
          specialty: agentSpecialty || 'Instagram AI Assistant',
          department: agentDept,
          assignedTask: agentTask,
          status: agentStatus,
          totalRuns: 0,
        },
        owner
      );
      setAgentName('');
      setAgentSpecialty('');
      setAgentTask('');
      setFeedback('AI agent workstation configured and synced to Firestore.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save AI agent.');
    } finally {
      setSavingAgent(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setSavingTask(true);
    setFeedback(null);
    try {
      const assigneeObj = employees.find((emp) => emp.uid === taskAssignee);
      await createWorkTask({
        title: taskTitle,
        description: taskDesc,
        department: taskDept,
        assignedToUid: assigneeObj?.uid,
        assignedToName: assigneeObj?.displayName,
        priority: taskPriority,
        deadline: taskDeadline,
        actor: owner,
      });
      setTaskTitle('');
      setTaskDesc('');
      setTaskDeadline('');
      setFeedback('Department task created and assigned.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to create task.');
    } finally {
      setSavingTask(false);
    }
  };

  const metrics: Array<{ label: string; value: string | number; sub: string }> = [
    { label: 'Total Customers', value: customers.length, sub: `${activeCustomers.length} active · ${blockedCustomers.length} blocked` },
    { label: 'Total Employees', value: employees.length, sub: `${activeEmployees.length} active · ${managers.length} managers` },
    { label: 'Active Subscriptions', value: activeSubs.length, sub: `${pendingPayments.length} pending UPI review` },
    { label: 'Verified Revenue', value: `₹${verifiedRevenue.toLocaleString('en-IN')}`, sub: `${verifiedPayments.length} verified UPI records` },
    { label: 'Video Editing Queue', value: editingRequests.length, sub: `${editingRequests.filter((r) => r.status === 'Completed').length} completed` },
    { label: 'AI Studio Usage', value: totalAiUsage, sub: `${aiAgents.length} configured AI agents` },
    { label: 'Support Tickets', value: openTickets.length, sub: `${supportTickets.length} total tickets` },
    { label: 'Department Tasks', value: tasks.length, sub: `${tasks.filter((t) => t.status === 'Completed').length} completed` },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-purple-300">
            <Crown className="h-4 w-4" />
            <span>Lucky Sir · Founder &amp; Owner · Master Control Room</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">SocialPilot AI Operations Overview</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live metrics sourced directly from Firebase project socialpilot-ai-f2139.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#0D1426] p-1">
          {(
            [
              ['overview', 'Overview'],
              ['agents', 'AI Agents'],
              ['tasks', 'Task Allocation'],
              ['email_logs', 'Email Logs'],
              ['inquiries', 'Inquiries'],
              ['audit', 'Audit Logs'],
              ['health', 'System Health'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                section === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {metrics.map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-white/10 bg-[#0D1426] p-4"
              >
                <div className="text-xs text-slate-400">{m.label}</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {m.value}
                </div>
                <div className="mt-1.5 text-xs text-slate-400 tabular-nums">{m.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Recent Editing Requests */}
            <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
              <h2 className="text-base font-semibold text-white">Manual Video Editing Pipeline</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Real-time editing jobs across human editors and quality review.
              </p>
              {editingRequests.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No editing requests submitted yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-white/[0.06]">
                  {editingRequests.slice(0, 6).map((req) => (
                    <div key={req.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-white">{req.title}</div>
                        <div className="text-xs text-slate-400">
                          {req.customerName} · {req.assignedEditorName || 'Unassigned'}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-cyan-300">{req.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending UPI Verification Queue */}
            <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
              <h2 className="text-base font-semibold text-white">Recent Manual UPI Submissions</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Only Owner approval activates customer subscriptions.
              </p>
              {payments.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No UPI payment requests submitted yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-white/[0.06]">
                  {payments.slice(0, 6).map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-white">
                          {p.customerName} · {p.planName}
                        </div>
                        <div className="font-mono text-xs text-slate-400 tabular-nums">
                          UTR: {p.utrNumber} · ₹{p.amountInr} · {p.paymentDate}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-purple-300">{p.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'agents' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveAgent}
            className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Bot className="h-4 w-4 text-cyan-400" />
              <span>Configure AI Agent Workstation</span>
            </div>
            <p className="text-xs text-slate-400">
              Owner controls final agent names and count. Status reflects real execution records.
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-300">Agent Name</label>
              <input
                type="text"
                required
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="e.g. Reel Script Specialist"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Department</label>
              <select
                value={agentDept}
                onChange={(e) => setAgentDept(e.target.value as CompanyDepartmentId)}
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
              <label className="block text-xs font-medium text-slate-300">Specialty / Role</label>
              <input
                type="text"
                value={agentSpecialty}
                onChange={(e) => setAgentSpecialty(e.target.value)}
                placeholder="e.g. Hinglish Hooks & Scripts"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Assigned Task</label>
              <input
                type="text"
                required
                value={agentTask}
                onChange={(e) => setAgentTask(e.target.value)}
                placeholder="e.g. Generate customer Reel scripts and editor briefs"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Initial Status</label>
              <select
                value={agentStatus}
                onChange={(e) => setAgentStatus(e.target.value as AiAgentStatus)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {AGENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={savingAgent}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>{savingAgent ? 'Saving...' : 'Add AI Agent Workstation'}</span>
            </button>
          </form>

          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-7">
            <h2 className="text-base font-semibold text-white">
              Configured AI Agents ({aiAgents.length})
            </h2>
            {aiAgents.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                No AI agents configured yet. Add agents on the left to populate the 3D Virtual
                Office workstations with real task statuses.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-white/[0.06]">
                {aiAgents.map((agent) => (
                  <div
                    key={agent.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{agent.name}</div>
                      <div className="text-xs text-slate-400">
                        {COMPANY_DEPARTMENTS.find((d) => d.id === agent.department)?.shortName ||
                          agent.department}{' '}
                        · {agent.assignedTask}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                        Total real runs: {agent.totalRuns}
                      </div>
                    </div>
                    <select
                      value={agent.status}
                      onChange={(e) =>
                        saveAiAgent(
                          { ...agent, status: e.target.value as AiAgentStatus },
                          owner
                        )
                      }
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-cyan-300 focus:border-blue-500 focus:outline-none"
                    >
                      {AGENT_STATUSES.map((s) => (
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
        </div>
      )}

      {section === 'tasks' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateTask}
            className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <FolderPlus className="h-4 w-4 text-blue-400" />
              <span>Assign Department Task</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Task Title</label>
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g. Review Q4 Instagram content calendar"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Department</label>
              <select
                value={taskDept}
                onChange={(e) => setTaskDept(e.target.value as CompanyDepartmentId)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {COMPANY_DEPARTMENTS.filter((d) => d.category === 'department').map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">Assign Employee</label>
                <select
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp.uid} value={emp.uid}>
                      {emp.displayName} ({emp.employeeId || emp.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as 'Low' | 'Medium' | 'High' | 'Urgent')
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Deadline</label>
              <input
                type="date"
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Instructions</label>
              <textarea
                rows={3}
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#080C17] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingTask}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
            >
              {savingTask ? 'Assigning...' : 'Create & Assign Task'}
            </button>
          </form>

          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-7">
            <h2 className="text-base font-semibold text-white">Active Company Tasks ({tasks.length})</h2>
            {tasks.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">No tasks created yet.</p>
            ) : (
              <div className="mt-4 divide-y divide-white/[0.06]">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{task.title}</div>
                      <div className="text-xs text-slate-400">
                        {task.assignedToName || 'Unassigned'} · {task.priority}
                        {task.deadline ? ` · Due ${task.deadline}` : ''}
                      </div>
                    </div>
                    <select
                      value={task.status}
                      onChange={(e) =>
                        updateWorkTaskStatus(task.id, e.target.value as WorkTask['status'])
                      }
                      className="rounded-lg border border-white/10 bg-[#080C17] px-2.5 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                    >
                      {[
                        'Pending',
                        'In Progress',
                        'Under Review',
                        'Revision Requested',
                        'Completed',
                        'Needs Attention',
                      ].map((s) => (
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
        </div>
      )}

      {section === 'email_logs' && (
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-cyan-400" />
                <h2 className="text-base font-semibold text-white">Email Delivery Logs</h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Every employee invitation and joining-letter PDF delivery attempt is recorded
                honestly below.
              </p>
            </div>
            <button
              type="button"
              onClick={loadEmailLogs}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingEmailLogs ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {!health?.integrations.emailConfigured && (
            <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
              Email configuration required: Set <span className="font-mono">RESEND_API_KEY</span>{' '}
              and <span className="font-mono">COMPANY_FROM_EMAIL</span> on the server to enable live
              automated delivery with attached PDF joining letters.
            </div>
          )}

          {emailLogs.length === 0 ? (
            <p className="mt-5 text-sm text-slate-400">
              {loadingEmailLogs
                ? 'Loading email delivery logs...'
                : 'No email delivery attempts recorded yet.'}
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Timestamp</th>
                    <th className="py-2 pr-4 font-medium">Recipient</th>
                    <th className="py-2 pr-4 font-medium">Employee ID</th>
                    <th className="py-2 pr-4 font-medium">Template</th>
                    <th className="py-2 pr-4 font-medium">PDF</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Provider / Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {emailLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-200 whitespace-nowrap">
                        {log.recipientEmail}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-cyan-300 whitespace-nowrap">
                        {log.employeeId || '—'}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-300 whitespace-nowrap">
                        {log.template}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-300 whitespace-nowrap">
                        {log.hasPdfAttachment ? log.attachmentFilename || 'Attached' : 'None'}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap font-semibold">
                        <span
                          className={
                            log.status === 'sent'
                              ? 'text-emerald-400'
                              : log.status === 'config_required'
                                ? 'text-amber-300'
                                : 'text-rose-400'
                          }
                        >
                          {log.status === 'config_required'
                            ? 'Config Required'
                            : log.status === 'sent'
                              ? 'Sent'
                              : 'Failed'}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-400">
                        {log.status === 'sent'
                          ? `Resend ID: ${log.providerMessageId || 'OK'}`
                          : log.errorMessage || 'Delivery unsuccessful'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {section === 'inquiries' && (
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-blue-400" />
              <h2 className="text-base font-semibold text-white">Public Website Inquiries</h2>
            </div>
            <button
              type="button"
              onClick={loadInquiries}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingInquiries ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
          {inquiries.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              {loadingInquiries ? 'Loading inquiries...' : 'No contact inquiries submitted yet.'}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {inquiries.map((inq) => (
                <div key={inq.id} className="py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-semibold text-white">
                      {inq.name} · <span className="text-cyan-300">{inq.email}</span>
                      {inq.instagramHandle && (
                        <span className="ml-2 text-slate-400">{inq.instagramHandle}</span>
                      )}
                    </div>
                    <div className="font-mono text-slate-500 tabular-nums">
                      {new Date(inq.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-xs font-medium text-purple-300">{inq.topic}</div>
                  <p className="text-xs leading-relaxed text-slate-300">{inq.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'audit' && (
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileClock className="h-4 w-4 text-purple-400" />
              <h2 className="text-base font-semibold text-white">Company Audit Logs</h2>
            </div>
            <button
              type="button"
              onClick={loadAudits}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {auditLogs.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              {loadingAudit ? 'Loading audit trail...' : 'No audit events recorded yet.'}
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Timestamp</th>
                    <th className="py-2 pr-4 font-medium">Actor</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                    <th className="py-2 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-200 whitespace-nowrap">
                        {log.actorName} ({log.actorRole})
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-cyan-300 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-2.5 text-slate-300">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {section === 'health' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="h-4 w-4 text-cyan-400" />
              <span>Live Platform Connectivity</span>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <dt className="text-slate-400">Firebase Project ID</dt>
                <dd className="font-mono text-xs text-white">socialpilot-ai-f2139</dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <dt className="text-slate-400">Firestore Connection</dt>
                <dd className="text-xs font-medium text-emerald-400">{connectionStatus}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <dt className="text-slate-400">Gemini Server API</dt>
                <dd className="text-xs font-medium text-slate-200">
                  {health?.integrations.geminiConfigured ? 'Configured' : 'Requires GEMINI_API_KEY'}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <dt className="text-slate-400">Transactional Email (Resend)</dt>
                <dd className="text-xs font-medium text-slate-200">
                  {health?.integrations.emailConfigured
                    ? 'Configured'
                    : 'Not configured (RESEND_API_KEY / COMPANY_FROM_EMAIL)'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-400">Official Meta OAuth</dt>
                <dd className="text-xs font-medium text-slate-200">
                  {health?.integrations.metaOAuthConfigured
                    ? 'Configured'
                    : 'Not configured (META_APP_ID / META_APP_SECRET)'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-purple-400" />
              <span>Deployment &amp; GitHub Governance</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Maintained by TheAegisOne. Ensure GitHub Actions deployment secrets are stored only in
              encrypted repository secrets and never committed to source control.
            </p>
            <div className="mt-4 space-y-2 text-xs text-slate-300 font-mono">
              <div>Required CI/CD Secrets: GCP_SA_KEY · GCP_PROJECT_ID · FIREBASE_SERVICE_ACCOUNT</div>
              <div>Production Source Maps: Disabled (vite.config.ts)</div>
              <div>
                Repository:{' '}
                <a
                  href="https://github.com/TheAegisOne"
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:underline"
                >
                  https://github.com/TheAegisOne
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
