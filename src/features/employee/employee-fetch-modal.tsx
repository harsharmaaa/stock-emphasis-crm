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
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] overflow-hidden bg-white/60 dark:bg-slate-900/40">
            {sources.map((item) => {
              const isFetchingThis = fetchingSource === item.source;
              const isAnyFetching = Boolean(fetchingSource);

              return (
                <div
                  key={item.source}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {/* Left Column: Source Name + Subtitle Details */}
                  <div className="space-y-1">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white tracking-wide block">
                      {item.source}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono block">
                      Limit: {item.formattedRemaining}
                    </span>
                  </div>

                  {/* Right Column: Status Badges or Action Button */}
                  <div>
                    {item.status === "LEADS_AVAILABLE" ? (
                      <Badge tone="info">
                        Leads Available ({item.availableLeadsCount}/{item.availableLimit})
                      </Badge>
                    ) : item.status === "NO_LEADS" ? (
                      <Badge tone="warn">No Leads Available</Badge>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isAnyFetching}
                        loading={isFetchingThis}
                        onClick={() => handleFetch(item.source)}
                      >
                        Fetch
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
