/**
 * OBSERVER SYSTEM - Massless Observer Architecture
 * 
 * The observer is embedded in the coordinate system but does not affect it.
 * It provides a window INTO the manifold, not a report ABOUT it.
 * 
 * Exports:
 * - ObserverPoint: The massless observer type
 * - DialogueEngine: Query/response communication with Adam
 * - ProjectionEngine: Manifold → Screen projection
 * - TelemetryBridge: Real-time state streaming
 */

export {
  createObserver,
  moveObserver,
  rotateObserver,
  zoomObserver,
  setLens,
  setObserverPosition,
  getObserverDistance,
} from './observer-point';

export type {
  ObserverPoint,
  ObserverOrientation,
  ViewportConfig,
  ChromosomeLens,
  ObserverConfig,
  Vector3D,
} from './observer-point';

export {
  DialogueEngine,
  createDialogueQuery,
  createQueryId,
} from './dialogue-channel';

export type {
  DialogueQuery,
  DialogueResponse,
  DialogueIntent,
  DialogueConstraints,
  TrajectoryUpdate,
  TerminationReason,
  TrajectoryRecord,
  DialogueAnswer,
  ResourceCost,
} from './dialogue-channel';

export {
  ProjectionEngine,
  createManifoldState,
  addManifoldPoint,
  updateAdamPosition,
} from './projection';

export type {
  RenderFrame,
  RenderEntity,
  RenderTrajectory,
  RenderHorizon,
  ManifoldState,
  ManifoldPoint,
  AdamState,
  TrajectoryState,
} from './projection';

export {
  TelemetryBridge,
  getTelemetryBridge,
} from './telemetry-bridge';

export type {
  TelemetryEvent,
  RenderFrameCallback,
} from './telemetry-bridge';

export {
  TrainingSession,
  createTrainingSession,
  cancelTrainingSession,
  getActiveTrainingSession,
} from './training-engine';

export {
  ADAM_FOUNDATION_CURRICULUM,
  countTotalQueries,
  computeOverallStats,
} from './training-curriculum';

export type {
  TrainingCurriculum,
  TrainingLesson,
  TrainingResult,
  TrainingProgress,
  TrainingReport,
  LessonReport,
} from './training-curriculum';

export {
  DOFObserver,
  dofObserver,
} from './dof-observer';

export type {
  DOFSnapshot,
  DOFViolationType,
  CubeState,
} from './dof-observer';

export {
  WingObserver,
  wingObserver,
} from './wing-observer';

export type {
  LorenzWing,
  WingTransition,
  WingSnapshot,
} from './wing-observer';

export {
  NearMissWitness,
  nearMissWitness,
} from './near-miss-witness';

export type {
  NearMissRecord,
  NearMissCluster,
} from './near-miss-witness';

export {
  BasinPotentiationFlagger,
  basinPotentiationFlagger,
} from './basin-potentiation-flagger';

export type {
  PotentiationCandidate,
  RejectionRecord,
  ApprovalRecord,
  PotentiationThresholds,
} from './basin-potentiation-flagger';

export {
  IdentitySeedManager,
  identitySeedManager,
} from './identity-seeds';

export type {
  SeedRegion,
  SeedStatus,
  IdentitySeed,
  SeedActivationRecord,
  SeedRejectionRecord,
} from './identity-seeds';
