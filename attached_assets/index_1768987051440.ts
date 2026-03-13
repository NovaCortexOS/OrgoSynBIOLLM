/**
 * BIOLLM QUANTUM GEOMETRIC LAYER
 * 
 * This module adds quantum geometric effects to the Einstein geodesic system:
 * 
 * Classical Layer (Einstein):
 *   Letters → Mass → Density → Metric → Christoffel → Geodesic Motion
 * 
 * Quantum Layer (This module):
 *   Letters → Spin → Wavefunction → QGT → Berry Curvature → Anomalous Velocity
 *                                                         ↓
 *                                          Experience Registry → Phase Accumulation
 * 
 * The key insight from condensed matter physics:
 *   Berry curvature produces path-dependent motion.
 *   The same query at the same coordinate will NOT produce the same result
 *   because spin states have evolved through geometric phase accumulation.
 * 
 * This is "experience" in the physical sense — not memory of content,
 * but accumulated curvature from prior trajectories.
 * 
 * Components:
 * - quantum-types: Phase, SpinState, QGT, BerryCurvature, OAM
 * - letter-quantum: Spin assignments for each symbol
 * - semantic-wavefunction: Local basis states around Adam
 * - quantum-geometry-field: QGT, Berry curvature, OAM computation
 * - experience-registry: Spin/phase evolution tracking
 * - quantum-einstein-engine: Integration with classical geodesics
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

// =============================================================================
// QUANTUM TYPES
// =============================================================================

export type {
  Phase,
  SpinMagnitude,
  SpinState,
  QuantumGeometricTensor,
  BerryCurvature,
  OrbitalAngularMomentum,
  ExperienceEvent,
  SpinUpdate,
  CompositionalLevel,
  KondoPhase,
  HybridizationState,
} from './quantum-types';

export {
  createPhase,
  createSpinMagnitude,
  addPhases,
  subtractPhases,
  createSpinState,
  zeroSpin,
  spinHalf,
  spinOne,
  zeroQGT,
  createBerryCurvature,
  zeroCurvature,
  createOAM,
  zeroOAM,
  COMPOSITIONAL_SPIN,
  determineKondoPhase,
  extractBerryCurvatureFromQGT,
  precessSpin,
  combineSpins,
} from './quantum-types';

// =============================================================================
// LETTER QUANTUM
// =============================================================================

export type {
  LetterQuantumParams,
  LetterCategory,
  CodonQuantumParams,
} from './letter-quantum';

export {
  LETTER_QUANTUM,
  getLetterQuantum,
  getLetterQuantumOrDefault,
  getLetterSpin,
  computeStringSpin,
  getCompositionalLevel,
  computeEffectiveSpinMagnitude,
  getCodonQuantum,
  canHybridize,
  hybridizationStrength,
} from './letter-quantum';

// =============================================================================
// SEMANTIC WAVEFUNCTION
// =============================================================================

export type {
  LocalBasisState,
  WavefunctionSnapshot,
  WavefunctionConfig,
} from './semantic-wavefunction';

export {
  DEFAULT_WAVEFUNCTION_CONFIG,
  WavefunctionBuilder,
  createWavefunctionBuilder,
  getDominantState,
  filterByLevel,
  wavefunctionOverlap,
} from './semantic-wavefunction';

// =============================================================================
// QUANTUM GEOMETRY FIELD
// =============================================================================

export type {
  QuantumGeometryConfig,
} from './quantum-geometry-field';

export {
  DEFAULT_QUANTUM_GEOMETRY_CONFIG,
  QuantumGeometryField,
  createQuantumGeometryField,
} from './quantum-geometry-field';

// =============================================================================
// EXPERIENCE REGISTRY
// =============================================================================

export type {
  ExperienceRegistryConfig,
  ExperienceStatistics,
  ExperienceRegistryState,
} from './experience-registry';

export {
  DEFAULT_EXPERIENCE_CONFIG,
  ExperienceRegistry,
  createExperienceRegistry,
} from './experience-registry';

// =============================================================================
// QUANTUM EINSTEIN ENGINE
// =============================================================================

export type {
  QuantumEinsteinConfig,
  QuantumGeodesicStepResult,
  QuantumTelemetry,
  QuantumOnlyTelemetry,
} from './quantum-einstein-engine';

export {
  DEFAULT_QUANTUM_EINSTEIN_CONFIG,
  QuantumEinsteinEngine,
  createQuantumEinsteinEngine,
} from './quantum-einstein-engine';
