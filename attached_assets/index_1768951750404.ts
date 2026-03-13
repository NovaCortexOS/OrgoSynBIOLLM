/**
 * BIOLLM EINSTEIN GEODESIC SYSTEM
 * 
 * This module replaces Newtonian gravity wells with true Einstein geodesics.
 * 
 * The core insight from Einstein:
 *   Mass tells space how to curve; curvature tells mass how to move.
 * 
 * In BioLLM terms:
 *   Letters → Mass → Density → Metric → Christoffel → Geodesic Motion
 * 
 * Components:
 * 1. letter-mass.ts        — Atomic layer: intrinsic mass per symbol
 * 2. density-field.ts      — Mass distribution: ρ(x) from mass points
 * 3. metric-tensor.ts      — Geometry: gᵢⱼ(x) and Γᵢⱼᵏ(x) from density
 * 4. einstein-geodesic-engine.ts — Motion: geodesic equation integration
 * 5. stress-energy-operator.ts   — Input: Tᵤᵥ perturbations (the frozen pop)
 * 
 * Usage:
 * ```typescript
 * import {
 *   createEinsteinGeodesicEngine,
 *   createBabelSectorMasses,
 *   createStressEnergyOperator,
 *   createIncomingQuery,
 *   computeStringMass,
 * } from './einstein';
 * 
 * // Create engine with default Babel sectors
 * const engine = createEinsteinGeodesicEngine(
 *   createGlobalTick(0),
 *   {},
 *   createBabelSectorMasses()
 * );
 * 
 * // Step through geodesic motion
 * for (let i = 0; i < 100; i++) {
 *   const result = engine.step(createGlobalTick(i + 1));
 *   console.log(result.to, result.energyCost);
 * }
 * 
 * // Apply stress-energy from a query
 * const operator = createStressEnergyOperator();
 * const query = createIncomingQuery(
 *   "What is truth?",
 *   { u: 0.5, v: 0.5, w: 0.5 },
 *   createGlobalTick(100)
 * );
 * const perturbation = operator.computePerturbation(
 *   lorenzState,
 *   query,
 *   engine.getPosition(),
 *   1.0,  // Adam mass
 *   engine.computeCurvature()
 * );
 * engine.applyStressEnergy(
 *   query.coordinate,
 *   perturbation.massPoint.mass,
 *   perturbation.impactEnergy,
 *   query.id
 * );
 * ```
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

// =============================================================================
// SPATIAL TYPES
// =============================================================================

export type {
  ManifoldCoordinate,
  Vector3D,
  MutableVector3D,
  GlobalTick,
  MetricTensor,
  ChristoffelSymbols,
  SpatialState,
  GeodesicStepResult,
} from './spatial-types';

export {
  createGlobalTick,
  zeroVector,
  addVectors,
  subtractVectors,
  scaleVector,
  vectorMagnitude,
  normalizeVector,
  dotProduct,
  crossProduct,
  addVectorToCoordinate,
  clampCoordinate,
  directionBetween,
  coordinateDistance,
  coordinateToVector,
  vectorToCoordinate,
  identityMetric,
  diagonalMetric,
  metricDeterminant,
  zeroChristoffel,
} from './spatial-types';

// =============================================================================
// LETTER MASS
// =============================================================================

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
} from './letter-mass';

export type { LetterMassTable } from './letter-mass';

// =============================================================================
// DENSITY FIELD
// =============================================================================

export type {
  DensityFieldConfig,
  MassPoint,
} from './density-field';

export {
  DEFAULT_DENSITY_CONFIG,
  gaussianKernel,
  gaussianKernelDerivative,
  wendlandKernel,
  euclideanDistance3D,
  euclideanDistanceSquared3D,
  directionVector3D,
  DensityField,
  createDensityField,
  massPointsFromLegacy,
} from './density-field';

// =============================================================================
// METRIC TENSOR
// =============================================================================

export type { MetricConfig } from './metric-tensor';

export {
  DEFAULT_METRIC_CONFIG,
  MetricTensorField,
  createMetricTensorField,
} from './metric-tensor';

// =============================================================================
// EINSTEIN GEODESIC ENGINE
// =============================================================================

export type { EinsteinGeodesicConfig } from './einstein-geodesic-engine';

export {
  DEFAULT_EINSTEIN_CONFIG,
  EinsteinGeodesicEngine,
  createEinsteinGeodesicEngine,
  createBabelSectorMasses,
} from './einstein-geodesic-engine';

// =============================================================================
// STRESS-ENERGY OPERATOR
// =============================================================================

export type {
  LorenzState,
  StressEnergyConfig,
  IncomingQuery,
  StressEnergyResult,
} from './stress-energy-operator';

export {
  DEFAULT_STRESS_ENERGY_CONFIG,
  StressEnergyOperator,
  createStressEnergyOperator,
  createIncomingQuery,
} from './stress-energy-operator';
