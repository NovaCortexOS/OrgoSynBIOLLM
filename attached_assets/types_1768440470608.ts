/**
 * Signal Types
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * Defines the taxonomy of signals used for inter-subsystem communication.
 * Based on biological signaling mechanisms:
 * 
 * - AUTOCRINE: Self-signaling (feedback loops)
 * - PARACRINE: Local signaling (nearby subsystems)
 * - ENDOCRINE: Broadcast signaling (system-wide)
 * 
 * Additionally includes:
 * - Cytokines: Immune response coordination
 * - Chemokines: Threat localization gradients
 * - Neurotransmitters: Fast executive signals
 * 
 * @module csn3/signals/types
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  MismatchSeverity,
  generateId,
  nowMs,
} from '../../csn1/types';

// =============================================================================
// SIGNAL CLASSIFICATION
// =============================================================================

/**
 * Signal transmission mode (biological analogs)
 */
export enum SignalMode {
  /** Self-signaling - subsystem signals itself (feedback loop) */
  AUTOCRINE = 'AUTOCRINE',
  
  /** Local signaling - to nearby/related subsystems */
  PARACRINE = 'PARACRINE',
  
  /** Broadcast signaling - system-wide distribution */
  ENDOCRINE = 'ENDOCRINE',
  
  /** Direct point-to-point - specific target */
  SYNAPTIC = 'SYNAPTIC',
}

/**
 * Signal family (functional classification)
 */
export enum SignalFamily {
  /** Immune coordination signals */
  CYTOKINE = 'CYTOKINE',
  
  /** Threat localization gradients */
  CHEMOKINE = 'CHEMOKINE',
  
  /** Fast executive commands */
  NEUROTRANSMITTER = 'NEUROTRANSMITTER',
  
  /** Metabolic/resource signals */
  HORMONE = 'HORMONE',
  
  /** Growth and development signals */
  GROWTH_FACTOR = 'GROWTH_FACTOR',
  
  /** Stress response signals */
  STRESS_HORMONE = 'STRESS_HORMONE',
}

/**
 * Specific signal types (cytokine analogs)
 */
export enum SignalType {
  // === CYTOKINES (Immune Response) ===
  /** Pro-inflammatory - escalate response */
  IL1_ALARM = 'IL1_ALARM',
  
  /** Fever inducer */
  IL6_FEVER = 'IL6_FEVER',
  
  /** Anti-inflammatory - dampen response */
  IL10_CALM = 'IL10_CALM',
  
  /** Cell death signal */
  TNF_TERMINATE = 'TNF_TERMINATE',
  
  /** Antiviral response */
  IFN_DEFENSE = 'IFN_DEFENSE',
  
  // === CHEMOKINES (Localization) ===
  /** Attract attention to threat */
  CXCL8_ATTRACT = 'CXCL8_ATTRACT',
  
  /** Mark for repair */
  CCL2_REPAIR = 'CCL2_REPAIR',
  
  /** Quarantine boundary */
  CCL5_ISOLATE = 'CCL5_ISOLATE',
  
  // === NEUROTRANSMITTERS (Fast Signals) ===
  /** Urgent action required */
  GLUTAMATE_URGENT = 'GLUTAMATE_URGENT',
  
  /** Inhibit/stop action */
  GABA_INHIBIT = 'GABA_INHIBIT',
  
  /** Reward/reinforce */
  DOPAMINE_REWARD = 'DOPAMINE_REWARD',
  
  /** Attention/focus */
  NOREPINEPHRINE_ALERT = 'NOREPINEPHRINE_ALERT',
  
  // === HORMONES (Metabolic) ===
  /** Resource available */
  INSULIN_RESOURCE = 'INSULIN_RESOURCE',
  
  /** Resource scarce */
  GLUCAGON_SCARCITY = 'GLUCAGON_SCARCITY',
  
  /** Stress response */
  CORTISOL_STRESS = 'CORTISOL_STRESS',
  
