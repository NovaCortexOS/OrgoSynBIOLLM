/**
 * Routing Module - Public Exports
 * 
 * Step 4: OAM → Routing Tier Control
 * Step 5B-2: TierGovernor class for bootloader hydration
 */

export {
  ReasoningTier,
  TierConstraints,
  OAMClass,
  OAMState,
  OAMInput,
  determineTier,
  isActionAllowed,
  describeTierState,
  TierGovernor,
} from './tier-governor';
