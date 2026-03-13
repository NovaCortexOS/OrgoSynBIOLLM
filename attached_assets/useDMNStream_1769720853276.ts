/**
 * USE DMN STREAM HOOK
 * React hook for subscribing to the Default Mode Network activity stream
 * 
 * PURPOSE: Connect the React UI to the backend's DMN heartbeat via SSE
 * 
 * USAGE:
 * ```tsx
 * const { 
 *   thoughts, 
 *   somaticState, 
 *   isConnected,
 *   isProcessing 
 * } = useDMNStream();
 * 
 * return (
 *   <SomaticHalo stress={somaticState.stress} coherence={somaticState.coherence}>
 *     <ThoughtStream dmnStream={thoughts} isProcessingQuery={isProcessing} />
 *   </SomaticHalo>
 * );
 * ```
 */

import { useState, useEffect, useCallback, useRef } from 'react';

// ============================================================================
// TYPES
// ============================================================================

interface DMNActivityPacket {
  type: 'DMN_ACTIVITY';
  timestamp: number;
  tick: number;
  thought: string;
  activityType: string;
  focusCoordinates: { u: number; v: number; w: number };
  intensity: number;
  coherence: number;
  stress: number;
  dominantTopic: string | null;
  activeTowerCount: number;
  driftDirection: { x: number; y: number };
  fadeRate: number;
}

interface SomaticState {
  globalClarity: number;
  cognitiveLoad: 'light' | 'moderate' | 'heavy' | 'saturated';
  dominantTopic: string | null;
  routingStatus: string;
  winner: string | null;
  stressLevel: 'calm' | 'alert' | 'stressed' | 'overwhelmed';
  stress: number;
  coherence: number;
  entropy: number;
  candidateCount: number;
  activeTowerCount: number;
  competitionIntensity: number;
  tick: number;
  timestamp: number;
  needsClarification: boolean;
  shouldDampen: boolean;
  shouldAllowMore: boolean;
}

interface DMNStreamState {
  thoughts: DMNActivityPacket[];
  somaticState: SomaticState | null;
  autonomicAction: string | null;
  isConnected: boolean;
  isProcessing: boolean;
  error: string | null;
}

interface UseDMNStreamOptions {
  maxThoughts?: number;
  sseEndpoint?: string;
  somaticEndpoint?: string;
  pollInterval?: number;  // Fallback polling interval if SSE unavailable
}

// ============================================================================
// DEFAULT SOMATIC STATE
// ============================================================================

const DEFAULT_SOMATIC_STATE: SomaticState = {
  globalClarity: 0.5,
  cognitiveLoad: 'light',
  dominantTopic: null,
  routingStatus: 'IDLE',
  winner: null,
  stressLevel: 'calm',
  stress: 0.2,
  coherence: 0.5,
  entropy: 0.3,
  candidateCount: 0,
  activeTowerCount: 0,
  competitionIntensity: 0,
  tick: 0,
  timestamp: Date.now(),
  needsClarification: false,
  shouldDampen: false,
  shouldAllowMore: false,
};

// ============================================================================
// HOOK IMPLEMENTATION
// ============================================================================

