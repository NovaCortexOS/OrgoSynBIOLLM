/**
 * L5 PLASTICITY GATE — Constitutional Control of Structural Changes
 * 
 * Based on L5 SPEC: Plasticity Gate & Branching Budget
 * 
 * Structural changes (basin creation, branching, mutations) require
 * genetic permission. This gate computes:
 * 
 *   plasticity_allowed = f(ATP, coherence, stress, riskTier, wormHealth, mutationRate)
 * 
 * Two failure modes to avoid:
 * - Over-regulation (suffocation): System becomes static
 * - Over-plasticity (runaway branching): Basin explosion, semantic drift
 * 
 * @constitutional Cognition generates proposals; genetics decides execution
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-28
 */

import { emitWORMReceipt } from '../../constitutional/worm';

// =============================================================================
// PLASTICITY CONFIGURATION
// =============================================================================

export const PLASTICITY_CONFIG = {
  // ATP thresholds
  MIN_ATP_FOR_PLASTICITY: 30,        // Below this, all plasticity blocked
  OPTIMAL_ATP_FOR_PLASTICITY: 70,    // Above this, full plasticity allowed
  
  // Coherence thresholds
  MIN_COHERENCE: 0.3,                // Below this, block structural changes
  OPTIMAL_COHERENCE: 0.7,            // Above this, allow new basins
  
  // Stress thresholds
  MAX_STRESS_FOR_PLASTICITY: 0.7,    // Above this, plasticity blocked
  STRESS_RECOVERY_RATE: 0.1,         // Per tick reduction
  
  // Risk tier adjustments
  RISK_TIER_MULTIPLIERS: {
    LOW: 1.0,
    MEDIUM: 0.7,
    HIGH: 0.3,
    CRITICAL: 0.0,  // No plasticity at critical risk
  } as Record<string, number>,
  
  // WORM health
  MIN_WORM_HEALTH: 0.8,              // Below this, pause structural changes
  
  // Mutation rate limits (basin changes per epoch)
  MAX_MUTATION_RATE: 10,             // Hard cap
  MUTATION_COOLDOWN_TICKS: 100,      // Minimum ticks between mutations
  
  // Branching budget
  MAX_NEW_BASINS_PER_EPOCH: 5,       // Prevent explosion
  BRANCHING_FACTOR_LIMIT: 3,         // Max children per basin
  
  // Evidence thresholds
  MIN_EVIDENCE_FOR_BASIN: 3,         // Minimum supporting queries
} as const;

// =============================================================================
// PLASTICITY STATE
// =============================================================================

export interface PlasticityState {
  currentATP: number;
  coherenceScore: number;
  stressLevel: number;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  wormHealthScore: number;
  recentMutationCount: number;
  lastMutationTick: number;
  newBasinsThisEpoch: number;
  epochStartTick: number;
}

export interface PlasticityDecision {
  allowed: boolean;
  reason: string;
  plasticityScore: number;  // 0.0 - 1.0
  constraints: PlasticityConstraints;
  timestamp: number;
}

export interface PlasticityConstraints {
  allowBasinCreation: boolean;
  allowBasinMutation: boolean;
  allowBranching: boolean;
  allowMerging: boolean;
  maxBranchingDepth: number;
  requiresTGA1Approval: boolean;
}

// =============================================================================
// PLASTICITY GATE CLASS
// =============================================================================

export class PlasticityGate {
  private state: PlasticityState;
  private decisions: PlasticityDecision[] = [];
  private maxDecisionHistory = 100;
  
  constructor() {
    this.state = {
      currentATP: 100,
      coherenceScore: 0.5,
      stressLevel: 0.0,
      riskTier: 'LOW',
      wormHealthScore: 1.0,
      recentMutationCount: 0,
      lastMutationTick: 0,
      newBasinsThisEpoch: 0,
      epochStartTick: Date.now(),
    };
  }
  
  // ===========================================================================
  // CORE PLASTICITY COMPUTATION
  // ===========================================================================
  
