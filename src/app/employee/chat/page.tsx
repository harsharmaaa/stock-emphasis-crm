import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { requireEmployeeSession } from "@/src/lib/auth-guard";
import { assertPagePermission } from "@/src/features/permissions/server";
import { TeamChatWorkspace } from "@/src/features/chat/team-chat-workspace";

export const metadata = {
  title: "Team Chat | Employee Portal",
  description: "Internal team chat and broadcast messaging.",
};

function ChatLoadingSkeleton() {
  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-3 sm:py-4">
      <div className="glass p-8 flex items-center justify-center min-h-[calc(100vh-8.5rem)]">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="size-5 animate-spin text-[#4F6DF5]" />
          <span>Loading Team Chat workspace...</span>
        </div>
      </div>
    </div>
  );
}

async function EmployeeChatLoader() {
  const employee = await requireEmployeeSession();
  await assertPagePermission(
    employee.id,
    employee.role,
    (p) => p.communication.enabled && p.communication.chating,
    "/employee"
  );

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-3 sm:py-4">
      <TeamChatWorkspace />
    </div>
  );
}

export default function EmployeeChatPage() {
  return (
    <Suspense fallback={<ChatLoadingSkeleton />}>
      <EmployeeChatLoader />
    </Suspense>
  );
}
