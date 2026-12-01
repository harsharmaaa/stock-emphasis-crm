"use client";

import { useState } from "react";
import type { StockLeadItem } from "./actions";
import { logEmployeeFollowUpAction } from "./actions";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  EmptyState,
  Tabs,
  Modal,
  Field,
  Input,
  Textarea,
} from "@/src/components/ui";
import {
  Boxes,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Building,
} from "lucide-react";

interface EmployeeStocksClientProps {
  initialStocks: StockLeadItem[];
  teamName: string;
}

const CATEGORY_TABS = [
  { id: "ALL", label: "All Items" },
  { id: "RAW_MATERIALS", label: "Raw Materials" },
  { id: "FINISHED_GOODS", label: "Finished Goods" },
  { id: "TRANSIT_BATCH", label: "Transit Batches" },
  { id: "CLIENT_LEAD", label: "Client Leads" },
] as const;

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
      setActionSuccess(
        `Follow-up recorded in activity log for ${selectedStock.sku}.`
      );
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
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <Boxes className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Assigned Stocks & Leads</span>
          </span>
        }
        description={`Department inventory allocations and lead inquiries for ${teamName}`}
        actions={
          <Badge tone="info" className="font-mono">
            {filteredStocks.length} of {stocks.length} Items Listed
          </Badge>
        }
      />

      {/* Filter and Search Bar */}
      <Card className="p-3 sm:p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by SKU, stock name, warehouse aisle, or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto">
          <Filter className="size-4 text-muted-foreground shrink-0 hidden md:block" />
          <Tabs
            mode="filter"
            label="Filter stock items by category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            items={CATEGORY_TABS}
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
                className="p-5 flex flex-col justify-between space-y-4 hover:border-[#4F6DF5]/35 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Badge tone="info" className="font-mono font-bold">
                      {item.sku}
                    </Badge>
                    <Badge tone={statusTone} className="text-[10px]">
                      {item.status.replace("_", " ")}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-foreground line-clamp-1">
                      {item.title}
                    </h3>
                    <span className="text-[11px] text-muted-foreground font-medium">
                      Category: {item.category.replace("_", " ")}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-border/70 text-xs">
                    <div className="flex items-center justify-between text-foreground">
                      <span className="text-muted-foreground">Stock Count:</span>
                      <span className="font-bold font-mono">
                        {item.quantity} {item.unit}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-foreground">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <MapPin className="size-3" />
                        <span>Location:</span>
                      </span>
                      <span className="font-mono">{item.location}</span>
                    </div>

                    {item.leadContact && (
                      <div className="flex items-center justify-between text-foreground">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Building className="size-3" />
                          <span>Client / Lead:</span>
                        </span>
                        <span className="text-[#4F6DF5] dark:text-[#60A5FA] font-medium truncate max-w-[150px]">
                          {item.leadContact}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-border/70 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground font-mono">
                    Last: {item.lastInspected}
                  </span>

                  <Button
                    type="button"
                    variant="sec"
                    size="sm"
                    leftIcon="Plus"
                    onClick={() => handleOpenFollowUp(item)}
                  >
                    Log Follow-up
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
          selectedStock
            ? `${selectedStock.title} (${selectedStock.location})`
            : undefined
        }
        size="md"
      >
        <div className="space-y-4">
          {actionSuccess && (
            <div
              role="status"
              className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
            >
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
            >
              <AlertTriangle className="size-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <form onSubmit={handleSaveFollowUp} className="space-y-4">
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

            <div className="modal-footer">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedStock(null)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="grad"
                size="sm"
                loading={isSubmitting}
                loadingText="Saving..."
              >
                Save to Activity Stream
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
