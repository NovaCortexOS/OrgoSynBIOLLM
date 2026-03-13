/**
 * XT5 Motor Learning Engine
 * 
 * Bounded, downstream, proposal-only adaptation.
 * XT5 whispers. Humans decide.
 * 
 * BIOLOGICAL ANALOGUE: Cerebellum (motor calibration), NOT cortex (cognition)
 * 
 * CONSTITUTIONAL CONSTRAINTS:
 * - MAY: Adjust execution parameters within hard bounds
 * - MAY: Read Xi cognition (read-only)
 * - MAY: Propose calibration deltas
 * - MAY NOT: Write to Xi memory
 * - MAY NOT: Trigger consolidation
 * - MAY NOT: Modify genome/HOX
 * - MAY NOT: Persist changes without human approval
 * 
 * @module server/xt5/XT5MotorLearningEngine
 */

import { randomUUID } from 'crypto';
import type {
  TunableParameter,
  XT5AdjustmentProposal,
  XT5LiveConfig,
  XT5InputTelemetry,
  ErrorAttribution,
} from './xt5Types';
import { PARAMETER_SPECS, DEFAULT_XT5_CONFIG } from './xt5Types';
import type { XiCognitionSummary, SimilarityResult } from '../xi/xiTypes';
import { getEventBus, createNodeEmitters, XT5EventEmitter } from '../eventbus';

// ============================================================================
// SECTION 1: Configuration
// ============================================================================

interface XT5EngineConfig {
  /** Maximum proposals to store in history */
  maxProposalHistory: number;
  
  /** Verbose logging */
  verbose: boolean;
  
  /** Error thresholds */
  maxDrawdownThreshold: number;
  convictionErrorThreshold: number;
}

const DEFAULT_ENGINE_CONFIG: XT5EngineConfig = {
  maxProposalHistory: 100,
  verbose: true,
  maxDrawdownThreshold: 0.05,
  convictionErrorThreshold: 0.2,
};

// ============================================================================
// SECTION 2: XT5MotorLearningEngine Class
// ============================================================================

export class XT5MotorLearningEngine {
  private config: XT5EngineConfig;
  
  /** Current live configuration (modified ONLY by human override) */
  private liveConfig: XT5LiveConfig;
  
  /** Proposal history */
  private proposalHistory: XT5AdjustmentProposal[] = [];
  
  /** Pending proposals awaiting human approval */
  private pendingProposals: Map<string, XT5AdjustmentProposal> = new Map();
  
  // Event Bus Integration
  private emitter: XT5EventEmitter;
  
  constructor(
    initialConfig: Partial<XT5LiveConfig> = {},
    engineConfig: Partial<XT5EngineConfig> = {}
  ) {
    this.liveConfig = { ...DEFAULT_XT5_CONFIG, ...initialConfig };
    this.config = { ...DEFAULT_ENGINE_CONFIG, ...engineConfig };
    
    // Initialize Event Bus emitter (use shared singleton bus)
    const emitters = createNodeEmitters(getEventBus());
    this.emitter = emitters.xt5;
    
    this.log('XT5MotorLearningEngine initialized');
    this.log(`Live config: ${JSON.stringify(this.liveConfig)}`);
  }
  
  private log(message: string): void {
    if (this.config.verbose) {
      console.log(`[XT5] ${message}`);
    }
  }
  
  // ============================================================================
  // SECTION 3: Public API for NSE
  // ============================================================================
  
  /**
   * Returns the current live, human-approved parameters.
   * Called by NSE (R1, R2, R4) to get execution configuration.
   */
  public getLiveConfig(): Readonly<XT5LiveConfig> {
    return { ...this.liveConfig };
  }
  
  /**
   * Gets a specific parameter value.
   */
  public getParameter(param: TunableParameter): number {
    return this.liveConfig[param];
  }
  
  // ============================================================================
  // SECTION 4: Error Attribution Logic
  // ============================================================================
  