  /**
   * Compute whether plasticity is allowed given current state.
   * This is the central function that gates all structural changes.
   */
  computePlasticityAllowed(
    operation: 'BASIN_CREATE' | 'BASIN_MUTATE' | 'BRANCH' | 'MERGE',
    currentTick: number
  ): PlasticityDecision {
    const { currentATP, coherenceScore, stressLevel, riskTier, wormHealthScore, recentMutationCount } = this.state;
    
    // === Component Scores ===
    
    // ATP factor: Low ATP blocks plasticity
    const atpFactor = this.computeATPFactor(currentATP);
    
    // Coherence factor: Low coherence = unstable, block changes
    const coherenceFactor = this.computeCoherenceFactor(coherenceScore);
    
    // Stress factor: High stress blocks plasticity (consolidation mode)
    const stressFactor = this.computeStressFactor(stressLevel);
    
    // Risk tier factor: Higher risk = lower plasticity
    const riskFactor = PLASTICITY_CONFIG.RISK_TIER_MULTIPLIERS[riskTier] ?? 0.5;
    
    // WORM health factor: Unhealthy audit trail = pause mutations
    const wormFactor = wormHealthScore >= PLASTICITY_CONFIG.MIN_WORM_HEALTH ? 1.0 : 0.0;
    
    // Mutation rate factor: Slow down if changing too fast
    const mutationFactor = this.computeMutationFactor(recentMutationCount);
    
    // === Combined Plasticity Score ===
    // Weighted geometric mean - all factors must be reasonable
    const plasticityScore = Math.pow(
      atpFactor * coherenceFactor * stressFactor * riskFactor * wormFactor * mutationFactor,
      1/6  // 6th root for geometric mean
    );
    
    // === Decision Logic ===
    
    const constraints = this.computeConstraints(plasticityScore, operation, currentTick);
    
    let allowed = plasticityScore > 0.3;  // Base threshold
    let reason = '';
    
    // Hard blocks
    if (currentATP < PLASTICITY_CONFIG.MIN_ATP_FOR_PLASTICITY) {
      allowed = false;
      reason = `ATP too low (${currentATP} < ${PLASTICITY_CONFIG.MIN_ATP_FOR_PLASTICITY})`;
    } else if (stressLevel > PLASTICITY_CONFIG.MAX_STRESS_FOR_PLASTICITY) {
      allowed = false;
      reason = `Stress too high (${(stressLevel * 100).toFixed(1)}% > ${PLASTICITY_CONFIG.MAX_STRESS_FOR_PLASTICITY * 100}%)`;
    } else if (riskTier === 'CRITICAL') {
      allowed = false;
      reason = 'Risk tier is CRITICAL - all plasticity suspended';
    } else if (wormFactor === 0) {
      allowed = false;
      reason = `WORM health too low (${(wormHealthScore * 100).toFixed(1)}%)`;
    } else if (!constraints.allowBasinCreation && operation === 'BASIN_CREATE') {
      allowed = false;
      reason = 'Basin creation limit reached for this epoch';
    } else if (!constraints.allowBasinMutation && operation === 'BASIN_MUTATE') {
      allowed = false;
      reason = 'Mutation cooldown active';
    } else if (allowed) {
      reason = `Plasticity allowed (score: ${(plasticityScore * 100).toFixed(1)}%)`;
    }
    
    const decision: PlasticityDecision = {
      allowed,
      reason,
      plasticityScore,
      constraints,
      timestamp: Date.now(),
    };
    
    // Store decision
    this.decisions.push(decision);
    if (this.decisions.length > this.maxDecisionHistory) {
      this.decisions.shift();
    }
    
    // Log decision
    console.log(`[PLASTICITY] ${operation}: ${allowed ? 'ALLOWED' : 'BLOCKED'} - ${reason}`);
    
    return decision;
  }
  
  // ===========================================================================
  // FACTOR COMPUTATIONS
  // ===========================================================================
  
  private computeATPFactor(atp: number): number {
    if (atp < PLASTICITY_CONFIG.MIN_ATP_FOR_PLASTICITY) {
      return 0.0;
    }
    if (atp >= PLASTICITY_CONFIG.OPTIMAL_ATP_FOR_PLASTICITY) {
      return 1.0;
    }
    // Linear interpolation
    return (atp - PLASTICITY_CONFIG.MIN_ATP_FOR_PLASTICITY) / 
           (PLASTICITY_CONFIG.OPTIMAL_ATP_FOR_PLASTICITY - PLASTICITY_CONFIG.MIN_ATP_FOR_PLASTICITY);
  }
  
