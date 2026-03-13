/**
 * MutL Coordinator Module (C.4.3)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

export type { RepairAction, RepairResult, EscalationRecord, RepairHandler, MutLConfig } from './coordinator';
export {
  initMutL,
  registerRepairHandler,
  handleMismatch,
  getPendingEscalations,
  getEscalationHistory,
  getRepairHistory,
  getMutLStatus,
  resetMutL,
} from './coordinator';