  /**
   * Analyzes post-action telemetry to attribute errors.
   * Returns potential adjustments if errors detected.
   */
  private attributeErrors(
    telemetry: XT5InputTelemetry,
    cognition: XiCognitionSummary | undefined
  ): ErrorAttribution[] {
    const attributions: ErrorAttribution[] = [];
    
    // Error 1: Drawdown exceeded threshold
    if (telemetry.maxDrawdown > this.config.maxDrawdownThreshold) {
      const severity = telemetry.maxDrawdown > 0.1 ? 'HIGH' : 
                       telemetry.maxDrawdown > 0.07 ? 'MEDIUM' : 'LOW';
      
      attributions.push({
        errorType: 'DRAWDOWN_EXCEEDED',
        severity,
        suggestedParameter: 'RiskDecaySlope',
        suggestedDelta: Math.min(0.05, (telemetry.maxDrawdown - this.config.maxDrawdownThreshold) * 0.5),
        evidence: `Max drawdown ${(telemetry.maxDrawdown * 100).toFixed(1)}% exceeded ${(this.config.maxDrawdownThreshold * 100).toFixed(1)}% threshold`,
      });
    }
    
    // Error 2: Conviction overconfidence
    if (cognition) {
      const expectedWin = telemetry.expectedConviction;
      const actualWin = telemetry.isWin ? 1 : 0;
      const convictionError = Math.abs(expectedWin - actualWin);
      
      if (convictionError > this.config.convictionErrorThreshold) {
        attributions.push({
          errorType: 'CONVICTION_OVERCONFIDENCE',
          severity: convictionError > 0.4 ? 'HIGH' : 'MEDIUM',
          suggestedParameter: 'ConvictionDampingCoefficient',
          suggestedDelta: -0.02 * convictionError, // Reduce damping
          evidence: `Conviction ${(expectedWin * 100).toFixed(0)}% vs actual ${actualWin ? 'WIN' : 'LOSS'}`,
        });
      }
    }
    
    // Error 3: Similarity warnings ignored
    if (telemetry.similarityWarnings > 2 && !telemetry.isWin) {
      attributions.push({
        errorType: 'SIMILARITY_WARNING_IGNORED',
        severity: 'MEDIUM',
        suggestedParameter: 'SimilarityPenaltyWeight',
        suggestedDelta: 0.05,
        evidence: `${telemetry.similarityWarnings} similarity warnings were present before loss`,
      });
    }
    
    // Error 4: Volatility mismatch (simplified)
    if (telemetry.volatilityBucket === 'HIGH' || telemetry.volatilityBucket === 'EXTREME') {
      if (!telemetry.isWin && telemetry.maxDrawdown > 0.03) {
        attributions.push({
          errorType: 'VOLATILITY_MISMATCH',
          severity: 'MEDIUM',
          suggestedParameter: 'ExecutionThrottleConstant',
          suggestedDelta: -0.05,
          evidence: `Loss in ${telemetry.volatilityBucket} volatility with ${(telemetry.maxDrawdown * 100).toFixed(1)}% drawdown`,
        });
      }
    }
    
    // Emit error attributions with native severity string
    for (const attr of attributions) {
      this.emitter.errorAttributed(
        attr.errorType,
        attr.suggestedParameter,
        attr.suggestedDelta,
        attr.severity
      );
    }
    
    return attributions;
  }
  
  // ============================================================================
  // SECTION 5: Proposal Generation
  // ============================================================================
  
  /**
   * XT5's core function: Generates an advisory proposal based on telemetry.
   * 
   * This method does NOT persist any changes.
   * It only produces proposals that must be approved by humans.
   */
  public generateProposal(
    telemetry: XT5InputTelemetry,
    cognition: XiCognitionSummary | undefined,
    similarResults: ReadonlyArray<SimilarityResult> = []
  ): XT5AdjustmentProposal | null {
    // Attribute errors
    const attributions = this.attributeErrors(telemetry, cognition);
    
    if (attributions.length === 0) {
      // No errors detected, no adjustment needed
      return null;
    }
    
    // Select highest severity error
    const prioritized = attributions.sort((a, b) => {
      const severityOrder = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity];
    });
    
