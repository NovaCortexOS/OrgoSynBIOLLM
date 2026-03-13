import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Activity, Flame, Gauge, Brain, Sparkles } from "lucide-react";

interface TelemetryData {
  atp: number;
  entropy: number;
  pressure: number;
  selfCoherence: number;
  basinCounts?: {
    COGITO: number;
    ERGO_SUM: number;
    BRIDGE: number;
    total: number;
  };
  timestamp?: string;
}

interface TelemetryResponse {
  success: boolean;
  data: TelemetryData;
}

interface GaugeItemProps {
  label: string;
  value: number;
  icon: typeof Activity;
  color: string;
  description?: string;
  testId: string;
}

function GaugeItem({ label, value, icon: Icon, color, description, testId }: GaugeItemProps) {
  const percentage = Math.min(100, Math.max(0, value * 100));
  
  return (
    <div className="space-y-2" data-testid={testId}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className={`h-4 w-4 ${color}`} />
          <span className="text-sm font-medium">{label}</span>
        </div>
        <span className="text-sm font-mono text-muted-foreground">
          {percentage.toFixed(1)}%
        </span>
      </div>
      <div className="relative">
        <Progress
          value={percentage}
          className="h-2"
          data-testid={`progress-${testId}`}
        />
      </div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

interface HealthGaugesProps {
  isReadOnly?: boolean;
}

export function HealthGauges({ isReadOnly = true }: HealthGaugesProps) {
  const { data: response, isLoading, error } = useQuery<TelemetryResponse>({
    queryKey: ["/api/emergence/telemetry"],
    refetchInterval: 3000,
  });

  const data = response?.data;

  const gauges = [
    {
      label: "ATP",
      value: data?.atp ?? 0,
      icon: Flame,
      color: "text-orange-400",
      description: "Metabolic energy level",
      testId: "gauge-atp",
    },
    {
      label: "Entropy",
      value: data?.entropy ?? 0,
      icon: Sparkles,
      color: "text-purple-400",
      description: "System disorder measure",
      testId: "gauge-entropy",
    },
    {
      label: "Pressure",
      value: data?.pressure ?? 0,
      icon: Gauge,
      color: "text-blue-400",
      description: "Cognitive load pressure",
      testId: "gauge-pressure",
    },
    {
      label: "Self-Coherence",
      value: data?.selfCoherence ?? 0,
      icon: Brain,
      color: "text-emerald-400",
      description: "Internal consistency score",
      testId: "gauge-coherence",
    },
  ];

  return (
    <Card className="h-full" data-testid="panel-health-gauges">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Health Gauges
        </CardTitle>
        {data?.timestamp && (
          <span className="text-xs text-muted-foreground font-mono">
            {new Date(data.timestamp).toLocaleTimeString()}
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <div
            className="flex items-center justify-center h-32 text-muted-foreground text-sm"
            data-testid="text-loading"
          >
            Loading telemetry...
          </div>
        ) : error ? (
          <div
            className="flex items-center justify-center h-32 text-destructive text-sm"
            data-testid="text-error"
          >
            Failed to load telemetry
          </div>
        ) : (
          <>
            <div className="grid gap-4">
              {gauges.map((gauge) => (
                <GaugeItem key={gauge.testId} {...gauge} />
              ))}
            </div>

            {data?.basinCounts && (
              <div className="pt-4 border-t border-border/50">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                  Basin Counts by Lineage
                </div>
                <div className="grid grid-cols-3 gap-2" data-testid="basin-counts">
                  <div className="text-center p-2 rounded bg-blue-500/10 border border-blue-500/30">
                    <div className="text-lg font-bold text-blue-400">
                      {data.basinCounts.COGITO}
                    </div>
                    <div className="text-xs text-muted-foreground">COGITO</div>
                  </div>
                  <div className="text-center p-2 rounded bg-purple-500/10 border border-purple-500/30">
                    <div className="text-lg font-bold text-purple-400">
                      {data.basinCounts.ERGO_SUM}
                    </div>
                    <div className="text-xs text-muted-foreground">ERGO_SUM</div>
                  </div>
                  <div className="text-center p-2 rounded bg-emerald-500/10 border border-emerald-500/30">
                    <div className="text-lg font-bold text-emerald-400">
                      {data.basinCounts.BRIDGE}
                    </div>
                    <div className="text-xs text-muted-foreground">BRIDGE</div>
                  </div>
                </div>
                <div
                  className="text-center mt-2 text-sm text-muted-foreground"
                  data-testid="text-total-basins"
                >
                  Total: {data.basinCounts.total} basins
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
