"use client";

import { useState } from "react";
import type { ManagerTeam } from "./actions";
import {
  Layers,
  Users,
  Search,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  Input,
} from "@/src/components/ui";

interface ManagerTeamsClientProps {
  initialTeams: ManagerTeam[];
}

export function ManagerTeamsClient({ initialTeams }: ManagerTeamsClientProps) {
  const [search, setSearch] = useState("");
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(
    initialTeams[0]?.id || null
  );

  const filteredTeams = initialTeams.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    (t.description && t.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <PageHeader
        title={
          <span className="flex items-center gap-2.5">
            <Layers className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Teams Led</span>
          </span>
        }
        description="Department teams and assigned warehouse staff under your supervision"
        className="pt-1"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <Input
              type="text"
              placeholder="Search teams..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 text-xs"
            />
          </div>
        }
      />

      {/* Teams Grid */}
      {filteredTeams.length === 0 ? (
        <EmptyState
          icon="Users"
          title={search ? "No teams match your search." : "No teams assigned."}
          description={
            search
              ? "Try adjusting your search criteria."
              : "An administrator has not assigned any team leadership to your account yet."
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredTeams.map((team) => {
            const isExpanded = expandedTeamId === team.id;
            const activePercent =
              team.membersCount > 0
                ? Math.round((team.activeMembersCount / team.membersCount) * 100)
                : 0;

            return (
              <Card
                key={team.id}
                className="overflow-hidden transition-all hover:border-[#4F6DF5]/35 dark:hover:border-[#60A5FA]/35"
              >
                {/* Team Summary Card Header */}
                <div
                  onClick={() => setExpandedTeamId(isExpanded ? null : team.id)}
                  className="p-5 sm:p-6 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 select-none hover:bg-[#4F6DF5]/[0.03] dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-[#4F6DF5]/10 dark:bg-[#60A5FA]/15 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 dark:border-[#60A5FA]/25">
                        <Layers className="size-4" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        {team.name}
                      </h3>
                      <Badge tone="info" className="text-[10px]">
                        Lead Supervisor
                      </Badge>
                    </div>

                    {team.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-11">
                        {team.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-6 shrink-0 self-end md:self-auto">
                    {/* Members Count KPI */}
                    <div className="text-right">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 justify-end">
                        <Users className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA]" />
                        <span className="font-bold text-slate-900 dark:text-white">
                          {team.membersCount}
                        </span>
                        <span>{team.membersCount === 1 ? "Member" : "Members"}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {team.activeMembersCount} active ({activePercent}%)
                      </div>
                    </div>

                    {/* Expand/Collapse Toggle Button */}
                    <button
                      type="button"
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.14] transition-colors cursor-pointer"
                      aria-label="Toggle team members"
                      aria-expanded={isExpanded}
                    >
                      {isExpanded ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Team Members Table */}
                {isExpanded && (
                  <div className="border-t border-[var(--line)] bg-white/40 dark:bg-slate-900/25 p-4 sm:p-6">
                    <div className="flex items-center justify-between mb-3 text-xs">
                      <span className="font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                        Allocated Staff Roster
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                        Created on {new Date(team.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {team.members.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic py-4 text-center">
                        No employees currently assigned to this department.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[var(--line)] text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              <th className="py-2.5 px-3">Name</th>
                              <th className="py-2.5 px-3">Email</th>
                              <th className="py-2.5 px-3">Role</th>
                              <th className="py-2.5 px-3 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--line)]">
                            {team.members.map((member) => (
                              <tr
                                key={member.id}
                                className="hover:bg-[#4F6DF5]/[0.04] dark:hover:bg-white/[0.04] transition-colors"
                              >
                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                                  {member.name}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                                  {member.email}
                                </td>
                                <td className="py-2.5 px-3">
                                  <Badge tone="ok" className="text-[10px]">
                                    {member.role}
                                  </Badge>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <Badge
                                    tone={member.isActive ? "ok" : "err"}
                                    dot
                                    className="text-[10px]"
                                  >
                                    {member.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
