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
  ArrowRight,
  UserCheck,
  FileText,
  Users,
  Menu,
  BarChart3,
  Award,
  Scale,
  DollarSign,
  RotateCcw,
  ChevronDown,
  Trophy,
} from "lucide-react";
import { Card } from "@/src/components/ui/Card";
import { Badge } from "@/src/components/ui/Badge";
import { Select } from "@/src/components/ui/Select";
import { TargetProgress } from "@/src/components/ui/TargetProgress";
import { LeaderboardCard } from "@/src/features/dashboard/leaderboard-card";
import { AnnouncementsFeed } from "@/src/features/dashboard/announcements-feed";
import type { ManagerOverviewStep1Data, ManagerPerformerBarItem } from "./types";

interface ManagerOverviewClientProps {
  initialData: ManagerOverviewStep1Data;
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

export function ManagerOverviewClient({ initialData }: ManagerOverviewClientProps) {
  const [data] = useState<ManagerOverviewStep1Data>(initialData);
  const [activeTab, setActiveTab] = useState<"all" | "announcements" | "reminders" | "payments" | "events">("announcements");
  const isClientMounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const { greeting: istGreeting, dateText: istDateText } = isClientMounted
    ? getIstGreetingAndDate()
    : { greeting: "Welcome back", dateText: "" };

  // Step 2 Filter States
  const [followupEmployeeFilter, setFollowupEmployeeFilter] = useState<string>("ALL");
  const [followupTeamFilter, setFollowupTeamFilter] = useState<string>("ALL");

  const [fetchEmployeeFilter, setFetchEmployeeFilter] = useState<string>("ALL");
  const [fetchTeamFilter, setFetchTeamFilter] = useState<string>("ALL");

  // Hover states for tooltips
  const [hoveredFollowupKey, setHoveredFollowupKey] = useState<string | null>(null);
  const [hoveredFetchSource, setHoveredFetchSource] = useState<string | null>(null);

  // Step 3 Filter States
  const [paymentEmployeeFilter, setPaymentEmployeeFilter] = useState<string>("ALL");
  const [paymentTeamFilter, setPaymentTeamFilter] = useState<string>("ALL");
  const [hoveredPaymentKey, setHoveredPaymentKey] = useState<string | null>(null);

  const [callingEmployeeFilter, setCallingEmployeeFilter] = useState<string>("ALL");
  const [hoveredCallingKey, setHoveredCallingKey] = useState<string | null>(null);

  // Step 3 Reports Tab State
  const [activeReportTab, setActiveReportTab] = useState<
    "leadReport" | "leadRecord" | "performance" | "leadBalance" | "monthlySales"
  >("leadReport");

  const [reportSourceFilter, setReportSourceFilter] = useState<string>("ALL");
  const [reportStartDate, setReportStartDate] = useState<string>("");
  const [reportEndDate, setReportEndDate] = useState<string>("");
  const [reportEmployeeFilter, setReportEmployeeFilter] = useState<string>("ALL");
  const [reportTeamFilter, setReportTeamFilter] = useState<string>("ALL");
  const [hoveredLeadBarLabel, setHoveredLeadBarLabel] = useState<string | null>(null);
  const [showSalesMenu, setShowSalesMenu] = useState(false);
  const [hoveredMonthlyBarKey, setHoveredMonthlyBarKey] = useState<string | null>(null);

  const isReportFilterActive =
    reportSourceFilter !== "ALL" ||
    reportStartDate !== "" ||
    reportEndDate !== "" ||
    reportEmployeeFilter !== "ALL" ||
    reportTeamFilter !== "ALL";

  const handleResetReportFilters = () => {
    setReportSourceFilter("ALL");
    setReportStartDate("");
    setReportEndDate("");
    setReportEmployeeFilter("ALL");
    setReportTeamFilter("ALL");
  };

  const {
    managerName,
    target,
    payment,
    clients,
    callbacks,
    followups,
    todayActivity,
    leadStatusStrip,
    remindersTab,
    charts,
    leadReport,
    leaderboards,
  } = data;

  // Format currency in Indian format (₹)
  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(val);
  };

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

  // Safe percentage helper for SVG Donut visual
  const calculateCircleDash = (value: number, total: number, circumference: number) => {
    if (total <= 0 || value <= 0) return `0 ${circumference}`;
    const pct = Math.min(1, value / total);
    const strokeDash = pct * circumference;
    return `${strokeDash} ${circumference - strokeDash}`;
  };

  const totalTabAnnouncements = remindersTab.targetAchievements.length;
  const totalTabReminders = remindersTab.leadReminders.length;
  const totalTabPayments = remindersTab.recentPayments.length;
  const totalTabEvents = remindersTab.recentEvents.length;
  const allTabsCount = totalTabAnnouncements + totalTabReminders + totalTabPayments + totalTabEvents;

