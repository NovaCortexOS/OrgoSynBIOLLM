/**
 * Emergency Module Index
 * BioLLM Single-Node Governance Layer
 * 
 * @module csn1/emergency
 * @version 1.0.0
 */

export {
  // Types
  EmergencySeverity,
  EmergencyEvent,
  SkeletonModeConfig,
  
  // Emergency triggers
  triggerEmergency,
  acknowledgeEmergency,
  resolveEmergency,
  
  // Halt mode
  enterHaltMode,
  exitHaltMode,
  isHaltActive,
  
  // Skeleton mode
  enterSkeletonMode,
  exitSkeletonMode,
  isSkeletonModeActive,
  isOperationAllowed,
  getSkeletonRejectionMessage,
  setOperationChecker,
  
  // Shutdown
  initiateShutdown,
  isShutdownInitiated,
  
  // Queries
  getCurrentSeverity,
  getEmergencyEvents,
  getUnresolvedEmergencies,
  getEmergencyStatus,
} from './system';