    const primary = prioritized[0];
    
    // Get parameter spec for bounds checking
    const spec = PARAMETER_SPECS[primary.suggestedParameter];
    
    // Apply rate limit
    let boundedDelta = primary.suggestedDelta;
    if (Math.abs(boundedDelta) > spec.rateLimitPerCycle) {
      boundedDelta = spec.rateLimitPerCycle * Math.sign(boundedDelta);
    }
    
    // Check if proposed value would be in bounds
    const currentValue = this.liveConfig[primary.suggestedParameter];
    const proposedValue = currentValue + boundedDelta;
    
    if (proposedValue < spec.min || proposedValue > spec.max) {
      this.log(`Proposed ${primary.suggestedParameter} = ${proposedValue.toFixed(4)} out of bounds [${spec.min}, ${spec.max}]`);
      // Clamp to bounds
      boundedDelta = Math.max(spec.min - currentValue, Math.min(spec.max - currentValue, boundedDelta));
    }
    
    // Skip if delta is effectively zero
    if (Math.abs(boundedDelta) < 0.001) {
      return null;
    }
    
    // Build proposal
    const proposal: XT5AdjustmentProposal = {
      proposalId: `XT5-${randomUUID().slice(0, 8)}`,
      parameter: primary.suggestedParameter,
      delta: boundedDelta,
      confidence: primary.severity === 'HIGH' ? 0.85 : primary.severity === 'MEDIUM' ? 0.65 : 0.45,
      errorAttribution: primary.evidence,
      supportingTraceHashes: similarResults.map(s => s.traceHash),
      generatedAt: Date.now(),
      status: 'PENDING',
    };
    
    // Store in pending
    this.pendingProposals.set(proposal.proposalId, proposal);
    
    this.log(`Generated proposal ${proposal.proposalId}: ${proposal.parameter} ${proposal.delta > 0 ? '+' : ''}${proposal.delta.toFixed(4)}`);
    this.log(`   Reason: ${proposal.errorAttribution}`);
    
    // Emit proposal generated event
    this.emitter.proposalGenerated({
      proposalId: proposal.proposalId,
      parameter: proposal.parameter,
      currentValue: currentValue,
      proposedDelta: proposal.delta,
      newValue: proposedValue,
      confidence: proposal.confidence,
      errorAttribution: proposal.errorAttribution,
      supportingTraceHashes: [...proposal.supportingTraceHashes],
      status: 'PENDING',
    });
    
