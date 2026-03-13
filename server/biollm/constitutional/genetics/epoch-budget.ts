/**
 * EPOCH BRANCHING BUDGET
 * 
 * Global mutation rate limiting system that enforces increasing evidence thresholds
 * as basin creation activity rises within an epoch.
 * 
 * Based on the plasticity spec:
 * - Per-node max branches exist, but this provides GLOBAL epoch budget
 * - Evidence threshold increases monotonically as mutations accumulate
 * - Prevents runaway branching while allowing adaptive plasticity
 * 
 * INTEGRATION: Wired into Expression Envelope validation for structural writes.
 * All basin creation/splitting must pass epoch budget check.
 */

// Note: WORM integration available via emitWORMReceipt from constitutional/worm

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface EpochBudgetConfig {
  // Epoch timing
  epochDurationMs: number;           // How long is an epoch (default: 24 hours)
  
  // Budget limits
  maxBasinCreationsPerEpoch: number; // Hard cap on basin creations
  maxSplitsPerEpoch: number;         // Hard cap on basin splits
  maxMergesPerEpoch: number;         // Hard cap on basin merges
  
  // Evidence threshold scaling
  baseEvidenceThreshold: number;     // Starting evidence requirement
  evidenceScaleFactor: number;       // How much to increase per mutation
  maxEvidenceThreshold: number;      // Cap on evidence requirement
  
  // Rate limiting
  mutationCooldownMs: number;        // Minimum time between mutations
  burstLimit: number;                // Max mutations in burst window
  burstWindowMs: number;             // Burst window duration
  
  // Emergency controls
  emergencyBudgetMultiplier: number; // Budget multiplier in emergency mode
  emergencyModeEnabled: boolean;     // Whether emergency mode can be triggered
}

export const DEFAULT_EPOCH_BUDGET_CONFIG: EpochBudgetConfig = {
  epochDurationMs: 24 * 60 * 60 * 1000,  // 24 hours
  
  maxBasinCreationsPerEpoch: 50,
  maxSplitsPerEpoch: 25,
  maxMergesPerEpoch: 20,
  
  baseEvidenceThreshold: 0.5,
  evidenceScaleFactor: 0.02,      // +2% per mutation
  maxEvidenceThreshold: 0.95,
  
  mutationCooldownMs: 1000,       // 1 second between mutations
  burstLimit: 5,                  // Max 5 mutations in burst window
  burstWindowMs: 10000,           // 10 second window
  
  emergencyBudgetMultiplier: 0.1, // 10% of normal budget in emergency
  emergencyModeEnabled: true,
};

// =============================================================================
// EPOCH STATE
// =============================================================================

export interface EpochState {
  epochId: number;
  epochStartMs: number;
  epochEndMs: number;
  
  // Counters
  basinCreations: number;
  basinSplits: number;
  basinMerges: number;
  totalMutations: number;
  
  // Timing
  lastMutationMs: number;
  recentMutations: number[];     // Timestamps of recent mutations for burst detection
  
  // Status
  isEmergencyMode: boolean;
  emergencyReason?: string;
}

export interface BudgetCheckResult {
  allowed: boolean;
  reason: string;
  currentEpoch: number;
  remainingBudget: {
    creations: number;
    splits: number;
    merges: number;
  };
  evidenceThreshold: number;
  cooldownRemainingMs: number;
}

export interface BudgetStats {
  currentEpoch: number;
  epochProgress: number;          // 0-1, how far through the epoch
  totalMutationsThisEpoch: number;
  budgetUtilization: number;      // 0-1, how much of budget used
  currentEvidenceThreshold: number;
  isEmergencyMode: boolean;
  consecutiveEpochsOverBudget: number;
}

// =============================================================================
// EPOCH BRANCHING BUDGET CLASS
// =============================================================================

export class EpochBranchingBudget {
  private config: EpochBudgetConfig;
  private state: EpochState;
  private epochHistory: EpochState[] = [];
  private consecutiveOverBudget: number = 0;
  
  constructor(config: Partial<EpochBudgetConfig> = {}) {
    this.config = { ...DEFAULT_EPOCH_BUDGET_CONFIG, ...config };
    this.state = this.createNewEpoch(Date.now());
  }
  
