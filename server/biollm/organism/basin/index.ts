/**
 * Basin Module — Neural Basin Formation, Persistence, Backpropagation, and Pollination
 */

export type { NeuralBasin, BasinSeed, SemanticRegion } from './neural-basin';

export {
  BasinFormationEngine,
  getGlobalBasinEngine,
  classifyRegion,
  computeStability,
  computeBasinCurvature,
} from './neural-basin';

export {
  saveBasinState,
  loadBasinState,
  autoSaveBasins,
} from './basin-persistence';

export type { GravityFlipEvent, GravityFlipConfig } from './gravity-flip-backprop';

export {
  GravityFlipEngine,
  getGlobalGravityFlipEngine,
  computeErrorVector,
  computeSemanticMass,
  applyGravityFlip,
} from './gravity-flip-backprop';

export type { PollinationEvent, PollinationConfig, CoActivationStats } from './pollination-engine';

export {
  PollinationEngine,
  getGlobalPollinationEngine,
} from './pollination-engine';

// Poggio Theorem Proof System
export type {
  EffectiveDimensionMeasurement,
  LevelDimensionStats,
  ComplexitySnapshot,
  PoggioComplexityMetrics,
  AblationResult,
  AblationComparison,
  BinaryTreeValidation,
} from './poggio-theorem';

export {
  EffectiveDimensionTracker,
  ComplexityMetricsTracker,
  AblationTester,
  BinaryTreeEnforcer,
  getGlobalDimensionTracker,
  getGlobalComplexityTracker,
  getGlobalAblationTester,
  getGlobalBinaryTreeEnforcer,
} from './poggio-theorem';

// Autonomous Basin Seeding and Branching System (CHR11 integration)
export type {
  AutonomousSeederConfig,
  PollinationSchedulerConfig,
  BasinTickCallback,
} from './autonomous-basin-seeder';

export {
  AutonomousBasinSeeder,
  PollinationScheduler,
  getGlobalBasinSeeder,
  getGlobalPollinationScheduler,
  registerBasinTickSubscriber,
  createBasinTickIntegration,
} from './autonomous-basin-seeder';
