"use client";

import { useState } from "react";
import type { StockLeadItem } from "./actions";
import { logEmployeeFollowUpAction } from "./actions";
import {
  Boxes,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Plus,
  MapPin,
  Building,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Tabs,
  EmptyState,
  Modal,
  Field,
  Input,
  Textarea,
} from "@/src/components/ui";

interface EmployeeStocksClientProps {
  initialStocks: StockLeadItem[];
  teamName: string;
}

const CATEGORY_TABS = [
  { label: "All Items", value: "ALL" },
  { label: "Raw Materials", value: "RAW_MATERIALS" },
  { label: "Finished Goods", value: "FINISHED_GOODS" },
  { label: "Transit Batches", value: "TRANSIT_BATCH" },
  { label: "Client Leads", value: "CLIENT_LEAD" },
];

export function EmployeeStocksClient({
  initialStocks,
  teamName,
}: EmployeeStocksClientProps) {
  const [stocks] = useState<StockLeadItem[]>(initialStocks);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Follow-up modal state
  const [selectedStock, setSelectedStock] = useState<StockLeadItem | null>(null);
  const [followUpSubject, setFollowUpSubject] = useState("");
  const [followUpDetails, setFollowUpDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredStocks = stocks.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.sku.toLowerCase().includes(search.toLowerCase()) ||
      item.location.toLowerCase().includes(search.toLowerCase()) ||
      (item.leadContact &&
        item.leadContact.toLowerCase().includes(search.toLowerCase()));

    const matchesCategory =
      categoryFilter === "ALL" ? true : item.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const handleOpenFollowUp = (stock: StockLeadItem) => {
    setSelectedStock(stock);
    setFollowUpSubject(`Inspection note for ${stock.sku}`);
    setFollowUpDetails("");
    setActionSuccess(null);
    setActionError(null);
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStock) return;

    setIsSubmitting(true);
    setActionSuccess(null);
    setActionError(null);

    const res = await logEmployeeFollowUpAction({
      title: followUpSubject,
      details: followUpDetails,
      referenceItem: selectedStock.sku,
    });

    setIsSubmitting(false);

    if (res.success) {
      setActionSuccess(`Follow-up recorded in activity log for ${selectedStock.sku}.`);
      setTimeout(() => {
        setSelectedStock(null);
        setActionSuccess(null);
      }, 1500);
    } else {
      setActionError(res.error || "Failed to log follow-up.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title={
          <span className="flex items-center gap-2.5">
            <Boxes className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Assigned Stocks &amp; Leads</span>
          </span>
        }
        description={`Department inventory allocations and lead inquiries for ${teamName}`}
        className="pt-1"
        actions={
          <Badge tone="info" className="font-mono">
            {filteredStocks.length} of {stocks.length} Items Listed
          </Badge>
        }
      />

      {/* Filter and Search Bar */}
      <Card className="p-3.5 flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by SKU, stock name, warehouse aisle, or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="size-4 text-slate-500 dark:text-slate-400 shrink-0 hidden md:block" />
          <Tabs
            mode="filter"
            label="Filter stock items by category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            items={CATEGORY_TABS.map((t) => ({ id: t.value, label: t.label }))}
            className="w-full md:w-auto"
          />
        </div>
      </Card>

      {/* Stock Cards Grid */}
      {filteredStocks.length === 0 ? (
        <EmptyState
          icon="Inbox"
          title="No stock or lead items match your filter."
          description='Try adjusting your search terms or selecting "All Items".'
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStocks.map((item) => {
            const statusTone =
              item.status === "IN_STOCK"
                ? "ok"
                : item.status === "LOW_STOCK"
                ? "warn"
                : "info";

            return (
              <Card
                key={item.id}
                className="p-5 flex flex-col justify-between space-y-4 hover:border-[#4F6DF5]/35 dark:hover:border-[#60A5FA]/35 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono font-bold text-[#4F6DF5] dark:text-[#60A5FA] px-2 py-0.5 rounded-lg bg-[#DBEAFE]/70 dark:bg-[#4F6DF5]/15 border border-[#4F6DF5]/20 dark:border-[#60A5FA]/25">
                      {item.sku}
                    </span>
                    <Badge tone={statusTone} className="text-[10px]">
                      {item.status.replace("_", " ")}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                      {item.title}
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      Category: {item.category.replace("_", " ")}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[var(--line)] text-xs">
                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400">Stock Count:</span>
                      <span className="font-bold text-slate-900 dark:text-white font-mono">
                        {item.quantity} {item.unit}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <MapPin className="size-3 text-slate-400 dark:text-slate-500" />
                        <span>Location:</span>
                      </span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">
                        {item.location}
                      </span>
                    </div>

                    {item.leadContact && (
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Building className="size-3 text-slate-400 dark:text-slate-500" />
                          <span>Client / Lead:</span>
                        </span>
                        <span className="text-[#4F6DF5] dark:text-[#60A5FA] font-medium truncate max-w-[150px]">
                          {item.leadContact}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    Last: {item.lastInspected}
                  </span>

                  <Button
                    variant="sec"
                    size="sm"
                    onClick={() => handleOpenFollowUp(item)}
                  >
                    <Plus className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA]" />
                    <span>Log Follow-up</span>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Follow-up Note Modal */}
      <Modal
        open={Boolean(selectedStock)}
        onClose={() => !isSubmitting && setSelectedStock(null)}
        title={selectedStock ? `Log Follow-up on ${selectedStock.sku}` : ""}
        description={
          selectedStock ? `${selectedStock.title} (${selectedStock.location})` : undefined
        }
        size="md"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedStock(null)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="employee-stock-followup-form"
              variant="grad"
              size="sm"
              loading={isSubmitting}
              loadingText="Saving..."
            >
              Save to Activity Stream
            </Button>
          </>
        }
      >
        {selectedStock && (
          <div className="space-y-4">
            {actionSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="size-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form id="employee-stock-followup-form" onSubmit={handleSaveFollowUp} className="space-y-4">
              <Field label="Subject / Summary" required>
                <Input
                  type="text"
                  required
                  value={followUpSubject}
                  onChange={(e) => setFollowUpSubject(e.target.value)}
                />
              </Field>

              <Field label="Inspection / Follow-up Notes" required>
                <Textarea
                  rows={3}
                  required
                  placeholder="Describe quantity confirmed, physical condition, packaging status, or client conversation..."
                  value={followUpDetails}
                  onChange={(e) => setFollowUpDetails(e.target.value)}
                />
              </Field>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
