/**
 * EINSTEIN GEODESIC SYSTEM — Module Exports
 * 
 * Central export point for the Einstein geodesic physics system.
 * This replaces Newtonian gravity with proper general relativity:
 *   Mass → Density → Metric → Christoffel → Geodesic motion
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

export * from './spatial-types';

export {
  LETTER_MASS,
  DEFAULT_LETTER_MASS,
  getLetterMass,
  computeStringMass,
  computeWeightedStringMass,
  computeMassDensity,
  computeMassVariance,
  computeCodonMass,
  computeCodonizedMass,
  getMassStatistics,
  type LetterMassTable,
} from './letter-mass';

export {
  DensityField,
  createDensityField,
  massPointsFromLegacy,
  gaussianKernel,
  gaussianKernelDerivative,
  wendlandKernel,
  euclideanDistance3D,
  euclideanDistanceSquared3D,
  directionVector3D,
  DEFAULT_DENSITY_CONFIG,
  type DensityFieldConfig,
  type MassPoint,
} from './density-field';

export {
  MetricTensorField,
  createMetricTensorField,
  DEFAULT_METRIC_CONFIG,
  type MetricConfig,
} from './metric-tensor';

export {
  EinsteinGeodesicEngine,
  createEinsteinGeodesicEngine,
  createBabelSectorMasses,
  DEFAULT_EINSTEIN_CONFIG,
  type EinsteinGeodesicConfig,
} from './einstein-geodesic-engine';

export {
  StressEnergyOperator,
  createStressEnergyOperator,
  createIncomingQuery,
  DEFAULT_STRESS_ENERGY_CONFIG,
  type StressEnergyConfig,
  type IncomingQuery,
  type StressEnergyResult,
  type LorenzState,
} from './stress-energy-operator';
