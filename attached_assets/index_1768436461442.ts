/**
 * ATP Budget Manager Module (C.4.4)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * @module csn2/atp
 * @version 1.0.0
 */

export {
  // Types
  OperationType,
  OperationCost,
  SubsystemBudget,
  BudgetTransaction,
  ExhaustionEvent,
  ATPConfig,
  
  // Initialization
  initATP,
  isATPInitialized,
  startRegeneration,
  stopRegeneration,
  setFeverCallback,
  
  // Budget operations
  requestATP,
  adjustBudget,
  
  // Queries
  getBudget,
  getAllBudgets,
  getOperationCost,
  getTransactionHistory,
  getExhaustionEvents,
  getActiveExhaustions,
  getATPStatus,
} from './manager';
