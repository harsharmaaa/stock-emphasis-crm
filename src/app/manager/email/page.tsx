import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { requireManagerSession } from "@/src/lib/auth-guard";
import { assertPagePermission } from "@/src/features/permissions/server";
import { InternalEmailWorkspace } from "@/src/features/email/internal-email-workspace";

export const metadata = {
  title: "Internal Email | Manager Portal",
  description: "Internal CRM team mailbox, folders, and mail groups.",
};

function EmailLoadingSkeleton() {
  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-3 sm:py-4">
      <div className="glass p-8 flex items-center justify-center min-h-[calc(100vh-8.5rem)]">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="size-5 animate-spin text-[#4F6DF5]" />
          <span>Loading Internal Email workspace...</span>
        </div>
      </div>
    </div>
  );
}

async function ManagerEmailLoader() {
  const manager = await requireManagerSession();
  await assertPagePermission(
    manager.id,
    manager.role,
    (p) => p.communication.enabled && p.communication.internalMailing,
    "/manager"
  );

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-3 sm:py-4">
      <InternalEmailWorkspace
        currentUserId={manager.id}
        currentUserRole={manager.role}
      />
    </div>
  );
}

export default function ManagerEmailPage() {
  return (
    <Suspense fallback={<EmailLoadingSkeleton />}>
      <ManagerEmailLoader />
    </Suspense>
  );
}
