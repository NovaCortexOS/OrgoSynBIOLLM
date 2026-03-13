/**
 * BioLLM Telemetry React Hooks
 * 
 * A collection of custom React hooks for accessing telemetry data.
 * These hooks handle SSE streaming, polling, and caching automatically.
 * 
 * Usage:
 * ```tsx
 * import { useTelemetryStream, useHomeostasis, useLorenz } from './telemetry-hooks';
 * 
 * function Dashboard() {
 *   const { connected, events } = useTelemetryStream();
 *   const { data: homeostasis } = useHomeostasis();
 *   const { data: lorenz } = useLorenz();
 *   // ... render
 * }
 * ```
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
  NodeHealth,
  MeshMetrics,
  DetectedAnomaly,
  ChromosomeVisualization,
  ModulationState,
  EventQueryParams,
  ChromosomeId,
} from './telemetry-types';

// =============================================================================
// CONFIGURATION
// =============================================================================

const API_BASE = '/api/biollm/telemetry';

const ENDPOINTS = {
  status: `${API_BASE}/status`,
  events: `${API_BASE}/events`,
  homeostasis: `${API_BASE}/homeostasis`,
  lorenz: `${API_BASE}/lorenz`,
  probes: `${API_BASE}/probes`,
  chromosome: (id: ChromosomeId) => `${API_BASE}/chromosome/${id}`,
  meshMetrics: `${API_BASE}/mesh-metrics`,
  nodeHealth: `${API_BASE}/node-health`,
  wormReceipts: `${API_BASE}/worm-receipts`,
  anomalies: `${API_BASE}/anomalies`,
  navigationLog: `${API_BASE}/navigation-log`,
  modulation: `${API_BASE}/modulation`,
  stream: `${API_BASE}/stream`,
} as const;

// Default polling intervals
const DEFAULT_POLL_INTERVAL = 5000; // 5 seconds
const SLOW_POLL_INTERVAL = 30000;   // 30 seconds

// =============================================================================
// BASE HOOKS
// =============================================================================

/**
 * Generic hook for fetching data with polling
 */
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

/**
 * Hook for Server-Sent Events connection with automatic reconnection
 */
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
  
  // Keep callback reference fresh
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

// =============================================================================
// TELEMETRY-SPECIFIC HOOKS
// =============================================================================

// Singleton stream for shared SSE connection
let sharedStreamInstance: {
  subscribe: (type: string, handler: (event: TelemetrySSEEvent) => void) => () => void;
  getConnected: () => boolean;
  getError: () => string | null;
} | null = null;

/**
 * Main hook for SSE telemetry stream with event dispatching
 */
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

    // Dispatch to type-specific subscribers
    const typeHandlers = subscribersRef.current.get(data.type);
    if (typeHandlers) {
      typeHandlers.forEach(handler => handler(data));
    }

    // Dispatch to wildcard subscribers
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

    // Return unsubscribe function
    return () => {
      subscribersRef.current.get(type)?.delete(handler);
    };
  }, []);

  return { connected, error, lastEvent, events, subscribe };
}

/**
 * Hook for telemetry status
 */
export function useTelemetryStatus(): {
  data: TelemetryStatus | null;
  loading: boolean;
  error: string | null;
} {
  return usePolledData<TelemetryStatus>(ENDPOINTS.status, SLOW_POLL_INTERVAL);
}

/**
 * Hook for homeostasis packet with SSE updates
 */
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

/**
 * Hook for Lorenz attractor telemetry with SSE updates
 */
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

/**
 * Hook for fluorescent probes with SSE updates
 */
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

/**
 * Hook for querying events from the event store
 */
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

/**
 * Hook for WORM receipts with SSE updates
 */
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

/**
 * Hook for node health data
 */
export function useNodeHealth(): {
  data: NodeHealth[] | null;
  loading: boolean;
  error: string | null;
} {
  return usePolledData<NodeHealth[]>(ENDPOINTS.nodeHealth, DEFAULT_POLL_INTERVAL);
}

/**
 * Hook for mesh metrics
 */
export function useMeshMetrics(): {
  data: MeshMetrics | null;
  loading: boolean;
  error: string | null;
} {
  return usePolledData<MeshMetrics>(ENDPOINTS.meshMetrics, DEFAULT_POLL_INTERVAL);
}

/**
 * Hook for detected anomalies with SSE updates
 */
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

/**
 * Hook for chromosome visualization
 */
export function useChromosome(chromosomeId: ChromosomeId): {
  data: ChromosomeVisualization | null;
  loading: boolean;
  error: string | null;
} {
  return usePolledData<ChromosomeVisualization>(
    ENDPOINTS.chromosome(chromosomeId),
    SLOW_POLL_INTERVAL
  );
}

/**
 * Hook for physics modulation state
 */
export function useModulation(): {
  data: ModulationState | null;
  loading: boolean;
  error: string | null;
} {
  return usePolledData<ModulationState>(ENDPOINTS.modulation, DEFAULT_POLL_INTERVAL);
}

/**
 * Hook for protein crystallization events
 */
