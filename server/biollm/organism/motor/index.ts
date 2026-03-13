/**
 * CHR10 MOTOR SUBSYSTEM
 * 
 * Manifold Coordinate → Output transformation pipeline.
 * Converts Babel coordinates back to action sequences for response generation.
 * 
 * Pipeline: Babel Address → ACTION_TRANSLATE → SEQUENCE_EMIT → OUTPUT_GATE → Response
 * 
 * @version 1.1
 * @authority TGA1 (Michael)
 */

import type { ManifoldCoordinate } from '../types';

// =============================================================================
// TYPES
// =============================================================================

export interface ActionToken {
  id: string;
  content: string;
  confidence: number;
  sourceProteinId?: string;
  distance: number;
}

export interface ProteinEntry {
  content: string;
  coord: ManifoldCoordinate;
  proteinId?: string;
  operators?: string[];
}

export interface OutputGateResult {
  allowed: boolean;
  reason: string;
  atpConsumed?: number;
}

export interface MotorOutput {
  sequence: string;
  tokens: ActionToken[];
  gateResult: OutputGateResult;
  emitTime: number;
  candidatesEvaluated: number;
}

export interface MotorContext {
  tga1Valid: boolean;
  wormChainIntact: boolean;
  atpBudget: number;
  maxOutputLength?: number;
  confidenceThreshold?: number;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const DEFAULT_MAX_OUTPUT_LENGTH = 1000;
const DEFAULT_CONFIDENCE_THRESHOLD = 0.3;
const ATP_COST_PER_CHAR = 0.01;

// =============================================================================
// GENE_ACTION_TRANSLATE - Coordinate to Token Mapping
// =============================================================================

/**
 * Calculate Euclidean distance between two manifold coordinates
 */
function manifoldDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  return Math.sqrt(
    Math.pow(a.u - b.u, 2) +
    Math.pow(a.v - b.v, 2) +
    Math.pow((a.w ?? 0) - (b.w ?? 0), 2)
  );
}

/**
 * GENE_ACTION_TRANSLATE implementation
 * Converts Babel coordinates to action tokens by finding nearest crystallized proteins.
 * 
 * Uses nearest-neighbor search on the protein registry.
 * Confidence is inversely proportional to distance.
 */
export function actionTranslate(
  babelCoord: ManifoldCoordinate,
  proteinRegistry: Map<string, ProteinEntry>,
  maxResults: number = 5
): ActionToken[] {
  const candidates: ActionToken[] = [];
  
  proteinRegistry.forEach((protein, id) => {
    const dist = manifoldDistance(babelCoord, protein.coord);
    candidates.push({
      id,
      content: protein.content,
      confidence: 1.0 / (1.0 + dist), // Closer = higher confidence
      sourceProteinId: protein.proteinId,
      distance: dist
    });
  });
  
  // Sort by confidence (descending) and take top matches
  candidates.sort((a, b) => b.confidence - a.confidence);
  return candidates.slice(0, maxResults);
}

// =============================================================================
// GENE_SEQUENCE_EMIT - Token Chaining
// =============================================================================

/**
 * GENE_SEQUENCE_EMIT implementation
 * Chains action tokens into coherent output sequence.
 * 
 * Lorenz time parameter modulates which tokens get emphasized.
 * This creates temporal variation in responses.
 */
export function sequenceEmit(
  actionTokens: ActionToken[],
  lorenzT: number,
  confidenceThreshold: number = DEFAULT_CONFIDENCE_THRESHOLD
): string {
  if (actionTokens.length === 0) {
    return '';
  }
  
  // Apply Lorenz-based temporal modulation
  const modulatedTokens = actionTokens.map((token, idx) => {
    // Phase based on Lorenz time and token position
    const phase = (lorenzT + idx * 0.1) % 1.0;
    const modulator = 0.5 + 0.5 * Math.cos(phase * Math.PI * 2);
    
    return {
      ...token,
      effectiveConfidence: token.confidence * modulator
    };
  });
  
  // Filter by confidence threshold
  const filtered = modulatedTokens.filter(t => t.effectiveConfidence >= confidenceThreshold);
  
  if (filtered.length === 0) {
    // Fall back to highest confidence token if all filtered
    const best = actionTokens.reduce((a, b) => a.confidence > b.confidence ? a : b);
    return best.content;
  }
  
  // Sort by effective confidence and join
  filtered.sort((a, b) => b.effectiveConfidence - a.effectiveConfidence);
  return filtered.map(t => t.content).join(' ');
}

// =============================================================================
// GENE_OUTPUT_GATE - E2 Compliance Check
// =============================================================================

/**
 * GENE_OUTPUT_GATE implementation
 * Final E2 compliance check before emission.
 * 
 * Validates:
 * 1. Non-empty output
 * 2. TGA1 session validity
 * 3. WORM chain integrity
 * 4. ATP budget for output cost
 * 
 * FAIL-CLOSED: On any uncertainty, reject.
 */
