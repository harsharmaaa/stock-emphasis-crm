"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type KeyboardEvent,
} from "react";
import {
  Search,
  Send,
  Radio,
  Users,
  Volume2,
  VolumeX,
  Check,
  CheckCheck,
  Loader2,
  MessageSquare,
  Lock,
  Circle,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/src/components/ui/ConfirmDialog";

interface DirectoryUser {
  id: string;
  name: string;
  role: "ADMIN" | "MANAGER" | "EMPLOYEE";
  profileName: string | null;
  departmentName: string | null;
  isOnline: boolean;
  lastSeenAt: string | null;
  directThreadId: string | null;
  unreadCount: number;
  lastMessageAt: string | null;
}

interface BroadcastSummary {
  threadId: string;
  title: string;
  unreadCount: number;
  lastMessageAt: string | null;
  canPostBroadcast: boolean;
}

interface DirectoryResponse {
  currentUser: {
    id: string;
    name: string;
    role: "ADMIN" | "MANAGER" | "EMPLOYEE";
    canBroadcast: boolean;
  };
  totalUnread: number;
  broadcast: BroadcastSummary;
  users: DirectoryUser[];
}

interface ChatMessageItem {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: "ADMIN" | "MANAGER" | "EMPLOYEE";
  senderProfile: string | null;
  body: string;
  createdAt: string;
  isReadByPeer: boolean;
}

type ActiveSelection =
  | { kind: "BROADCAST"; threadId: string }
  | { kind: "DIRECT"; userId: string; threadId: string };

function playSubtleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(988, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Audio playback may be blocked prior to user interaction
  }
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatLastSeen(iso: string | null): string {
  if (!iso) return "Offline";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}

function getDesignationLabel(user: {
  profileName: string | null;
  role: string;
}): string {
  return user.profileName || user.role;
}

function broadcastUnreadEvent(totalUnread: number) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("se-chat-unread-updated", { detail: { totalUnread } })
    );
  }
}

export interface TeamChatWorkspaceProps {
  currentUserId?: string;
  currentUserName?: string;
  currentUserRole?: string;
  canBroadcast?: boolean;
}

