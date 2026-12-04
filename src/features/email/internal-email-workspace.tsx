"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  Mail,
  PenSquare,
  Inbox,
  Send,
  Users,
  Folder,
  FolderPlus,
  Search,
  Reply,
  Trash2,
  FolderInput,
  Loader2,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  RefreshCw,
} from "lucide-react";
import { ConfirmDialog } from "@/src/components/ui/ConfirmDialog";
import { useToast } from "@/src/components/ui/Toast";

type EmailTab = "inbox" | "sent" | "compose" | "groups" | "folders";

interface EmailUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MANAGER" | "EMPLOYEE";
  departmentName?: string | null;
  profileName?: string | null;
}

interface EmailFolder {
  id: string;
  name: string;
  createdAt: string;
  messageCount: number;
}

interface EmailGroup {
  id: string;
  name: string;
  description: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
  members: Array<{
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "MANAGER" | "EMPLOYEE";
  }>;
}

interface EmailMessageItem {
  id: string;
  recipientId: string | null;
  emailId: string;
  subject: string;
  body: string;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
  folderId: string | null;
  folderName: string | null;
  sender: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "MANAGER" | "EMPLOYEE";
  };
  group: {
    id: string;
    name: string;
  } | null;
  recipients: Array<{
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "MANAGER" | "EMPLOYEE";
    isRead: boolean;
  }>;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { day: "2-digit", month: "short" });
}

function formatFullDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface InternalEmailWorkspaceProps {
  currentUserId?: string;
  currentUserRole?: "ADMIN" | "MANAGER" | "EMPLOYEE";
}

