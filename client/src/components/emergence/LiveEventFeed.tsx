import { useEffect, useState, useRef } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Activity, Zap, Link2, Brain } from "lucide-react";

interface EmergenceEvent {
  id?: number;
  eventType: string;
  basinId?: string;
  timestamp?: number;
  data?: {
    semanticName?: string;
    level?: number;
    [key: string]: unknown;
  };
  payload?: {
    semanticName?: string;
    level?: number;
    [key: string]: unknown;
  };
  parentLineage?: string;
  createdAt?: string;
}

const lineageColors: Record<string, string> = {
  COGITO_LINEAGE: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  ERGO_SUM_LINEAGE: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  BRIDGE: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  NEUTRAL: "bg-slate-500/20 text-slate-400 border-slate-500/30",
};

const lineageLabels: Record<string, string> = {
  COGITO_LINEAGE: "COGITO",
  ERGO_SUM_LINEAGE: "ERGO_SUM",
  BRIDGE: "BRIDGE",
  NEUTRAL: "NEUTRAL",
};

const eventTypeIcons: Record<string, typeof Activity> = {
  basinCreated: Brain,
  pollination: Link2,
  default: Activity,
};

export function LiveEventFeed() {
  const [events, setEvents] = useState<EmergenceEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const eventSource = new EventSource("/api/emergence/stream");

    eventSource.onopen = () => {
      setConnected(true);
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setEvents((prev) => {
          const updated = [data, ...prev].slice(0, 200);
          return updated;
        });
      } catch (err) {
        console.error("Failed to parse SSE event:", err);
      }
    };

    eventSource.onerror = () => {
      setConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, []);

  const formatTimestamp = (ts: string | number | undefined) => {
    if (!ts) return "--:--:--";
    try {
      const date = typeof ts === 'number' ? new Date(ts) : new Date(ts);
      if (isNaN(date.getTime())) return "--:--:--";
      return date.toLocaleTimeString("en-US", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return "--:--:--";
    }
  };

  return (
    <Card className="h-full flex flex-col" data-testid="panel-live-event-feed">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Live Event Feed
        </CardTitle>
        <Badge
          variant={connected ? "default" : "destructive"}
          className="text-xs"
          data-testid="badge-connection-status"
        >
          {connected ? "Connected" : "Disconnected"}
        </Badge>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden p-0">
        <ScrollArea className="h-[400px] px-4 pb-4" ref={scrollRef}>
          {events.length === 0 ? (
            <div
              className="flex items-center justify-center h-full text-muted-foreground text-sm"
              data-testid="text-no-events"
            >
              Waiting for events...
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((event, index) => {
                const IconComponent =
                  eventTypeIcons[event.eventType] || eventTypeIcons.default;
                const lineageKey = event.parentLineage || "NEUTRAL";
                const lineageLabel = lineageLabels[lineageKey] || lineageKey;
                const lineageColor = lineageColors[lineageKey] || lineageColors.NEUTRAL;
                const eventData = event.data || event.payload;
                const semanticName = eventData?.semanticName;
                const eventTime = event.timestamp || event.createdAt;
                return (
                  <div
                    key={event.id ?? index}
                    className="flex items-start gap-3 p-2 rounded-md bg-muted/30 border border-border/50"
                    data-testid={`event-item-${index}`}
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      <IconComponent className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className="text-xs font-mono"
                          data-testid={`badge-event-type-${index}`}
                        >
                          {event.eventType}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`text-xs ${lineageColor}`}
                          data-testid={`badge-lineage-${index}`}
                        >
                          {lineageLabel}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground truncate">
                        <span className="font-mono text-xs">
                          {event.basinId?.slice(0, 12)}...
                        </span>
                        {semanticName && (
                          <span className="ml-2 text-foreground/80">
                            {semanticName}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-xs text-muted-foreground font-mono">
                      {formatTimestamp(eventTime)}
                    </div>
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
