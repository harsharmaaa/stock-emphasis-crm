"use client";

import { useState } from "react";
import type { ManagerTeam } from "./actions";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  Input,
} from "@/src/components/ui";
import {
  Layers,
  Users,
  Search,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface ManagerTeamsClientProps {
  initialTeams: ManagerTeam[];
}

export function ManagerTeamsClient({ initialTeams }: ManagerTeamsClientProps) {
  const [search, setSearch] = useState("");
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(
    initialTeams[0]?.id || null
  );

  const filteredTeams = initialTeams.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <Layers className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Teams Led</span>
          </span>
        }
        description="Department teams and assigned warehouse staff under your supervision"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder="Search teams..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 py-2 text-xs"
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
                className="overflow-hidden transition-all hover:border-[#4F6DF5]/35"
              >
                {/* Team Summary Card Header */}
                <div
                  onClick={() => setExpandedTeamId(isExpanded ? null : team.id)}
                  className="p-5 sm:p-6 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 select-none hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 shrink-0">
                        <Layers className="size-4" />
                      </div>
                      <h3 className="text-base font-bold text-foreground truncate">
                        {team.name}
                      </h3>
                      <Badge tone="info" className="text-[10px]">
                        Lead Supervisor
                      </Badge>
                    </div>

                    {team.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed pl-10">
                        {team.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-6 shrink-0 self-end md:self-auto">
                    {/* Members Count KPI */}
                    <div className="text-right">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground justify-end">
                        <Users className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA]" />
                        <span className="font-bold text-foreground">
                          {team.membersCount}
                        </span>
                        <span>{team.membersCount === 1 ? "Member" : "Members"}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {team.activeMembersCount} active ({activePercent}%)
                      </div>
                    </div>

                    {/* Expand/Collapse Toggle Button */}
                    <button
                      type="button"
                      className="p-1.5 rounded-lg bg-slate-100/80 dark:bg-white/[0.06] border border-border/80 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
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
                  <div className="border-t border-border/80 bg-slate-50/50 dark:bg-white/[0.02] p-4 sm:p-6">
                    <div className="flex items-center justify-between mb-3 text-xs">
                      <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                        Allocated Staff Roster
                      </span>
                      <span className="text-muted-foreground text-[11px]">
                        Created on {new Date(team.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {team.members.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic py-4 text-center">
                        No employees currently assigned to this department.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-border/80 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              <th className="py-2.5 px-3">Name</th>
                              <th className="py-2.5 px-3">Email</th>
                              <th className="py-2.5 px-3">Role</th>
                              <th className="py-2.5 px-3 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {team.members.map((member) => (
                              <tr
                                key={member.id}
                                className="hover:bg-slate-100/60 dark:hover:bg-white/[0.03] transition-colors"
                              >
                                <td className="py-2.5 px-3 font-semibold text-foreground">
                                  {member.name}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-muted-foreground text-[11px]">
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
