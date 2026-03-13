/**
 * Invariant Mapper - The Heart of Contract 3
 * Unified invariant checking across Cube, Semantic, and Cosmological domains
 * 
 * This is the law-layer that asserts:
 * Every transformation of state must preserve meaning, truth, and physical law
 * OR produce a COSMO_* violation.
 */

import { CubeState } from '../cube/cube-state';
import { validateInvariants as validateCubeInvariants, InvariantResult as CubeInvariantResult } from '../cube/cube-invariants';
import { SemanticState, checkSemanticInvariants, SemanticInvariantResult } from './semantic-invariants';
import { mapToCosmologyViolations, CosmologyViolation, getViolationSeverity, createCosmologySummary } from './cosmology-mapping';

/**
 * Unified invariant mapping result
 */
export interface InvariantMappingResult {
  cube: CubeInvariantResult;
  semantic: SemanticInvariantResult;
  cosmologyViolations: CosmologyViolation[];
  valid: boolean;
  severity: 'NONE' | 'MINOR' | 'MAJOR' | 'CRITICAL';
  summary: string;
}

/**
 * Map invariants from both cube and semantic domains
 * Produces unified cosmological verdict
 */
export function mapInvariants(
  cubeState: CubeState,
  semanticState: SemanticState
): InvariantMappingResult {
  // Check cube invariants
  const cube = validateCubeInvariants(cubeState);
  
  // Check semantic invariants
  const semantic = checkSemanticInvariants(semanticState);
  
  // Map to cosmological violations
  const cosmologyViolations = mapToCosmologyViolations(cube, semantic);
  
  // Compute severity and summary
  const severity = getViolationSeverity(cosmologyViolations);
  const summary = createCosmologySummary(cosmologyViolations);
  
  return {
    cube,
    semantic,
    cosmologyViolations,
    valid: cosmologyViolations.length === 0,
    severity,
    summary
  };
}

/**
 * Quick validity check without full mapping
 */
export function isValid(cubeState: CubeState, semanticState: SemanticState): boolean {
  const cube = validateCubeInvariants(cubeState);
  const semantic = checkSemanticInvariants(semanticState);
  return cube.valid && semantic.valid;
}

/**
 * Check only cube invariants
 */
export function checkCubeOnly(cubeState: CubeState): CubeInvariantResult {
  return validateCubeInvariants(cubeState);
}

/**
 * Check only semantic invariants
 */
export function checkSemanticOnly(semanticState: SemanticState): SemanticInvariantResult {
  return checkSemanticInvariants(semanticState);
}

/**
 * Verify that a transformation preserves invariants
 * Returns true if both before and after states are valid, or both invalid
 */
export function transformationPreservesInvariants(
  beforeCube: CubeState,
  afterCube: CubeState,
  beforeSemantic: SemanticState,
  afterSemantic: SemanticState
): { preserved: boolean; before: InvariantMappingResult; after: InvariantMappingResult } {
  const before = mapInvariants(beforeCube, beforeSemantic);
  const after = mapInvariants(afterCube, afterSemantic);
  
  // Invariants are preserved if validity is maintained
  // (valid → valid is OK, invalid → invalid is also OK, but valid → invalid is NOT)
  const preserved = !before.valid || after.valid;
  
  return { preserved, before, after };
}

/**
 * Configuration for invariant enforcement
 */
export interface InvariantEnforcementConfig {
  rejectOnCubeViolation: boolean;
  rejectOnSemanticViolation: boolean;
  rejectOnCosmologyViolation: boolean;
  minSeverityToReject: 'MINOR' | 'MAJOR' | 'CRITICAL';
}

const DEFAULT_ENFORCEMENT_CONFIG: InvariantEnforcementConfig = {
  rejectOnCubeViolation: true,
  rejectOnSemanticViolation: true,
  rejectOnCosmologyViolation: true,
  minSeverityToReject: 'MINOR'
};

/**
 * Enforce invariants with configurable rejection
 */
export function enforceInvariants(
  cubeState: CubeState,
  semanticState: SemanticState,
  config: InvariantEnforcementConfig = DEFAULT_ENFORCEMENT_CONFIG
): { accepted: boolean; result: InvariantMappingResult; rejectReason?: string } {
  const result = mapInvariants(cubeState, semanticState);
  
  // Check cube violations
  if (config.rejectOnCubeViolation && !result.cube.valid) {
    return {
      accepted: false,
      result,
      rejectReason: `Cube invariant violation: ${result.cube.violations.map(v => v.code).join(', ')}`
    };
  }
  
  // Check semantic violations
  if (config.rejectOnSemanticViolation && !result.semantic.valid) {
    return {
      accepted: false,
      result,
      rejectReason: `Semantic invariant violation: ${result.semantic.violations.join(', ')}`
    };
  }
  
  // Check cosmology violations with severity threshold
  if (config.rejectOnCosmologyViolation && result.cosmologyViolations.length > 0) {
    const severityOrder = { 'NONE': 0, 'MINOR': 1, 'MAJOR': 2, 'CRITICAL': 3 };
    const currentSeverity = severityOrder[result.severity];
    const minSeverity = severityOrder[config.minSeverityToReject];
    
    if (currentSeverity >= minSeverity) {
      return {
        accepted: false,
        result,
        rejectReason: `Cosmology violation (${result.severity}): ${result.summary}`
      };
    }
  }
  
  return { accepted: true, result };
}

/**
 * Get invariant statistics for telemetry
 */
export function getInvariantStats(result: InvariantMappingResult): {
  cubeViolationCount: number;
  semanticViolationCount: number;
  cosmologyViolationCount: number;
  isValid: boolean;
  severity: string;
} {
  return {
    cubeViolationCount: result.cube.violations.length,
    semanticViolationCount: result.semantic.violations.length,
    cosmologyViolationCount: result.cosmologyViolations.length,
    isValid: result.valid,
    severity: result.severity
  };
}
