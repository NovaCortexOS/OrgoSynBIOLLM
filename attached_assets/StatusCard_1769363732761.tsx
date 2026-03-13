import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatusCardProps {
  title: string;
  value: string | number | ReactNode;
  icon?: ReactNode;
  status?: "healthy" | "warning" | "critical" | "neutral";
  subtitle?: string;
  className?: string;
}

export function StatusCard({ title, value, icon, status = "neutral", subtitle, className }: StatusCardProps) {
  const statusColors = {
    healthy: "border-primary/50 bg-primary/5 text-primary",
    warning: "border-yellow-500/50 bg-yellow-500/5 text-yellow-500",
    critical: "border-destructive/50 bg-destructive/5 text-destructive",
    neutral: "border-white/10 bg-secondary/40 text-muted-foreground",
  };

  const glowColors = {
    healthy: "shadow-[0_0_20px_-5px_rgba(0,255,65,0.3)]",
    warning: "shadow-[0_0_20px_-5px_rgba(234,179,8,0.3)]",
    critical: "shadow-[0_0_20px_-5px_rgba(239,68,68,0.3)]",
    neutral: "",
  };

  return (
    <div className={cn(
      "border p-6 relative overflow-hidden transition-all duration-300 hover:-translate-y-1",
      statusColors[status],
      glowColors[status],
      className
    )}>
      {/* Corner accents */}
      <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-current opacity-50" />
      <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-current opacity-50" />
      <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-current opacity-50" />
      <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-current opacity-50" />

      <div className="flex justify-between items-start mb-4">
        <h3 className="text-sm font-mono tracking-widest uppercase opacity-80">{title}</h3>
        {icon && <div className="opacity-80">{icon}</div>}
      </div>
      
      <div className="text-3xl font-display font-bold tracking-tight text-foreground">
        {value}
      </div>
      
      {subtitle && (
        <div className="mt-2 text-xs font-mono opacity-60">
          {subtitle}
        </div>
      )}
    </div>
  );
}
