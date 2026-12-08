import React from 'react';
import { Box, Crown, Monitor, Users } from 'lucide-react';
import type {
  AiAgent,
  CompanyDepartmentId,
  EditingRequest,
  UserProfile,
  WorkTask,
} from '../../types/domain';
import { COMPANY_DEPARTMENTS, HOMEPAGE_DEMO_DEPARTMENT_IDS } from '../../types/domain';

interface VirtualOffice2DProps {
  mode: 'company' | 'customer' | 'demo';
  selectedDepartmentId: CompanyDepartmentId | null;
  onSelectDepartment: (id: CompanyDepartmentId) => void;
  onSwitchTo3D: () => void;
  employees: UserProfile[];
  aiAgents: AiAgent[];
  tasks: WorkTask[];
  editingRequests: EditingRequest[];
}

export const VirtualOffice2D: React.FC<VirtualOffice2DProps> = ({
  mode,
  selectedDepartmentId,
  onSelectDepartment,
  onSwitchTo3D,
  employees,
  aiAgents,
  tasks,
  editingRequests,
}) => {
  const departments = COMPANY_DEPARTMENTS.filter((d) =>
    mode === 'demo'
      ? HOMEPAGE_DEMO_DEPARTMENT_IDS.includes(d.id)
      : mode === 'customer'
        ? d.customerVisible
        : true
  );

  return (
    <div className="flex h-full min-h-[560px] flex-col rounded-xl border border-white/10 bg-[#0A1020] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-medium text-cyan-400">
            {mode === 'demo'
              ? 'Interactive 2D Office Demo · Preview Only (Not Connected to Live Operations)'
              : mode === 'company'
                ? 'SocialPilot AI Headquarters · Interactive 2D Architectural Floorplan'
                : 'Customer Personal Office · 2D Interactive Floorplan'}
          </p>
          <h2 className="mt-0.5 text-lg font-semibold text-white">
            {mode === 'demo'
              ? 'Explore Our 8 Dedicated SocialPilot AI Spaces'
              : mode === 'company'
                ? 'Executive Suite & 9 Operational Departments'
                : 'Your 6 Dedicated Instagram Management Departments'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onSwitchTo3D}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Box className="h-4 w-4" />
          <span>Switch to 3D Office</span>
        </button>
      </div>

      {/* Architectural Grid Blueprint */}
      <div className="mt-5 grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {departments.map((dept) => {
          const isSelected = selectedDepartmentId === dept.id;
          const deptStaff = employees.filter((e) => e.department === dept.id);
          const deptAgents = aiAgents.filter((a) => a.department === dept.id);
          const deptTasks = tasks.filter((t) => t.department === dept.id);
          const editCount =
            dept.id === 'human_video_editing'
              ? editingRequests.filter((r) => r.status !== 'Completed').length
              : dept.id === 'quality_review'
                ? editingRequests.filter(
                    (r) => r.status === 'Under Review' || r.status === 'Revision Requested'
                  ).length
                : 0;

          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => onSelectDepartment(dept.id)}
              className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-blue-500 bg-blue-950/35'
                  : dept.id === 'owner_cabin'
                    ? 'border-purple-500/35 bg-[#120E24] hover:border-purple-400/60'
                    : 'border-white/10 bg-[#0E1629] hover:border-white/25'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="h-1.5 w-8 rounded-full"
                    style={{ backgroundColor: dept.accentHex }}
                  />
                  {dept.id === 'owner_cabin' ? (
                    <Crown className="h-4 w-4 text-purple-400" />
                  ) : (
                    <Monitor className="h-4 w-4 text-slate-500 group-hover:text-slate-300" />
                  )}
                </div>

                <h3 className="mt-3 text-base font-semibold text-white">{dept.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{dept.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.06] pt-3 text-xs text-slate-400 tabular-nums">
                {mode === 'demo' ? (
                  <span className={dept.id === 'owner_cabin' ? 'text-purple-300' : 'text-cyan-300'}>
                    {dept.id === 'owner_cabin'
                      ? 'Lucky Sir · Founder & Owner'
                      : 'Click to inspect department role'}
                  </span>
                ) : dept.id === 'owner_cabin' ? (
                  <span className="text-purple-300">Lucky Sir · Founder &amp; Owner</span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-slate-500" />
                      {deptStaff.length} Staff
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{deptAgents.length} AI Agents</span>
                    <span aria-hidden="true">·</span>
                    <span>{deptTasks.length + editCount} Active Items</span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
