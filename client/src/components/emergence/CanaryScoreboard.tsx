import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle2, XCircle, Target, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  score?: number;
  expectedOutput?: string;
  actualOutput?: string;
  timestamp?: string;
}

interface ILEDScore {
  current: number;
  previous?: number;
  trend?: "up" | "down" | "stable";
}

interface CanaryData {
  setId: string;
  accuracy: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  results: TestResult[];
  iled?: ILEDScore;
  lastRun?: string;
}

export function CanaryScoreboard() {
  const { data, isLoading, error } = useQuery<CanaryData>({
    queryKey: ["/api/emergence/canary/default"],
    refetchInterval: 30000,
  });

  const accuracyPercentage = data?.accuracy != null ? (data.accuracy * 100).toFixed(1) : "0.0";

  const getTrendIcon = (trend?: string) => {
    switch (trend) {
      case "up":
        return <TrendingUp className="h-4 w-4 text-emerald-400" />;
      case "down":
        return <TrendingDown className="h-4 w-4 text-destructive" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <Card className="h-full flex flex-col" data-testid="panel-canary-scoreboard">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          Canary Scoreboard
        </CardTitle>
        {data?.setId && (
          <Badge variant="secondary" className="text-xs font-mono">
            {data.setId}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden space-y-4">
        {isLoading ? (
          <div
            className="flex items-center justify-center h-32 text-muted-foreground text-sm"
            data-testid="text-loading"
          >
            Loading canary data...
          </div>
        ) : error ? (
          <div
            className="flex items-center justify-center h-32 text-destructive text-sm"
            data-testid="text-error"
          >
            Failed to load canary data
          </div>
        ) : (
          <>
            <div
              className="text-center p-4 rounded-lg bg-muted/30 border border-border/50"
              data-testid="accuracy-display"
            >
              <div className="text-4xl font-bold text-primary mb-1">
                {accuracyPercentage}%
              </div>
              <div className="text-sm text-muted-foreground">
                Accuracy ({data?.passedTests || 0}/{data?.totalTests || 0} passed)
              </div>
            </div>

            {data?.iled && (
              <div
                className="flex items-center justify-center gap-3 p-3 rounded bg-muted/20 border border-border/50"
                data-testid="iled-score"
              >
                <span className="text-sm font-medium">ILED Score:</span>
                <span className="text-lg font-bold font-mono">
                  {data.iled.current.toFixed(3)}
                </span>
                <div className="flex items-center gap-1">
                  {getTrendIcon(data.iled.trend)}
                  {data.iled.previous != null && (
                    <span className="text-xs text-muted-foreground">
                      (was {data.iled.previous.toFixed(3)})
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex-1">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Recent Test Results
              </div>
              <ScrollArea className="h-[200px]">
                {!data?.results?.length ? (
                  <div
                    className="flex items-center justify-center h-full text-muted-foreground text-sm"
                    data-testid="text-no-results"
                  >
                    No test results yet
                  </div>
                ) : (
                  <div className="space-y-1">
                    {data.results.map((result, idx) => (
                      <div
                        key={result.id || idx}
                        className={`flex items-center gap-2 p-2 rounded text-sm ${
                          result.passed
                            ? "bg-emerald-500/10 border border-emerald-500/20"
                            : "bg-destructive/10 border border-destructive/20"
                        }`}
                        data-testid={`test-result-${result.id || idx}`}
                      >
                        {result.passed ? (
                          <CheckCircle2
                            className="h-4 w-4 flex-shrink-0 text-emerald-400"
                            data-testid={`icon-pass-${result.id || idx}`}
                          />
                        ) : (
                          <XCircle
                            className="h-4 w-4 flex-shrink-0 text-destructive"
                            data-testid={`icon-fail-${result.id || idx}`}
                          />
                        )}
                        <span className="flex-1 truncate">{result.name}</span>
                        {result.score != null && (
                          <span className="text-xs font-mono text-muted-foreground">
                            {(result.score * 100).toFixed(0)}%
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>

            {data?.lastRun && (
              <div
                className="text-xs text-muted-foreground text-center"
                data-testid="text-last-run"
              >
                Last run: {new Date(data.lastRun).toLocaleString()}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
