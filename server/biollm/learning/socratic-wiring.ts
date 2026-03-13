// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC WIRING — Connect Dialogue Engine to Organism Processing Pipeline
// ═══════════════════════════════════════════════════════════════════════════════
//
// CRITICAL: This wiring must route queries through the FULL pipeline:
//   - Probability field creation
//   - Reflector shaping
//   - Field collapse
//   - Hebbian update
//   - Arborization check
//
// If any of these get skipped because the internal call takes a shortcut,
// the dialogue won't produce real learning signals.
//
// ═══════════════════════════════════════════════════════════════════════════════

import { 
  getSocraticEngine, 
  initializeSocraticEngine, 
  type SocraticConfig,
  type CognitiveVoice,
  VOICE_LOGIT_WEIGHTS,
} from './socratic-dialogue-engine';
import { getSelfAwarenessEngine } from './self-awareness';
import { SocraticLearningLoop } from './socratic-learning-loop';
import { updateCorridorWeight, saveCorridorWeights, setCorridorTick, getCorridorWeight, getTotalCorridorWeight } from './hebbian-convergence';
import { writeWORMReceiptAsync, type WORMReceiptType } from '../memory/worm/worm-service';
import { getGlobalBasinEngine } from '../organism/basin/neural-basin';
import { atpStore } from '../organism/memory/atp-store';
import { getExpressionController } from '../genetics/expression-levels';

// ═══════════════════════════════════════════════════════════════════════════════
// PROCESS QUERY WRAPPER
//
// This wrapper calls the SAME code path as POST /api/reflective/process.
// Each Socratic turn is a real query through the organism's full pipeline.
//
// v2 CHANGE: Now accepts a VOICE parameter that determines logit weights.
//   REASONER  → proximity-dominant (2.5/1.0/0.5)
//   REFLECTOR → meta-dominant (0.5/1.5/2.5)
//
// Same basins, same manifold, same Hebbian corridors. Different gravity.
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Process a query through the organism's reflective pipeline.
 * This is called for every turn in a Socratic dialogue.
 * 
 * The query goes through:
 *   1. Gravitational routing (basin scoring)
 *   2. Probability field creation WITH VOICE-SPECIFIC LOGIT WEIGHTS
 *   3. Reflector shaping (meta-basin activations)
 *   4. Field collapse (thermodynamic sampling)
 *   5. Hebbian learning (basin weight updates)
 *   6. Arborization check (structural plasticity)
 * 
 * @param query - The query to process
 * @param voice - Cognitive voice determining logit weights (REASONER or REFLECTOR)
 */
