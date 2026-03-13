/**
 * XT5 Motor Learning — Module Exports
 * 
 * Bounded, downstream, proposal-only adaptation.
 * XT5 whispers. Humans decide.
 * 
 * BIOLOGICAL ANALOGUE: Cerebellum (motor calibration), NOT cortex (cognition)
 * 
 * @module server/xt5
 */

// ============================================================================
// Type Exports
// ============================================================================

export type {
  TunableParameter,
  ParameterSpec,
  XT5AdjustmentProposal,
  XT5LiveConfig,
  ErrorType,
  ErrorAttribution,
  XT5InputTelemetry,
} from './xt5Types';

export {
  PARAMETER_SPECS,
  DEFAULT_XT5_CONFIG,
} from './xt5Types';

// ============================================================================
// Engine Export
// ============================================================================

export { XT5MotorLearningEngine, XT5_ENGINE } from './XT5MotorLearningEngine';

// ============================================================================
// Default Export
// ============================================================================

import { XT5_ENGINE } from './XT5MotorLearningEngine';

export default XT5_ENGINE;