  // Step 2: Filtered Followup Points
  const filteredFollowupPoints = useMemo(() => {
    const records = charts.followupRecords.filter((r) => {
      if (followupEmployeeFilter !== "ALL" && r.allotToId !== followupEmployeeFilter) return false;
      if (followupTeamFilter !== "ALL" && r.teamId !== followupTeamFilter) return false;
      return true;
    });

    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const r of records) {
      const existing = map.get(r.dateKey);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(r.dateKey, { key: r.dateKey, label: r.formattedDate, count: 1 });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [charts.followupRecords, followupEmployeeFilter, followupTeamFilter]);

  const maxFollowupVal = useMemo(() => {
    if (filteredFollowupPoints.length === 0) return 6;
    const max = Math.max(...filteredFollowupPoints.map((p) => p.count));
    return max <= 4 ? 6 : max % 2 === 0 ? max + 2 : max + 3;
  }, [filteredFollowupPoints]);

  // Step 2: Filtered Fetch Points
  const filteredFetchPoints = useMemo(() => {
    const records = charts.fetchRecords.filter((r) => {
      if (fetchEmployeeFilter !== "ALL" && r.userId !== fetchEmployeeFilter) return false;
      if (fetchTeamFilter !== "ALL" && r.teamId !== fetchTeamFilter) return false;
      return true;
    });

    const fetchedMap = new Map<string, { today: number; total: number }>();
    for (const r of records) {
      const existing = fetchedMap.get(r.source) || { today: 0, total: 0 };
      if (r.isToday) {
        existing.today += r.leadsCount;
      }
      existing.total += r.leadsCount;
      fetchedMap.set(r.source, existing);
    }

    const rulesMap = new Map<string, number>();
    for (const rule of charts.sourceRules) {
      rulesMap.set(rule.source, rule.fetchLimit);
    }

    const sourcesToShow =
      charts.knownSources.length > 0
        ? charts.knownSources.slice(0, 11)
        : [
          "Fresh Lead",
          "SEO",
          "Premium Lead",
          "HNI Lead",
          "Web Lead",
          "PMS",
          "Emphasis",
          "Live",
          "Intrested",
          "WEB",
          "Call Back",
        ];

    return sourcesToShow.map((source) => {
      const counts = fetchedMap.get(source) || { today: 0, total: 0 };
      const limit = rulesMap.get(source) || 0;
      return {
        source,
        fetchLimit: limit,
        todayFetched: counts.today,
        totalFetched: counts.total,
      };
    });
  }, [charts.fetchRecords, charts.sourceRules, charts.knownSources, fetchEmployeeFilter, fetchTeamFilter]);

  const maxFetchVal = useMemo(() => {
    if (filteredFetchPoints.length === 0) return 60;
    const max = Math.max(
      ...filteredFetchPoints.map((p) => Math.max(p.fetchLimit, p.todayFetched, p.totalFetched))
    );
    return max <= 20 ? 40 : Math.ceil((max * 1.25) / 10) * 10;
  }, [filteredFetchPoints]);

  // Step 3: Compute Filtered Daily Payments Points
  const filteredPaymentPoints = useMemo(() => {
    const records = charts.dailyPayments.filter((p) => {
      if (paymentEmployeeFilter !== "ALL" && p.leadOwnerId !== paymentEmployeeFilter) return false;
      if (paymentTeamFilter !== "ALL" && p.teamId !== paymentTeamFilter) return false;
      return true;
    });

    const map = new Map<string, { key: string; label: string; amount: number }>();
    for (const r of records) {
      const existing = map.get(r.dateKey);
      if (existing) {
        existing.amount += r.amount;
      } else {
        map.set(r.dateKey, { key: r.dateKey, label: r.formattedDate, amount: r.amount });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [charts.dailyPayments, paymentEmployeeFilter, paymentTeamFilter]);

  const maxPaymentVal = useMemo(() => {
    if (filteredPaymentPoints.length === 0) return 200000;
    const max = Math.max(...filteredPaymentPoints.map((p) => p.amount));
    return max <= 50000 ? 50000 : Math.ceil((max * 1.25) / 10000) * 10000;
  }, [filteredPaymentPoints]);

  // Step 3: Compute Filtered Calling Points
  const filteredCallingPoints = useMemo(() => {
    const records = charts.callingRecords.filter((c) => {
      if (callingEmployeeFilter !== "ALL" && c.callerId !== callingEmployeeFilter) return false;
      return true;
    });

    const map = new Map<string, { key: string; label: string; hours: number; connectedCalls: number }>();
    for (const r of records) {
      const existing = map.get(r.dateKey) || { key: r.dateKey, label: r.formattedDate, hours: 0, connectedCalls: 0 };
      existing.hours += r.durationSeconds / 3600;
      if (r.isConnected) {
        existing.connectedCalls += 1;
      }
      map.set(r.dateKey, existing);
    }

    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [charts.callingRecords, callingEmployeeFilter]);

  const maxCallingHours = useMemo(() => {
    if (filteredCallingPoints.length === 0) return 5;
    const max = Math.max(...filteredCallingPoints.map((p) => p.hours));
    return max <= 4 ? 5 : Math.ceil(max + 1);
  }, [filteredCallingPoints]);

  const maxConnectedCalls = useMemo(() => {
    if (filteredCallingPoints.length === 0) return 5;
    const max = Math.max(...filteredCallingPoints.map((p) => p.connectedCalls));
    return max <= 4 ? 5 : Math.ceil(max + 1);
  }, [filteredCallingPoints]);

  // Step 3: Compute Filtered Leads for Lead Report Section
  const filteredReportLeads = useMemo(() => {
    return leadReport.allLeads.filter((lead) => {
      if (reportSourceFilter !== "ALL") {
        if (!lead.leadSource || lead.leadSource.toLowerCase() !== reportSourceFilter.toLowerCase()) {
          return false;
        }
      }
      if (reportEmployeeFilter !== "ALL" && lead.allotToId !== reportEmployeeFilter) {
        return false;
      }
      if (reportTeamFilter !== "ALL" && lead.teamId !== reportTeamFilter) {
        return false;
      }
      if (reportStartDate) {
        const start = new Date(reportStartDate).getTime();
        const updated = new Date(lead.updatedAt).getTime();
        if (updated < start) return false;
      }
      if (reportEndDate) {
        const end = new Date(reportEndDate);
        end.setHours(23, 59, 59, 999);
        const updated = new Date(lead.updatedAt).getTime();
        if (updated > end.getTime()) return false;
      }
      return true;
    });
  }, [
    leadReport.allLeads,
    reportSourceFilter,
    reportEmployeeFilter,
    reportTeamFilter,
    reportStartDate,
    reportEndDate,
  ]);

  // Step 3: Compute Horizontal Bar Chart Breakdown Data
  const horizontalBarData = useMemo(() => {
    const targetCategories = [
      "Unread",
      "Call Back",
      "NPC",
      "Do Not Trade",
      "Not Reachable",
      "Switch Off",
      "Not Interested",
      "Call Disconnected",
      "Language Issue",
      "Busy",
      "FT",
      "Interested",
      "Paid",
      "Followup",
      "Trial",
      "Client",
      "Disposed",
      "Unalloted",
    ];

    const countMap = new Map<string, number>();
    for (const cat of targetCategories) {
      countMap.set(cat, 0);
    }

    for (const lead of filteredReportLeads) {
      const resp = (lead.leadResponse || "").trim().toLowerCase();
      const st = (lead.status || "").trim().toLowerCase();

      if (resp === "callback" || resp === "call back") countMap.set("Call Back", (countMap.get("Call Back") || 0) + 1);
      else if (resp === "npc") countMap.set("NPC", (countMap.get("NPC") || 0) + 1);
      else if (resp.includes("not trade") || resp.includes("do not trade"))
        countMap.set("Do Not Trade", (countMap.get("Do Not Trade") || 0) + 1);
      else if (resp.includes("not reachable") || resp.includes("not rechable"))
        countMap.set("Not Reachable", (countMap.get("Not Reachable") || 0) + 1);
      else if (resp.includes("switch off"))
        countMap.set("Switch Off", (countMap.get("Switch Off") || 0) + 1);
      else if (resp.includes("not interested"))
        countMap.set("Not Interested", (countMap.get("Not Interested") || 0) + 1);
      else if (resp.includes("disconnect"))
        countMap.set("Call Disconnected", (countMap.get("Call Disconnected") || 0) + 1);
      else if (resp.includes("language"))
        countMap.set("Language Issue", (countMap.get("Language Issue") || 0) + 1);
      else if (resp === "busy") countMap.set("Busy", (countMap.get("Busy") || 0) + 1);
      else if (resp === "ft") countMap.set("FT", (countMap.get("FT") || 0) + 1);
      else if (resp === "interested" || resp === "intrested")
        countMap.set("Interested", (countMap.get("Interested") || 0) + 1);
      else if (resp === "paid") countMap.set("Paid", (countMap.get("Paid") || 0) + 1);
      else if (st === "unread") countMap.set("Unread", (countMap.get("Unread") || 0) + 1);
      else if (st === "follow_up" || st === "followup")
        countMap.set("Followup", (countMap.get("Followup") || 0) + 1);
      else if (st === "trial") countMap.set("Trial", (countMap.get("Trial") || 0) + 1);
      else if (st === "client" || st === "clients")
        countMap.set("Client", (countMap.get("Client") || 0) + 1);
      else if (st === "disposed") countMap.set("Disposed", (countMap.get("Disposed") || 0) + 1);
      else if (!lead.allotToId) countMap.set("Unalloted", (countMap.get("Unalloted") || 0) + 1);
      else {
        if (st === "read") countMap.set("Unread", (countMap.get("Unread") || 0) + 1);
        else countMap.set("Unalloted", (countMap.get("Unalloted") || 0) + 1);
      }
    }

    return targetCategories.map((cat) => ({
      label: cat,
      count: countMap.get(cat) || 0,
    }));
  }, [filteredReportLeads]);

  const maxHorizontalCount = useMemo(() => {
    if (horizontalBarData.length === 0) return 800;
    const max = Math.max(...horizontalBarData.map((d) => d.count));
    if (max <= 50) return 100;
    if (max <= 200) return 200;
    if (max <= 400) return 400;
    if (max <= 600) return 600;
    if (max <= 800) return 800;
    return Math.ceil((max * 1.2) / 200) * 200;
  }, [horizontalBarData]);

  // Performer targets map for lookup in performance tab
  const performerTargetMap = useMemo(() => {
    const map = new Map<string, ManagerPerformerBarItem>();
    if (leaderboards.configuredCards) {
      for (const section of leaderboards.configuredCards) {
        for (const item of section.items) {
          if (!map.has(item.id)) {
            map.set(item.id, item);
          }
        }
      }
    }
    if (leaderboards.topBestBA) {
      for (const item of leaderboards.topBestBA) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
    }
    if (leaderboards.topBestSBA) {
      for (const item of leaderboards.topBestSBA) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
    }
    return map;
  }, [leaderboards]);

  // Step 3: Monthly Sales Report Chart Aggregation (Matches MonthlySalesRepotEmploye.png)
  const monthlySalesBars = useMemo(() => {
    const salesByMonthMap = new Map<string, number>();

    // Check charts.dailyPayments
    for (const p of charts.dailyPayments) {
      const d = new Date(p.dateKey);
      if (isNaN(d.getTime())) continue;
      const monthShort = d.toLocaleDateString("en-US", { month: "short" });
      const yearShort = d.toLocaleDateString("en-US", { year: "2-digit" });
      const key = `${monthShort}${yearShort}`;
      salesByMonthMap.set(key, (salesByMonthMap.get(key) || 0) + p.amount);
    }

    // Check remindersTab.recentPayments if any
    for (const p of remindersTab.recentPayments) {
      const d = new Date(p.paymentDate);
      if (isNaN(d.getTime())) continue;
      const monthShort = d.toLocaleDateString("en-US", { month: "short" });
      const yearShort = d.toLocaleDateString("en-US", { year: "2-digit" });
      const key = `${monthShort}${yearShort}`;
      if (!salesByMonthMap.has(key)) {
        salesByMonthMap.set(key, (salesByMonthMap.get(key) || 0) + p.amount);
      }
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

    for (const [key, amount] of salesByMonthMap.entries()) {
      if (!result.some((r) => r.key === key)) {
        result.push({ key, label: key, amount });
      }
    }

    return result;
  }, [charts.dailyPayments, remindersTab.recentPayments, target.achievedAmount]);

  const maxMonthlySalesVal = useMemo(() => {
    const amounts = monthlySalesBars.map((b) => b.amount);
    const maxVal = Math.max(...amounts, target.targetAmount || 0, target.achievedAmount || 0);
    if (maxVal <= 0) return 350000;
    const step = Math.ceil(maxVal / 5 / 10000) * 10000 || 70000;
    return step * 5;
  }, [monthlySalesBars, target.targetAmount, target.achievedAmount]);

  const handleDownloadSalesCSV = () => {
    const payments = remindersTab.recentPayments;
    if (!payments.length) return;
    const headers = ["Client Name", "Mobile", "Amount", "Mode", "Payment Date"];
    const rows = payments.map((s) => [
      `"${s.leadName.replace(/"/g, '""')}"`,
      `"${s.leadMobile}"`,
      s.amount,
      `"${s.modeName || "Standard"}"`,
      `"${new Date(s.paymentDate).toLocaleDateString("en-IN")}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `monthly-sales-report-${managerName.replace(/\s+/g, "-")}.csv`);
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
      `<text x="${paddingLeft}" y="30" fill="#ffffff" font-size="16" font-weight="bold">Monthly Sales Report - ${managerName}</text>`,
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
      link.setAttribute("download", `monthly-sales-chart-${managerName.replace(/\s+/g, "-")}.svg`);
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
              link.setAttribute("download", `monthly-sales-chart-${managerName.replace(/\s+/g, "-")}.png`);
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
      {/* Compact Dynamic Greeting Header */}
      <Card className="px-5 py-4 sm:px-6 relative overflow-hidden text-slate-900 dark:text-white border border-slate-200/80 dark:border-white/[0.08] shadow-sm min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {istGreeting}, {managerName}
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/25 shrink-0">
                <Users className="size-3" />
                <span>Manager</span>
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Manager Dashboard
            </p>
          </div>

          {istDateText && (
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              {istDateText}
            </div>
          )}
        </div>
      </Card>

      {/* STEP 1A: Target vs Achieved Milestone Card & Reminders Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch gap-5 sm:gap-6 min-w-0">
        {/* Monthly Target Milestone Card (7 cols) */}
        <Link
          href="/manager/history/payments"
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
                    Team targets vs real-time approved collections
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

        {/* Reminders & Notifications Tab Panel (5 cols) */}
        <div className="lg:col-span-5 min-w-0 flex flex-col h-full">
          <Card className="p-0 overflow-hidden flex flex-col h-[260px] lg:h-0 lg:min-h-full">
            {/* Tab Navigation Header */}
            <div className="px-2.5 py-2 bg-slate-100/70 dark:bg-white/[0.03] border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto pr-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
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
                      : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20"
                      }`}
                  >
                    {totalTabEvents}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`p-1.5 rounded-lg text-xs transition-colors shrink-0 cursor-pointer ${activeTab === "all"
                  ? "bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-white"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]"
                  }`}
                title={`View All (${allTabsCount})`}
                aria-label={`View All (${allTabsCount})`}
              >
                <Layers className="size-3.5" />
              </button>
            </div>

            {/* Tab Content Feed */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 divide-y divide-slate-150 dark:divide-white/[0.05]">
              {/* TAB 0: Announcements */}
              {activeTab === "announcements" && (
                <AnnouncementsFeed
                  items={remindersTab.targetAchievements}
                  formatINR={formatINR}
                />
              )}

              {/* TAB 1: Lead Reminders */}
              {(activeTab === "reminders" || activeTab === "all") && (
                <>
                  {remindersTab.leadReminders.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-1">
                      <Bell className="size-6 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium">No pending team reminders</p>
                      <span className="text-[11px] text-slate-500">
                        Callbacks scheduled by your agents will appear here.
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
                            {reminder.assignedToName && (
                              <span>• {reminder.assignedToName}</span>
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

              {/* TAB 2: Payments */}
              {activeTab === "payments" && (
                <>
                  {remindersTab.recentPayments.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-1">
                      <CreditCard className="size-6 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium">No recent approved payments</p>
                      <span className="text-[11px] text-slate-500">
                        Approved collections from your team will appear here.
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
                            {p.modeName || "Standard Mode"} {p.ownerName ? `• ${p.ownerName}` : ""}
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

              {/* TAB 3: Events */}
              {activeTab === "events" && (
                <>
                  {remindersTab.recentEvents.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-1">
                      <History className="size-6 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium">No operational events logged</p>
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

      {/* STEP 1B: 4-Column Operational KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 min-w-0">
        {/* Card 1: Payment (1 Days Ago vs Today) */}
        <Link
          href="/manager/history/payments"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Payment
                </span>
                <div className="p-2.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <IndianRupee className="size-4.5" />
                </div>
              </div>

              <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                ₹{formatINR(payment.totalApprovedAmount)}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium">
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  1 Days ago: <span className="font-bold text-slate-700 dark:text-slate-200">₹{formatINR(payment.yesterdayApprovedAmount)}</span>
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 truncate">
                  Today: <span className="font-bold">₹{formatINR(payment.todayApprovedAmount)}</span>
                </span>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5 text-xs flex-wrap">
              <span className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                Team Collection
              </span>
              <Badge tone="ok" className="shrink-0">
                {payment.totalApprovedCount} approved
              </Badge>
            </div>
          </Card>
        </Link>

        {/* Card 2: Clients (New, Active, Expired) */}
        <Link
          href="/manager/leads?status=CLIENT"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Clients
                </span>
                <div className="p-2.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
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
                    <div className="text-xl sm:text-2xl font-black text-cyan-600 dark:text-cyan-400 tracking-tight truncate">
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
                      className="stroke-amber-500 transition-all duration-500"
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
          href="/manager/leads?status=FOLLOW_UP"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Callback
                </span>
                <div className="p-2.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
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
                  <div className="text-xl sm:text-2xl font-black text-blue-500 dark:text-blue-400 tracking-tight truncate">
                    {callbacks.upcomingCallbacks}
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block truncate">
                    Upcoming
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span className="text-[11px] truncate">Team Callbacks</span>
              <Badge tone="warn" className="shrink-0">
                {callbacks.totalCallbacks} Total
              </Badge>
            </div>
          </Card>
        </Link>

        {/* Card 4: Followups (New, Pending, Updated) */}
        <Link
          href="/manager/leads?status=FOLLOW_UP"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all h-full min-w-0">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  Followups
                </span>
                <div className="p-2.5 rounded-full bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 shrink-0">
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
                      className="stroke-amber-500 transition-all duration-500"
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
              <span className="text-[11px] truncate">Team Followups</span>
              <Badge tone="info" className="shrink-0">
                {followups.totalFollowups} Total
              </Badge>
            </div>
          </Card>
        </Link>
      </div>

      {/* STEP 1C: Two Wide Snapshot Cards (Today Activity & Total Leads) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 min-w-0">
        {/* Today Activity Card */}
        <Link
          href="/manager/activity"
          className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-2xl min-w-0"
        >
          <Card className="h-full p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all min-w-0">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
                <FileText className="size-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                  Today Activity
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Daily database volume across supervised staff
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center min-w-0">
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] min-w-0">
                <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                  {todayActivity.allotedToday}
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block truncate">
                  Alloted
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] min-w-0">
                <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                  {todayActivity.transferredToday}
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block truncate">
                  Transferred
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] min-w-0">
                <div className="text-xl sm:text-2xl font-black text-cyan-600 dark:text-cyan-400 truncate">
                  {todayActivity.fetchedToday}
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block truncate">
                  Fetched
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] min-w-0">
                <div className="text-xl sm:text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] truncate">
                  {todayActivity.updatedToday}
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block truncate">
                  Updated
                </span>
              </div>
            </div>
          </Card>
        </Link>

        {/* Total Leads Card */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-full bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/20 shrink-0">
                <Layers className="size-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                  Total Leads
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Status distribution across assigned team leads
                </p>
              </div>
            </div>
            <Link
              href="/manager/leads"
              className="text-xs font-semibold text-[#4F6DF5] dark:text-[#60A5FA] hover:underline flex items-center gap-1 shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2 text-center min-w-0">
            <Link
              href="/manager/leads?status=UNREAD"
              className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] hover:border-[#4F6DF5]/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white group-hover:text-[#4F6DF5] truncate">
                {leadStatusStrip.unreadCount}
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Unread
              </span>
            </Link>

            <Link
              href="/manager/leads?status=READ"
              className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] hover:border-[#4F6DF5]/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white group-hover:text-[#4F6DF5] truncate">
                {leadStatusStrip.readCount}
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block truncate">
                Read
              </span>
            </Link>

            <Link
              href="/manager/leads?status=FOLLOW_UP"
              className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 hover:border-amber-500/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 truncate">
                {leadStatusStrip.followupCount}
              </div>
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400 mt-1 block truncate">
                Followup
              </span>
            </Link>

            <Link
              href="/manager/leads?status=TRIAL"
              className="p-3 rounded-xl bg-violet-500/5 border border-violet-500/20 hover:border-violet-500/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-violet-600 dark:text-violet-400 truncate">
                {leadStatusStrip.trialCount}
              </div>
              <span className="text-xs font-medium text-violet-600 dark:text-violet-400 mt-1 block truncate">
                Trial
              </span>
            </Link>

            <Link
              href="/manager/leads?status=CLIENT"
              className="p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20 hover:border-cyan-500/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-cyan-600 dark:text-cyan-400 truncate">
                {leadStatusStrip.clientCount}
              </div>
              <span className="text-xs font-medium text-cyan-600 dark:text-cyan-400 mt-1 block truncate">
                Client
              </span>
            </Link>

            <Link
              href="/manager/leads?status=DISPOSED"
              className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 hover:border-rose-500/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-rose-600 dark:text-rose-400 truncate">
                {leadStatusStrip.disposedCount}
              </div>
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400 mt-1 block truncate">
                Disposed
              </span>
            </Link>

            <Link
              href="/manager/leads?status=ALL"
              className="col-span-2 sm:col-span-2 xl:col-span-1 p-3 rounded-xl bg-[#4F6DF5]/5 border border-[#4F6DF5]/20 hover:border-[#4F6DF5]/40 transition-all min-w-0 group"
            >
              <div className="text-lg sm:text-xl font-black text-[#4F6DF5] dark:text-[#60A5FA] truncate">
                {leadStatusStrip.totalLeadsCount}
              </div>
              <span className="text-xs font-medium text-[#4F6DF5] dark:text-[#60A5FA] mt-1 block truncate">
                Total
              </span>
            </Link>
          </div>
        </Card>
      </div>

      {/* STEP 2: 2-Column Reports Row (New Followup Report & Lead Fetch Report) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 min-w-0">
        {/* CARD 1: New Followup Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            {/* Card Header matching managerOver2.jpg */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  New Followup
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Report</span>
              </div>

              {/* Dropdown Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <Select
                  value={followupEmployeeFilter}
                  onChange={(e) => setFollowupEmployeeFilter(e.target.value)}
                  className="w-auto min-w-[115px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">Employee</option>
                  {charts.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={followupTeamFilter}
                  onChange={(e) => setFollowupTeamFilter(e.target.value)}
                  className="w-auto min-w-[115px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">Team Wise</option>
                  {charts.teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </Select>

                <button
                  type="button"
                  className="p-1.5 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
                  title="Menu"
                >
                  <Menu className="size-4" />
                </button>
              </div>
            </div>

            {/* Followup Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              {/* Plot Area with Y-Axis Column and Bars */}
              <div className="relative flex-1 min-w-0 flex">
                {/* Y-Axis Column */}
                <div className="w-8 sm:w-10 flex flex-col justify-between text-right pr-2 text-xs text-slate-600 dark:text-slate-400 font-mono select-none shrink-0">
                  <span>{maxFollowupVal}</span>
                  <span>{Math.round(maxFollowupVal * 0.75)}</span>
                  <span>{Math.round(maxFollowupVal * 0.5)}</span>
                  <span>{Math.round(maxFollowupVal * 0.25)}</span>
                  <span>0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  {/* Background Grid Lines */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Bars Row */}
                  {filteredFollowupPoints.length === 0 ? (
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400">
                      <p className="text-xs font-semibold">No follow-up activity for selected filter.</p>
                      <span className="text-xs text-slate-500 mt-1">
                        Switch Employee or Team to view registered follow-ups.
                      </span>
                    </div>
                  ) : (
                    <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                      {filteredFollowupPoints.map((pt) => {
                        const heightPercent = Math.min(100, Math.max(8, (pt.count / maxFollowupVal) * 100));
                        const isHovered = hoveredFollowupKey === pt.key;

                        return (
                          <div
                            key={pt.key}
                            onMouseEnter={() => setHoveredFollowupKey(pt.key)}
                            onMouseLeave={() => setHoveredFollowupKey(null)}
                            className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[48px] h-full justify-end cursor-pointer"
                          >
                            {/* Hover Tooltip */}
                            {isHovered && (
                              <div className="absolute -top-10 z-30 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none">
                                {pt.label}: {pt.count} Followup{pt.count === 1 ? "" : "s"}
                              </div>
                            )}

                            {/* Bar */}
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
              {filteredFollowupPoints.length > 0 && (
                <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                  <div className="w-8 sm:w-10 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                    {filteredFollowupPoints.map((pt) => (
                      <span
                        key={pt.key}
                        className="flex-1 min-w-0 text-center text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate"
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
            <span>Team follow-up chronology</span>
            <span className="font-semibold text-[#4F6DF5] dark:text-[#60A5FA]">
              {filteredFollowupPoints.reduce((acc, curr) => acc + curr.count, 0)} total logged
            </span>
          </div>
        </Card>

        {/* CARD 2: Lead Fetch Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            {/* Card Header matching managerOver2.jpg */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Lead Fetch
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Report</span>
              </div>

              {/* Dropdown Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <Select
                  value={fetchEmployeeFilter}
                  onChange={(e) => setFetchEmployeeFilter(e.target.value)}
                  className="w-auto min-w-[115px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">Employee</option>
                  {charts.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={fetchTeamFilter}
                  onChange={(e) => setFetchTeamFilter(e.target.value)}
                  className="w-auto min-w-[115px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">Team Wise</option>
                  {charts.teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </Select>

                <button
                  type="button"
                  className="p-1.5 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
                  title="Menu"
                >
                  <Menu className="size-4" />
                </button>
              </div>
            </div>

            {/* Fetch Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              {/* Plot Area with Y-Axis Column and Bars */}
              <div className="relative flex-1 min-w-0 flex">
                {/* Y-Axis Column */}
                <div className="w-8 sm:w-10 flex flex-col justify-between text-right pr-2 text-xs text-slate-600 dark:text-slate-400 font-mono select-none shrink-0">
                  <span>{maxFetchVal}</span>
                  <span>{Math.round(maxFetchVal * 0.75)}</span>
                  <span>{Math.round(maxFetchVal * 0.5)}</span>
                  <span>{Math.round(maxFetchVal * 0.25)}</span>
                  <span>0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  {/* Background Grid Lines */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Clustered Bars Row */}
                  <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                    {filteredFetchPoints.map((pt) => {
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
                          {/* Hover Tooltip */}
                          {isHovered && (
                            <div className="absolute -top-12 z-30 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none">
                              <p className="underline">{pt.source}</p>
                              <p className="text-[#4F6DF5] dark:text-[#60A5FA]">Limit: {pt.fetchLimit}</p>
                              <p className="text-cyan-400 dark:text-cyan-600">
                                Today: {pt.todayFetched} | Total: {pt.totalFetched}
                              </p>
                            </div>
                          )}

                          {/* Clustered Pair */}
                          <div className="w-full flex items-end justify-center gap-0.5 h-full">
                            {/* Bar 1: Fetch Limit */}
                            <div
                              className="w-1/2 rounded-t-xs bg-[#4F6DF5] hover:brightness-110 transition-all duration-300"
                              style={{ height: `${limitHeight}%` }}
                            />
                            {/* Bar 2: Fetched Count */}
                            <div
                              className="w-1/2 rounded-t-xs bg-cyan-500 dark:bg-cyan-400 hover:brightness-110 transition-all duration-300"
                              style={{ height: `${fetchedHeight}%` }}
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
                <div className="w-8 sm:w-10 shrink-0" />
                <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                  {filteredFetchPoints.map((pt) => (
                    <span
                      key={pt.source}
                      className="flex-1 min-w-0 text-center text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate"
                      title={pt.source}
                    >
                      {getShortSource(pt.source)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Legend matching managerOver2.jpg */}
            <div className="pt-2 flex items-center justify-center gap-5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-[#4F6DF5]" />
                <span className="text-xs font-medium">Fetch Limit</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-cyan-500 dark:bg-cyan-400" />
                <span className="text-xs font-medium">Today Fetched</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* STEP 3: 2-Column Reports Row (Payment Daily Report & Calling Report) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0">
        {/* CARD 1: Payment Daily Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            {/* Card Header matching managerOver3.png */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Payment
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Daily Report</span>
              </div>

              {/* Dropdown Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <Select
                  value={paymentEmployeeFilter}
                  onChange={(e) => setPaymentEmployeeFilter(e.target.value)}
                  className="w-auto min-w-[130px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">Employee (All)</option>
                  {charts.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={paymentTeamFilter}
                  onChange={(e) => setPaymentTeamFilter(e.target.value)}
                  className="w-auto min-w-[115px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">Team Wise</option>
                  {charts.teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </Select>

                <button
                  type="button"
                  className="p-1.5 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
                  title="Menu"
                >
                  <Menu className="size-4" />
                </button>
              </div>
            </div>

            {/* Payment Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              {/* Plot Area with Y-Axis Column and Bars */}
              <div className="relative flex-1 min-w-0 flex">
                {/* Y-Axis Column */}
                <div className="w-14 sm:w-16 flex flex-col justify-between text-right pr-2 text-xs text-slate-600 dark:text-slate-400 font-mono select-none shrink-0">
                  <span>₹{formatINR(maxPaymentVal)}</span>
                  <span>₹{formatINR(Math.round(maxPaymentVal * 0.75))}</span>
                  <span>₹{formatINR(Math.round(maxPaymentVal * 0.5))}</span>
                  <span>₹{formatINR(Math.round(maxPaymentVal * 0.25))}</span>
                  <span>₹0</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  {/* Background Grid Lines */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Bars Row */}
                  {filteredPaymentPoints.length === 0 ? (
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400">
                      <p className="text-xs font-semibold">No payment collections for selected filter.</p>
                      <span className="text-xs text-slate-500 mt-1">
                        Approved team payment transactions will plot automatically.
                      </span>
                    </div>
                  ) : (
                    <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                      {filteredPaymentPoints.map((pt) => {
                        const heightPercent = Math.min(100, Math.max(8, (pt.amount / maxPaymentVal) * 100));
                        const isHovered = hoveredPaymentKey === pt.key;

                        return (
                          <div
                            key={pt.key}
                            onMouseEnter={() => setHoveredPaymentKey(pt.key)}
                            onMouseLeave={() => setHoveredPaymentKey(null)}
                            className="group relative flex flex-col items-center flex-1 min-w-0 max-w-[48px] h-full justify-end cursor-pointer"
                          >
                            {/* Hover Tooltip */}
                            {isHovered && (
                              <div className="absolute -top-10 z-30 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none">
                                {pt.label}: ₹{formatINR(pt.amount)}
                              </div>
                            )}

                            {/* Bar */}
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
              {filteredPaymentPoints.length > 0 && (
                <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                  <div className="w-14 sm:w-16 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                    {filteredPaymentPoints.map((pt) => (
                      <span
                        key={pt.key}
                        className="flex-1 min-w-0 text-center text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate"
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

          {/* Bottom Summary Bar matching managerOver3.png */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2.5 min-w-0">
            <div className="w-full sm:w-auto px-3.5 py-1.5 rounded-xl bg-[#4F6DF5]/10 border border-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] text-xs font-semibold text-center truncate">
              Target : Rs.{formatINR(target.targetAmount)}/-
            </div>
            <div className="w-full sm:w-auto px-4 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold text-center shrink-0">
              {target.achievementPercent}%
            </div>
            <div className="w-full sm:w-auto px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold text-center truncate">
              Achieved : Rs.{formatINR(target.achievedAmount)}/-
            </div>
          </div>
        </Card>

        {/* CARD 2: Calling Report */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            {/* Card Header matching managerOver3.png */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Calling
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Report</span>
              </div>

              {/* Caller Filter */}
              <div className="flex items-center gap-2 flex-wrap">
                <Select
                  value={callingEmployeeFilter}
                  onChange={(e) => setCallingEmployeeFilter(e.target.value)}
                  className="w-auto min-w-[145px] text-xs px-2.5 py-1.5 rounded-xl"
                >
                  <option value="ALL">All Callers / Staff</option>
                  {charts.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>

                <button
                  type="button"
                  className="p-1.5 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
                  title="Menu"
                >
                  <Menu className="size-4" />
                </button>
              </div>
            </div>

            {/* Calling Chart Body */}
            <div className="pt-6 pb-2 h-64 sm:h-72 flex flex-col justify-between">
              {/* Plot Area with Dual Y-Axes */}
              <div className="relative flex-1 min-w-0 flex">
                {/* Left Y-Axis: Calling Hours */}
                <div className="w-8 sm:w-10 flex flex-col justify-between text-right pr-2 text-xs text-slate-600 dark:text-slate-400 font-mono select-none shrink-0">
                  <span>{maxCallingHours}h</span>
                  <span>{Math.round(maxCallingHours * 0.75)}h</span>
                  <span>{Math.round(maxCallingHours * 0.5)}h</span>
                  <span>{Math.round(maxCallingHours * 0.25)}h</span>
                  <span>0h</span>
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="relative flex-1 min-w-0">
                  {/* Background Grid Lines */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-150 dark:border-white/[0.05]" />
                    <div className="border-b border-slate-200 dark:border-white/[0.1]" />
                  </div>

                  {/* Calling Data Bars */}
                  {filteredCallingPoints.length === 0 ? (
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400">
                      <p className="text-xs font-semibold">No call logs recorded yet.</p>
                      <span className="text-xs text-slate-500 mt-1">
                        Team telecaller activities will plot here automatically.
                      </span>
                    </div>
                  ) : (
                    <div className="relative z-10 h-full flex items-end justify-around gap-1 sm:gap-2 px-1">
                      {filteredCallingPoints.map((pt) => {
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
                              <div className="absolute -top-12 z-30 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold shadow-xl whitespace-nowrap animate-in fade-in zoom-in-95 pointer-events-none">
                                <p className="underline">{pt.label}</p>
                                <p className="text-slate-300 dark:text-slate-700">
                                  Hours: {pt.hours.toFixed(1)}h
                                </p>
                                <p className="text-cyan-400 dark:text-cyan-600">
                                  Connected: {pt.connectedCalls}
                                </p>
                              </div>
                            )}

                            <div className="w-full flex items-end justify-center gap-0.5 h-full">
                              {/* Calling Hours Bar */}
                              <div
                                className="w-1/2 rounded-t-xs bg-slate-400 dark:bg-slate-500 hover:brightness-110 transition-all duration-300"
                                style={{ height: `${hoursHeight}%` }}
                              />
                              {/* Connected Calls Bar */}
                              <div
                                className="w-1/2 rounded-t-xs bg-cyan-500 dark:bg-cyan-400 hover:brightness-110 transition-all duration-300"
                                style={{ height: `${callsHeight}%` }}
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
              {filteredCallingPoints.length > 0 && (
                <div className="flex pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
                  <div className="w-8 sm:w-10 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-around gap-1 sm:gap-2 px-1">
                    {filteredCallingPoints.map((pt) => (
                      <span
                        key={pt.key}
                        className="flex-1 min-w-0 text-center text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate"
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
            <div className="pt-2 flex items-center justify-between text-xs min-w-0">
              <span className="text-slate-600 dark:text-slate-400 truncate">Calling Hours</span>
              <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-xs bg-slate-400 dark:bg-slate-500" />
                  <span>Duration</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-xs bg-cyan-500 dark:bg-cyan-400" />
                  <span>Connected</span>
                </div>
              </div>
              <span className="font-semibold text-cyan-600 dark:text-cyan-400 truncate text-right">Connected Calls</span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Team calling telemetry</span>
            <span className="font-semibold text-[#4F6DF5] dark:text-[#60A5FA]">
              {charts.callingRecords.length} total call logs
            </span>
          </div>
        </Card>
      </div>

      {/* STEP 3: Interactive Tabbed Reports Section matching managerOver3.png */}
      <div className="space-y-4">
        {/* Reports Navigation Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveReportTab("leadReport")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${activeReportTab === "leadReport"
              ? "bg-[#4F6DF5] text-white shadow-md shadow-[#4F6DF5]/30"
              : "bg-white/70 dark:bg-[#0c1322]/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08]"
              }`}
          >
            <BarChart3 className="size-3.5" />
            <span>Lead Report</span>
          </button>

          <button
            onClick={() => setActiveReportTab("leadRecord")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${activeReportTab === "leadRecord"
              ? "bg-[#4F6DF5] text-white shadow-md shadow-[#4F6DF5]/30"
              : "bg-white/70 dark:bg-[#0c1322]/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08]"
              }`}
          >
            <FileText className="size-3.5" />
            <span>Lead Record</span>
          </button>

          <button
            onClick={() => setActiveReportTab("performance")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${activeReportTab === "performance"
              ? "bg-[#4F6DF5] text-white shadow-md shadow-[#4F6DF5]/30"
              : "bg-white/70 dark:bg-[#0c1322]/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08]"
              }`}
          >
            <Award className="size-3.5" />
            <span>Performance Report</span>
          </button>

          <button
            onClick={() => setActiveReportTab("monthlySales")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${activeReportTab === "monthlySales"
              ? "bg-[#4F6DF5] text-white shadow-md shadow-[#4F6DF5]/30"
              : "bg-white/70 dark:bg-[#0c1322]/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08]"
              }`}
          >
            <DollarSign className="size-3.5" />
            <span>Monthly Sales Report</span>
          </button>

          <button
            onClick={() => setActiveReportTab("leadBalance")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${activeReportTab === "leadBalance"
              ? "bg-[#4F6DF5] text-white shadow-md shadow-[#4F6DF5]/30"
              : "bg-white/70 dark:bg-[#0c1322]/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08]"
              }`}
          >
            <Scale className="size-3.5" />
            <span>Lead Balance Report</span>
          </button>
        </div>

        {/* TAB 1: Lead Report (Horizontal Bar Chart + Left Filter Panel) */}
        {activeReportTab === "leadReport" && (
          <Card className="p-5 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Filter Panel (3 of 12 cols) matching managerOver3.png */}
              <div className="lg:col-span-3 space-y-4 p-4 rounded-xl bg-slate-50/80 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    Filters
                  </span>
                  {isReportFilterActive && (
                    <button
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
                    {charts.knownSources.map((src) => (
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
                      className="w-full text-xs px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#4F6DF5]"
                    />
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={(e) => setReportEndDate(e.target.value)}
                      placeholder="To"
                      className="w-full text-xs px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#4F6DF5]"
                    />
                  </div>
                </div>

                {/* Lead Owner / Employee */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Employee
                  </label>
                  <Select
                    value={reportEmployeeFilter}
                    onChange={(e) => setReportEmployeeFilter(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-xl"
                  >
                    <option value="ALL">All Employee</option>
                    {charts.employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </Select>
                </div>

                {/* Team */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Team
                  </label>
                  <Select
                    value={reportTeamFilter}
                    onChange={(e) => setReportTeamFilter(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-xl"
                  >
                    <option value="ALL">All Teams</option>
                    {charts.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {/* Right Horizontal Bar Chart Panel (9 of 12 cols) matching managerOver3.png */}
              <div className="lg:col-span-9 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/[0.06]">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Total Leads : <span className="text-[#4F6DF5] dark:text-[#60A5FA] font-black">{filteredReportLeads.length}</span>
                  </h3>
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                    Live Disposition Breakdown
                  </span>
                </div>

                {/* Horizontal Bars Stack */}
                <div className="space-y-1.5 pt-1">
                  {horizontalBarData.map((item) => {
                    const widthPercent = (item.count / maxHorizontalCount) * 100;
                    const isHovered = hoveredLeadBarLabel === item.label;

                    return (
                      <div
                        key={item.label}
                        onMouseEnter={() => setHoveredLeadBarLabel(item.label)}
                        onMouseLeave={() => setHoveredLeadBarLabel(null)}
                        className="group flex items-center text-xs relative cursor-pointer hover:bg-slate-50/60 dark:hover:bg-white/[0.02] py-0.5 px-1 rounded-md transition-colors"
                      >
                        {/* Left Label */}
                        <div className="w-24 sm:w-36 text-right pr-3 text-xs font-medium text-slate-600 dark:text-slate-300 truncate shrink-0">
                          {item.label}
                        </div>

                        {/* Bar Track & Fill */}
                        <div className="flex-1 h-3.5 bg-slate-100 dark:bg-slate-800/80 rounded-r-md overflow-hidden relative min-w-0">
                          <div
                            className="h-full bg-[#4F6DF5] group-hover:bg-[#60A5FA] rounded-r-md transition-all duration-500 shadow-sm"
                            style={{ width: `${widthPercent}%` }}
                          />
                        </div>

                        {/* Right Count Label */}
                        <div className="w-10 text-left pl-2 text-xs font-mono font-bold text-slate-700 dark:text-slate-300 shrink-0">
                          {item.count}
                        </div>

                        {/* Hover Tooltip */}
                        {isHovered && (
                          <div className="absolute left-32 sm:left-40 z-30 px-2.5 py-1 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold shadow-xl whitespace-nowrap pointer-events-none animate-in fade-in">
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

                {/* Scale Axis Line across bottom matching screenshot */}
                <div className="pt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono border-t border-slate-150 dark:border-white/[0.05] pl-24 sm:pl-36 pr-10">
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
                  className="w-auto min-w-[145px] text-xs px-3 py-2 rounded-xl"
                >
                  <option value="ALL">Lead Source wise</option>
                  {charts.knownSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Team Filter */}
              {charts.teams.length > 0 && (
                <div className="relative">
                  <Select
                    value={reportTeamFilter}
                    onChange={(e) => setReportTeamFilter(e.target.value)}
                    className="w-auto min-w-[120px] text-xs px-3 py-2 rounded-xl"
                  >
                    <option value="ALL">All Teams</option>
                    {charts.teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {/* Employee Filter */}
              {charts.employees.length > 0 && (
                <div className="relative">
                  <Select
                    value={reportEmployeeFilter}
                    onChange={(e) => setReportEmployeeFilter(e.target.value)}
                    className="w-auto min-w-[140px] text-xs px-3 py-2 rounded-xl"
                  >
                    <option value="ALL">All Employees</option>
                    {charts.employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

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
                    <th className="pb-2.5 font-semibold">Assigned To</th>
                    <th className="pb-2.5 font-semibold text-right">Updated At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-white/[0.05]">
                  {filteredReportLeads.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-600 dark:text-slate-400">
                        No lead records found for current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredReportLeads.slice(0, 15).map((l) => (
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
                        <td className="py-2.5 text-slate-600 dark:text-slate-300">{l.allotToName || "Unassigned"}</td>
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
                {managerName} (Team Leader / Manager) • {leadReport.performance.length} Supervised Staff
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
                <tbody className="divide-y divide-slate-150 dark:divide-white/[0.05]">
                  {leadReport.performance.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-600 dark:text-slate-400">
                        No subordinates found in team perimeter.
                      </td>
                    </tr>
                  ) : (
                    leadReport.performance.map((p) => {
                      const perf = performerTargetMap.get(p.id);
                      const targetAmt = perf?.targetAmount ?? 0;
                      const achievedAmt = perf?.achievedAmount ?? p.salesAmount;
                      const achPercent = perf?.achievementPercent ?? (targetAmt > 0 ? Math.round((achievedAmt / targetAmt) * 100) : 0);

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors align-top">
                          {/* Column 1: Employee info */}
                          <td className="py-3.5 pr-4">
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-900 dark:text-white text-xs">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                {p.teamName || "General Unit"}
                              </div>
                            </div>
                          </td>

                          {/* Column 2: Lead Assigned */}
                          <td className="py-3.5 pr-4">
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              Fetched: <span className="font-semibold text-slate-800 dark:text-slate-200">{p.fetches}</span>
                            </div>
                          </td>

                          {/* Column 3: Lead Updated */}
                          <td className="py-3.5 pr-4">
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {p.followups}
                            </div>
                          </td>

                          {/* Column 4: Callback */}
                          <td className="py-3.5 pr-4">
                            <div className="space-y-0.5 text-xs">
                              <div className="text-slate-600 dark:text-slate-300">
                                Assigned: <span className="font-semibold text-slate-800 dark:text-slate-200">{p.assignedLeads}</span>
                              </div>
                            </div>
                          </td>

                          {/* Column 5: Followups */}
                          <td className="py-3.5 pr-4">
                            <div className="space-y-0.5 text-xs">
                              <div className="text-slate-600 dark:text-slate-300">
                                Logged: <span className="font-semibold text-slate-800 dark:text-slate-200">{p.followups}</span>
                              </div>
                            </div>
                          </td>

                          {/* Column 6: Payment */}
                          <td className="py-3.5 pr-4">
                            <div className="space-y-0.5 text-xs">
                              <div className="text-slate-600 dark:text-slate-300">
                                Approved: <span className="font-semibold text-emerald-600 dark:text-emerald-400">Rs. {formatINR(p.salesAmount)}/-</span>
                              </div>
                            </div>
                          </td>

                          {/* Column 7: Target */}
                          <td className="py-3.5 pr-4 min-w-[150px]">
                            <div className="space-y-1 text-xs">
                              <div className="text-slate-600 dark:text-slate-300">
                                Target: <span className="font-semibold text-slate-800 dark:text-slate-200">Rs. {formatINR(targetAmt)}/-</span>
                              </div>
                              <div className="text-slate-500 dark:text-slate-400">
                                Achieved: <span className="font-semibold text-slate-700 dark:text-slate-300">Rs. {formatINR(achievedAmt)}/-</span>
                              </div>
                              <div className="flex items-center gap-2 pt-0.5">
                                <div className="flex-1 bg-slate-200 dark:bg-white/[0.1] h-1.5 rounded-full overflow-hidden">
                                  <div
                                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                                    style={{ width: `${Math.min(100, achPercent)}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                  {achPercent}%
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Column 8: Client */}
                          <td className="py-3.5 pr-4">
                            <div className="space-y-0.5 text-xs">
                              <div className="text-slate-600 dark:text-slate-300">
                                Handled: <span className="font-semibold text-slate-800 dark:text-slate-200">{p.assignedLeads}</span>
                              </div>
                            </div>
                          </td>

                          {/* Column 9: Action */}
                          <td className="py-3.5">
                            <div className="flex flex-col gap-1.5 shrink-0">
                              <Link
                                href="/manager/history/payments"
                                className="px-3.5 py-1 rounded-full text-[11px] font-bold text-center bg-[#14b8a6] hover:bg-[#0d9488] text-white shadow-xs transition-colors"
                              >
                                Payment
                              </Link>
                              <Link
                                href="/manager/leads"
                                className="px-3.5 py-1 rounded-full text-[11px] font-bold text-center bg-[#4F6DF5] hover:bg-[#3d5bd9] text-white shadow-xs transition-colors"
                              >
                                Performance
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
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

            {/* Approved Collections Summary (Preserving Existing Data Flow) */}
            <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#4F6DF5]/10 border border-[#4F6DF5]/20">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#4F6DF5] dark:text-[#60A5FA]">Target</span>
                <div className="text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] mt-1">
                  ₹{formatINR(target.targetAmount)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Approved Collection
                </span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                  ₹{formatINR(target.achievedAmount)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.06]">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">Total Transactions</span>
                <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  {payment.totalApprovedCount}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* TAB 5: Lead Balance Report */}
        {activeReportTab === "leadBalance" && (
          <Card className="p-5 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-slate-200/80 dark:border-white/[0.06]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Lead Balance & Quota Report</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Team allotment reserves and available fetch quotas</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.06]">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">Total Team Leads</span>
                <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  {leadReport.balance.totalLeads}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Unallotted Pool
                </span>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                  {leadReport.balance.unallottedLeads}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#4F6DF5]/10 border border-[#4F6DF5]/20">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#4F6DF5] dark:text-[#60A5FA]">
                  Allotted Staff Leads
                </span>
                <div className="text-2xl font-black text-[#4F6DF5] dark:text-[#60A5FA] mt-1">
                  {leadReport.balance.allottedLeads}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                  Available Fetch Quota
                </span>
                <div className="text-2xl font-black text-cyan-600 dark:text-cyan-400 mt-1">
                  {leadReport.balance.totalAvailableFetchQuota}
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* STEP 4: Profile Best Performer Leaderboards Grid (Dynamic from EMPLOYEE_GRAPH_CONFIGS) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0">
        {leaderboards.configuredCards && leaderboards.configuredCards.length > 0 ? (
          leaderboards.configuredCards.map((card) => (
            <LeaderboardCard
              key={card.id}
              title={card.title}
              items={card.items}
              formatINR={formatINR}
            />
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-slate-600 dark:text-slate-400 bg-white/50 dark:bg-slate-900/40 rounded-2xl border border-slate-200/80 dark:border-white/[0.08]">
            No active profile graphs configured.
          </div>
        )}
      </div>
    </div>
  );
}
