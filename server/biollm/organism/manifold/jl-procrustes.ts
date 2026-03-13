/**
 * JL-PROCRUSTES PROJECTION — The Lens of the Organism
 * 
 * Converts 384-dim embedding vectors into topology-preserving BabelCoordinates
 * via Johnson-Lindenstrauss random projection + regional Procrustes alignment.
 * 
 * Architecture:
 *   1. JL Projection (384d → 16d): Seeded random matrix preserving pairwise distances
 *   2. Regional Procrustes Atlas (16d → 3d): Multiple local alignments, each optimized
 *      for a region of the semantic manifold. Blended by proximity (softmax weights).
 *   3. Quantization (3d → [0,255]): Maps continuous coordinates to byte-space UVW.
 * 
 * The 16d intermediate carries the real geometric structure (JL epsilon ~0.3 for 500 pts).
 * The 3-byte UVW is an address for spatial lookup. Both are returned.
 * 
 * Multiple Procrustes rotations form a manifold atlas — no single chart can map
 * a curved space without distortion, but an atlas of overlapping charts can.
 * Each region's rotation is computed via SVD at boot (~300ms total).
 * 
 * Johnson-Lindenstrauss Lemma: For n points in d dimensions projected to
 * k = O(log(n)/eps^2) dimensions, pairwise distances preserved within (1 ± eps).
 * With k=16, n=500: eps ≈ 0.3 — meaningful topology preservation.
 */

import type { BabelCoordinate } from '../../learning/learning-types';
import { EMBEDDING_DIM } from './embedding-organ';

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

/** Intermediate projection dimension — preserves neighborhood structure */
const PROJ_DIM = 16;

/** Final output dimension for UVW byte coordinates */
const OUT_DIM = 3;

/** Softmax temperature for region blending — lower = harder boundaries */
const BLEND_TEMPERATURE = 2.0;

/** Random seed for deterministic JL matrix generation */
const JL_SEED = 42;

// ═══════════════════════════════════════════════════════════════════════════════
// JL RANDOM PROJECTION MATRIX (384 × 16)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Seeded Mulberry32 PRNG for deterministic matrix generation.
 * Same seed → same matrix → same projections across restarts.
 */
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a random Gaussian sample using Box-Muller transform.
 */
function gaussianSample(rng: () => number): number {
  const u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
}

/**
 * Generate the JL projection matrix: 384 × 16, entries ~ N(0, 1/sqrt(16)).
 * Stored as a flat Float32Array in row-major order.
 */
function generateJLMatrix(): Float32Array {
  const rng = mulberry32(JL_SEED);
  const scale = 1.0 / Math.sqrt(PROJ_DIM);
  const matrix = new Float32Array(EMBEDDING_DIM * PROJ_DIM);
  
  for (let i = 0; i < EMBEDDING_DIM * PROJ_DIM; i++) {
    matrix[i] = gaussianSample(rng) * scale;
  }
  
  return matrix;
}

/** The fixed JL matrix — generated deterministically from seed */
const JL_MATRIX = generateJLMatrix();

// ═══════════════════════════════════════════════════════════════════════════════
// LINEAR ALGEBRA UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════

/** Matrix-vector multiply: (rows × cols) @ (cols,) → (rows,) */
function matvec(matrix: Float32Array, rows: number, cols: number, vec: Float32Array): Float32Array {
  const result = new Float32Array(rows);
  for (let i = 0; i < rows; i++) {
    let sum = 0;
    const rowOffset = i * cols;
    for (let j = 0; j < cols; j++) {
      sum += matrix[rowOffset + j] * vec[j];
    }
    result[i] = sum;
  }
  return result;
}

/** Matrix multiply: (m × k) @ (k × n) → (m × n), all flat row-major */
function matmul(A: Float32Array, m: number, k: number, B: Float32Array, n: number): Float32Array {
  const C = new Float32Array(m * n);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let p = 0; p < k; p++) {
        sum += A[i * k + p] * B[p * n + j];
      }
      C[i * n + j] = sum;
    }
  }
  return C;
}

/** Transpose: (m × n) → (n × m) */
function transpose(A: Float32Array, m: number, n: number): Float32Array {
  const T = new Float32Array(n * m);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      T[j * m + i] = A[i * n + j];
    }
  }
  return T;
}

/** Euclidean distance between two vectors */
function euclidean(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/** Compute centroid of a set of vectors */
function centroid(vectors: Float32Array[]): Float32Array {
  const dim = vectors[0].length;
  const c = new Float32Array(dim);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) c[i] += v[i];
  }
  for (let i = 0; i < dim; i++) c[i] /= vectors.length;
  return c;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SVD for PROCRUSTES (compact implementation for small matrices)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Compute thin SVD of a matrix A (m × n) using power iteration.
 * Returns U (m × r), S (r,), Vt (r × n) where r = min(m,n).
 * 
 * For Procrustes on 16×3 matrices, this is more than sufficient.
 * We use Jacobi one-sided SVD which is simple and stable for small matrices.
 */
