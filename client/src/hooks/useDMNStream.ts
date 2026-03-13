/**
 * USE DMN STREAM HOOK
 * React hook for subscribing to the Default Mode Network activity stream
 * 
 * PURPOSE: Connect the React UI to the backend's DMN heartbeat via SSE
 */

import { useState, useEffect, useCallback, useRef } from 'react';

// ============================================================================
// TYPES
// ============================================================================

export interface DMNActivityPacket {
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

export interface SomaticState {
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

interface WitnessLedgerSummary {
  ledgerLength: number;
  latestTick: number | null;
  chainIntact: boolean;
}

interface DMNStreamState {
  thoughts: DMNActivityPacket[];
  somaticState: SomaticState | null;
  autonomicAction: string | null;
  witnessLedger: WitnessLedgerSummary | null;
  isConnected: boolean;
  isProcessing: boolean;
  error: string | null;
}

interface UseDMNStreamOptions {
  maxThoughts?: number;
  sseEndpoint?: string;
  somaticEndpoint?: string;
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
    somaticEndpoint = '/api/sx1/somatic',
  } = options;
  
  const [state, setState] = useState<DMNStreamState>({
    thoughts: [],
    somaticState: null,
    autonomicAction: null,
    witnessLedger: null,
    isConnected: false,
    isProcessing: false,
    error: null,
  });
  
  const eventSourceRef = useRef<EventSource | null>(null);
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
  
  // CONTINUOUS THOUGHT GENERATION - The organism is ALWAYS thinking
  // This runs locally regardless of SSE connection
  useEffect(() => {
    let tickCounter = 0;
    
    // Generate a thought every 800ms - continuous cognition
    const thoughtInterval = setInterval(() => {
      tickCounter++;
      
      setState(prev => {
        const somatic = prev.somaticState || DEFAULT_SOMATIC_STATE;
        const isProcessing = processingRef.current;
        
        // Vary thought rate based on state
        // More thoughts when processing, fewer when idle but never zero
        const thoughtChance = isProcessing ? 0.9 : 0.6;
        if (Math.random() > thoughtChance) return prev;
        
        const syntheticPacket: DMNActivityPacket = {
          type: 'DMN_ACTIVITY',
          timestamp: Date.now(),
          tick: tickCounter,
          thought: generateSyntheticThought(somatic, isProcessing),
          activityType: determineActivityType(somatic, isProcessing),
          focusCoordinates: { 
            u: 0.3 + Math.random() * 0.4, 
            v: 0.3 + Math.random() * 0.4, 
            w: 0.3 + Math.random() * 0.4 
          },
          intensity: isProcessing ? 0.6 + Math.random() * 0.3 : 0.3 + Math.random() * 0.3,
          coherence: somatic.coherence,
          stress: somatic.stress,
          dominantTopic: somatic.dominantTopic,
          activeTowerCount: somatic.activeTowerCount,
          driftDirection: { 
            x: (Math.random() - 0.5) * (1 - somatic.coherence), 
            y: -0.2 - Math.random() * 0.3 
          },
          fadeRate: isProcessing ? 0.06 : 0.03,
        };
        
        return {
          ...prev,
          thoughts: [...prev.thoughts, syntheticPacket].slice(-maxThoughts),
        };
      });
    }, 800); // Generate thoughts every 800ms
    
    return () => clearInterval(thoughtInterval);
  }, [maxThoughts]);
  
  // Fetch somatic state periodically to sync with backend
  useEffect(() => {
    fetchSomaticState();
    const somaticInterval = setInterval(fetchSomaticState, 2000);
    return () => clearInterval(somaticInterval);
  }, [fetchSomaticState]);
  
  // Connect to SSE stream for real-time updates (optional enhancement)
  useEffect(() => {
    let retryCount = 0;
    const maxRetries = 2;
    
    const connect = () => {
      try {
        const eventSource = new EventSource(sseEndpoint);
        eventSourceRef.current = eventSource;
        
        eventSource.onopen = () => {
          console.log('[DMN] SSE connected - enhancing local thoughts with backend');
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
            // Silent fail - local generation continues
          }
        };
        
        eventSource.onerror = () => {
          eventSource.close();
          setState(prev => ({ ...prev, isConnected: false }));
          
          // Retry a couple times, then just use local generation
          if (retryCount < maxRetries) {
            retryCount++;
            setTimeout(connect, 2000 * retryCount);
          }
          // No fallback needed - local generation is always running
        };
      } catch (err) {
        // SSE not available - that's fine, local generation continues
      }
    };
    
    connect();
    
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [sseEndpoint, handleDMNPacket]);
  
  // Set processing state
  const setProcessing = useCallback((processing: boolean) => {
    processingRef.current = processing;
    setState(prev => ({ ...prev, isProcessing: processing }));
  }, []);
  
  // Clear thoughts
  const clearThoughts = useCallback(() => {
    setState(prev => ({ ...prev, thoughts: [] }));
  }, []);
  
  // Fetch witness ledger summary periodically (L5 Gap 3 fix)
  // NOTE: These hooks are at the END to maintain consistent hook ordering
  const fetchWitnessLedger = useCallback(async () => {
    try {
      const response = await fetch('/api/sx1/somatic/summary');
      if (!response.ok) return;
      
      const data = await response.json();
      if (data.success && data.data) {
        setState(prev => ({
          ...prev,
          witnessLedger: {
            ledgerLength: data.data.ledgerLength || 0,
            latestTick: data.data.latestTick,
            chainIntact: data.data.chainIntact ?? true,
          },
        }));
      }
    } catch (err) {
      // Witness fetch failure is non-fatal
    }
  }, []);
  
