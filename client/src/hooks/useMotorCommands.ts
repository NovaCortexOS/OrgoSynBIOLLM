import { useState, useCallback } from 'react';
import type { 
  MotorCommandPayload, 
  MotorCommandResponse, 
  WORMReceipt,
  BabelCoordinate 
} from '@/pap/pap-types';

export interface L5QueryResult {
  query: string;
  crystallizedOutput: string | null;
  winningTower: string | null;
  towersAligned: number;
  snrMinimum: number;
  phaseLockThreshold: number;
  basinsLoaded: boolean;
  towerCount: number;
  atpCost: number;  // L5: ATP cost (0 for PHATIC bypass)
  decodeEvidence?: {
    expressionRate: number;
    alignedCount: number;
    totalChars: number;
    cubeDistance: number;
  };
  // L5 FAIL-CLOSED: Backend-provided routing status for frontend enforcement
  routingStatus?: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY';
  
  // PAP MANIFOLD: Query trace data for visualization
  queryTrace?: {
    queryCoordinates?: { u: number; v: number; w: number };
    winningTowerCoordinates?: { u: number; v: number; w: number };
    trajectory?: {
      basePosition: { u: number; v: number; w: number };
      jitteredPosition: { u: number; v: number; w: number };
      finalPosition: { u: number; v: number; w: number };
      orbitClass: string;
      closestApproach?: number;
      capturedBasinId?: string;
    };
    constitutional?: {
      sovereignty: {
        checked: boolean;
        violations: string[];
        constraintsApplied: string[];
      };
      trinity: {
        evidenceCount: number;
        riskLevel: string;
        forTGA1Review: boolean;
      };
      socratic: {
        challengeCount: number;
        challenges: string[];
      };
    };
    confidence?: number;
  };
}

interface UseMotorCommandsResult {
  emit: (payload: MotorCommandPayload) => Promise<MotorCommandResponse>;
  lastReceipt: WORMReceipt | null;
  isPending: boolean;
  error: string | null;
  lastAtpCost: number | null;
  lastQueryResult: L5QueryResult | null;
  navigate: (target: BabelCoordinate, immediate?: boolean) => Promise<void>;
  zoom: (delta: number) => Promise<void>;
  rotate: (delta: number) => Promise<void>;
  submitQuery: (query: string) => Promise<L5QueryResult | null>;
  probeBasin: (basinId: string) => Promise<void>;
  reinforceBasin: (basinId: string) => Promise<void>;
  modulateBias: (basinId: string, depthDelta: number) => Promise<void>;
  clampBasin: (basinId: string, clamp: boolean) => Promise<void>;
  balloonMemory: (serialNumber: string, content?: string, denomination?: 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL') => Promise<void>;
  condenseMemory: (basinId: string) => Promise<void>;
  probeReceipt: (receiptId: string) => Promise<void>;
  setMetabolicMode: (mode: 'ACTIVE' | 'REST' | 'DEEP') => Promise<void>;
}

export function useMotorCommands(): UseMotorCommandsResult {
  const [lastReceipt, setLastReceipt] = useState<WORMReceipt | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAtpCost, setLastAtpCost] = useState<number | null>(null);
  const [lastQueryResult, setLastQueryResult] = useState<L5QueryResult | null>(null);

  const emit = useCallback(async (payload: MotorCommandPayload): Promise<MotorCommandResponse> => {
    setIsPending(true);
    setError(null);
    setLastAtpCost(null);

    try {
      // Backend expects payload.type for discriminated union validation
      const response = await fetch('/api/pap/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: payload.type,
          payload,
          authorityContext: 'TGA1'  // Use TGA1 authority for chat queries
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        // Error might be a string or an object with message property
        let errorMessage = `HTTP ${response.status}`;
        if (typeof errorData.error === 'string') {
          errorMessage = errorData.error;
        } else if (errorData.error?.message) {
          errorMessage = errorData.error.message;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        }
        throw new Error(errorMessage);
      }

      const result: MotorCommandResponse = await response.json();
      
      if (result.receipt) {
        setLastReceipt(result.receipt);
        if (result.receipt.transitionType === 'ATP_DEBIT' && result.receipt.evidence?.payload?.cost) {
          setLastAtpCost(result.receipt.evidence.payload.cost);
        }
      }

      if (!result.success && result.error) {
        setError(result.error.message);
      }

      return result;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Unknown error';
      setError(message);
      throw e;
    } finally {
      setIsPending(false);
    }
  }, []);

  const navigate = useCallback(async (target: BabelCoordinate, immediate?: boolean) => {
    await emit({ type: 'NAVIGATE', target, immediate });
  }, [emit]);

  const zoom = useCallback(async (delta: number) => {
    await emit({ type: 'ZOOM', delta });
  }, [emit]);