export function TeamChatWorkspace(_props: TeamChatWorkspaceProps = {}) {
  const [directory, setDirectory] = useState<DirectoryResponse | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const [mobileTab, setMobileTab] = useState<"online" | "chat" | "offline">(
    "chat"
  );

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [openingDirectUserId, setOpeningDirectUserId] = useState<string | null>(
    null
  );

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [pendingModeration, setPendingModeration] = useState<
    | { kind: "clearAll" }
    | { kind: "single"; messageId: string }
    | null
  >(null);
  const [moderating, setModerating] = useState(false);

  const [chimeEnabled, setChimeEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem("se-chat-chime") !== "false";
    } catch {
      return true;
    }
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMsgTimestampRef = useRef<string | null>(null);
  const activeThreadIdRef = useRef<string | null>(null);

  const toggleChime = () => {
    setChimeEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("se-chat-chime", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const fetchDirectory = useCallback(async (isInitial = false) => {
    try {
      const res = await fetch("/api/chat/directory", { cache: "no-store" });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Failed to load team directory.");
      }
      const data = (await res.json()) as DirectoryResponse;
      setDirectory(data);
      setDirectoryError(null);

      if (isInitial) {
        setSelection((prev) =>
          prev ?? {
            kind: "BROADCAST",
            threadId: data.broadcast.threadId,
          }
        );
      }
    } catch (err) {
      setDirectoryError(
        err instanceof Error ? err.message : "Failed to load team directory."
      );
    } finally {
      if (isInitial) {
        setDirectoryLoading(false);
      }
    }
  }, []);

  const fetchMessages = useCallback(
    async (threadId: string, mode: "initial" | "incremental") => {
      try {
        const after =
          mode === "incremental" ? lastMsgTimestampRef.current : null;
        const url = after
          ? `/api/chat/threads/${encodeURIComponent(threadId)}/messages?after=${encodeURIComponent(after)}`
          : `/api/chat/threads/${encodeURIComponent(threadId)}/messages`;

        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || "Failed to load messages.");
        }
        const data = (await res.json()) as { messages: ChatMessageItem[] };

        // Ensure we are still viewing this thread
        if (activeThreadIdRef.current !== threadId) return;

        if (mode === "initial") {
          setMessagesError(null);
          setMessages(data.messages);
          lastMsgTimestampRef.current =
            data.messages.length > 0
              ? data.messages[data.messages.length - 1].createdAt
              : null;
        } else if (data.messages.length > 0) {
          let hasIncomingFromOther = false;
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            for (const m of data.messages) {
              if (!seen.has(m.id)) {
                merged.push(m);
                if (m.senderId !== directory?.currentUser.id) {
                  hasIncomingFromOther = true;
                }
              }
            }
            return merged;
          });
          lastMsgTimestampRef.current =
            data.messages[data.messages.length - 1].createdAt;

          if (hasIncomingFromOther && chimeEnabled) {
            playSubtleChime();
          }
        }

        // Clear unread count locally for the active thread and refresh header badge
        setDirectory((prev) => {
          if (!prev) return prev;
          let cleared = 0;
          const nextBroadcast =
            prev.broadcast.threadId === threadId
              ? (() => {
                  cleared += prev.broadcast.unreadCount;
                  return { ...prev.broadcast, unreadCount: 0 };
                })()
              : prev.broadcast;
          const nextUsers = prev.users.map((u) => {
            if (u.directThreadId === threadId && u.unreadCount > 0) {
              cleared += u.unreadCount;
              return { ...u, unreadCount: 0 };
            }
            return u;
          });
          if (cleared === 0) return prev;
          const nextTotal = Math.max(0, prev.totalUnread - cleared);
          return {
            ...prev,
            totalUnread: nextTotal,
            broadcast: nextBroadcast,
            users: nextUsers,
          };
        });
      } catch (err) {
        if (mode === "initial") {
          setMessagesError(
            err instanceof Error ? err.message : "Failed to load messages."
          );
        }
      } finally {
        if (mode === "initial") {
          setMessagesLoading(false);
        }
      }
    },
    [chimeEnabled, directory?.currentUser.id]
  );

  // Sync header unread badge after commit whenever totalUnread changes
  useEffect(() => {
    if (typeof directory?.totalUnread === "number") {
      broadcastUnreadEvent(directory.totalUnread);
    }
  }, [directory?.totalUnread]);

  // Initial directory load + visibility-aware directory polling (15s)
  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void fetchDirectory(true);
    }, 0);

    const pollDir = () => {
      if (document.visibilityState === "visible") {
        void fetchDirectory(false);
      }
    };

    const interval = setInterval(pollDir, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchDirectory(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchDirectory]);

  // Active thread loading + visibility-aware message polling (4s)
  useEffect(() => {
    if (!selection) return;
    const threadId = selection.threadId;
    activeThreadIdRef.current = threadId;
    lastMsgTimestampRef.current = null;

    const initialTimer = setTimeout(() => {
      void fetchMessages(threadId, "initial");
    }, 0);

    const pollMsgs = () => {
      if (document.visibilityState === "visible") {
        void fetchMessages(threadId, "incremental");
      }
    };

    const interval = setInterval(pollMsgs, 4_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchMessages(threadId, "incremental");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [selection, fetchMessages]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selection?.threadId]);

  const handleSelectBroadcast = () => {
    if (!directory) return;
    setSendError(null);
    setMessagesError(null);
    setMessagesLoading(true);
    setSelection({
      kind: "BROADCAST",
      threadId: directory.broadcast.threadId,
    });
    setMobileTab("chat");
  };

  const handleSelectUser = async (user: DirectoryUser) => {
    setSendError(null);
    setMessagesError(null);
    if (user.directThreadId) {
      setMessagesLoading(true);
      setSelection({
        kind: "DIRECT",
        userId: user.id,
        threadId: user.directThreadId,
      });
      setMobileTab("chat");
      return;
    }

    setOpeningDirectUserId(user.id);
    try {
      const res = await fetch("/api/chat/threads/direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: user.id }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Unable to open conversation.");
      }
      const { threadId } = (await res.json()) as { threadId: string };
      setDirectory((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === user.id ? { ...u, directThreadId: threadId } : u
              ),
            }
          : prev
      );
      setMessagesLoading(true);
      setSelection({ kind: "DIRECT", userId: user.id, threadId });
      setMobileTab("chat");
    } catch (err) {
      setMessagesError(
        err instanceof Error ? err.message : "Unable to open conversation."
      );
    } finally {
      setOpeningDirectUserId(null);
    }
  };

  const handleSend = async () => {
    if (!selection || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    setSendError(null);
    try {
      const res = await fetch(
        `/api/chat/threads/${encodeURIComponent(selection.threadId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: trimmed }),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Failed to send message.");
      }
      const { message } = (await res.json()) as { message: ChatMessageItem };
      setDraft("");
      setMessages((prev) =>
        prev.some((m) => m.id === message.id) ? prev : [...prev, message]
      );
      lastMsgTimestampRef.current = message.createdAt;
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Failed to send message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const filteredUsers = useMemo(() => {
    if (!directory) return { online: [], offline: [] };
    const q = searchQuery.trim().toLowerCase();
    const matches = q
      ? directory.users.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.role.toLowerCase().includes(q) ||
            (u.profileName?.toLowerCase().includes(q) ?? false) ||
            (u.departmentName?.toLowerCase().includes(q) ?? false)
        )
      : directory.users;

    return {
      online: matches.filter((u) => u.isOnline),
      offline: matches.filter((u) => !u.isOnline),
    };
  }, [directory, searchQuery]);

  const activePeer = useMemo(() => {
    if (!directory || !selection || selection.kind !== "DIRECT") return null;
    return directory.users.find((u) => u.id === selection.userId) ?? null;
  }, [directory, selection]);

  const isBroadcastSelected = selection?.kind === "BROADCAST";
  const isAdminUser =
    (directory?.currentUser.role ?? _props.currentUserRole) === "ADMIN";
  const canComposeInActiveThread =
    !isBroadcastSelected || Boolean(directory?.broadcast.canPostBroadcast);

  const handleConfirmModeration = async () => {
    if (!pendingModeration || !selection || selection.kind !== "BROADCAST" || moderating) {
      return;
    }

    setModerating(true);
    setSendError(null);
    try {
      const query =
        pendingModeration.kind === "clearAll"
          ? "clearAll=true"
          : `messageId=${encodeURIComponent(pendingModeration.messageId)}`;
      const res = await fetch(
        `/api/chat/threads/${encodeURIComponent(selection.threadId)}/messages?${query}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Failed to delete broadcast message.");
      }

      if (pendingModeration.kind === "clearAll") {
        setMessages([]);
        lastMsgTimestampRef.current = null;
      } else {
        const deletedId = pendingModeration.messageId;
        setMessages((prev) => {
          const next = prev.filter((m) => m.id !== deletedId);
          lastMsgTimestampRef.current =
            next.length > 0 ? next[next.length - 1].createdAt : null;
          return next;
        });
      }
      setPendingModeration(null);
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Failed to delete broadcast message."
      );
      setPendingModeration(null);
    } finally {
      setModerating(false);
    }
  };

  if (directoryLoading) {
    return (
      <div className="glass p-8 flex items-center justify-center min-h-[calc(100vh-8.5rem)]">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="size-5 animate-spin text-[#4F6DF5]" />
          <span>Loading Team Chat workspace...</span>
        </div>
      </div>
    );
  }

  if (directoryError && !directory) {
    return (
      <div className="glass p-8 flex flex-col items-center justify-center gap-3 min-h-[calc(100vh-8.5rem)] text-center">
        <MessageSquare className="size-8 text-rose-500" />
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          Unable to load Team Chat
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {directoryError}
        </p>
        <button
          type="button"
          onClick={() => {
            setDirectoryLoading(true);
            void fetchDirectory(true);
          }}
          className="btn btn-primary text-xs"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 h-[calc(100vh-7.25rem)] min-h-[540px]">
      {/* Mobile Column Switcher */}
      <div className="flex lg:hidden items-center gap-1.5 glass p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => setMobileTab("online")}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "online"
              ? "bg-[#4F6DF5] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/[0.06]"
          }`}
        >
          Online ({filteredUsers.online.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "chat"
              ? "bg-[#4F6DF5] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/[0.06]"
          }`}
        >
          Conversation
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("offline")}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "offline"
              ? "bg-[#4F6DF5] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/[0.06]"
          }`}
        >
          Offline ({filteredUsers.offline.length})
        </button>
      </div>

      {/* 3-Column Glassmorphic Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 flex-1 min-h-0">
        {/* Column 1: Channels & Online Teammates */}
        <aside
          className={`lg:col-span-3 glass flex flex-col min-h-0 overflow-hidden ${
            mobileTab === "online" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="p-3 border-b border-slate-200/70 dark:border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-[#4F6DF5] dark:text-[#60A5FA]" />
                <h1 className="text-sm font-bold text-slate-900 dark:text-white">
                  Team Chat
                </h1>
              </div>
              <span className="badge b-ok text-[10px]">
                <span className="dot" />
                {filteredUsers.online.length} Online
              </span>
            </div>

            <div className="relative">
              <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search teammate..."
                aria-label="Search teammate"
                className="inp pl-8 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {/* Team Broadcast Card */}
            {directory && (
              <div>
                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Channels
                </p>
                <button
                  type="button"
                  onClick={handleSelectBroadcast}
                  className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    isBroadcastSelected
                      ? "bg-[#4F6DF5]/14 border-[#4F6DF5]/35 shadow-xs"
                      : "bg-white/40 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.07] hover:bg-white/70 dark:hover:bg-white/[0.07]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 rounded-lg bg-gradient-to-br from-[#4F6DF5] to-[#60A5FA] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Radio className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                        {directory.broadcast.title}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                        Company-wide announcements
                      </span>
                    </div>
                  </div>
                  {directory.broadcast.unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold shrink-0">
                      {directory.broadcast.unreadCount}
                    </span>
                  )}
                </button>
              </div>
            )}

            {/* Online Teammates List */}
            <div>
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Online ({filteredUsers.online.length})
              </p>
              {filteredUsers.online.length === 0 ? (
                <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">
                  No teammates online right now.
                </p>
              ) : (
                <div className="space-y-1">
                  {filteredUsers.online.map((u) => {
                    const isSelected =
                      selection?.kind === "DIRECT" && selection.userId === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        disabled={openingDirectUserId === u.id}
                        onClick={() => void handleSelectUser(u)}
                        className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#4F6DF5]/14 border-[#4F6DF5]/35"
                            : "border-transparent hover:bg-white/60 dark:hover:bg-white/[0.06]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative size-8 rounded-lg bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                            {u.name.slice(0, 2).toUpperCase()}
                            <span
                              className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0c1220]"
                              aria-label="Online"
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                              {u.name}
                            </span>
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-slate-200/70 dark:bg-white/[0.08] text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-full">
                              {getDesignationLabel(u)}
                            </span>
                          </div>
                        </div>
                        {openingDirectUserId === u.id ? (
                          <Loader2 className="size-3.5 animate-spin text-[#4F6DF5] shrink-0" />
                        ) : u.unreadCount > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold shrink-0">
                            {u.unreadCount}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Column 2: Active Conversation */}
        <section
          className={`lg:col-span-6 glass-strong glass flex flex-col min-h-0 overflow-hidden ${
            mobileTab === "chat" ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Conversation Header */}
          <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-3">
            {isBroadcastSelected ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-9 rounded-xl bg-gradient-to-br from-[#4F6DF5] to-[#60A5FA] text-white flex items-center justify-center shrink-0">
                  <Radio className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {directory?.broadcast.title ?? "Team Broadcast"}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    All active team members • Read-only unless broadcast enabled
                  </p>
                </div>
              </div>
            ) : activePeer ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative size-9 rounded-xl bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                  {activePeer.name.slice(0, 2).toUpperCase()}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-[#0c1220] ${
                      activePeer.isOnline ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {activePeer.name}
                    </h2>
                    <span className="badge b-info text-[10px] py-0.5 px-2">
                      {getDesignationLabel(activePeer)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {activePeer.isOnline
                      ? "Online now"
                      : `Last seen ${formatLastSeen(activePeer.lastSeenAt)}`}
                    {activePeer.departmentName
                      ? ` • ${activePeer.departmentName}`
                      : ""}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Users className="size-4" />
                <span>Select a teammate or channel to start chatting</span>
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {isBroadcastSelected && isAdminUser && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPendingModeration({ kind: "clearAll" })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 text-xs font-semibold transition-colors cursor-pointer"
                  title="Clear all Team Broadcast announcements"
                  aria-label="Clear Broadcast"
                >
                  <Trash2 className="size-3.5 shrink-0" />
                  <span className="hidden sm:inline">Clear Broadcast</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleChime}
                title={
                  chimeEnabled
                    ? "Mute incoming message chime"
                    : "Enable incoming message chime"
                }
                aria-label={
                  chimeEnabled
                    ? "Mute incoming message chime"
                    : "Enable incoming message chime"
                }
                className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  chimeEnabled
                    ? "bg-[#4F6DF5]/10 border-[#4F6DF5]/25 text-[#4F6DF5] dark:text-[#60A5FA]"
                    : "bg-white/50 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/[0.08] text-slate-400"
                }`}
              >
                {chimeEnabled ? (
                  <Volume2 className="size-4" />
                ) : (
                  <VolumeX className="size-4" />
                )}
              </button>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messagesLoading ? (
              <div className="h-full flex items-center justify-center">
                <Loader2 className="size-5 animate-spin text-[#4F6DF5]" />
              </div>
            ) : messagesError ? (
              <div className="h-full flex items-center justify-center text-xs text-rose-500">
                {messagesError}
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-slate-500 dark:text-slate-400 py-8">
                <MessageSquare className="size-8 opacity-40" />
                <p className="text-xs font-medium">
                  No messages yet. Say hello to start the conversation.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === directory?.currentUser.id;
                return (
                  <div
                    key={msg.id}
                    className={`group flex flex-col ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    {!isMine && isBroadcastSelected && (
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 px-1">
                        {msg.senderName}
                        {msg.senderProfile ? ` (${msg.senderProfile})` : ""}
                      </span>
                    )}
                    <div
                      className={`flex items-center gap-1.5 max-w-[85%] ${
                        isMine ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs whitespace-pre-wrap break-words ${
                          isMine
                            ? "bg-[#4F6DF5] text-white rounded-br-sm"
                            : "bg-white/80 dark:bg-white/[0.08] text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-white/[0.08] rounded-bl-sm"
                        }`}
                      >
                        {msg.body}
                      </div>
                      {isBroadcastSelected && isAdminUser && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingModeration({
                              kind: "single",
                              messageId: msg.id,
                            })
                          }
                          title="Delete broadcast message"
                          aria-label="Delete broadcast message"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer shrink-0"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-1 px-1 text-[10px] text-slate-400">
                      <span>{formatMessageTime(msg.createdAt)}</span>
                      {isMine &&
                        (msg.isReadByPeer ? (
                          <CheckCheck
                            className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA]"
                            aria-label="Seen"
                          />
                        ) : (
                          <Check className="size-3.5" aria-label="Sent" />
                        ))}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="p-3 border-t border-slate-200/70 dark:border-white/[0.08]">
            {sendError && (
              <p className="text-[11px] text-rose-500 mb-1.5 px-1">
                {sendError}
              </p>
            )}
            {canComposeInActiveThread ? (
              <div className="flex items-end gap-2">
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  maxLength={2000}
                  placeholder={
                    isBroadcastSelected
                      ? "Broadcast an announcement to the team..."
                      : `Message ${activePeer?.name ?? "teammate"}... (Enter to send, Shift+Enter for newline)`
                  }
                  className="inp min-h-[42px] max-h-28 py-2.5 text-xs resize-none flex-1"
                />
                <button
                  type="button"
                  disabled={sending || !draft.trim() || !selection}
                  onClick={() => void handleSend()}
                  className="btn btn-primary h-[42px] px-4 text-xs shrink-0"
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-400">
                <Lock className="size-3.5 shrink-0" />
                <span>
                  Team Broadcast is read-only for your profile. Select a
                  teammate for 1-on-1 chat.
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Column 3: Offline Teammates */}
        <aside
          className={`lg:col-span-3 glass flex flex-col min-h-0 overflow-hidden ${
            mobileTab === "offline" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="p-3 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Circle className="size-3 fill-slate-400 text-slate-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Offline Teammates
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {filteredUsers.offline.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {filteredUsers.offline.length === 0 ? (
              <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">
                No offline teammates match your search.
              </p>
            ) : (
              filteredUsers.offline.map((u) => {
                const isSelected =
                  selection?.kind === "DIRECT" && selection.userId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={openingDirectUserId === u.id}
                    onClick={() => void handleSelectUser(u)}
                    className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#4F6DF5]/14 border-[#4F6DF5]/35"
                        : "border-transparent hover:bg-white/60 dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative size-8 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                        {u.name.slice(0, 2).toUpperCase()}
                        <span
                          className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-slate-400 ring-2 ring-white dark:ring-[#0c1220]"
                          aria-label="Offline"
                        />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block truncate">
                          {u.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-slate-200/70 dark:bg-white/[0.08] text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate">
                            {getDesignationLabel(u)}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate">
                            {formatLastSeen(u.lastSeenAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                    {openingDirectUserId === u.id ? (
                      <Loader2 className="size-3.5 animate-spin text-[#4F6DF5] shrink-0" />
                    ) : u.unreadCount > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold shrink-0">
                        {u.unreadCount}
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={pendingModeration !== null}
        onClose={() => {
          if (!moderating) setPendingModeration(null);
        }}
        onConfirm={() => void handleConfirmModeration()}
        loading={moderating}
        tone="danger"
        title={
          pendingModeration?.kind === "clearAll"
            ? "Clear Team Broadcast?"
            : "Delete Broadcast Message?"
        }
        description={
          pendingModeration?.kind === "clearAll"
            ? "This will permanently remove all announcements from the Team Broadcast channel for all users."
            : "This will permanently remove the selected announcement from the Team Broadcast channel."
        }
        confirmText={
          pendingModeration?.kind === "clearAll" ? "Clear All" : "Delete"
        }
      />
    </div>
  );
}
