/**
 * Emitter Module
 * BioLLM Single-Node Governance Layer — CSN-3
 */

export {
  initBroadcaster,
  isBroadcasterInitialized,
  startBroadcasting,
  stopBroadcasting,
  registerReceptor,
  unregisterReceptor,
  emitSignal,
  emitAutocrine,
  emitParacrine,
  emitEndocrine,
  emitSynaptic,
  getBroadcasterStats,
  resetBroadcaster,
} from './broadcaster';
