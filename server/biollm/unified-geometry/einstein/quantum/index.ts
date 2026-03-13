/**
 * BIOLLM QUANTUM GEOMETRIC LAYER
 * 
 * Classical Layer (Einstein):
 *   Letters → Mass → Density → Metric → Christoffel → Geodesic Motion
 * 
 * Quantum Layer (This module):
 *   Letters → Spin → Wavefunction → QGT → Berry Curvature → Anomalous Velocity
 *                                                         ↓
 *                                          Experience Registry → Phase Accumulation
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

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

export type {
  QuantumGeometryConfig,
} from './quantum-geometry-field';

export {
  DEFAULT_QUANTUM_GEOMETRY_CONFIG,
  QuantumGeometryField,
  createQuantumGeometryField,
} from './quantum-geometry-field';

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
