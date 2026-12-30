"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Target,
  IndianRupee,
  Bell,
  Calendar,
  Layers,
  Clock,
  Phone,
  CreditCard,
  History,
  FileText,
  UserCheck,
  ArrowRight,
  Maximize2,
  Minimize2,
  Megaphone,
  Award,
  BarChart3,
  RotateCcw,
  ChevronDown,
  Menu,
  Trophy,
} from "lucide-react";
import { Card } from "@/src/components/ui/Card";
import { Badge } from "@/src/components/ui/Badge";
import { Select } from "@/src/components/ui/Select";
import { Tabs } from "@/src/components/ui/Tabs";
import { TargetProgress } from "@/src/components/ui/TargetProgress";
import { LeaderboardCard } from "@/src/features/dashboard/leaderboard-card";
import { AnnouncementsFeed } from "@/src/features/dashboard/announcements-feed";
import type { EmployeeOverviewStep1Data } from "./overview-types";

interface EmployeeOverviewClientProps {
  initialData: EmployeeOverviewStep1Data;
}

const subscribeNoop = () => () => { };

function getIstGreetingAndDate() {
  const now = new Date();
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(now);
  const hour = Number.parseInt(hourStr, 10);
  let greeting = "Welcome back";
  if (hour >= 5 && hour < 12) greeting = "Good morning";
  else if (hour >= 12 && hour < 17) greeting = "Good afternoon";
  else if (hour >= 17 && hour < 21) greeting = "Good evening";

  const dateText = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(now);

  return { greeting, dateText };
}

function formatShortDate(label: string): string {
  const cleaned = label.replace(/\s+\d{2,4}$/, "");
  return cleaned || label;
}

function getShortSource(source: string): string {
  if (source.length <= 6) return source;
  if (source === "Fresh Lead") return "Fresh";
  if (source === "Premium Lead") return "Premium";
  if (source === "HNI Lead") return "HNI";
  if (source === "Web Lead") return "Web";
  if (source === "Digital Marketing") return "Digital";
  if (source.toLowerCase() === "campegin") return "Campaign";
  return source.split(" ")[0];
}

const HORIZONTAL_BAR_CATEGORIES = [
  "Unread",
  "Call Back",
  "NPC",
  "Do Not Trade",
  "Not Reachable",
  "Switch Off",
  "Not Intrested",
  "Call Disconnected",
  "Language Issue",
  "Busy",
  "FT",
  "Intrested",
  "Paid",
  "Followup",
  "Trial",
  "Client",
  "Disposed",
  "Unalloted",
] as const;

