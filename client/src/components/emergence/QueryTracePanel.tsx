import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChevronDown, ChevronRight, Search, AlertTriangle, Trophy } from "lucide-react";

interface TowerScore {
  towerId: string;
  score: number;
  alignment: number;
  fatigueMultiplier?: number;
  similarity?: number;
  distance?: number;
}

interface QueryTrace {
  id: number;
  query: string;
  normalizedQuery?: string;
  queryIntent?: string;
  routingMode?: string;
  topKTowers?: TowerScore[];
  winningTower?: string;
  winnerReason?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  crystallizedOutput?: string;
  processingTimeMs?: number;
  createdAt: string;
}

interface QueryTracesResponse {
  count: number;
  traces: QueryTrace[];
  timestamp: number;
}

export function QueryTracePanel() {
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const { data, isLoading, error } = useQuery<QueryTracesResponse>({
    queryKey: ["/api/tga1/query-traces"],
    refetchInterval: 10000,
  });

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const formatScore = (score: number) => (score * 100).toFixed(1);

  return (
    <Card className="h-full flex flex-col" data-testid="panel-query-trace">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Search className="h-5 w-5 text-primary" />
          Query Traces
        </CardTitle>
        <Badge variant="secondary" className="text-xs">
          {data?.count || 0} traces
        </Badge>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden p-0">
        <ScrollArea className="h-[400px] px-4 pb-4">
          {isLoading ? (
            <div
              className="flex items-center justify-center h-full text-muted-foreground text-sm"
              data-testid="text-loading"
            >
              Loading traces...
            </div>
          ) : error ? (
            <div
              className="flex items-center justify-center h-full text-destructive text-sm"
              data-testid="text-error"
            >
              Failed to load traces
            </div>
          ) : !data?.traces?.length ? (
            <div
              className="flex items-center justify-center h-full text-muted-foreground text-sm"
              data-testid="text-no-traces"
            >
              No query traces yet
            </div>
          ) : (
            <div className="space-y-2">
              {data?.traces?.map((trace: QueryTrace) => {
                const isExpanded = expandedIds.has(trace.id);
                return (
                  <div
                    key={trace.id}
                    className="rounded-md border border-border/50 overflow-hidden"
                    data-testid={`trace-item-${trace.id}`}
                  >
                    <button
                      onClick={() => toggleExpand(trace.id)}
                      className="w-full flex items-start gap-3 p-3 bg-muted/30 hover-elevate text-left"
                      data-testid={`button-expand-${trace.id}`}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="text-sm font-medium truncate">
                          {trace.query}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {trace.queryIntent && (
                            <Badge variant="outline" className="text-xs">
                              {trace.queryIntent}
                            </Badge>
                          )}
                          {trace.fallbackUsed && (
                            <Badge
                              variant="destructive"
                              className="text-xs"
                              data-testid={`badge-fallback-${trace.id}`}
                            >
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Fallback
                            </Badge>
                          )}
                          {trace.winningTower && (
                            <Badge
                              variant="outline"
                              className="text-xs bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            >
                              <Trophy className="h-3 w-3 mr-1" />
                              {trace.winningTower.slice(0, 12)}
                            </Badge>
                          )}
                          {trace.processingTimeMs !== undefined && (
                            <span className="text-xs text-muted-foreground font-mono">
                              {trace.processingTimeMs}ms
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="p-3 border-t border-border/50 space-y-3">
                        {trace.crystallizedOutput && (
                          <div className="p-2 rounded bg-muted/30 text-sm font-mono overflow-hidden">
                            <strong className="text-muted-foreground">Output:</strong>
                            <div className="mt-1 text-xs whitespace-pre-wrap break-words max-h-32 overflow-y-auto">
                              {trace.crystallizedOutput.slice(0, 300)}
                              {trace.crystallizedOutput.length > 300 && '...'}
                            </div>
                          </div>
                        )}

                        {trace.fallbackUsed && trace.fallbackReason && (
                          <div
                            className="p-2 rounded bg-destructive/10 border border-destructive/30 text-sm text-destructive"
                            data-testid={`text-fallback-reason-${trace.id}`}
                          >
                            <strong>Fallback Reason:</strong> {trace.fallbackReason}
                          </div>
                        )}

                        {trace.winnerReason && (
                          <div className="text-sm text-muted-foreground">
                            <strong>Winner Reason:</strong> {trace.winnerReason}
                          </div>
                        )}

                        {trace.topKTowers && trace.topKTowers.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                              Top {Math.min(10, trace.topKTowers.length)} Towers
                            </div>
                            <div className="space-y-1">
                              {trace.topKTowers.slice(0, 10).map((tower: TowerScore, idx: number) => (
                                <div
                                  key={tower.towerId}
                                  className={`flex items-center gap-2 p-2 rounded text-sm ${
                                    trace.winningTower === tower.towerId
                                      ? "bg-emerald-500/10 border border-emerald-500/30"
                                      : "bg-muted/20"
                                  }`}
                                  data-testid={`tower-score-${trace.id}-${idx}`}
                                >
                                  <span className="flex-shrink-0 w-5 text-xs text-muted-foreground">
                                    #{idx + 1}
                                  </span>
                                  <span className="flex-1 font-mono text-xs truncate">
                                    {tower.towerId?.slice(0, 12)}
                                  </span>
                                  <div className="flex items-center gap-3 text-xs">
                                    <span title="Score">
                                      Score: {formatScore(tower.score)}%
                                    </span>
                                    <span title="Alignment">
                                      Align: {formatScore(tower.alignment)}%
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
