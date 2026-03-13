/**
 * Recursive Executor - Implements the Mirror Loop
 * Retry with escalation when navigation fails
 */

import { 
  SemanticNavigatorConfig, 
  SemanticNavigationResult 
} from '../semantic/semantic-navigator';
import { generateNarrative, ReasoningNarrative } from '../voice/narrative-generator';
import { observeNavigation } from '../diagnostics/adam-observer';
import { analyzeFailure, EscalationSignal, canEscalate } from './feedback-analyzer';
import { LorenzState } from '../chaos/lorenz-chaos';

export interface FatigueGuard {
  maxEscalations: number;
  maxTotalATP: number;
  maxTotalStates: number;
}

const DEFAULT_FATIGUE_GUARD: FatigueGuard = {
  maxEscalations: 3,
  maxTotalATP: 500,
  maxTotalStates: 10000
};

export interface ExecutionAttempt {
  attemptNumber: number;
  config: SemanticNavigatorConfig;
  result: SemanticNavigationResult;
  narrative: ReasoningNarrative;
  escalationSignal: EscalationSignal | null;
}

export interface RecursiveExecutionResult {
  success: boolean;
  attempts: ExecutionAttempt[];
  totalATPUsed: number;
  totalStatesExplored: number;
  finalNarrative: string;
  escalationHistory: string[];
  terminationReason: RecursiveTerminationReason;
}

export type RecursiveTerminationReason = 
  | 'SUCCESS'
  | 'MAX_ESCALATIONS_REACHED'
  | 'FATIGUE_ATP_LIMIT'
  | 'FATIGUE_STATES_LIMIT'
  | 'INVARIANT_BLOCKED'
  | 'ESCALATION_FAILED';

export class RecursiveExecutor {
  private fatigueGuard: FatigueGuard;
  private totalATPUsed: number = 0;
  private totalStatesExplored: number = 0;
  private attempts: ExecutionAttempt[] = [];
  private escalationHistory: string[] = [];

  constructor(fatigueGuard: FatigueGuard = DEFAULT_FATIGUE_GUARD) {
    this.fatigueGuard = fatigueGuard;
  }

  execute(
    source: string,
    target: string,
    initialConfig?: Partial<SemanticNavigatorConfig>,
    lorenzState?: LorenzState
  ): RecursiveExecutionResult {
    this.reset();

    let currentConfig: SemanticNavigatorConfig = {
      maxDepth: initialConfig?.maxDepth ?? 10,
      maxBranches: initialConfig?.maxBranches ?? 10,
      atpBudget: initialConfig?.atpBudget ?? 100,
      horizonRadius: initialConfig?.horizonRadius ?? 1000,
      lorenzState: lorenzState ?? { x: 0, y: 0, z: 25, t: 0 as any, alpha: 0 }
    };

    let attemptNumber = 0;

    while (attemptNumber < this.fatigueGuard.maxEscalations) {
      attemptNumber++;

      if (this.totalATPUsed >= this.fatigueGuard.maxTotalATP) {
        return this.createResult('FATIGUE_ATP_LIMIT');
      }
      if (this.totalStatesExplored >= this.fatigueGuard.maxTotalStates) {
        return this.createResult('FATIGUE_STATES_LIMIT');
      }

      const observation = observeNavigation(source, target, currentConfig, currentConfig.lorenzState);
      const narrative = generateNarrative(observation);

      this.totalATPUsed += observation.result.atpUsed;
      this.totalStatesExplored += observation.result.statesExplored;

      const attempt: ExecutionAttempt = {
        attemptNumber,
        config: { ...currentConfig },
        result: observation.result,
        narrative,
        escalationSignal: null
      };

      if (observation.result.success) {
        this.attempts.push(attempt);
        this.escalationHistory.push(`Attempt ${attemptNumber}: SUCCESS`);
        return this.createResult('SUCCESS');
      }

      const signal = analyzeFailure(observation.result, narrative);
      attempt.escalationSignal = signal;
      this.attempts.push(attempt);

      if (!canEscalate(signal)) {
        this.escalationHistory.push(`Attempt ${attemptNumber}: ${signal.bottleneck} - Cannot escalate`);
        return this.createResult('INVARIANT_BLOCKED');
      }

      this.escalationHistory.push(
        `Attempt ${attemptNumber}: ${signal.bottleneck} - Escalating (ATP×${signal.recommendation.increaseATP}, ` +
        `Horizon×${signal.recommendation.expandHorizon}, Depth+${signal.recommendation.increaseDepth})`
      );

      currentConfig = this.applyEscalation(currentConfig, signal);
    }

    return this.createResult('MAX_ESCALATIONS_REACHED');
  }

  private applyEscalation(
    config: SemanticNavigatorConfig,
    signal: EscalationSignal
  ): SemanticNavigatorConfig {
    return {
      ...config,
      atpBudget: Math.round(config.atpBudget * signal.recommendation.increaseATP),
      horizonRadius: Math.round(config.horizonRadius * signal.recommendation.expandHorizon),
      maxDepth: config.maxDepth + signal.recommendation.increaseDepth
    };
  }

  private createResult(reason: RecursiveTerminationReason): RecursiveExecutionResult {
    const lastAttempt = this.attempts[this.attempts.length - 1];
    
    return {
      success: reason === 'SUCCESS',
      attempts: this.attempts,
      totalATPUsed: this.totalATPUsed,
      totalStatesExplored: this.totalStatesExplored,
      finalNarrative: lastAttempt?.narrative.fullNarrative ?? '',
      escalationHistory: this.escalationHistory,
      terminationReason: reason
    };
  }

  private reset(): void {
    this.totalATPUsed = 0;
    this.totalStatesExplored = 0;
    this.attempts = [];
    this.escalationHistory = [];
  }

  getFatigueState(): { atpUsed: number; statesExplored: number; attempts: number } {
    return {
      atpUsed: this.totalATPUsed,
      statesExplored: this.totalStatesExplored,
      attempts: this.attempts.length
    };
  }
}

export function formatExecutionResult(result: RecursiveExecutionResult): string {
  const lines: string[] = [];
  
  lines.push('╔══════════════════════════════════════════════════════════════════╗');
  lines.push('║  RECURSIVE EXECUTION RESULT                                      ║');
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  lines.push(`║  Status: ${result.success ? '✓ SUCCESS' : '✗ FAILED'}`.padEnd(67) + '║');
  lines.push(`║  Termination: ${result.terminationReason}`.padEnd(67) + '║');
  lines.push(`║  Total Attempts: ${result.attempts.length}`.padEnd(67) + '║');
  lines.push(`║  Total ATP Used: ${result.totalATPUsed.toFixed(1)}`.padEnd(67) + '║');
  lines.push(`║  Total States: ${result.totalStatesExplored}`.padEnd(67) + '║');
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  lines.push('║  ESCALATION HISTORY                                              ║');
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  
  for (const entry of result.escalationHistory) {
    lines.push(`║  ${entry}`.padEnd(67) + '║');
  }
  
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  lines.push('║  FINAL NARRATIVE                                                 ║');
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  
  const narrativeLines = result.finalNarrative.split('\n').filter(l => l.trim());
  for (const line of narrativeLines.slice(0, 5)) {
    const truncated = line.length > 64 ? line.slice(0, 61) + '...' : line;
    lines.push(`║  ${truncated}`.padEnd(67) + '║');
  }
  
  lines.push('╚══════════════════════════════════════════════════════════════════╝');
  
  return lines.join('\n');
}