  private computeCoherenceFactor(coherence: number): number {
    if (coherence < PLASTICITY_CONFIG.MIN_COHERENCE) {
      return 0.0;
    }
    if (coherence >= PLASTICITY_CONFIG.OPTIMAL_COHERENCE) {
      return 1.0;
    }
    return (coherence - PLASTICITY_CONFIG.MIN_COHERENCE) / 
           (PLASTICITY_CONFIG.OPTIMAL_COHERENCE - PLASTICITY_CONFIG.MIN_COHERENCE);
  }
  
  private computeStressFactor(stress: number): number {
    if (stress > PLASTICITY_CONFIG.MAX_STRESS_FOR_PLASTICITY) {
      return 0.0;
    }
    // Inverse: higher stress = lower factor
    return 1.0 - (stress / PLASTICITY_CONFIG.MAX_STRESS_FOR_PLASTICITY);
  }
  
  private computeMutationFactor(mutationCount: number): number {
    if (mutationCount >= PLASTICITY_CONFIG.MAX_MUTATION_RATE) {
      return 0.0;
    }
    return 1.0 - (mutationCount / PLASTICITY_CONFIG.MAX_MUTATION_RATE);
  }
  
  private computeConstraints(
    plasticityScore: number,
    operation: string,
    currentTick: number
  ): PlasticityConstraints {
    const ticksSinceLastMutation = currentTick - this.state.lastMutationTick;
    
    return {
      allowBasinCreation: this.state.newBasinsThisEpoch < PLASTICITY_CONFIG.MAX_NEW_BASINS_PER_EPOCH,
      allowBasinMutation: ticksSinceLastMutation >= PLASTICITY_CONFIG.MUTATION_COOLDOWN_TICKS,
      allowBranching: plasticityScore > 0.5,
      allowMerging: plasticityScore > 0.3,
      maxBranchingDepth: plasticityScore > 0.7 ? 3 : plasticityScore > 0.4 ? 2 : 1,
      requiresTGA1Approval: plasticityScore < 0.5 || this.state.riskTier === 'HIGH',
    };
  }
  
  // ===========================================================================
  // STATE UPDATES
  // ===========================================================================
  
  /**
   * Update plasticity state. Called by heartbeat each tick.
   */
  updateState(updates: Partial<PlasticityState>): void {
    this.state = { ...this.state, ...updates };
  }
  
  /**
   * Record a successful mutation. Updates rate tracking.
   */
  recordMutation(currentTick: number): void {
    this.state.recentMutationCount++;
    this.state.lastMutationTick = currentTick;
    
    // Emit WORM receipt for audit
    emitWORMReceipt({
      receiptType: 'CONSTITUTIONAL_DRIFT',
      nodeId: 'PLASTICITY_GATE',
      timestamp: Date.now(),
      details: {
        code: 'MUTATION_RECORDED',
        message: `Mutation count: ${this.state.recentMutationCount}`,
      },
    });
  }
  
  /**
   * Record basin creation
   */
  recordBasinCreation(): void {
    this.state.newBasinsThisEpoch++;
  }
  
  /**
   * Reset epoch counters (called periodically, e.g., every 1000 ticks)
   */
  resetEpoch(currentTick: number): void {
    this.state.newBasinsThisEpoch = 0;
    this.state.recentMutationCount = 0;
    this.state.epochStartTick = currentTick;
    console.log('[PLASTICITY] Epoch reset - counters cleared');
  }
  
  /**
   * Decay stress over time
   */
  decayStress(): void {
    this.state.stressLevel = Math.max(0, this.state.stressLevel - PLASTICITY_CONFIG.STRESS_RECOVERY_RATE);
  }
  
  // ===========================================================================
  // GETTERS
  // ===========================================================================
  
  getState(): PlasticityState {
    return { ...this.state };
  }
  
  getDecisionHistory(): PlasticityDecision[] {
    return [...this.decisions];
  }
  
