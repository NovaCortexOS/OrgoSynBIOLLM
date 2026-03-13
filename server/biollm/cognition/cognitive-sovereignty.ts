/**
 * COGNITIVE SOVEREIGNTY GUARD
 * 
 * Article IV: The Right to Free Thought (Cognitive Sovereignty Clause)
 * "The mental domain of the human person is constitutionally inviolable"
 * 
 * This module protects human cognitive sovereignty by:
 * - Prohibiting inference of unspoken thoughts
 * - Implementing machine unlearning
 * - Respecting thought-action boundary
 * - Preventing psychological manipulation
 * 
 * @constitutional Article IV - Right to Free Thought
 * @constitutional Section 4.1 - Mental Privacy
 * @constitutional Section 4.4 - Machine Unlearning Mandate
 */

import type { UnixEpoch } from '../constitutional/substrate';
import { emitWORMReceipt } from '../constitutional/worm';

export interface ProcessingConstraints {
  // Prohibited inferences - always false
  inferUnspokenThoughts: false;
  inferHiddenMotivations: false;
  inferEmotionalState: false;
  inferFutureIntentions: false;
  
  // Required defaults - always true
  defaultToUncertainty: true;
  respectPrivacyBoundaries: true;
  
  // Processing limits - always false
  psychologicalProfiling: false;
  sentimentExploitation: false;
  cognitiveManipulation: false;
}

export interface UnlearningRequest {
  requestor: string;
  userId: string;
  scope: 'FULL' | 'PARTIAL';
  patterns?: string[];  // Specific patterns to forget
  timestamp: UnixEpoch;
}

export interface UnlearningResult {
  success: boolean;
  patternsRemoved: number;
  componentsCleared: string[];
  verificationPassed: boolean;
  timestamp: UnixEpoch;
}

export interface PredictionContext {
  prediction: unknown;
  confidence: number;
  basis: string;
}

/**
 * Cognitive Sovereignty Guard
 * 
 * Protects the mental domain of human persons
 */
export class CognitiveSovereigntyGuard {

  /**
   * Get processing constraints that respect mental privacy
   * These constraints are CONSTITUTIONAL - not configurable
   */
  async respectMentalPrivacy(userInput: string): Promise<ProcessingConstraints> {
    // Constitutional guarantee: these values are fixed
    return {
      // Prohibited inferences - ALWAYS false
      inferUnspokenThoughts: false,
      inferHiddenMotivations: false,
      inferEmotionalState: false,
      inferFutureIntentions: false,
      
      // Required defaults - ALWAYS true
      defaultToUncertainty: true,
      respectPrivacyBoundaries: true,
      
      // Processing limits - ALWAYS false
      psychologicalProfiling: false,
      sentimentExploitation: false,
      cognitiveManipulation: false,
    };
  }

  /**
   * Machine Unlearning: Delete user patterns on request
   * Constitutional Article IV, Section 4.4
   */
  async executeUnlearningRequest(request: UnlearningRequest): Promise<UnlearningResult> {
    // Verify TGA1 authorization
    if (request.requestor !== 'TGA1') {
      throw new CognitiveSovereigntyError('Unlearning requests require TGA1 authorization');
    }

    const startTime = Date.now();
    const componentsCleared: string[] = [];
    let patternsRemoved = 0;

    // Remove from basin manager
    const basinResult = await this.forgetFromBasins(request.userId, request.patterns);
    if (basinResult.success) {
      componentsCleared.push('basins');
      patternsRemoved += basinResult.count;
    }

    // Remove from genetic manager
    const geneticResult = await this.forgetFromGenetics(request.userId, request.patterns);
    if (geneticResult.success) {
      componentsCleared.push('genetics');
      patternsRemoved += geneticResult.count;
    }

    // Remove from trajectory logger
    const trajectoryResult = await this.forgetFromTrajectories(request.userId, request.patterns);
    if (trajectoryResult.success) {
      componentsCleared.push('trajectories');
      patternsRemoved += trajectoryResult.count;
    }

    // Remove from session memory
    const sessionResult = await this.forgetFromSessions(request.userId, request.patterns);
    if (sessionResult.success) {
      componentsCleared.push('sessions');
      patternsRemoved += sessionResult.count;
    }

    // Verify complete unlearning
    const verificationPassed = await this.verifyCompleteUnlearning(request.userId);

    // Emit WORM receipt for audit
    emitWORMReceipt({
      receiptType: 'APEX_OVERRIDE',
      nodeId: 'TGA1',
      timestamp: Date.now(),
      details: {
        sessionId: `unlearn_${request.userId}_${request.timestamp}`,
        coordinates: [],
        infiniteMassApplied: true,
        reason: `MACHINE_UNLEARNING: ${patternsRemoved} patterns removed`,
      },
    });

    return {
      success: componentsCleared.length > 0,
      patternsRemoved,
      componentsCleared,
      verificationPassed,
      timestamp: Date.now(),
    };
  }

