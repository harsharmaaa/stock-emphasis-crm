"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getManagerFetchSourcesAction,
  managerFetchSourceLeadsAction,
  type ManagerFetchSourceItem,
} from "./lead-actions";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Modal, Button, Badge, EmptyState } from "@/src/components/ui";

interface ManagerFetchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadFetched: () => void;
}

export function ManagerFetchModal({
  isOpen,
  onClose,
  onLeadFetched,
}: ManagerFetchModalProps) {
  if (!isOpen) return null;

  return (
    <ManagerFetchModalContent
      onClose={onClose}
      onLeadFetched={onLeadFetched}
    />
  );
}

function ManagerFetchModalContent({
  onClose,
  onLeadFetched,
}: {
  onClose: () => void;
  onLeadFetched: () => void;
}) {
  const [sources, setSources] = useState<ManagerFetchSourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fetchingSource, setFetchingSource] = useState<string | null>(null);

  const loadSources = useCallback(async () => {
    try {
      const res = await getManagerFetchSourcesAction();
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
    getManagerFetchSourcesAction()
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

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleFetch = async (sourceName: string) => {
    setFetchingSource(sourceName);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await managerFetchSourceLeadsAction(sourceName);
      if (res.success) {
        setSuccessMsg(
          `Successfully claimed ${res.allocatedCount ?? 0} leads from "${sourceName}"!`
        );
        onLeadFetched();
        // Refresh sources in the modal
        await loadSources();
      } else {
        setError(res.error || `Failed to fetch leads for ${sourceName}.`);
      }
    } catch {
      setError("An unexpected error occurred while fetching leads.");
    } finally {
      setFetchingSource(null);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Select Source"
      description="Claim available leads from Admin-permitted sources."
      size="lg"
    >
      <div className="space-y-4">
        {/* Notifications */}
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading Spinner */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-muted-foreground gap-3">
            <Loader2 className="size-8 animate-spin text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span className="text-xs font-medium">Loading active lead sources...</span>
          </div>
        ) : sources.length === 0 ? (
          <EmptyState
            icon="Inbox"
            title="No fetch sources permitted"
            description="No fetch sources permitted by Admin. Please contact your Administrator."
            className="border-0 shadow-none bg-transparent"
          />
        ) : (
          /* 4-Column Source Table */
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground font-semibold">
                  <th className="py-3 px-3 text-left">Lead Source</th>
                  <th className="py-3 px-3 text-center">Available</th>
                  <th className="py-3 px-3 text-center">Remaining</th>
                  <th className="py-3 px-3 text-center">Fetch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sources.map((item) => {
                  const isCurrentFetching = fetchingSource === item.source;

                  return (
                    <tr
                      key={item.source}
                      className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      {/* 1. Lead Source Name */}
                      <td className="py-3.5 px-3 text-left font-bold text-foreground text-[13px]">
                        {item.source}
                      </td>

                      {/* 2. Available unattended leads count */}
                      <td className="py-3.5 px-3 text-center text-muted-foreground font-medium">
                        {item.availableLeadsCount} Leads
                      </td>

                      {/* 3. Remaining quota / total formatted */}
                      <td className="py-3.5 px-3 text-center text-muted-foreground font-medium font-mono">
                        {item.formattedRemaining}
                      </td>

                      {/* 4. Action Button / Badge */}
                      <td className="py-3.5 px-3 text-center">
                        {item.status === "CAN_FETCH" ? (
                          <Button
                            type="button"
                            variant="grad"
                            size="sm"
                            loading={isCurrentFetching}
                            onClick={() => handleFetch(item.source)}
                          >
                            Fetch
                          </Button>
                        ) : item.status === "LEADS_AVAILABLE" ? (
                          <Badge tone="info">Leads Available</Badge>
                        ) : (
                          <Badge tone="err">No Leads</Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Modal Footer */}
        <div className="modal-footer">
          <Button type="button" variant="sec" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
