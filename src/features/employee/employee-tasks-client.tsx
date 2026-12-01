"use client";

import { useState } from "react";
import type { EmployeeTaskItem } from "./actions";
import {
  toggleEmployeeTaskAction,
  logEmployeeFollowUpAction,
} from "./actions";
import {
  CheckSquare,
  Square,
  Clock,
  Plus,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Tabs,
  EmptyState,
  Modal,
  Field,
  Input,
  Textarea,
} from "@/src/components/ui";

interface EmployeeTasksClientProps {
  initialTasks: EmployeeTaskItem[];
}

export function EmployeeTasksClient({
  initialTasks,
}: EmployeeTasksClientProps) {
  const [tasks, setTasks] = useState<EmployeeTaskItem[]>(initialTasks);
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [isUpdatingId, setIsUpdatingId] = useState<string | null>(null);

  // New task modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskNotes, setNewTaskNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.completed).length;
  const totalCount = tasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredTasks = tasks.filter((t) => {
    if (activeCategory === "ALL") return true;
    if (activeCategory === "PENDING") return !t.completed;
    if (activeCategory === "COMPLETED") return t.completed;
    return t.category === activeCategory;
  });

  const handleToggleTask = async (task: EmployeeTaskItem) => {
    const nextState = !task.completed;
    setIsUpdatingId(task.id);

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: nextState } : t))
    );

    const res = await toggleEmployeeTaskAction({
      taskId: task.id,
      taskTitle: task.title,
      completed: nextState,
    });

    setIsUpdatingId(null);

    if (res.success) {
      setStatusMessage(
        nextState
          ? `Marked "${task.title}" as completed!`
          : `Reopened "${task.title}".`
      );
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      // Revert if failed
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: !nextState } : t))
      );
    }
  };

  const handleCreateNewTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    setIsSubmitting(true);

    const res = await logEmployeeFollowUpAction({
      title: `Operational Task: ${newTaskTitle.trim()}`,
      details: newTaskNotes.trim() || "Recorded personal checklist task item.",
    });

    setIsSubmitting(false);

    if (res.success) {
      const newTask: EmployeeTaskItem = {
        id: `task-${Date.now()}`,
        title: newTaskTitle.trim(),
        category: "INSPECTION",
        priority: "MEDIUM",
        dueDate: "Today",
        completed: false,
        notes: newTaskNotes.trim() || undefined,
      };

      setTasks((prev) => [newTask, ...prev]);
      setShowAddModal(false);
      setNewTaskTitle("");
      setNewTaskNotes("");
      setStatusMessage("New operational checklist item added and logged.");
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title={
          <span className="flex items-center gap-2.5">
            <CheckSquare className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Tasks &amp; Follow-up Actions</span>
          </span>
        }
        description="Personal operational checklists, inventory audits, and fulfillment items"
        className="pt-1"
        actions={
          <Button
            variant="grad"
            size="sm"
            onClick={() => setShowAddModal(true)}
            className="self-start sm:self-auto"
          >
            <Plus className="size-4" />
            <span>Add Action Item</span>
          </Button>
        }
      />

      {/* Progress & Quick Stats Card */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Operational Completion Progress
          </span>
          <span className="font-mono font-bold text-[#4F6DF5] dark:text-[#60A5FA]">
            {completedCount} of {totalCount} completed ({progressPercent}%)
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#4F6DF5] to-[#22D3EE] transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </Card>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Category Tabs */}
      <Card className="p-2">
        <Tabs
          mode="filter"
          label="Filter tasks by category"
          value={activeCategory}
          onChange={setActiveCategory}
          items={[
            { id: "ALL", label: "All Tasks" },
            { id: "PENDING", label: "Pending" },
            { id: "COMPLETED", label: "Completed" },
            { id: "STOCK_AUDIT", label: "Stock Audits" },
            { id: "INSPECTION", label: "Inspections" },
            { id: "LEAD_FOLLOWUP", label: "Lead Follow-ups" },
          ]}
        />
      </Card>

      {/* Tasks List */}
      <Card className="overflow-hidden divide-y divide-[var(--line)]">
        {filteredTasks.length === 0 ? (
          <EmptyState
            icon="CircleCheck"
            title="No tasks in this view."
            description='Select "All Tasks" or create a new action item above.'
            className="border-0 shadow-none bg-transparent"
          />
        ) : (
          filteredTasks.map((task) => {
            const isUpdating = isUpdatingId === task.id;
            const priorityTone =
              task.priority === "HIGH"
                ? "err"
                : task.priority === "MEDIUM"
                ? "warn"
                : "info";

            return (
              <div
                key={task.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                  task.completed
                    ? "bg-white/40 dark:bg-slate-900/25 opacity-75"
                    : "hover:bg-[#4F6DF5]/[0.04] dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleTask(task)}
                    disabled={isUpdating}
                    className="mt-0.5 text-slate-400 hover:text-[#4F6DF5] dark:hover:text-[#60A5FA] focus:outline-none transition-colors cursor-pointer"
                    aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
                  >
                    {isUpdating ? (
                      <Loader2 className="size-5 animate-spin text-[#4F6DF5] dark:text-[#60A5FA]" />
                    ) : task.completed ? (
                      <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Square className="size-5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300" />
                    )}
                  </button>

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-semibold transition-all ${
                          task.completed
                            ? "line-through text-slate-400 dark:text-slate-500"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {task.title}
                      </span>

                      <Badge tone={priorityTone} className="text-[10px]">
                        {task.priority}
                      </Badge>
                    </div>

                    {task.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-sans">
                        {task.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono shrink-0">
                  <Clock className="size-3 text-slate-400 dark:text-slate-500" />
                  <span>{task.dueDate}</span>
                </div>
              </div>
            );
          })
        )}
      </Card>

      {/* Add Task Modal */}
      <Modal
        open={showAddModal}
        onClose={() => !isSubmitting && setShowAddModal(false)}
        title="Add Operational Task or Follow-up"
        description="New Action Item"
        size="md"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAddModal(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="employee-add-task-form"
              variant="grad"
              size="sm"
              loading={isSubmitting}
              loadingText="Adding..."
            >
              Add Task
            </Button>
          </>
        }
      >
        <form id="employee-add-task-form" onSubmit={handleCreateNewTask} className="space-y-4">
          <Field label="Task Title" required>
            <Input
              type="text"
              required
              placeholder="e.g. Verify serial barcodes for pallet 12"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
            />
          </Field>

          <Field label="Operational Details / Notes">
            <Textarea
              rows={3}
              placeholder="Additional instructions, reference codes, or fulfillment notes..."
              value={newTaskNotes}
              onChange={(e) => setNewTaskNotes(e.target.value)}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
