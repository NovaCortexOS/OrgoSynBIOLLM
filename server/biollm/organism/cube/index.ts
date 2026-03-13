export * from './cube-state';
export * from './cube-moves';
export * from './cube-invariants';
export * from './cube-navigator';
export * from './cubie-character-map';
export * from './gene-gated-decoder';
export { 
  initializeDecoderGenes,
  attemptGeneExpression,
  getGeneForSticker,
  type GeneExpressionResult,
  type DecoderGene,
  type ProteinState,
  type ExpressionReason
} from './decoder-gene-bridge';
export { 
  textToTargetCubeState,
  cubeHeuristicDistance,
  calculateRealPotential,
  selectBestMove,
  navigateToTarget,
  stepTowardTarget,
  decodeWithCoherence,
  decodeWithCoherenceDeterministic,
  statesEqual,
  createHamiltonianState,
  advanceHamiltonianState,
  navigationStepWithDecode,
  decodeCurrentState,
  type DistanceWeights,
  type StepResult,
  type HamiltonianState,
  type NavigationStepWithDecodeResult
} from './cube-hamiltonian';

export { 
  cubeStateToManifold, 
  getBasinPotentialForCubeState,
  isCubeStateInBasin,
  getCubeStateCurvatureInfo,
  seedBasinForTarget,
} from './cube-manifold-bridge';

export {
  seedInitialBasins,
  getSeededBasinCount,
  areBasinsSeeded,
  SEED_TARGETS,
} from './cube-basin-seeds';
