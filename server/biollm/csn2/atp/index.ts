/**
 * ATP Budget Manager Module (C.4.4)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

export { AtpOperationType } from './manager';
export type { OperationCost, SubsystemBudget, BudgetTransaction, ExhaustionEvent, ATPConfig } from './manager';
export {
  initATP,
  isATPInitialized,
  startRegeneration,
  stopRegeneration,
  setFeverCallback,
  requestATP,
  adjustBudget,
  getBudget,
  getAllBudgets,
  getOperationCost,
  getTransactionHistory,
  getExhaustionEvents,
  getActiveExhaustions,
  getATPStatus,
  resetATP,
} from './manager';