  getLastDecision(): PlasticityDecision | null {
    return this.decisions.length > 0 ? this.decisions[this.decisions.length - 1] : null;
  }
  
  // ===========================================================================
  // ACTIVE LEARNING: Reactive Seeding (The "Detroit Loop")
  // ===========================================================================
  
  /**
   * EPISTEMIC AGENCY: Attempt to learn a new concept on demand.
   * Called when NO_MATCH occurs and the system detects an epistemic void.
   * 
   * This is the bridge from "I don't know" to "I will find out."
   * 
   * @param topic - The concept to learn (e.g., "Detroit")
   * @param queryCoordinates - Where in Babel space the query landed
   * @returns Success status and basin ID if created
   */
  async attemptReactiveSeeding(
    topic: string,
    queryCoordinates: { u: number; v: number; w: number }
  ): Promise<{ success: boolean; basinId?: string; reason: string }> {
    const currentTick = Date.now();
    
    console.log(`[PLASTICITY] Reactive seeding requested for: "${topic}"`);
    
    // 1. Check if plasticity is allowed
    const decision = this.computePlasticityAllowed('BASIN_CREATE', currentTick);
    
    if (!decision.allowed) {
      console.log(`[PLASTICITY] Reactive seeding DENIED: ${decision.reason}`);
      return {
        success: false,
        reason: `Plasticity gate blocked: ${decision.reason}`,
      };
    }
    
    // 2. ATP cost check (reactive learning is expensive: 25 ATP)
    const REACTIVE_LEARNING_COST = 25;
    if (this.state.currentATP < REACTIVE_LEARNING_COST) {
      console.log(`[PLASTICITY] Reactive seeding DENIED: Insufficient ATP (${this.state.currentATP} < ${REACTIVE_LEARNING_COST})`);
      return {
        success: false,
        reason: `Insufficient ATP for learning (need ${REACTIVE_LEARNING_COST}, have ${this.state.currentATP.toFixed(1)})`,
      };
    }
    
    try {
      // 3. Fetch from Wikipedia via River
      const { getRiverController } = await import('../../knowledge/river-controller');
      const river = getRiverController();
      
      const seededBasin = await river.fetchSpecificTopic(topic, queryCoordinates);
      
      if (!seededBasin) {
        console.log(`[PLASTICITY] Reactive seeding FAILED: River could not fetch topic`);
        return {
          success: false,
          reason: `Could not find information about "${topic}" in knowledge sources`,
        };
      }
      
      // 4. Deduct ATP cost
      this.state.currentATP -= REACTIVE_LEARNING_COST;
      
      // 5. Record the mutation
      this.recordMutation(currentTick);
      this.recordBasinCreation();
      
      // 6. Emit WORM receipt for audit trail
      emitWORMReceipt({
        receiptType: 'CONSTITUTIONAL_DRIFT',
        nodeId: 'PLASTICITY_GATE',
        timestamp: Date.now(),
        details: {
          code: 'REACTIVE_SEEDING_SUCCESS',
          message: `Learned "${topic}" at (${queryCoordinates.u}, ${queryCoordinates.v}, ${queryCoordinates.w})`,
          basinId: seededBasin.id,
          atpCost: REACTIVE_LEARNING_COST,
        },
      });
      
      console.log(`[PLASTICITY] Reactive seeding SUCCESS: Created "${seededBasin.topic}" (ATP: ${this.state.currentATP.toFixed(1)})`);
      
      return {
        success: true,
        basinId: seededBasin.id,
        reason: `Successfully learned about "${seededBasin.topic}"`,
      };
      
    } catch (error) {
      console.error(`[PLASTICITY] Reactive seeding ERROR:`, error);
      return {
        success: false,
        reason: `Learning failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let globalPlasticityGate: PlasticityGate | null = null;

export function getPlasticityGate(): PlasticityGate {
  if (!globalPlasticityGate) {
    globalPlasticityGate = new PlasticityGate();
  }
  return globalPlasticityGate;
}

export function initPlasticityGate(): PlasticityGate {
  globalPlasticityGate = new PlasticityGate();
  return globalPlasticityGate;
}
