/**
 * Signal Types
 * BioLLM Single-Node Governance Layer — CSN-3
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  MismatchSeverity,
} from '../../csn1/types/primitives';
import { generateId, sha256 } from '../../csn1/crypto';

export enum SignalMode {
  AUTOCRINE = 'AUTOCRINE',
  PARACRINE = 'PARACRINE',
  ENDOCRINE = 'ENDOCRINE',
  SYNAPTIC = 'SYNAPTIC',
}

export enum SignalFamily {
  CYTOKINE = 'CYTOKINE',
  CHEMOKINE = 'CHEMOKINE',
  NEUROTRANSMITTER = 'NEUROTRANSMITTER',
  HORMONE = 'HORMONE',
  GROWTH_FACTOR = 'GROWTH_FACTOR',
  STRESS_HORMONE = 'STRESS_HORMONE',
}

export enum SignalType {
  IL1_ALARM = 'IL1_ALARM',
  IL6_FEVER = 'IL6_FEVER',
  IL10_CALM = 'IL10_CALM',
  TNF_TERMINATE = 'TNF_TERMINATE',
  IFN_DEFENSE = 'IFN_DEFENSE',
  CXCL8_ATTRACT = 'CXCL8_ATTRACT',
  CCL2_REPAIR = 'CCL2_REPAIR',
  CCL5_ISOLATE = 'CCL5_ISOLATE',
  GLUTAMATE_URGENT = 'GLUTAMATE_URGENT',
  GABA_INHIBIT = 'GABA_INHIBIT',
  DOPAMINE_REWARD = 'DOPAMINE_REWARD',
  NOREPINEPHRINE_ALERT = 'NOREPINEPHRINE_ALERT',
  INSULIN_RESOURCE = 'INSULIN_RESOURCE',
  GLUCAGON_SCARCITY = 'GLUCAGON_SCARCITY',
  CORTISOL_STRESS = 'CORTISOL_STRESS',
  GH_GROWTH = 'GH_GROWTH',
  GENERIC = 'GENERIC',
}

export enum SignalPriority {
  LOW = 1,
  NORMAL = 2,
  HIGH = 3,
  URGENT = 4,
  CRITICAL = 5,
}

export enum FeverMode {
  NORMAL = 'NORMAL',
  LOW_GRADE = 'LOW_GRADE',
  MODERATE = 'MODERATE',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum CascadeType {
  INFLAMMATORY = 'INFLAMMATORY',
  RESOLUTION = 'RESOLUTION',
  FEVER = 'FEVER',
  QUARANTINE = 'QUARANTINE',
  SHUTDOWN = 'SHUTDOWN',
}

export interface Signal {
  signalId: UniqueId;
  type: SignalType;
  family: SignalFamily;
  mode: SignalMode;
  priority: SignalPriority;
  source: SubsystemClass;
  target?: SubsystemClass | SubsystemClass[];
  payload: SignalPayload;
  emittedAt: EpochMs;
  ttlMs: number;
  expiresAt: EpochMs;
  tier: GovernanceTier;
  payloadHash: Hash256;
  delivered: boolean;
  deliveryAttempts: number;
  batchable: boolean;
  correlationId?: UniqueId;
  parentSignalId?: UniqueId;
}

export interface SignalPayload {
  message: string;
  threatLevel?: number;
  threatType?: string;
  affectedPath?: string;
  mismatchId?: UniqueId;
  severity?: MismatchSeverity;
  instruction?: string;
  resourceLevel?: number;
  gradientCoords?: { x: number; y: number; z: number };
  feverLevel?: number;
  data?: Record<string, unknown>;
}

export interface SignalTemplate {
  type: SignalType;
  family: SignalFamily;
  mode: SignalMode;
  defaultPriority: SignalPriority;
  defaultTtlMs: number;
  batchable: boolean;
  description: string;
}

export interface SignalReceptor {
  receptorId: UniqueId;
  subsystem: SubsystemClass;
  bindsTo: SignalType[];
  bindsFamilies?: SignalFamily[];
  minPriority: SignalPriority;
  handler: (signal: Signal) => Promise<void>;
  active: boolean;
  registeredAt: EpochMs;
}

export interface ReceptorBinding {
  receptorId: UniqueId;
  signalId: UniqueId;
  boundAt: EpochMs;
  handled: boolean;
  handledAt?: EpochMs;
  error?: string;
}

export interface CytokineCascade {
  cascadeId: UniqueId;
  type: CascadeType;
  trigger: SignalType;
  stages: CascadeStage[];
  active: boolean;
  startedAt: EpochMs;
  completedAt?: EpochMs;
  abortedAt?: EpochMs;
  abortReason?: string;
  currentStage: number;
  signalsEmitted: UniqueId[];
}

export interface CascadeStage {
  stageNumber: number;
  signalType: SignalType;
  delayMs: number;
  condition?: (cascade: CytokineCascade) => boolean;
  executed: boolean;
  executedAt?: EpochMs;
}

export interface FeverState {
  level: number;
  mode: FeverMode;
  triggers: FeverTrigger[];
  startedAt?: EpochMs;
  peakLevel: number;
  peakAt?: EpochMs;
}

export interface FeverTrigger {
  triggerId: UniqueId;
  subsystem: SubsystemClass;
  reason: string;
  contribution: number;
  addedAt: EpochMs;
  resolvedAt?: EpochMs;
}

export interface ChemotacticGradient {
  gradientId: UniqueId;
  signalType: SignalType;
  origin: { x: number; y: number; z: number };
  strength: number;
  radius: number;
  createdAt: EpochMs;
  decaysAt: EpochMs;
  threatId?: UniqueId;
}

export const SIGNAL_TEMPLATES: Record<SignalType, SignalTemplate> = {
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

export function nowMs(): EpochMs {
  return Date.now() as EpochMs;
}

export function createSignal(
  type: SignalType,
  source: SubsystemClass,
  payload: Partial<SignalPayload>,
  options?: {
    mode?: SignalMode;
    priority?: SignalPriority;
    ttlMs?: number;
    target?: SubsystemClass | SubsystemClass[];
    tier?: GovernanceTier;
    correlationId?: UniqueId;
    parentSignalId?: UniqueId;
  }
): Omit<Signal, 'payloadHash'> {
  const template = SIGNAL_TEMPLATES[type];
  const now = nowMs();
  const ttlMs = options?.ttlMs ?? template.defaultTtlMs;
  
  return {
    signalId: generateId('sig'),
    type,
    family: template.family,
    mode: options?.mode ?? template.mode,
    priority: options?.priority ?? template.defaultPriority,
    source,
    target: options?.target,
    payload: { message: '', ...payload },
    emittedAt: now,
    ttlMs,
    expiresAt: (now + ttlMs) as EpochMs,
    tier: options?.tier ?? GovernanceTier.TIER_I,
    delivered: false,
    deliveryAttempts: 0,
    batchable: template.batchable,
    correlationId: options?.correlationId,
    parentSignalId: options?.parentSignalId,
  };
}

export function isSignalExpired(signal: Signal): boolean {
  return nowMs() > signal.expiresAt;
}

export function getFeverMode(level: number): FeverMode {
  if (level < 0.2) return FeverMode.NORMAL;
  if (level < 0.4) return FeverMode.LOW_GRADE;
  if (level < 0.6) return FeverMode.MODERATE;
  if (level < 0.8) return FeverMode.HIGH;
  return FeverMode.CRITICAL;
}

export function severityToPriority(severity: MismatchSeverity): SignalPriority {
  switch (severity) {
    case MismatchSeverity.INFO:
    case MismatchSeverity.LOW:
      return SignalPriority.LOW;
    case MismatchSeverity.MEDIUM:
    case MismatchSeverity.WARNING:
      return SignalPriority.NORMAL;
    case MismatchSeverity.HIGH:
      return SignalPriority.HIGH;
    case MismatchSeverity.ERROR:
      return SignalPriority.URGENT;
    case MismatchSeverity.CRITICAL:
      return SignalPriority.CRITICAL;
    default:
      return SignalPriority.NORMAL;
  }
}
