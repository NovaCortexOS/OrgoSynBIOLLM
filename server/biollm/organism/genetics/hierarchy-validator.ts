/**
 * POGGIO BINARY TREE VALIDATOR
 * 
 * Enforces compositional hierarchy constraints from the Poggio et al. MIT paper:
 * "Why and When Can Deep-but Not Shallow-networks Avoid the Curse of Dimensionality"
 * 
 * KEY THEOREM: Deep compositional networks achieve O(n) complexity vs O(n^d) for shallow networks
 * when constituent functions have locality d=2 (binary tree structure).
 * 
 * CRITICAL INVARIANT: This is a GENETIC CONSTRAINT within the existing semantic coordinate system.
 * It does NOT replace navigation physics - it constrains basin formation/mutation.
 * 
 * CONSTRAINTS ENFORCED:
 * 1. Binary branching: max 2 children per basin
 * 2. Locality constraint: children must be within semantic radius of parent (d=2 locality)
 * 3. Depth validation: compositionLevel tracks hierarchy depth
 * 4. O(n) complexity preservation: total operations scale linearly with input dimensionality
 */

import { NeuralBasin } from '../basin/neural-basin';
import { ManifoldCoordinate } from '../types';

// Local distance function (matches definition in basin modules)
function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

// =============================================================================
// POGGIO HIERARCHY CONFIGURATION
// =============================================================================

export interface PoggioHierarchyConfig {
  // Maximum children per basin (Poggio binary tree = 2)
  maxChildrenPerBasin: number;
  
  // Locality radius multiplier (children must be within parent.radius * this)
  localityRadiusMultiplier: number;
  
  // Maximum hierarchy depth (prevents unbounded tree growth)
  maxCompositionLevel: number;
  
  // Minimum semantic distance between siblings (prevents collapse)
  minSiblingDistance: number;
  
  // Enable strict Poggio enforcement (deny all violations)
  strictEnforcement: boolean;
}

export const DEFAULT_POGGIO_CONFIG: PoggioHierarchyConfig = {
  maxChildrenPerBasin: 2,           // Binary tree constraint from paper
  localityRadiusMultiplier: 3.0,    // Children within 3x parent radius
  maxCompositionLevel: 7,           // log2(128) = 7 levels for 128-dimensional input
  minSiblingDistance: 0.05,         // Minimum 5% manifold distance between siblings
  strictEnforcement: true,          // Deny violations, don't just warn
};

// =============================================================================
// VALIDATION RESULT TYPES
// =============================================================================

export interface HierarchyValidationResult {
  valid: boolean;
  reason: string;
  constraint: 'BINARY_BRANCHING' | 'LOCALITY' | 'DEPTH' | 'SIBLING_DISTANCE' | 'NONE';
  details?: {
    currentChildCount?: number;
    maxAllowed?: number;
    distanceToParent?: number;
    localityRadius?: number;
    compositionLevel?: number;
    siblingDistance?: number;
  };
}

// =============================================================================
// POGGIO HIERARCHY VALIDATOR
// =============================================================================

export class PoggioHierarchyValidator {
  private config: PoggioHierarchyConfig;
  private violations: Map<string, number> = new Map();  // Track violations per basin
  
  constructor(config: Partial<PoggioHierarchyConfig> = {}) {
    this.config = { ...DEFAULT_POGGIO_CONFIG, ...config };
  }
  
  /**
   * Validate that adding a child to a parent basin respects binary branching constraint.
   * Poggio's theorem requires max 2 children per node for O(n) complexity.
   */
  validateBinaryConstraint(
    parentBasin: NeuralBasin,
    existingChildren: NeuralBasin[]
  ): HierarchyValidationResult {
    const currentChildCount = existingChildren.length;
    
    if (currentChildCount >= this.config.maxChildrenPerBasin) {
      this.recordViolation(parentBasin.id, 'BINARY_BRANCHING');
      return {
        valid: false,
        reason: `Binary constraint violated: ${parentBasin.id} already has ${currentChildCount} children (max ${this.config.maxChildrenPerBasin})`,
        constraint: 'BINARY_BRANCHING',
        details: {
          currentChildCount,
          maxAllowed: this.config.maxChildrenPerBasin,
        },
      };
    }
    
    return {
      valid: true,
      reason: 'Binary constraint satisfied',
      constraint: 'NONE',
      details: {
        currentChildCount,
        maxAllowed: this.config.maxChildrenPerBasin,
      },
    };
  }
  