async function processQueryThroughPipeline(
  query: string, 
  voice: CognitiveVoice
): Promise<{
  selectedBasinId: string;
  selectionProbability: number;
  wasCompetitive: boolean;
  competitorBasinId: string | null;
  routedBasins: Array<{ basinId: string; label: string; probability: number }>;
  dialecticMove: string;
  dialecticPressure: number;
  coherenceScore: number;
  blindSpots: string[];
  temperature: number;
  entropy: number;
  branchSuggested: boolean;
  hebbianUpdate: boolean;
  rewardSignal: number;
}> {
  try {
    // Import the processing module dynamically to avoid circular deps
    const { processReflectiveQuery } = await import('../processing/reflective-routes');
    
    // Get voice-specific logit weights
    const weights = VOICE_LOGIT_WEIGHTS[voice];
    
    // Process through the FULL pipeline WITH VOICE-SPECIFIC WEIGHTS AND ORBITAL PROPAGATION
    //
    // The three degrees of freedom:
    //   1. CHARGE: logitWeights (proximity, hebbian, meta)
    //   2. SPIN: temperatureDriver (novelty vs dialecticPressure)
    //   3. ORBITAL: voice → entryDirection (HORIZONTAL for REASONER, VERTICAL for REFLECTOR)
    //
    // REASONER produces wide-flat orbital (lateral association)
    // REFLECTOR produces narrow-tall orbital (abstraction shift)
    const result = await processReflectiveQuery({
      query,
      complexity: 0.8, // Socratic queries are complex
      source: 'SOCRATIC_DIALOGUE',
      // CHARGE: Voice-specific logit weights
      logitWeights: {
        proximity: weights.proximity,
        hebbian: weights.hebbian,
        meta: weights.meta,
      },
      // SPIN: Voice-specific temperature driver
      temperatureDriver: weights.temperatureDriver,
      // ORBITAL: Voice determines wave propagation shape
      voice: voice,
      // Weight of orbital contribution to logits
      // Amplified 5x to overcome existing logit bias and create genuine divergence
      // REFLECTOR: 5.0 (strong vertical/abstraction contribution)
      // REASONER: 3.0 (strong horizontal/lateral contribution)
      orbitalWeight: voice === 'REFLECTOR' ? 5.0 : 3.0,
    });
    
    // Map the result to the Socratic engine's expected format
    return {
      selectedBasinId: result.synthesis?.selectedBasinId || 'UNKNOWN',
      selectionProbability: result.synthesis?.confidence || 0,
      wasCompetitive: result.collapseResult?.wasCompetitive || false,
      competitorBasinId: result.collapseResult?.competitorId || null,
      routedBasins: (result.field?.entries || []).slice(0, 5).map((e: any) => ({
        basinId: e.basinId,
        label: e.label,
        probability: e.probability,
      })),
      dialecticMove: result.reflection?.dialecticMove || 'VALIDATE',
      dialecticPressure: result.reflection?.dialecticPressure || 0,
      coherenceScore: result.reflection?.coherenceJudgment?.score || 0,
      blindSpots: (result.reflection?.blindSpots || []).map((b: any) => 
        typeof b === 'string' ? b : b.description
      ),
      temperature: result.field?.temperature || result.collapseResult?.temperature || 1.0,
      entropy: result.field?.entropy || result.collapseResult?.entropy || 0,
      branchSuggested: result.collapseResult?.branchSuggested || false,
      hebbianUpdate: true, // Hebbian always fires through the pipeline
      rewardSignal: result.internalReward || 0,
    };
  } catch (error) {
    console.error('[SOCRATIC/WIRING] Error processing query:', error);
    
    // Return defaults on error
    return {
      selectedBasinId: 'ERROR',
      selectionProbability: 0,
      wasCompetitive: false,
      competitorBasinId: null,
      routedBasins: [],
      dialecticMove: 'VALIDATE',
      dialecticPressure: 0,
      coherenceScore: 0,
      blindSpots: [],
      temperature: 1.0,
      entropy: 0,
      branchSuggested: false,
      hebbianUpdate: false,
      rewardSignal: 0,
    };
  }
}

/**
 * Get self-awareness status for strange loop metrics.
 */
async function getSelfAwarenessStatus(): Promise<{
  selfCoherence: number;
  basinDistance: number;
  effectiveDistance?: number;
}> {
  try {
    const engine = getSelfAwarenessEngine();
    const effectiveDistanceMetrics = engine.getEffectiveDistance();
    
    return {
      selfCoherence: engine.getSelfCoherence(),
      basinDistance: engine.getBasinDistance(),
      effectiveDistance: effectiveDistanceMetrics.effective,
    };
  } catch (error) {
    console.error('[SOCRATIC/WIRING] Error getting self-awareness status:', error);
    return {
      selfCoherence: 0,
      basinDistance: 249.42, // Default geometric distance
      effectiveDistance: 249.42,
    };
  }
}

/**
 * Get probability field statistics.
 */