export function InternalEmailWorkspace({
  currentUserId,
  currentUserRole,
}: InternalEmailWorkspaceProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();

  const tabParam = searchParams.get("tab");
  const activeTab: EmailTab =
    tabParam === "sent" ||
    tabParam === "compose" ||
    tabParam === "groups" ||
    tabParam === "folders"
      ? tabParam
      : "inbox";
  const activeFolderId = searchParams.get("folderId")?.trim() || null;

  const [currentUser, setCurrentUser] = useState<EmailUser | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [folders, setFolders] = useState<EmailFolder[]>([]);
  const [groups, setGroups] = useState<EmailGroup[]>([]);
  const [users, setUsers] = useState<EmailUser[]>([]);
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);

  const [messages, setMessages] = useState<EmailMessageItem[]>([]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalMessages, setTotalMessages] = useState(0);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);

  // Compose state
  const [composeToIds, setComposeToIds] = useState<string[]>([]);
  const [composeGroupId, setComposeGroupId] = useState<string>("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [recipientSearch, setRecipientSearch] = useState("");
  const [isSending, setIsSending] = useState(false);

  // New folder state
  const [newFolderName, setNewFolderName] = useState("");
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<EmailFolder | null>(
    null
  );

  // Groups manager state
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [newGroupMemberIds, setNewGroupMemberIds] = useState<string[]>([]);
  const [groupMemberSearch, setGroupMemberSearch] = useState("");
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<EmailGroup | null>(null);

  // Message delete confirm
  const [messageToDelete, setMessageToDelete] =
    useState<EmailMessageItem | null>(null);

  const unreadEventTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const emitUnreadUpdated = useCallback((nextCount?: number) => {
    if (unreadEventTimerRef.current) {
      clearTimeout(unreadEventTimerRef.current);
    }
    unreadEventTimerRef.current = setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("se-email-unread-updated", {
          detail:
            typeof nextCount === "number" ? { unreadCount: nextCount } : {},
        })
      );
    }, 0);
  }, []);

  useEffect(() => {
    return () => {
      if (unreadEventTimerRef.current) {
        clearTimeout(unreadEventTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const navigateTab = useCallback(
    (tab: EmailTab, folderId?: string | null) => {
      const params = new URLSearchParams();
      params.set("tab", tab);
      if (tab === "folders" && folderId) {
        params.set("folderId", folderId);
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [pathname, router]
  );

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/email/summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        currentUser: EmailUser;
        unreadCount: number;
        folders: EmailFolder[];
        groups: EmailGroup[];
        users: EmailUser[];
      };
      setCurrentUser(data.currentUser);
      setUnreadCount(data.unreadCount);
      setFolders(data.folders);
      setGroups(data.groups);
      setUsers(data.users);
      emitUnreadUpdated(data.unreadCount);
    } finally {
      setIsSummaryLoading(false);
    }
  }, [emitUnreadUpdated]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const loadMessages = useCallback(async () => {
    if (activeTab === "compose" || activeTab === "groups") return;
    if (activeTab === "folders" && !activeFolderId) {
      setMessages([]);
      setTotalMessages(0);
      setTotalPages(1);
      return;
    }

    setIsMessagesLoading(true);
    try {
      const params = new URLSearchParams();
      const box =
        activeTab === "sent"
          ? "sent"
          : activeTab === "folders"
            ? "folder"
            : "inbox";
      params.set("box", box);
      if (box === "folder" && activeFolderId) {
        params.set("folderId", activeFolderId);
      }
      if (debouncedQuery) {
        params.set("q", debouncedQuery);
      }
      params.set("page", String(page));

      const res = await fetch(`/api/email/messages?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: EmailMessageItem[];
        total: number;
        totalPages: number;
      };
      setMessages(data.items);
      setTotalMessages(data.total);
      setTotalPages(data.totalPages);
      setSelectedMessageId((prev) =>
        prev && data.items.some((item) => item.id === prev)
          ? prev
          : (data.items[0]?.id ?? null)
      );
    } finally {
      setIsMessagesLoading(false);
    }
  }, [activeTab, activeFolderId, debouncedQuery, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMessages();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadMessages]);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedMessageId) ?? null,
    [messages, selectedMessageId]
  );

  const handleSelectMessage = async (msg: EmailMessageItem) => {
    setSelectedMessageId(msg.id);
    if (msg.recipientId && !msg.isRead) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m))
      );
      if (activeTab === "inbox") {
        setUnreadCount((prev) => {
          const next = Math.max(0, prev - 1);
          emitUnreadUpdated(next);
          return next;
        });
      }
      try {
        await fetch(`/api/email/messages/${msg.recipientId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: true }),
        });
      } catch {
        // Ignore silent read update failure
      }
    }
  };

  const handleMoveToFolder = async (
    msg: EmailMessageItem,
    targetFolderId: string | null
  ) => {
    if (!msg.recipientId) return;
    try {
      const res = await fetch(`/api/email/messages/${msg.recipientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId: targetFolderId }),
      });
      if (!res.ok) {
        toast.error("Move failed", "Could not move email to folder.");
        return;
      }
      toast.success(
        targetFolderId ? "Moved to folder" : "Moved to Inbox",
        "Message organization updated."
      );
      await Promise.all([loadMessages(), loadSummary()]);
    } catch {
      toast.error("Network error", "Failed to move message.");
    }
  };

  const handleConfirmDeleteMessage = async () => {
    if (!messageToDelete?.recipientId) return;
    try {
      const res = await fetch(
        `/api/email/messages/${messageToDelete.recipientId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ moveToTrash: true }),
        }
      );
      if (!res.ok) {
        toast.error("Delete failed", "Could not delete message.");
        return;
      }
      toast.success("Message deleted", "Removed from your mailbox.");
      setMessageToDelete(null);
      await Promise.all([loadMessages(), loadSummary()]);
    } catch {
      toast.error("Network error", "Failed to delete message.");
    }
  };

  const handleReply = (msg: EmailMessageItem) => {
    const replySubject = msg.subject.startsWith("Re:")
      ? msg.subject
      : `Re: ${msg.subject}`;
    setComposeToIds([msg.sender.id]);
    setComposeGroupId("");
    setComposeSubject(replySubject);
    setComposeBody(
      `\n\n--- On ${formatFullDate(msg.createdAt)}, ${msg.sender.name} wrote: ---\n${msg.body}`
    );
    navigateTab("compose");
  };

  const handleSendMail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeSubject.trim() || !composeBody.trim()) {
      toast.error("Missing fields", "Subject and message body are required.");
      return;
    }
    if (composeToIds.length === 0 && !composeGroupId) {
      toast.error(
        "No recipients",
        "Select at least one team member or mail group."
      );
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch("/api/email/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toUserIds: composeToIds,
          groupId: composeGroupId || undefined,
          subject: composeSubject.trim(),
          body: composeBody.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string; recipientCount?: number };
      if (!res.ok) {
        toast.error("Send failed", data.error ?? "Unable to send email.");
        return;
      }
      toast.success(
        "Email sent",
        `Delivered to ${data.recipientCount ?? 1} recipient(s).`
      );
      setComposeToIds([]);
      setComposeGroupId("");
      setComposeSubject("");
      setComposeBody("");
      setRecipientSearch("");
      navigateTab("sent");
      await loadSummary();
    } catch {
      toast.error("Network error", "Failed to send email.");
    } finally {
      setIsSending(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setIsCreatingFolder(true);
    try {
      const res = await fetch("/api/email/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as { error?: string; folder?: EmailFolder };
      if (!res.ok) {
        toast.error("Folder error", data.error ?? "Could not create folder.");
        return;
      }
      toast.success("Folder created", `"${trimmed}" is ready.`);
      setNewFolderName("");
      setShowNewFolderInput(false);
      await loadSummary();
      if (data.folder?.id) {
        navigateTab("folders", data.folder.id);
      }
    } catch {
      toast.error("Network error", "Failed to create folder.");
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const handleConfirmDeleteFolder = async () => {
    if (!folderToDelete) return;
    try {
      const res = await fetch(`/api/email/folders/${folderToDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        toast.error("Delete failed", data.error ?? "Could not delete folder.");
        return;
      }
      toast.success("Folder deleted", "Messages were returned to Inbox.");
      const deletedId = folderToDelete.id;
      setFolderToDelete(null);
      await loadSummary();
      if (activeFolderId === deletedId) {
        navigateTab("folders");
      }
    } catch {
      toast.error("Network error", "Failed to delete folder.");
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || newGroupMemberIds.length === 0) {
      toast.error(
        "Incomplete group",
        "Provide a group name and select at least one member."
      );
      return;
    }
    setIsCreatingGroup(true);
    try {
      const res = await fetch("/api/email/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newGroupName.trim(),
          description: newGroupDesc.trim() || undefined,
          memberIds: newGroupMemberIds,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error("Group error", data.error ?? "Could not create group.");
        return;
      }
      toast.success("Group created", `"${newGroupName.trim()}" is ready.`);
      setNewGroupName("");
      setNewGroupDesc("");
      setNewGroupMemberIds([]);
      setGroupMemberSearch("");
      await loadSummary();
    } catch {
      toast.error("Network error", "Failed to create group.");
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!groupToDelete) return;
    try {
      const res = await fetch(`/api/email/groups/${groupToDelete.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error("Delete failed", data.error ?? "Could not delete group.");
        return;
      }
      toast.success("Group deleted", `"${groupToDelete.name}" removed.`);
      setGroupToDelete(null);
      await loadSummary();
    } catch {
      toast.error("Network error", "Failed to delete group.");
    }
  };

  const filteredDirectoryUsers = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.departmentName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [users, recipientSearch]);

  const filteredGroupUsers = useMemo(() => {
    const q = groupMemberSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
    });
  }, [users, groupMemberSearch]);

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === activeFolderId) ?? null,
    [folders, activeFolderId]
  );

  return (
    <div className="glass rounded-2xl border border-slate-200/80 dark:border-white/[0.1] overflow-hidden min-h-[calc(100vh-8.5rem)] flex flex-col lg:flex-row">
      {/* Left Navigation Rail */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/70 dark:border-white/[0.08] p-4 flex flex-col gap-4 bg-white/40 dark:bg-slate-900/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-xl bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] flex items-center justify-center">
              <Mail className="size-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Internal Mail
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                CRM Team Mailbox
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadSummary();
              void loadMessages();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            title="Refresh mailbox"
            aria-label="Refresh mailbox"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigateTab("compose")}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#4F6DF5] hover:bg-[#3f5ce0] text-white shadow-sm transition-colors cursor-pointer"
        >
          <PenSquare className="size-3.5" />
          <span>Compose Mail</span>
        </button>

        <nav className="space-y-1">
          <button
            type="button"
            onClick={() => navigateTab("inbox")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "inbox"
                ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Inbox className="size-4" />
              <span>Inbox</span>
            </span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold leading-none">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTab("sent")}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "sent"
                ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]"
            }`}
          >
            <Send className="size-4" />
            <span>Sent Mail</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("groups")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "groups"
                ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="size-4" />
              <span>Groups</span>
            </span>
            <span className="text-[10px] text-slate-400">{groups.length}</span>
          </button>
        </nav>

        {/* Folders Section */}
        <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => navigateTab("folders")}
              className="text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              Folders
            </button>
            <button
              type="button"
              onClick={() => setShowNewFolderInput((prev) => !prev)}
              className="flex items-center gap-1 text-[11px] font-semibold text-[#4F6DF5] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              <FolderPlus className="size-3" />
              <span>New</span>
            </button>
          </div>

          {showNewFolderInput && (
            <form onSubmit={handleCreateFolder} className="flex gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name..."
                maxLength={50}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs glass-input"
              />
              <button
                type="submit"
                disabled={isCreatingFolder || !newFolderName.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-[#4F6DF5] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isCreatingFolder ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Check className="size-3" />
                )}
              </button>
            </form>
          )}

          <div className="space-y-0.5 max-h-56 overflow-y-auto">
            {folders.length === 0 ? (
              <p className="px-2 py-1 text-[11px] text-slate-400 italic">
                No custom folders yet
              </p>
            ) : (
              folders.map((folder) => {
                const isSelected =
                  activeTab === "folders" && activeFolderId === folder.id;
                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
                      isSelected
                        ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => navigateTab("folders", folder.id)}
                      className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                    >
                      <Folder className="size-3.5 shrink-0" />
                      <span className="truncate">{folder.name}</span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {folder.messageCount > 0 && (
                        <span className="text-[10px] text-slate-400">
                          {folder.messageCount}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setFolderToDelete(folder)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                        title={`Delete folder ${folder.name}`}
                        aria-label={`Delete folder ${folder.name}`}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {activeTab === "compose" ? (
          <div className="p-5 sm:p-6 max-w-3xl w-full mx-auto space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Compose Internal Email
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Send messages to individual team members or a mail group.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTab("inbox")}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSendMail} className="space-y-4">
              {/* Group selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mail Group (Optional)
                </label>
                <select
                  value={composeGroupId}
                  onChange={(e) => setComposeGroupId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs glass-input"
                >
                  <option value="">-- No group selected --</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.members.length} members)
                    </option>
                  ))}
                </select>
              </div>

              {/* Recipient multi-select */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Recipients
                </label>
                {composeToIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {composeToIds.map((id) => {
                      const u = users.find((usr) => usr.id === id);
                      if (!u) return null;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] text-xs font-medium"
                        >
                          <span>{u.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setComposeToIds((prev) =>
                                prev.filter((item) => item !== id)
                              )
                            }
                            className="hover:text-rose-500 cursor-pointer"
                            aria-label={`Remove ${u.name}`}
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                <input
                  type="text"
                  value={recipientSearch}
                  onChange={(e) => setRecipientSearch(e.target.value)}
                  placeholder="Search team directory by name, email, or department..."
                  className="w-full px-3 py-2 rounded-xl text-xs glass-input"
                />

                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200/80 dark:border-white/[0.1] divide-y divide-slate-200/60 dark:divide-white/[0.06] bg-white/50 dark:bg-slate-900/40">
                  {isSummaryLoading ? (
                    <div className="p-3 text-xs text-slate-400">
                      Loading team directory...
                    </div>
                  ) : filteredDirectoryUsers.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400">
                      No matching team members.
                    </div>
                  ) : (
                    filteredDirectoryUsers.map((u) => {
                      const checked = composeToIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() =>
                            setComposeToIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== u.id)
                                : [...prev, u.id]
                            )
                          }
                          className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-100/70 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {u.name}{" "}
                              <span className="font-normal text-[10px] text-slate-400">
                                ({u.role})
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {u.email}
                              {u.departmentName ? ` • ${u.departmentName}` : ""}
                            </p>
                          </div>
                          <span
                            className={`size-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-[#4F6DF5] border-[#4F6DF5] text-white"
                                : "border-slate-300 dark:border-slate-600"
                            }`}
                          >
                            {checked && <Check className="size-3" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject
                </label>
                <input
                  type="text"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Enter subject..."
                  maxLength={200}
                  required
                  className="w-full px-3 py-2 rounded-xl text-xs glass-input"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Message Body
                </label>
                <textarea
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your internal message..."
                  rows={8}
                  required
                  className="w-full px-3 py-2.5 rounded-xl text-xs glass-input resize-y"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#4F6DF5] hover:bg-[#3f5ce0] text-white shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Send className="size-3.5" />
                  )}
                  <span>{isSending ? "Sending..." : "Send Mail"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : activeTab === "groups" ? (
          <div className="p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Mail Groups
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create and manage reusable team mailing groups.
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Create Group Form */}
              <form
                onSubmit={handleCreateGroup}
                className="glass-card rounded-2xl p-4 sm:p-5 space-y-4 border border-slate-200/70 dark:border-white/[0.08]"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <UserPlus className="size-4 text-[#4F6DF5]" />
                  <span>Create New Mail Group</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Group Name
                  </label>
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="e.g., Sales Team, Research Desk"
                    maxLength={60}
                    required
                    className="w-full px-3 py-2 rounded-xl text-xs glass-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder="Brief purpose of this group"
                    className="w-full px-3 py-2 rounded-xl text-xs glass-input"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Members ({newGroupMemberIds.length} selected)
                  </label>
                  <input
                    type="text"
                    value={groupMemberSearch}
                    onChange={(e) => setGroupMemberSearch(e.target.value)}
                    placeholder="Filter team members..."
                    className="w-full px-3 py-1.5 rounded-xl text-xs glass-input"
                  />
                  <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200/80 dark:border-white/[0.1] divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                    {filteredGroupUsers.map((u) => {
                      const checked = newGroupMemberIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() =>
                            setNewGroupMemberIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== u.id)
                                : [...prev, u.id]
                            )
                          }
                          className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-100/70 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <span className="truncate">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {u.name}
                            </span>{" "}
                            <span className="text-[11px] text-slate-400">
                              ({u.role})
                            </span>
                          </span>
                          <span
                            className={`size-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-[#4F6DF5] border-[#4F6DF5] text-white"
                                : "border-slate-300 dark:border-slate-600"
                            }`}
                          >
                            {checked && <Check className="size-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreatingGroup}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#4F6DF5] hover:bg-[#3f5ce0] text-white disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingGroup ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Users className="size-3.5" />
                  )}
                  <span>
                    {isCreatingGroup ? "Creating..." : "Create Mail Group"}
                  </span>
                </button>
              </form>

              {/* Existing Groups List */}
              <div className="space-y-3">
                {groups.length === 0 ? (
                  <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
                    No mail groups created yet.
                  </div>
                ) : (
                  groups.map((group) => {
                    const activeUserId = currentUser?.id ?? currentUserId;
                    const activeUserRole = currentUser?.role ?? currentUserRole;
                    const canDelete =
                      Boolean(activeUserId) &&
                      (group.createdById === activeUserId ||
                        activeUserRole === "ADMIN");
                    return (
                      <div
                        key={group.id}
                        className="glass-card rounded-2xl p-4 border border-slate-200/70 dark:border-white/[0.08] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                              {group.name}
                            </h3>
                            {group.description && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {group.description}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Created by {group.createdByName} •{" "}
                              {group.members.length} members
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setComposeGroupId(group.id);
                                setComposeToIds([]);
                                navigateTab("compose");
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] hover:bg-[#4F6DF5]/20 cursor-pointer"
                            >
                              Mail Group
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setGroupToDelete(group)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                                title="Delete group"
                                aria-label={`Delete group ${group.name}`}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {group.members.map((m) => (
                            <span
                              key={m.id}
                              className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300"
                            >
                              {m.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : activeTab === "folders" && !activeFolderId ? (
          <div className="p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Custom Folders
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create personal folders to organize your received internal emails.
              </p>
            </div>

            <form
              onSubmit={handleCreateFolder}
              className="flex flex-col sm:flex-row gap-2 max-w-md"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="New folder name..."
                maxLength={50}
                required
                className="flex-1 px-3 py-2 rounded-xl text-xs glass-input"
              />
              <button
                type="submit"
                disabled={isCreatingFolder || !newFolderName.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#4F6DF5] text-white disabled:opacity-50 cursor-pointer"
              >
                <FolderPlus className="size-3.5" />
                <span>Create Folder</span>
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {folders.length === 0 ? (
                <div className="col-span-full glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
                  No custom folders yet. Create one above to start organizing.
                </div>
              ) : (
                folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="glass-card rounded-2xl p-4 border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => navigateTab("folders", folder.id)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <div className="size-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                        <Folder className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {folder.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {folder.messageCount} message(s)
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFolderToDelete(folder)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label={`Delete folder ${folder.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Split-Pane Message List + Detail Reader */
          <div className="flex-1 flex flex-col md:flex-row min-h-0">
            {/* Message List Column */}
            <div className="w-full md:w-[340px] lg:w-[380px] shrink-0 border-b md:border-b-0 md:border-r border-slate-200/70 dark:border-white/[0.08] flex flex-col">
              <div className="p-3 border-b border-slate-200/70 dark:border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {activeTab === "sent"
                      ? "Sent Mail"
                      : activeTab === "folders"
                        ? activeFolder?.name ?? "Folder"
                        : "Inbox"}
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    {totalMessages} total
                  </span>
                </div>
                <div className="relative">
                  <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search subject, message, or sender..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs glass-input"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                {isMessagesLoading ? (
                  <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="size-4 animate-spin text-[#4F6DF5]" />
                    <span>Loading messages...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No messages found.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isSelected = selectedMessage?.id === msg.id;
                    const primaryParty =
                      activeTab === "sent"
                        ? msg.group
                          ? `Group: ${msg.group.name}`
                          : msg.recipients.map((r) => r.name).join(", ")
                        : msg.sender.name;

                    return (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => void handleSelectMessage(msg)}
                        className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[#4F6DF5]/10"
                            : "hover:bg-slate-100/60 dark:hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {!msg.isRead && activeTab !== "sent" && (
                              <span className="size-2 rounded-full bg-[#4F6DF5] shrink-0" />
                            )}
                            <span
                              className={`text-xs truncate ${
                                !msg.isRead && activeTab !== "sent"
                                  ? "font-bold text-slate-900 dark:text-white"
                                  : "font-semibold text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              {primaryParty}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatShortDate(msg.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 mb-0.5">
                          {msg.group && (
                            <span className="px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[9px] font-semibold shrink-0">
                              {msg.group.name}
                            </span>
                          )}
                          <p
                            className={`text-xs truncate ${
                              !msg.isRead && activeTab !== "sent"
                                ? "font-semibold text-slate-800 dark:text-slate-100"
                                : "text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {msg.subject}
                          </p>
                        </div>

                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {msg.body}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              {totalPages > 1 && (
                <div className="p-2.5 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="size-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="text-[11px] text-slate-500">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Detail Reader Pane */}
            <div className="flex-1 flex flex-col min-w-0">
              {!selectedMessage ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                  <Mail className="size-10 mb-2 opacity-40" />
                  <p className="text-xs font-medium">
                    Select an email to read its contents
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col p-5 sm:p-6 space-y-5 overflow-y-auto">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {selectedMessage.subject}
                        </h3>
                        {selectedMessage.group && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-semibold">
                            Group: {selectedMessage.group.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        From:{" "}
                        <span className="font-semibold">
                          {selectedMessage.sender.name}
                        </span>{" "}
                        <span className="text-slate-400">
                          ({selectedMessage.sender.email})
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        To:{" "}
                        {selectedMessage.recipients
                          .map((r) => r.name)
                          .join(", ")}{" "}
                        • {formatFullDate(selectedMessage.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReply(selectedMessage)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] hover:bg-[#4F6DF5]/20 cursor-pointer"
                      >
                        <Reply className="size-3.5" />
                        <span>Reply</span>
                      </button>

                      {selectedMessage.recipientId && (
                        <>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200/80 dark:border-white/[0.1] bg-white/50 dark:bg-slate-900/40">
                            <FolderInput className="size-3.5 text-slate-400" />
                            <select
                              value={selectedMessage.folderId ?? ""}
                              onChange={(e) =>
                                void handleMoveToFolder(
                                  selectedMessage,
                                  e.target.value || null
                                )
                              }
                              aria-label="Move to folder"
                              className="text-xs bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                            >
                              <option value="">Inbox</option>
                              {folders.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => setMessageToDelete(selectedMessage)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                            <span>Delete</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                    {selectedMessage.body}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Confirm Delete Message */}
      <ConfirmDialog
        open={Boolean(messageToDelete)}
        title="Delete Email"
        description={`Delete "${messageToDelete?.subject ?? ""}" from your mailbox?`}
        confirmText="Delete"
        tone="danger"
        onConfirm={() => void handleConfirmDeleteMessage()}
        onClose={() => setMessageToDelete(null)}
      />

      {/* Confirm Delete Folder */}
      <ConfirmDialog
        open={Boolean(folderToDelete)}
        title="Delete Folder"
        description={`Delete folder "${folderToDelete?.name ?? ""}"? Any emails inside will be moved back to Inbox.`}
        confirmText="Delete Folder"
        tone="danger"
        onConfirm={() => void handleConfirmDeleteFolder()}
        onClose={() => setFolderToDelete(null)}
      />

      {/* Confirm Delete Group */}
      <ConfirmDialog
        open={Boolean(groupToDelete)}
        title="Delete Mail Group"
        description={`Delete mail group "${groupToDelete?.name ?? ""}"? Previously sent emails will remain intact.`}
        confirmText="Delete Group"
        tone="danger"
        onConfirm={() => void handleConfirmDeleteGroup()}
        onClose={() => setGroupToDelete(null)}
      />
    </div>
  );
}