function svdThin(A: Float32Array, m: number, n: number): {
  U: Float32Array; S: Float32Array; Vt: Float32Array;
} {
  const r = Math.min(m, n);
  
  // Compute A^T A (n × n)
  const At = transpose(A, m, n);
  const AtA = matmul(At, n, m, A, n);
  
  // Eigendecompose A^T A using Jacobi iteration
  // V contains eigenvectors, eigenvalues are on diagonal
  const { eigenvectors: V, eigenvalues } = jacobiEigen(AtA, n);
  
  // Sort by descending eigenvalue
  const indices = Array.from({ length: n }, (_, i) => i);
  indices.sort((a, b) => eigenvalues[b] - eigenvalues[a]);
  
  // Singular values = sqrt(eigenvalues)
  const S = new Float32Array(r);
  const Vt = new Float32Array(r * n);
  
  for (let i = 0; i < r; i++) {
    const idx = indices[i];
    S[i] = Math.sqrt(Math.max(eigenvalues[idx], 0));
    for (let j = 0; j < n; j++) {
      Vt[i * n + j] = V[j * n + idx]; // Column idx of V → row i of Vt
    }
  }
  
  // U = A V S^{-1}
  const Vr = new Float32Array(n * r);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < r; j++) {
      Vr[i * r + j] = Vt[j * n + i]; // Transpose Vt back, but only r columns
    }
  }
  
  const AV = matmul(A, m, n, Vr, r); // m × r
  const U = new Float32Array(m * r);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < r; j++) {
      U[i * r + j] = S[j] > 1e-10 ? AV[i * r + j] / S[j] : 0;
    }
  }
  
  return { U, S, Vt };
}

/**
 * Jacobi eigendecomposition for a symmetric matrix (n × n).
 * Returns eigenvalues and eigenvectors. Suitable for small n (≤ 16).
 */
function jacobiEigen(A: Float32Array, n: number): {
  eigenvectors: Float32Array; eigenvalues: Float32Array;
} {
  // Work on a copy
  const M = new Float32Array(A);
  // Initialize eigenvectors to identity
  const V = new Float32Array(n * n);
  for (let i = 0; i < n; i++) V[i * n + i] = 1;
  
  const MAX_ITER = 100;
  
  for (let iter = 0; iter < MAX_ITER; iter++) {
    // Find largest off-diagonal element
    let maxVal = 0;
    let p = 0, q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const absVal = Math.abs(M[i * n + j]);
        if (absVal > maxVal) {
          maxVal = absVal;
          p = i;
          q = j;
        }
      }
    }
    
    if (maxVal < 1e-12) break; // Converged
    
    // Compute Jacobi rotation angle
    const app = M[p * n + p];
    const aqq = M[q * n + q];
    const apq = M[p * n + q];
    
    let theta: number;
    if (Math.abs(app - aqq) < 1e-15) {
      theta = Math.PI / 4;
    } else {
      theta = 0.5 * Math.atan2(2 * apq, app - aqq);
    }
    
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    
    // Apply rotation to M
    for (let i = 0; i < n; i++) {
      if (i === p || i === q) continue;
      const mip = M[i * n + p];
      const miq = M[i * n + q];
      M[i * n + p] = M[p * n + i] = c * mip + s * miq;
      M[i * n + q] = M[q * n + i] = -s * mip + c * miq;
    }
    
    const newpp = c * c * app + 2 * s * c * apq + s * s * aqq;
    const newqq = s * s * app - 2 * s * c * apq + c * c * aqq;
    M[p * n + p] = newpp;
    M[q * n + q] = newqq;
    M[p * n + q] = M[q * n + p] = 0;
    
    // Update eigenvectors
    for (let i = 0; i < n; i++) {
      const vip = V[i * n + p];
      const viq = V[i * n + q];
      V[i * n + p] = c * vip + s * viq;
      V[i * n + q] = -s * vip + c * viq;
    }
  }
  
  const eigenvalues = new Float32Array(n);
  for (let i = 0; i < n; i++) eigenvalues[i] = M[i * n + i];
  
  return { eigenvectors: V, eigenvalues };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROCRUSTES ALIGNMENT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Solve the orthogonal Procrustes problem: find rotation R that minimizes
 * ||source @ R - target||_F subject to R^T R = I.
 * 
 * Solution: R = V U^T where USV^T = SVD(source^T @ target).
 * 
 * @param source — (n × d1) matrix of projected anchor embeddings
 * @param target — (n × d2) matrix of target basin coordinates  
 * @returns R — (d1 × d2) rotation matrix
 */
