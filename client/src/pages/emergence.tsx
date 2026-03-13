import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Waves, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LiveEventFeed } from "@/components/emergence/LiveEventFeed";
import { QueryTracePanel } from "@/components/emergence/QueryTracePanel";
import { HealthGauges } from "@/components/emergence/HealthGauges";
import { CanaryScoreboard } from "@/components/emergence/CanaryScoreboard";
import { WormPanel } from "@/components/emergence/WormPanel";

export default function EmergencePage() {
  const [isReadOnly, setIsReadOnly] = useState(true);

  return (
    <div className="min-h-screen bg-background bg-grid">
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button
                variant="ghost"
                size="icon"
                data-testid="button-back-home"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <Waves className="h-6 w-6 text-primary" />
              <h1 className="text-xl font-bold">Emergence Dashboard</h1>
            </div>
          </div>
          
          {/* L5 Task C: Read-Only Lock Toggle */}
          <div className="flex items-center gap-2">
            {isReadOnly ? (
              <Badge variant="secondary" className="flex items-center gap-1" data-testid="badge-observer-mode">
                <Lock className="h-3 w-3" />
                Observer Mode
              </Badge>
            ) : (
              <Badge variant="default" className="flex items-center gap-1" data-testid="badge-edit-mode">
                <Unlock className="h-3 w-3" />
                Edit Mode
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReadOnly(!isReadOnly)}
              data-testid="button-toggle-readonly"
            >
              {isReadOnly ? "Unlock (TGA1)" : "Lock"}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {/* L5 Task C: Read-Only Banner */}
        {isReadOnly && (
          <div className="mb-4 p-3 rounded-md bg-muted/50 border border-border flex items-center gap-2" data-testid="banner-readonly">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              Read-only mode active. Mutation controls are disabled. Click "Unlock (TGA1)" to enable editing.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <LiveEventFeed />
            <QueryTracePanel />
          </div>

          <div className="space-y-6">
            <HealthGauges isReadOnly={isReadOnly} />
            <WormPanel />
            <CanaryScoreboard />
          </div>
        </div>
      </main>
    </div>
  );
}