export function EmployeeOverviewClient({ initialData }: EmployeeOverviewClientProps) {
  const [data] = useState<EmployeeOverviewStep1Data>(initialData);
  const [activeTab, setActiveTab] = useState<"announcements" | "reminders" | "payments" | "events">("announcements");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isClientMounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const { greeting: istGreeting, dateText: istDateText } = isClientMounted
    ? getIstGreetingAndDate()
    : { greeting: "Welcome back", dateText: "" };

  // Hover states for tooltips across the 4 analytical charts
  const [hoveredFollowupKey, setHoveredFollowupKey] = useState<string | null>(null);
  const [hoveredFetchSource, setHoveredFetchSource] = useState<string | null>(null);
  const [hoveredPaymentKey, setHoveredPaymentKey] = useState<string | null>(null);
  const [hoveredCallingKey, setHoveredCallingKey] = useState<string | null>(null);

  // Step 3: Tabbed Reports Filter & Tab States
  const [activeReportTab, setActiveReportTab] = useState<
    "leadReport" | "leadRecord" | "performance" | "monthlySales"
  >("leadReport");
  const [reportSourceFilter, setReportSourceFilter] = useState<string>("ALL");
  const [reportStartDate, setReportStartDate] = useState<string>("");
  const [reportEndDate, setReportEndDate] = useState<string>("");
  const [hoveredLeadBarLabel, setHoveredLeadBarLabel] = useState<string | null>(null);
  const [showSalesMenu, setShowSalesMenu] = useState(false);
  const [hoveredMonthlyBarKey, setHoveredMonthlyBarKey] = useState<string | null>(null);

  const isReportFilterActive =
    reportSourceFilter !== "ALL" || reportStartDate !== "" || reportEndDate !== "";

  const handleResetReportFilters = () => {
    setReportSourceFilter("ALL");
    setReportStartDate("");
    setReportEndDate("");
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => { });
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => { });
    }
  };

  const {
    employeeName,
    teamName,
    departmentName,
    target,
    payment,
    clients,
    callbacks,
    followups,
    todayActivity,
    leadStatusStrip,
    remindersTab,
    charts,
    tabbedReports,
  } = data;

  // Format currency in Indian format (₹)
  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Safe percentage helper for SVG Donut visual
  const calculateCircleDash = (value: number, total: number, circumference: number) => {
    if (total <= 0 || value <= 0) return `0 ${circumference}`;
    const pct = Math.min(1, value / total);
    const strokeDash = pct * circumference;
    return `${strokeDash} ${circumference - strokeDash}`;
  };

  const totalTabReminders = remindersTab.leadReminders.length;
  const totalTabPayments = remindersTab.recentPayments.length;
  const totalTabEvents = remindersTab.recentEvents.length;
  const hasNotice = Boolean(remindersTab.announcementBanner);
  const totalTabAnnouncements = remindersTab.targetAchievements.length + (hasNotice ? 1 : 0);

  // Target Pacing calculation (Current achievement vs expected progress based on days elapsed)
  const targetPacing = useMemo(() => {
    const now = new Date();
    const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysElapsed = Math.max(1, totalDaysInMonth - target.daysLeftInMonth);
    const expectedPercent = Math.round((daysElapsed / totalDaysInMonth) * 100);
    const diff = target.achievementPercent - expectedPercent;

    if (target.achievementPercent >= 100) {
      return { label: "Target Met", tone: "ok" as const, text: "Goal accomplished" };
    }
    if (diff >= 5) {
      return { label: "Ahead of Pace", tone: "ok" as const, text: `+${diff}% vs month pacing` };
    }
    if (diff >= -10) {
      return { label: "On Track", tone: "info" as const, text: "Meeting month trajectory" };
    }
    return { label: "Behind Pace", tone: "warn" as const, text: `${Math.abs(diff)}% behind pacing` };
  }, [target.achievementPercent, target.daysLeftInMonth]);

  // Dynamic Chart Axis Scaling
  const maxFollowupVal = useMemo(() => {
    if (!charts.followupPoints || charts.followupPoints.length === 0) return 4;
    const max = Math.max(...charts.followupPoints.map((p) => p.count));
    return max <= 3 ? 4 : max % 2 === 0 ? max + 2 : max + 1;
  }, [charts.followupPoints]);

  const maxFetchVal = useMemo(() => {
    if (!charts.fetchPoints || charts.fetchPoints.length === 0) return 1200;
    const max = Math.max(
      ...charts.fetchPoints.map((p) => Math.max(p.fetchLimit, p.todayFetched, p.totalFetched))
    );
    if (max <= 300) return 300;
    if (max <= 600) return 600;
    if (max <= 900) return 900;
    if (max <= 1200) return 1200;
    return Math.ceil((max * 1.25) / 100) * 100;
  }, [charts.fetchPoints]);

  const maxPaymentVal = useMemo(() => {
    if (!charts.paymentPoints || charts.paymentPoints.length === 0) return 6000;
    const max = Math.max(...charts.paymentPoints.map((p) => p.amount));
    if (max <= 6000) return 6000;
    return Math.ceil((max * 1.2) / 1000) * 1000;
  }, [charts.paymentPoints]);

  const maxCallingHours = useMemo(() => {
    if (!charts.callingPoints || charts.callingPoints.length === 0) return 5;
    const max = Math.max(...charts.callingPoints.map((p) => p.hours));
    return max <= 4 ? 5 : Math.ceil(max + 1);
  }, [charts.callingPoints]);

  const maxConnectedCalls = useMemo(() => {
    if (!charts.callingPoints || charts.callingPoints.length === 0) return 5;
    const max = Math.max(...charts.callingPoints.map((p) => p.connectedCalls));
    return max <= 4 ? 5 : Math.ceil(max + 1);
  }, [charts.callingPoints]);

  // Step 3: Filtered Leads for Lead Report & Lead Record
  const filteredReportLeads = useMemo(() => {
    return tabbedReports.leads.filter((lead) => {
      if (reportSourceFilter !== "ALL") {
        if (!lead.leadSource || lead.leadSource.toLowerCase() !== reportSourceFilter.toLowerCase()) {
          return false;
        }
      }
      if (reportStartDate) {
        const leadDate = new Date(lead.updatedAt).toISOString().split("T")[0];
        if (leadDate < reportStartDate) return false;
      }
      if (reportEndDate) {
        const leadDate = new Date(lead.updatedAt).toISOString().split("T")[0];
        if (leadDate > reportEndDate) return false;
      }
      return true;
    });
  }, [tabbedReports.leads, reportSourceFilter, reportStartDate, reportEndDate]);

  // Step 3: Horizontal Bar Distribution (18 Categories Matching empDashOverView4.png)
  const horizontalBarData = useMemo(() => {
    const countsMap: Record<string, number> = {};
    for (const cat of HORIZONTAL_BAR_CATEGORIES) {
      countsMap[cat] = 0;
    }

    for (const lead of filteredReportLeads) {
      const rawResp = (lead.leadResponse || "").trim().toLowerCase();
      const rawStatus = (lead.status || "").trim().toUpperCase();

      if (rawResp === "call back" || rawResp === "callback" || rawResp === "call_back" || rawResp === "cb") {
        countsMap["Call Back"] += 1;
      } else if (rawResp === "npc") {
        countsMap["NPC"] += 1;
      } else if (rawResp === "do not trade" || rawResp === "dnt") {
        countsMap["Do Not Trade"] += 1;
      } else if (rawResp === "not reachable" || rawResp === "not rechable" || rawResp === "unreachable") {
        countsMap["Not Reachable"] += 1;
      } else if (rawResp === "switch off" || rawResp === "switched off") {
        countsMap["Switch Off"] += 1;
      } else if (rawResp === "not interested" || rawResp === "not intrested" || rawResp === "ni") {
        countsMap["Not Intrested"] += 1;
      } else if (rawResp === "call disconnect" || rawResp === "call disconnected" || rawResp === "disconnected") {
        countsMap["Call Disconnected"] += 1;
      } else if (rawResp === "language issue") {
        countsMap["Language Issue"] += 1;
      } else if (rawResp === "busy") {
        countsMap["Busy"] += 1;
      } else if (rawResp === "ft" || rawResp === "free trial") {
        countsMap["FT"] += 1;
      } else if (rawResp === "interested" || rawResp === "intrested") {
        countsMap["Intrested"] += 1;
      } else if (rawResp === "paid" || rawResp === "payment") {
        countsMap["Paid"] += 1;
      } else if (rawStatus === "UNREAD" || rawStatus === "UNFOLLOWED") {
        countsMap["Unread"] += 1;
      } else if (rawStatus === "FOLLOW_UP" || rawStatus === "FOLLOWUPS") {
        countsMap["Followup"] += 1;
      } else if (rawStatus === "TRIAL" || rawStatus === "TRIALS") {
        countsMap["Trial"] += 1;
      } else if (rawStatus === "CLIENT" || rawStatus === "CLIENTS") {
        countsMap["Client"] += 1;
      } else if (rawStatus === "DISPOSED") {
        countsMap["Disposed"] += 1;
      } else if (rawStatus === "UNALLOTED") {
        countsMap["Unalloted"] += 1;
      } else {
        countsMap["Unread"] += 1;
      }
    }

    return HORIZONTAL_BAR_CATEGORIES.map((cat) => ({
      label: cat,
      count: countsMap[cat],
    }));
  }, [filteredReportLeads]);

  const maxHorizontalCount = useMemo(() => {
    if (horizontalBarData.length === 0) return 120;
    const max = Math.max(...horizontalBarData.map((d) => d.count));
    if (max <= 30) return 30;
    if (max <= 60) return 60;
    if (max <= 90) return 90;
    if (max <= 120) return 120;
    return Math.ceil((max * 1.2) / 30) * 30;
  }, [horizontalBarData]);

  // Step 3: Monthly Sales Report Chart Aggregation (Matches MonthlySalesRepotEmploye.png)
  const monthlySalesBars = useMemo(() => {
    const salesByMonthMap = new Map<string, number>();
    for (const s of tabbedReports.sales) {
      const d = new Date(s.paymentDate);
      if (isNaN(d.getTime())) continue;
      const monthShort = d.toLocaleDateString("en-US", { month: "short" });
      const yearShort = d.toLocaleDateString("en-US", { year: "2-digit" });
      const key = `${monthShort}${yearShort}`;
      salesByMonthMap.set(key, (salesByMonthMap.get(key) || 0) + s.amount);
    }

    const now = new Date();
    const result: Array<{ key: string; label: string; amount: number }> = [];

    // Rolling 5 months window ending on current month (e.g. Aug25, Sep25, Oct25, Nov25, Nov26)
    for (let i = 4; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthShort = d.toLocaleDateString("en-US", { month: "short" });
      const yearShort = d.toLocaleDateString("en-US", { year: "2-digit" });
      const key = `${monthShort}${yearShort}`;
      const amount = salesByMonthMap.get(key) || (i === 0 ? target.achievedAmount : 0);
      result.push({
        key,
        label: key,
        amount,
      });
    }

    // Also include any months from tabbedReports.sales not already present
    for (const [key, amount] of salesByMonthMap.entries()) {
      if (!result.some((r) => r.key === key)) {
        result.push({ key, label: key, amount });
      }
    }

    return result;
  }, [tabbedReports.sales, target.achievedAmount]);

  const maxMonthlySalesVal = useMemo(() => {
    const amounts = monthlySalesBars.map((b) => b.amount);
    const maxVal = Math.max(...amounts, target.targetAmount || 0, target.achievedAmount || 0);
    if (maxVal <= 0) return 350000;
    const step = Math.ceil(maxVal / 5 / 10000) * 10000 || 70000;
    return step * 5;
  }, [monthlySalesBars, target.targetAmount, target.achievedAmount]);

  const handleDownloadSalesCSV = () => {
    if (!tabbedReports.sales.length) return;
    const headers = ["Client Name", "Mobile", "Amount", "Mode", "Invoice", "Payment Date"];
    const rows = tabbedReports.sales.map((s) => [
      `"${s.leadName.replace(/"/g, '""')}"`,
      `"${s.leadMobile}"`,
      s.amount,
      `"${s.modeName || "Standard"}"`,
      `"${s.invoiceNumber || s.serialNo || ""}"`,
      `"${new Date(s.paymentDate).toLocaleDateString("en-IN")}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `monthly-sales-report-${employeeName.replace(/\s+/g, "-")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadChart = (type: "SVG" | "PNG") => {
    const width = 800;
    const height = 400;
    const paddingLeft = 100;
    const paddingBottom = 60;
    const paddingTop = 40;
    const plotWidth = width - paddingLeft - 40;
    const plotHeight = height - paddingBottom - paddingTop;
    const barWidth = Math.min(80, plotWidth / (monthlySalesBars.length || 1) - 20);

    const svgLines = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="background-color: #0f172a; font-family: sans-serif;">`,
      `<text x="${paddingLeft}" y="30" fill="#ffffff" font-size="16" font-weight="bold">Monthly Sales Report - ${employeeName}</text>`,
    ];

    for (let i = 0; i <= 5; i++) {
      const y = paddingTop + (plotHeight / 5) * i;
      const val = Math.round(maxMonthlySalesVal * (1 - i / 5));
      svgLines.push(`<line x1="${paddingLeft}" y1="${y}" x2="${width - 40}" y2="${y}" stroke="#334155" stroke-width="1" />`);
      svgLines.push(`<text x="${paddingLeft - 15}" y="${y + 4}" fill="#94a3b8" font-size="12" text-anchor="end">${val}</text>`);
    }

    monthlySalesBars.forEach((bar, idx) => {
      const x = paddingLeft + (plotWidth / monthlySalesBars.length) * idx + (plotWidth / monthlySalesBars.length - barWidth) / 2;
      const barH = maxMonthlySalesVal > 0 ? (bar.amount / maxMonthlySalesVal) * plotHeight : 0;
      const y = paddingTop + plotHeight - barH;
      svgLines.push(`<rect x="${x}" y="${y}" width="${barWidth}" height="${barH}" rx="6" fill="#4F6DF5" />`);
      svgLines.push(`<text x="${x + barWidth / 2}" y="${height - 25}" fill="#94a3b8" font-size="12" text-anchor="middle">${bar.label}</text>`);
    });

    svgLines.push("</svg>");
    const svgString = svgLines.join("\n");

    if (type === "SVG") {
      const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `monthly-sales-chart-${employeeName.replace(/\s+/g, "-")}.svg`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      const img = new Image();
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((blob) => {
            if (blob) {
              const pngUrl = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = pngUrl;
              link.setAttribute("download", `monthly-sales-chart-${employeeName.replace(/\s+/g, "-")}.png`);
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(pngUrl);
            }
          });
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full min-w-0">
      {/* 1. Compact Dynamic Greeting Header */}
      <Card className="px-5 py-4 sm:px-6 relative overflow-hidden text-slate-900 dark:text-white border border-slate-200/80 dark:border-white/[0.08] shadow-sm min-w-0 glass">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {istGreeting}, {employeeName}
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                <UserCheck className="size-3" />
                <span>Employee</span>
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Employee Dashboard
            </p>
          </div>

          {istDateText && (
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              {istDateText}
            </div>
          )}
        </div>
      </Card>

      {/* 2. Top Overview: Target vs Achieved Milestone Card (7 cols) + Reminders Panel (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch gap-5 sm:gap-6 min-w-0">
        {/* Monthly Target Milestone Card (Matches empDashOverView1.jpg) */}
        <Link
          href="/employee/payments"
          className="lg:col-span-7 flex flex-col h-full group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="h-full p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all min-w-0 glass hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/25 flex items-center justify-center shrink-0 shadow-xs" aria-hidden="true">
                  <Target className="size-5 text-[#4F6DF5] dark:text-[#60A5FA]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                    Monthly Target Milestone
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Personal target vs verified approved payment collections
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                <Badge tone={target.achievementPercent >= 100 ? "ok" : "info"}>
                  {target.achievementPercent}%
                </Badge>
                <Badge tone={targetPacing.tone} dot>
                  {targetPacing.label}
                </Badge>
                <span className="text-amber-500 dark:text-amber-400 font-semibold text-xs flex items-center gap-1.5">
                  <Clock className="size-3.5" />
                  <span>
                    {target.daysLeftInMonth} Day{target.daysLeftInMonth === 1 ? "" : "s"} Left
                  </span>
                </span>
              </div>
            </div>

            {/* Progress Bar & Amounts */}
            <div className="space-y-3 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-[#4F6DF5] shrink-0" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
                      Achieved
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-baseline gap-1 mt-0.5 truncate">
                    <span className="text-slate-600 dark:text-slate-400 text-lg font-bold">₹</span>
                    <span>{formatINR(target.achievedAmount)}</span>
                  </div>
                </div>
                <div className="text-right min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Target
                  </span>
                  <div className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-slate-300 tracking-tight flex items-baseline justify-end gap-1 mt-0.5 truncate">
                    <span className="text-slate-600 dark:text-slate-400 text-sm font-semibold">₹</span>
                    <span>{formatINR(target.targetAmount)}</span>
                  </div>
                </div>
              </div>

              <TargetProgress
                title="Milestone Completion"
                caption={`${targetPacing.text} • ₹${formatINR(target.achievedAmount)} of ₹${formatINR(target.targetAmount)} goal`}
                percent={target.achievementPercent}
                className="mt-2 bg-white/40 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06]"
              />
            </div>
          </Card>
        </Link>

        {/* Reminders & Notifications Strip Panel (5 cols - Matches empDashOverView1.jpg) */}
        <div className="lg:col-span-5 min-w-0 flex flex-col h-full">
          <Card className="p-0 overflow-hidden flex flex-col h-[260px] lg:h-0 lg:min-h-full">
            {/* Top Strip Navigation Header */}
            <div className="px-2.5 py-2 bg-slate-100/70 dark:bg-white/[0.03] border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto pr-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {/* Announcements Tab (merges Notice + Floor Target Achievements) */}
                <button
                  type="button"
                  onClick={() => setActiveTab("announcements")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${activeTab === "announcements"
                    ? "bg-[#4F6DF5] text-white shadow-sm shadow-[#4F6DF5]/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
                    }`}
                >
                  <Trophy className="size-3.5 shrink-0" />
                  <span>Announcements</span>
                  <span
                    className={`px-1.5 py-0 rounded-full text-[11px] leading-4 font-bold ${activeTab === "announcements"
                      ? "bg-white/20 text-white"
                      : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                      }`}
                  >
                    {totalTabAnnouncements}
                  </span>
                </button>

                {/* Payments Tab */}
                <button
                  type="button"
                  onClick={() => setActiveTab("payments")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${activeTab === "payments"
                    ? "bg-[#4F6DF5] text-white shadow-sm shadow-[#4F6DF5]/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
                    }`}
                >
                  <CreditCard className="size-3.5 shrink-0" />
                  <span>Payments</span>
                  <span
                    className={`px-1.5 py-0 rounded-full text-[11px] leading-4 font-bold ${activeTab === "payments"
                      ? "bg-white/20 text-white"
                      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      }`}
                  >
                    {totalTabPayments}
                  </span>
                </button>

                {/* Lead Reminder Tab */}
                <button
                  type="button"
                  onClick={() => setActiveTab("reminders")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${activeTab === "reminders"
                    ? "bg-[#4F6DF5] text-white shadow-sm shadow-[#4F6DF5]/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
                    }`}
                >
                  <Bell className="size-3.5 shrink-0" />
                  <span>Lead Reminder</span>
                  <span
                    className={`px-1.5 py-0 rounded-full text-[11px] leading-4 font-bold ${activeTab === "reminders"
                      ? "bg-white/20 text-white"
                      : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                      }`}
                  >
                    {totalTabReminders}
                  </span>
                </button>

                {/* Event Tab */}
                <button
                  type="button"
                  onClick={() => setActiveTab("events")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${activeTab === "events"
                    ? "bg-[#4F6DF5] text-white shadow-sm shadow-[#4F6DF5]/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
                    }`}
                >
                  <History className="size-3.5 shrink-0" />
                  <span>Event</span>
                  <span
                    className={`px-1.5 py-0 rounded-full text-[11px] leading-4 font-bold ${activeTab === "events"
                      ? "bg-white/20 text-white"
                      : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                      }`}
                  >
                    {totalTabEvents}
                  </span>
                </button>
              </div>

              {/* Fullscreen Toggle Button */}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
              </button>
            </div>

            {/* Strip Content Feed */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 divide-y divide-slate-150 dark:divide-white/[0.05]">
              {/* TAB 0: Announcements (Pinned Company Notice + Floor Target Achievements) */}
              {activeTab === "announcements" && (
                <AnnouncementsFeed
                  items={remindersTab.targetAchievements}
                  announcementBanner={remindersTab.announcementBanner}
                  formatINR={formatINR}
                />
              )}

              {/* TAB 1: Lead Reminders (Strictly own callbacks) */}
              {activeTab === "reminders" && (
                <>
                  {remindersTab.leadReminders.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-1">
                      <Bell className="size-6 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium">No pending personal reminders</p>
                      <span className="text-[11px] text-slate-500">
                        Your scheduled lead callbacks will appear here.
                      </span>
                    </div>
                  ) : (
                    remindersTab.leadReminders.map((reminder) => (
                      <div
                        key={reminder.id}
                        className="py-2 flex items-center justify-between gap-3 group hover:bg-slate-50/50 dark:hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA]">
                              {reminder.name}
                            </span>
                            {reminder.leadResponse && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20">
                                {reminder.leadResponse}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            <span className="flex items-center gap-1">
                              <Phone className="size-2.5" />
                              {reminder.mobile}
                            </span>
                            {reminder.leadSource && (
                              <span>• {reminder.leadSource}</span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 block">
                            {new Date(reminder.callbackDate).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              timeZone: "Asia/Kolkata",
                            })}
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 font-mono">
                            {new Date(reminder.callbackDate).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                              timeZone: "Asia/Kolkata",
                            })}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {/* TAB 2: Payments (Strictly own approved payments) */}
              {activeTab === "payments" && (
                <>
                  {remindersTab.recentPayments.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-1">
                      <CreditCard className="size-6 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium">No approved collections recorded yet</p>
                      <span className="text-[11px] text-slate-500">
                        Approved client payments for your leads will appear here.
                      </span>
                    </div>
                  ) : (
                    remindersTab.recentPayments.map((p) => (
                      <div
                        key={p.id}
                        className="py-2 flex items-center justify-between gap-3 group px-2 rounded-xl"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {p.leadName}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                            {p.modeName || "Standard Mode"} {p.paymentType ? `• ${p.paymentType}` : ""}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                            +₹{formatINR(p.amount)}
                          </div>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 font-mono">
                            {new Date(p.paymentDate).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              timeZone: "Asia/Kolkata",
                            })}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {/* TAB 3: Events (Strictly own activity logs) */}
              {activeTab === "events" && (
                <>
                  {remindersTab.recentEvents.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-1">
                      <History className="size-6 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium">No personal activity events recorded</p>
                    </div>
                  ) : (
                    remindersTab.recentEvents.map((evt) => (
                      <div
                        key={evt.id}
                        className="py-2 flex items-start justify-between gap-3 px-2 rounded-xl text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate text-[11px]">
                            {evt.action.replace(/_/g, " ")}
                          </span>
                          {evt.details && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {evt.details}
                            </p>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-600 dark:text-slate-400 font-mono shrink-0">
                          {new Date(evt.createdAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: true,
                            timeZone: "Asia/Kolkata",
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* 3. 2x2 Metric Cards Grid (Matches empDashOverView1.jpg exactly) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 min-w-0">
        {/* Card 1: Payment (Days ago vs Today) */}
        <Link
          href="/employee/payments"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0 glass hover:shadow-lg hover:shadow-emerald-500/5">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Payment
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform" aria-hidden="true">
                  <IndianRupee className="size-4.5" />
                </div>
              </div>

              <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                ₹{formatINR(payment.totalApprovedAmount)}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium">
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  {payment.lastPaymentDaysAgo !== null
                    ? `${payment.lastPaymentDaysAgo} Days ago`
                    : "No past payment"}:{" "}
                  <span className="font-bold text-slate-700 dark:text-slate-200">₹{formatINR(payment.lastPaymentAmount)}</span>
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 truncate">
                  Today: <span className="font-bold">₹{formatINR(payment.todayApprovedAmount)}</span>
                </span>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5 text-xs flex-wrap">
              <span className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                My Collections
              </span>
              <Badge tone="ok" className="shrink-0">
                {payment.totalApprovedCount} approved
              </Badge>
            </div>
          </Card>
        </Link>

        {/* Card 2: Clients (New, Active, Expired + Donut) */}
        <Link
          href="/employee/leads?status=CLIENT"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0 glass hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Clients
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform" aria-hidden="true">
                  <UserCheck className="size-4.5" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-3 min-w-0">
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                      {clients.newThisMonth}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                      New
                    </span>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] tracking-tight truncate">
                      {clients.activeClients}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                      Active
                    </span>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-slate-400 dark:text-slate-500 tracking-tight truncate">
                      {clients.expiredClients}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                      Expired
                    </span>
                  </div>
                </div>

                {/* SVG Donut Ring */}
                <div className="relative size-12 shrink-0">
                  <svg className="size-full -rotate-90" viewBox="0 0 36 36">
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      className="stroke-[#4F6DF5] transition-all duration-500"
                      strokeWidth="3.5"
                      strokeDasharray={calculateCircleDash(
                        clients.activeClients,
                        clients.totalClients || 1,
                        97.4
                      )}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-700 dark:text-slate-200">
                    {Math.round(((clients.activeClients || 0) / (clients.totalClients || 1)) * 100)}%
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span className="text-[11px] truncate">Active Ratio</span>
              <Badge tone="info" className="shrink-0">
                {clients.totalClients} Total
              </Badge>
            </div>
          </Card>
        </Link>

        {/* Card 3: Callback (Pending, Today, Upcoming) */}
        <Link
          href="/employee/leads?status=FOLLOW_UP"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0 glass hover:shadow-lg hover:shadow-amber-500/5">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Callback
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform" aria-hidden="true">
                  <Bell className="size-4.5" />
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-xl sm:text-2xl font-black text-rose-500 dark:text-rose-400 tracking-tight truncate">
                    {callbacks.pendingCallbacks}
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                    Pending
                  </span>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-amber-500 dark:text-amber-400 tracking-tight truncate">
                    {callbacks.todayCallbacks}
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                    Today
                  </span>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] tracking-tight truncate">
                    {callbacks.upcomingCallbacks}
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                    Upcoming
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span className="text-[11px] truncate">My Callbacks</span>
              <Badge tone="warn" className="shrink-0">
                {callbacks.totalCallbacks} Total
              </Badge>
            </div>
          </Card>
        </Link>

        {/* Card 4: Followups (New, Pending, Updated + Donut) */}
        <Link
          href="/employee/leads?status=FOLLOW_UP"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0 glass hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Followups
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform" aria-hidden="true">
                  <Calendar className="size-4.5" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-3 min-w-0">
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                      {followups.newFollowups}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                      New
                    </span>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tracking-tight truncate">
                      {followups.pendingFollowups}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                      Pending
                    </span>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
                      {followups.updatedFollowups}
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                      Updated
                    </span>
                  </div>
                </div>

                {/* SVG Donut Ring */}
                <div className="relative size-12 shrink-0">
                  <svg className="size-full -rotate-90" viewBox="0 0 36 36">
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      className="stroke-[#4F6DF5] transition-all duration-500"
                      strokeWidth="3.5"
                      strokeDasharray={calculateCircleDash(
                        followups.pendingFollowups,
                        followups.totalFollowups || 1,
                        97.4
                      )}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-700 dark:text-slate-200">
                    {Math.round(((followups.pendingFollowups || 0) / (followups.totalFollowups || 1)) * 100)}%
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span className="text-[11px] truncate">My Followups</span>
              <Badge tone="info" className="shrink-0">
                {followups.totalFollowups} Total
              </Badge>
            </div>
          </Card>
        </Link>
      </div>

      {/* 4. Operational & Lead Strip: Today Activity & Total Leads (Matches empDashOverView1.jpg) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 min-w-0">
        {/* Today Activity Card */}
        <Link
          href="/employee/leads"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="h-full p-5 sm:p-6 flex flex-col justify-between min-w-0 glass hover:border-primary/40 transition-all hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 flex items-center justify-center shrink-0 shadow-xs" aria-hidden="true">
                <FileText className="size-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                  Today Activity
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Daily operational workflow logs recorded today
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center min-w-0">
              <div className="p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.12] transition-all min-w-0">
                <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                  {todayActivity.allotedToday}
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1.5 block truncate">
                  Alloted
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.12] transition-all min-w-0">
                <div className="text-xl sm:text-2xl font-black text-slate-700 dark:text-slate-200 tracking-tight truncate">
                  {todayActivity.transferredToday}
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1.5 block truncate">
                  Transferred
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.12] transition-all min-w-0">
                <div className="text-xl sm:text-2xl font-black text-cyan-600 dark:text-cyan-400 tracking-tight truncate">
                  {todayActivity.fetchedToday}
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1.5 block truncate">
                  Fetched
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.12] transition-all min-w-0">
                <div className="text-xl sm:text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] tracking-tight truncate">
                  {todayActivity.updatedToday}
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1.5 block truncate">
                  Updated
                </span>
              </div>
            </div>
          </Card>
        </Link>

        {/* Total Leads Card */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0 glass hover:border-[#4F6DF5]/40 transition-all hover:shadow-lg hover:shadow-[#4F6DF5]/5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 flex items-center justify-center shrink-0 shadow-xs" aria-hidden="true">
                <Layers className="size-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                  Total Leads
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Status distribution of your assigned prospective leads
                </p>
              </div>
            </div>
            <Link
              href="/employee/leads"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#4F6DF5] dark:text-[#60A5FA] hover:bg-[#4F6DF5]/10 transition-colors shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2 text-center min-w-0">
            <Link
              href="/employee/leads?status=UNREAD"
              className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-amber-500/50 hover:shadow-xs transition-all block min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tracking-tight truncate">
                {leadStatusStrip.unreadCount}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Unread
              </span>
            </Link>

            <Link
              href="/employee/leads?status=READ"
              className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-blue-500/50 hover:shadow-xs transition-all block min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-200 tracking-tight truncate">
                {leadStatusStrip.readCount}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Read
              </span>
            </Link>

            <Link
              href="/employee/leads?status=FOLLOW_UP"
              className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-[#4F6DF5]/50 hover:shadow-xs transition-all block min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] tracking-tight truncate">
                {leadStatusStrip.followupCount}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Followup
              </span>
            </Link>

            <Link
              href="/employee/leads?status=TRIAL"
              className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-violet-500/50 hover:shadow-xs transition-all block min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-violet-600 dark:text-violet-400 tracking-tight truncate">
                {leadStatusStrip.trialCount}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Trial
              </span>
            </Link>

            <Link
              href="/employee/leads?status=CLIENT"
              className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-emerald-500/50 hover:shadow-xs transition-all block min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
                {leadStatusStrip.clientCount}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Client
              </span>
            </Link>

            <Link
              href="/employee/leads?status=DISPOSED"
              className="p-3 rounded-xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-rose-500/50 hover:shadow-xs transition-all block min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight truncate">
                {leadStatusStrip.disposedCount}
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Disposed
              </span>
            </Link>

            <Link
              href="/employee/leads"
              className="p-3 rounded-xl bg-[#4F6DF5]/10 border border-[#4F6DF5]/25 hover:border-[#4F6DF5]/60 hover:shadow-xs transition-all block col-span-2 sm:col-span-2 xl:col-span-1 min-w-0"
            >
              <div className="text-xl sm:text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] tracking-tight truncate">
                {leadStatusStrip.totalLeadsCount}
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#4F6DF5] dark:text-[#60A5FA] mt-1 block truncate">
                Total
              </span>
            </Link>
          </div>
        </Card>
      </div>

      {/* 5. STEP 2: 4 Analytical Charts (2x2 Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 min-w-0">
        {/* CARD 1: New Followup Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0 glass hover:border-[#4F6DF5]/40 transition-all hover:shadow-lg hover:shadow-[#4F6DF5]/5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  New Followup
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Daily follow-up chronology</span>
              </div>
              <Badge tone="info" dot>
                Follow-ups
              </Badge>
            </div>

            {/* Followup Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              <div className="relative flex-1 min-w-0 flex">
                {/* Y-Axis Column */}
                <div className="w-8 sm:w-10 flex flex-col justify-between text-right pr-2 text-xs text-slate-400 dark:text-slate-500 font-mono select-none shrink-0">
                  <span>{maxFollowupVal}.0</span>
                  <span>{(maxFollowupVal * 0.75).toFixed(1)}</span>
                  <span>{(maxFollowupVal * 0.5).toFixed(1)}</span>
                  <span>{(maxFollowupVal * 0.25).toFixed(1)}</span>
                  <span>0.0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Bars Row */}
                  {charts.followupPoints.length === 0 ? (
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400">
                      <p className="text-xs font-semibold">No follow-up activity logged yet.</p>
                      <span className="text-xs text-slate-500 mt-1">
                        Scheduled callbacks and lead updates will automatically appear here.
                      </span>
                    </div>
                  ) : (
                    <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                      {charts.followupPoints.map((pt) => {
                        const heightPercent = Math.min(100, Math.max(8, (pt.count / maxFollowupVal) * 100));
                        const isHovered = hoveredFollowupKey === pt.key;

                        return (
                          <div
                            key={pt.key}
                            onMouseEnter={() => setHoveredFollowupKey(pt.key)}
                            onMouseLeave={() => setHoveredFollowupKey(null)}
                            className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[48px] h-full justify-end cursor-pointer"
                          >
                            {isHovered && (
                              <div className="absolute -top-11 z-30 px-3 py-1.5 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-white/10 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none backdrop-blur-md">
                                {pt.label}: {pt.count} Followup{pt.count === 1 ? "" : "s"}
                              </div>
                            )}

                            <div
                              className="w-full rounded-t-md bg-[#4F6DF5] hover:bg-[#3d5bd9] dark:hover:bg-[#60A5FA] transition-all duration-300 shadow-sm"
                              style={{ height: `${heightPercent}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Dedicated X-Axis Labels Row */}
              {charts.followupPoints.length > 0 && (
                <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                  <div className="w-8 sm:w-10 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                    {charts.followupPoints.map((pt) => (
                      <span
                        key={pt.key}
                        className="flex-1 min-w-0 text-center text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 font-mono truncate"
                        title={pt.label}
                      >
                        {formatShortDate(pt.label)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Personal follow-up activity</span>
            <Badge tone="info">
              {charts.followupPoints.reduce((acc, curr) => acc + curr.count, 0)} total logged
            </Badge>
          </div>
        </Card>

        {/* CARD 2: Lead Fetch Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0 glass hover:border-cyan-500/40 transition-all hover:shadow-lg hover:shadow-cyan-500/5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Lead Fetch
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Source limits vs assigned counts</span>
              </div>
              <Badge tone="info" dot>
                Fetch Limits
              </Badge>
            </div>

            {/* Fetch Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              <div className="relative flex-1 min-w-0 flex">
                {/* Y-Axis Column */}
                <div className="w-10 sm:w-12 flex flex-col justify-between text-right pr-2 text-xs text-slate-400 dark:text-slate-500 font-mono select-none shrink-0">
                  <span>{maxFetchVal}</span>
                  <span>{Math.round(maxFetchVal * 0.75)}</span>
                  <span>{Math.round(maxFetchVal * 0.5)}</span>
                  <span>{Math.round(maxFetchVal * 0.25)}</span>
                  <span>0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Clustered Bars Row */}
                  <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                    {charts.fetchPoints.map((pt) => {
                      const limitHeight =
                        pt.fetchLimit > 0
                          ? Math.min(100, Math.max(6, (pt.fetchLimit / maxFetchVal) * 100))
                          : 4;
                      const fetchedHeight =
                        pt.todayFetched > 0
                          ? Math.min(100, Math.max(6, (pt.todayFetched / maxFetchVal) * 100))
                          : pt.totalFetched > 0
                            ? Math.min(100, Math.max(6, (pt.totalFetched / maxFetchVal) * 100))
                            : 0;

                      const isHovered = hoveredFetchSource === pt.source;

                      return (
                        <div
                          key={pt.source}
                          onMouseEnter={() => setHoveredFetchSource(pt.source)}
                          onMouseLeave={() => setHoveredFetchSource(null)}
                          className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[44px] h-full justify-end cursor-pointer"
                        >
                          {isHovered && (
                            <div className="absolute -top-14 z-30 px-3 py-2 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-white/10 text-xs shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none backdrop-blur-md">
                              <p className="font-bold border-b border-white/10 pb-0.5 mb-1">{pt.source}</p>
                              <p className="text-[#60A5FA]">Fetch Limit: {pt.fetchLimit}</p>
                              <p className="text-cyan-400">
                                Today: {pt.todayFetched} | Total: {pt.totalFetched}
                              </p>
                            </div>
                          )}

                          {/* Clustered Pair */}
                          <div className="w-full flex items-end justify-center gap-0.5 h-full">
                            <div
                              className="w-1/2 rounded-t-xs bg-[#4F6DF5] hover:brightness-110 transition-all duration-300"
                              style={{ height: `${limitHeight}%` }}
                              title={`Limit: ${pt.fetchLimit}`}
                            />
                            <div
                              className="w-1/2 rounded-t-xs bg-cyan-500 dark:bg-cyan-400 hover:brightness-110 transition-all duration-300"
                              style={{ height: `${fetchedHeight}%` }}
                              title={`Today Fetched: ${pt.todayFetched}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dedicated X-Axis Labels Row */}
              <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                <div className="w-10 sm:w-12 shrink-0" />
                <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                  {charts.fetchPoints.map((pt) => (
                    <span
                      key={pt.source}
                      className="flex-1 min-w-0 text-center text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 font-mono truncate"
                      title={pt.source}
                    >
                      {getShortSource(pt.source)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Legend */}
            <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-center gap-6 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-[#4F6DF5]" />
                <span className="text-xs font-medium">Fetch Limit</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-cyan-500 dark:bg-cyan-400" />
                <span className="text-xs font-medium">Today Fetched</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Row B: Payment Daily Report & Calling Report (Matching empDashOVerview3.png) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 min-w-0">
        {/* CARD 3: Payment Daily Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0 glass hover:border-emerald-500/40 transition-all hover:shadow-lg hover:shadow-emerald-500/5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Payment
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Daily approved collections trend</span>
              </div>
              <Badge tone="ok" dot>
                Revenue
              </Badge>
            </div>

            {/* Payment Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              <div className="relative flex-1 min-w-0 flex">
                {/* Y-Axis Column */}
                <div className="w-12 sm:w-14 flex flex-col justify-between text-right pr-2 text-xs text-slate-400 dark:text-slate-500 font-mono select-none shrink-0">
                  <span>{maxPaymentVal}</span>
                  <span>{Math.round(maxPaymentVal * 0.8)}</span>
                  <span>{Math.round(maxPaymentVal * 0.6)}</span>
                  <span>{Math.round(maxPaymentVal * 0.4)}</span>
                  <span>{Math.round(maxPaymentVal * 0.2)}</span>
                  <span>0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Bars Row */}
                  {charts.paymentPoints.length === 0 ? (
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400">
                      <p className="text-xs font-semibold">No approved payments recorded this month.</p>
                      <span className="text-xs text-slate-500 mt-1">
                        Daily approved collections will automatically appear here.
                      </span>
                    </div>
                  ) : (
                    <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                      {charts.paymentPoints.map((pt) => {
                        const heightPercent = Math.min(100, Math.max(8, (pt.amount / maxPaymentVal) * 100));
                        const isHovered = hoveredPaymentKey === pt.key;

                        return (
                          <div
                            key={pt.key}
                            onMouseEnter={() => setHoveredPaymentKey(pt.key)}
                            onMouseLeave={() => setHoveredPaymentKey(null)}
                            className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[48px] h-full justify-end cursor-pointer"
                          >
                            {isHovered && (
                              <div className="absolute -top-11 z-30 px-3 py-1.5 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-white/10 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none backdrop-blur-md">
                                {pt.label}: ₹{formatINR(pt.amount)}
                              </div>
                            )}

                            <div
                              className="w-full rounded-t-md bg-[#4F6DF5] hover:bg-[#3d5bd9] dark:hover:bg-[#60A5FA] transition-all duration-300 shadow-sm"
                              style={{ height: `${heightPercent}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Dedicated X-Axis Labels Row */}
              {charts.paymentPoints.length > 0 && (
                <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                  <div className="w-12 sm:w-14 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                    {charts.paymentPoints.map((pt) => (
                      <span
                        key={pt.key}
                        className="flex-1 min-w-0 text-center text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 font-mono truncate"
                        title={pt.label}
                      >
                        {formatShortDate(pt.label)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Summary Bar matching empDashOVerview3.png */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2.5 min-w-0">
            <div className="w-full sm:w-auto px-3.5 py-1.5 rounded-xl bg-[#4F6DF5]/10 border border-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] text-xs font-semibold text-center truncate">
              Target: ₹{formatINR(target.targetAmount)}
            </div>
            <Badge tone={target.achievementPercent >= 100 ? "ok" : "info"} className="w-full sm:w-auto text-center justify-center">
              {target.achievementPercent}% Achieved
            </Badge>
            <div className="w-full sm:w-auto px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold text-center truncate">
              Collected: ₹{formatINR(target.achievedAmount)}
            </div>
          </div>
        </Card>

        {/* CARD 4: Calling Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0 glass hover:border-amber-500/40 transition-all hover:shadow-lg hover:shadow-amber-500/5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Calling
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Telephony hours vs connected calls</span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Phone className="size-3 text-[#4F6DF5]" />
                  <span>{employeeName}</span>
                </div>
              </div>
            </div>

            {/* Calling Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              <div className="relative flex-1 min-w-0 flex">
                {/* Left Y-Axis: Calling Hours */}
                <div className="w-8 sm:w-10 flex flex-col justify-between text-right pr-2 text-xs text-slate-400 dark:text-slate-500 font-mono select-none shrink-0">
                  <span>{maxCallingHours}</span>
                  <span>{Math.round(maxCallingHours * 0.75)}</span>
                  <span>{Math.round(maxCallingHours * 0.5)}</span>
                  <span>{Math.round(maxCallingHours * 0.25)}</span>
                  <span>0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Calling Data Bars */}
                  {charts.callingPoints.length === 0 ? (
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400">
                      <p className="text-xs font-semibold">No call logs recorded yet.</p>
                      <span className="text-xs text-slate-500 mt-1">
                        Outbound/inbound call durations and connected records will plot here.
                      </span>
                    </div>
                  ) : (
                    <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                      {charts.callingPoints.map((pt) => {
                        const hoursHeight = Math.min(100, Math.max(6, (pt.hours / maxCallingHours) * 100));
                        const callsHeight = Math.min(
                          100,
                          Math.max(6, (pt.connectedCalls / maxConnectedCalls) * 100)
                        );
                        const isHovered = hoveredCallingKey === pt.key;

                        return (
                          <div
                            key={pt.key}
                            onMouseEnter={() => setHoveredCallingKey(pt.key)}
                            onMouseLeave={() => setHoveredCallingKey(null)}
                            className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[44px] h-full justify-end cursor-pointer"
                          >
                            {isHovered && (
                              <div className="absolute -top-14 z-30 px-3 py-2 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-white/10 text-xs shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none backdrop-blur-md">
                                <p className="font-bold border-b border-white/10 pb-0.5 mb-1">{pt.label}</p>
                                <p className="text-slate-300">
                                  Calling Hours: {pt.hours.toFixed(1)}h
                                </p>
                                <p className="text-cyan-400">
                                  Connected Calls: {pt.connectedCalls}
                                </p>
                              </div>
                            )}

                            <div className="w-full flex items-end justify-center gap-0.5 h-full">
                              <div
                                className="w-1/2 rounded-t-xs bg-slate-400 dark:bg-slate-500 hover:brightness-110 transition-all duration-300"
                                style={{ height: `${hoursHeight}%` }}
                                title={`Hours: ${pt.hours.toFixed(1)}h`}
                              />
                              <div
                                className="w-1/2 rounded-t-xs bg-cyan-500 dark:bg-cyan-400 hover:brightness-110 transition-all duration-300"
                                style={{ height: `${callsHeight}%` }}
                                title={`Connected: ${pt.connectedCalls}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right Y-Axis: Connected Calls */}
                <div className="w-8 sm:w-10 flex flex-col justify-between text-left pl-2 text-xs text-cyan-600 dark:text-cyan-400 font-mono font-semibold select-none shrink-0">
                  <span>{maxConnectedCalls}</span>
                  <span>{Math.round(maxConnectedCalls * 0.75)}</span>
                  <span>{Math.round(maxConnectedCalls * 0.5)}</span>
                  <span>{Math.round(maxConnectedCalls * 0.25)}</span>
                  <span>0</span>
                </div>
              </div>

              {/* Dedicated X-Axis Labels Row */}
              {charts.callingPoints.length > 0 && (
                <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                  <div className="w-8 sm:w-10 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                    {charts.callingPoints.map((pt) => (
                      <span
                        key={pt.key}
                        className="flex-1 min-w-0 text-center text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 font-mono truncate"
                        title={pt.label}
                      >
                        {formatShortDate(pt.label)}
                      </span>
                    ))}
                  </div>
                  <div className="w-8 sm:w-10 shrink-0" />
                </div>
              )}
            </div>

            {/* Bottom Legend */}
            <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-center gap-6 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-slate-400 dark:bg-slate-500" />
                <span className="text-xs font-medium">Calling Hours</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-cyan-500 dark:bg-cyan-400" />
                <span className="text-xs font-medium">Connected Calls</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* ======================================================== */}
      {/* 6. STEP 3: Tabbed Reports Section (Matching empDashOVerview3.png & empDashOverView4.png) */}
      {/* ======================================================== */}
      <div className="space-y-4 min-w-0">
        {/* Tab Switcher Strip leveraging UI Kit Tabs in filter mode */}
        <div className="overflow-x-auto pb-1">
          <Tabs
            mode="filter"
            value={activeReportTab}
            onChange={(val) => setActiveReportTab(val as typeof activeReportTab)}
            label="Operational Report Tabs"
            className="border border-slate-200/80 dark:border-white/[0.08]"
            items={[
              {
                id: "leadReport",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Megaphone className="size-3.5" />
                    <span>Lead Report</span>
                  </span>
                ),
              },
              {
                id: "leadRecord",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <BarChart3 className="size-3.5" />
                    <span>Lead Record</span>
                  </span>
                ),
              },
              {
                id: "performance",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Award className="size-3.5" />
                    <span>Performance Report</span>
                  </span>
                ),
              },
              {
                id: "monthlySales",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <IndianRupee className="size-3.5" />
                    <span>Monthly Sales Report</span>
                  </span>
                ),
              },
            ]}
          />
        </div>

        {/* TAB 1: Lead Report (Horizontal Bar Distribution with Left Filter Panel matching empDashOverView4.png) */}
        {activeReportTab === "leadReport" && (
          <Card className="p-5 sm:p-6 min-w-0 glass hover:border-[#4F6DF5]/40 transition-all hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Filter Panel (3 cols) */}
              <div className="lg:col-span-3 space-y-4 p-4 rounded-2xl bg-white/40 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    Filters
                  </span>
                  {isReportFilterActive && (
                    <button
                      type="button"
                      onClick={handleResetReportFilters}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <RotateCcw className="size-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                {/* Source Filter */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Source
                  </label>
                  <Select
                    value={reportSourceFilter}
                    onChange={(e) => setReportSourceFilter(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-xl"
                  >
                    <option value="ALL">All Source</option>
                    {tabbedReports.sources.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </Select>
                </div>

                {/* Date Range: Last Updated Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Last Updated Date
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={reportStartDate}
                      onChange={(e) => setReportStartDate(e.target.value)}
                      placeholder="From"
                      aria-label="Last Updated Date From"
                      className="w-full text-xs px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#4F6DF5]/40"
                    />
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={(e) => setReportEndDate(e.target.value)}
                      placeholder="To"
                      aria-label="Last Updated Date To"
                      className="w-full text-xs px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#4F6DF5]/40"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.06] text-[11px] text-slate-600 dark:text-slate-400">
                  Showing {filteredReportLeads.length} of {tabbedReports.leads.length} assigned leads
                </div>
              </div>

              {/* Right Breakdown Chart Panel (9 cols) */}
              <div className="lg:col-span-9 space-y-4 min-w-0">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/[0.06]">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Total Leads : <span className="text-[#4F6DF5] dark:text-[#60A5FA] font-black">{filteredReportLeads.length}</span>
                  </h3>
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                    My Lead Disposition Breakdown
                  </span>
                </div>

                {/* Horizontal Bars Stack (18 Categories) */}
                <div className="space-y-1.5 pt-1">
                  {horizontalBarData.map((item) => {
                    const widthPercent = (item.count / maxHorizontalCount) * 100;
                    const isHovered = hoveredLeadBarLabel === item.label;

                    return (
                      <div
                        key={item.label}
                        onMouseEnter={() => setHoveredLeadBarLabel(item.label)}
                        onMouseLeave={() => setHoveredLeadBarLabel(null)}
                        className="group flex items-center text-xs relative cursor-pointer hover:bg-slate-50/60 dark:hover:bg-white/[0.02] py-0.5 px-1 rounded-lg transition-colors"
                      >
                        {/* Left Category Label */}
                        <div className="w-28 sm:w-36 text-right pr-3 text-xs font-semibold text-slate-600 dark:text-slate-300 truncate shrink-0">
                          {item.label}
                        </div>

                        {/* Bar Track & Fill */}
                        <div className="flex-1 h-3.5 bg-slate-100 dark:bg-white/[0.06] rounded-full overflow-hidden relative min-w-0">
                          <div
                            className="h-full bg-gradient-to-r from-[#4F6DF5] to-[#60A5FA] rounded-full transition-all duration-500 shadow-sm"
                            style={{ width: `${widthPercent}%` }}
                          />
                        </div>

                        {/* Right Count Label */}
                        <div className="w-10 text-left pl-2.5 text-xs font-mono font-bold text-slate-700 dark:text-slate-300 shrink-0">
                          {item.count}
                        </div>

                        {/* Hover Tooltip */}
                        {isHovered && (
                          <div className="absolute left-36 sm:left-44 z-30 px-3 py-1.5 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-white/10 text-xs font-bold shadow-xl whitespace-nowrap pointer-events-none animate-in fade-in backdrop-blur-md">
                            {item.label}: {item.count} leads (
                            {filteredReportLeads.length > 0
                              ? Math.round((item.count / filteredReportLeads.length) * 100)
                              : 0}
                            %)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Scale Axis Line across bottom matching empDashOverView4.png */}
                <div className="pt-2 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 font-mono border-t border-slate-200/80 dark:border-white/[0.06] pl-28 sm:pl-36 pr-10">
                  <span>0</span>
                  <span>{Math.round(maxHorizontalCount * 0.25)}</span>
                  <span>{Math.round(maxHorizontalCount * 0.5)}</span>
                  <span>{Math.round(maxHorizontalCount * 0.75)}</span>
                  <span>{maxHorizontalCount}</span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* TAB 2: Lead Record (Matches EmployeLeadRecord.png) */}
        {activeReportTab === "leadRecord" && (
          <Card className="p-5 sm:p-6 space-y-5 min-w-0 glass hover:border-[#4F6DF5]/40 transition-all hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            {/* Header Area */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Lead Record
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assigned &amp; Removed
                </p>
              </div>

              {/* Summary Labels */}
              <div className="flex items-center gap-6 sm:gap-8">
                <span className="text-xs sm:text-sm font-semibold text-teal-600 dark:text-teal-400">
                  Leads Assigned:{" "}
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {filteredReportLeads.length}
                  </span>
                </span>
                <span className="text-xs sm:text-sm font-semibold text-rose-500 dark:text-rose-400">
                  Leads Removed:{" "}
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {todayActivity.transferredToday || 0}
                  </span>
                </span>
              </div>
            </div>

            {/* Controls Area (Date Range & Source Dropdown) */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Date Range Picker */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-xs">
                <Calendar className="size-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                <input
                  type="date"
                  value={reportStartDate}
                  onChange={(e) => setReportStartDate(e.target.value)}
                  className="bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                  title="From Date"
                  aria-label="Lead Record Date From"
                />
                <span className="text-slate-600 dark:text-slate-400">-</span>
                <input
                  type="date"
                  value={reportEndDate}
                  onChange={(e) => setReportEndDate(e.target.value)}
                  className="bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                  title="To Date"
                  aria-label="Lead Record Date To"
                />
              </div>

              {/* Source Dropdown */}
              <div className="relative">
                <Select
                  value={reportSourceFilter}
                  onChange={(e) => setReportSourceFilter(e.target.value)}
                  className="w-auto min-w-[150px] text-xs px-3 py-2 rounded-xl"
                >
                  <option value="ALL">Lead Source wise</option>
                  {tabbedReports.sources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </Select>
              </div>

              {isReportFilterActive && (
                <button
                  type="button"
                  onClick={handleResetReportFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:text-rose-600 dark:hover:text-rose-400 px-2 py-1"
                >
                  <RotateCcw className="size-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Leads Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                    <th className="pb-2.5 font-semibold">Lead Name</th>
                    <th className="pb-2.5 font-semibold">Mobile</th>
                    <th className="pb-2.5 font-semibold">Source</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                    <th className="pb-2.5 font-semibold">Response</th>
                    <th className="pb-2.5 font-semibold text-right">Last Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-white/[0.05]">
                  {filteredReportLeads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-600 dark:text-slate-400">
                        No lead records found for current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredReportLeads.slice(0, 20).map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition-colors">
                        <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200">{l.name}</td>
                        <td className="py-2.5 font-mono text-slate-500 dark:text-slate-400">{l.mobile}</td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-300">{l.leadSource || "DIRECT"}</td>
                        <td className="py-2.5">
                          <Badge tone="info">
                            {l.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-300">
                          {l.leadResponse || "-"}
                        </td>
                        <td className="py-2.5 font-mono text-xs text-slate-400 dark:text-slate-500 text-right">
                          {new Date(l.updatedAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            timeZone: "Asia/Kolkata",
                          })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* TAB 3: Performance Report (Matches EmployePerformenceReport.png) */}
        {activeReportTab === "performance" && (
          <Card className="p-5 sm:p-6 space-y-5 min-w-0 glass hover:border-[#4F6DF5]/40 transition-all hover:shadow-lg hover:shadow-[#4F6DF5]/5">
            {/* Top Selector / Header Bar */}
            <div className="w-full p-3 sm:p-3.5 rounded-xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
              <span>
                {employeeName} ({departmentName || teamName || "BA"})
              </span>
              <ChevronDown className="size-4 text-slate-600 dark:text-slate-400" />
            </div>

            {/* Horizontal Multi-Column Row Layout */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400 text-xs">
                    <th className="pb-3 font-semibold">Employee</th>
                    <th className="pb-3 font-semibold">Lead Assigned</th>
                    <th className="pb-3 font-semibold">Lead Updated</th>
                    <th className="pb-3 font-semibold">Callback</th>
                    <th className="pb-3 font-semibold">Followups</th>
                    <th className="pb-3 font-semibold">Payment</th>
                    <th className="pb-3 font-semibold">Target</th>
                    <th className="pb-3 font-semibold">Client</th>
                    <th className="pb-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors align-top">
                    {/* Column 1: Employee info */}
                    <td className="py-4 pr-4">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900 dark:text-white text-xs">
                          {employeeName} {departmentName || "BA"}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {teamName || "Harpreet Singh"}
                        </div>
                      </div>
                    </td>

                    {/* Column 2: Lead Assigned */}
                    <td className="py-4 pr-4">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Fetched: <span className="font-semibold text-slate-800 dark:text-slate-200">{tabbedReports.performance.fetchesCount}</span>
                      </div>
                    </td>

                    {/* Column 3: Lead Updated */}
                    <td className="py-4 pr-4">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {tabbedReports.performance.followupsCount}
                      </div>
                    </td>

                    {/* Column 4: Callback */}
                    <td className="py-4 pr-4">
                      <div className="space-y-1 text-xs">
                        <div className="text-slate-600 dark:text-slate-300">
                          Today: <span className="font-semibold text-slate-800 dark:text-slate-200">{callbacks.todayCallbacks}</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Pending: <span className="font-semibold text-slate-700 dark:text-slate-300">{callbacks.pendingCallbacks}</span>
                        </div>
                      </div>
                    </td>

                    {/* Column 5: Followups */}
                    <td className="py-4 pr-4">
                      <div className="space-y-1 text-xs">
                        <div className="text-slate-600 dark:text-slate-300">
                          New: <span className="font-semibold text-slate-800 dark:text-slate-200">{followups.newFollowups}</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Pending: <span className="font-semibold text-slate-700 dark:text-slate-300">{followups.pendingFollowups}</span>
                        </div>
                      </div>
                    </td>

                    {/* Column 6: Payment */}
                    <td className="py-4 pr-4">
                      <div className="space-y-1 text-xs">
                        <div className="text-slate-600 dark:text-slate-300">
                          Today: <span className="font-semibold text-emerald-600 dark:text-emerald-400">Rs. {formatINR(payment.todayApprovedAmount)}/-</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {payment.lastPaymentDaysAgo !== null ? `${payment.lastPaymentDaysAgo} Days ago` : "Past"}: <span className="font-semibold text-slate-700 dark:text-slate-300">Rs. {formatINR(payment.lastPaymentAmount)}/-</span>
                        </div>
                      </div>
                    </td>

                    {/* Column 7: Target */}
                    <td className="py-4 pr-4 min-w-[150px]">
                      <div className="space-y-1 text-xs">
                        <div className="text-slate-600 dark:text-slate-300">
                          Target: <span className="font-semibold text-slate-800 dark:text-slate-200">Rs. {formatINR(target.targetAmount)}/-</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Achieved: <span className="font-semibold text-slate-700 dark:text-slate-300">Rs. {formatINR(target.achievedAmount)}/-</span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <div className="flex-1 bg-slate-200 dark:bg-white/[0.1] h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(100, target.achievementPercent)}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            {target.achievementPercent}%
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Column 8: Client */}
                    <td className="py-4 pr-4">
                      <div className="space-y-1 text-xs">
                        <div className="text-slate-600 dark:text-slate-300">
                          New: <span className="font-semibold text-slate-800 dark:text-slate-200">{clients.newThisMonth}</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Active: <span className="font-semibold text-slate-700 dark:text-slate-300">{clients.activeClients}</span>
                        </div>
                        <div className="text-slate-400 dark:text-slate-500">
                          Expired: <span className="font-semibold text-slate-600 dark:text-slate-400">{clients.expiredClients}</span>
                        </div>
                      </div>
                    </td>

                    {/* Column 9: Action */}
                    <td className="py-4">
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <Link
                          href="/employee/payments"
                          className="px-3.5 py-1 rounded-full text-[11px] font-bold text-center bg-[#14b8a6] hover:bg-[#0d9488] text-white shadow-xs transition-colors"
                        >
                          Payment
                        </Link>
                        <Link
                          href="/employee/leads"
                          className="px-3.5 py-1 rounded-full text-[11px] font-bold text-center bg-[#4F6DF5] hover:bg-[#3d5bd9] text-white shadow-xs transition-colors"
                        >
                          Performance
                        </Link>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* TAB 4: Monthly Sales Report (Matches MonthlySalesRepotEmploye.png) */}
        {activeReportTab === "monthlySales" && (
          <Card className="p-5 sm:p-6 space-y-6 min-w-0 glass hover:border-emerald-500/40 transition-all hover:shadow-lg hover:shadow-emerald-500/5">
            {/* Top Bar: Title & Top-Right Menu Button */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/[0.06] relative">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Monthly Sales Report
              </h3>

              {/* Top-Right Menu Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSalesMenu((prev) => !prev)}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                  title="Menu"
                  aria-label="Download Menu"
                >
                  <Menu className="size-4" />
                </button>

                {showSalesMenu && (
                  <div className="absolute right-0 top-full mt-1.5 w-36 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/[0.1] shadow-xl py-1 z-30 text-xs animate-in fade-in zoom-in-95">
                    <button
                      type="button"
                      onClick={() => {
                        handleDownloadChart("SVG");
                        setShowSalesMenu(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Download SVG
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDownloadChart("PNG");
                        setShowSalesMenu(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Download PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDownloadSalesCSV();
                        setShowSalesMenu(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Download CSV
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Vertical Bar Chart Body */}
            <div className="pt-4 pb-2 h-72 sm:h-80 flex flex-col justify-between">
              <div className="relative flex-1 min-w-0 flex">
                {/* Left Y-Axis Scale */}
                <div className="w-16 sm:w-20 flex flex-col justify-between text-right pr-3 sm:pr-4 text-xs text-slate-400 dark:text-slate-500 font-mono select-none shrink-0">
                  <span>{maxMonthlySalesVal}</span>
                  <span>{Math.round(maxMonthlySalesVal * 0.8)}</span>
                  <span>{Math.round(maxMonthlySalesVal * 0.6)}</span>
                  <span>{Math.round(maxMonthlySalesVal * 0.4)}</span>
                  <span>{Math.round(maxMonthlySalesVal * 0.2)}</span>
                  <span>0</span>
                </div>

                {/* Plot Area with Horizontal Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Bars Row */}
                  <div className="relative z-10 h-full flex items-end justify-around gap-2 sm:gap-4 px-2 sm:px-4">
                    {monthlySalesBars.map((bar) => {
                      const heightPercent = maxMonthlySalesVal > 0
                        ? Math.min(100, Math.max(bar.amount > 0 ? 6 : 1, (bar.amount / maxMonthlySalesVal) * 100))
                        : 1;
                      const isHovered = hoveredMonthlyBarKey === bar.key;

                      return (
                        <div
                          key={bar.key}
                          onMouseEnter={() => setHoveredMonthlyBarKey(bar.key)}
                          onMouseLeave={() => setHoveredMonthlyBarKey(null)}
                          className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[80px] sm:max-w-[100px] h-full justify-end cursor-pointer"
                        >
                          {isHovered && (
                            <div className="absolute -top-12 z-30 px-3 py-1.5 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-white/10 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none backdrop-blur-md">
                              {bar.label}: ₹{formatINR(bar.amount)}
                            </div>
                          )}

                          <div
                            className={`w-full rounded-t-md transition-all duration-300 shadow-sm ${bar.amount > 0
                              ? "bg-[#4F6DF5] hover:bg-[#3d5bd9] dark:hover:bg-[#60A5FA]"
                              : "bg-slate-200/50 dark:bg-white/[0.04]"
                              }`}
                            style={{ height: `${heightPercent}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dedicated X-Axis Labels Row */}
              <div className="flex pt-2.5 border-t border-slate-200/80 dark:border-white/[0.08]">
                <div className="w-16 sm:w-20 shrink-0" />
                <div className="flex-1 min-w-0 flex items-center justify-around gap-2 sm:gap-4 px-2 sm:px-4">
                  {monthlySalesBars.map((bar) => (
                    <span
                      key={bar.key}
                      className="flex-1 min-w-0 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono truncate"
                    >
                      {bar.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Approved Transactions Table (Preserving Existing Data Flow) */}
            {tabbedReports.sales.length > 0 && (
              <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Approved Sales Receipts ({tabbedReports.sales.length})
                  </h4>
                  <Badge tone="ok">
                    ₹{formatINR(target.achievedAmount)} Total
                  </Badge>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
                        <th className="pb-2.5 font-semibold">Client Name</th>
                        <th className="pb-2.5 font-semibold">Mobile</th>
                        <th className="pb-2.5 font-semibold">Payment Mode</th>
                        <th className="pb-2.5 font-semibold">Invoice No</th>
                        <th className="pb-2.5 font-semibold text-right">Amount</th>
                        <th className="pb-2.5 font-semibold text-right">Payment Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150 dark:divide-white/[0.05]">
                      {tabbedReports.sales.slice(0, 10).map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition-colors">
                          <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200">{s.leadName}</td>
                          <td className="py-2.5 font-mono text-slate-500 dark:text-slate-400">{s.leadMobile}</td>
                          <td className="py-2.5 text-slate-600 dark:text-slate-300">{s.modeName || "Standard"}</td>
                          <td className="py-2.5 font-mono text-slate-500 dark:text-slate-400">{s.invoiceNumber || s.serialNo || "-"}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            +₹{formatINR(s.amount)}
                          </td>
                          <td className="py-2.5 font-mono text-xs text-slate-400 dark:text-slate-500 text-right">
                            {new Date(s.paymentDate).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              timeZone: "Asia/Kolkata",
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>

      {/* 7. Shared Profile Best Performer Leaderboards (Dynamic from EMPLOYEE_GRAPH_CONFIGS) */}
      <div className="space-y-4 min-w-0">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/[0.06]">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Profile Performance Leaderboards
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Department cohort rankings and peer performance benchmarks
            </p>
          </div>
          <Badge tone="info" dot>Leaderboards</Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 min-w-0">
          {data.leaderboards && data.leaderboards.length > 0 ? (
            data.leaderboards.map((card) => (
              <LeaderboardCard
                key={card.id}
                title={card.title}
                items={card.items}
                formatINR={formatINR}
              />
            ))
          ) : (
            <div className="col-span-full py-12 text-center text-slate-600 dark:text-slate-400 bg-white/40 dark:bg-white/[0.02] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] glass">
              <Award className="size-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-semibold">No active profile graphs configured.</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Leaderboard cohorts will display automatically when targets are active.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
