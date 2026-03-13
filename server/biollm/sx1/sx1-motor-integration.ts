/**
 * SX1 Motor Integration - Body Awareness for Query Processing
 * 
 * Injects somatic state into motor handler so the organism can "feel"
 * its own cognitive state while thinking. Also implements autonomic
 * responses (DAMPEN, CLARIFY, ALLOW_MORE).
 */

import {
  SomaticState,
  SomaticAwareContext,
  AutonomicAction,
} from './sx1-types';

import { injectSomaticFeedback, getLastSomaticState } from './sx1-feedback';

// =============================================================================
// CONTEXT TYPES
// =============================================================================

/**
 * SomaticEnrichedContext - Query context with body awareness
 */
export interface SomaticEnrichedContext extends SomaticAwareContext {
  query: string;
  tick: number;
  
  // Derived convenience flags
  isStressed?: boolean;
  needsClarification?: boolean;
  isConfused?: boolean;
  isExhausted?: boolean;
}

// =============================================================================
// SOMATIC INJECTION
// =============================================================================

/**
 * injectProprioception - Add body awareness to input context
 * 
 * Call this BEFORE processing a query to give the organism
 * awareness of its own cognitive state.
 */
export function injectProprioception<T extends { query: string; tick: number }>(
  baseContext: T
): T & Partial<SomaticEnrichedContext> {
  const somaticState = getLastSomaticState();
  
  if (!somaticState) {
    return baseContext;
  }
  
  const enrichedContext: T & Partial<SomaticEnrichedContext> = {
    ...baseContext,
    somaticAwareness: somaticState,
    isStressed: somaticState.stressLevel === 'stressed' || somaticState.stressLevel === 'overwhelmed',
    needsClarification: somaticState.needsClarification,
    isConfused: somaticState.entropy > 0.7,
    isExhausted: somaticState.stress > 0.9,
  };
  
  injectSomaticFeedback(somaticState, enrichedContext as SomaticAwareContext);
  
  return enrichedContext;
}

// =============================================================================
// AUTONOMIC RESPONSE HANDLING
// =============================================================================

/**
 * AutonomicResponse - What the motor handler should do based on SX1 recommendation
 */
export interface AutonomicResponse {
  shouldProceed: boolean;
  modifyBehavior: boolean;
  behaviorModifications: {
    dampenGain: boolean;
    requestClarification: boolean;
    widenSearch: boolean;
    slowDown: boolean;
  };
  clarificationPrompt?: string;
  systemMessage?: string;
}

/**
 * handleAutonomicAction - Convert SX1 recommendation to motor behavior
 */
export function handleAutonomicAction(
  action: AutonomicAction,
  somaticState: SomaticState
): AutonomicResponse {
  const baseResponse: AutonomicResponse = {
    shouldProceed: true,
    modifyBehavior: false,
    behaviorModifications: {
      dampenGain: false,
      requestClarification: false,
      widenSearch: false,
      slowDown: false,
    },
  };
  
  switch (action) {
    case 'NONE':
      return baseResponse;
    
    case 'DAMPEN_GAIN':
      return {
        shouldProceed: true,
        modifyBehavior: true,
        behaviorModifications: {
          dampenGain: true,
          requestClarification: false,
          widenSearch: false,
          slowDown: true,
        },
        systemMessage: `[AUTONOMIC] Dampening gain - stress at ${(somaticState.stress * 100).toFixed(1)}%`,
      };
    
    case 'CLARIFY':
      return {
        shouldProceed: false,
        modifyBehavior: true,
        behaviorModifications: {
          dampenGain: false,
          requestClarification: true,
          widenSearch: false,
          slowDown: false,
        },
        clarificationPrompt: generateClarificationPrompt(somaticState),
        systemMessage: `[AUTONOMIC] Requesting clarification - entropy at ${(somaticState.entropy * 100).toFixed(1)}% with ${somaticState.candidateCount} candidates`,
      };
    
    case 'ALLOW_MORE':
      return {
        shouldProceed: true,
        modifyBehavior: true,
        behaviorModifications: {
          dampenGain: false,
          requestClarification: false,
          widenSearch: true,
          slowDown: false,
        },
        systemMessage: `[AUTONOMIC] Widening search - only ${somaticState.candidateCount} candidates found`,
      };
    
    case 'STABILIZE':
      return {
        shouldProceed: true,
        modifyBehavior: true,
        behaviorModifications: {
          dampenGain: true,
          requestClarification: false,
          widenSearch: false,
          slowDown: true,
        },
        systemMessage: `[AUTONOMIC] Stabilizing - coherence at ${(somaticState.coherence * 100).toFixed(1)}%`,
      };
    
    default:
      return baseResponse;
  }
}

// =============================================================================
// CLARIFICATION PROMPT GENERATION
// =============================================================================

/**
 * generateClarificationPrompt - Create a natural clarification request
 */
export function generateClarificationPrompt(somaticState: SomaticState): string {
  const candidateCount = somaticState.candidateCount;
  const dominantTopic = somaticState.dominantTopic;
  
  if (candidateCount >= 10) {
    return "I'm sensing multiple possible directions for this query. Could you help me narrow down what you're looking for?";
  }
  
  if (dominantTopic) {
    return `I'm drawn toward "${dominantTopic}" but I'm not certain that's what you mean. Could you clarify?`;
  }
  
  if (somaticState.entropy > 0.8) {
    return "I'm experiencing high uncertainty about your intent. Could you rephrase or provide more context?";
  }
  
  return "I want to make sure I understand you correctly. Could you provide a bit more detail?";
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  generateClarificationPrompt as createClarificationPrompt,
};