  const rotate = useCallback(async (delta: number) => {
    await emit({ type: 'ROTATE', delta });
  }, [emit]);

  const submitQuery = useCallback(async (query: string): Promise<L5QueryResult | null> => {
    const result = await emit({ type: 'SUBMIT_QUERY', query });
    
    const payload = result.receipt?.evidence?.payload;
    const genesis = payload?.genesis;
    const l5Evidence = genesis?.l5Evidence;
    
    // PAP MANIFOLD: Extract queryTrace from response for visualization
    const queryTrace = (result as any).queryTrace;
    
    // Handle CLARIFICATION_NEEDED responses (autonomic action)
    // These don't have l5Evidence but have clarificationPrompt directly in payload
    if (payload?.routingStatus === 'CLARIFICATION_NEEDED' && payload?.clarificationPrompt) {
      const queryResult: L5QueryResult = {
        query,
        crystallizedOutput: payload.clarificationPrompt,
        winningTower: null,
        towersAligned: 0,
        snrMinimum: 3.0,
        phaseLockThreshold: 0.85,
        basinsLoaded: false,
        towerCount: 0,
        atpCost: 0,  // Clarification doesn't cost ATP
        routingStatus: 'NO_MATCH',  // Map to valid frontend status
        queryTrace: undefined,
      };
      setLastQueryResult(queryResult);
      return queryResult;
    }
    
    if (l5Evidence) {
      const queryResult: L5QueryResult = {
        query,
        crystallizedOutput: l5Evidence.crystallizedOutput || null,
        winningTower: l5Evidence.winningTower || null,
        towersAligned: l5Evidence.towersAligned || 0,
        snrMinimum: l5Evidence.snrMinimum || 3.0,
        phaseLockThreshold: l5Evidence.phaseLockThreshold || 0.85,
        basinsLoaded: l5Evidence.basinsLoaded || false,
        towerCount: genesis?.towerCount || 0,
        atpCost: l5Evidence.atpCost ?? genesis?.atpCost ?? 0,  // L5: ATP cost (0 for PHATIC bypass)
        decodeEvidence: l5Evidence.decodeEvidence ? {
          expressionRate: l5Evidence.decodeEvidence.expressionRate,
          alignedCount: l5Evidence.decodeEvidence.alignedCount,
          totalChars: l5Evidence.decodeEvidence.totalChars,
          cubeDistance: l5Evidence.decodeEvidence.cubeDistance,
        } : undefined,
        // L5 FAIL-CLOSED: Copy routing status from backend for frontend enforcement
        routingStatus: l5Evidence.routingStatus,
        // PAP MANIFOLD: Include query trace for coordinate visualization
        queryTrace: queryTrace ? {
          queryCoordinates: queryTrace.queryCoordinates,
          winningTowerCoordinates: queryTrace.winningTowerCoordinates,
          trajectory: queryTrace.trajectory,
          constitutional: queryTrace.constitutional,
          confidence: queryTrace.confidence,
        } : undefined,
      };
      setLastQueryResult(queryResult);
      return queryResult;
    }
    
    return null;
  }, [emit]);

  const probeBasin = useCallback(async (basinId: string) => {
    await emit({ type: 'PROBE_BASIN', basinId });
  }, [emit]);

  const reinforceBasin = useCallback(async (basinId: string) => {
    await emit({ type: 'REINFORCE_BASIN', basinId });
  }, [emit]);

  const modulateBias = useCallback(async (basinId: string, depthDelta: number) => {
    await emit({ type: 'MODULATE_BIAS', basinId, depthDelta });
  }, [emit]);

  const clampBasin = useCallback(async (basinId: string, clamp: boolean) => {
    await emit({ type: 'CLAMP_BASIN', basinId, clamp });
  }, [emit]);

  const balloonMemory = useCallback(async (serialNumber: string, content?: string, denomination?: 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL') => {
    await emit({ type: 'BALLOON_MEMORY', serialNumber, content, denomination });
  }, [emit]);

  const condenseMemory = useCallback(async (basinId: string) => {
    await emit({ type: 'CONDENSE_MEMORY', basinId });
  }, [emit]);

  const probeReceipt = useCallback(async (receiptId: string) => {
    await emit({ type: 'PROBE_RECEIPT', receiptId });
  }, [emit]);

  const setMetabolicMode = useCallback(async (mode: 'ACTIVE' | 'REST' | 'DEEP') => {
    await emit({ type: 'SET_METABOLIC_MODE', mode });
  }, [emit]);

  return {
    emit,
    lastReceipt,
    isPending,
    error,
    lastAtpCost,
    lastQueryResult,
    navigate,
    zoom,
    rotate,
    submitQuery,
    probeBasin,
    reinforceBasin,
    modulateBias,
    clampBasin,
    balloonMemory,
    condenseMemory,
    probeReceipt,
    setMetabolicMode
  };
}
