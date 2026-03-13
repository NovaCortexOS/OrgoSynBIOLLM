/**
 * CUBE MANIFOLD CONSTANTS
 * 
 * Phase 8: Cube as first-class verification manifold.
 * 
 * K = Σ(E_f × D_f) / γ where γ = 6 × D_max
 * 
 * D_max = √17 (maximum displacement on 3x3 cube)
 * This gives K ∈ [0, 1] by construction.
 */

export const CUBE_CONSTANTS = {
  C_MAX: 6,
  LOG_C_MAX: Math.log(6),
  D_MAX: Math.sqrt(17),
  GAMMA: 6 * Math.sqrt(17),
  
  K_EUCLIDEAN: 0.05,
  K_QUASI: 0.40,
  
  FACE_AXIS: {
    U: { axis: 'y' as const, value: 1.5, color: 0 },
    D: { axis: 'y' as const, value: -1.5, color: 1 },
    F: { axis: 'z' as const, value: 1.5, color: 2 },
    B: { axis: 'z' as const, value: -1.5, color: 3 },
    R: { axis: 'x' as const, value: 1.5, color: 4 },
    L: { axis: 'x' as const, value: -1.5, color: 5 }
  } as const,
  
  COLOR_NAMES: ['White', 'Yellow', 'Green', 'Blue', 'Red', 'Orange'] as const,
  
  FACES: ['U', 'D', 'F', 'B', 'R', 'L'] as const
};

export type Face = typeof CUBE_CONSTANTS.FACES[number];
export type CubeThreshold = 'euclidean' | 'quasi' | 'riemannian';

export function getThreshold(K: number): CubeThreshold {
  if (K < CUBE_CONSTANTS.K_EUCLIDEAN) return 'euclidean';
  if (K < CUBE_CONSTANTS.K_QUASI) return 'quasi';
  return 'riemannian';
}