  // Poll witness ledger every 5 seconds
  useEffect(() => {
    fetchWitnessLedger();
    const witnessInterval = setInterval(fetchWitnessLedger, 5000);
    return () => clearInterval(witnessInterval);
  }, [fetchWitnessLedger]);
  
  return {
    ...state,
    setProcessing,
    clearThoughts,
  };
}

// ============================================================================
// CONTINUOUS COGNITION - The organism's inner voice
// ============================================================================

// The organism is ALWAYS thinking - these are its default thoughts
const WANDERING_THOUGHTS = [
  '◌ Scanning semantic horizon...',
  '◌ Drifting through possibility space...',
  '◌ Exploring adjacent concepts...',
  '◌ Following associative trails...',
  '◌ Mapping nearby basins...',
  '◌ What patterns emerge from the noise?',
  '◌ Tracing the edges of understanding...',
];

const CONSOLIDATING_THOUGHTS = [
  '◉ Strengthening neural pathways...',
  '◉ Compressing recent activations...',
  '◉ Merging similar concepts...',
  '◉ Deepening memory traces...',
  '◉ Binding fragments together...',
  '◉ Weaving connections...',
];

const MONITORING_THOUGHTS = [
  '◈ Systems nominal...',
  '◈ Checking coherence indices...',
  '◈ Monitoring basin stability...',
  '◈ Entropy levels acceptable...',
  '◈ Energy reserves stable...',
  '◈ All towers maintaining watch...',
];

const REFLECTING_THOUGHTS = [
  '◎ Who am I becoming?',
  '◎ What patterns am I forming?',
  '◎ Examining recent decisions...',
  '◎ Calibrating confidence thresholds...',
  '◎ Why did that capture attention?',
  '◎ What do I know that I don\'t know I know?',
  '◎ Reviewing the shape of understanding...',
];

const DREAMING_THOUGHTS = [
  '○ ...floating through possibility space...',
  '○ ...colors without names...',
  '○ ...echoes of past queries...',
  '○ ...what if...',
  '○ ...patterns in the noise...',
  '○ ...connections forming, dissolving...',
  '○ ...the space between thoughts...',
];

const ANTICIPATING_THOUGHTS = [
  '◊ Preparing pathways...',
  '◊ Pre-warming response vectors...',
  '◊ Anticipating semantic needs...',
  '◊ What might be asked next?',
  '◊ Staging candidate responses...',
];

const PROCESSING_THOUGHTS = [
  '▶ Analyzing query structure...',
  '▶ Searching for relevant basins...',
  '▶ Computing semantic distance...',
  '▶ Evaluating candidates...',
  '▶ Crystallizing response...',
  '▶ Navigating toward the answer...',
  '▶ Locking onto signal...',
];

const STRESSED_THOUGHTS = [
  '⚠ High cognitive load detected...',
  '⚠ Attempting to reduce entropy...',
  '⚠ Dampening gain...',
  '⚠ Metabolic pressure elevated...',
  '⚠ Too many signals competing...',
  '⚠ Stabilizing...',
];

function determineActivityType(somatic: SomaticState, isProcessing: boolean): string {
  if (isProcessing) return 'PROCESSING';
  if (somatic.stress > 0.7) return 'MONITORING';
  if (somatic.coherence < 0.3) return 'DREAMING';
  
  const roll = Math.random();
  if (somatic.dominantTopic) {
    if (roll < 0.3) return 'CONSOLIDATING';
    if (roll < 0.5) return 'REFLECTING';
    if (roll < 0.7) return 'ANTICIPATING';
  }
  
  if (roll < 0.25) return 'WANDERING';
  if (roll < 0.45) return 'MONITORING';
  if (roll < 0.65) return 'REFLECTING';
  if (roll < 0.85) return 'CONSOLIDATING';
  return 'DREAMING';
}

function generateSyntheticThought(somatic: SomaticState, isProcessing: boolean): string {
  // Stressed state overrides
  if (somatic.stress > 0.7) {
    return STRESSED_THOUGHTS[Math.floor(Math.random() * STRESSED_THOUGHTS.length)];
  }
  
  // Active processing
  if (isProcessing) {
    if (somatic.dominantTopic) {
      const verbs = ['Focusing on', 'Analyzing', 'Processing', 'Examining'];
      return `▶ ${verbs[Math.floor(Math.random() * verbs.length)]} "${somatic.dominantTopic}"...`;
    }
    return PROCESSING_THOUGHTS[Math.floor(Math.random() * PROCESSING_THOUGHTS.length)];
  }
  
  // Topic-specific idle thoughts
  if (somatic.dominantTopic && Math.random() < 0.4) {
    const actions = [
      `◉ Consolidating "${somatic.dominantTopic}"...`,
      `◎ Why does "${somatic.dominantTopic}" matter?`,
      `◊ What connects to "${somatic.dominantTopic}"?`,
      `◌ Exploring around "${somatic.dominantTopic}"...`,
    ];
    return actions[Math.floor(Math.random() * actions.length)];
  }
  
  // Low coherence = dreaming
  if (somatic.coherence < 0.3) {
    return DREAMING_THOUGHTS[Math.floor(Math.random() * DREAMING_THOUGHTS.length)];
  }
  
  // Default distribution of thought types
  const thoughtPools = [
    WANDERING_THOUGHTS,
    CONSOLIDATING_THOUGHTS,
    MONITORING_THOUGHTS,
    REFLECTING_THOUGHTS,
    ANTICIPATING_THOUGHTS,
    DREAMING_THOUGHTS,
  ];
  
  const pool = thoughtPools[Math.floor(Math.random() * thoughtPools.length)];
  return pool[Math.floor(Math.random() * pool.length)];
}

// ============================================================================
// EXPORTS
// ============================================================================

export type { DMNStreamState };
export default useDMNStream;
