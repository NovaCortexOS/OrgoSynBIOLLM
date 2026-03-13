/**
 * BioLLM Telemetry React Hooks
 * 
 * Custom React hooks for accessing telemetry data with SSE streaming and polling.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type {
  TelemetrySSEEvent,
  HomeostasisPacket,
  LorenzTelemetryResponse,
  FluorescentProbe,
  GenericTelemetryEvent,
  WORMReceipt,
  TelemetryStatus,
  DetectedAnomaly,
  EventQueryParams,
} from '@/types/telemetry-types';

const API_BASE = '/api/biollm/telemetry';

const ENDPOINTS = {
  status: `${API_BASE}/status`,
  events: `${API_BASE}/events`,
  homeostasis: `${API_BASE}/homeostasis`,
  lorenz: `${API_BASE}/lorenz`,
  probes: `${API_BASE}/probes`,
  wormReceipts: `${API_BASE}/worm`,
  anomalies: `${API_BASE}/anomalies`,
  stream: `${API_BASE}/stream`,
} as const;

const DEFAULT_POLL_INTERVAL = 5000;
const SLOW_POLL_INTERVAL = 30000;

export function usePolledData<T>(
  url: string,
  interval: number = DEFAULT_POLL_INTERVAL,
  enabled: boolean = true
): {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const json = await response.json();
      setData(json);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    if (!enabled) return;
    fetchData();
    const intervalId = setInterval(fetchData, interval);
    return () => clearInterval(intervalId);
  }, [fetchData, interval, enabled]);

  return { data, loading, error, refetch: fetchData };
}

export function useSSE<T>(
  url: string,
  onMessage: (data: T) => void,
  enabled: boolean = true
): {
  connected: boolean;
  error: string | null;
  reconnect: () => void;
} {
  const eventSourceRef = useRef<EventSource | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const connect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setConnected(true);
      setError(null);
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as T;
        onMessageRef.current(data);
      } catch (e) {
        console.error('[SSE] Parse error:', e);
      }
    };

    eventSource.onerror = () => {
      setConnected(false);
      setError('Connection lost - reconnecting...');
    };

    return eventSource;
  }, [url]);

  useEffect(() => {
    if (!enabled) return;
    const eventSource = connect();
    return () => {
      eventSource.close();
    };
  }, [connect, enabled]);

  const reconnect = useCallback(() => {
    connect();
  }, [connect]);

  return { connected, error, reconnect };
}

export function useTelemetryStream(enabled: boolean = true): {
  connected: boolean;
  error: string | null;
  lastEvent: TelemetrySSEEvent | null;
  events: TelemetrySSEEvent[];
  subscribe: (type: string, handler: (event: TelemetrySSEEvent) => void) => () => void;
} {
  const [lastEvent, setLastEvent] = useState<TelemetrySSEEvent | null>(null);
  const [events, setEvents] = useState<TelemetrySSEEvent[]>([]);
  const subscribersRef = useRef<Map<string, Set<(event: TelemetrySSEEvent) => void>>>(new Map());

  const handleMessage = useCallback((data: TelemetrySSEEvent) => {
    setLastEvent(data);
    setEvents(prev => [data, ...prev].slice(0, 500));

    const typeHandlers = subscribersRef.current.get(data.type);
    if (typeHandlers) {
      typeHandlers.forEach(handler => handler(data));
    }

    const wildcardHandlers = subscribersRef.current.get('*');
    if (wildcardHandlers) {
      wildcardHandlers.forEach(handler => handler(data));
    }
  }, []);

  const { connected, error } = useSSE<TelemetrySSEEvent>(
    ENDPOINTS.stream,
    handleMessage,
    enabled
  );

  const subscribe = useCallback((
    type: string,
    handler: (event: TelemetrySSEEvent) => void
  ) => {
    if (!subscribersRef.current.has(type)) {
      subscribersRef.current.set(type, new Set());
    }
    subscribersRef.current.get(type)!.add(handler);

    return () => {
      subscribersRef.current.get(type)?.delete(handler);
    };
  }, []);

  return { connected, error, lastEvent, events, subscribe };
}

export function useTelemetryStatus(): {
  data: TelemetryStatus | null;
  loading: boolean;
  error: string | null;
} {
  return usePolledData<TelemetryStatus>(ENDPOINTS.status, SLOW_POLL_INTERVAL);
}

export function useHomeostasis(): {
  data: HomeostasisPacket | null;
  loading: boolean;
  error: string | null;
} {
  const [sseData, setSseData] = useState<HomeostasisPacket | null>(null);
  const polled = usePolledData<HomeostasisPacket>(ENDPOINTS.homeostasis, DEFAULT_POLL_INTERVAL);
  const { subscribe } = useTelemetryStream();
  
  useEffect(() => {
    return subscribe('homeostasis', (event) => {
      if (event.type === 'homeostasis') {
        setSseData(event.packet);
      }
    });
  }, [subscribe]);

  return {
    data: sseData || polled.data,
    loading: polled.loading,
    error: polled.error,
  };
}

export function useLorenz(): {
  data: LorenzTelemetryResponse | null;
  loading: boolean;
  error: string | null;
  trajectory: Array<{ x: number; y: number; z: number; t: number }>;
} {
  const [trajectory, setTrajectory] = useState<Array<{ x: number; y: number; z: number; t: number }>>([]);
  const polled = usePolledData<LorenzTelemetryResponse>(ENDPOINTS.lorenz, DEFAULT_POLL_INTERVAL);
  const { subscribe } = useTelemetryStream();

  useEffect(() => {
    return subscribe('lorenz_step', (event) => {
      if (event.type === 'lorenz_step') {
        setTrajectory(prev => [...prev, event.state].slice(-500));
      }
    });
  }, [subscribe]);

  return {
    data: polled.data,
    loading: polled.loading,
    error: polled.error,
    trajectory,
  };
}

export function useProbes(): {
  data: FluorescentProbe[];
  loading: boolean;
  error: string | null;
} {
  const [probes, setProbes] = useState<FluorescentProbe[]>([]);
  const polled = usePolledData<FluorescentProbe[]>(ENDPOINTS.probes, DEFAULT_POLL_INTERVAL);
  const { subscribe } = useTelemetryStream();

  useEffect(() => {
    if (polled.data) {
      setProbes(polled.data);
    }
  }, [polled.data]);

  useEffect(() => {
    return subscribe('probe_update', (event) => {
      if (event.type === 'probe_update') {
        setProbes(prev => {
          const idx = prev.findIndex(p => p.geneId === event.geneId);
          if (idx >= 0) {
            const updated = [...prev];
            updated[idx] = {
              ...updated[idx],
              intensity: event.intensity,
              lastUpdated: event.timestamp,
            };
            return updated;
          }
          return prev;
        });
      }
    });
  }, [subscribe]);

  return {
    data: probes,
    loading: polled.loading,
    error: polled.error,
  };
}

export function useEvents(
  params?: EventQueryParams,
  limit: number = 100
): {
  data: GenericTelemetryEvent[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
} {
  const queryString = useMemo(() => {
    const searchParams = new URLSearchParams();
    if (params?.nodeId) searchParams.set('nodeId', params.nodeId);
    if (params?.eventType) searchParams.set('eventType', params.eventType);
    if (params?.category) searchParams.set('category', params.category);
    if (params?.severity) searchParams.set('severity', params.severity);
    if (params?.traceId) searchParams.set('traceId', params.traceId);
    if (params?.timeRange?.start) searchParams.set('startTime', String(params.timeRange.start));
    if (params?.timeRange?.end) searchParams.set('endTime', String(params.timeRange.end));
    searchParams.set('limit', String(limit));
    return searchParams.toString();
  }, [params, limit]);

  const url = `${ENDPOINTS.events}?${queryString}`;
  const result = usePolledData<GenericTelemetryEvent[]>(url, DEFAULT_POLL_INTERVAL);
  
  return {
    data: result.data || [],
    loading: result.loading,
    error: result.error,
    refetch: result.refetch,
  };
}

export function useWORMReceipts(limit: number = 50): {
  data: WORMReceipt[];
  loading: boolean;
  error: string | null;
} {
  const [receipts, setReceipts] = useState<WORMReceipt[]>([]);
  const polled = usePolledData<WORMReceipt[]>(
    `${ENDPOINTS.wormReceipts}?limit=${limit}`,
    SLOW_POLL_INTERVAL
  );
  const { subscribe } = useTelemetryStream();

  useEffect(() => {
    if (polled.data) {
      setReceipts(polled.data);
    }
  }, [polled.data]);

  useEffect(() => {
    return subscribe('worm_receipt', (event) => {
      if (event.type === 'worm_receipt') {
        setReceipts(prev => [event.receipt, ...prev].slice(0, limit));
      }
    });
  }, [subscribe, limit]);

  return {
    data: receipts,
    loading: polled.loading,
    error: polled.error,
  };
}

export function useAnomalies(): {
  data: DetectedAnomaly[];
  loading: boolean;
  error: string | null;
  dismiss: (index: number) => void;
} {
  const [anomalies, setAnomalies] = useState<DetectedAnomaly[]>([]);
  const polled = usePolledData<DetectedAnomaly[]>(ENDPOINTS.anomalies, DEFAULT_POLL_INTERVAL);
  const { subscribe } = useTelemetryStream();

  useEffect(() => {
    if (polled.data) {
      setAnomalies(polled.data);
    }
  }, [polled.data]);

  useEffect(() => {
    return subscribe('anomaly_detected', (event) => {
      if (event.type === 'anomaly_detected') {
        setAnomalies(prev => [event.anomaly, ...prev].slice(0, 20));
      }
    });
  }, [subscribe]);

  const dismiss = useCallback((index: number) => {
    setAnomalies(prev => prev.filter((_, i) => i !== index));
  }, []);

  return {
    data: anomalies,
    loading: polled.loading,
    error: polled.error,
    dismiss,
  };
}
