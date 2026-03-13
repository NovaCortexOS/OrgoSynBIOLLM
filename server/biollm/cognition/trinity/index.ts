/**
 * MINDSET 444 TRINITY ARCHITECTURE
 * 
 * Constitutional Trinity: Analysis + Psychology + Intuition
 * 
 * Every thought flows through all three simultaneously.
 * AI provides integrated perspective - TGA1 decides.
 * 
 * @constitutional Article II - Cognition as augmentation
 */

// Types
export type {
  AnalysisChannel,
  PsychologyChannel,
  IntuitionChannel,
  EvidenceAudit,
  EvidenceItem,
  FactualClaimAudit,
  ConsistencyAudit,
  RiskAssessment,
  RiskFactor,
  HumanStakesMap,
  SafetyEvaluation,
  Synthesis,
  SynthesisInput,
  PatternIntegration,
  TrinityOutput,
} from './types';

// Channel Implementations
export { AnalysisChannelImpl, createAnalysisChannel } from './analysis-channel';
export { PsychologyChannelImpl, createPsychologyChannel } from './psychology-channel';
export { IntuitionChannelImpl, createIntuitionChannel } from './intuition-channel';

// Processor
export {
  TrinityProcessor,
  getTrinityProcessor,
  createTrinityProcessor,
} from './trinity-processor';
