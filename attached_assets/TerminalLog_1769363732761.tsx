import { useRef, useEffect } from "react";
import { format } from "date-fns";
import { SentinelAlert } from "@shared/schema";
import { cn } from "@/lib/utils";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";

interface TerminalLogProps {
  logs: SentinelAlert[];
  className?: string;
}

export function TerminalLog({ logs, className }: TerminalLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of logs
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className={cn("border border-white/10 bg-black/90 font-mono text-xs p-4 h-64 overflow-y-auto relative", className)} ref={scrollRef}>
      <div className="absolute top-2 right-2 flex gap-1">
        <div className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
        <div className="w-2 h-2 rounded-full bg-yellow-500 animate-ping delay-75" />
        <div className="w-2 h-2 rounded-full bg-green-500 animate-ping delay-150" />
      </div>
      
      <div className="space-y-1">
        <div className="text-muted-foreground mb-2 opacity-50 border-b border-white/5 pb-2">
          &gt; TAIL -F /VAR/LOG/SENTINEL/ALERTS.LOG
        </div>
        
        {logs.length === 0 && (
          <div className="text-primary/50 italic">&gt; No active alerts detected...</div>
        )}

        {logs.map((log) => {
          const isCritical = log.severity === "CRITICAL";
          const isHigh = log.severity === "HIGH";
          
          return (
            <div key={log.alertId} className={cn(
              "flex gap-3 hover:bg-white/5 p-0.5 transition-colors cursor-default",
              isCritical ? "text-red-500" : isHigh ? "text-orange-400" : "text-primary/80"
            )}>
              <span className="opacity-50 w-24 shrink-0">
                {format(new Date(log.detectedAt), "HH:mm:ss.SSS")}
              </span>
              <span className="font-bold shrink-0 w-20">
                [{log.severity}]
              </span>
              <span className="truncate flex-1">
                {log.title}
              </span>
              <span className="opacity-50 shrink-0">
                {log.category}
              </span>
            </div>
          );
        })}
        
        <div className="h-4 w-2 bg-primary animate-pulse mt-2" />
      </div>
    </div>
  );
}
