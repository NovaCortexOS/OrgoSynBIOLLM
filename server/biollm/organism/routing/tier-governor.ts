/**
 * Tier Governor - OAM-Based Routing Control
 * 
 * This module reads OAM classification and determines the allowed
 * reasoning tier. It is a READ-ONLY consumer of OAM state.
 * 
 * Step 4: OAM → Routing Tier Control
 */

/** 
 * Reasoning tiers in order of capability/risk 
 * Higher tiers = more capability but more energy/risk
 */
export enum ReasoningTier {
  /** Minimal reasoning, cached responses only */
  REFLEX = 0,
  /** Shortened chains, known manifolds preferred */
  HEURISTIC = 1,
  /** Full reasoning depth, rich operator chains */
  CREATIVE = 2,
}

/**
 * Tier constraints that govern reasoning behavior
 */
export interface TierConstraints {
  /** The assigned reasoning tier */
  readonly tier: ReasoningTier;
  /** Human-readable tier name */
  readonly tierName: 'REFLEX' | 'HEURISTIC' | 'CREATIVE';
  /** Maximum operator chain depth allowed */
  readonly maxChainDepth: number;
  /** Whether exploration of unknown manifold regions is allowed */
  readonly explorationAllowed: boolean;
  /** ATP budget multiplier (1.0 = full budget, 0.5 = half budget) */
  readonly atpBudgetMultiplier: number;
  /** Whether Logic Protein crystallization attempts are allowed */
  readonly crystallizationAllowed: boolean;
}

/**
 * OAM class type (matches chr12 definition)
 * 0 = CAPTURED, 1 = FLOWING, 2 = DRIFTING, 3 = UNSTABLE
 */
export type OAMClass = 0 | 1 | 2 | 3;

/**
 * OAM state names
 */
export type OAMState = 'CAPTURED' | 'FLOWING' | 'DRIFTING' | 'UNSTABLE';

/**
 * Input structure for tier determination
 */
export interface OAMInput {
  readonly l: OAMClass;
  readonly state: OAMState;
}

/**
 * Tier constraint definitions - immutable configuration
 */
const TIER_DEFINITIONS: Record<ReasoningTier, Omit<TierConstraints, 'tier'>> = {
  [ReasoningTier.REFLEX]: {
    tierName: 'REFLEX',
    maxChainDepth: 1,
    explorationAllowed: false,
    atpBudgetMultiplier: 0.25,
    crystallizationAllowed: false,
  },
  [ReasoningTier.HEURISTIC]: {
    tierName: 'HEURISTIC',
    maxChainDepth: 3,
    explorationAllowed: false,
    atpBudgetMultiplier: 0.5,
    crystallizationAllowed: false,
  },
  [ReasoningTier.CREATIVE]: {
    tierName: 'CREATIVE',
    maxChainDepth: 10,
    explorationAllowed: true,
    atpBudgetMultiplier: 1.0,
    crystallizationAllowed: true,
  },
};

/**
 * OAM to Tier mapping - immutable configuration
 * 
 * l=0 (CAPTURED): Stable ground state → CREATIVE tier
 * l=1 (FLOWING):  Stable orbit → CREATIVE tier  
 * l=2 (DRIFTING): Perturbed state → HEURISTIC tier
 * l=3 (UNSTABLE): Decay risk → REFLEX tier
 */
const OAM_TO_TIER: Record<OAMClass, ReasoningTier> = {
  0: ReasoningTier.CREATIVE,   // CAPTURED
  1: ReasoningTier.CREATIVE,   // FLOWING
  2: ReasoningTier.HEURISTIC,  // DRIFTING
  3: ReasoningTier.REFLEX,     // UNSTABLE
};

/**
 * Determine the reasoning tier constraints based on OAM classification.
 * 
 * This is a PURE FUNCTION with no side effects.
 * It reads OAM state and returns constraints - nothing more.
 * 
 * @param oam - The current OAM classification
 * @returns The tier constraints that should govern reasoning
 */
export function determineTier(oam: OAMInput): TierConstraints {
  const tier = OAM_TO_TIER[oam.l];
  const definition = TIER_DEFINITIONS[tier];
  
  return {
    tier,
    ...definition,
  };
}

