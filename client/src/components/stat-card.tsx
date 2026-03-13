import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  color?: "primary" | "secondary" | "accent";
  className?: string;
  isLive?: boolean;
}

export function StatCard({ title, value, icon: Icon, trend, color = "primary", className, isLive }: StatCardProps) {
  const [hasChanged, setHasChanged] = useState(false);
  const prevValueRef = useRef<string | number>(value);

  useEffect(() => {
    if (prevValueRef.current !== value) {
      setHasChanged(true);
      prevValueRef.current = value;
      const timer = setTimeout(() => setHasChanged(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [value]);

  const colorMap = {
    primary: "text-primary bg-primary/10 border-primary/20",
    secondary: "text-secondary bg-secondary/10 border-secondary/20",
    accent: "text-accent bg-accent/10 border-accent/20",
  };

  return (
    <motion.div 
      className={cn(
        "bg-card/40 backdrop-blur-sm border border-border p-6 rounded-2xl hover:border-border/80 transition-all duration-300 shadow-lg shadow-black/5 relative overflow-hidden",
        hasChanged && "ring-2 ring-primary/50",
        className
      )}
      animate={hasChanged ? { scale: [1, 1.02, 1] } : {}}
      transition={{ duration: 0.3 }}
    >
      {isLive && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          <span className="text-[10px] text-green-500 font-mono uppercase">Live</span>
        </div>
      )}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <AnimatePresence mode="wait">
            <motion.h3 
              key={String(value)}
              initial={hasChanged ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="mt-2 text-3xl font-bold font-display tracking-tight text-foreground"
            >
              {value}
            </motion.h3>
          </AnimatePresence>
          {trend && (
            <p className="mt-1 text-xs font-mono text-primary/80">
              {trend}
            </p>
          )}
        </div>
        <div className={cn("p-3 rounded-xl", colorMap[color])}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </motion.div>
  );
}
