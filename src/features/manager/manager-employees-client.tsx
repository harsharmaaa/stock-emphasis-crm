"use client";

import { useState } from "react";
import type { ManagerSubordinate } from "./actions";
import {
  PageHeader,
  Card,
  Badge,
  Input,
  Tabs,
} from "@/src/components/ui";
import {
  Users,
  Search,
  Layers,
  Filter,
} from "lucide-react";

interface ManagerEmployeesClientProps {
  initialEmployees: ManagerSubordinate[];
}

export function ManagerEmployeesClient({
  initialEmployees,
}: ManagerEmployeesClientProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  const filteredEmployees = initialEmployees.filter((emp) => {
    const matchesSearch =
      emp.name.toLowerCase().includes(search.toLowerCase()) ||
      emp.email.toLowerCase().includes(search.toLowerCase()) ||
      (emp.team && emp.team.name.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus =
      statusFilter === "ALL"
        ? true
        : statusFilter === "ACTIVE"
        ? emp.isActive
        : !emp.isActive;

    return matchesSearch && matchesStatus;
  });

  const totalCount = initialEmployees.length;
  const activeCount = initialEmployees.filter((e) => e.isActive).length;
  const inactiveCount = totalCount - activeCount;

  return (
    <div className="space-y-6">
      {/* Top Header & Summary */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <Users className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Supervised Staff</span>
          </span>
        }
        description="Employees reporting to you directly or assigned to your operational units"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="info">{totalCount} Total</Badge>
            <Badge tone="ok" dot>
              {activeCount} Active
            </Badge>
            {inactiveCount > 0 && (
              <Badge tone="err" dot>
                {inactiveCount} Inactive
              </Badge>
            )}
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <Card className="p-3 sm:p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by name, email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="size-4 text-muted-foreground hidden sm:block shrink-0" />
          <Tabs
            mode="filter"
            label="Filter staff by status"
            value={statusFilter}
            onChange={setStatusFilter}
            className="w-full sm:w-auto"
            items={[
              { id: "ALL", label: "All" },
              { id: "ACTIVE", label: "Active" },
              { id: "INACTIVE", label: "Inactive" },
            ]}
          />
        </div>
      </Card>

      {/* Subordinates Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/80 bg-slate-50/70 dark:bg-white/[0.03] text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="py-3 px-4 sm:px-6">Employee</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Department / Team</th>
                <th className="py-3 px-4">Joined Date</th>
                <th className="py-3 px-4 text-right sm:px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    <Users className="size-6 mx-auto mb-2 opacity-60" />
                    <p className="font-medium text-foreground">
                      {search || statusFilter !== "ALL"
                        ? "No employees match your search criteria."
                        : "No subordinate employees currently assigned."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center size-8 rounded-xl bg-[#DBEAFE] dark:bg-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] font-bold text-xs border border-[#4F6DF5]/20 shrink-0">
                          {emp.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {emp.name}
                          </p>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {emp.role}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-muted-foreground">
                      {emp.email}
                    </td>

                    <td className="py-3.5 px-4">
                      {emp.team ? (
                        <Badge tone="info" className="text-[11px]">
                          <Layers className="size-3" />
                          <span>{emp.team.name}</span>
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground italic text-[11px]">
                          Unassigned
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-muted-foreground font-mono text-[11px]">
                      {new Date(emp.createdAt).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>

                    <td className="py-3.5 px-4 text-right sm:px-6">
                      <Badge
                        tone={emp.isActive ? "ok" : "err"}
                        dot
                        className="text-[10px]"
                      >
                        {emp.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
