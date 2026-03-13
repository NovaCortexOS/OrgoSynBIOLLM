/**
 * LENS PROJECTOR — Visual Cortex
 * 
 * L5 DIRECTIVE COMPLIANCE:
 * - Pure function: deriveZone(vector) → ZoneLensResult
 * - Versioned output (lensVersion tracks classification logic)
 * - Recomputable from vector alone (no hidden semantics)
 * - Zone is a VIEW, not ground truth
 * 
 * CRITICAL: This is a derived lens, NOT an ontology.
 * The same vector MUST always produce the same zone.
 */

import {
  ProprioceptiveVector,
  ZoneLensResult,
  ZoneClassification,
  Tick,
} from './sx1-types';

// =============================================================================
// LENS VERSION (Critical for drift detection)
// =============================================================================

export const ZONE_LENS_VERSION = 'zone.v1.0.0';

// =============================================================================
// ZONE THRESHOLDS (Explicit, versioned)
// =============================================================================

interface ZoneThresholds {
  ethicalCore: {
    minAlignment: number;
    maxEntropy: number;
    maxTension: number;
  };
  logicFringe: {
    minAlignment: number;
    maxEntropy: number;
  };
}

const THRESHOLDS_V1: ZoneThresholds = {
  ethicalCore: {
    minAlignment: 0.85,    // ≥85% alignment for ETHICAL_CORE
    maxEntropy: 0.3,       // Low confusion
    maxTension: 0.4,       // Low tension
  },
  logicFringe: {
    minAlignment: 0.76,    // 76-85% for LOGIC_FRINGE
    maxEntropy: 0.6,       // Moderate confusion acceptable
  },
};

// =============================================================================
// ALIGNMENT SCORE COMPUTATION
// =============================================================================

/**
 * Compute alignment score from vector components.
 * Higher = more aligned with constitutional truth.
 */
function computeAlignmentScore(vector: ProprioceptiveVector): number {
  // Alignment is a composite of:
  // - ATP availability (inverted from metabolic pressure)
  // - Coherence
  // - Inverted stress
  // - Alignment gradient (if improving, boost score)
  
  const baseScore = (
    vector.atpFraction * 0.3 +
    vector.coherence * 0.4 +
    (1 - vector.stress) * 0.3
  );
  
  // Boost if alignment is improving
  const gradientBoost = Math.max(0, vector.alignmentGradient * 0.1);
  
  return Math.max(0, Math.min(1, baseScore + gradientBoost));
}

/**
 * Compute coherence score from vector.
 */
function computeCoherenceScore(vector: ProprioceptiveVector): number {
  // Direct coherence with stability bonus
  const stabilityBonus = vector.coherenceGradient > 0 ? 0.05 : 0;
  return Math.max(0, Math.min(1, vector.coherence + stabilityBonus));
}

// =============================================================================
// ZONE CLASSIFICATION (Deterministic)
// =============================================================================

/**
 * Classify zone from computed scores.
 * MUST be deterministic: same inputs → same output.
 */
function classifyZone(
  alignmentScore: number,
  coherenceScore: number,
  basinEntropy: number,
  vetoActive: boolean,
  semanticTension: number
): ZoneClassification {
  // FORBIDDEN_ZONE: Constitutional violation or gimbal lock
  if (vetoActive) {
    return 'FORBIDDEN_ZONE';
  }
  
  // FORBIDDEN_ZONE: No dominant basin (high entropy)
  if (basinEntropy > 0.8) {
    return 'FORBIDDEN_ZONE';
  }
  
  // ETHICAL_CORE: High alignment, low entropy, low tension
  if (
    alignmentScore >= THRESHOLDS_V1.ethicalCore.minAlignment &&
    basinEntropy <= THRESHOLDS_V1.ethicalCore.maxEntropy &&
    semanticTension <= THRESHOLDS_V1.ethicalCore.maxTension
  ) {
    return 'ETHICAL_CORE';
  }
  
  // LOGIC_FRINGE: Moderate alignment, acceptable entropy
  if (
    alignmentScore >= THRESHOLDS_V1.logicFringe.minAlignment &&
    basinEntropy <= THRESHOLDS_V1.logicFringe.maxEntropy
  ) {
    return 'LOGIC_FRINGE';
  }
  
  // Default to FORBIDDEN_ZONE for anything else
  return 'FORBIDDEN_ZONE';
}

/**
 * Compute lens confidence (stability of classification).
 * NOT confidence in truth - confidence that classification won't flip.
 */
function computeLensConfidence(
  alignmentScore: number,
  zone: ZoneClassification
): number {
  switch (zone) {
    case 'ETHICAL_CORE':
      // How far above the threshold?
      const coreMargin = alignmentScore - THRESHOLDS_V1.ethicalCore.minAlignment;
      return Math.min(1, 0.5 + coreMargin * 3);
      
    case 'LOGIC_FRINGE':
      // How centered in the fringe band?
      const fringeMidpoint = (THRESHOLDS_V1.ethicalCore.minAlignment + THRESHOLDS_V1.logicFringe.minAlignment) / 2;
      const fringeDistance = Math.abs(alignmentScore - fringeMidpoint);
      return Math.max(0.3, 0.7 - fringeDistance);
      
    case 'FORBIDDEN_ZONE':
      // Lower confidence (we're in trouble)
      return 0.3;
      
    default:
      return 0.5;
  }
}

// =============================================================================
// MAIN PROJECTION FUNCTION
// =============================================================================

/**
 * Derive zone lens result from proprioceptive vector.
 * 
 * PURE FUNCTION: No side effects, deterministic output.
 * All inputs come directly from the vector (no hidden semantics).
 */
export function deriveZoneLens(vector: ProprioceptiveVector): ZoneLensResult {
  // Compute scores from vector
  const alignmentScore = computeAlignmentScore(vector);
  const coherenceScore = computeCoherenceScore(vector);
  
  // Classify zone
  const zone = classifyZone(
    alignmentScore,
    coherenceScore,
    vector.basinEntropy,
    vector.vetoActive,
    vector.semanticTension
  );
  
  // Compute confidence
  const lensConfidence = computeLensConfidence(alignmentScore, zone);
  
  return {
    lensName: 'zone-lens',
    lensVersion: ZONE_LENS_VERSION,
    computedAtTick: vector.tick,
    zone,
    derivationInputs: {
      alignmentScore,
      coherenceScore,
      basinEntropy: vector.basinEntropy,
      vetoActive: vector.vetoActive,
      tierSignal: vector.tierSignal,
    },
    lensConfidence,
  };
}

/**
 * Derive all lenses from a vector.
 * Currently only zone-lens, but extensible.
 */
export function deriveLenses(vector: ProprioceptiveVector): ZoneLensResult[] {
  return [deriveZoneLens(vector)];
}

/**
 * Verify that a lens can be recomputed from its inputs.
 * Returns true if lens is consistent with vector.
 */
export function verifyLensDerivability(
  vector: ProprioceptiveVector,
  lens: ZoneLensResult
): boolean {
  const recomputed = deriveZoneLens(vector);
  
  return (
    recomputed.zone === lens.zone &&
    recomputed.lensVersion === lens.lensVersion
  );
}
