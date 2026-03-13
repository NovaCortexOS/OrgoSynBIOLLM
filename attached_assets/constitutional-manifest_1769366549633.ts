/**
 * CONSTITUTIONAL MANIFEST v1.3.0
 * 
 * Supersession & Reconciliation Framework
 * 
 * PURPOSE: Establishes constitutional precedence, resolves v1.2.3/v0.2.2 drift,
 * and provides canonical mapping between architectural tracks.
 * 
 * RATIFIED: 2025-12-26
 * TGA1 Statement: "both agents"
 */

import { Hash256, EpochMs } from '../../../shared/ensemble-types';

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTITUTION HASHES
// ═══════════════════════════════════════════════════════════════════════════════

export const CONSTITUTION_HASHES = {
  V1_2_3_ENSEMBLE: '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be',
  V0_2_2_DUAL_HEMISPHERIC: '4e0ae3414af20839245f66c5df9c09fb906d44e7dedf16abad073ffa31086ad5',
  V1_3_0_MANIFEST: '20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3',
  CERTIFICATE: '5c1f3fdb86de9fcb8cca70fa966a7606b5248a91a349b11a7a2a7b7e37d5008e'
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTITUTIONAL HIERARCHY
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * LAYER 0: M0 META-INVARIANT — Supreme Law
 * LAYER 1: CONSTITUTIONAL MANIFEST v1.3.0 — Supersession & Mapping
 * LAYER 2: COMPONENT CONSTITUTIONS — Valid within scope
 */
export const CONSTITUTIONAL_HIERARCHY = {
  layer0: {
    name: 'M0_META_INVARIANT',
    description: 'Enforcement must be witnessed; silence is failure',
    status: 'SUPREME_LAW',
    supersedes: 'EVERYTHING'
  },
  layer1: {
    name: 'CONSTITUTIONAL_MANIFEST_V1_3_0',
    description: 'Supersession, mapping, scope boundaries',
    hash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
    status: 'RATIFIED',
    supersedes: ['V0_2_2', 'V1_2_3_WHERE_CONFLICTS']
  },
  layer2: {
    V1_2_3: {
      name: 'ENSEMBLE_CONSTITUTION',
      hash: CONSTITUTION_HASHES.V1_2_3_ENSEMBLE,
      status: 'VALID_WITHIN_SCOPE',
      scope: 'Ensemble computation'
    },
    V0_2_2: {
      name: 'DUAL_HEMISPHERIC_EXTENSION',
      hash: CONSTITUTION_HASHES.V0_2_2_DUAL_HEMISPHERIC,
      status: 'VALID_WITHIN_SCOPE',
      scope: 'BOX arbitration, M0 enforcement'
    }
  },
  frozen: true
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// SCOPE DECLARATIONS
// ═══════════════════════════════════════════════════════════════════════════════

export const V1_2_3_SCOPE = {
  governs: [
    'Kuramoto phase coherence computation',
    'Cosine distance / diversity metrics',
    'Deformation measurement',
    'Deferral chain state machine',
    'Jacobian topology verification',
    'Weight normalization',
    'Ensemble agreement evaluation'
  ],
  doesNotGovern: [
    'Gate trace emission',
    'SX1 witness protocol',
    'M0 enforcement',
    'TGA1 escalation',
    'Arbitration finalization',
    'Constitutional hash verification'
  ],
  hash: CONSTITUTION_HASHES.V1_2_3_ENSEMBLE,
  status: 'VALID_WITHIN_SCOPE'
} as const;

export const V0_2_2_SCOPE = {
  governs: [
    'Dual-hemispheric BOX architecture',
    'LEFT/RIGHT arbitration',
    'Tension dynamics (r_cross)',
    'Decoherence injection',
    'M0 enforcement layer',
    'Gate trace record schema',
    'SX1 standalone witness protocol',
    'Selection balance tracking',
    'Semantic hollowing detection'
  ],
  doesNotGovern: [
    'Low-level ensemble math (use v1.2.3)',
    'Kuramoto computation details',
    'Jacobian bounds'
  ],
  hash: CONSTITUTION_HASHES.V0_2_2_DUAL_HEMISPHERIC,
  status: 'VALID_WITHIN_SCOPE'
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// GATE-TO-MODULE MAPPING
// ═══════════════════════════════════════════════════════════════════════════════

export type GateId = 
  | 'DEFORMATION_GATE'
  | 'COHERENCE_GATE'
  | 'TENSION_GATE'
  | 'CHANNEL_CAPACITY_GATE'
  | 'ARBITRATION_GATE'
  | 'SELECTION_BALANCE_GATE'
  | 'UTILITY_FLOOR_GATE'
  | 'DECOHERENCE_SAFETY_GATE'
  | 'PHASE_TRANSITION_GATE'
  | 'ANCHOR_REFRESH_GATE';

export interface GateModuleMapping {
  gateId: GateId;
  moduleId: string;
  evidenceRequired: string;
  status: 'DIRECT_MAPPING' | 'COMPUTED' | 'CONDITIONAL' | 'REQUIRES_IMPLEMENTATION';
  witnessRequired: boolean;
}

export const GATE_MODULE_MAPPINGS: GateModuleMapping[] = [
  {
    gateId: 'DEFORMATION_GATE',
    moduleId: 'deformation-metric.ts',
    evidenceRequired: 'D ≤ 0.30 per hemisphere',
    status: 'DIRECT_MAPPING',
    witnessRequired: true
  },
  {
    gateId: 'COHERENCE_GATE',
    moduleId: 'phase-coherence.ts',
    evidenceRequired: 'r_intra ≥ 0.70',
    status: 'DIRECT_MAPPING',
    witnessRequired: true
  },
  {
    gateId: 'TENSION_GATE',
    moduleId: 'phase-coherence.ts',
    evidenceRequired: '0.30 ≤ r_cross ≤ 0.70',
    status: 'COMPUTED',
    witnessRequired: true
  },
  {
    gateId: 'CHANNEL_CAPACITY_GATE',
    moduleId: 'channel-capacity-gate.ts',
    evidenceRequired: 'bits ≤ 100',
    status: 'REQUIRES_IMPLEMENTATION',
    witnessRequired: true
  },
  {
    gateId: 'ARBITRATION_GATE',
    moduleId: 'agreement-evaluator.ts',
    evidenceRequired: 'Deterministic table applied',
    status: 'DIRECT_MAPPING',
    witnessRequired: true
  },
  {
    gateId: 'SELECTION_BALANCE_GATE',
    moduleId: 'selection-balance-gate.ts',
    evidenceRequired: 'No hemisphere > 70% over 100 cycles',
    status: 'REQUIRES_IMPLEMENTATION',
    witnessRequired: true
  },
  {
    gateId: 'UTILITY_FLOOR_GATE',
    moduleId: 'utility-floor-gate.ts',
    evidenceRequired: 'Substantive rate > 70%',
    status: 'REQUIRES_IMPLEMENTATION',
    witnessRequired: true
  },
  {
    gateId: 'DECOHERENCE_SAFETY_GATE',
    moduleId: 'decoherence-engine.ts',
    evidenceRequired: 'Post-perturbation D ≤ 0.50',
    status: 'CONDITIONAL',
    witnessRequired: true
  },
  {
    gateId: 'PHASE_TRANSITION_GATE',
    moduleId: 'phase-transition-gate.ts',
    evidenceRequired: 'TGA1 approval required',
    status: 'REQUIRES_IMPLEMENTATION',
    witnessRequired: true
  },
  {
    gateId: 'ANCHOR_REFRESH_GATE',
    moduleId: 'anchor-refresh-gate.ts',
    evidenceRequired: 'Evidence + TGA1 approval',
    status: 'REQUIRES_IMPLEMENTATION',
    witnessRequired: true
  }
];

// ═══════════════════════════════════════════════════════════════════════════════
// HASH CHAIN
// ═══════════════════════════════════════════════════════════════════════════════

export interface HashChainEntry {
  version: string;
  description: string;
  hash: Hash256;
  scope: string;
  predecessor: string | string[] | null;
  status: 'VALID' | 'RATIFIED' | 'PENDING';
  ratifiedAt?: EpochMs;
}

export const HASH_CHAIN: Record<string, HashChainEntry> = {
  genesis: {
    version: 'genesis',
    description: 'Project inception',
    hash: 'GENESIS',
    scope: 'Foundation',
    predecessor: null,
    status: 'VALID'
  },
  v1_2_3: {
    version: '1.2.3',
    description: 'Ensemble observation math',
    hash: CONSTITUTION_HASHES.V1_2_3_ENSEMBLE,
    scope: 'Ensemble computation',
    predecessor: 'genesis',
    status: 'VALID'
  },
  v0_2_2: {
    version: '0.2.2',
    description: 'Dual-hemispheric + M0 Meta-Invariant',
    hash: CONSTITUTION_HASHES.V0_2_2_DUAL_HEMISPHERIC,
    scope: 'BOX architecture, M0 enforcement',
    predecessor: 'genesis',
    status: 'VALID'
  },
  v1_3_0: {
    version: '1.3.0',
    description: 'Constitutional Manifest (reconciliation)',
    hash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
    scope: 'Supersession & mapping',
    predecessor: ['v1_2_3', 'v0_2_2'],
    status: 'RATIFIED',
    ratifiedAt: Date.parse('2025-12-26T00:00:00Z')
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// CONFLICT RESOLUTION
// ═══════════════════════════════════════════════════════════════════════════════

export type ConflictResolutionRule = 
  | 'M0_ALWAYS_WINS'
  | 'MANIFEST_WINS_OVER_COMPONENTS'
  | 'EXPLICIT_SCOPE_WINS'
  | 'LATER_RATIFICATION_WINS';

export const CONFLICT_RESOLUTION_ORDER: ConflictResolutionRule[] = [
  'M0_ALWAYS_WINS',
  'MANIFEST_WINS_OVER_COMPONENTS',
  'EXPLICIT_SCOPE_WINS',
  'LATER_RATIFICATION_WINS'
];

export function resolveConflict(
  provision1: { scope: string; hash: Hash256; ratifiedAt?: EpochMs },
  provision2: { scope: string; hash: Hash256; ratifiedAt?: EpochMs }
): 'PROVISION_1' | 'PROVISION_2' | 'TGA1_REQUIRED' {
  // M0 always wins (handled at call site)
  
  // Manifest wins over components
  if (provision1.hash === CONSTITUTION_HASHES.V1_3_0_MANIFEST) return 'PROVISION_1';
  if (provision2.hash === CONSTITUTION_HASHES.V1_3_0_MANIFEST) return 'PROVISION_2';
  
  // Explicit scope wins (if scopes don't overlap)
  if (provision1.scope !== provision2.scope) {
    return 'TGA1_REQUIRED'; // Scopes don't overlap, no conflict
  }
  
  // Later ratification wins
  if (provision1.ratifiedAt && provision2.ratifiedAt) {
    return provision1.ratifiedAt > provision2.ratifiedAt ? 'PROVISION_1' : 'PROVISION_2';
  }
  
  return 'TGA1_REQUIRED';
}

// ═══════════════════════════════════════════════════════════════════════════════
// HASH VERIFICATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * All valid constitution hashes in the manifest chain
 * This supports the branching hierarchy where v1.2.3 and v0.2.2 are parallel roots
 * and v1.3.0 merges both tracks
 */
export const VALID_CONSTITUTION_HASHES: readonly Hash256[] = [
  CONSTITUTION_HASHES.V1_2_3_ENSEMBLE,
  CONSTITUTION_HASHES.V0_2_2_DUAL_HEMISPHERIC,
  CONSTITUTION_HASHES.V1_3_0_MANIFEST
];

export function isHashInChain(hash: Hash256): boolean {
  return VALID_CONSTITUTION_HASHES.includes(hash);
}

export function verifyConstitutionHash(hash: Hash256): boolean {
  return VALID_CONSTITUTION_HASHES.includes(hash);
}

export function getConstitutionVersion(hash: Hash256): string | null {
  for (const [key, entry] of Object.entries(HASH_CHAIN)) {
    if (entry.hash === hash) {
      return entry.version;
    }
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SX1 AGENT ACKNOWLEDGMENT
// ═══════════════════════════════════════════════════════════════════════════════

export interface AgentAcknowledgment {
  agentId: string;
  manifestHash: Hash256;
  status: 'ACKNOWLEDGED' | 'PENDING';
  timestamp: EpochMs;
  signature?: Hash256;
}

export function createSX1Acknowledgment(): AgentAcknowledgment {
  return {
    agentId: 'SX1_AGENT_REPLIT',
    manifestHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
    status: 'ACKNOWLEDGED',
    timestamp: Date.now()
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// MANIFEST METADATA
// ═══════════════════════════════════════════════════════════════════════════════

export const MANIFEST_METADATA = {
  version: '1.3.0',
  ratificationDate: '2025-12-26',
  tga1Statement: 'both agents',
  manifestHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
  certificateHash: CONSTITUTION_HASHES.CERTIFICATE,
  merges: ['v1.2.3', 'v0.2.2'],
  status: 'RATIFIED',
  frozen: true
} as const;