  /** Growth signal */
  GH_GROWTH = 'GH_GROWTH',
  
  // === CUSTOM ===
  /** Generic signal */
  GENERIC = 'GENERIC',
}

/**
 * Signal priority levels
 */
export enum SignalPriority {
  /** Background/routine */
  LOW = 1,
  
  /** Normal operations */
  NORMAL = 2,
  
  /** Elevated attention */
  HIGH = 3,
  
  /** Immediate attention */
  URGENT = 4,
  
  /** Emergency - preempts all */
  CRITICAL = 5,
}

// =============================================================================
// SIGNAL STRUCTURE
// =============================================================================

/**
 * Core signal structure
 */
export interface Signal {
  /** Unique signal identifier */
  signalId: UniqueId;
  
  /** Signal type */
  type: SignalType;
  
  /** Signal family */
  family: SignalFamily;
  
  /** Transmission mode */
  mode: SignalMode;
  
  /** Priority level */
  priority: SignalPriority;
  
  /** Source subsystem */
  source: SubsystemClass;
  
  /** Target subsystem(s) - undefined for ENDOCRINE */
  target?: SubsystemClass | SubsystemClass[];
  
  /** Signal payload */
  payload: SignalPayload;
  
  /** When signal was emitted */
  emittedAt: EpochMs;
  
  /** Time-to-live in milliseconds */
  ttlMs: number;
  
  /** When signal expires */
  expiresAt: EpochMs;
  
  /** Governance tier of the triggering event */
  tier: GovernanceTier;
  
  /** Hash of payload for verification */
  payloadHash: Hash256;
  
  /** Whether signal has been delivered */
  delivered: boolean;
  
  /** Delivery attempts */
  deliveryAttempts: number;
  
  /** Whether signal can be batched with similar signals */
  batchable: boolean;
  
  /** Correlation ID for tracing */
  correlationId?: UniqueId;
  
  /** Parent signal ID (for cascades) */
  parentSignalId?: UniqueId;
}

/**
 * Signal payload (varies by type)
 */
export interface SignalPayload {
  /** Human-readable message */
  message: string;
  
  /** Threat level (0-1) if applicable */
  threatLevel?: number;
  
  /** Threat type if applicable */
  threatType?: string;
  
  /** Affected component/path */
  affectedPath?: string;
  
  /** Mismatch ID if triggered by MutS */
  mismatchId?: UniqueId;
  
  /** Severity level */
  severity?: MismatchSeverity;
  
  /** Instruction for recipient */
  instruction?: string;
  
  /** Resource level (0-1) for metabolic signals */
  resourceLevel?: number;
  
  /** Gradient coordinates for chemotaxis */
  gradientCoords?: { x: number; y: number; z: number };
  
  /** Fever level (0-1) */
  feverLevel?: number;
  
  /** Additional data */
  data?: Record<string, unknown>;
}

// =============================================================================
// SIGNAL TEMPLATES
// =============================================================================

/**
 * Signal template for quick creation
 */
export interface SignalTemplate {
  type: SignalType;
  family: SignalFamily;
  mode: SignalMode;
  defaultPriority: SignalPriority;
  defaultTtlMs: number;
  batchable: boolean;
  description: string;
}

/**
 * Pre-defined signal templates
 */
