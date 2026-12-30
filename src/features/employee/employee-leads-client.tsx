"use client";

import { useState, useMemo, useTransition, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type {
  EmployeeLeadItem,
  EmployeeStatusCounts,
  EmployeeFilterDropdownOptions,
} from "./lead-actions";
import {
  getEmployeeLeadsAction,
  disposeEmployeeLeadAction,
  restoreEmployeeLeadAction,
  getEmployeeLeadCountsSummaryAction,
  updateEmployeeLeadCallAction,
  getActiveEmployeeLeadResponsesAction,
} from "./lead-actions";
import { EmployeeCallUpdateModal } from "./employee-call-update-modal";
import { EmployeeLeadDrawer } from "./employee-lead-drawer";
import { EmployeeFetchModal } from "./employee-fetch-modal";
import { EmployeeLeadDetailsModal } from "./employee-lead-details-modal";
import { EmployeeLeadTimelineModal } from "./employee-lead-timeline-modal";
import { useViewAsReadOnly } from "@/src/components/layout/view-as-context";
import {
  AddFreeTrialModal,
  ViewTrialModal,
} from "@/src/features/trials/trial-modals";
import {
  AddPaymentModal,
  ViewPaymentModal,
} from "@/src/features/payments/payment-modals";
import { ViewLeadInvoicesModal } from "@/src/features/invoices/lead-invoices-modal";
import {
  LeadCountModal,
  type LeadCountFilterApplyPayload,
} from "@/src/components/leads/lead-count-modal";
import {
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  CalendarClock,
  Clock,
  User,
  Users,
  Eye,
  X,
  Tag,
  MessageCircle,
  RotateCcw,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  FileText,
  ChevronLeft,
  ChevronRight,
  Pencil,
  CircleOff,
  Loader2,
  Download,
  BarChart2,
  Filter,
} from "lucide-react";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { Input, Select } from "@/src/components/ui/Field";
import { Tabs } from "@/src/components/ui/Tabs";
import { ConfirmDialog } from "@/src/components/ui/ConfirmDialog";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { useToast } from "@/src/components/ui/Toast";
import { cn, getLeadCardVisualClasses, matchesLeadSearch } from "@/src/lib/utils";
import type { PermissionMatrix } from "@/src/features/permissions/types";
import { isLeadStatusTabAllowed } from "@/src/features/permissions/utils";

export interface EmployeeLeadFiltersState {
  lastUpdateDateType?: string;
  lastUpdateDate: string;
  startDate: string;
  endDate: string;
  leadSource: string;
  leadResponse: string;
  trialStatus: string;
  serviceStatus: string;
  serviceId: string;
  createdById: string;
  leadAssignment?: string;
  paidRange: string;
  recycleCount: string;
  mobile: string;
}

const DEFAULT_FILTERS: EmployeeLeadFiltersState = {
  lastUpdateDateType: "",
  lastUpdateDate: "",
  startDate: "",
  endDate: "",
  leadSource: "",
  leadResponse: "",
  trialStatus: "",
  serviceStatus: "",
  serviceId: "",
  createdById: "",
  leadAssignment: "",
  paidRange: "",
  recycleCount: "",
  mobile: "",
};

interface EmployeeLeadsClientProps {
  initialLeads: EmployeeLeadItem[];
  initialStatus?: string;
  initialSearch?: string;
  initialStatusCounts?: EmployeeStatusCounts;
  initialFilterOptions?: EmployeeFilterDropdownOptions;
  permissionContext?: {
    bypassAll: boolean;
    useRoleFallback: boolean;
    effective: PermissionMatrix;
  } | null;
}

const STATUS_TABS = [
  { label: "All", value: "ALL" },
  { label: "Unread", value: "UNREAD" },
  { label: "Read", value: "READ" },
  { label: "Followups", value: "FOLLOW_UP" },
  { label: "Trials", value: "TRIAL" },
  { label: "Clients", value: "CLIENT" },
  { label: "Disposed", value: "DISPOSED" },
] as const;

type SortKey = "assigned" | "id" | "name" | "callback" | "response" | "source" | "lastUpdate";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "assigned", label: "Assigned" },
  { key: "id", label: "Id" },
  { key: "name", label: "Name" },
  { key: "callback", label: "Callback" },
  { key: "response", label: "Response" },
  { key: "source", label: "Source" },
  { key: "lastUpdate", label: "Last Update" },
];

const CLIENT_CANONICAL_RESPONSES: Record<string, string> = {
  "call back": "Call Back",
  "callback": "Call Back",
  "call_back": "Call Back",
  "cb": "Call Back",
  "npc": "NPC",
  "do not trade": "Do Not Trade",
  "dnt": "Do Not Trade",
  "not reachable": "Not Reachable",
  "not rechable": "Not Reachable",
  "unreachable": "Not Reachable",
  "switch off": "Switch Off",
  "switched off": "Switch Off",
  "not interested": "Not Interested",
  "not intrested": "Not Interested",
  "ni": "Not Interested",
  "call disconnect": "Call Disconnected",
  "call disconnected": "Call Disconnected",
  "disconnected": "Call Disconnected",
  "language issue": "Language Issue",
  "busy": "Busy",
  "ft": "FT",
  "free trial": "FT",
  "trial": "FT",
  "interested": "Interested",
  "intrested": "Interested",
  "paid": "Paid",
  "payment": "Paid",
};

function normalizeClientResponse(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim().toLowerCase();
  return CLIENT_CANONICAL_RESPONSES[trimmed] || trimmed;
}

