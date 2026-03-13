/**
 * MANIFOLD SENSOR - Phase 8 Cube Manifold
 * 
 * Computes curvature K for the cube manifold using:
 * 
 * Per-sticker displacement:
 *   d_s = √[(x_s - x₀)² + (y_s - y₀)² + (z_s - z₀)²]
 * 
 * Per-face mean displacement:
 *   D_f = (1/|S(f)|) × Σ d_s  for s ∈ S(f)
 * 
 * Per-face Shannon entropy:
 *   H_f = -Σ p_f(c) × log(p_f(c))
 *   E_f = H_f / log(6)
 * 
 * Global curvature:
 *   K_raw = Σ_f (E_f × D_f)
 *   K = K_raw / γ  where γ = 6 × D_max
 * 
 * K ∈ [0, 1] by construction
 * 
 * DISPLACEMENT CALCULATION:
 *   - Current position: 3D coordinates of where the sticker IS (face, index)
 *   - Home position: 3D coordinates of where it SHOULD BE (based on color)
 *   - For a sticker at (face, index) with color c:
 *     - Current pos = physical location of (face, index) on cube
 *     - Home pos = center of the face matching color c
 */

import { CubeState } from './cube-state';
import { getHomeAddress, computeDisplacement } from './home-addresses';
import { Face, CUBE_CONSTANTS, CubeThreshold, getThreshold } from './constants';

export interface FaceMetrics {
  E: number;
  D: number;
  colorCounts: number[];
}

export interface ManifoldSensorResult {
  K: number;
  K_raw: number;
  perFace: Record<Face, FaceMetrics>;
  threshold: CubeThreshold;
}

function computeFaceEntropy(colorCounts: number[]): number {
  const total = colorCounts.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  
  let H = 0;
  for (const count of colorCounts) {
    if (count > 0) {
      const p = count / total;
      H -= p * Math.log(p);
    }
  }
  
  return H / CUBE_CONSTANTS.LOG_C_MAX;
}

function getFaceCenter(face: Face, size: 2 | 3): [number, number, number] {
  const faceConfig = CUBE_CONSTANTS.FACE_AXIS[face];
  
  switch (face) {
    case 'U': return [0, faceConfig.value, 0];
    case 'D': return [0, faceConfig.value, 0];
    case 'F': return [0, 0, faceConfig.value];
    case 'B': return [0, 0, faceConfig.value];
    case 'R': return [faceConfig.value, 0, 0];
    case 'L': return [faceConfig.value, 0, 0];
    default: return [0, 0, 0];
  }
}

function getHomeFaceForColor(color: number): Face {
  for (const face of CUBE_CONSTANTS.FACES) {
    if (CUBE_CONSTANTS.FACE_AXIS[face].color === color) {
      return face;
    }
  }
  return 'U';
}

export function computeCubeManifold(state: CubeState): ManifoldSensorResult {
  const perFace: Record<Face, FaceMetrics> = {} as Record<Face, FaceMetrics>;
  let K_raw = 0;
  
  const stickerCount = state.size === 2 ? 4 : 9;
  const centerIndex = state.size === 3 ? 4 : -1;
  
  for (const currentFace of CUBE_CONSTANTS.FACES) {
    const stickers = state.faces[currentFace];
    const expectedColor = CUBE_CONSTANTS.FACE_AXIS[currentFace].color;
    
    const colorCounts = [0, 0, 0, 0, 0, 0];
    for (const color of stickers) {
      colorCounts[color]++;
    }
    const E_f = computeFaceEntropy(colorCounts);
    
    let totalDisplacement = 0;
    
    for (let i = 0; i < stickers.length; i++) {
      if (state.size === 3 && i === centerIndex) {
        continue;
      }
      
      const stickerColor = stickers[i];
      
      if (stickerColor === expectedColor) {
        continue;
      }
      
      const currentPos = getHomeAddress(currentFace, i, state.size).vector;
      
      const homeFace = getHomeFaceForColor(stickerColor);
      const homePos = getHomeAddress(homeFace, i, state.size).vector;
      
      const d = computeDisplacement(currentPos, homePos);
      totalDisplacement += d;
    }
    
    const D_f = totalDisplacement / stickerCount;
    
    perFace[currentFace] = { E: E_f, D: D_f, colorCounts };
    K_raw += E_f * D_f;
  }
  
  const K = K_raw / CUBE_CONSTANTS.GAMMA;
  const threshold = getThreshold(K);
  
  return { K, K_raw, perFace, threshold };
}

export function isCubeSolved(state: CubeState): boolean {
  const result = computeCubeManifold(state);
  return result.K === 0 && result.threshold === 'euclidean';
}