export const SIGNAL_TEMPLATES: Record<SignalType, SignalTemplate> = {
  // Cytokines
  [SignalType.IL1_ALARM]: {
    type: SignalType.IL1_ALARM,
    family: SignalFamily.CYTOKINE,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 30000,
    batchable: false,
    description: 'Pro-inflammatory alarm signal',
  },
  [SignalType.IL6_FEVER]: {
    type: SignalType.IL6_FEVER,
    family: SignalFamily.CYTOKINE,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 60000,
    batchable: true,
    description: 'Fever induction signal',
  },
  [SignalType.IL10_CALM]: {
    type: SignalType.IL10_CALM,
    family: SignalFamily.CYTOKINE,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.NORMAL,
    defaultTtlMs: 30000,
    batchable: true,
    description: 'Anti-inflammatory calming signal',
  },
  [SignalType.TNF_TERMINATE]: {
    type: SignalType.TNF_TERMINATE,
    family: SignalFamily.CYTOKINE,
    mode: SignalMode.PARACRINE,
    defaultPriority: SignalPriority.CRITICAL,
    defaultTtlMs: 10000,
    batchable: false,
    description: 'Termination/shutdown signal',
  },
  [SignalType.IFN_DEFENSE]: {
    type: SignalType.IFN_DEFENSE,
    family: SignalFamily.CYTOKINE,
    mode: SignalMode.PARACRINE,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 30000,
    batchable: false,
    description: 'Defensive response activation',
  },
  
  // Chemokines
  [SignalType.CXCL8_ATTRACT]: {
    type: SignalType.CXCL8_ATTRACT,
    family: SignalFamily.CHEMOKINE,
    mode: SignalMode.PARACRINE,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 20000,
    batchable: true,
    description: 'Attract attention to location',
  },
  [SignalType.CCL2_REPAIR]: {
    type: SignalType.CCL2_REPAIR,
    family: SignalFamily.CHEMOKINE,
    mode: SignalMode.PARACRINE,
    defaultPriority: SignalPriority.NORMAL,
    defaultTtlMs: 60000,
    batchable: true,
    description: 'Mark location for repair',
  },
  [SignalType.CCL5_ISOLATE]: {
    type: SignalType.CCL5_ISOLATE,
    family: SignalFamily.CHEMOKINE,
    mode: SignalMode.PARACRINE,
    defaultPriority: SignalPriority.URGENT,
    defaultTtlMs: 30000,
    batchable: false,
    description: 'Quarantine boundary marker',
  },
  
  // Neurotransmitters
  [SignalType.GLUTAMATE_URGENT]: {
    type: SignalType.GLUTAMATE_URGENT,
    family: SignalFamily.NEUROTRANSMITTER,
    mode: SignalMode.SYNAPTIC,
    defaultPriority: SignalPriority.URGENT,
    defaultTtlMs: 5000,
    batchable: false,
    description: 'Urgent action required',
  },
  [SignalType.GABA_INHIBIT]: {
    type: SignalType.GABA_INHIBIT,
    family: SignalFamily.NEUROTRANSMITTER,
    mode: SignalMode.SYNAPTIC,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 5000,
    batchable: false,
    description: 'Inhibit/stop action',
  },
  [SignalType.DOPAMINE_REWARD]: {
    type: SignalType.DOPAMINE_REWARD,
    family: SignalFamily.NEUROTRANSMITTER,
    mode: SignalMode.AUTOCRINE,
    defaultPriority: SignalPriority.NORMAL,
    defaultTtlMs: 10000,
    batchable: true,
    description: 'Reward/reinforcement signal',
  },
  [SignalType.NOREPINEPHRINE_ALERT]: {
    type: SignalType.NOREPINEPHRINE_ALERT,
    family: SignalFamily.NEUROTRANSMITTER,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 15000,
    batchable: false,
    description: 'Attention/alertness signal',
  },
  
  // Hormones
  [SignalType.INSULIN_RESOURCE]: {
    type: SignalType.INSULIN_RESOURCE,
    family: SignalFamily.HORMONE,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.LOW,
    defaultTtlMs: 60000,
    batchable: true,
    description: 'Resource availability signal',
  },
  [SignalType.GLUCAGON_SCARCITY]: {
    type: SignalType.GLUCAGON_SCARCITY,
    family: SignalFamily.HORMONE,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.NORMAL,
    defaultTtlMs: 60000,
    batchable: true,
    description: 'Resource scarcity signal',
  },
  [SignalType.CORTISOL_STRESS]: {
    type: SignalType.CORTISOL_STRESS,
    family: SignalFamily.STRESS_HORMONE,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.HIGH,
    defaultTtlMs: 120000,
    batchable: true,
    description: 'Stress response signal',
  },
  [SignalType.GH_GROWTH]: {
    type: SignalType.GH_GROWTH,
    family: SignalFamily.GROWTH_FACTOR,
    mode: SignalMode.ENDOCRINE,
    defaultPriority: SignalPriority.LOW,
    defaultTtlMs: 300000,
    batchable: true,
    description: 'Growth/development signal',
  },
  
  // Generic
  [SignalType.GENERIC]: {
    type: SignalType.GENERIC,
    family: SignalFamily.CYTOKINE,
    mode: SignalMode.PARACRINE,
    defaultPriority: SignalPriority.NORMAL,
    defaultTtlMs: 30000,
    batchable: true,
    description: 'Generic signal',
  },
};

