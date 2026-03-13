/**
 * Fever Module
 * BioLLM Single-Node Governance Layer — CSN-3
 */

export {
  FeverConfig,
  initFeverResponse,
  isFeverResponseInitialized,
  startFeverMonitoring,
  stopFeverMonitoring,
  addFeverTrigger,
  resolveFeverTrigger,
  handleATPExhaustion,
  handleMismatchDetected,
  handleCascadeStorm,
  getFeverState,
  getFeverLevel,
  getFeverModeValue,
  isInFever,
  getFeverStats,
  resetFeverState,
  resetFeverResponse,
} from './response';
