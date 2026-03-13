/**
 * PATCH 3: Motor Handler Integration
 * 
 * PURPOSE: Inject somatic state into query processing so the organism
 * can "feel" its own cognitive state while thinking. Also implements
 * autonomic responses (DAMPEN, CLARIFY, ALLOW_MORE).
 * 
 * LOCATION: Add these functions to your motor-handler.ts or query processing pipeline.
 * 
 * KEY FUNCTIONS:
 *   - injectProprioception(): Add body awareness to input context
 *   - handleAutonomicAction(): Respond to SX1 recommendations
 *   - createSomaticAwareContext(): Build context with body sense
 */

import {
  // Feedback functions
  injectSomaticFeedback,
  getLastSomaticState,
  
  // Types
  type SomaticState,
  type SomaticAwareContext,
  type AutonomicAction,
} from './sx1'; // Adjust path to your SX1 module location

// ============================================================================
// CONTEXT TYPES
// ============================================================================

/**
 * Extend your existing input context with somatic awareness.
 * Merge this with your actual MotorContext or InputContext type.
 */
interface SomaticEnrichedContext extends SomaticAwareContext {
  // Your existing context fields
  query: string;
  tick: number;
  
  // Somatic additions (from SX1)
  somaticAwareness?: SomaticState;
  lastRegulationAction?: AutonomicAction;
  bodyStateHash?: string;
  
  // Derived flags for easy access
  isStressed?: boolean;
  needsClarification?: boolean;
  isConfused?: boolean;
  isExhausted?: boolean;
}

// ============================================================================
// SOMATIC INJECTION
// ============================================================================

/**
 * injectProprioception - Add body awareness to input context
 * 
 * Call this BEFORE processing a query to give the organism
 * awareness of its own cognitive state.
 * 
 * @example
 * ```typescript
 * async function handleQuery(query: string) {
 *   const baseContext = { query, tick: currentTick };
 *   const enrichedContext = injectProprioception(baseContext);
 *   
 *   // Now processing has access to body state
 *   if (enrichedContext.isStressed) {
 *     // Maybe simplify response or slow down
 *   }
 *   
 *   return processQuery(enrichedContext);
 * }
 * ```
 */
export function injectProprioception<T extends { query: string; tick: number }>(
  baseContext: T
): T & Partial<SomaticEnrichedContext> {
  const somaticState = getLastSomaticState();
  
  if (!somaticState) {
    // No somatic state available yet - return base context unchanged
    return baseContext;
  }
  
  // Create enriched context
  const enrichedContext: T & Partial<SomaticEnrichedContext> = {
    ...baseContext,
    
    // Direct somatic injection (uses SX1's injectSomaticFeedback internally)
    somaticAwareness: somaticState,
    
    // Derived convenience flags
    isStressed: somaticState.stressLevel === 'stressed' || somaticState.stressLevel === 'overwhelmed',
    needsClarification: somaticState.needsClarification,
    isConfused: somaticState.entropy > 0.7,
    isExhausted: somaticState.stress > 0.9,
  };
  
  // Also use the official injection function (for bodyStateHash, etc.)
  injectSomaticFeedback(somaticState, enrichedContext as SomaticAwareContext);
  
  return enrichedContext;
}

// ============================================================================
// AUTONOMIC RESPONSE HANDLING
// ============================================================================

/**
 * AutonomicResponse - What the motor handler should do based on SX1 recommendation
 */
interface AutonomicResponse {
  shouldProceed: boolean;           // Continue normal processing?
  modifyBehavior: boolean;          // Apply behavioral changes?
  behaviorModifications: {
    dampenGain: boolean;            // Reduce sensitivity
    requestClarification: boolean;  // Ask user for more info
    widenSearch: boolean;           // Expand capture radius
    slowDown: boolean;              // Increase processing latency
  };
  clarificationPrompt?: string;     // If requesting clarification
  systemMessage?: string;           // Internal logging message
}

/**
 * handleAutonomicAction - Convert SX1 recommendation to motor behavior
 * 
 * @example
 * ```typescript
 * const sx1Result = processTelemetryForSX1(towerGrid, telemetry);
 * const autonomic = handleAutonomicAction(sx1Result.action, sx1Result.somaticState);
 * 
 * if (autonomic.behaviorModifications.requestClarification) {
 *   return {
 *     crystallizedOutput: autonomic.clarificationPrompt,
 *     routingStatus: 'CLARIFY',
 *   };
 * }
 * ```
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
      // High stress - reduce sensitivity, slow down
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
      // High entropy with many candidates - ask for clarification
      return {
        shouldProceed: false, // Don't proceed with ambiguous query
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
      // NO_MATCH with few candidates - widen search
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
      // General instability - slow down and dampen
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

// ============================================================================
// CLARIFICATION PROMPT GENERATION
// ============================================================================

/**
 * generateClarificationPrompt - Create a natural clarification request
 */
function generateClarificationPrompt(somaticState: SomaticState): string {
  const candidateCount = somaticState.candidateCount;
  const dominantTopic = somaticState.dominantTopic;
  
  // Different prompts based on context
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

// ============================================================================
// FULL INTEGRATION EXAMPLE
// ============================================================================

/**
 * Example of how to integrate SX1 into your motor handler.
 * Adapt this to your actual motor-handler.ts structure.
 */

/*
import { processTelemetryForSX1 } from './sx1-telemetry-bridge';
import { injectProprioception, handleAutonomicAction } from './sx1-motor-integration';

async function handleMotorCommand(command: MotorCommand): Promise<MotorResponse> {
  // 1. Get current tower grid state
  const towerGrid = getTowerGrid();
  const telemetry = getTelemetryState();
  
  // 2. Process through SX1 (proprioceptive sensing)
  const sx1Result = processTelemetryForSX1(towerGrid, telemetry);
  
  // 3. Check for autonomic intervention
  const autonomic = handleAutonomicAction(sx1Result.action, sx1Result.somaticState);
  
  if (autonomic.systemMessage) {
    console.log(autonomic.systemMessage);
  }
  
  // 4. Handle clarification request
  if (autonomic.behaviorModifications.requestClarification) {
    return {
      type: 'CLARIFY',
      crystallizedOutput: autonomic.clarificationPrompt!,
      somaticState: sx1Result.somaticState,
    };
  }
  
  // 5. Inject somatic awareness into processing context
  const baseContext = { query: command.query, tick: telemetry.tick };
  const enrichedContext = injectProprioception(baseContext);
  
  // 6. Apply behavior modifications
  if (autonomic.behaviorModifications.dampenGain) {
    // Reduce tower sensitivity
    towerGrid.setGainMultiplier(0.7);
  }
  
  if (autonomic.behaviorModifications.widenSearch) {
    // Increase capture radius
    towerGrid.setCaptureRadiusMultiplier(1.5);
  }
  
  if (autonomic.behaviorModifications.slowDown) {
    // Add processing delay (metabolic recovery)
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // 7. Continue with normal processing
  const result = await processQuery(enrichedContext);
  
  // 8. Include somatic state in response
  return {
    ...result,
    somaticState: sx1Result.somaticState,
    sx1Action: sx1Result.action,
  };
}
*/

// ============================================================================
// EXPORTS
// ============================================================================

export {
  type SomaticEnrichedContext,
  type AutonomicResponse,
  generateClarificationPrompt,
};