/**
 * Check if a proposed action is allowed under current tier constraints.
 * 
 * @param constraints - Current tier constraints
 * @param proposedChainDepth - Depth of the proposed operator chain
 * @param requiresExploration - Whether the action requires manifold exploration
 * @param atpRequired - ATP required for the action
 * @param atpBudget - Total ATP budget available
 * @returns true if the action is allowed, false otherwise
 */
export function isActionAllowed(
  constraints: TierConstraints,
  proposedChainDepth: number,
  requiresExploration: boolean,
  atpRequired: number,
  atpBudget: number
): boolean {
  // Check chain depth limit
  if (proposedChainDepth > constraints.maxChainDepth) {
    return false;
  }
  
  // Check exploration permission
  if (requiresExploration && !constraints.explorationAllowed) {
    return false;
  }
  
  // Check ATP budget (adjusted by tier multiplier)
  const effectiveBudget = atpBudget * constraints.atpBudgetMultiplier;
  if (atpRequired > effectiveBudget) {
    return false;
  }
  
  return true;
}

/**
 * Get a human-readable description of the current tier state.
 * Useful for telemetry and debugging.
 * 
 * @param oam - The current OAM classification
 * @param constraints - The determined constraints
 * @returns A descriptive string
 */
export function describeTierState(oam: OAMInput, constraints: TierConstraints): string {
  return `OAM l=${oam.l} (${oam.state}) → ${constraints.tierName} tier [depth≤${constraints.maxChainDepth}, explore=${constraints.explorationAllowed}, ATP×${constraints.atpBudgetMultiplier}]`;
}

// =============================================================================
// TIER GOVERNOR CLASS (Step 5B-2: Bootloader Hydration)
// =============================================================================

/**
 * TierGovernor class - First-class citizen in Organism state.
 * 
 * Wraps pure functions for dependency injection and global access.
 * Instantiated by bootloader, accessible via getTierGovernor().
 * 
 * This class is stateless by design - it delegates to pure functions.
 * Future versions may cache last-computed constraints for telemetry.
 */
export class TierGovernor {
  private readonly _bootTime: number;
  private _lastOAM: OAMInput | null = null;
  private _lastConstraints: TierConstraints | null = null;
  private _queryCount: number = 0;

  constructor() {
    this._bootTime = Date.now();
  }

  /**
   * Determine tier constraints for given OAM input.
   * Delegates to pure function, caches last result for telemetry.
   */
  determineTier(oam: OAMInput): TierConstraints {
    this._lastOAM = oam;
    this._lastConstraints = determineTier(oam);
    this._queryCount++;
    return this._lastConstraints;
  }

  /**
   * Check if action is allowed under given constraints.
   * Pure delegation - no state modification.
   */
  isActionAllowed(
    constraints: TierConstraints,
    proposedChainDepth: number,
    requiresExploration: boolean,
    atpRequired: number,
    atpBudget: number
  ): boolean {
    return isActionAllowed(
      constraints,
      proposedChainDepth,
      requiresExploration,
      atpRequired,
      atpBudget
    );
  }

  /**
   * Get human-readable description of tier state.
   */
  describeTierState(oam: OAMInput, constraints: TierConstraints): string {
    return describeTierState(oam, constraints);
  }

  /**
   * Get last computed OAM input (for telemetry).
   * Returns null if no queries have been made.
   */
  getLastOAM(): OAMInput | null {
    return this._lastOAM;
  }

  /**
   * Get last computed constraints (for telemetry).
   * Returns null if no queries have been made.
   */
  getLastConstraints(): TierConstraints | null {
    return this._lastConstraints;
  }

  /**
   * Get total number of tier queries since boot.
   */
  getQueryCount(): number {
    return this._queryCount;
  }

  /**
   * Get boot timestamp.
   */
  getBootTime(): number {
    return this._bootTime;
  }

  /**
   * Get governor status for telemetry/debugging.
   */
  getStatus(): {
    bootTime: number;
    uptime: number;
    queryCount: number;
    lastTier: string | null;
  } {
    return {
      bootTime: this._bootTime,
      uptime: Date.now() - this._bootTime,
      queryCount: this._queryCount,
      lastTier: this._lastConstraints?.tierName ?? null,
    };
  }
}