export function useDMNStream(options: UseDMNStreamOptions = {}): DMNStreamState & {
  setProcessing: (processing: boolean) => void;
  clearThoughts: () => void;
} {
  const {
    maxThoughts = 50,
    sseEndpoint = '/api/dmn/stream',
    somaticEndpoint = '/api/somatic',
    pollInterval = 1000,
  } = options;
  
  const [state, setState] = useState<DMNStreamState>({
    thoughts: [],
    somaticState: null,
    autonomicAction: null,
    isConnected: false,
    isProcessing: false,
    error: null,
  });
  
  const eventSourceRef = useRef<EventSource | null>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const processingRef = useRef(false);
  
  // Fetch somatic state via REST
  const fetchSomaticState = useCallback(async () => {
    try {
      const response = await fetch(somaticEndpoint);
      if (!response.ok) throw new Error('Failed to fetch somatic state');
      
      const data = await response.json();
      if (data.success && data.data) {
        setState(prev => ({
          ...prev,
          somaticState: data.data,
          error: null,
        }));
      }
    } catch (err) {
      console.warn('[DMN] Somatic fetch failed:', err);
    }
  }, [somaticEndpoint]);
  
  // Handle incoming DMN packet
  const handleDMNPacket = useCallback((packet: DMNActivityPacket) => {
    setState(prev => {
      const newThoughts = [...prev.thoughts, packet].slice(-maxThoughts);
      
      // Extract somatic-like data from packet
      const somaticFromPacket: Partial<SomaticState> = {
        coherence: packet.coherence,
        stress: packet.stress,
        dominantTopic: packet.dominantTopic,
        activeTowerCount: packet.activeTowerCount,
        tick: packet.tick,
        timestamp: packet.timestamp,
      };
      
      return {
        ...prev,
        thoughts: newThoughts,
        somaticState: prev.somaticState 
          ? { ...prev.somaticState, ...somaticFromPacket }
          : { ...DEFAULT_SOMATIC_STATE, ...somaticFromPacket },
      };
    });
  }, [maxThoughts]);
  
  // Connect to SSE stream
  useEffect(() => {
    let retryCount = 0;
    const maxRetries = 3;
    
    const connect = () => {
      try {
        const eventSource = new EventSource(sseEndpoint);
        eventSourceRef.current = eventSource;
        
        eventSource.onopen = () => {
          console.log('[DMN] SSE connected');
          setState(prev => ({ ...prev, isConnected: true, error: null }));
          retryCount = 0;
        };
        
        eventSource.onmessage = (event) => {
          try {
            const packet = JSON.parse(event.data) as DMNActivityPacket;
            if (packet.type === 'DMN_ACTIVITY') {
              handleDMNPacket(packet);
            }
          } catch (err) {
            console.warn('[DMN] Failed to parse packet:', err);
          }
        };
        
        eventSource.onerror = (err) => {
          console.warn('[DMN] SSE error:', err);
          eventSource.close();
          setState(prev => ({ ...prev, isConnected: false }));
          
          // Retry with backoff
          if (retryCount < maxRetries) {
            retryCount++;
            setTimeout(connect, 1000 * retryCount);
          } else {
            // Fall back to polling
            console.log('[DMN] SSE failed, falling back to polling');
            startPolling();
          }
        };
      } catch (err) {
        console.warn('[DMN] Failed to create SSE:', err);
        startPolling();
      }
    };
    
    const startPolling = () => {
      if (pollIntervalRef.current) return;
      
      pollIntervalRef.current = setInterval(() => {
        fetchSomaticState();
        
        // Generate synthetic DMN packet from somatic state
        setState(prev => {
          if (!prev.somaticState) return prev;
          
          const syntheticPacket: DMNActivityPacket = {
            type: 'DMN_ACTIVITY',
            timestamp: Date.now(),
            tick: prev.somaticState.tick,
            thought: generateSyntheticThought(prev.somaticState, processingRef.current),
            activityType: prev.somaticState.stress > 0.5 ? 'MONITORING' : 'WANDERING',
            focusCoordinates: { u: 0.5, v: 0.5, w: 0.5 },
            intensity: 0.3 + prev.somaticState.coherence * 0.3,
            coherence: prev.somaticState.coherence,
            stress: prev.somaticState.stress,
            dominantTopic: prev.somaticState.dominantTopic,
            activeTowerCount: prev.somaticState.activeTowerCount,
            driftDirection: { x: (Math.random() - 0.5) * 0.5, y: -0.3 },
            fadeRate: 0.04,
          };
          
          return {
            ...prev,
            thoughts: [...prev.thoughts, syntheticPacket].slice(-maxThoughts),
          };
        });
      }, pollInterval);
    };
    
    // Initial somatic fetch
    fetchSomaticState();
    
    // Try SSE first
    connect();
    
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [sseEndpoint, pollInterval, handleDMNPacket, fetchSomaticState, maxThoughts]);
  
  // Set processing state
  const setProcessing = useCallback((processing: boolean) => {
    processingRef.current = processing;
    setState(prev => ({ ...prev, isProcessing: processing }));
  }, []);
  
  // Clear thoughts
  const clearThoughts = useCallback(() => {
    setState(prev => ({ ...prev, thoughts: [] }));
  }, []);
  
  return {
    ...state,
    setProcessing,
    clearThoughts,
  };
}

// ============================================================================
// SYNTHETIC THOUGHT GENERATOR (for polling fallback)
// ============================================================================

const IDLE_THOUGHTS = [
  'Scanning semantic horizon...',
  'Monitoring system health...',
  'Checking basin stability...',
  'Rebalancing attention weights...',
  'Consolidating recent activations...',
];

const PROCESSING_THOUGHTS = [
  'Analyzing query structure...',
  'Searching for relevant basins...',
  'Computing semantic distance...',
  'Evaluating candidates...',
  'Crystallizing response...',
];

const STRESSED_THOUGHTS = [
  'High cognitive load detected...',
  'Attempting to reduce entropy...',
  'Dampening gain...',
  'Metabolic pressure elevated...',
];

function generateSyntheticThought(somatic: SomaticState, isProcessing: boolean): string {
  if (somatic.stress > 0.7) {
    return STRESSED_THOUGHTS[Math.floor(Math.random() * STRESSED_THOUGHTS.length)];
  }
  
  if (isProcessing) {
    return PROCESSING_THOUGHTS[Math.floor(Math.random() * PROCESSING_THOUGHTS.length)];
  }
  
  if (somatic.dominantTopic) {
    const actions = ['Consolidating', 'Strengthening', 'Examining', 'Reflecting on'];
    const action = actions[Math.floor(Math.random() * actions.length)];
    return `${action} "${somatic.dominantTopic}"...`;
  }
  
  return IDLE_THOUGHTS[Math.floor(Math.random() * IDLE_THOUGHTS.length)];
}

// ============================================================================
// EXPORTS
// ============================================================================

export type { DMNActivityPacket, SomaticState, DMNStreamState };
export default useDMNStream;
