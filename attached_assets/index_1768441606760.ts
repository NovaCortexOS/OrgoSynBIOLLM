/**
 * MutS Scanner Module (C.4.2)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * @module csn2/muts
 * @version 1.0.0
 */

export {
  // Types
  ScanType,
  MutSMismatch,
  ScanResult,
  EMState,
  EMBounds,
  Invariant,
  MutSConfig,
  
  // Initialization
  initMutS,
  startScanning,
  stopScanning,
  isScanning,
  
  // Scan operations
  runFullScan,
  runQuickScan,
  runInvariantCheck,
  runEMScan,
  
  // Mismatch management
  updateMismatchStatus,
  getActiveMismatches,
  getMismatch,
  getMismatchHistory,
  
  // Invariant registration
  registerInvariant,
  unregisterInvariant,
  getInvariants,
  
  // Queries
  getScanHistory,
  getMutSStatus,
  
  // Configuration
  setEMStateProvider,
  setMutLNotifyCallback,
} from './scanner';
