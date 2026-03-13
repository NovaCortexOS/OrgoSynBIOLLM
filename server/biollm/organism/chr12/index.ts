/**
 * CHR12 — Spatial Navigation Module
 * 
 * Exports the Spatial State and Geodesic Engine for Point B navigation.
 * 
 * @author TGA1 (Michael) + Gemini + Claude (Opus 4.5)
 * @date January 18, 2026
 */

export {
  type Vector3D,
  type ManifoldCoordinate,
  type SpatialPosition,
  type SpatialState,
  type GeodesicStep,
  createInitialSpatialState,
  euclideanDistance,
  effectiveDistance,
  normalizeCoordinate,
  addVectorToCoordinate,
  scaleVector,
  addVectors,
  vectorMagnitude,
  normalizeVector,
  zeroVector,
  directionTo,
} from './spatial-state';

export {
  type GravityWell,
  type GeodesicEngineConfig,
  type GeodesicEngineState,
  DEFAULT_GEODESIC_CONFIG,
  GeodesicEngine,
  createDefaultGravityWells,
  createGeodesicEngine,
} from './geodesic-engine';