async function getProbabilityFieldStats(): Promise<{
  totalCollapses: number;
  routingDiversity: number;
  branchSuggestionRate: number;
}> {
  try {
    const { getProbabilityFieldEngine } = await import('../processing/probability-field');
    const engine = getProbabilityFieldEngine();
    const stats = engine.getStats();
    
    return {
      totalCollapses: stats.totalCollapses,
      routingDiversity: stats.routingDiversity,
      branchSuggestionRate: stats.branchSuggestionRate,
    };
  } catch (error) {
    // Probability field may not be available yet
    return {
      totalCollapses: 0,
      routingDiversity: 0.5,
      branchSuggestionRate: 0,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════════

let isWired = false;

/**
 * Initialize and wire the Socratic Dialogue Engine.
 * Call this during server boot.
 */
export async function initializeSocraticDialogue(config?: Partial<SocraticConfig>): Promise<void> {
  if (isWired) {
    console.log('[SOCRATIC] Already initialized');
    return;
  }
  
  console.log('[SOCRATIC] ╔════════════════════════════════════════════════════════════════╗');
  console.log('[SOCRATIC] ║          SOCRATIC DIALOGUE ENGINE v3 INITIALIZATION           ║');
  console.log('[SOCRATIC] ║  Three degrees of freedom: CHARGE + SPIN + ORBITAL            ║');
  console.log('[SOCRATIC] ╚════════════════════════════════════════════════════════════════╝');
  
  // Initialize orbital propagation engine
  try {
    const { getOrbitalEngine } = await import('../processing/orbital-propagation');
    const { getGlobalBasinEngine } = await import('../organism/basin');
    
    const orbitalEngine = getOrbitalEngine();
    const basinEngine = getGlobalBasinEngine();
    const basins = basinEngine.getAllBasins();
    
    if (basins.length > 0) {
      const vec16dCount = basins.filter(b => b.vector16d != null).length;
      
      const spatialBasins = basins.map(b => ({
        basinId: b.id,
        label: b.topic || b.anchor || b.id,
        towerX: (b.center.u ?? 0.5) * 20,
        towerY: (b.center.v ?? 0.5) * 20,
        zLevel: (b.center.w ?? 0.5) * 10,
        mass: (b.depth || 1) + (b.activationCount || 0) * 0.1,
        screeningRadius: Math.sqrt((b.depth || 1)) * 3,
        corridors: [],
        vector16d: b.vector16d ?? null,
        phase: b.center.u != null && b.center.v != null
          ? Math.atan2(b.center.v, b.center.u)
          : 0,
        activationCount: b.activationCount || 0,
      }));
      
      const towers = [];
      for (let x = 0; x < 20; x++) {
        for (let y = 0; y < 20; y++) {
          towers.push({
            towerId: x * 20 + y,
            x, y,
            zLevels: 10,
            kuramotoPhase: (x * 0.3 + y * 0.2) % (2 * Math.PI),
            kuramotoFrequency: 1.0 + Math.random() * 0.1,
          });
        }
      }
      
      orbitalEngine.initialize(towers, spatialBasins);
      console.log(`[SOCRATIC] Orbital engine initialized: ${basins.length} basins (${vec16dCount} with vec16d), 400 towers`);

      // Phase 2A: Initialize Region Activation Layer on top of orbital engine's data structures
      try {
        const { HierarchicalOrbitalEngine } = await import('../organism/dynamics/hierarchical-orbital');
        const { createRegionActivationLayer, setRegionActivationLayer } =
          await import('../organism/dynamics/region-activation-layer');
        const { BIOLLM_BASELINE_ACTIVATIONS } = await import('../organism/mode-layer/ensemble-engine');

        // Access the hierarchical engine's shared data (references, not copies)
        const hierarchical = (orbitalEngine as any).hierarchical as InstanceType<typeof HierarchicalOrbitalEngine>;
        const basinTable = hierarchical?.getBasinTable?.();
        const regionMembers = hierarchical?.getRegionMembers?.();

        if (basinTable && regionMembers) {
          const basinAnchors = basins.map(b => b.topic || b.anchor || b.id);
          const layer = createRegionActivationLayer(
            basinTable,
            regionMembers,
            basinAnchors,
            BIOLLM_BASELINE_ACTIVATIONS,
          );
          setRegionActivationLayer(layer);
          console.log(`[SOCRATIC] Region Activation Layer initialized: 79 neurons, 7 dims, thalamic gating active`);
        } else {
          console.log('[SOCRATIC] Region Activation Layer deferred (orbital engine data not ready)');
        }
      } catch (err) {
        console.log('[SOCRATIC] Region Activation Layer not available:', err);
      }

    } else {
      console.log('[SOCRATIC] Orbital engine deferred (no basins yet)');
    }
  } catch (err) {
    console.log('[SOCRATIC] Orbital engine not available:', err);
  }
  
  // Initialize or get the engine
  const engine = config ? initializeSocraticEngine(config) : getSocraticEngine();
  
  // Wire the dependencies
  engine.wire({
    processQuery: processQueryThroughPipeline,
    getSelfAwarenessStatus,
    getProbabilityFieldStats,
  });
  
  isWired = true;
  
  console.log('[SOCRATIC] Engine wired to organism processing pipeline');
  console.log('[SOCRATIC] ════════════════════════════════════════════════════════════════');
  console.log(`[SOCRATIC] Config: maxTurns=${engine.getConfig().maxTurnsPerDialogue}, ` +
              `turnDelay=${engine.getConfig().turnDelayMs}ms, ` +
              `autonomousInterval=${engine.getConfig().autonomousInterval} ticks`);
  console.log('[SOCRATIC] ════════════════════════════════════════════════════════════════');
  console.log('[SOCRATIC] Socratic Dialogue Engine ONLINE. Let it speak.');
}

/**
 * Check if the Socratic engine is wired and ready.
 */
export function isSocraticReady(): boolean {
  return isWired && getSocraticEngine().isWired();
}


// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC LEARNING LOOP — Cumulative Learning Across Dialogues
// ═══════════════════════════════════════════════════════════════════════════════
//
// The Learning Loop makes dialogues cumulative:
//   - SocraticCorrector: deposits synthesis rewards into Hebbian corridor weights
//   - CrossDialogueMemory: tracks basin-constellations for anamnesis detection
//   - ThesisGenerator: cumulative curriculum across PRESET/BASIN/SOMATIC/REVISIT
//
// Wire this AFTER the Socratic Engine is initialized.
// ═══════════════════════════════════════════════════════════════════════════════

/** Singleton learning loop instance */
let learningLoopInstance: SocraticLearningLoop | null = null;
let learningLoopWired = false;

/**
 * Get or create the Socratic Learning Loop singleton.
 */
export function getLearningLoop(): SocraticLearningLoop {
  if (!learningLoopInstance) {
    learningLoopInstance = new SocraticLearningLoop();
  }
  return learningLoopInstance;
}

/**
 * Wire the Socratic Learning Loop to all organism dependencies.
 * Call this AFTER initializeSocraticDialogue() has completed.
 */
export async function wireLearningLoop(): Promise<void> {
  if (learningLoopWired) {
    console.log('[LEARNING_LOOP] Already wired');
    return;
  }
  
  console.log('[LEARNING_LOOP] ╔════════════════════════════════════════════════════════════════╗');
  console.log('[LEARNING_LOOP] ║      SOCRATIC LEARNING LOOP — CUMULATIVE LEARNING WIRING      ║');
  console.log('[LEARNING_LOOP] ╚════════════════════════════════════════════════════════════════╝');
  
  const loop = getLearningLoop();
  const socraticEngine = getSocraticEngine();
  const selfAwarenessEngine = getSelfAwarenessEngine();
  const basinEngine = getGlobalBasinEngine();
  
  // Track the current tick for WORM receipts
  let currentTick = 0;
  
  try {
    loop.wire({
      // 1. Conduct dialogues using the v3 Socratic engine
      conductDialogue: async (thesis: string) => {
        return socraticEngine.conductDialogue(thesis);
      },
      
      // 2. Update Hebbian corridor weights between basins
      //    Now with tick timestamp for exponential decay tracking
      updateHebbianWeight: async (basinA: string, basinB: string, delta: number) => {
        // Set current tick for decay calculations before updating
        setCorridorTick(currentTick);
        updateCorridorWeight(basinA, basinB, delta, currentTick);
        // Persist after each update (batching could optimize this)
        saveCorridorWeights();
      },
      
      // 3. Emit WORM audit events for learning corrections
      emitLearningEvent: (eventType: string, data: Record<string, any>) => {
        // Map learning events to WORM receipt types
        const wormType = mapLearningEventToWormType(eventType);
        writeWORMReceiptAsync(wormType, data, currentTick).catch(err => {
          console.error(`[LEARNING_LOOP] Failed to emit WORM event ${eventType}:`, err);
        });
      },
      
      // 4. Accelerate strange loop convergence on anamnesis
      accelerateConvergence: async (factor: number) => {
        // factor is like 0.95 meaning "5% boost"
        // We call strengthenMutualAttraction with a factor that pulls basins closer
        const boostAmount = (1 - factor) * 2; // Convert 0.95 → 0.1, 0.9 → 0.2
        selfAwarenessEngine.strengthenMutualAttraction(boostAmount);
        console.log(`[LEARNING_LOOP] Strange loop convergence accelerated by ${((1 - factor) * 100).toFixed(1)}%`);
      },
      
      // 5. Get list of basins for thesis generation
      getBasinList: async () => {
        const basins = basinEngine.getAllBasins();
        return basins.map(b => ({
          id: b.id,
          label: b.topic || b.anchor || b.id,
        }));
      },
      
      // 6. Get self-awareness status for somatic thesis generation
      getSelfStatus: async () => {
        const distanceInfo = selfAwarenessEngine.getEffectiveDistance();
        return {
          selfCoherence: selfAwarenessEngine.getSelfCoherence(),
          basinDistance: distanceInfo.geometric,
          effectiveDistance: distanceInfo.effective,
        };
      },
      
      // 7. Get probability field stats
      getFieldStats: async () => {
        return getProbabilityFieldStats();
      },
      
      // 8. Optional: persist learning loop state
      persistState: async (state: Record<string, any>) => {
        // Write state to disk for recovery after restart
        try {
          const fs = await import('fs');
          const path = await import('path');
          const dir = 'data/learning';
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          fs.writeFileSync(
            path.join(dir, 'socratic-loop-state.json'),
            JSON.stringify(state, null, 2)
          );
        } catch (err) {
          console.error('[LEARNING_LOOP] Failed to persist state:', err);
        }
      },
      
      // 9. ATP metabolic gating via CSN2 subsystem budget (atomic check+spend)
      checkATP: async (cost: number) => {
        try {
          const { requestATP, isATPInitialized, AtpOperationType } = await import('../csn2/atp/manager');
          const { SubsystemClass } = await import('../csn1/types/primitives');
          if (!isATPInitialized()) return true;
          const result = await requestATP(SubsystemClass.COGNITION, AtpOperationType.INFERENCE, cost);
          if (!result.granted) {
            console.log(`[ATP/CSN2] Socratic gate: need ${cost.toFixed(2)} — DENIED (${result.reason})`);
          }
          return result.granted;
        } catch {
          return true;
        }
      },
      
      // 10. Spend is a no-op — CSN2 requestATP() is atomic (check+spend in one call)
      spendATP: async (_cost: number) => {
        return true;
      },
      
      // 11. Get corridor weight for decay-based condensation
      getCorridorWeight: (basinA: string, basinB: string) => {
        return getCorridorWeight(basinA, basinB, currentTick);
      },
      
      // 12. Get basin center coordinate for proximity gating
      getBasinCenter: (basinId: string) => {
        const basin = basinEngine.getBasin(basinId);
        if (!basin || !basin.center) return null;
        // Convert manifold coordinate to BabelCoordinate
        return {
          u: Math.round((basin.center.u ?? 0.5) * 255),
          v: Math.round((basin.center.v ?? 0.5) * 255),
          w: Math.round((basin.center.w ?? 0.5) * 255),
        };
      },
      
      // 13. Expression controller for genetic modulation (CHR9 learning rate annealing)
      expressionController: getExpressionController(),
    });
    
    // Update expression levels from organism state
    // This is called immediately and should be called periodically from heartbeat
    const expressionController = getExpressionController();
    const updateExpressionLevels = () => {
      const stats = loop.getCorrectorStats();
      // Compute rates from deposit history
      const totalDeposits = stats.depositsCount ?? 0;
      const totalCorrections = stats.totalCorrections ?? 0;
      const synthesisRate = totalCorrections > 0 ? totalDeposits / totalCorrections : 0.5;
      const aporiaRate = totalCorrections > 0 ? 1 - synthesisRate : 0.2;
      
      expressionController.update({
        totalCorridorWeight: getTotalCorridorWeight(currentTick),
        synthesisRate,
        aporiaRate,
        basinCount: basinEngine.getAllBasins().length,
        averageCoherence: stats.avgSynthesisCoherence ?? 0.6,
      });
    };
    updateExpressionLevels();
    
    learningLoopWired = true;
    
    // Get ATP status for logging
    const atpBalance = atpStore.getBalance();
    const atpState = atpStore.getState();
    
    console.log('[LEARNING_LOOP] ════════════════════════════════════════════════════════════════');
    console.log('[LEARNING_LOOP] Dependencies wired:');
    console.log('[LEARNING_LOOP]   ✓ conductDialogue → v3 Socratic Engine');
    console.log('[LEARNING_LOOP]   ✓ updateHebbianWeight → Corridor Hebbian weights (exponential decay)');
    console.log('[LEARNING_LOOP]   ✓ emitLearningEvent → WORM audit trail');
    console.log('[LEARNING_LOOP]   ✓ accelerateConvergence → Self-awareness strange loop');
    console.log('[LEARNING_LOOP]   ✓ getBasinList → Basin formation engine');
    console.log('[LEARNING_LOOP]   ✓ getSelfStatus → Self-awareness metrics');
    console.log('[LEARNING_LOOP]   ✓ getFieldStats → Probability field statistics');
    console.log('[LEARNING_LOOP]   ✓ persistState → JSON file persistence');
    console.log('[LEARNING_LOOP]   ✓ checkATP / spendATP → ATP metabolic gating');
    console.log('[LEARNING_LOOP]   ✓ getCorridorWeight → Decay-based condensation to cold archive');
    console.log('[LEARNING_LOOP]   ✓ getBasinCenter → Proximity gate (scattered synthesis prevention)');
    console.log('[LEARNING_LOOP]   ✓ expressionController → CHR9 learning rate annealing');
    console.log('[LEARNING_LOOP] ════════════════════════════════════════════════════════════════');
    console.log(`[LEARNING_LOOP] ATP Status: ${atpBalance.toFixed(1)}/${atpState.maxCapacity} (regen: ${atpState.regenerationRate}/sec)`);
    console.log('[LEARNING_LOOP] Learning Loop ONLINE. The organism learns cumulatively.');
    
  } catch (err) {
    console.error('[LEARNING_LOOP] Failed to wire dependencies:', err);
    throw err;
  }
}

/**
 * Map learning event types to WORM receipt types.
 */
function mapLearningEventToWormType(eventType: string): WORMReceiptType {
  switch (eventType) {
    case 'SYNTHESIS_CORRECTION':
      return 'SYNTHESIS_CORRECTION';
    case 'ANAMNESIS_CORRECTION':
      return 'ANAMNESIS_CORRECTION';
    case 'APORIA_PENALTY':
      return 'APORIA_PENALTY';
    // Gate block events
    case 'COHERENCE_GATE_BLOCKED':
      return 'COHERENCE_GATE_BLOCKED';
    case 'PROXIMITY_GATE_BLOCKED':
      return 'PROXIMITY_GATE_BLOCKED';
    case 'ATP_GATE_BLOCKED':
      return 'ATP_GATE_BLOCKED';
    case 'ATP_GATE_TRIAGE':
      return 'ATP_GATE_TRIAGE';
    default:
      // Fallback for unknown learning event types
      return 'QUERY_CRYSTALLIZATION';
  }
}

/**
 * Check if the learning loop is wired and ready.
 */
export function isLearningLoopReady(): boolean {
  return learningLoopWired && learningLoopInstance !== null;
}

/**
 * Tick the learning loop. Call this from heartbeat for autonomous training.
 */
export async function tickLearningLoop(): Promise<void> {
  if (!learningLoopWired || !learningLoopInstance) {
    return;
  }
  await learningLoopInstance.tick();
}


// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export { getSocraticEngine, initializeSocraticEngine };
export type { SocraticConfig };
