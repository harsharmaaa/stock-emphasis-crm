"use client";

import { User, Phone, DollarSign, Tag, CalendarClock } from "lucide-react";
import type { EmployeeLeadItem } from "./lead-actions";
import { Modal } from "@/src/components/ui/Modal";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { Card } from "@/src/components/ui/Card";

interface EmployeeLeadDetailsModalProps {
  lead: EmployeeLeadItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export function EmployeeLeadDetailsModal({
  lead,
  isOpen,
  onClose,
}: EmployeeLeadDetailsModalProps) {
  if (!isOpen || !lead) return null;

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "â€”";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="xl"
      title={
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-xl bg-blue-500/10 text-[#4F6DF5] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <User className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {lead.name}
              </span>
              <Badge tone="info">
                #{lead.id.length > 8 ? lead.id.slice(-8).toUpperCase() : lead.id}
              </Badge>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-normal block">
              Created {formatDate(lead.createdAt)}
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* Section: Contact & Identity */}
        <Card className="p-4 rounded-2xl space-y-2.5">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Phone className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Contact Information</span>
          </h3>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Mobile:</span>
            <a
              href={`tel:${lead.mobile}`}
              className="font-mono text-[#4F6DF5] dark:text-[#60A5FA] hover:underline font-semibold"
            >
              {lead.mobile}
            </a>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Alt Mobile:</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {lead.alternateMobile || "â€”"}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Email:</span>
            <span className="text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title={lead.email || ""}>
              {lead.email || "â€”"}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Location:</span>
            <span className="text-slate-800 dark:text-slate-200">
              {[lead.city, lead.state].filter(Boolean).join(", ") || "â€”"}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500 dark:text-slate-400">District:</span>
            <span className="text-slate-800 dark:text-slate-200">{lead.district || "â€”"}</span>
          </div>
        </Card>

        {/* Section: Profile & Financials */}
        <Card className="p-4 rounded-2xl space-y-2.5">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <DollarSign className="size-3.5 text-emerald-500" />
            <span>Profile & Financials</span>
          </h3>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Profile:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {lead.profile || "â€”"}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Investment:</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
              {lead.investment ? `â‚¹${lead.investment}` : "â€”"}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Segment:</span>
            <span className="text-slate-800 dark:text-slate-200">{lead.segment || "â€”"}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/[0.04]">
            <span className="text-slate-500 dark:text-slate-400">Occupation:</span>
            <span className="text-slate-800 dark:text-slate-200">{lead.occupation || "â€”"}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500 dark:text-slate-400">PAN / GST:</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {[lead.pan, lead.gstin].filter(Boolean).join(" / ") || "â€”"}
            </span>
          </div>
        </Card>

        {/* Section: Pipeline & Interaction */}
        <Card className="p-4 rounded-2xl space-y-2.5 md:col-span-2">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Tag className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>CRM Lifecycle & Interaction</span>
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px]">Status</span>
              <div className="mt-1">
                <Badge tone="info" dot>
                  {lead.status}
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px]">Call Response</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 block mt-1">
                {lead.leadResponse || "â€”"}
              </span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px]">Lead Source</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 block mt-1">
                {lead.leadSource || "DIRECT"}
              </span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px]">Next Callback</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 block mt-1 flex items-center gap-1">
                <CalendarClock className="size-3 text-slate-600 dark:text-slate-400" />
                <span>{lead.callbackDate ? formatDate(lead.callbackDate) : "â€”"}</span>
              </span>
            </div>
          </div>

          {lead.description && (
            <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-white/[0.06]">
              <span className="text-slate-600 dark:text-slate-400 block text-[10px] mb-1">Notes / Description</span>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50/80 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200/70 dark:border-white/[0.06]">
                {lead.description}
              </p>
            </div>
          )}
        </Card>
      </div>
    </Modal>
  );
}