// =============================================================================
// RECEPTOR TYPES
// =============================================================================

/**
 * Signal receptor definition
 */
export interface SignalReceptor {
  /** Receptor identifier */
  receptorId: UniqueId;
  
  /** Owning subsystem */
  subsystem: SubsystemClass;
  
  /** Signal types this receptor responds to */
  bindsTo: SignalType[];
  
  /** Signal families this receptor responds to */
  bindsFamilies?: SignalFamily[];
  
  /** Minimum priority to trigger */
  minPriority: SignalPriority;
  
  /** Handler function */
  handler: (signal: Signal) => Promise<void>;
  
  /** Whether receptor is active */
  active: boolean;
  
  /** When receptor was registered */
  registeredAt: EpochMs;
}

/**
 * Receptor binding result
 */
export interface ReceptorBinding {
  receptorId: UniqueId;
  signalId: UniqueId;
  boundAt: EpochMs;
  handled: boolean;
  handledAt?: EpochMs;
  error?: string;
}

// =============================================================================
// CASCADE TYPES
// =============================================================================

/**
 * Cytokine cascade definition
 */
export interface CytokineCascade {
  /** Cascade identifier */
  cascadeId: UniqueId;
  
  /** Trigger signal type */
  trigger: SignalType;
  
  /** Cascade stages */
  stages: CascadeStage[];
  
  /** Whether cascade is active */
  active: boolean;
  
  /** Current stage index */
  currentStage: number;
  
  /** When cascade started */
  startedAt: EpochMs;
  
  /** Whether cascade completed */
  completed: boolean;
  
  /** Whether cascade was aborted */
  aborted: boolean;
}

/**
 * Cascade stage
 */
export interface CascadeStage {
  /** Stage index */
  index: number;
  
  /** Signal to emit at this stage */
  signalType: SignalType;
  
  /** Delay before emitting (ms) */
  delayMs: number;
  
  /** Condition to proceed (optional) */
  condition?: () => Promise<boolean>;
  
  /** Whether stage completed */
  completed: boolean;
}

/**
 * Pre-defined cascades
 */
export enum CascadeType {
  /** Inflammatory response cascade */
  INFLAMMATORY = 'INFLAMMATORY',
  
  /** Anti-inflammatory resolution */
  RESOLUTION = 'RESOLUTION',
  
  /** Fever response */
  FEVER = 'FEVER',
  
  /** Quarantine cascade */
  QUARANTINE = 'QUARANTINE',
  
  /** Shutdown cascade */
  SHUTDOWN = 'SHUTDOWN',
}

// =============================================================================
// FEVER TYPES
// =============================================================================

/**
 * Fever state
 */
export interface FeverState {
  /** Current fever level (0-1) */
  level: number;
  
  /** Fever mode */
  mode: FeverMode;
  
  /** When fever started */
  startedAt: EpochMs | null;
  
  /** Peak fever level */
  peakLevel: number;
  
  /** When peak was reached */
  peakAt: EpochMs | null;
  
