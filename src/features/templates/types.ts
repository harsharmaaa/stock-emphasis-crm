export const TEMPLATE_TYPES = [
  "SMS",
  "DLT",
  "WHATSAPP",
  "EMAIL",
  "CALL_UPDATE",
] as const;

export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export interface TemplateItemDTO {
  id: string;
  title: string;
  type: string;
  body: string;
  dltTemplateId: string | null;
  mailFrom: string | null;
  attachmentUrl: string | null;
  isActive: boolean;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateMutationInput {
  title: string;
  type: string;
  body: string;
  dltTemplateId?: string | null;
  mailFrom?: string | null;
  attachmentUrl?: string | null;
}
