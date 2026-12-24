"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getEmployeeFetchSourcesAction,
  employeeFetchSourceLeadsAction,
  type EmployeeFetchSourceItem,
} from "./lead-actions";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Modal } from "@/src/components/ui/Modal";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useToast } from "@/src/components/ui/Toast";

interface EmployeeFetchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadFetched: () => void;
}

export function EmployeeFetchModal({
  isOpen,
  onClose,
  onLeadFetched,
}: EmployeeFetchModalProps) {
  if (!isOpen) return null;

  return (
    <EmployeeFetchModalContent
      onClose={onClose}
      onLeadFetched={onLeadFetched}
    />
  );
}

function EmployeeFetchModalContent({
  onClose,
  onLeadFetched,
}: {
  onClose: () => void;
  onLeadFetched: () => void;
}) {
  const [sources, setSources] = useState<EmployeeFetchSourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fetchingSource, setFetchingSource] = useState<string | null>(null);
  const { success: toastSuccess, error: toastError } = useToast();

  const loadSources = useCallback(async () => {
    try {
      const res = await getEmployeeFetchSourcesAction();
      if (res.success && res.sources) {
        setSources(res.sources);
      } else {
        setError(res.error || "Failed to load lead sources.");
      }
    } catch {
      setError("An unexpected error occurred while loading lead sources.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    getEmployeeFetchSourcesAction()
      .then((res) => {
        if (!isMounted) return;
        setLoading(false);
        if (res.success && res.sources) {
          setSources(res.sources);
        } else {
          setError(res.error || "Failed to load lead sources.");
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setLoading(false);
        setError("An unexpected error occurred while loading lead sources.");
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleFetch = async (sourceName: string) => {
    setFetchingSource(sourceName);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await employeeFetchSourceLeadsAction(sourceName);
      if (res.success) {
        const msg = `Successfully claimed ${res.allocatedCount ?? 0} leads from "${sourceName}"!`;
        setSuccessMsg(msg);
        toastSuccess(msg);
        onLeadFetched();
        await loadSources();
      } else {
        const errMsg = res.error || `Failed to fetch leads for ${sourceName}.`;
        setError(errMsg);
        toastError(errMsg);
      }
    } catch {
      const errMsg = "An unexpected error occurred while fetching leads.";
      setError(errMsg);
      toastError(errMsg);
    } finally {
      setFetchingSource(null);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="lg"
      title={
        <div className="flex items-center gap-2">
          <span>Select Lead Source</span>
          <Badge tone="info" dot>
            Fetch Quota
          </Badge>
        </div>
      }
      description="Claim unallocated leads from authorized lead sources according to your daily limit."
      footer={
        <div className="flex items-center justify-end w-full">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Notifications */}
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <AlertCircle className="size-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Content Table / Loading State */}
        {loading ? (
          <div className="space-y-3 py-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-4 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-between"
              >
                <div className="space-y-2">
                  <Skeleton w={140} h={16} />
                  <Skeleton w={100} h={12} />
                </div>
                <Skeleton w={90} h={32} />
              </div>
            ))}
          </div>
        ) : sources.length === 0 ? (
          <EmptyState
            icon="TriangleAlert"
            title="No Fetch Rules Assigned"
            description="Your Administrator has not assigned any lead fetch quotas to your user account or profile."
          />
        ) : (
          <div className="overflow-y-auto max-h-[50vh] border border-[var(--border)] rounded-xl">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[var(--panel-solid)] border-b border-[var(--border)] text-[var(--muted-foreground)] font-semibold uppercase tracking-wider z-10">
                <tr>
                  <th className="py-3 px-3 text-left">Lead Source</th>
                  <th className="py-3 px-3 text-center">Available</th>
                  <th className="py-3 px-3 text-center">Remaining</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {sources.map((item) => {
                  const isFetchingThis = fetchingSource === item.source;
                  const isAnyFetching = Boolean(fetchingSource);

                  return (
                    <tr
                      key={item.source}
                      className="hover:bg-slate-50/90 dark:hover:bg-white/[0.04] transition-colors"
                    >
                      {/* 1. Lead Source Name */}
                      <td className="py-3.5 px-3 text-left font-bold text-[var(--text)] text-[13px]">
                        {item.source}
                      </td>

                      {/* 2. Available unattended leads count */}
                      <td className="py-3.5 px-3 text-center text-[var(--text)] font-medium">
                        {item.availableLeadsCount} Leads
                      </td>

                      {/* 3. Remaining quota / total formatted */}
                      <td className="py-3.5 px-3 text-center text-[var(--text)] font-medium font-mono">
                        {item.formattedRemaining}
                      </td>

                      {/* 4. Action Button / Status Badge */}
                      <td className="py-3.5 px-3 text-center">
                        {item.status === "CAN_FETCH" ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={isAnyFetching}
                            loading={isFetchingThis}
                            onClick={() => handleFetch(item.source)}
                          >
                            Fetch
                          </Button>
                        ) : item.status === "LEADS_AVAILABLE" ? (
                          <Badge tone="info">
                            Leads Available ({item.availableLeadsCount}/{item.availableLimit})
                          </Badge>
                        ) : (
                          <Badge tone="warn">No Leads Available</Badge>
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
    </Modal>
  );
}
