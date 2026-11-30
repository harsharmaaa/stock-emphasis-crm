"use client";

import { useState, useEffect } from "react";
import { Clock, AlertCircle } from "lucide-react";
import { getEmployeeLeadTimelineAction, type EmployeeLeadItem } from "./lead-actions";
import { Modal } from "@/src/components/ui/Modal";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { Skeleton } from "@/src/components/ui/Skeleton";

interface EmployeeLeadTimelineModalProps {
  lead: EmployeeLeadItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export function EmployeeLeadTimelineModal({
  lead,
  isOpen,
  onClose,
}: EmployeeLeadTimelineModalProps) {
  if (!isOpen || !lead) return null;

  return (
    <EmployeeLeadTimelineModalContent
      key={lead.id}
      lead={lead}
      onClose={onClose}
    />
  );
}

function EmployeeLeadTimelineModalContent({
  lead,
  onClose,
}: {
  lead: EmployeeLeadItem;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<
    {
      id: string;
      action: string;
      details: string | null;
      createdAt: string;
      actor: { name: string; email: string } | null;
    }[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    getEmployeeLeadTimelineAction(lead.id)
      .then((res) => {
        if (!isMounted) return;
        setLoading(false);
        if (res.success && res.activities) {
          setActivities(res.activities);
        } else {
          setError(res.error || "Failed to load timeline.");
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setLoading(false);
        setError("Error loading timeline.");
      });

    return () => {
      isMounted = false;
    };
  }, [lead.id]);

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="lg"
      title={
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-blue-500/10 text-[#4F6DF5] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Activity Timeline
              </span>
              <Badge tone="info" dot>
                Audit History
              </Badge>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-normal block">
              {lead.name} ({lead.mobile})
            </span>
          </div>
        </div>
      }
      footer={
        <div className="flex justify-end w-full">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-4 py-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-3">
                <Skeleton w={10} h={10} className="rounded-full mt-1 shrink-0" />
                <div className="flex-1 space-y-2 p-3.5 rounded-2xl border border-slate-200/60 dark:border-white/[0.06] bg-slate-50/50 dark:bg-slate-900/40">
                  <div className="flex justify-between items-center">
                    <Skeleton w={120} h={14} />
                    <Skeleton w={80} h={12} />
                  </div>
                  <Skeleton w="100%" h={14} />
                  <Skeleton w={140} h={10} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        ) : activities.length === 0 ? (
          <EmptyState
            icon="Clock"
            title="No activity logs recorded yet"
            description="Future calls, status transitions, and note updates will appear here in chronological order."
          />
        ) : (
          <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
            {activities.map((act, idx) => (
              <div key={act.id || idx} className="relative">
                {/* Timeline dot indicator */}
                <div className="absolute -left-6 top-2 size-5 rounded-full bg-blue-50 dark:bg-blue-950/80 border-2 border-[#4F6DF5] flex items-center justify-center">
                  <div className="size-1.5 rounded-full bg-[#4F6DF5]" />
                </div>

                {/* Timeline activity card */}
                <div className="bg-slate-50/70 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-900 dark:text-white font-mono tracking-tight">
                      {act.action}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 text-[11px] shrink-0 font-medium">
                      {formatDate(act.createdAt)}
                    </span>
                  </div>
                  {act.details && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-sans break-words">
                      {act.details}
                    </p>
                  )}
                  {act.actor && (
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 pt-1 border-t border-slate-200/40 dark:border-white/[0.04]">
                      Recorded by <span className="font-medium text-slate-600 dark:text-slate-300">{act.actor.name}</span> ({act.actor.email})
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
