import { requireAdminSession } from "@/src/lib/auth-guard";
import { getTemplatesAction } from "@/src/features/templates/actions";
import { TemplatesClient } from "@/src/features/templates/templates-client";

export const instant = false;

export const metadata = {
  title: "Templates | Stock Emphasis CRM",
  description: "Manage SMS, DLT, WhatsApp, Email, and Call Update message templates.",
};

export default async function TemplatesPage() {
  await requireAdminSession();

  const res = await getTemplatesAction();

  return <TemplatesClient initialTemplates={res.templates ?? []} />;
}
