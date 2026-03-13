/**
 * Integrity Module Index
 * BioLLM Single-Node Governance Layer
 * 
 * @module csn1/integrity
 * @version 1.0.0
 */

export {
  // Initialization
  initIntegrityService,
  isIntegrityServiceInitialized,
  startMonitoring,
  stopMonitoring,
  
  // Health checks
  runHealthChecks,
  getHealthState,
  
  // Integrity scanning
  runFullIntegrityScan,
  
  // Subsystem management
  getSubsystemStatus,
  getAllSubsystemStatuses,
  quarantineSubsystem,
  releaseQuarantine,
  
  // Mismatch tracking
  getActiveMismatches,
  getRepairHistory,
} from './service';
