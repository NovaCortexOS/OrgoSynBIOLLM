import { useEffect, useRef, useCallback, useState } from 'react';
import { useMotorCommands } from './useMotorCommands';
import type { 
  PerceptPacket, 
  SovereignSlab,
  BabelCoordinate,
  MotorCommandPayload
} from '@/pap/pap-types';
import { 
  babelDistance, 
  regionToSlab, 
  isInsideSlab,
  getSlabCollisionDepth
} from '@/pap/pap-types';

export interface SpatialInteractionState {
  currentSlab: SovereignSlab | null;
  collisionDepth: number;
  isInsideSlab: boolean;
  reverberation: number;
  lastCollisionTick: number | null;
}

export interface UseSpatialInteractionResult {
  state: SpatialInteractionState;
  triggerSlabInteraction: (slab: SovereignSlab, payload?: Partial<MotorCommandPayload>) => Promise<void>;
  activeSlabId: string | null;
  isPending: boolean;
}

const COLLISION_COOLDOWN_TICKS = 10;
const REVERBERATION_DECAY_RATE = 0.95;

export function useSpatialInteraction(percept: PerceptPacket | null): UseSpatialInteractionResult {
  const { emit, isPending, lastReceipt } = useMotorCommands();
  const prevSlabIdRef = useRef<string | null>(null);
  const lastCollisionTickRef = useRef<number | null>(null);
  const reverberationRef = useRef<number>(0);
  
  const [state, setState] = useState<SpatialInteractionState>({
    currentSlab: null,
    collisionDepth: 0,
    isInsideSlab: false,
    reverberation: 0,
    lastCollisionTick: null
  });

  const triggerSlabInteraction = useCallback(async (
    slab: SovereignSlab, 
    payload?: Partial<MotorCommandPayload>
  ) => {
    if (!slab.interactionCommand) return;

    reverberationRef.current = 1.0;

    const commandPayload = buildCommandPayload(slab, payload);
    if (commandPayload) {
      await emit(commandPayload);
    }
  }, [emit]);

  useEffect(() => {
    if (!percept) return;

    const slabs = percept.regions.map(regionToSlab);
    const vesselPosition = percept.viewport.center;
    
    let currentSlab: SovereignSlab | null = null;
    let maxDepth = 0;

    for (const slab of slabs) {
      const depth = getSlabCollisionDepth(vesselPosition, slab);
      if (depth > maxDepth) {
        maxDepth = depth;
        currentSlab = slab;
      }
    }

    const isInside = currentSlab !== null && maxDepth > 0;
    
    if (currentSlab && currentSlab.id !== prevSlabIdRef.current) {
      const ticksSinceLastCollision = lastCollisionTickRef.current 
        ? percept.tick - lastCollisionTickRef.current 
        : COLLISION_COOLDOWN_TICKS + 1;

      if (ticksSinceLastCollision > COLLISION_COOLDOWN_TICKS) {
        console.log(`[Collision] Entered ${currentSlab.label} Slab at (${vesselPosition.u.toFixed(0)}, ${vesselPosition.v.toFixed(0)}, ${vesselPosition.w.toFixed(0)})`);
        
        lastCollisionTickRef.current = percept.tick;
        reverberationRef.current = 1.0;
        
        if (currentSlab.interactionCommand) {
          const commandPayload = buildCommandPayload(currentSlab);
          if (commandPayload) {
            emit(commandPayload).catch(err => {
              console.warn('[SpatialInteraction] Auto-trigger failed:', err);
            });
          }
        }
      }
      
      prevSlabIdRef.current = currentSlab.id;
    } else if (!currentSlab && prevSlabIdRef.current) {
      console.log(`[Collision] Exited slab`);
      prevSlabIdRef.current = null;
    }

    reverberationRef.current *= REVERBERATION_DECAY_RATE;
    if (reverberationRef.current < 0.01) {
      reverberationRef.current = 0;
    }

    if (lastReceipt && lastReceipt.transitionType !== 'TICK_ADVANCE') {
      reverberationRef.current = Math.min(1, reverberationRef.current + 0.5);
    }

    setState({
      currentSlab,
      collisionDepth: maxDepth,
      isInsideSlab: isInside,
      reverberation: reverberationRef.current,
      lastCollisionTick: lastCollisionTickRef.current
    });
  }, [percept, lastReceipt]);

  return {
    state,
    triggerSlabInteraction,
    activeSlabId: state.currentSlab?.id || null,
    isPending
  };
}

function buildCommandPayload(
  slab: SovereignSlab,
  override?: Partial<MotorCommandPayload>
): MotorCommandPayload | null {
  const command = slab.interactionCommand;
  if (!command) return null;

  switch (command) {
    case 'PROBE_BASIN':
      return { type: 'PROBE_BASIN', basinId: slab.id, ...override } as MotorCommandPayload;
    case 'SUBMIT_QUERY':
      return null;
    case 'SET_METABOLIC_MODE':
      return { type: 'SET_METABOLIC_MODE', mode: 'ACTIVE', ...override } as MotorCommandPayload;
    default:
      return null;
  }
}

export function useSlabProximity(percept: PerceptPacket | null): {
  nearbySlabs: Array<{ slab: SovereignSlab; distance: number }>;
  closestSlab: SovereignSlab | null;
} {
  const [result, setResult] = useState<{
    nearbySlabs: Array<{ slab: SovereignSlab; distance: number }>;
    closestSlab: SovereignSlab | null;
  }>({
    nearbySlabs: [],
    closestSlab: null
  });

  useEffect(() => {
    if (!percept) {
      setResult({ nearbySlabs: [], closestSlab: null });
      return;
    }

    const slabs = percept.regions.map(regionToSlab);
    const vesselPosition = percept.viewport.center;

    const slabsWithDistance = slabs.map(slab => ({
      slab,
      distance: babelDistance(vesselPosition, slab.center)
    }));

    slabsWithDistance.sort((a, b) => a.distance - b.distance);

    const nearbySlabs = slabsWithDistance.filter(
      ({ distance, slab }) => distance <= slab.geofenceRadius * 2
    );

    setResult({
      nearbySlabs,
      closestSlab: slabsWithDistance.length > 0 ? slabsWithDistance[0].slab : null
    });
  }, [percept]);

  return result;
}

export function useSlabReverberation(
  percept: PerceptPacket | null,
  slabId: string | null
): {
  intensity: number;
  phase: number;
  isReverberating: boolean;
} {
  const intensityRef = useRef(0);
  const phaseRef = useRef(0);

  useEffect(() => {
    if (!percept || !slabId) {
      intensityRef.current *= 0.9;
      return;
    }

    const slab = percept.regions.find(r => r.id === slabId);
    if (!slab) return;

    const { globalSNR, lorenzPhase, coherence } = percept.telemetry;
    
    const basePulse = 0.5 + 0.5 * Math.sin(lorenzPhase * 0.1);
    const snrBoost = globalSNR * 0.3;
    const coherenceBoost = coherence * 0.2;
    
    const isProcessing = percept.currentQuery.processingState !== 'IDLE';
    const processingBoost = isProcessing ? 0.3 : 0;

    intensityRef.current = Math.min(1, basePulse * (0.4 + snrBoost + coherenceBoost + processingBoost));
    phaseRef.current = lorenzPhase;
  }, [percept, slabId]);

  return {
    intensity: intensityRef.current,
    phase: phaseRef.current,
    isReverberating: intensityRef.current > 0.1
  };
}