export function outputGate(
  sequence: string,
  context: MotorContext
): OutputGateResult {
  // Check for empty output
  if (!sequence || sequence.length === 0) {
    return { 
      allowed: false, 
      reason: 'Empty sequence not permitted' 
    };
  }
  
  // Check output length limit
  const maxLength = context.maxOutputLength ?? DEFAULT_MAX_OUTPUT_LENGTH;
  if (sequence.length > maxLength) {
    return { 
      allowed: false, 
      reason: `Output length ${sequence.length} exceeds max ${maxLength}` 
    };
  }
  
  // TGA1 sovereignty check
  if (!context.tga1Valid) {
    return { 
      allowed: false, 
      reason: 'TGA1 session invalid - user sovereignty required' 
    };
  }
  
  // WORM chain integrity check
  if (!context.wormChainIntact) {
    return { 
      allowed: false, 
      reason: 'WORM chain integrity compromised - output blocked' 
    };
  }
  
  // ATP budget check
  const outputCost = sequence.length * ATP_COST_PER_CHAR;
  if (outputCost > context.atpBudget) {
    return { 
      allowed: false, 
      reason: `Output cost ${outputCost.toFixed(3)} exceeds ATP budget ${context.atpBudget.toFixed(3)}`,
      atpConsumed: 0
    };
  }
  
  return { 
    allowed: true, 
    reason: 'Output permitted',
    atpConsumed: outputCost
  };
}

// =============================================================================
// FULL MOTOR PIPELINE
// =============================================================================

/**
 * Full motor pipeline - transforms manifold coordinate to output sequence.
 * 
 * This is the main entry point for CHR10 processing.
 * Wire this into harness/stages/ligase.ts for response generation.
 */
export function processMotorOutput(
  babelCoord: ManifoldCoordinate,
  proteinRegistry: Map<string, ProteinEntry>,
  lorenzT: number,
  context: MotorContext
): MotorOutput {
  const startTime = Date.now();
  
  // Stage 1: Translate coordinates to action tokens
  const actionTokens = actionTranslate(babelCoord, proteinRegistry);
  
  // Stage 2: Emit sequence with Lorenz modulation
  const sequence = sequenceEmit(
    actionTokens, 
    lorenzT, 
    context.confidenceThreshold ?? DEFAULT_CONFIDENCE_THRESHOLD
  );
  
  // Stage 3: Gate check
  const gateResult = outputGate(sequence, context);
  
  const emitTime = Date.now() - startTime;
  
  return {
    sequence: gateResult.allowed ? sequence : '',
    tokens: actionTokens,
    gateResult,
    emitTime,
    candidatesEvaluated: actionTokens.length
  };
}

// =============================================================================
// TELEMETRY HELPERS
// =============================================================================

export interface MotorTelemetry {
  outputLength: number;
  tokenCount: number;
  avgConfidence: number;
  topConfidence: number;
  gateAllowed: boolean;
  atpConsumed: number;
  processingTimeMs: number;
}

/**
 * Generate telemetry packet for motor processing
 */
export function getMotorTelemetry(output: MotorOutput): MotorTelemetry {
  const avgConfidence = output.tokens.length > 0
    ? output.tokens.reduce((sum, t) => sum + t.confidence, 0) / output.tokens.length
    : 0;
  
  const topConfidence = output.tokens.length > 0
    ? Math.max(...output.tokens.map(t => t.confidence))
    : 0;
  
  return {
    outputLength: output.sequence.length,
    tokenCount: output.tokens.length,
    avgConfidence,
    topConfidence,
    gateAllowed: output.gateResult.allowed,
    atpConsumed: output.gateResult.atpConsumed ?? 0,
    processingTimeMs: output.emitTime
  };
}

// =============================================================================
// UTILITY: Create test protein registry
// =============================================================================

/**
 * Create a simple test protein registry for development
 */
export function createTestProteinRegistry(): Map<string, ProteinEntry> {
  const registry = new Map<string, ProteinEntry>();
  
  registry.set('protein_hello', {
    content: 'Hello',
    coord: { u: 0.1, v: 0.1, w: 0.1 },
    proteinId: 'P001'
  });
  
  registry.set('protein_world', {
    content: 'World',
    coord: { u: 0.2, v: 0.2, w: 0.2 },
    proteinId: 'P002'
  });
  
  registry.set('protein_truth', {
    content: 'Truth is the minimum energy state',
    coord: { u: 0.5, v: 0.5, w: 0.0 },
    proteinId: 'P003'
  });
  
  registry.set('protein_navigation', {
    content: 'Navigation not prediction',
    coord: { u: 0.3, v: 0.7, w: 0.2 },
    proteinId: 'P004'
  });
  
  return registry;
}