export function useProteinEvents(): {
  events: Array<{
    proteinId: string;
    geneId: string;
    operatorCount: number;
    energy: number;
    timestamp: number;
  }>;
} {
  const [events, setEvents] = useState<Array<{
    proteinId: string;
    geneId: string;
    operatorCount: number;
    energy: number;
    timestamp: number;
  }>>([]);

  const { subscribe } = useTelemetryStream();

  useEffect(() => {
    return subscribe('protein_crystallized', (event) => {
      if (event.type === 'protein_crystallized') {
        setEvents(prev => [{
          proteinId: event.proteinId,
          geneId: event.geneId,
          operatorCount: event.operatorCount,
          energy: event.energy,
          timestamp: event.timestamp,
        }, ...prev].slice(0, 100));
      }
    });
  }, [subscribe]);

  return { events };
}

/**
 * Hook for organism state changes
 */
export function useOrganismState(): {
  state: string | null;
  stage: number;
  history: Array<{ state: string; stage: number; timestamp: number }>;
} {
  const [state, setState] = useState<string | null>(null);
  const [stage, setStage] = useState(0);
  const [history, setHistory] = useState<Array<{ state: string; stage: number; timestamp: number }>>([]);

  const { subscribe } = useTelemetryStream();

  useEffect(() => {
    return subscribe('organism_state', (event) => {
      if (event.type === 'organism_state') {
        setState(event.state);
        setStage(event.stage);
        setHistory(prev => [{
          state: event.state,
          stage: event.stage,
          timestamp: event.timestamp,
        }, ...prev].slice(0, 50));
      }
    });
  }, [subscribe]);

  return { state, stage, history };
}

// =============================================================================
// UTILITY HOOKS
// =============================================================================

/**
 * Hook for computing derived metrics from homeostasis
 */
export function useHomeostasisMetrics(): {
  isHealthy: boolean;
  isStressed: boolean;
  isExhausted: boolean;
  needsAttention: boolean;
  overallHealth: number;
} | null {
  const { data } = useHomeostasis();

  return useMemo(() => {
    if (!data) return null;

    const isStressed = data.stressIndex > 0.5;
    const isExhausted = data.metabolicPressure > 0.7;
    const hasInhibition = data.inhibitionSignal > 0.3;

    const overallHealth = (
      (1 - data.metabolicPressure) * 0.25 +
      (1 - data.stressIndex) * 0.25 +
      data.coherenceIndex * 0.25 +
      (1 - data.inhibitionSignal) * 0.25
    );

    return {
      isHealthy: overallHealth > 0.7,
      isStressed,
      isExhausted,
      needsAttention: isStressed || isExhausted || hasInhibition,
      overallHealth,
    };
  }, [data]);
}

/**
 * Hook for Lorenz attractor bounds checking
 */
export function useLorenzBounds(): {
  isWithinBounds: boolean;
  wing: 'left' | 'right' | 'transition';
  driftDetected: boolean;
} | null {
  const { data } = useLorenz();

  return useMemo(() => {
    if (!data?.currentState) return null;

    const { x, y, z } = data.currentState;
    const stats = data.stats;

    // Check if within expected Lorenz attractor bounds
    const isWithinBounds = 
      x >= -25 && x <= 25 &&
      y >= -30 && y <= 30 &&
      z >= 0 && z <= 55;

    // Determine which wing of the attractor
    const wing: 'left' | 'right' | 'transition' = 
      x < -5 ? 'left' : 
      x > 5 ? 'right' : 
      'transition';

    // Detect drift (abnormal bounds expansion)
    const driftDetected = 
      stats.maxX > 30 || stats.minX < -30 ||
      stats.maxY > 40 || stats.minY < -40 ||
      stats.maxZ > 60;

    return { isWithinBounds, wing, driftDetected };
  }, [data]);
}

/**
 * Combined hook for full telemetry dashboard state
 */
export function useTelemetryDashboard(): {
  status: TelemetryStatus | null;
  homeostasis: HomeostasisPacket | null;
  lorenz: LorenzTelemetryResponse | null;
  probes: FluorescentProbe[];
  events: GenericTelemetryEvent[];
  wormReceipts: WORMReceipt[];
  anomalies: DetectedAnomaly[];
  connected: boolean;
  loading: boolean;
} {
  const { connected } = useTelemetryStream();
  const { data: status, loading: statusLoading } = useTelemetryStatus();
  const { data: homeostasis, loading: homeostasisLoading } = useHomeostasis();
  const { data: lorenz, loading: lorenzLoading } = useLorenz();
  const { data: probes, loading: probesLoading } = useProbes();
  const { data: events, loading: eventsLoading } = useEvents({}, 50);
  const { data: wormReceipts, loading: wormLoading } = useWORMReceipts();
  const { data: anomalies } = useAnomalies();

  const loading = statusLoading || homeostasisLoading || lorenzLoading || 
                  probesLoading || eventsLoading || wormLoading;

  return {
    status,
    homeostasis,
    lorenz,
    probes,
    events,
    wormReceipts,
    anomalies,
    connected,
    loading,
  };
}
