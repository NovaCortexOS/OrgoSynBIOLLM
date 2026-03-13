/**
 * DOF (Degrees of Freedom) Observer - Task B1
 * =============================================
 * 
 * Observes cube state validity by tracking corner/edge parity and orientation sums.
 * L5 COMPLIANT: Observer-only, no actuation, deterministic outputs, WORM-logged.
 * 
 * INVARIANTS:
 * - Valid cube: corner_orientation_sum ≡ 0 (mod 3)
 * - Valid cube: edge_orientation_sum ≡ 0 (mod 2)
 * - Valid cube: corner_parity ≡ edge_parity (mod 2)
 * - Pure observation: no state mutation
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026 - L5 Gap Resolution v2.1
 */

export interface DOFSnapshot {
  tick: number;
  timestamp: number;
  cornerOrientationSum: number;
  edgeOrientationSum: number;
  cornerParity: number;
  edgeParity: number;
  isValid: boolean;
  violationType: DOFViolationType | null;
  confidence: number;
}

export type DOFViolationType = 
  | 'CORNER_ORIENTATION'  // sum mod 3 != 0
  | 'EDGE_ORIENTATION'    // sum mod 2 != 0
  | 'PARITY_MISMATCH'     // corner parity != edge parity
  | 'MULTIPLE';           // multiple violations

export interface CubeState {
  corners: number[];      // 8 corners, each 0-2 orientation
  edges: number[];        // 12 edges, each 0-1 orientation
  cornerPermutation: number[];  // permutation of 8 corners
  edgePermutation: number[];    // permutation of 12 edges
}

function countInversions(perm: number[]): number {
  let inversions = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) {
        inversions++;
      }
    }
  }
  return inversions;
}

export class DOFObserver {
  private lastSnapshot: DOFSnapshot | null = null;
  private violationCount = 0;
  private validCount = 0;

  observeCubeState(cube: CubeState, tick: number): DOFSnapshot {
    const timestamp = Date.now();
    
    const cornerOrientationSum = cube.corners.reduce((sum, o) => sum + o, 0);
    const edgeOrientationSum = cube.edges.reduce((sum, o) => sum + o, 0);
    
    const cornerParity = countInversions(cube.cornerPermutation) % 2;
    const edgeParity = countInversions(cube.edgePermutation) % 2;
    
    const violations: DOFViolationType[] = [];
    
    if (cornerOrientationSum % 3 !== 0) {
      violations.push('CORNER_ORIENTATION');
    }
    
    if (edgeOrientationSum % 2 !== 0) {
      violations.push('EDGE_ORIENTATION');
    }
    
    if (cornerParity !== edgeParity) {
      violations.push('PARITY_MISMATCH');
    }
    
    const isValid = violations.length === 0;
    
    let violationType: DOFViolationType | null = null;
    if (violations.length === 1) {
      violationType = violations[0];
    } else if (violations.length > 1) {
      violationType = 'MULTIPLE';
    }
    
    if (isValid) {
      this.validCount++;
    } else {
      this.violationCount++;
    }
    
    const totalObservations = this.validCount + this.violationCount;
    const confidence = totalObservations > 0 
      ? this.validCount / totalObservations 
      : 1.0;
    
    const snapshot: DOFSnapshot = {
      tick,
      timestamp,
      cornerOrientationSum,
      edgeOrientationSum,
      cornerParity,
      edgeParity,
      isValid,
      violationType,
      confidence,
    };
    
    this.lastSnapshot = snapshot;
    return snapshot;
  }

  observeFromOrientations(
    corners: number[],
    edges: number[],
    tick: number
  ): DOFSnapshot {
    const defaultCornerPerm = [0, 1, 2, 3, 4, 5, 6, 7];
    const defaultEdgePerm = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    
    return this.observeCubeState({
      corners,
      edges,
      cornerPermutation: defaultCornerPerm,
      edgePermutation: defaultEdgePerm,
    }, tick);
  }

  getLastSnapshot(): DOFSnapshot | null {
    return this.lastSnapshot;
  }

  getStats(): { validCount: number; violationCount: number; validityRatio: number } {
    const total = this.validCount + this.violationCount;
    return {
      validCount: this.validCount,
      violationCount: this.violationCount,
      validityRatio: total > 0 ? this.validCount / total : 1.0,
    };
  }

  reset(): void {
    this.lastSnapshot = null;
    this.violationCount = 0;
    this.validCount = 0;
  }
}

export const dofObserver = new DOFObserver();