export function EmployeeLeadsClient({
  initialLeads,
  initialStatus = "ALL",
  initialSearch = "",
  initialStatusCounts,
  initialFilterOptions,
  permissionContext = null,
}: EmployeeLeadsClientProps) {
  const enforcePerm = Boolean(
    permissionContext && !permissionContext.bypassAll
  );
  const effPerm = permissionContext?.effective;
  const canAddLead = !enforcePerm || Boolean(effPerm?.leads.sections.addLead);
  const canFetchLeads =
    !enforcePerm ||
    Boolean(effPerm?.leadUpdate.enabled && effPerm?.leadUpdate.leadFetch);
  const canUpdateLead = !enforcePerm || Boolean(effPerm?.leadUpdate.enabled);
  const canShowTimeline =
    !enforcePerm || !effPerm?.leads.sections.hideTimeline;
  const canTrial = !enforcePerm || Boolean(effPerm?.trial.enabled);
  const canPayment = !enforcePerm || Boolean(effPerm?.payment.enabled);
  const canAddPayment =
    !enforcePerm || Boolean(effPerm?.payment.enabled && effPerm?.payment.add);
  const canInvoice = !enforcePerm || Boolean(effPerm?.invoice.enabled);
  const hideMobile =
    enforcePerm && Boolean(effPerm?.leads.sections.hideMobile);
  const canClickToCall =
    !enforcePerm ||
    Boolean(effPerm?.leadUpdate.enabled && effPerm?.leadUpdate.clickToCall);
  const searchParams = useSearchParams();
  const { success: toastSuccess, error: toastError } = useToast();

  const [leads, setLeads] = useState<EmployeeLeadItem[]>(initialLeads);
  const isImpersonating = useViewAsReadOnly();
  const [activeStatus, setActiveStatus] = useState<string>(initialStatus || "ALL");
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [statusCountsState, setStatusCountsState] = useState<EmployeeStatusCounts | null>(
    initialStatusCounts || null
  );

  // Sorting state
  const [sortKey, setSortKey] = useState<SortKey>("lastUpdate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Pagination state
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Sync external navigation prop updates (e.g. navbar global search) without remounting
  const [prevInitialSearch, setPrevInitialSearch] = useState(initialSearch);
  const [prevInitialStatus, setPrevInitialStatus] = useState(initialStatus);
  const [prevInitialLeads, setPrevInitialLeads] = useState(initialLeads);
  if (
    initialSearch !== prevInitialSearch ||
    initialStatus !== prevInitialStatus ||
    initialLeads !== prevInitialLeads
  ) {
    setPrevInitialSearch(initialSearch);
    setPrevInitialStatus(initialStatus);
    setPrevInitialLeads(initialLeads);
    setLeads(initialLeads);
    setActiveStatus(initialStatus || "ALL");
    if (initialSearch !== prevInitialSearch) {
      setSearchQuery(initialSearch);
    }
    if (initialStatusCounts) {
      setStatusCountsState(initialStatusCounts);
    }
    setCurrentPage(1);
  }

  // Collapsible Filters Panel State
  const [isFiltersOpen, setIsFiltersOpen] = useState<boolean>(false);
  const [filterOptions] = useState<EmployeeFilterDropdownOptions>(
    initialFilterOptions || {
      sources: [],
      responses: [],
      products: [],
      creators: [],
      employeeName: "",
      employeeTeamName: "",
    }
  );
  const [filterState, setFilterState] = useState<EmployeeLeadFiltersState>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<EmployeeLeadFiltersState>(DEFAULT_FILTERS);
  const [modalSelectedStages, setModalSelectedStages] = useState<string[]>([]);
  const [modalSelectedResponses, setModalSelectedResponses] = useState<string[]>([]);

  // Modals & Drawer states
  const [detailsModalLead, setDetailsModalLead] = useState<EmployeeLeadItem | null>(null);
  const [timelineModalLead, setTimelineModalLead] = useState<EmployeeLeadItem | null>(null);
  const [callUpdateModalLead, setCallUpdateModalLead] = useState<EmployeeLeadItem | null>(null);
  const [addTrialModalLead, setAddTrialModalLead] = useState<EmployeeLeadItem | null>(null);
  const [viewTrialModalLead, setViewTrialModalLead] = useState<EmployeeLeadItem | null>(null);
  const [addPaymentModalLead, setAddPaymentModalLead] = useState<EmployeeLeadItem | null>(null);
  const [viewPaymentModalLead, setViewPaymentModalLead] = useState<EmployeeLeadItem | null>(null);
  const [viewInvoiceModalLead, setViewInvoiceModalLead] = useState<EmployeeLeadItem | null>(null);
  const [editDrawerLeadId, setEditDrawerLeadId] = useState<string | null>(null);
  const [confirmDisposeLead, setConfirmDisposeLead] = useState<EmployeeLeadItem | null>(null);
  const [disposeReason, setDisposeReason] = useState<string>("");
  const [isDisposingId, setIsDisposingId] = useState<string | null>(null);
  const [isRestoringId, setIsRestoringId] = useState<string | null>(null);
  const [updatingResponseId, setUpdatingResponseId] = useState<string | null>(null);
  const [availableResponses, setAvailableResponses] = useState<string[]>(
    () =>
      (initialFilterOptions?.responses || []).filter(
        (opt) => !["CLIENT", "CLIENTS"].includes(opt.trim().toUpperCase())
      )
  );
  const [isFetchModalOpen, setIsFetchModalOpen] = useState(false);
  const [isCountModalOpen, setIsCountModalOpen] = useState(false);
  const [openActionsLeadId, setOpenActionsLeadId] = useState<string | null>(null);

  useEffect(() => {
    if (!openActionsLeadId) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const menuEl = target?.closest("[data-lead-actions-menu]");
      if (menuEl?.getAttribute("data-lead-actions-menu") !== openActionsLeadId) {
        setOpenActionsLeadId(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenActionsLeadId(null);
      }
    };

    const handleResize = () => {
      setOpenActionsLeadId(null);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [openActionsLeadId]);

  const [isPending, startTransition] = useTransition();

  // Compute tab counts
  const statusCounts = useMemo(() => {
    if (statusCountsState) return statusCountsState;
    const counts: EmployeeStatusCounts = {
      ALL: leads.length,
      UNREAD: 0,
      READ: 0,
      FOLLOW_UP: 0,
      TRIAL: 0,
      CLIENT: 0,
      DISPOSED: 0,
    };
    leads.forEach((l) => {
      const s = (l.status || "").toUpperCase();
      if (s === "UNREAD" || s === "UNFOLLOWED") counts.UNREAD++;
      else if (s === "READ") counts.READ++;
      else if (s === "FOLLOW_UP" || s === "FOLLOWUPS") counts.FOLLOW_UP++;
      else if (s === "TRIAL" || s === "TRIALS") counts.TRIAL++;
      else if (s === "CLIENT" || s === "CLIENTS") counts.CLIENT++;
      else if (s === "DISPOSED") counts.DISPOSED++;
    });
    return counts;
  }, [leads, statusCountsState]);

  // Client-side filtering across active tab, modal selections, & search
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      // 1. Stage filter (Tab or Modal stage selection)
      if (modalSelectedStages.length > 0) {
        const leadStatusNorm = (lead.status || "").toUpperCase();
        const matchesStage = modalSelectedStages.some((stage) => {
          const st = stage.toUpperCase();
          if (st === "ALL") return true;
          if (st === "UNREAD" || st === "UNFOLLOWED")
            return leadStatusNorm === "UNREAD" || leadStatusNorm === "UNFOLLOWED";
          if (st === "READ") return leadStatusNorm === "READ";
          if (st === "FOLLOW_UP" || st === "FOLLOWUPS")
            return leadStatusNorm === "FOLLOW_UP" || leadStatusNorm === "FOLLOWUPS";
          if (st === "TRIAL" || st === "TRIALS")
            return leadStatusNorm === "TRIAL" || leadStatusNorm === "TRIALS";
          if (st === "CLIENT" || st === "CLIENTS")
            return leadStatusNorm === "CLIENT" || leadStatusNorm === "CLIENTS";
          if (st === "DISPOSED") return leadStatusNorm === "DISPOSED";
          return leadStatusNorm === st;
        });
        if (!matchesStage) return false;
      } else if (activeStatus !== "ALL") {
        const leadStatusNorm = (lead.status || "").toUpperCase();
        if (activeStatus === "UNREAD" && leadStatusNorm !== "UNREAD" && leadStatusNorm !== "UNFOLLOWED") {
          return false;
        }
        if (activeStatus === "READ" && leadStatusNorm !== "READ") {
          return false;
        }
        if (activeStatus === "FOLLOW_UP" && leadStatusNorm !== "FOLLOW_UP" && leadStatusNorm !== "FOLLOWUPS") {
          return false;
        }
        if (activeStatus === "TRIAL" && leadStatusNorm !== "TRIAL" && leadStatusNorm !== "TRIALS") {
          return false;
        }
        if (activeStatus === "CLIENT" && leadStatusNorm !== "CLIENT" && leadStatusNorm !== "CLIENTS") {
          return false;
        }
        if (activeStatus === "DISPOSED" && leadStatusNorm !== "DISPOSED") {
          return false;
        }
      }

      // 2. Response filter (Modal multi-select)
      if (modalSelectedResponses.length > 0) {
        const leadCanonicalResp = normalizeClientResponse(lead.leadResponse);
        const matchesResp = modalSelectedResponses.some((r) => {
          const filterCanonical = normalizeClientResponse(r);
          return leadCanonicalResp === filterCanonical;
        });
        if (!matchesResp) return false;
      }

      // 3. Search query filter
      if (searchQuery.trim() && !matchesLeadSearch(lead, searchQuery)) {
        return false;
      }

      return true;
    });
  }, [leads, activeStatus, modalSelectedStages, modalSelectedResponses, searchQuery]);

  // Client-side sorting
  const sortedLeads = useMemo(() => {
    return [...filteredLeads].sort((a, b) => {
      let comparison = 0;

      switch (sortKey) {
        case "assigned":
          comparison = (a.assignedTo?.name || "").localeCompare(b.assignedTo?.name || "");
          break;
        case "id":
          comparison = a.id.localeCompare(b.id);
          break;
        case "name":
          comparison = (a.name || "").localeCompare(b.name || "");
          break;
        case "callback": {
          const dateA = a.callbackDate ? new Date(a.callbackDate).getTime() : 0;
          const dateB = b.callbackDate ? new Date(b.callbackDate).getTime() : 0;
          comparison = dateA - dateB;
          break;
        }
        case "response":
          comparison = (a.leadResponse || "").localeCompare(b.leadResponse || "");
          break;
        case "source":
          comparison = (a.leadSource || "").localeCompare(b.leadSource || "");
          break;
        case "lastUpdate":
        default: {
          const dateA = a.updatedAt
            ? new Date(a.updatedAt).getTime()
            : a.createdAt
              ? new Date(a.createdAt).getTime()
              : 0;
          const dateB = b.updatedAt
            ? new Date(b.updatedAt).getTime()
            : b.createdAt
              ? new Date(b.createdAt).getTime()
              : 0;
          comparison = dateA - dateB;
          break;
        }
      }

      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredLeads, sortKey, sortOrder]);

  // Client-side pagination
  const totalPages = Math.ceil(sortedLeads.length / pageSize) || 1;
  const paginatedLeads = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedLeads.slice(startIndex, startIndex + pageSize);
  }, [sortedLeads, currentPage, pageSize]);

  const handleApplyFilters = () => {
    setAppliedFilters(filterState);
    setCurrentPage(1);

    startTransition(async () => {
      const res = await getEmployeeLeadsAction({
        status: activeStatus !== "ALL" ? activeStatus : undefined,
        search: searchQuery || undefined,
        pageSize: 100,
        lastUpdateDateType: filterState.lastUpdateDateType || undefined,
        lastUpdateDate: filterState.lastUpdateDate || undefined,
        startDate: filterState.startDate || undefined,
        endDate: filterState.endDate || undefined,
        leadSource: filterState.leadSource || undefined,
        leadResponse: filterState.leadResponse || undefined,
        trialStatus: filterState.trialStatus || undefined,
        serviceStatus: filterState.serviceStatus || undefined,
        serviceId: filterState.serviceId || undefined,
        createdById: filterState.createdById || undefined,
        leadAssignment: filterState.leadAssignment || undefined,
        paidRange: filterState.paidRange || undefined,
        recycleCount: filterState.recycleCount || undefined,
        mobile: filterState.mobile || undefined,
      });

      if (res.success && res.leads) {
        setLeads(res.leads);
        if (res.statusCounts) {
          setStatusCountsState(res.statusCounts);
        }
      }
    });
  };

  const latestRequestIdRef = useRef(0);
  const isFirstSearchRenderRef = useRef(true);

  const fetchEmployeeLeads = (
    targetStatus: string = activeStatus,
    targetSearch: string = searchQuery,
    filters: EmployeeLeadFiltersState = appliedFilters,
    stagesOverride: string[] = modalSelectedStages,
    responsesOverride: string[] = modalSelectedResponses,
    skipStatusCounts: boolean = false
  ) => {
    const requestId = ++latestRequestIdRef.current;
    startTransition(async () => {
      const res = await getEmployeeLeadsAction({
        status: targetStatus !== "ALL" ? targetStatus : undefined,
        statusIn: stagesOverride.length > 0 ? stagesOverride : undefined,
        leadResponseIn: responsesOverride.length > 0 ? responsesOverride : undefined,
        search: targetSearch.trim() || undefined,
        pageSize: 100,
        skipStatusCounts,
        lastUpdateDateType: filters.lastUpdateDateType || undefined,
        lastUpdateDate: filters.lastUpdateDate || undefined,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        leadSource: filters.leadSource || undefined,
        leadResponse: filters.leadResponse || undefined,
        trialStatus: filters.trialStatus || undefined,
        serviceStatus: filters.serviceStatus || undefined,
        serviceId: filters.serviceId || undefined,
        createdById: filters.createdById || undefined,
        leadAssignment: filters.leadAssignment || undefined,
        paidRange: filters.paidRange || undefined,
        recycleCount: filters.recycleCount || undefined,
        mobile: filters.mobile || undefined,
      });

      if (requestId !== latestRequestIdRef.current) return;
      if (res.success && res.leads) {
        setLeads(res.leads);
        if (res.statusCounts) {
          setStatusCountsState(res.statusCounts);
        }
      }
    });
  };

  useEffect(() => {
    if (isFirstSearchRenderRef.current) {
      isFirstSearchRenderRef.current = false;
      return;
    }
    if (searchQuery === initialSearch && leads === initialLeads) {
      return;
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("q");
      if (searchQuery.trim()) {
        params.set("search", searchQuery.trim());
      } else {
        params.delete("search");
      }
      const qs = params.toString();
      window.history.replaceState(
        null,
        "",
        qs ? `/employee/leads?${qs}` : "/employee/leads"
      );
      fetchEmployeeLeads(activeStatus, searchQuery, appliedFilters, modalSelectedStages, modalSelectedResponses, true);
    }, 250);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  useEffect(() => {
    if (availableResponses.length > 0) return;
    getActiveEmployeeLeadResponsesAction().then((res) => {
      if (res.success && res.responses) {
        setAvailableResponses(
          res.responses.filter(
            (opt) => !["CLIENT", "CLIENTS"].includes(opt.trim().toUpperCase())
          )
        );
      }
    });
  }, [availableResponses.length]);

  const handleQuickResponseChange = async (lead: EmployeeLeadItem, newResponse: string) => {
    const previousResponse = lead.leadResponse ?? null;
    const nextResponse = newResponse.trim() || null;

    setUpdatingResponseId(lead.id);
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, leadResponse: nextResponse } : l))
    );
    setCallUpdateModalLead((prev) =>
      prev && prev.id === lead.id ? { ...prev, leadResponse: nextResponse } : prev
    );

    try {
      const res = await updateEmployeeLeadCallAction({
        leadId: lead.id,
        leadResponse: newResponse,
      });
      if (res.success) {
        toastSuccess(
          newResponse
            ? `Response updated to "${newResponse}"`
            : "Call response cleared"
        );
        fetchEmployeeLeads(activeStatus, searchQuery, appliedFilters);
      } else {
        setLeads((prev) =>
          prev.map((l) => (l.id === lead.id ? { ...l, leadResponse: previousResponse } : l))
        );
        setCallUpdateModalLead((prev) =>
          prev && prev.id === lead.id ? { ...prev, leadResponse: previousResponse } : prev
        );
        toastError(res.error || "Failed to update call response.");
      }
    } catch {
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, leadResponse: previousResponse } : l))
      );
      setCallUpdateModalLead((prev) =>
        prev && prev.id === lead.id ? { ...prev, leadResponse: previousResponse } : prev
      );
      toastError("An unexpected error occurred while updating call response.");
    } finally {
      setUpdatingResponseId(null);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("q");
    params.delete("search");
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      qs ? `/employee/leads?${qs}` : "/employee/leads"
    );
    fetchEmployeeLeads(activeStatus, "", appliedFilters, modalSelectedStages, modalSelectedResponses, true);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setModalSelectedStages([]);
    setModalSelectedResponses([]);
    setFilterState(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setCurrentPage(1);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("q");
    params.delete("search");
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      qs ? `/employee/leads?${qs}` : "/employee/leads"
    );

    fetchEmployeeLeads(activeStatus, "", DEFAULT_FILTERS, [], []);
  };

  const handleApplyCountModalFilters = (payload: LeadCountFilterApplyPayload) => {
    setModalSelectedStages(payload.selectedStages);
    setModalSelectedResponses(payload.selectedResponses);

    const hasSpecificStage =
      payload.selectedStages.length === 1 && payload.selectedResponses.length === 0;
    const newStatus = hasSpecificStage ? payload.selectedStages[0] : "ALL";
    setActiveStatus(newStatus);
    setCurrentPage(1);

    const params = new URLSearchParams(searchParams.toString());
    if (newStatus === "ALL") {
      params.delete("status");
    } else {
      params.set("status", newStatus);
    }
    window.history.replaceState(
      null,
      "",
      params.toString() ? `/employee/leads?${params.toString()}` : "/employee/leads"
    );

    startTransition(async () => {
      const res = await getEmployeeLeadsAction({
        status: newStatus !== "ALL" ? newStatus : undefined,
        statusIn: payload.selectedStages.length > 0 ? payload.selectedStages : undefined,
        leadResponseIn:
          payload.selectedResponses.length > 0 ? payload.selectedResponses : undefined,
        search: searchQuery || undefined,
        pageSize: 100,
        lastUpdateDate: appliedFilters.lastUpdateDate || undefined,
        startDate: appliedFilters.startDate || undefined,
        endDate: appliedFilters.endDate || undefined,
        leadSource: appliedFilters.leadSource || undefined,
        leadResponse: appliedFilters.leadResponse || undefined,
        trialStatus: appliedFilters.trialStatus || undefined,
        serviceStatus: appliedFilters.serviceStatus || undefined,
        serviceId: appliedFilters.serviceId || undefined,
        createdById: appliedFilters.createdById || undefined,
        paidRange: appliedFilters.paidRange || undefined,
        recycleCount: appliedFilters.recycleCount || undefined,
        mobile: appliedFilters.mobile || undefined,
      });
      if (res.success && res.leads) {
        setLeads(res.leads);
        if (res.statusCounts) {
          setStatusCountsState(res.statusCounts);
        }
      }
    });
  };

  const handleResetCountModalFilters = () => {
    setModalSelectedStages([]);
    setModalSelectedResponses([]);
    handleResetFilters();
  };

  const handleTabChange = (newStatus: string) => {
    setModalSelectedStages([]);
    setModalSelectedResponses([]);
    setActiveStatus(newStatus);
    setCurrentPage(1);

    const params = new URLSearchParams(searchParams.toString());
    if (newStatus === "ALL") {
      params.delete("status");
    } else {
      params.set("status", newStatus);
    }

    window.history.replaceState(
      null,
      "",
      params.toString() ? `/employee/leads?${params.toString()}` : "/employee/leads"
    );

    startTransition(async () => {
      const res = await getEmployeeLeadsAction({
        status: newStatus !== "ALL" ? newStatus : undefined,
        search: searchQuery || undefined,
        pageSize: 100,
        lastUpdateDate: appliedFilters.lastUpdateDate || undefined,
        startDate: appliedFilters.startDate || undefined,
        endDate: appliedFilters.endDate || undefined,
        leadSource: appliedFilters.leadSource || undefined,
        leadResponse: appliedFilters.leadResponse || undefined,
        trialStatus: appliedFilters.trialStatus || undefined,
        serviceStatus: appliedFilters.serviceStatus || undefined,
        serviceId: appliedFilters.serviceId || undefined,
        createdById: appliedFilters.createdById || undefined,
        paidRange: appliedFilters.paidRange || undefined,
        recycleCount: appliedFilters.recycleCount || undefined,
        mobile: appliedFilters.mobile || undefined,
      });
      if (res.success && res.leads) {
        setLeads(res.leads);
        if (res.statusCounts) {
          setStatusCountsState(res.statusCounts);
        }
      }
    });
  };

  const handleSortChange = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortOrder(key === "lastUpdate" || key === "id" ? "desc" : "asc");
    }
    setCurrentPage(1);
  };

  const handleRefreshLeads = () => {
    startTransition(async () => {
      const res = await getEmployeeLeadsAction({
        status: activeStatus !== "ALL" ? activeStatus : undefined,
        statusIn: modalSelectedStages.length > 0 ? modalSelectedStages : undefined,
        leadResponseIn:
          modalSelectedResponses.length > 0 ? modalSelectedResponses : undefined,
        search: searchQuery || undefined,
        pageSize: 100,
        lastUpdateDateType: appliedFilters.lastUpdateDateType || undefined,
        lastUpdateDate: appliedFilters.lastUpdateDate || undefined,
        startDate: appliedFilters.startDate || undefined,
        endDate: appliedFilters.endDate || undefined,
        leadSource: appliedFilters.leadSource || undefined,
        leadResponse: appliedFilters.leadResponse || undefined,
        trialStatus: appliedFilters.trialStatus || undefined,
        serviceStatus: appliedFilters.serviceStatus || undefined,
        serviceId: appliedFilters.serviceId || undefined,
        createdById: appliedFilters.createdById || undefined,
        leadAssignment: appliedFilters.leadAssignment || undefined,
        paidRange: appliedFilters.paidRange || undefined,
        recycleCount: appliedFilters.recycleCount || undefined,
        mobile: appliedFilters.mobile || undefined,
      });
      if (res.success && res.leads) {
        setLeads(res.leads);
        if (res.statusCounts) {
          setStatusCountsState(res.statusCounts);
        }
      }
    });
  };

  const handleDisposeLead = async (leadToDispose: EmployeeLeadItem) => {
    setIsDisposingId(leadToDispose.id);
    try {
      const res = await disposeEmployeeLeadAction({
        leadId: leadToDispose.id,
        reason: disposeReason.trim() || undefined,
      });
      if (res.success) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadToDispose.id ? { ...l, status: "DISPOSED" } : l))
        );
        setConfirmDisposeLead(null);
        setDisposeReason("");
        toastSuccess(`Lead "${leadToDispose.name}" marked as disposed.`);
        handleRefreshLeads();
      } else {
        toastError(res.error || "Failed to mark lead as disposed");
      }
    } catch {
      toastError("An unexpected error occurred while disposing the lead");
    } finally {
      setIsDisposingId(null);
    }
  };

  const handleRestoreLead = async (
    leadToRestore: EmployeeLeadItem,
    targetStatus: "READ" | "UNREAD" = "READ"
  ) => {
    setIsRestoringId(leadToRestore.id);
    try {
      const res = await restoreEmployeeLeadAction({
        leadId: leadToRestore.id,
        targetStatus,
      });
      if (res.success) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadToRestore.id ? { ...l, status: targetStatus } : l))
        );
        toastSuccess(`Lead "${leadToRestore.name}" restored to pipeline.`);
        handleRefreshLeads();
      } else {
        toastError(res.error || "Failed to restore lead");
      }
    } catch {
      toastError("An unexpected error occurred while restoring the lead");
    } finally {
      setIsRestoringId(null);
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "—";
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

  // Status tabs items definition for universal Tabs component
  const statusTabItems = useMemo(
    () =>
      STATUS_TABS.filter(
        (tab) => !enforcePerm || !effPerm || isLeadStatusTabAllowed(tab.value, effPerm)
      ).map((tab) => {
        const isActive = activeStatus === tab.value;
        const count = statusCounts[tab.value as keyof typeof statusCounts] ?? 0;
        return {
          id: tab.value,
          label: (
            <span className="inline-flex items-center gap-1.5">
              <span>{tab.label}</span>
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold transition-colors",
                  isActive
                    ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:bg-[#4F6DF5]/30 dark:text-[#60A5FA]"
                    : "bg-slate-200/70 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300"
                )}
              >
                {count}
              </span>
            </span>
          ),
        };
      }),
    [activeStatus, statusCounts, enforcePerm, effPerm]
  );

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16 animate-in fade-in duration-200">
      {/* 1. TOP ACTION & STATUS FILTER BAR */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Left: + Add Button + Quick Status Filter Pills with live counts */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-wrap sm:flex-nowrap">
          {canAddLead && !isImpersonating && (
            <Link
              href="/employee/leads/add"
              className="btn btn-primary text-xs px-3.5 py-1.5 h-8 rounded-xl font-bold inline-flex items-center gap-1.5 shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <Plus className="size-3.5 stroke-[3]" />
              <span>Add</span>
            </Link>
          )}

          <Tabs
            mode="filter"
            items={statusTabItems}
            value={activeStatus}
            onChange={handleTabChange}
            className="rounded-2xl"
          />
        </div>

        {/* Right Action Buttons: Filters, Fetch & Live Refresh */}
        <div className="flex items-center gap-2 self-end lg:self-center shrink-0">
          <Button
            variant={isFiltersOpen ? "primary" : "sec"}
            size="sm"
            onClick={() => setIsFiltersOpen((prev) => !prev)}
            className="rounded-xl font-bold text-xs"
            title="Toggle Filters Panel"
          >
            <Filter className="size-3.5" />
            <span>Filters</span>
          </Button>

          {canFetchLeads && (
            <Button
              variant="primary"
              size="sm"
              disabled={isImpersonating}
              onClick={() => setIsFetchModalOpen(true)}
              className="rounded-xl font-bold text-xs bg-[#4F6DF5] hover:bg-[#3b5bd9]"
              title={isImpersonating ? "Read-only View As mode" : "Open Select Source to claim leads"}
            >
              <Download className="size-3.5" />
              <span>Fetch</span>
            </Button>
          )}

          <button
            type="button"
            onClick={handleRefreshLeads}
            disabled={isPending}
            className="btn btn-sec size-8 p-0 rounded-xl inline-flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer"
            title="Refresh my leads list"
          >
            <RotateCcw className={cn("size-3.5", isPending && "animate-spin text-[#4F6DF5]")} />
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE FILTERS PANEL */}
      {isFiltersOpen && (
        <Card className="p-4 rounded-2xl shadow-sm space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Row 1: Last Update Date, Source, Call Response, Trial Status, Service Status, Service */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {/* 1. Last Update Date */}
            <div>
              <Input
                type="date"
                value={filterState.lastUpdateDate}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, lastUpdateDate: e.target.value }))
                }
                title="Last Update Date"
                className="text-xs"
              />
            </div>

            {/* 2. Source */}
            <div>
              <Select
                value={filterState.leadSource}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, leadSource: e.target.value }))
                }
                className="text-xs"
              >
                <option value="">-- Source --</option>
                {filterOptions.sources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>

            {/* 3. Call Response */}
            <div>
              <Select
                value={filterState.leadResponse}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, leadResponse: e.target.value }))
                }
                className="text-xs"
              >
                <option value="">-- Call Response --</option>
                {filterOptions.responses.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>

            {/* 4. Trial Status */}
            <div>
              <Select
                value={filterState.trialStatus}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, trialStatus: e.target.value }))
                }
                className="text-xs"
              >
                <option value="">-- Trial Status --</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="CONVERTED">CONVERTED</option>
                <option value="CANCELLED">CANCELLED</option>
              </Select>
            </div>

            {/* 5. Service Status */}
            <div>
              <Select
                value={filterState.serviceStatus}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, serviceStatus: e.target.value }))
                }
                className="text-xs"
              >
                <option value="">-- Service Status --</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="PENDING">PENDING</option>
                <option value="CANCELLED">CANCELLED</option>
              </Select>
            </div>

            {/* 6. Service (Product) */}
            <div>
              <Select
                value={filterState.serviceId}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, serviceId: e.target.value }))
                }
                className="text-xs"
              >
                <option value="">-- Service --</option>
                {filterOptions.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Row 2: Date Range, Lead Added By, Lead Owner, Team, Paid, Recycle Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {/* 1. Date Range (From - To) */}
            <div className="flex items-center gap-1">
              <Input
                type="date"
                value={filterState.startDate}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, startDate: e.target.value }))
                }
                title="Date Range (From)"
                placeholder="From"
                className="w-1/2 text-[11px]"
              />
              <Input
                type="date"
                value={filterState.endDate}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, endDate: e.target.value }))
                }
                title="Date Range (To)"
                placeholder="To"
                className="w-1/2 text-[11px]"
              />
            </div>

            {/* 2. Lead Added By */}
            <div>
              <Select
                value={filterState.createdById}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, createdById: e.target.value }))
                }
                className="text-xs"
              >
                <option value="">-- Lead Added By --</option>
                {filterOptions.creators.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            {/* 3. Lead Owner (Locked to Self) */}
            <div>
              <Select
                disabled
                className="text-xs opacity-70 cursor-not-allowed"
                title="Locked to logged-in employee"
              >
                <option>
                  {filterOptions.employeeName
                    ? `Owner: ${filterOptions.employeeName}`
                    : "-- Lead Owner (Me) --"}
                </option>
              </Select>
            </div>

            {/* 4. Team (Locked to Self's Team) */}
            <div>
              <Select
                disabled
                className="text-xs opacity-70 cursor-not-allowed"
                title="Locked to employee's team"
              >
                <option>
                  {filterOptions.employeeTeamName
                    ? `Team: ${filterOptions.employeeTeamName}`
                    : "-- Team (My Team) --"}
                </option>
              </Select>
            </div>

            {/* 5. Paid Range */}
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-semibold text-slate-600 dark:text-slate-400">₹</span>
              <Input
                type="text"
                value={filterState.paidRange}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, paidRange: e.target.value }))
                }
                placeholder="Paid Ex: 500-1000"
                className="pl-7 text-xs"
              />
            </div>

            {/* 6. Recycle Count */}
            <div>
              <Input
                type="number"
                min="0"
                value={filterState.recycleCount}
                onChange={(e) =>
                  setFilterState((prev) => ({ ...prev, recycleCount: e.target.value }))
                }
                placeholder="Recycle Count"
                className="text-xs"
              />
            </div>
          </div>

          {/* Row 3: Lead Assignment (locked), Mobile, Search & Reset */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full sm:w-auto sm:max-w-md">
              {/* Lead Assignment */}
              <Select
                disabled
                className="text-xs opacity-70 cursor-not-allowed"
                title="Locked to logged-in employee"
              >
                <option>-- Lead Assignment (Assigned to Me) --</option>
              </Select>

              {/* Mobile */}
              <div className="relative">
                <Phone className="size-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <Input
                  type="text"
                  value={filterState.mobile}
                  onChange={(e) =>
                    setFilterState((prev) => ({ ...prev, mobile: e.target.value }))
                  }
                  placeholder="Mobile"
                  className="pl-9 text-xs"
                />
              </div>
            </div>

            {/* Action Buttons: Search & Reset Filters */}
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <Button
                variant="primary"
                size="sm"
                onClick={handleApplyFilters}
                disabled={isPending}
                loading={isPending}
                className="rounded-xl font-bold bg-[#4F6DF5] hover:bg-[#3b5bd9]"
              >
                <Search className="size-3.5" />
                <span>Search</span>
              </Button>

              <Button
                variant="sec"
                size="sm"
                onClick={handleResetFilters}
                disabled={isPending}
                className="rounded-xl font-semibold"
              >
                <RotateCcw className="size-3.5 text-slate-600 dark:text-slate-300" />
                <span>Reset Filters</span>
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* 2. SEARCH & PAGE SIZE BAR */}
      <Card className="flex items-center justify-between gap-3 p-2.5 rounded-2xl shadow-xs">
        <div className="relative flex-1 max-w-lg">
          <Search className="size-4 text-slate-500 dark:text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (!e.currentTarget.value.trim()) {
                  handleClearSearch();
                } else {
                  setCurrentPage(1);
                  fetchEmployeeLeads(activeStatus, e.currentTarget.value, appliedFilters);
                }
              }
            }}
            placeholder="Search by Lead ID, name, phone, city..."
            className="pl-9 pr-8 text-xs rounded-xl"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              title="Clear search"
              className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-600 dark:text-slate-400 hidden sm:inline font-medium">Per page:</span>
          <Select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2.5 py-1 text-xs font-semibold rounded-xl w-auto"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </Select>
        </div>
      </Card>

      {/* 3. SORTING PILLS BAR */}
      <Card className="flex items-center justify-between gap-3 p-2.5 rounded-2xl shadow-xs overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-slate-600 dark:text-slate-400 shrink-0">
            <SlidersHorizontal className="size-3.5 text-[#4F6DF5]" />
            <span>Sorting</span>
          </div>

          {SORT_OPTIONS.map((opt) => {
            const isActive = sortKey === opt.key;

            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleSortChange(opt.key)}
                className={cn(
                  "inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs transition-all cursor-pointer",
                  isActive
                    ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/30 font-bold shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent hover:bg-slate-100/70 dark:hover:bg-white/[0.04]"
                )}
              >
                <span>{opt.label}</span>
                {isActive && (
                  sortOrder === "asc" ? (
                    <ArrowUp className="size-3 text-[#4F6DF5] dark:text-[#60A5FA]" />
                  ) : (
                    <ArrowDown className="size-3 text-[#4F6DF5] dark:text-[#60A5FA]" />
                  )
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0">
          <Button
            variant="sec"
            size="sm"
            onClick={() => setIsCountModalOpen(true)}
            className="rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 shadow-2xs"
            title="Open ALL Lead Count Modal"
          >
            <BarChart2 className="size-3.5" />
            <span>Count</span>
          </Button>
        </div>
      </Card>

      {/* 4. STRUCTURED LEAD ROW-CARD LIST */}
      <div className="space-y-3">
        {paginatedLeads.length > 0 ? (
          paginatedLeads.map((lead) => {
            const isClient = (lead.status || "").toUpperCase().includes("CLIENT");
            const isTrial = (lead.status || "").toUpperCase().includes("TRIAL");
            const isActionsOpen = openActionsLeadId === lead.id;
            const { cardClass, responseBadgeClass } = getLeadCardVisualClasses(
              lead.status,
              lead.leadResponse
            );

            return (
              <Card
                key={lead.id}
                className={cn(
                  "group relative hover:z-30 focus-within:z-30 p-4 sm:p-5 rounded-2xl hover:border-[#4F6DF5]/40 dark:hover:border-[#60A5FA]/40 hover:shadow-md transition-all duration-200 overflow-visible",
                  cardClass,
                  isActionsOpen && "z-30"
                )}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-6 items-start min-w-0">
                  {/* COL 1: Metadata & Assignment */}
                  <div className="lg:col-span-2 space-y-1.5 border-b lg:border-b-0 lg:border-r border-slate-200/60 dark:border-white/[0.06] pb-3 lg:pb-0 lg:pr-4 min-w-0">
                    <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide">
                      #{lead.id.length > 8 ? lead.id.slice(-6).toUpperCase() : lead.id}
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <span>Created {formatDate(lead.createdAt)}</span>
                    </div>

                    <div className="text-xs flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium pt-0.5">
                      <User className="size-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span className="truncate">
                        {lead.assignedTo?.name || "Self"}
                      </span>
                    </div>

                    <div className="text-xs flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <Users className="size-3.5 text-[#4F6DF5] shrink-0" />
                      <span className="truncate">
                        {lead.team?.name || "General Team"}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
                      <Clock className="size-3 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span>Allotted: {formatDate(lead.updatedAt || lead.createdAt)}</span>
                    </div>
                  </div>

                  {/* COL 2: Client Information */}
                  <div className="lg:col-span-3 space-y-1.5 border-b lg:border-b-0 lg:border-r border-slate-200/60 dark:border-white/[0.06] pb-3 lg:pb-0 lg:pr-4">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <User className="size-3.5 text-[#4F6DF5] shrink-0" />
                      <span className="truncate">{lead.name}</span>
                    </div>

                    <div className="text-xs font-medium">
                      <a
                        href={`tel:${lead.mobile}`}
                        className="inline-flex items-center gap-1.5 text-[#4F6DF5] dark:text-[#60A5FA] hover:underline font-mono"
                        title="Click to call"
                      >
                        <Phone className="size-3.5 shrink-0 text-[#4F6DF5]" />
                        <span>{lead.mobile}</span>
                      </a>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {lead.email ? (
                        <a
                          href={`mailto:${lead.email}`}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-200 truncate"
                          title={lead.email}
                        >
                          <Mail className="size-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                          <span className="truncate">{lead.email}</span>
                        </a>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                          <Mail className="size-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                          <span>No email provided</span>
                        </div>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span className="truncate">
                        {[lead.city, lead.state].filter(Boolean).join(", ") || lead.state || lead.city || "—"}
                      </span>
                    </div>
                  </div>

                  {/* COL 3: Status & Interaction */}
                  <div className="lg:col-span-3 space-y-1.5 border-b lg:border-b-0 lg:border-r border-slate-200/60 dark:border-white/[0.06] pb-3 lg:pb-0 lg:pr-4">
                    <div className="text-xs flex items-center gap-1.5">
                      {lead.leadResponse ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold",
                            responseBadgeClass
                          )}
                        >
                          <span className="size-1.5 rounded-full bg-current" />
                          {lead.leadResponse}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <FileText className="size-3 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span className="truncate" title={lead.description || "No comment"}>
                        {lead.description ? `Comment: ${lead.description}` : "No comment recorded"}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <CalendarClock className="size-3 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span>
                        Callback: {lead.callbackDate ? formatDate(lead.callbackDate) : "—"}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <Tag className="size-3 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium border border-slate-200 dark:border-slate-700">
                        {lead.leadSource || "DIRECT"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                      {isClient && (
                        <Badge tone="ok">
                          Client converted {formatDate(lead.updatedAt)}
                        </Badge>
                      )}
                      {isTrial && (
                        <Badge tone="info">
                          Active Trial
                        </Badge>
                      )}
                      {lead.investment && (
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          Investment: ₹{lead.investment}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* COL 4: Quick Actions & Timestamps */}
                  <div className="lg:col-span-4 space-y-2.5 flex flex-col justify-between h-full min-w-0">
                    {/* Action buttons container (Left to Right: Quick Response, Add Update, Calling, Add Action, Edit, View, Others) */}
                    <div
                      className="flex items-center gap-0.5 sm:gap-1 flex-wrap xl:flex-nowrap max-w-full min-w-0 p-1 rounded-xl bg-slate-100/95 dark:bg-slate-900/75 border border-slate-200/90 dark:border-white/[0.12] shadow-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Quick Call Response Dropdown */}
                      <select
                        aria-label={`Call response for ${lead.name}`}
                        title={isImpersonating ? "Read-only View As mode" : "Update call response"}
                        disabled={isImpersonating || !canUpdateLead || updatingResponseId === lead.id}
                        value={lead.leadResponse || ""}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          void handleQuickResponseChange(lead, e.target.value);
                        }}
                        className="h-6 sm:h-7 w-[96px] sm:w-[108px] xl:w-[116px] min-w-0 shrink rounded-lg px-2 text-[11px] sm:text-xs font-semibold truncate bg-[#4F6DF5]/10 dark:bg-[#4F6DF5]/20 text-[#3B5BDB] dark:text-[#93C5FD] border border-[#4F6DF5]/35 dark:border-[#60A5FA]/35 hover:border-[#4F6DF5] focus:outline-none focus:ring-2 focus:ring-[#4F6DF5]/50 cursor-pointer disabled:opacity-50"
                      >
                        <option value="">Response...</option>
                        {lead.leadResponse &&
                          !["CLIENT", "CLIENTS"].includes(lead.leadResponse.trim().toUpperCase()) &&
                          !availableResponses.includes(lead.leadResponse) && (
                            <option value={lead.leadResponse}>{lead.leadResponse}</option>
                          )}
                        {availableResponses.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>

                      {/* 1. Add Update / Disposition Modal */}
                      <button
                        type="button"
                        disabled={isImpersonating}
                        onClick={() => setCallUpdateModalLead(lead)}
                        title={isImpersonating ? "Read-only View As mode" : "Add Call Update / Disposition"}
                        className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-[#4F6DF5]/12 dark:bg-[#4F6DF5]/20 text-[#3B5BDB] dark:text-[#93C5FD] border border-[#4F6DF5]/30 dark:border-[#60A5FA]/30 hover:text-white hover:bg-slate-900 hover:border-slate-900 dark:hover:bg-[#4F6DF5] dark:hover:text-white dark:hover:border-[#4F6DF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] focus-visible:bg-slate-900 focus-visible:text-white dark:focus-visible:bg-[#4F6DF5] shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="size-3.5" />
                      </button>

                      {/* 2. Direct Call Link (always visible in strip; disabled if masked or permission-gated) */}
                      {!hideMobile && canClickToCall && lead.mobile ? (
                        <a
                          href={`tel:${lead.mobile}`}
                          title={`Call ${lead.name} (${lead.mobile})`}
                          aria-label={`Call ${lead.name}`}
                          className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 dark:border-emerald-400/30 hover:text-white hover:bg-emerald-700 hover:border-emerald-700 dark:hover:bg-emerald-600 dark:hover:text-white dark:hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:bg-emerald-700 focus-visible:text-white shadow-2xs transition-all cursor-pointer"
                        >
                          <Phone className="size-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          aria-disabled="true"
                          aria-label="Calling disabled"
                          title={
                            hideMobile
                              ? "Calling unavailable (mobile hidden)"
                              : !canClickToCall
                                ? "Click-to-call disabled by permission"
                                : "No mobile number"
                          }
                          className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-slate-100/80 dark:bg-white/[0.06] text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-white/[0.08] opacity-50 cursor-not-allowed"
                        >
                          <Phone className="size-3.5" />
                        </button>
                      )}

                      {/* 3. Add Action Menu Popup (SlidersHorizontal) */}
                      <div className="relative inline-block" data-lead-actions-menu={lead.id}>
                        <div className="relative group/tip flex items-center justify-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenActionsLeadId((prev) => (prev === lead.id ? null : lead.id));
                            }}
                            aria-expanded={isActionsOpen}
                            aria-haspopup="menu"
                            title="Actions"
                            aria-label="Actions"
                            className={cn(
                              "size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center border shadow-2xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]",
                              isActionsOpen
                                ? "bg-slate-900 text-white border-slate-900 dark:bg-[#4F6DF5] dark:text-white dark:border-[#4F6DF5]"
                                : "bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 dark:border-indigo-400/30 hover:text-white hover:bg-slate-900 hover:border-slate-900 dark:hover:bg-[#4F6DF5] dark:hover:text-white dark:hover:border-[#4F6DF5] focus-visible:bg-slate-900 focus-visible:text-white dark:focus-visible:bg-[#4F6DF5]"
                            )}
                          >
                            <SlidersHorizontal className="size-3.5" />
                          </button>
                          {!isActionsOpen && (
                            <span className="absolute -top-7 hidden group-hover/tip:block text-[10px] font-medium bg-slate-900 text-white px-1.5 py-0.5 rounded shadow pointer-events-none whitespace-nowrap z-50">
                              Actions
                            </span>
                          )}
                        </div>

                        {/* Controlled Popup Menu */}
                        {isActionsOpen && (
                          <div className="absolute right-0 top-full pt-1.5 z-50" role="menu">
                            <div className="min-w-[170px] w-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1">
                              {/* Trial Row */}
                              {canTrial && (
                                <div className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs">
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">Trial</span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isImpersonating}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenActionsLeadId(null);
                                        setAddTrialModalLead(lead);
                                      }}
                                      title={isImpersonating ? "Read-only View As mode" : "Add Free Trial"}
                                      className="p-1 rounded-md hover:bg-[#4F6DF5] hover:text-white dark:hover:bg-[#4F6DF5] dark:hover:text-white focus-visible:outline-none focus-visible:bg-[#4F6DF5] focus-visible:text-white text-[#4F6DF5] dark:text-[#60A5FA] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      <Plus className="size-3.5 stroke-[2.5]" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenActionsLeadId(null);
                                        setViewTrialModalLead(lead);
                                      }}
                                      title="View Previous Trials"
                                      className="p-1 rounded-md hover:bg-blue-700 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white focus-visible:outline-none focus-visible:bg-blue-700 focus-visible:text-white text-blue-600 dark:text-blue-400 transition-colors cursor-pointer"
                                    >
                                      <Eye className="size-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Payment Row */}
                              {canPayment && (
                                <div className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs">
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">Payment</span>
                                  <div className="flex items-center gap-1">
                                    {canAddPayment && (
                                      <button
                                        type="button"
                                        disabled={isImpersonating}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenActionsLeadId(null);
                                          setAddPaymentModalLead(lead);
                                        }}
                                        title={isImpersonating ? "Read-only View As mode" : "Add Payment"}
                                        className="p-1 rounded-md hover:bg-emerald-700 hover:text-white dark:hover:bg-emerald-600 dark:hover:text-white focus-visible:outline-none focus-visible:bg-emerald-700 focus-visible:text-white text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        <Plus className="size-3.5 stroke-[2.5]" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenActionsLeadId(null);
                                        setViewPaymentModalLead(lead);
                                      }}
                                      title="View Previous Payments"
                                      className="p-1 rounded-md hover:bg-blue-700 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white focus-visible:outline-none focus-visible:bg-blue-700 focus-visible:text-white text-blue-600 dark:text-blue-400 transition-colors cursor-pointer"
                                    >
                                      <Eye className="size-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Invoice Row */}
                              {canInvoice && (
                                <div className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs">
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">Invoice</span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenActionsLeadId(null);
                                        setViewInvoiceModalLead(lead);
                                      }}
                                      title="View Invoices"
                                      className="p-1 rounded-md hover:bg-blue-700 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white focus-visible:outline-none focus-visible:bg-blue-700 focus-visible:text-white text-blue-600 dark:text-blue-400 transition-colors cursor-pointer"
                                    >
                                      <Eye className="size-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 4. Edit Lead Details Drawer */}
                      <button
                        type="button"
                        disabled={isImpersonating}
                        onClick={() => setEditDrawerLeadId(lead.id)}
                        title={isImpersonating ? "Read-only View As mode" : "Edit Lead Details"}
                        className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-amber-500/12 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 dark:border-amber-400/30 hover:text-white hover:bg-amber-600 hover:border-amber-600 dark:hover:bg-amber-600 dark:hover:text-white dark:hover:border-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:bg-amber-600 focus-visible:text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Pencil className="size-3.5" />
                      </button>

                      {/* 5. View Details Modal */}
                      <button
                        type="button"
                        onClick={() => setDetailsModalLead(lead)}
                        title="View Full Lead Details"
                        className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-[#4F6DF5]/12 dark:bg-[#4F6DF5]/20 text-[#3B5BDB] dark:text-[#93C5FD] border border-[#4F6DF5]/30 dark:border-[#60A5FA]/30 hover:text-white hover:bg-slate-900 hover:border-slate-900 dark:hover:bg-[#4F6DF5] dark:hover:text-white dark:hover:border-[#4F6DF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] focus-visible:bg-slate-900 focus-visible:text-white dark:focus-visible:bg-[#4F6DF5] shadow-2xs transition-all cursor-pointer"
                      >
                        <Eye className="size-3.5" />
                      </button>

                      {/* 6. Others: Dispose/Restore, Timeline, WhatsApp */}
                      {canUpdateLead && (lead.status === "DISPOSED" ? (
                        <button
                          type="button"
                          disabled={isImpersonating || isRestoringId === lead.id}
                          onClick={() => handleRestoreLead(lead, "READ")}
                          title={isImpersonating ? "Read-only View As mode" : "Restore Lead to Active Pipeline (Read)"}
                          className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 dark:border-emerald-400/35 hover:text-white hover:bg-emerald-700 hover:border-emerald-700 dark:hover:bg-emerald-600 dark:hover:text-white dark:hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:bg-emerald-700 focus-visible:text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isRestoringId === lead.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="size-3.5" />
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isImpersonating || isDisposingId === lead.id}
                          onClick={() => {
                            setDisposeReason("");
                            setConfirmDisposeLead(lead);
                          }}
                          title={isImpersonating ? "Read-only View As mode" : "Dispose Lead"}
                          className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center transition-all cursor-pointer shadow-2xs bg-rose-500/12 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 dark:border-rose-400/30 hover:text-white hover:bg-rose-700 hover:border-rose-700 dark:hover:bg-rose-600 dark:hover:text-white dark:hover:border-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:bg-rose-700 focus-visible:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <CircleOff className="size-3.5" />
                        </button>
                      ))}

                      {canShowTimeline && (
                        <button
                          type="button"
                          onClick={() => setTimelineModalLead(lead)}
                          title="View Activity History"
                          className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-sky-500/12 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30 dark:border-sky-400/30 hover:text-white hover:bg-slate-900 hover:border-slate-900 dark:hover:bg-[#4F6DF5] dark:hover:text-white dark:hover:border-[#4F6DF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] focus-visible:bg-slate-900 focus-visible:text-white dark:focus-visible:bg-[#4F6DF5] shadow-2xs transition-all cursor-pointer"
                        >
                          <Clock className="size-3.5" />
                        </button>
                      )}

                      {!hideMobile && (
                        <a
                          href={`https://wa.me/91${lead.mobile.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Chat on WhatsApp"
                          className="size-6 sm:size-7 shrink-0 rounded-lg flex items-center justify-center bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 dark:border-emerald-400/30 hover:text-white hover:bg-emerald-700 hover:border-emerald-700 dark:hover:bg-emerald-600 dark:hover:text-white dark:hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:bg-emerald-700 focus-visible:text-white shadow-2xs transition-all cursor-pointer"
                        >
                          <MessageCircle className="size-3.5" />
                        </a>
                      )}
                    </div>

                    {/* Last Updated Timestamp */}
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <Clock className="size-3 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>Last Update: {formatDate(lead.updatedAt)}</span>
                    </div>

                    {/* Status badges */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge tone="info">
                        @{lead.status || "Lead"}
                      </Badge>
                      {isClient && (
                        <Badge tone="ok">
                          Service Active
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        ) : (
          <EmptyState
            icon="Search"
            title="No leads found"
            description="No assigned prospective records match the current status filter or search parameters."
            actionLabel={searchQuery ? "Clear Search" : undefined}
            actionIcon="X"
            onAction={searchQuery ? handleClearSearch : undefined}
          />
        )}
      </div>

      {/* 5. PAGINATION FOOTER */}
      {totalPages > 1 && (
        <Card className="flex items-center justify-between p-3 rounded-2xl shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Page <span className="font-semibold text-slate-800 dark:text-slate-200">{currentPage}</span> of{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">{totalPages}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="sec"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 h-8 w-8 rounded-xl inline-flex items-center justify-center"
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="sec"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 h-8 w-8 rounded-xl inline-flex items-center justify-center"
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* MODALS & DRAWERS */}
      {/* 1. View Details Modal */}
      <EmployeeLeadDetailsModal
        lead={detailsModalLead}
        isOpen={Boolean(detailsModalLead)}
        onClose={() => setDetailsModalLead(null)}
      />

      {/* 2. Scoped Lead Edit Drawer */}
      <EmployeeLeadDrawer
        leadId={editDrawerLeadId}
        isOpen={Boolean(editDrawerLeadId)}
        onClose={() => setEditDrawerLeadId(null)}
        onLeadUpdated={handleRefreshLeads}
        leadIds={filteredLeads.map((l) => l.id)}
        onNavigateLead={(newId) => setEditDrawerLeadId(newId)}
        onOpenCallModal={(lead) => setCallUpdateModalLead(lead)}
        onOpenTimelineModal={(lead) => setTimelineModalLead(lead)}
        onOpenAddTrialModal={(lead) => setAddTrialModalLead(lead)}
        onOpenViewTrialModal={(lead) => setViewTrialModalLead(lead)}
        onOpenAddPaymentModal={(lead) => setAddPaymentModalLead(lead)}
        onOpenViewPaymentModal={(lead) => setViewPaymentModalLead(lead)}
        onOpenViewInvoiceModal={(lead) => setViewInvoiceModalLead(lead)}
      />

      {/* 3. Call Update / Disposition Modal */}
      <EmployeeCallUpdateModal
        lead={callUpdateModalLead}
        isOpen={Boolean(callUpdateModalLead)}
        onClose={() => setCallUpdateModalLead(null)}
        onSuccess={(updated) => {
          if (updated) {
            setLeads((prev) =>
              prev.map((l) =>
                l.id === updated.leadId ? { ...l, leadResponse: updated.leadResponse } : l
              )
            );
          }
          handleRefreshLeads();
        }}
      />

      {/* 4. Timeline Modal */}
      <EmployeeLeadTimelineModal
        lead={timelineModalLead}
        isOpen={Boolean(timelineModalLead)}
        onClose={() => setTimelineModalLead(null)}
      />

      {/* 5. Fetch Modal */}
      <EmployeeFetchModal
        isOpen={isFetchModalOpen}
        onClose={() => setIsFetchModalOpen(false)}
        onLeadFetched={handleRefreshLeads}
      />

      {/* 5b. Lead Count Modal */}
      <LeadCountModal
        isOpen={isCountModalOpen}
        onClose={() => setIsCountModalOpen(false)}
        mode="employee"
        fetchCountsAction={getEmployeeLeadCountsSummaryAction}
        onSelectStageOrResponse={(sel) => {
          setModalSelectedStages([]);
          setModalSelectedResponses([]);
          if (sel.type === "stage") {
            handleTabChange(sel.value);
          } else {
            handleTabChange("ALL");
            setSearchQuery(sel.value);
          }
        }}
        onApplyFilters={handleApplyCountModalFilters}
        onResetFilters={handleResetCountModalFilters}
      />

      {/* 5c. Add Free Trial Modal */}
      <AddFreeTrialModal
        isOpen={Boolean(addTrialModalLead)}
        onClose={() => setAddTrialModalLead(null)}
        lead={addTrialModalLead}
        onSuccess={handleRefreshLeads}
      />

      {/* 5d. View Trial Modal */}
      <ViewTrialModal
        isOpen={Boolean(viewTrialModalLead)}
        onClose={() => setViewTrialModalLead(null)}
        lead={viewTrialModalLead}
      />

      {/* 5e. Add Payment Modal */}
      <AddPaymentModal
        isOpen={Boolean(addPaymentModalLead)}
        onClose={() => setAddPaymentModalLead(null)}
        lead={addPaymentModalLead}
        onSuccess={handleRefreshLeads}
      />

      {/* 5f. View Payment Modal */}
      <ViewPaymentModal
        isOpen={Boolean(viewPaymentModalLead)}
        onClose={() => setViewPaymentModalLead(null)}
        lead={viewPaymentModalLead}
      />

      {/* 5g. View Lead Invoices Modal */}
      <ViewLeadInvoicesModal
        isOpen={Boolean(viewInvoiceModalLead)}
        onClose={() => setViewInvoiceModalLead(null)}
        lead={viewInvoiceModalLead}
      />

      {/* 6. Confirm Dispose Dialog */}
      <ConfirmDialog
        open={Boolean(confirmDisposeLead)}
        onClose={() => setConfirmDisposeLead(null)}
        onConfirm={() => confirmDisposeLead && handleDisposeLead(confirmDisposeLead)}
        title="Mark Lead as Disposed"
        description={
          confirmDisposeLead
            ? `Are you sure you want to dispose "${confirmDisposeLead.name}" (${confirmDisposeLead.mobile})? You can restore it later from the Disposed tab.`
            : undefined
        }
        confirmText="Dispose Lead"
        cancelText="Cancel"
        tone="danger"
        loading={Boolean(isDisposingId)}
      >
        <div className="pt-2">
          <Input
            type="text"
            placeholder="Reason (e.g. wrong number, invalid contact)..."
            value={disposeReason}
            onChange={(e) => setDisposeReason(e.target.value)}
            className="w-full text-xs"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
