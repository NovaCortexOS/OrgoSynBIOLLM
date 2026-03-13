/**
 * BIOLLM Memory Condensation System v2
 * 
 * "Learning = Writing Curvature"
 * "Memories are zipped, not decayed"
 * 
 * ENHANCEMENTS:
 * 1. σ (width) in SIP identity hash
 * 2. Depth decay λ (forgetting ≠ deletion)
 * 3. MCR-1 test instrumented
 * 4. Convergence logging
 */

export * from './types';
export * from './serial-generator';
export { 
  atpStore, 
  calculateDecayedDepth, 
  getDecayRatio, 
  decayAdjustedRetrievalCost 
} from './atp-store';
export { coldArchive } from './cold-archive';
export {
  writeToManifold,
  condenseMemory,
  retrieveMemory,
  retrieveNearCoordinate,
  getActiveBasins,
  getActiveBasinById,
  getMemoryStats,
} from './condensation-protocol';
export {
  runMCR1Test,
  runMCR1WithActiveBasins,
  simulateNavigation,
} from './mcr1-test';