  /**
   * Validate locality constraint: children must be within semantic radius of parent.
   * This enforces the d=2 locality property that enables O(n) complexity.
   */
  validateLocalityConstraint(
    parentBasin: NeuralBasin,
    childCenter: ManifoldCoordinate
  ): HierarchyValidationResult {
    const distanceToParent = distance(parentBasin.center, childCenter);
    const localityRadius = parentBasin.radius * this.config.localityRadiusMultiplier;
    
    if (distanceToParent > localityRadius) {
      this.recordViolation(parentBasin.id, 'LOCALITY');
      return {
        valid: false,
        reason: `Locality constraint violated: child at distance ${distanceToParent.toFixed(4)} exceeds locality radius ${localityRadius.toFixed(4)}`,
        constraint: 'LOCALITY',
        details: {
          distanceToParent,
          localityRadius,
        },
      };
    }
    
    return {
      valid: true,
      reason: 'Locality constraint satisfied',
      constraint: 'NONE',
      details: {
        distanceToParent,
        localityRadius,
      },
    };
  }
  
  /**
   * Validate depth constraint: hierarchy cannot exceed max composition level.
   * This prevents unbounded tree growth and maintains O(n) complexity.
   */
  validateDepthConstraint(
    parentBasin: NeuralBasin,
    childLevel: number
  ): HierarchyValidationResult {
    if (childLevel > this.config.maxCompositionLevel) {
      this.recordViolation(parentBasin.id, 'DEPTH');
      return {
        valid: false,
        reason: `Depth constraint violated: composition level ${childLevel} exceeds max ${this.config.maxCompositionLevel}`,
        constraint: 'DEPTH',
        details: {
          compositionLevel: childLevel,
        },
      };
    }
    
    return {
      valid: true,
      reason: 'Depth constraint satisfied',
      constraint: 'NONE',
      details: {
        compositionLevel: childLevel,
      },
    };
  }
  
  /**
   * Validate sibling distance: siblings should maintain minimum separation.
   * This prevents basin collapse and maintains distinct semantic regions.
   */
  validateSiblingDistance(
    existingSiblings: NeuralBasin[],
    childCenter: ManifoldCoordinate
  ): HierarchyValidationResult {
    for (const sibling of existingSiblings) {
      const siblingDist = distance(sibling.center, childCenter);
      if (siblingDist < this.config.minSiblingDistance) {
        this.recordViolation(sibling.id, 'SIBLING_DISTANCE');
        return {
          valid: false,
          reason: `Sibling distance constraint violated: distance ${siblingDist.toFixed(4)} below minimum ${this.config.minSiblingDistance}`,
          constraint: 'SIBLING_DISTANCE',
          details: {
            siblingDistance: siblingDist,
          },
        };
      }
    }
    
    return {
      valid: true,
      reason: 'Sibling distance constraint satisfied',
      constraint: 'NONE',
    };
  }
  
  /**
   * Comprehensive validation for basin creation within Poggio hierarchy.
   * Checks all constraints and returns first violation (fail-fast).
   */
  validateBasinCreation(
    parentBasin: NeuralBasin,
    childCenter: ManifoldCoordinate,
    childLevel: number,
    existingChildren: NeuralBasin[]
  ): HierarchyValidationResult {
    // 1. Check binary branching constraint
    const binaryResult = this.validateBinaryConstraint(parentBasin, existingChildren);
    if (!binaryResult.valid && this.config.strictEnforcement) {
      return binaryResult;
    }
    
    // 2. Check locality constraint
    const localityResult = this.validateLocalityConstraint(parentBasin, childCenter);
    if (!localityResult.valid && this.config.strictEnforcement) {
      return localityResult;
    }
    
    // 3. Check depth constraint
    const depthResult = this.validateDepthConstraint(parentBasin, childLevel);
    if (!depthResult.valid && this.config.strictEnforcement) {
      return depthResult;
    }
    
    // 4. Check sibling distance constraint
    const siblingResult = this.validateSiblingDistance(existingChildren, childCenter);
    if (!siblingResult.valid && this.config.strictEnforcement) {
      return siblingResult;
    }
    
    return {
      valid: true,
      reason: 'All Poggio hierarchy constraints satisfied',
      constraint: 'NONE',
    };
  }
  
