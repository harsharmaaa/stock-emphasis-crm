"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Edit2,
  Trash2,
  Search,
} from "lucide-react";
import { ProductGroupModal } from "./product-group-modal";
import { deleteProductGroupAction } from "./actions";
import type { ProductGroupItemDTO, ProductOptionDTO } from "./types";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Input,
  ConfirmDialog,
  EmptyState,
  useToast,
} from "@/src/components/ui";

interface ProductGroupsClientProps {
  initialGroups: ProductGroupItemDTO[];
  availableProducts: ProductOptionDTO[];
}

export function ProductGroupsClient({
  initialGroups,
  availableProducts,
}: ProductGroupsClientProps) {
  const [groups, setGroups] = useState<ProductGroupItemDTO[]>(initialGroups);
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ProductGroupItemDTO | null>(
    null
  );

  // Delete Confirm state
  const [confirmDeleteGroup, setConfirmDeleteGroup] =
    useState<ProductGroupItemDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const toast = useToast();

  const handleOpenAdd = () => {
    setEditingGroup(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (group: ProductGroupItemDTO) => {
    setEditingGroup(group);
    setIsModalOpen(true);
  };

  const handleSaveSuccess = (
    savedGroup: ProductGroupItemDTO,
    isEdit: boolean
  ) => {
    setGroups((prev) => {
      const idx = prev.findIndex((g) => g.id === savedGroup.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = savedGroup;
        return next;
      }
      return [savedGroup, ...prev];
    });
    toast.success(
      "Saved successfully",
      `Product group "${savedGroup.name}" ${isEdit ? "updated" : "created"} successfully.`
    );
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDeleteGroup) return;
    setIsDeleting(true);
    try {
      const res = await deleteProductGroupAction(confirmDeleteGroup.id);
      if (res.success) {
        setGroups((prev) =>
          prev.filter((g) => g.id !== confirmDeleteGroup.id)
        );
        toast.success(
          "Deleted",
          `Product group "${confirmDeleteGroup.name}" deleted.`
        );
        setConfirmDeleteGroup(null);
      } else {
        toast.error(
          "Delete failed",
          res.error || "Failed to delete product group."
        );
      }
    } catch (err: unknown) {
      toast.error(
        "Error",
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.products.some((p) => p.name.toLowerCase().includes(q))
    );
  }, [groups, searchQuery]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header bar */}
      <PageHeader
        title="Product Groups"
        description="Organize advisory and trading products into reusable groups."
        actions={
          <div className="flex items-center gap-2.5">
            <Link href="/admin/settings/configuration">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="size-3.5" />
                Go Back
              </Button>
            </Link>
            <Button
              variant="primary"
              size="sm"
              leftIcon="Plus"
              onClick={handleOpenAdd}
            >
              Add
            </Button>
          </div>
        }
      />

      {/* Search Bar */}
      <Card className="p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by group or product name..."
            className="pl-8"
          />
          <Search className="size-3.5 text-muted-foreground absolute left-3 top-3 pointer-events-none" />
        </div>
        <div className="text-xs text-muted-foreground">
          {filteredGroups.length}{" "}
          {filteredGroups.length === 1 ? "group" : "groups"}
        </div>
      </Card>

      {/* Product Groups Table */}
      {filteredGroups.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-slate-50/70 dark:bg-white/[0.03] text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4 w-14">#</th>
                  <th className="py-3 px-4 min-w-[180px]">Name</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4 text-right w-28">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filteredGroups.map((group, idx) => (
                  <tr
                    key={group.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors align-top"
                  >
                    <td className="py-3.5 px-4 font-mono text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-foreground">
                        {group.name}
                      </div>
                      {group.description && (
                        <p className="text-[11px] text-muted-foreground mt-0.5 max-w-xs">
                          {group.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {group.products.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {group.products.map((product) => (
                            <div
                              key={product.id}
                              className="flex items-center gap-1.5 text-foreground"
                            >
                              <span className="size-1.5 rounded-full bg-[var(--brand)] shrink-0" />
                              <span>{product.name}</span>
                              {!product.isActive && (
                                <Badge tone="warn">Inactive</Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground italic">
                          No products assigned
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(group)}
                          title="Edit Product Group"
                          aria-label={`Edit ${group.name}`}
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteGroup(group)}
                          title="Delete Product Group"
                          aria-label={`Delete ${group.name}`}
                          className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="p-8">
          <EmptyState
            icon="Inbox"
            title={
              searchQuery.trim()
                ? "No matching product groups"
                : "No product groups yet"
            }
            description={
              searchQuery.trim()
                ? "Try adjusting your search query."
                : "Create your first product group to organize products together."
            }
            actionLabel={!searchQuery.trim() ? "+ Add Product Group" : undefined}
            onAction={!searchQuery.trim() ? handleOpenAdd : undefined}
          />
        </Card>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <ProductGroupModal
          key={editingGroup?.id || "new"}
          group={editingGroup}
          availableProducts={availableProducts}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleSaveSuccess}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(confirmDeleteGroup)}
        onClose={() => setConfirmDeleteGroup(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Product Group?"
        description={
          confirmDeleteGroup
            ? `Are you sure you want to delete "${confirmDeleteGroup.name}"? Products themselves will not be deleted.`
            : ""
        }
        confirmText="Delete"
        tone="danger"
        loading={isDeleting}
      />
    </div>
  );
}