  /**
   * Create a new epoch state.
   */
  private createNewEpoch(startMs: number): EpochState {
    const epochId = Math.floor(startMs / this.config.epochDurationMs);
    
    return {
      epochId,
      epochStartMs: epochId * this.config.epochDurationMs,
      epochEndMs: (epochId + 1) * this.config.epochDurationMs,
      basinCreations: 0,
      basinSplits: 0,
      basinMerges: 0,
      totalMutations: 0,
      lastMutationMs: 0,
      recentMutations: [],
      isEmergencyMode: false,
    };
  }
  
  /**
   * Check if we need to roll over to a new epoch.
   */
  private checkEpochRollover(currentMs: number): void {
    if (currentMs >= this.state.epochEndMs) {
      // Archive current epoch
      this.epochHistory.push({ ...this.state });
      if (this.epochHistory.length > 30) {
        this.epochHistory = this.epochHistory.slice(-30);  // Keep last 30 epochs
      }
      
      // Check if we went over budget
      const totalBudget = this.config.maxBasinCreationsPerEpoch + 
                         this.config.maxSplitsPerEpoch + 
                         this.config.maxMergesPerEpoch;
      
      if (this.state.totalMutations > totalBudget * 0.9) {
        this.consecutiveOverBudget++;
      } else {
        this.consecutiveOverBudget = 0;
      }
      
      // Create new epoch
      this.state = this.createNewEpoch(currentMs);
      
      // Check for emergency mode trigger
      if (this.consecutiveOverBudget >= 3 && this.config.emergencyModeEnabled) {
        this.state.isEmergencyMode = true;
        this.state.emergencyReason = `${this.consecutiveOverBudget} consecutive epochs near/over budget`;
        console.warn(`[EPOCH BUDGET] ⚠️ EMERGENCY MODE: ${this.state.emergencyReason}`);
      }
      
      console.log(`[EPOCH BUDGET] New epoch ${this.state.epochId} started`);
    }
  }
  
  /**
   * Calculate current evidence threshold based on mutation count.
   */
  calculateEvidenceThreshold(): number {
    const base = this.config.baseEvidenceThreshold;
    const scale = this.config.evidenceScaleFactor;
    const mutations = this.state.totalMutations;
    
    // Evidence increases monotonically with mutations
    const scaled = base + (mutations * scale);
    
    // Cap at maximum
    return Math.min(scaled, this.config.maxEvidenceThreshold);
  }
  
  /**
   * Check if burst limit is exceeded.
   */
  private checkBurstLimit(currentMs: number): { allowed: boolean; reason: string } {
    // Filter to recent mutations within burst window
    const windowStart = currentMs - this.config.burstWindowMs;
    const recentInWindow = this.state.recentMutations.filter(t => t >= windowStart);
    
    // Update the stored recent mutations
    this.state.recentMutations = recentInWindow;
    
    if (recentInWindow.length >= this.config.burstLimit) {
      return {
        allowed: false,
        reason: `Burst limit exceeded: ${recentInWindow.length}/${this.config.burstLimit} mutations in ${this.config.burstWindowMs}ms window`,
      };
    }
    
    return { allowed: true, reason: 'Burst check passed' };
  }
  
  /**
   * Check if cooldown has elapsed since last mutation.
   */
  private checkCooldown(currentMs: number): { allowed: boolean; remainingMs: number; reason: string } {
    if (this.state.lastMutationMs === 0) {
      return { allowed: true, remainingMs: 0, reason: 'No previous mutation' };
    }
    
    const elapsed = currentMs - this.state.lastMutationMs;
    const remaining = this.config.mutationCooldownMs - elapsed;
    
    if (remaining > 0) {
      return {
        allowed: false,
        remainingMs: remaining,
        reason: `Cooldown active: ${remaining}ms remaining`,
      };
    }
    
    return { allowed: true, remainingMs: 0, reason: 'Cooldown elapsed' };
  }
  
