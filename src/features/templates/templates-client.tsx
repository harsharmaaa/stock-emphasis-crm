"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Edit2,
  Trash2,
  Search,
  Mail,
  Paperclip,
  Hash,
} from "lucide-react";
import { TemplateModal } from "./template-modal";
import { deleteTemplateAction } from "./actions";
import { TEMPLATE_TYPES, type TemplateItemDTO } from "./types";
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

interface TemplatesClientProps {
  initialTemplates: TemplateItemDTO[];
}

function getTypeTone(type: string): "info" | "ok" | "warn" {
  switch (type.toUpperCase()) {
    case "WHATSAPP":
      return "ok";
    case "EMAIL":
      return "warn";
    default:
      return "info";
  }
}

export function TemplatesClient({ initialTemplates }: TemplatesClientProps) {
  const [templates, setTemplates] =
    useState<TemplateItemDTO[]>(initialTemplates);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] =
    useState<TemplateItemDTO | null>(null);

  // Delete Confirm state
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] =
    useState<TemplateItemDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const toast = useToast();

  const handleOpenAdd = () => {
    setEditingTemplate(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (template: TemplateItemDTO) => {
    setEditingTemplate(template);
    setIsModalOpen(true);
  };

  const handleSaveSuccess = (
    savedTemplate: TemplateItemDTO,
    isEdit: boolean
  ) => {
    setTemplates((prev) => {
      const idx = prev.findIndex((t) => t.id === savedTemplate.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = savedTemplate;
        return next;
      }
      return [savedTemplate, ...prev];
    });
    toast.success(
      "Saved successfully",
      `Template "${savedTemplate.title}" ${isEdit ? "updated" : "created"} successfully.`
    );
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDeleteTemplate) return;
    setIsDeleting(true);
    try {
      const res = await deleteTemplateAction(confirmDeleteTemplate.id);
      if (res.success) {
        setTemplates((prev) =>
          prev.filter((t) => t.id !== confirmDeleteTemplate.id)
        );
        toast.success(
          "Deleted",
          `Template "${confirmDeleteTemplate.title}" deleted.`
        );
        setConfirmDeleteTemplate(null);
      } else {
        toast.error("Delete failed", res.error || "Failed to delete template.");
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

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      const matchesType =
        typeFilter === "ALL" || t.type.toUpperCase() === typeFilter;
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        (t.dltTemplateId || "").toLowerCase().includes(q) ||
        (t.mailFrom || "").toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [templates, searchQuery, typeFilter]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header bar */}
      <PageHeader
        title="Templates"
        description="Manage SMS, DLT, WhatsApp, Email, and Call Update message templates."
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

      {/* Search & Type Filter Bar */}
      <Card className="p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, body, DLT ID..."
            className="pl-8"
          />
          <Search className="size-3.5 text-muted-foreground absolute left-3 top-3 pointer-events-none" />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant={typeFilter === "ALL" ? "primary" : "ghost"}
            size="sm"
            onClick={() => setTypeFilter("ALL")}
          >
            All
          </Button>
          {TEMPLATE_TYPES.map((t) => (
            <Button
              key={t}
              variant={typeFilter === t ? "primary" : "ghost"}
              size="sm"
              onClick={() => setTypeFilter(t)}
            >
              {t === "CALL_UPDATE" ? "Call Update" : t}
            </Button>
          ))}
        </div>
      </Card>

      {/* Templates Table */}
      {filteredTemplates.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-slate-50/70 dark:bg-white/[0.03] text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4 w-14">#</th>
                  <th className="py-3 px-4 min-w-[160px]">Title</th>
                  <th className="py-3 px-4 min-w-[320px]">Type & Template</th>
                  <th className="py-3 px-4 min-w-[160px]">Metadata</th>
                  <th className="py-3 px-4 text-right w-28">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filteredTemplates.map((template, idx) => (
                  <tr
                    key={template.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors align-top"
                  >
                    <td className="py-3.5 px-4 font-mono text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-foreground">
                      {template.title}
                    </td>
                    <td className="py-3.5 px-4 space-y-1.5">
                      <Badge tone={getTypeTone(template.type)}>
                        {template.type === "CALL_UPDATE"
                          ? "Call Update"
                          : template.type}
                      </Badge>
                      <p className="text-foreground whitespace-pre-wrap break-words leading-relaxed">
                        {template.body}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 space-y-1 text-[11px] text-muted-foreground">
                      {template.dltTemplateId && (
                        <div className="flex items-center gap-1.5 font-mono">
                          <Hash className="size-3 shrink-0" />
                          <span className="truncate max-w-[160px]" title={template.dltTemplateId}>
                            {template.dltTemplateId}
                          </span>
                        </div>
                      )}
                      {template.mailFrom && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="size-3 shrink-0" />
                          <span className="truncate max-w-[160px]" title={template.mailFrom}>
                            {template.mailFrom}
                          </span>
                        </div>
                      )}
                      {template.attachmentUrl && (
                        <div className="flex items-center gap-1.5">
                          <Paperclip className="size-3 shrink-0" />
                          <a
                            href={template.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--brand)] hover:underline truncate max-w-[160px]"
                          >
                            Attachment
                          </a>
                        </div>
                      )}
                      {!template.dltTemplateId &&
                        !template.mailFrom &&
                        !template.attachmentUrl && <span>—</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(template)}
                          title="Edit Template"
                          aria-label={`Edit ${template.title}`}
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteTemplate(template)}
                          title="Delete Template"
                          aria-label={`Delete ${template.title}`}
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
              searchQuery.trim() || typeFilter !== "ALL"
                ? "No matching templates"
                : "No templates yet"
            }
            description={
              searchQuery.trim() || typeFilter !== "ALL"
                ? "Try adjusting your search query or type filter."
                : "Create your first message template with {#var#} placeholders."
            }
            actionLabel={
              !searchQuery.trim() && typeFilter === "ALL"
                ? "+ Add Template"
                : undefined
            }
            onAction={
              !searchQuery.trim() && typeFilter === "ALL"
                ? handleOpenAdd
                : undefined
            }
          />
        </Card>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <TemplateModal
          key={editingTemplate?.id || "new"}
          template={editingTemplate}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleSaveSuccess}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(confirmDeleteTemplate)}
        onClose={() => setConfirmDeleteTemplate(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Template?"
        description={
          confirmDeleteTemplate
            ? `Are you sure you want to delete "${confirmDeleteTemplate.title}"? This action cannot be undone.`
            : ""
        }
        confirmText="Delete"
        tone="danger"
        loading={isDeleting}
      />
    </div>
  );
}