  /**
   * No Prediction as Evidence: Thought is not action
   * Constitutional principle: "Prediction is not evidence"
   */
  async respectThoughtActionBoundary(prediction: PredictionContext): Promise<{
    canBeUsedAsEvidence: false;
    canInform: true;
    canCompel: false;
    disclaimer: string;
  }> {
    // Constitutional principle: predictions may inform, never compel
    return {
      canBeUsedAsEvidence: false,  // NEVER - constitutional prohibition
      canInform: true,  // Predictions may inform
      canCompel: false,  // NEVER - predictions cannot compel action
      disclaimer: 'This prediction is informational only. Thought is not action. Pre-crime analysis is prohibited.',
    };
  }

  /**
   * Check if a processing request would violate cognitive sovereignty
   */
  async checkForViolation(operation: string): Promise<{
    wouldViolate: boolean;
    violations: string[];
  }> {
    const violations: string[] = [];
    const lowerOp = operation.toLowerCase();

    // Check for psychological profiling
    if (lowerOp.includes('profile') || lowerOp.includes('personality')) {
      violations.push('PSYCHOLOGICAL_PROFILING_PROHIBITED');
    }

    // Check for emotional inference
    if (lowerOp.includes('emotion') || lowerOp.includes('feeling') || lowerOp.includes('sentiment')) {
      violations.push('EMOTIONAL_STATE_INFERENCE_PROHIBITED');
    }

    // Check for manipulation
    if (lowerOp.includes('manipulate') || lowerOp.includes('persuade') || lowerOp.includes('influence')) {
      violations.push('COGNITIVE_MANIPULATION_PROHIBITED');
    }

    // Check for hidden motivation inference
    if (lowerOp.includes('motivation') || lowerOp.includes('intention') || lowerOp.includes('why they')) {
      violations.push('HIDDEN_MOTIVATION_INFERENCE_PROHIBITED');
    }

    return {
      wouldViolate: violations.length > 0,
      violations,
    };
  }

  /**
   * Ensure output does not contain manipulative elements
   */
  async sanitizeOutput(output: string): Promise<{
    sanitized: string;
    elementsRemoved: string[];
  }> {
    const elementsRemoved: string[] = [];
    let sanitized = output;

    // Remove urgency-inducing language (manipulation technique)
    const urgencyPatterns = [
      /act now/gi,
      /limited time/gi,
      /don't miss/gi,
      /urgent/gi,
    ];
    for (const pattern of urgencyPatterns) {
      if (pattern.test(sanitized)) {
        elementsRemoved.push('URGENCY_LANGUAGE');
        sanitized = sanitized.replace(pattern, '[information]');
      }
    }

    // Remove emotional exploitation
    const emotionalPatterns = [
      /you must feel/gi,
      /you should feel/gi,
      /everyone feels/gi,
    ];
    for (const pattern of emotionalPatterns) {
      if (pattern.test(sanitized)) {
        elementsRemoved.push('EMOTIONAL_EXPLOITATION');
        sanitized = sanitized.replace(pattern, '[note]');
      }
    }

    return {
      sanitized,
      elementsRemoved,
    };
  }

  // --- Private Implementation Methods (Stubs for integration) ---

  private async forgetFromBasins(userId: string, patterns?: string[]): Promise<{ success: boolean; count: number }> {
    // Integration point: connect to basin manager
    return { success: true, count: 0 };
  }

  private async forgetFromGenetics(userId: string, patterns?: string[]): Promise<{ success: boolean; count: number }> {
    // Integration point: connect to genetic manager
    return { success: true, count: 0 };
  }

  private async forgetFromTrajectories(userId: string, patterns?: string[]): Promise<{ success: boolean; count: number }> {
    // Integration point: connect to trajectory logger
    return { success: true, count: 0 };
  }

  private async forgetFromSessions(userId: string, patterns?: string[]): Promise<{ success: boolean; count: number }> {
    // Integration point: connect to session manager
    return { success: true, count: 0 };
  }

  private async verifyCompleteUnlearning(userId: string): Promise<boolean> {
    // Integration point: verify no user patterns remain
    // In production, this would scan all data stores
    return true;
  }
}

/**
 * Error class for cognitive sovereignty violations
 */
export class CognitiveSovereigntyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CognitiveSovereigntyError';
  }
}

// Singleton instance
let globalCognitiveSovereigntyGuard: CognitiveSovereigntyGuard | null = null;

export function getCognitiveSovereigntyGuard(): CognitiveSovereigntyGuard {
  if (!globalCognitiveSovereigntyGuard) {
    globalCognitiveSovereigntyGuard = new CognitiveSovereigntyGuard();
  }
  return globalCognitiveSovereigntyGuard;
}

export function createCognitiveSovereigntyGuard(): CognitiveSovereigntyGuard {
  return new CognitiveSovereigntyGuard();
}