  /**
   * Check if budget is available for a mutation type.
   */
  checkBudgetAvailable(
    actionType: 'BASIN_CREATE' | 'BASIN_SPLIT' | 'BASIN_MERGE',
    currentMs: number = Date.now()
  ): BudgetCheckResult {
    // First, check epoch rollover
    this.checkEpochRollover(currentMs);
    
    // Calculate budget multiplier (reduced in emergency mode)
    const budgetMultiplier = this.state.isEmergencyMode 
      ? this.config.emergencyBudgetMultiplier 
      : 1.0;
    
    // Get limits based on action type
    let used: number;
    let max: number;
    
    switch (actionType) {
      case 'BASIN_CREATE':
        used = this.state.basinCreations;
        max = Math.floor(this.config.maxBasinCreationsPerEpoch * budgetMultiplier);
        break;
      case 'BASIN_SPLIT':
        used = this.state.basinSplits;
        max = Math.floor(this.config.maxSplitsPerEpoch * budgetMultiplier);
        break;
      case 'BASIN_MERGE':
        used = this.state.basinMerges;
        max = Math.floor(this.config.maxMergesPerEpoch * budgetMultiplier);
        break;
    }
    
    // Check hard cap
    if (used >= max) {
      return {
        allowed: false,
        reason: `Epoch budget exhausted for ${actionType}: ${used}/${max}`,
        currentEpoch: this.state.epochId,
        remainingBudget: {
          creations: Math.max(0, Math.floor(this.config.maxBasinCreationsPerEpoch * budgetMultiplier) - this.state.basinCreations),
          splits: Math.max(0, Math.floor(this.config.maxSplitsPerEpoch * budgetMultiplier) - this.state.basinSplits),
          merges: Math.max(0, Math.floor(this.config.maxMergesPerEpoch * budgetMultiplier) - this.state.basinMerges),
        },
        evidenceThreshold: this.calculateEvidenceThreshold(),
        cooldownRemainingMs: 0,
      };
    }
    
    // Check cooldown
    const cooldownCheck = this.checkCooldown(currentMs);
    if (!cooldownCheck.allowed) {
      return {
        allowed: false,
        reason: cooldownCheck.reason,
        currentEpoch: this.state.epochId,
        remainingBudget: {
          creations: max - this.state.basinCreations,
          splits: Math.floor(this.config.maxSplitsPerEpoch * budgetMultiplier) - this.state.basinSplits,
          merges: Math.floor(this.config.maxMergesPerEpoch * budgetMultiplier) - this.state.basinMerges,
        },
        evidenceThreshold: this.calculateEvidenceThreshold(),
        cooldownRemainingMs: cooldownCheck.remainingMs,
      };
    }
    
    // Check burst limit
    const burstCheck = this.checkBurstLimit(currentMs);
    if (!burstCheck.allowed) {
      return {
        allowed: false,
        reason: burstCheck.reason,
        currentEpoch: this.state.epochId,
        remainingBudget: {
          creations: max - this.state.basinCreations,
          splits: Math.floor(this.config.maxSplitsPerEpoch * budgetMultiplier) - this.state.basinSplits,
          merges: Math.floor(this.config.maxMergesPerEpoch * budgetMultiplier) - this.state.basinMerges,
        },
        evidenceThreshold: this.calculateEvidenceThreshold(),
        cooldownRemainingMs: 0,
      };
    }
    
    // All checks passed
    return {
      allowed: true,
      reason: 'Budget available',
      currentEpoch: this.state.epochId,
      remainingBudget: {
        creations: max - this.state.basinCreations,
        splits: Math.floor(this.config.maxSplitsPerEpoch * budgetMultiplier) - this.state.basinSplits,
        merges: Math.floor(this.config.maxMergesPerEpoch * budgetMultiplier) - this.state.basinMerges,
      },
      evidenceThreshold: this.calculateEvidenceThreshold(),
      cooldownRemainingMs: 0,
    };
  }
  
  /**
   * Consume budget for a mutation.
   * Call this AFTER the mutation succeeds.
   */
  consumeBudget(
    actionType: 'BASIN_CREATE' | 'BASIN_SPLIT' | 'BASIN_MERGE',
    currentMs: number = Date.now()
  ): void {
    // Ensure epoch is current
    this.checkEpochRollover(currentMs);
    
    // Increment counters
    switch (actionType) {
      case 'BASIN_CREATE':
        this.state.basinCreations++;
        break;
      case 'BASIN_SPLIT':
        this.state.basinSplits++;
        break;
      case 'BASIN_MERGE':
        this.state.basinMerges++;
        break;
    }
    
    this.state.totalMutations++;
    this.state.lastMutationMs = currentMs;
    this.state.recentMutations.push(currentMs);
    
    // Log mutation
    console.log(`[EPOCH BUDGET] ${actionType} recorded (epoch ${this.state.epochId}, total mutations: ${this.state.totalMutations})`);
  }
  