    return proposal;
  }
  
  // ============================================================================
  // SECTION 6: Human Override (Policy Interface)
  // ============================================================================
  
  /**
   * CRITICAL: Applies a human-approved parameter change.
   * 
   * This method is ONLY called by the Policy Interface after human authorization.
   * The change is logged and the parameter is updated.
   */
  public applyHumanOverride(
    proposalId: string,
    approvedBy: string
  ): boolean {
    const proposal = this.pendingProposals.get(proposalId);
    
    if (!proposal) {
      this.log(`Proposal ${proposalId} not found`);
      return false;
    }
    
    if (proposal.status !== 'PENDING') {
      this.log(`Proposal ${proposalId} is ${proposal.status}, not PENDING`);
      return false;
    }
    
    const param = proposal.parameter;
    const spec = PARAMETER_SPECS[param];
    const oldValue = this.liveConfig[param];
    const newValue = Math.max(spec.min, Math.min(spec.max, oldValue + proposal.delta));
    
    // Apply the change
    this.liveConfig[param] = newValue;
    
    // Update proposal status
    proposal.status = 'APPROVED';
    proposal.approvedAt = Date.now();
    proposal.approvedBy = approvedBy;
    
    // Move to history
    this.pendingProposals.delete(proposalId);
    this.proposalHistory.push(proposal);
    
    // Emit parameter applied event
    this.emitter.parameterApplied(
      param,
      oldValue,
      newValue,
      proposalId
    );
    
    // Trim history if needed
    if (this.proposalHistory.length > this.config.maxProposalHistory) {
      this.proposalHistory = this.proposalHistory.slice(-this.config.maxProposalHistory);
    }
    
    this.log(`HUMAN OVERRIDE APPLIED by ${approvedBy}`);
    this.log(`   ${param}: ${oldValue.toFixed(4)} -> ${newValue.toFixed(4)}`);
    
    return true;
  }
  
  /**
   * Rejects a pending proposal.
   */
  public rejectProposal(proposalId: string, rejectedBy: string): boolean {
    const proposal = this.pendingProposals.get(proposalId);
    
    if (!proposal) {
      return false;
    }
    
    proposal.status = 'REJECTED';
    this.pendingProposals.delete(proposalId);
    this.proposalHistory.push(proposal);
    
    // Emit proposal rejected event
    this.emitter.proposalRejected(
      proposalId,
      rejectedBy,
      'User rejected'
    );
    
    this.log(`Proposal ${proposalId} REJECTED by ${rejectedBy}`);
    
    return true;
  }
  
  /**
   * Directly applies a parameter change (for testing or emergency override).
   */
  public directOverride(
    param: TunableParameter,
    delta: number,
    overrideBy: string
  ): void {
    const spec = PARAMETER_SPECS[param];
    const oldValue = this.liveConfig[param];
    const newValue = Math.max(spec.min, Math.min(spec.max, oldValue + delta));
    
    this.liveConfig[param] = newValue;
    
    this.log(`DIRECT OVERRIDE by ${overrideBy}`);
    this.log(`   ${param}: ${oldValue.toFixed(4)} -> ${newValue.toFixed(4)}`);
  }
  
  // ============================================================================
  // SECTION 7: Query Methods
  // ============================================================================
  
  /**
   * Gets all pending proposals.
   */
  public getPendingProposals(): ReadonlyArray<XT5AdjustmentProposal> {
    return Array.from(this.pendingProposals.values());
  }
  
  /**
   * Gets proposal history.
   */
  public getProposalHistory(limit: number = 20): ReadonlyArray<XT5AdjustmentProposal> {
    return this.proposalHistory.slice(-limit);
  }
  
  /**
   * Gets a specific proposal by ID.
   */
  public getProposal(proposalId: string): XT5AdjustmentProposal | undefined {
    return this.pendingProposals.get(proposalId) ||
           this.proposalHistory.find(p => p.proposalId === proposalId);
  }
  
  /**
   * Gets engine statistics.
   */
  public getStats(): {
    liveConfig: XT5LiveConfig;
    pendingCount: number;
    historyCount: number;
    approvedCount: number;
    rejectedCount: number;
  } {
    const approved = this.proposalHistory.filter(p => p.status === 'APPROVED').length;
    const rejected = this.proposalHistory.filter(p => p.status === 'REJECTED').length;
    
    return {
      liveConfig: { ...this.liveConfig },
      pendingCount: this.pendingProposals.size,
      historyCount: this.proposalHistory.length,
      approvedCount: approved,
      rejectedCount: rejected,
    };
  }
  
  /**
   * Resets configuration to defaults (for testing).
   */
  public _reset(): void {
    this.liveConfig = { ...DEFAULT_XT5_CONFIG };
    this.pendingProposals.clear();
    this.proposalHistory = [];
    this.log('XT5 configuration RESET to defaults');
  }
}

// ============================================================================
// SECTION 8: Singleton Export
// ============================================================================

/** The singleton XT5 Motor Learning Engine */
export const XT5_ENGINE = new XT5MotorLearningEngine();

export default XT5_ENGINE;
