/**
 * Fever Response Module
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * @module csn3/fever
 * @version 1.0.0
 */

export {
  // Types
  FeverConfig,
  
  // Initialization
  initFeverResponse,
  isFeverResponseInitialized,
  startFeverMonitoring,
  stopFeverMonitoring,
  
  // Triggers
  addFeverTrigger,
  resolveFeverTrigger,
  handleATPExhaustion,
  handleMismatchDetected,
  handleCascadeStorm,
  
  // Queries
  getFeverState,
  getFeverLevel,
  getCurrentFeverMode,
  isInFever,
  getActiveTriggers,
  getFeverHistory,
  getFeverStats,
  
  // Control
  setFeverLevel,
  resetFeverState,
} from './response';