  /**
   * Get current budget statistics.
   */
  getStats(currentMs: number = Date.now()): BudgetStats {
    this.checkEpochRollover(currentMs);
    
    const epochProgress = (currentMs - this.state.epochStartMs) / this.config.epochDurationMs;
    const totalBudget = this.config.maxBasinCreationsPerEpoch + 
                       this.config.maxSplitsPerEpoch + 
                       this.config.maxMergesPerEpoch;
    const budgetUtilization = this.state.totalMutations / totalBudget;
    
    return {
      currentEpoch: this.state.epochId,
      epochProgress,
      totalMutationsThisEpoch: this.state.totalMutations,
      budgetUtilization,
      currentEvidenceThreshold: this.calculateEvidenceThreshold(),
      isEmergencyMode: this.state.isEmergencyMode,
      consecutiveEpochsOverBudget: this.consecutiveOverBudget,
    };
  }
  
  /**
   * Get current epoch state (for inspection).
   */
  getEpochState(): EpochState {
    return { ...this.state };
  }
  
  /**
   * Get recent epoch history.
   */
  getEpochHistory(limit: number = 10): EpochState[] {
    return this.epochHistory.slice(-limit);
  }
  
  /**
   * Exit emergency mode (requires TGA1 approval in production).
   */
  exitEmergencyMode(): void {
    if (this.state.isEmergencyMode) {
      console.log(`[EPOCH BUDGET] Exiting emergency mode (was: ${this.state.emergencyReason})`);
      this.state.isEmergencyMode = false;
      this.state.emergencyReason = undefined;
      this.consecutiveOverBudget = 0;
    }
  }
  
  /**
   * Get current configuration.
   */
  getConfig(): EpochBudgetConfig {
    return { ...this.config };
  }
  
  /**
   * Update configuration.
   */
  updateConfig(updates: Partial<EpochBudgetConfig>): void {
    this.config = { ...this.config, ...updates };
  }
  
  /**
   * Force epoch rollover (for testing/manual trigger).
   */
  forceEpochRollover(): void {
    this.checkEpochRollover(this.state.epochEndMs + 1);
  }
}

// =============================================================================
// SINGLETON ACCESS
// =============================================================================

let globalEpochBudget: EpochBranchingBudget | null = null;

export function getEpochBudget(): EpochBranchingBudget {
  if (!globalEpochBudget) {
    globalEpochBudget = new EpochBranchingBudget();
  }
  return globalEpochBudget;
}

export function resetEpochBudget(): void {
  globalEpochBudget = null;
}

// =============================================================================
// CONVENIENCE FUNCTION FOR ENVELOPE INTEGRATION
// =============================================================================

/**
 * Check if an action is allowed by epoch budget.
 * This is the main integration point for Expression Envelope validation.
 */
export function checkEpochBudgetForAction(
  actionType: 'BASIN_CREATE' | 'BASIN_SPLIT' | 'BASIN_MERGE',
  evidence: number
): { allowed: boolean; reason: string } {
  const budget = getEpochBudget();
  const result = budget.checkBudgetAvailable(actionType);
  
  if (!result.allowed) {
    return { allowed: false, reason: result.reason };
  }
  
  // Also check evidence threshold
  if (evidence < result.evidenceThreshold) {
    return {
      allowed: false,
      reason: `Evidence ${evidence.toFixed(3)} below threshold ${result.evidenceThreshold.toFixed(3)} (${budget.getEpochState().totalMutations} mutations this epoch)`,
    };
  }
  
  return { allowed: true, reason: 'Epoch budget and evidence check passed' };
}

/**
 * Record that an action was performed.
 * Call this after successful mutation to track budget consumption.
 */
export function recordEpochAction(
  actionType: 'BASIN_CREATE' | 'BASIN_SPLIT' | 'BASIN_MERGE'
): void {
  const budget = getEpochBudget();
  budget.consumeBudget(actionType);
}
