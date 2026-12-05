import { CheckCircle2, Clock, MailWarning, ShieldOff } from "lucide-react";
import type { AccountStatus } from "../services/api";

interface AccountStatusBadgeProps {
  status?: AccountStatus | undefined;
  compact?: boolean;
}

const STATUS_CONFIG: Record<
  AccountStatus,
  {
    label: string;
    compactLabel: string;
    className: string;
    icon: typeof CheckCircle2;
  }
> = {
  active: {
    label: "Account Active",
    compactLabel: "Active",
    className:
      "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 border border-emerald-300/70 dark:border-emerald-500/30",
    icon: CheckCircle2,
  },
  pending: {
    label: "Pending Activation",
    compactLabel: "Pending",
    className:
      "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400 border border-amber-300/70 dark:border-amber-500/30",
    icon: Clock,
  },
  inactive: {
    label: "Deactivated",
    compactLabel: "Inactive",
    className:
      "bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-400 border border-red-300/70 dark:border-red-500/30",
    icon: ShieldOff,
  },
  none: {
    label: "No Account",
    compactLabel: "No Account",
    className:
      "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700",
    icon: MailWarning,
  },
};

export function AccountStatusBadge({
  status = "none",
  compact = false,
}: AccountStatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.none;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${cfg.className}`}
    >
      <Icon size={11} aria-hidden="true" />
      <span>{compact ? cfg.compactLabel : cfg.label}</span>
    </span>
  );
}
