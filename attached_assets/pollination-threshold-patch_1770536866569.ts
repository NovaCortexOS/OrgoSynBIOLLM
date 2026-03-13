/**
 * POLLINATION ENGINE THRESHOLD ADJUSTMENT
 * 
 * Apply to: server/biollm/organism/basin/pollination-engine.ts
 * 
 * Lower the co-activation threshold from 50 to 10 for faster development feedback.
 * After 10 co-activations of the same basin pair, a child basin spawns.
 * 
 * FIND this block (~line 58):
 * 
 * const DEFAULT_CONFIG: PollinationConfig = {
 *   coActivationThreshold: 50,
 *   maxHierarchyLevel: 5,
 *   pollinationCooldown: 5000,
 *   minParentDepth: 0.1,
 *   enableAutoPollinaion: true,
 * };
 * 
 * REPLACE with:
 */

const DEFAULT_CONFIG: PollinationConfig = {
  coActivationThreshold: 10,  // Was 50, lowered for faster development feedback
  maxHierarchyLevel: 5,       // Maximum L5 basins (d=2^5 = 32 primitives composable)
  pollinationCooldown: 5000,  // 5s cooldown between pollinations of same pair
  minParentDepth: 0.1,        // Minimum basin depth to be eligible for pollination
  enableAutoPollinaion: true, // Auto-spawn when threshold reached
};

/**
 * WHY d=2 (binary tree) WORKS (per Poggio et al.):
 * 
 * Shallow network complexity: N_s = O(ε^(-n/m))
 * Deep compositional:          N_d = O((n-1)ε^(-2/m))
 * 
 * For n=100 inputs with m=2 smoothness and ε=0.1 accuracy:
 * - Shallow needs: 10^50 parameters
 * - Deep needs:    ~100 parameters
 * 
 * The binary tree structure (d=2 fan-in at each node) is the key:
 * - Each constituent function h: R² → R is "local" (2 inputs)
 * - Composition builds complex functions from simple ones
 * - f(x₁...x₈) = h₃(h₂₁(h₁₁(x₁,x₂), h₁₂(x₃,x₄)), h₂₂(h₁₃(x₅,x₆), h₁₄(x₇,x₈)))
 * 
 * BioLLM's pollination creates this structure automatically:
 * - L1: Primitive basins (COGITO_ROOT, IDENTITY_BASIN, ERGO_SUM_ROOT)
 * - L2: First-order compositions (COGITO×IDENTITY at midpoint)
 * - L3+: Higher-order compositions
 * 
 * Child basins inherit parent pathways → compositional function structure
 */
