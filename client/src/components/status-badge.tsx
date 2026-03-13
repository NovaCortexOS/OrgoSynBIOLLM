import { cn } from "@/lib/utils";
import { Loader2, CheckCircle, XCircle, Clock, AlertTriangle } from "lucide-react";

type Status = "running" | "completed" | "failed" | "pending" | "stalled";

export function StatusBadge({ status }: { status: string }) {
  const normalizedStatus = (status.toLowerCase() as Status);

  const styles = {
    running: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    completed: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    failed: "bg-red-500/10 text-red-500 border-red-500/20",
    pending: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    stalled: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  };

  const icons = {
    running: Loader2,
    completed: CheckCircle,
    failed: XCircle,
    pending: Clock,
    stalled: AlertTriangle,
  };

  const Icon = icons[normalizedStatus] || Clock;
  const style = styles[normalizedStatus] || styles.pending;

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border font-mono uppercase tracking-wide",
      style
    )}>
      <Icon className={cn("w-3.5 h-3.5", normalizedStatus === "running" && "animate-spin")} />
      {status}
    </span>
  );
}
