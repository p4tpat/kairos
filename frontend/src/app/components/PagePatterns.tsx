import React, { useState } from "react";
import { AlertTriangle, Lightbulb, X } from "lucide-react";
import { Button, Dialog, DialogContent } from "./ui";
import { cn } from "./ui/utils";

interface PageHeaderProps {
  title: string;
  stageLabel?: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Standardized workspace header across Stage 1-3 and Role Portals.
 */
export function PageHeader({
  title,
  stageLabel,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-[#1E2E4A]",
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {title}
          </h1>
          {stageLabel && (
            <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] border border-blue-200/80 dark:border-blue-800/40">
              {stageLabel}
            </span>
          )}
        </div>
        {description && (
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Unified empty-state container with clear guidance and optional primary action.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#0B1220]/60 px-6 py-10",
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#155DFC] dark:bg-[#111A2E] dark:text-[#38BDF8] border border-blue-100 dark:border-[#1E2E4A]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "primary";
  onConfirm: () => void | Promise<void>;
  isLoading?: boolean;
}

/**
 * Accessible Radix confirmation modal replacing instant wipes or unguarded deletes.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "destructive",
  onConfirm,
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description} className="max-w-md">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 dark:border-amber-500/20 dark:bg-amber-950/20">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
            This action will take effect immediately across your active Kairos database state.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant}
            disabled={isLoading}
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
          >
            {isLoading ? "Processing..." : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface DismissibleTipProps {
  storageKey: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Non-blocking, user-dismissible 1-line workflow tip bar persisted in localStorage.
 */
export function DismissibleTip({
  storageKey,
  children,
  className,
}: DismissibleTipProps) {
  const fullKey = `kairos_tip_dismissed_${storageKey}`;
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(fullKey) === "1";
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    try {
      localStorage.setItem(fullKey, "1");
    } catch {
      // Ignore storage failures cleanly
    }
    setDismissed(true);
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3.5 py-2 text-xs text-slate-700 dark:border-blue-800/40 dark:bg-[#0B1220] dark:text-slate-300",
        className,
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#155DFC] dark:text-[#38BDF8]" />
        <span className="leading-snug">{children}</span>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss tip"
        className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-blue-100/70 hover:text-slate-700 dark:hover:bg-[#1E2E4A] dark:hover:text-slate-200 transition-colors cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
