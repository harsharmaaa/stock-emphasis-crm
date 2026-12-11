"use client";

import { useState, useMemo } from "react";
import { AlertCircle, Check, Search } from "lucide-react";
import {
  createProductGroupAction,
  updateProductGroupAction,
} from "./actions";
import type { ProductGroupItemDTO, ProductOptionDTO } from "./types";
import { Modal, Field, Input, Textarea, Button } from "@/src/components/ui";

interface ProductGroupModalProps {
  group: ProductGroupItemDTO | null;
  availableProducts: ProductOptionDTO[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (savedGroup: ProductGroupItemDTO, isEdit: boolean) => void;
}

export function ProductGroupModal({
  group,
  availableProducts,
  isOpen,
  onClose,
  onSuccess,
}: ProductGroupModalProps) {
  const isEditing = Boolean(group);

  const [name, setName] = useState(group?.name || "");
  const [description, setDescription] = useState(group?.description || "");
  const [selectedIds, setSelectedIds] = useState<string[]>(
    () => group?.products.map((p) => p.id) || []
  );
  const [productSearch, setProductSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Merge active products with any inactive products currently linked to this group
  const allSelectableProducts = useMemo(() => {
    const map = new Map<string, ProductOptionDTO>();
    for (const p of availableProducts) {
      map.set(p.id, p);
    }
    if (group) {
      for (const p of group.products) {
        if (!map.has(p.id)) {
          map.set(p.id, p);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [availableProducts, group]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return allSelectableProducts;
    return allSelectableProducts.filter((p) =>
      p.name.toLowerCase().includes(q)
    );
  }, [allSelectableProducts, productSearch]);

  const toggleProduct = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSelectAll = () => {
    setSelectedIds(allSelectableProducts.map((p) => p.id));
  };

  const handleClearAll = () => {
    setSelectedIds([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setErrorMsg("Group Name is required (minimum 2 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        description: description.trim() || null,
        productIds: selectedIds,
      };

      const res =
        isEditing && group
          ? await updateProductGroupAction(group.id, payload)
          : await createProductGroupAction(payload);

      if (!res.success || !res.group) {
        setErrorMsg(
          res.error ||
            `Failed to ${isEditing ? "update" : "create"} product group.`
        );
        return;
      }

      onSuccess(res.group, isEditing);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Product Group" : "Add Product Group"}
      description="Group advisory/trading products together for quick selection and organization."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <Field label="Group Name" required>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., all, Equity Intraday, Option Pack"
            autoFocus
          />
        </Field>

        <Field label="Description" description="Optional notes about this product group.">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description..."
            rows={2}
          />
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-foreground">
              Associated Products ({selectedIds.length} selected)
            </label>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSelectAll}
                disabled={allSelectableProducts.length === 0}
              >
                Select All
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearAll}
                disabled={selectedIds.length === 0}
              >
                Clear All
              </Button>
            </div>
          </div>

          <div className="relative">
            <Input
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Filter products..."
              className="pl-8"
            />
            <Search className="size-3.5 text-muted-foreground absolute left-3 top-3 pointer-events-none" />
          </div>

          <div className="max-h-56 overflow-y-auto rounded-xl border border-border bg-slate-50/60 dark:bg-white/[0.02] p-2 space-y-1">
            {filteredProducts.length > 0 ? (
              filteredProducts.map((product) => {
                const isChecked = selectedIds.includes(product.id);
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => toggleProduct(product.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      isChecked
                        ? "bg-[var(--brand)]/10 text-foreground border border-[var(--brand)]/30"
                        : "hover:bg-slate-100 dark:hover:bg-white/[0.05] text-foreground border border-transparent"
                    }`}
                  >
                    <span className="font-medium truncate">
                      {product.name}
                      {!product.isActive && (
                        <span className="ml-1.5 text-[10px] text-muted-foreground">
                          (Inactive)
                        </span>
                      )}
                    </span>
                    <span
                      className={`size-4 rounded flex items-center justify-center shrink-0 border ${
                        isChecked
                          ? "bg-[var(--brand)] border-[var(--brand)] text-white"
                          : "border-slate-300 dark:border-slate-600"
                      }`}
                    >
                      {isChecked && <Check className="size-3 stroke-[2.5]" />}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="py-6 text-center text-xs text-muted-foreground">
                {allSelectableProducts.length === 0
                  ? "No products available yet. Create products first."
                  : "No matching products found."}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting}>
            {isEditing ? "Save Changes" : "Create Group"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
