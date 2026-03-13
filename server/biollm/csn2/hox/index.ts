/**
 * HOX Checker Module (C.4.5)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

export { HOXDirectiveType, HOXSeverity } from './checker';
export type { HOXConstraint, HOXDirective, HOXCheckResult, HOXViolation, EMState } from './checker';
export {
  initHOX,
  isHOXInitialized,
  getHOXHash,
  verifyHOXHash,
  checkOperation,
  checkParameter,
  checkEMState,
  getDirective,
  getAllDirectives,
  getViolations,
  getHOXStatus,
  resetHOX,
} from './checker';
