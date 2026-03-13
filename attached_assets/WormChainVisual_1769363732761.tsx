import { WormChainObservation } from "@shared/schema";
import { cn } from "@/lib/utils";
import { Lock, Link as LinkIcon, AlertOctagon } from "lucide-react";

interface WormChainVisualProps {
  chains: WormChainObservation[];
}

export function WormChainVisual({ chains }: WormChainVisualProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {chains.map((chain) => {
        const isHealthy = chain.chainIntegrity === "INTACT";
        
        return (
          <div key={chain.nodeId} className={cn(
            "border p-4 relative bg-black/40 backdrop-blur-sm transition-all",
            isHealthy ? "border-primary/30" : "border-destructive/50 shadow-[0_0_15px_rgba(239,68,68,0.15)]"
          )}>
            <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-2">
              <h4 className="font-bold text-lg font-display flex items-center gap-2">
                {isHealthy ? <Lock className="w-4 h-4 text-primary" /> : <AlertOctagon className="w-4 h-4 text-destructive animate-pulse" />}
                {chain.nodeId}
              </h4>
              <span className={cn(
                "text-xs px-2 py-0.5 font-mono",
                isHealthy ? "bg-primary/20 text-primary" : "bg-destructive/20 text-destructive animate-pulse"
              )}>
                {chain.chainIntegrity}
              </span>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                <span className="w-20">LAST HASH:</span>
                <span className="text-foreground truncate font-bold text-primary/80">
                  {chain.lastReceiptHash || "NULL"}
                </span>
              </div>
              
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                <span className="w-20">SEQ NUM:</span>
                <span className="text-foreground">{chain.lastSequenceNumber}</span>
              </div>

              {/* Chain Visualization */}
              <div className="flex gap-1 items-center mt-4 opacity-80">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center">
                    <div className={cn(
                      "w-8 h-8 border flex items-center justify-center",
                      isHealthy 
                        ? "border-primary/40 bg-primary/5 text-primary" 
                        : "border-destructive/40 bg-destructive/5 text-destructive"
                    )}>
                      <div className="w-1.5 h-1.5 bg-current" />
                    </div>
                    {i < 4 && <div className="w-4 h-px bg-current opacity-30" />}
                  </div>
                ))}
                <LinkIcon className={cn("w-4 h-4 ml-2", isHealthy ? "text-primary/50" : "text-destructive/50")} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
