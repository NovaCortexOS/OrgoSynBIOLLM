/**
 * MutS Scanner Module (C.4.2)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

export { ScanType } from './scanner';
export type { MutSMismatch, ScanResult, EMState, EMBounds, Invariant, MutSConfig } from './scanner';
export {
  initMutS,
  startScanning,
  stopScanning,
  isScanning,
  runFullScan,
  runQuickScan,
  runInvariantCheck,
  runEMScan,
  updateMismatchStatus,
  getActiveMismatches,
  getMismatch,
  getMismatchHistory,
  registerInvariant,
  unregisterInvariant,
  getInvariants,
  getScanHistory,
  getMutSStatus,
  setEMStateProvider,
  setMutLNotifyCallback,
  resetMutS,
} from './scanner';
