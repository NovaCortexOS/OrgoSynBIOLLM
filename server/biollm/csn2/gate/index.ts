/**
 * Polymerase Gate Module
 * BioLLM Single-Node Governance Layer — CSN-2
 */

export { CheckpointType, BindingError } from './polymerase';
export type { CheckpointResult, AuthToken, GateRequest, GateDecision } from './polymerase';
export {
  initGate,
  isGateInitialized,
  setCheckpointEnabled,
  issueToken,
  revokeToken,
  validateToken,
  passGate,
  createGateRequest,
  getGateStats,
  getRecentDecisions,
  resetGate,
} from './polymerase';
