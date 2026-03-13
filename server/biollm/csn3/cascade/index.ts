/**
 * Cascade Module
 * BioLLM Single-Node Governance Layer — CSN-3
 */

export {
  initCascadeManager,
  isCascadeManagerInitialized,
  setGateAuthCallback,
  startCascade,
  abortCascade,
  getActiveCascades,
  getCascadeHistory,
  isInSpiralState,
  resetSpiralState,
  getCascadeStats,
  resetCascadeManager,
} from './manager';