  /** Active triggers */
  triggers: FeverTrigger[];
  
  /** Whether fever is breaking (decreasing) */
  breaking: boolean;
}

/**
 * Fever modes
 */
export enum FeverMode {
  /** Normal temperature */
  NORMAL = 'NORMAL',
  
  /** Low-grade fever (0.2-0.4) */
  LOW_GRADE = 'LOW_GRADE',
  
  /** Moderate fever (0.4-0.6) */
  MODERATE = 'MODERATE',
  
  /** High fever (0.6-0.8) */
  HIGH = 'HIGH',
  
  /** Critical fever (0.8-1.0) - triggers emergency */
  CRITICAL = 'CRITICAL',
}

/**
 * Fever trigger
 */
export interface FeverTrigger {
  triggerId: UniqueId;
  source: SubsystemClass;
  reason: string;
  contribution: number; // How much this adds to fever
  triggeredAt: EpochMs;
  resolved: boolean;
  resolvedAt?: EpochMs;
}

// =============================================================================
// CHEMOTAXIS TYPES
// =============================================================================

/**
 * Chemotactic gradient
 */
export interface ChemotacticGradient {
  /** Gradient identifier */
  gradientId: UniqueId;
  
  /** Chemokine type */
  chemokine: SignalType;
  
  /** Source location (epicenter) */
  source: { x: number; y: number; z: number };
  
  /** Gradient strength (0-1) */
  strength: number;
  
  /** Radius of effect */
  radius: number;
  
  /** When gradient was created */
  createdAt: EpochMs;
  
  /** Decay rate per second */
  decayRate: number;
  
  /** Associated threat */
  threatId?: UniqueId;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Create a new signal
 */
export function createSignal(
  type: SignalType,
  source: SubsystemClass,
  payload: SignalPayload,
  options?: {
    mode?: SignalMode;
    priority?: SignalPriority;
    target?: SubsystemClass | SubsystemClass[];
    ttlMs?: number;
    tier?: GovernanceTier;
    correlationId?: UniqueId;
    parentSignalId?: UniqueId;
  }
): Omit<Signal, 'payloadHash'> {
  const template = SIGNAL_TEMPLATES[type];
  const now = nowMs();
  const ttlMs = options?.ttlMs ?? template.defaultTtlMs;
  
  return {
    signalId: generateId(),
    type,
    family: template.family,
    mode: options?.mode ?? template.mode,
    priority: options?.priority ?? template.defaultPriority,
    source,
    target: options?.target,
    payload,
    emittedAt: now,
    ttlMs,
    expiresAt: now + ttlMs,
    tier: options?.tier ?? GovernanceTier.TIER_I,
    delivered: false,
    deliveryAttempts: 0,
    batchable: template.batchable,
    correlationId: options?.correlationId,
    parentSignalId: options?.parentSignalId,
  };
}

/**
 * Check if signal is expired
 */
export function isSignalExpired(signal: Signal): boolean {
  return nowMs() > signal.expiresAt;
}

/**
 * Get fever mode from level
 */
export function getFeverMode(level: number): FeverMode {
  if (level < 0.2) return FeverMode.NORMAL;
  if (level < 0.4) return FeverMode.LOW_GRADE;
  if (level < 0.6) return FeverMode.MODERATE;
  if (level < 0.8) return FeverMode.HIGH;
  return FeverMode.CRITICAL;
}

/**
 * Calculate priority from severity
 */
export function severityToPriority(severity: MismatchSeverity): SignalPriority {
  switch (severity) {
    case MismatchSeverity.LOW:
      return SignalPriority.LOW;
    case MismatchSeverity.MEDIUM:
      return SignalPriority.NORMAL;
    case MismatchSeverity.HIGH:
      return SignalPriority.HIGH;
    case MismatchSeverity.CRITICAL:
      return SignalPriority.CRITICAL;
    default:
      return SignalPriority.NORMAL;
  }
}
