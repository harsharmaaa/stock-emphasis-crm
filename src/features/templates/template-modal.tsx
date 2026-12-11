"use client";

import { useState, useRef } from "react";
import { AlertCircle, Plus } from "lucide-react";
import { createTemplateAction, updateTemplateAction } from "./actions";
import { TEMPLATE_TYPES, type TemplateItemDTO } from "./types";
import {
  Modal,
  Field,
  Input,
  Textarea,
  Select,
  Button,
} from "@/src/components/ui";

interface TemplateModalProps {
  template: TemplateItemDTO | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (savedTemplate: TemplateItemDTO, isEdit: boolean) => void;
}

const TYPE_OPTIONS = TEMPLATE_TYPES.map((t) => ({
  value: t,
  label:
    t === "CALL_UPDATE"
      ? "Call Update"
      : t === "WHATSAPP"
      ? "WhatsApp"
      : t === "EMAIL"
      ? "Email"
      : t,
}));

export function TemplateModal({
  template,
  isOpen,
  onClose,
  onSuccess,
}: TemplateModalProps) {
  const isEditing = Boolean(template);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = useState(template?.title || "");
  const [type, setType] = useState(template?.type || "SMS");
  const [body, setBody] = useState(template?.body || "");
  const [dltTemplateId, setDltTemplateId] = useState(
    template?.dltTemplateId || ""
  );
  const [mailFrom, setMailFrom] = useState(template?.mailFrom || "");
  const [attachmentUrl, setAttachmentUrl] = useState(
    template?.attachmentUrl || ""
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInsertVar = () => {
    const token = "{#var#}";
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${token}`);
      return;
    }

    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const nextValue = `${body.slice(0, start)}${token}${body.slice(end)}`;
    setBody(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + token.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedType = type.trim().toUpperCase();
    const trimmedBody = body.trim();

    if (!trimmedTitle || trimmedTitle.length < 2) {
      setErrorMsg("Template Title is required (minimum 2 characters).");
      return;
    }
    if (!trimmedType) {
      setErrorMsg("Template Type is required.");
      return;
    }
    if (!trimmedBody) {
      setErrorMsg("Template Body is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: trimmedTitle,
        type: trimmedType,
        body: trimmedBody,
        dltTemplateId: dltTemplateId.trim() || null,
        mailFrom: mailFrom.trim() || null,
        attachmentUrl: attachmentUrl.trim() || null,
      };

      const res =
        isEditing && template
          ? await updateTemplateAction(template.id, payload)
          : await createTemplateAction(payload);

      if (!res.success || !res.template) {
        setErrorMsg(
          res.error ||
            `Failed to ${isEditing ? "update" : "create"} template.`
        );
        return;
      }

      onSuccess(res.template, isEditing);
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
      title={isEditing ? "Edit Template" : "Add Template"}
      description="Create reusable SMS, DLT, WhatsApp, Email, or Call Update templates with {#var#} placeholders."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Title" required>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., CASH BUY, TARGET CALL, SL HIT"
              autoFocus
            />
          </Field>

          <Field label="Type" required>
            <Select
              value={type}
              onChange={(e) => setType(e.target.value)}
              options={TYPE_OPTIONS}
            />
          </Field>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-foreground">
              Template Body <span className="text-rose-500">*</span>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleInsertVar}
              className="h-7 px-2 text-[11px]"
            >
              <Plus className="size-3" />
              Insert {"{#var#}"}
            </Button>
          </div>
          <Textarea
            ref={bodyRef}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="e.g., BUY {#var#} ABOVE {#var#} SL {#var#} TGT {#var#} - STOCK EMPHASIS"
            rows={4}
          />
          <p className="text-[11px] text-muted-foreground">
            Use <code className="font-mono text-foreground">{"{#var#}"}</code> for dynamic DLT/message variables.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="DLT Template ID" description="Optional DLT ID">
            <Input
              value={dltTemplateId}
              onChange={(e) => setDltTemplateId(e.target.value)}
              placeholder="e.g., 110716..."
            />
          </Field>

          <Field label="Mail From" description="Optional sender">
            <Input
              value={mailFrom}
              onChange={(e) => setMailFrom(e.target.value)}
              placeholder="e.g., alerts@domain.com"
            />
          </Field>

          <Field label="Attachment URL" description="Optional attachment">
            <Input
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              placeholder="https://..."
            />
          </Field>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting}>
            {isEditing ? "Save Changes" : "Create Template"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