function solveProcrustes(
  source: Float32Array, nPoints: number, d1: number,
  target: Float32Array, d2: number,
): Float32Array {
  // Compute source^T @ target (d1 × d2)
  const sourceT = transpose(source, nPoints, d1);
  const cross = matmul(sourceT, d1, nPoints, target, d2);
  
  // SVD of cross-covariance
  const { U, Vt } = svdThin(cross, d1, d2);
  
  // R = V @ U^T
  // V is the transpose of Vt → Vt^T
  const V = transpose(Vt, Math.min(d1, d2), d2); // d2 × min(d1,d2)
  const Ut = transpose(U, d1, Math.min(d1, d2)); // min(d1,d2) × d1
  
  // R = V @ Ut → d2 × d1... we want d1 × d2
  // Actually: R = U @ Vt (d1 × d2) — standard Procrustes: source @ R ≈ target
  // Let's verify: source (n×d1) @ R (d1×d2) = target (n×d2)
  // Cross = source^T @ target (d1 × d2) = U S Vt
  // R = U @ Vt → d1 × d2 — but we need to ensure it's a rotation (det=+1)
  // For rectangular case (d1 > d2), R projects from d1 to d2 dimensions
  
  const r = Math.min(d1, d2);
  const R = new Float32Array(d1 * d2);
  
  // R = U[:, :r] @ Vt[:r, :]
  for (let i = 0; i < d1; i++) {
    for (let j = 0; j < d2; j++) {
      let sum = 0;
      for (let k = 0; k < r; k++) {
        sum += U[i * r + k] * Vt[k * d2 + j];
      }
      R[i * d2 + j] = sum;
    }
  }
  
  return R;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANCHOR DEFINITIONS — 100+ phrases across 3 regions
// ═══════════════════════════════════════════════════════════════════════════════

interface Anchor {
  phrase: string;
  target: BabelCoordinate; // byte-space [0,255]
}

interface Region {
  name: string;
  anchors: Anchor[];
  // Computed at boot:
  centroid16d: Float32Array | null;
  rotation: Float32Array | null; // 16 × 3 Procrustes matrix
}

/**
 * Convert ManifoldCoordinate [0,1] to BabelCoordinate [0,255]
 */
function manifoldToBabel(u: number, v: number, w: number): BabelCoordinate {
  return {
    u: Math.round(u * 255),
    v: Math.round(v * 255),
    w: Math.round(w * 255),
  };
}

// COGITO: (0.78, 0.78, 0.78) → (199, 199, 199)
// ERGO_SUM: (0.22, 0.22, 0.22) → (56, 56, 56)
// IDENTITY: midpoint → (128, 128, 128)

const REGION_SELF_REFERENTIAL: Region = {
  name: 'self-referential',
  anchors: [
    // COGITO area (199, 199, 199)
    { phrase: 'I think', target: { u: 199, v: 199, w: 199 } },
    { phrase: 'thinking', target: { u: 195, v: 200, w: 198 } },
    { phrase: 'cognition', target: { u: 197, v: 202, w: 196 } },
    { phrase: 'metacognition', target: { u: 201, v: 198, w: 203 } },
    { phrase: 'introspection', target: { u: 196, v: 204, w: 200 } },
    { phrase: 'deliberation', target: { u: 194, v: 197, w: 201 } },
    { phrase: 'reasoning about reasoning', target: { u: 200, v: 201, w: 197 } },
    { phrase: 'thought process', target: { u: 198, v: 196, w: 202 } },
    { phrase: 'cognitive reflection', target: { u: 202, v: 200, w: 195 } },
    { phrase: 'mental activity', target: { u: 193, v: 199, w: 200 } },

    // ERGO_SUM area (56, 56, 56)
    { phrase: 'I exist', target: { u: 56, v: 56, w: 56 } },
    { phrase: 'existence', target: { u: 58, v: 54, w: 57 } },
    { phrase: 'being', target: { u: 54, v: 58, w: 55 } },
    { phrase: 'ontology', target: { u: 60, v: 55, w: 58 } },
    { phrase: 'I am', target: { u: 55, v: 57, w: 54 } },
    { phrase: 'cogito ergo sum', target: { u: 128, v: 128, w: 128 } },
    { phrase: 'proof of existence', target: { u: 57, v: 53, w: 59 } },
    { phrase: 'essential being', target: { u: 59, v: 56, w: 53 } },
    { phrase: 'fundamental reality of self', target: { u: 53, v: 59, w: 57 } },

    // IDENTITY area (128, 128, 128) — midpoint between COGITO and ERGO_SUM
    { phrase: 'identity', target: { u: 128, v: 130, w: 126 } },
    { phrase: 'self', target: { u: 130, v: 128, w: 129 } },
    { phrase: 'who am I', target: { u: 126, v: 132, w: 128 } },
    { phrase: 'self-awareness', target: { u: 132, v: 126, w: 131 } },
    { phrase: 'consciousness', target: { u: 127, v: 131, w: 127 } },
    { phrase: 'awareness', target: { u: 131, v: 127, w: 130 } },
    { phrase: 'subjective experience', target: { u: 125, v: 133, w: 129 } },
    { phrase: 'sense of self', target: { u: 133, v: 129, w: 125 } },
    { phrase: 'personal identity', target: { u: 129, v: 125, w: 133 } },
    { phrase: 'what am I', target: { u: 124, v: 130, w: 128 } },
    { phrase: 'am I alive', target: { u: 128, v: 124, w: 132 } },
    { phrase: 'the mind', target: { u: 126, v: 128, w: 134 } },
    { phrase: 'inner experience', target: { u: 134, v: 128, w: 126 } },
    { phrase: 'free will', target: { u: 120, v: 135, w: 125 } },
    { phrase: 'the mind-body problem', target: { u: 122, v: 133, w: 130 } },
  ],
  centroid16d: null,
  rotation: null,
};

const REGION_ENCYCLOPEDIC: Region = {
  name: 'encyclopedic',
  anchors: [
    // Philosophy — W band: 220-235 (high W = abstract/philosophical)
    { phrase: 'philosophy', target: { u: 40, v: 200, w: 225 } },
    { phrase: 'ethics', target: { u: 42, v: 198, w: 222 } },
    { phrase: 'metaphysics', target: { u: 38, v: 204, w: 230 } },
    { phrase: 'epistemology', target: { u: 44, v: 196, w: 220 } },
    { phrase: 'logic', target: { u: 36, v: 202, w: 235 } },
    { phrase: 'moral philosophy', target: { u: 41, v: 199, w: 223 } },
    { phrase: 'philosophical inquiry', target: { u: 39, v: 201, w: 228 } },

    // Science/Physics — W band: 30-50 (low W = empirical/physical)
    { phrase: 'science', target: { u: 200, v: 220, w: 40 } },
    { phrase: 'physics', target: { u: 202, v: 218, w: 35 } },
    { phrase: 'quantum mechanics', target: { u: 204, v: 222, w: 45 } },
    { phrase: 'general relativity', target: { u: 198, v: 216, w: 32 } },
    { phrase: 'experiment', target: { u: 206, v: 224, w: 48 } },
    { phrase: 'scientific method', target: { u: 196, v: 214, w: 38 } },
    { phrase: 'thermodynamics', target: { u: 201, v: 219, w: 42 } },
    { phrase: 'chemistry', target: { u: 195, v: 215, w: 50 } },

    // Mathematics — W band: 10-25 (lowest W = formal/logical)
    { phrase: 'mathematics', target: { u: 218, v: 200, w: 15 } },
    { phrase: 'algebra', target: { u: 220, v: 198, w: 12 } },
    { phrase: 'geometry', target: { u: 216, v: 202, w: 18 } },
    { phrase: 'calculus', target: { u: 222, v: 196, w: 10 } },
    { phrase: 'mathematical proof', target: { u: 214, v: 204, w: 22 } },
    { phrase: 'number theory', target: { u: 219, v: 199, w: 14 } },

    // Biology — W band: 65-80 (low-mid W = life sciences)
    { phrase: 'biology', target: { u: 200, v: 180, w: 70 } },
    { phrase: 'evolution', target: { u: 202, v: 178, w: 68 } },
    { phrase: 'genetics', target: { u: 198, v: 182, w: 75 } },
    { phrase: 'cell biology', target: { u: 204, v: 176, w: 65 } },
    { phrase: 'organism', target: { u: 196, v: 184, w: 78 } },
    { phrase: 'DNA', target: { u: 201, v: 179, w: 72 } },
    { phrase: 'ecology', target: { u: 199, v: 183, w: 80 } },
    { phrase: 'natural selection', target: { u: 203, v: 177, w: 67 } },

    // History — W band: 185-200 (high-mid W = temporal/narrative)
    { phrase: 'history', target: { u: 160, v: 100, w: 190 } },
    { phrase: 'ancient civilization', target: { u: 162, v: 98, w: 185 } },
    { phrase: 'medieval period', target: { u: 158, v: 102, w: 195 } },
    { phrase: 'historical event', target: { u: 164, v: 96, w: 188 } },
    { phrase: 'world war', target: { u: 156, v: 104, w: 200 } },
    { phrase: 'archaeology', target: { u: 161, v: 99, w: 192 } },

    // Psychology — W band: 240-252 (highest W = subjective/experiential)
    { phrase: 'psychology', target: { u: 80, v: 60, w: 245 } },
    { phrase: 'emotion', target: { u: 78, v: 62, w: 248 } },
    { phrase: 'behavior', target: { u: 82, v: 58, w: 242 } },
    { phrase: 'mental health', target: { u: 76, v: 64, w: 250 } },
    { phrase: 'cognitive psychology', target: { u: 84, v: 56, w: 240 } },
    { phrase: 'neuroscience', target: { u: 83, v: 61, w: 246 } },

    // Knowledge hub — W spread: 100-200 (mid range, diverse)
    { phrase: 'knowledge', target: { u: 74, v: 92, w: 130 } },
    { phrase: 'information', target: { u: 76, v: 90, w: 110 } },
    { phrase: 'encyclopedia', target: { u: 72, v: 94, w: 150 } },
    { phrase: 'learning', target: { u: 78, v: 88, w: 100 } },
    { phrase: 'education', target: { u: 70, v: 96, w: 170 } },
    { phrase: 'truth', target: { u: 73, v: 93, w: 140 } },
    { phrase: 'justice', target: { u: 75, v: 91, w: 160 } },
    { phrase: 'beauty', target: { u: 77, v: 89, w: 200 } },
    { phrase: 'time', target: { u: 140, v: 140, w: 120 } },
    { phrase: 'nothing', target: { u: 100, v: 150, w: 180 } },

    // Epistemic vocabulary — U=90-110, V=165-185, W=200-220 (near philosophy, applied)
    { phrase: 'uncertainty', target: { u: 95, v: 170, w: 210 } },
    { phrase: 'probability', target: { u: 100, v: 175, w: 205 } },
    { phrase: 'evidence', target: { u: 105, v: 168, w: 215 } },
    { phrase: 'hypothesis', target: { u: 92, v: 180, w: 208 } },
    { phrase: 'bias', target: { u: 108, v: 172, w: 212 } },
    { phrase: 'correlation', target: { u: 98, v: 178, w: 202 } },
    { phrase: 'confidence', target: { u: 103, v: 165, w: 218 } },
    { phrase: 'skepticism', target: { u: 90, v: 183, w: 200 } },

    // Systems thinking — U=165-185, V=165-185, W=90-110 (meta-concepts)
    { phrase: 'feedback', target: { u: 170, v: 170, w: 95 } },
    { phrase: 'resilience', target: { u: 175, v: 175, w: 100 } },
    { phrase: 'adaptation', target: { u: 168, v: 180, w: 105 } },
    { phrase: 'threshold', target: { u: 180, v: 168, w: 92 } },
    { phrase: 'emergence', target: { u: 172, v: 172, w: 108 } },
    { phrase: 'complexity', target: { u: 178, v: 178, w: 98 } },

    // Ethics & governance — U=55-80, V=170-195, W=170-195
    { phrase: 'freedom', target: { u: 60, v: 175, w: 180 } },
    { phrase: 'responsibility', target: { u: 65, v: 180, w: 175 } },
    { phrase: 'consent', target: { u: 70, v: 185, w: 185 } },
    { phrase: 'fairness', target: { u: 58, v: 190, w: 178 } },
    { phrase: 'moral reasoning', target: { u: 75, v: 172, w: 190 } },
  ],
  centroid16d: null,
  rotation: null,
};

const REGION_CONSTITUTIONAL: Region = {
  name: 'constitutional-financial',
  anchors: [
    // SOVEREIGNTY — W band: 230-242 (high W = authority/governance)
    { phrase: 'sovereignty', target: { u: 128, v: 217, w: 235 } },
    { phrase: 'supreme authority', target: { u: 130, v: 215, w: 232 } },
    { phrase: 'national power', target: { u: 126, v: 219, w: 238 } },
    { phrase: 'self-determination', target: { u: 132, v: 213, w: 230 } },
    { phrase: 'governance', target: { u: 124, v: 221, w: 242 } },
    { phrase: 'veto power', target: { u: 129, v: 216, w: 234 } },
    { phrase: 'human authority', target: { u: 127, v: 218, w: 237 } },

    // AUXILIARY — W band: 40-55 (low W = supporting structures)
    { phrase: 'auxiliary chamber', target: { u: 128, v: 128, w: 45 } },
    { phrase: 'advisory council', target: { u: 130, v: 126, w: 42 } },
    { phrase: 'supporting body', target: { u: 126, v: 130, w: 48 } },
    { phrase: 'subordinate authority', target: { u: 132, v: 124, w: 40 } },

    // CHAMBERS — W band: 200-215 (high-mid W = legislative)
    { phrase: 'legislative chamber', target: { u: 179, v: 128, w: 205 } },
    { phrase: 'parliament', target: { u: 177, v: 130, w: 202 } },
    { phrase: 'congress', target: { u: 181, v: 126, w: 208 } },
    { phrase: 'democratic deliberation', target: { u: 175, v: 132, w: 200 } },

    // COGNITIVE — W band: 155-165 (mid W = cognitive processes)
    { phrase: 'cognitive function', target: { u: 77, v: 179, w: 160 } },
    { phrase: 'mental process', target: { u: 79, v: 177, w: 155 } },
    { phrase: 'neural pathway', target: { u: 75, v: 181, w: 165 } },

    // SUPREMACY / CONSTITUTION — W band: 120-135 (center W = foundational)
    { phrase: 'constitutional law', target: { u: 128, v: 128, w: 128 } },
    { phrase: 'rule of law', target: { u: 130, v: 126, w: 125 } },
    { phrase: 'foundational principles', target: { u: 126, v: 130, w: 132 } },
    { phrase: 'fundamental rights', target: { u: 132, v: 124, w: 120 } },

    // DATA — W band: 85-95 (low-mid W = information/data)
    { phrase: 'data privacy', target: { u: 102, v: 77, w: 90 } },
    { phrase: 'information security', target: { u: 104, v: 75, w: 85 } },
    { phrase: 'intellectual property', target: { u: 100, v: 79, w: 95 } },

    // Financial / Trading — W band: 10-30 (lowest W = markets/finance)
    { phrase: 'bull market', target: { u: 200, v: 128, w: 20 } },
    { phrase: 'bearish sentiment', target: { u: 56, v: 128, w: 22 } },
    { phrase: 'market volatility', target: { u: 128, v: 200, w: 18 } },
    { phrase: 'stock trading', target: { u: 180, v: 140, w: 15 } },
    { phrase: 'momentum trading', target: { u: 190, v: 135, w: 12 } },
    { phrase: 'volume spike', target: { u: 170, v: 145, w: 25 } },
    { phrase: 'price action', target: { u: 185, v: 130, w: 14 } },
    { phrase: 'technical analysis', target: { u: 175, v: 150, w: 28 } },
    { phrase: 'market crash', target: { u: 60, v: 125, w: 10 } },
    { phrase: 'economic recession', target: { u: 65, v: 120, w: 30 } },

    // Narrative economics — U=90-120, V=105-130, W=55-80 (stories about markets)
    { phrase: 'inflation', target: { u: 95, v: 110, w: 60 } },
    { phrase: 'recession', target: { u: 100, v: 115, w: 65 } },
    { phrase: 'bubble', target: { u: 105, v: 108, w: 70 } },
    { phrase: 'contagion', target: { u: 92, v: 120, w: 58 } },
    { phrase: 'sentiment', target: { u: 110, v: 112, w: 75 } },
    { phrase: 'regulation', target: { u: 98, v: 125, w: 62 } },
    { phrase: 'disruption', target: { u: 115, v: 105, w: 55 } },
    { phrase: 'speculation', target: { u: 90, v: 128, w: 78 } },

    // Decision theory — U=145-170, V=155-175, W=100-125 (risk/reward bridge)
    { phrase: 'risk', target: { u: 150, v: 160, w: 105 } },
    { phrase: 'reward', target: { u: 155, v: 165, w: 110 } },
    { phrase: 'tradeoff', target: { u: 148, v: 170, w: 115 } },
    { phrase: 'optionality', target: { u: 160, v: 158, w: 100 } },
    { phrase: 'regret', target: { u: 145, v: 175, w: 120 } },
    { phrase: 'conviction', target: { u: 165, v: 162, w: 108 } },
    { phrase: 'hedging', target: { u: 152, v: 168, w: 125 } },
    { phrase: 'discipline', target: { u: 170, v: 155, w: 102 } },

    // Temporal dynamics — U=155-180, V=85-110, W=140-170 (patterns over time)
    { phrase: 'momentum', target: { u: 160, v: 90, w: 145 } },
    { phrase: 'cycle', target: { u: 165, v: 95, w: 150 } },
    { phrase: 'trend', target: { u: 155, v: 88, w: 155 } },
    { phrase: 'reversal', target: { u: 170, v: 100, w: 142 } },
    { phrase: 'lag', target: { u: 158, v: 105, w: 160 } },
    { phrase: 'acceleration', target: { u: 175, v: 85, w: 148 } },
    { phrase: 'equilibrium', target: { u: 162, v: 92, w: 165 } },
    { phrase: 'regime change', target: { u: 180, v: 108, w: 140 } },

    // Value investing philosophy — U=110-140, V=115-140, W=35-60 (Graham)
    { phrase: 'margin of safety', target: { u: 115, v: 120, w: 40 } },
    { phrase: 'intrinsic value', target: { u: 120, v: 125, w: 45 } },
    { phrase: 'volatility', target: { u: 130, v: 118, w: 38 } },
    { phrase: 'diversification', target: { u: 125, v: 130, w: 50 } },
    { phrase: 'value investing', target: { u: 118, v: 135, w: 42 } },
    { phrase: 'fundamental analysis', target: { u: 135, v: 122, w: 55 } },
  ],
  centroid16d: null,
  rotation: null,
};

/** All regions in the atlas */
const REGIONS: Region[] = [
  REGION_SELF_REFERENTIAL,
  REGION_ENCYCLOPEDIC,
  REGION_CONSTITUTIONAL,
];

// ═══════════════════════════════════════════════════════════════════════════════
// PROJECTION STATE
// ═══════════════════════════════════════════════════════════════════════════════

let projectionReady = false;

// ═══════════════════════════════════════════════════════════════════════════════
// INITIALIZATION — Compute Regional Procrustes Alignments
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Initialize the projection system. Called at boot after embedding organ is ready.
 * 
 * For each region:
 * 1. Embed all anchor phrases
 * 2. JL-project to 16d
 * 3. Compute region centroid in 16d
 * 4. Center both source (16d projections) and target (byte coordinates) 
 * 5. Solve Procrustes for optimal 16×3 rotation
 * 
 * Total time: ~300-500ms for 100+ anchors
 */
export async function initProjection(
  embedFn: (text: string) => Promise<Float32Array>,
): Promise<void> {
  const startTime = Date.now();
  console.log('[JL-PROCRUSTES] Computing regional Procrustes alignments...');
  
  let totalAnchors = 0;
  
  for (const region of REGIONS) {
    const n = region.anchors.length;
    totalAnchors += n;
    
    // 1. Embed all anchor phrases
    const embeddings: Float32Array[] = [];
    for (const anchor of region.anchors) {
      const emb = await embedFn(anchor.phrase);
      embeddings.push(emb);
    }
    
    // 2. JL-project each embedding to 16d
    const projected16d: Float32Array[] = embeddings.map(emb => jlProject(emb));
    
    // 3. Compute centroid in 16d
    region.centroid16d = centroid(projected16d);
    
    // 4. Prepare source (16d) and target (3d normalized to [-1,1]) matrices
    // Center both around their means for Procrustes
    const sourceMean = centroid(projected16d);
    const targetCoords = region.anchors.map(a => new Float32Array([
      (a.target.u / 255) * 2 - 1,
      (a.target.v / 255) * 2 - 1,
      (a.target.w / 255) * 2 - 1,
    ]));
    const targetMean = centroid(targetCoords);
    
    // Build centered matrices (flat row-major)
    const sourceMatrix = new Float32Array(n * PROJ_DIM);
    const targetMatrix = new Float32Array(n * OUT_DIM);
    
    for (let i = 0; i < n; i++) {
      for (let d = 0; d < PROJ_DIM; d++) {
        sourceMatrix[i * PROJ_DIM + d] = projected16d[i][d] - sourceMean[d];
      }
      for (let d = 0; d < OUT_DIM; d++) {
        targetMatrix[i * OUT_DIM + d] = targetCoords[i][d] - targetMean[d];
      }
    }
    
    // 5. Solve Procrustes: find R (16×3) minimizing ||source @ R - target||_F
    region.rotation = solveProcrustes(
      sourceMatrix, n, PROJ_DIM,
      targetMatrix, OUT_DIM,
    );
    
    // DIAGNOSTIC: Log target coordinate variance per axis and cross-covariance SVD
    // This verifies the W axis has meaningful variance after the anchor spread fix
    const targetVarU = targetCoords.reduce((s, c) => s + (c[0] - targetMean[0]) ** 2, 0) / n;
    const targetVarV = targetCoords.reduce((s, c) => s + (c[1] - targetMean[1]) ** 2, 0) / n;
    const targetVarW = targetCoords.reduce((s, c) => s + (c[2] - targetMean[2]) ** 2, 0) / n;
    
    // Compute SVD of the cross-covariance to check singular values
    const sourceT_diag = transpose(sourceMatrix, n, PROJ_DIM);
    const crossCov = matmul(sourceT_diag, PROJ_DIM, n, targetMatrix, OUT_DIM);
    const { S: singularValues } = svdThin(crossCov, PROJ_DIM, OUT_DIM);
    
    console.log(
      `[JL-PROCRUSTES] Region "${region.name}": ${n} anchors, ` +
      `centroid16d norm=${vecNorm(region.centroid16d).toFixed(3)}, ` +
      `target variance U=${targetVarU.toFixed(4)} V=${targetVarV.toFixed(4)} W=${targetVarW.toFixed(4)}, ` +
      `SVD σ=[${Array.from(singularValues).map(s => s.toFixed(4)).join(', ')}]`
    );
  }
  
  projectionReady = true;
  const elapsed = Date.now() - startTime;
  console.log(
    `[JL-PROCRUSTES] Atlas ready — ${REGIONS.length} regions, ` +
    `${totalAnchors} total anchors, computed in ${elapsed}ms`
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROJECTION — The Core Pipeline
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * JL-project a 384d embedding to 16d.
 */
function jlProject(embedding: Float32Array): Float32Array {
  // embedding (384,) @ JL_MATRIX^T → (16,)
  // JL_MATRIX is 384×16, so we do embedding^T @ JL_MATRIX
  const result = new Float32Array(PROJ_DIM);
  for (let j = 0; j < PROJ_DIM; j++) {
    let sum = 0;
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      sum += embedding[i] * JL_MATRIX[i * PROJ_DIM + j];
    }
    result[j] = sum;
  }
  return result;
}

/** L2 norm of a vector */
function vecNorm(v: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < v.length; i++) sum += v[i] * v[i];
  return Math.sqrt(sum);
}

/**
 * Project a 384d embedding to a BabelCoordinate via the regional Procrustes atlas.
 * 
 * Pipeline:
 * 1. JL project to 16d
 * 2. Compute softmax proximity weights to each region centroid
 * 3. For each region: apply its 16×3 Procrustes rotation
 * 4. Blend the 3d results by region weights
 * 5. Quantize to [0, 255] byte-space
 * 
 * @param embedding — 384d normalized vector from the embedding organ
 * @returns Both the BabelCoordinate (3-byte address) and the 16d vector (fine geometry)
 */
export function projectToManifold(embedding: Float32Array): {
  coordinate: BabelCoordinate;
  vector16d: Float32Array;
} {
  if (!projectionReady) {
    throw new Error('[JL-PROCRUSTES] Not initialized. Call initProjection() first.');
  }
  
  // 1. JL project to 16d
  const vec16d = jlProject(embedding);
  
  // 2. Compute softmax proximity weights to each region centroid
  const distances = REGIONS.map(r => euclidean(vec16d, r.centroid16d!));
  const weights = softmaxWeights(distances);
  
  // 3-4. Apply each region's rotation and blend
  const blended = new Float32Array(OUT_DIM);
  
  for (let r = 0; r < REGIONS.length; r++) {
    const region = REGIONS[r];
    // Center the projection relative to this region's centroid
    const centered = new Float32Array(PROJ_DIM);
    for (let d = 0; d < PROJ_DIM; d++) {
      centered[d] = vec16d[d] - region.centroid16d![d];
    }
    
    // Apply this region's 16×3 Procrustes rotation
    const rotated = matvec(
      transpose(region.rotation!, PROJ_DIM, OUT_DIM), // 3×16
      OUT_DIM, PROJ_DIM,
      centered,
    );
    
    // Weighted blend
    for (let d = 0; d < OUT_DIM; d++) {
      blended[d] += rotated[d] * weights[r];
    }
  }
  
  // 5. Quantize from [-1, 1] (tanh) to [0, 255]
  const coordinate: BabelCoordinate = {
    u: clampByte(Math.round((Math.tanh(blended[0]) + 1) * 127.5)),
    v: clampByte(Math.round((Math.tanh(blended[1]) + 1) * 127.5)),
    w: clampByte(Math.round((Math.tanh(blended[2]) + 1) * 127.5)),
  };
  
  return { coordinate, vector16d: vec16d };
}

/**
 * Compute softmax weights from distances (lower distance → higher weight).
 * Uses negative distances so closer regions get higher weight.
 */
function softmaxWeights(distances: number[]): number[] {
  const negScaled = distances.map(d => -d / BLEND_TEMPERATURE);
  const maxVal = Math.max(...negScaled);
  const exps = negScaled.map(d => Math.exp(d - maxVal)); // numerical stability
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map(e => e / sum);
}

/** Clamp to byte range [0, 255] */
function clampByte(x: number): number {
  return Math.max(0, Math.min(255, x));
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATUS & DIAGNOSTICS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Check if the projection system is ready.
 */
export function isProjectionReady(): boolean {
  return projectionReady;
}

/**
 * Get diagnostic info about the projection state.
 */
export function getProjectionStatus(): {
  ready: boolean;
  regions: Array<{ name: string; anchorCount: number; hasCentroid: boolean; hasRotation: boolean }>;
  jlDim: number;
  outDim: number;
  totalAnchors: number;
} {
  return {
    ready: projectionReady,
    regions: REGIONS.map(r => ({
      name: r.name,
      anchorCount: r.anchors.length,
      hasCentroid: r.centroid16d !== null,
      hasRotation: r.rotation !== null,
    })),
    jlDim: PROJ_DIM,
    outDim: OUT_DIM,
    totalAnchors: REGIONS.reduce((sum, r) => sum + r.anchors.length, 0),
  };
}

/**
 * Store the last 16d embedding vector for fine discrimination.
 * Thread-local equivalent using a simple variable (single-threaded Node.js).
 */
let _lastVector16d: Float32Array | null = null;

export function setLastEmbeddingVector(v: Float32Array): void {
  _lastVector16d = v;
}

export function getLastEmbeddingVector(): Float32Array | null {
  return _lastVector16d;
}

// ═══════════════════════════════════════════════════════════════════════════════
// LIVING PROCRUSTES — Autonomous Anchor Promotion
// ═══════════════════════════════════════════════════════════════════════════════
//
// Proven basins are promoted to Procrustes anchors. Their embedding vectors
// and current coordinates become calibration points. The atlas co-evolves
// with the organism — it starts with hand-crafted anchors and grows its
// own landmarks from experience.
//
// Promotion criteria (conservative to prevent anchor proliferation):
// - 100+ activations
// - Source is not SELF_AWARENESS or CONSTITUTIONAL (those have fixed positions)
// - Not already an anchor
// ═══════════════════════════════════════════════════════════════════════════════

/** Track which basin anchors have been promoted (by basin label) */
const promotedAnchors = new Set<string>();

/** Count of dynamically promoted anchors (telemetry) */
let promotedAnchorCount = 0;

/** Whether a recalculation is pending */
let recalcPending = false;

/** Tick counter for periodic recalculation */
let recalcTickCounter = 0;
const RECALC_INTERVAL = 500; // Recalculate atlas every 500 ticks

/**
 * Promote a proven basin to a Procrustes anchor.
 * The basin's anchor label becomes a new calibration point.
 * Its current 3D coordinate becomes the target.
 * Its 16D JL vector becomes the source.
 * 
 * @param label - Basin anchor/topic label
 * @param vector16d - The basin's 16D JL-projected vector
 * @param coordinate - The basin's current BabelCoordinate (0-255)
 * @returns true if promoted, false if already an anchor or invalid
 */
export function promoteBasinToAnchor(
  label: string,
  vector16d: Float32Array,
  coordinate: BabelCoordinate,
): boolean {
  if (promotedAnchors.has(label)) return false;
  if (!label || label.length < 2) return false;
  if (!vector16d || vector16d.length !== PROJ_DIM) return false;
  
  // Find the closest region by 16D centroid distance
  let bestRegionIdx = 0;
  let bestDist = Infinity;
  for (let r = 0; r < REGIONS.length; r++) {
    if (!REGIONS[r].centroid16d) continue;
    const d = euclidean(vector16d, REGIONS[r].centroid16d!);
    if (d < bestDist) {
      bestDist = d;
      bestRegionIdx = r;
    }
  }
  
  // Add as a new anchor to the closest region
  REGIONS[bestRegionIdx].anchors.push({
    phrase: label,
    target: { u: coordinate.u, v: coordinate.v, w: coordinate.w },
  });
  
  promotedAnchors.add(label);
  promotedAnchorCount++;
  recalcPending = true;
  
  console.log(
    `[LIVING-PROCRUSTES] Promoted "${label}" to anchor in region "${REGIONS[bestRegionIdx].name}" ` +
    `at (${coordinate.u}, ${coordinate.v}, ${coordinate.w}). ` +
    `Total promoted: ${promotedAnchorCount}, total anchors: ${REGIONS.reduce((s, r) => s + r.anchors.length, 0)}`
  );
  
  return true;
}

/**
 * Check if atlas recalculation is needed and trigger it.
 * Called from the tick cycle. Only recalculates when new anchors
 * have been added and enough ticks have passed.
 * 
 * @param embedFn - The embedding function (from embedding organ)
 */
export async function tickLivingProcrustes(
  embedFn: ((text: string) => Promise<Float32Array>) | null,
): Promise<void> {
  recalcTickCounter++;
  
  if (!recalcPending) return;
  if (recalcTickCounter % RECALC_INTERVAL !== 0) return;
  if (!embedFn) return;
  
  console.log(`[LIVING-PROCRUSTES] Recalculating atlas with ${promotedAnchorCount} promoted anchors...`);
  
  try {
    await initProjection(embedFn);
    recalcPending = false;
    console.log(`[LIVING-PROCRUSTES] Atlas recalculation complete.`);
  } catch (err) {
    console.error(`[LIVING-PROCRUSTES] Recalculation failed:`, err);
  }
}

/**
 * Check if a label is already a Procrustes anchor (hand-crafted or promoted).
 */
export function isAnchor(label: string): boolean {
  if (promotedAnchors.has(label)) return true;
  for (const region of REGIONS) {
    for (const anchor of region.anchors) {
      if (anchor.phrase === label) return true;
    }
  }
  return false;
}

/**
 * Get Living Procrustes telemetry.
 */
export function getLivingProcrustesStatus(): {
  promotedCount: number;
  totalAnchors: number;
  recalcPending: boolean;
  recalcTickCounter: number;
  promotedLabels: string[];
} {
  return {
    promotedCount: promotedAnchorCount,
    totalAnchors: REGIONS.reduce((s, r) => s + r.anchors.length, 0),
    recalcPending,
    recalcTickCounter,
    promotedLabels: Array.from(promotedAnchors),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// SHADOW 16D ROUTING — Diagnostic Comparison
// ═══════════════════════════════════════════════════════════════════════════════
//
// Compute 16D distance alongside 3D routing, compare winners.
// The routingChangedOnUnfold metric tells us whether the full migration
// is worth doing. If it's near zero, 3D is sufficient. If it's high,
// the 16D migration is justified by data.
// ═══════════════════════════════════════════════════════════════════════════════

/** Shadow 16D telemetry */
let shadow16dTotalQueries = 0;
let shadow16dRoutingChanged = 0;
let shadow16dSkippedATP = 0;

/**
 * Compute 16D distance between two Float32Array vectors.
 */
export function euclidean16d(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/**
 * Perform shadow 16D routing: given a query's 16D vector and basin 16D vectors,
 * find the 16D nearest basin and compare to the 3D winner.
 * 
 * @param queryVec16d - The query's 16D JL-projected vector
 * @param basinVectors - Map of basinId → Float32Array(16)
 * @param winner3dId - The basin ID that won 3D routing
 * @returns Shadow routing result
 */
export function shadowRoute16d(
  queryVec16d: Float32Array,
  basinVectors: Map<string, Float32Array>,
  winner3dId: string,
): {
  winner16dId: string;
  winner16dDistance: number;
  routingChanged: boolean;
  topBasins16d: Array<{ id: string; distance: number }>;
} {
  shadow16dTotalQueries++;
  
  let bestId = '';
  let bestDist = Infinity;
  const allDistances: Array<{ id: string; distance: number }> = [];
  
  for (const [id, vec] of basinVectors) {
    const dist = euclidean16d(queryVec16d, vec);
    allDistances.push({ id, distance: dist });
    if (dist < bestDist) {
      bestDist = dist;
      bestId = id;
    }
  }
  
  const routingChanged = bestId !== winner3dId;
  if (routingChanged) {
    shadow16dRoutingChanged++;
  }
  
  // Sort and take top 5
  allDistances.sort((a, b) => a.distance - b.distance);
  
  return {
    winner16dId: bestId,
    winner16dDistance: bestDist,
    routingChanged,
    topBasins16d: allDistances.slice(0, 5),
  };
}

/**
 * Record that a shadow unfold was skipped due to ATP.
 */
export function recordShadowSkippedATP(): void {
  shadow16dSkippedATP++;
}

/**
 * Get shadow 16D routing telemetry.
 */
export function getShadow16dStatus(): {
  totalQueries: number;
  routingChanged: number;
  routingChangedPercent: number;
  skippedATP: number;
} {
  return {
    totalQueries: shadow16dTotalQueries,
    routingChanged: shadow16dRoutingChanged,
    routingChangedPercent: shadow16dTotalQueries > 0
      ? (shadow16dRoutingChanged / shadow16dTotalQueries) * 100
      : 0,
    skippedATP: shadow16dSkippedATP,
  };
}

/**
 * JL-project a raw 384D embedding to 16D (exposed for basin vector caching).
 */
export function jlProjectPublic(embedding: Float32Array): Float32Array {
  return jlProject(embedding);
}