  /**
   * Calculate optimal child placement for a parent basin.
   * Returns suggested coordinates that satisfy locality constraint.
   */
  suggestChildPlacement(
    parentBasin: NeuralBasin,
    existingChildren: NeuralBasin[],
    targetDirection?: ManifoldCoordinate
  ): ManifoldCoordinate {
    const maxOffset = parentBasin.radius * this.config.localityRadiusMultiplier * 0.5;
    
    if (targetDirection) {
      // Place child in the direction of target, within locality bounds
      const dirMag = Math.sqrt(
        targetDirection.u * targetDirection.u +
        targetDirection.v * targetDirection.v +
        (targetDirection.w ?? 0) * (targetDirection.w ?? 0)
      );
      
      if (dirMag > 0) {
        const scaledOffset = maxOffset / dirMag;
        return {
          u: parentBasin.center.u + targetDirection.u * scaledOffset,
          v: parentBasin.center.v + targetDirection.v * scaledOffset,
          w: parentBasin.center.w !== undefined && targetDirection.w !== undefined
            ? parentBasin.center.w + targetDirection.w * scaledOffset
            : parentBasin.center.w,
        };
      }
    }
    
    // Default: place at offset angle based on existing children
    const angleOffset = existingChildren.length === 0 ? 0 : Math.PI;  // Binary: 0° or 180°
    const offsetU = maxOffset * Math.cos(angleOffset);
    const offsetV = maxOffset * Math.sin(angleOffset);
    
    return {
      u: parentBasin.center.u + offsetU,
      v: parentBasin.center.v + offsetV,
      w: parentBasin.center.w,
    };
  }
  
  /**
   * Assign composition level to a new child basin.
   * Level is parent level + 1, respecting depth constraint.
   */
  assignCompositionLevel(parentBasin: NeuralBasin): number {
    const parentLevel = parentBasin.hierarchyLevel ?? 0;
    return Math.min(parentLevel + 1, this.config.maxCompositionLevel);
  }
  
  /**
   * Record a constraint violation for monitoring.
   */
  private recordViolation(basinId: string, constraint: string): void {
    const key = `${basinId}:${constraint}`;
    this.violations.set(key, (this.violations.get(key) ?? 0) + 1);
    console.warn(`[POGGIO] Constraint violation: ${constraint} for basin ${basinId}`);
  }
  
  /**
   * Get violation statistics.
   */
  getViolationStats(): { totalViolations: number; byConstraint: Record<string, number> } {
    const byConstraint: Record<string, number> = {};
    let total = 0;
    
    for (const [key, count] of this.violations) {
      const constraint = key.split(':')[1];
      byConstraint[constraint] = (byConstraint[constraint] ?? 0) + count;
      total += count;
    }
    
    return { totalViolations: total, byConstraint };
  }
  
  /**
   * Reset violation tracking.
   */
  resetViolations(): void {
    this.violations.clear();
  }
  
  /**
   * Get current configuration.
   */
  getConfig(): PoggioHierarchyConfig {
    return { ...this.config };
  }
  
  /**
   * Update configuration.
   */
  updateConfig(updates: Partial<PoggioHierarchyConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}

// =============================================================================
// SINGLETON ACCESS
// =============================================================================

let globalPoggioValidator: PoggioHierarchyValidator | null = null;

export function getPoggioValidator(): PoggioHierarchyValidator {
  if (!globalPoggioValidator) {
    globalPoggioValidator = new PoggioHierarchyValidator();
  }
  return globalPoggioValidator;
}

export function resetPoggioValidator(): void {
  globalPoggioValidator = null;
}
