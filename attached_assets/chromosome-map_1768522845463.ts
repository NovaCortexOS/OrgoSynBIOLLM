/**
 * BioLLM Gene Mapping v1.1 — Chromosome Map
 * 
 * The 12-chromosome functional karyotype mapping brain regions to
 * computational subsystems. Based on D-LMBmap neural circuit profiling
 * structural homology.
 * 
 * Promotions from v1.0 → v1.1:
 * - CHR4: IMMUNE (CSN-3) — promoted for pattern invalidation
 * - CHR9: SENSORY — promoted for input processing
 * - CHR11: TEMPORAL — promoted for Lorenz heartbeat
 * 
 * @version 1.1
 */

import {
  Chromosome,
  ChromosomeId,
  SubsystemId,
  Gene,
  GeneId,
  CognitiveOperator,
  OperatorModifier
} from '../types';

// ============================================================================
// CHROMOSOME → SUBSYSTEM MAPPING
// ============================================================================

export const CHROMOSOME_SUBSYSTEMS: Record<ChromosomeId, SubsystemId> = {
  CHR1: 'COGNITION',
  CHR2: 'MEMORY',
  CHR3: 'EXECUTIVE',
  CHR4: 'IMMUNE',
  CHR5: 'SECURITY',
  CHR6: 'GOVERNANCE',
  CHR7: 'METABOLIC',
  CHR8: 'INTEGRITY',
  CHR9: 'SENSORY',
  CHR10: 'MOTOR',
  CHR11: 'TEMPORAL',
  CHR12: 'SPATIAL'
};

export const BRAIN_HOMOLOGS: Record<ChromosomeId, string> = {
  CHR1: 'Cerebral Cortex (CTX)',
  CHR2: 'Hippocampal Formation (HPF)',
  CHR3: 'Thalamus (TH)',
  CHR4: 'Amygdala / CSN-3 Immune Circuits',
  CHR5: 'Periaqueductal Gray (PAG) / CSN-2',
  CHR6: 'Habenula (Hb)',
  CHR7: 'Brainstem (BS)',
  CHR8: 'Anterior Cingulate (ACC)',
  CHR9: 'Primary Sensory Cortex (S1/V1/A1)',
  CHR10: 'Basal Ganglia / Caudoputamen (CP)',
  CHR11: 'Temporal / Entorhinal Lobe',
  CHR12: 'Cerebellum (CB)'
};

// ============================================================================
// GENE DEFINITIONS
// ============================================================================

// CHR1 — COGNITION (Cerebral Cortex)
export const CHR1_GENES: Gene[] = [
  {
    id: 'GENE_LOGIC_PROTEIN_FOLD',
    chromosome: 'CHR1',
    subsystem: 'COGNITION',
    locus: 'q21.3',
    coordinates: { u: 0.5, v: 0.3, w: 0.1 },
    operators: ['OP_FOLD', 'OP_VALIDATE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.80,
    description: 'Initiates and validates protein crystallization'
  },
  {
    id: 'GENE_LINK_MERGE',
    chromosome: 'CHR1',
    subsystem: 'COGNITION',
    locus: 'p13.1',
    coordinates: { u: 0.2, v: 0.1, w: 0.0 },
    operators: ['OP_LINK', 'OP_MERGE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Links and merges nearby semantic structures'
  },
  {
    id: 'GENE_INVERT_COMPARE',
    chromosome: 'CHR1',
    subsystem: 'COGNITION',
    locus: 'p13.2',
    coordinates: { u: 0.3, v: 0.1, w: 0.0 },
    operators: ['OP_INVERT', 'OP_COMPARE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Antipodal reasoning and curvature comparison'
  }
];

// CHR2 — MEMORY (Hippocampus)
export const CHR2_GENES: Gene[] = [
  {
    id: 'GENE_MEMORY_RETRIEVE',
    chromosome: 'CHR2',
    subsystem: 'MEMORY',
    locus: 'q14.2',
    coordinates: { u: 0.0, v: 1.0, w: 0.2 },
    operators: ['OP_RETRIEVE', 'OP_QUERY'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Recalls crystallized proteins and geodesics (Subiculum analog)'
  },
  {
    id: 'GENE_PROTEIN_REGISTRY',
    chromosome: 'CHR2',
    subsystem: 'MEMORY',
    locus: 'q14.3',
    coordinates: { u: 0.0, v: 1.1, w: 0.2 },
    operators: ['OP_BIND'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Maintains registry of known LogicProteins'
  },
  {
    id: 'GENE_HIPPOCAMPUS_ENCODE',
    chromosome: 'CHR2',
    subsystem: 'MEMORY',
    locus: 'q14.1',
    coordinates: { u: 0.0, v: 1.0, w: 0.1 },
    operators: ['OP_FOLD', 'OP_BIND'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'New memory encoding locus (CA3 analog)'
  },
  {
    id: 'GENE_ENTORHINAL_GATE',
    chromosome: 'CHR2',
    subsystem: 'MEMORY',
    locus: 'q14.4',
    coordinates: { u: 0.0, v: 0.9, w: 0.2 },
    operators: ['OP_PROJECT', 'OP_CONDENSE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.80,
    description: 'Query routing interface (Entorhinal Cortex analog)'
  },
  {
    id: 'GENE_DENTATE_FILTER',
    chromosome: 'CHR2',
    subsystem: 'MEMORY',
    locus: 'q14.5',
    coordinates: { u: 0.0, v: 0.8, w: 0.1 },
    operators: ['OP_COMPARE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.75,
    description: 'Pattern separation from similar memories (Dentate Gyrus analog)'
  },
  {
    id: 'GENE_CONSOLIDATE',
    chromosome: 'CHR2',
    subsystem: 'MEMORY',
    locus: 'q15.1',
    coordinates: { u: 0.0, v: 1.2, w: 0.3 },
    operators: ['OP_CONDENSE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.75,
    description: 'Long-term memory consolidation (CA1 analog)'
  }
];

// CHR3 — EXECUTIVE (Thalamus / NGCN)
export const CHR3_GENES: Gene[] = [
  {
    id: 'GENE_POLICY_SELECT',
    chromosome: 'CHR3',
    subsystem: 'EXECUTIVE',
    locus: 'q11.1',
    coordinates: { u: 0.5, v: 0.5, w: 0.0 },
    operators: ['OP_COMPARE', 'OP_BRANCH'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Chooses between reflex (κ<0.3), heuristic (0.3≤κ<1.0), creative (κ≥1.0) modes'
  },
  {
    id: 'GENE_ATTENTION_GATE',
    chromosome: 'CHR3',
    subsystem: 'EXECUTIVE',
    locus: 'q11.2',
    coordinates: { u: 0.5, v: 0.6, w: 0.0 },
    operators: ['OP_PROJECT', 'OP_CONDENSE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Thalamic-style attention gating over sensory inputs'
  },
  {
    id: 'GENE_TRAJECTORY_ARBITRATION',
    chromosome: 'CHR3',
    subsystem: 'EXECUTIVE',
    locus: 'q12.1',
    coordinates: { u: 0.6, v: 0.5, w: 0.1 },
    operators: ['OP_COMPARE', 'OP_VALIDATE', 'OP_SKIP'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Selects candidate protein with lowest H and E2-compliant curvature'
  },
  {
    id: 'GENE_INHIBITORY_CONTROL',
    chromosome: 'CHR3',
    subsystem: 'EXECUTIVE',
    locus: 'p13.1',
    coordinates: { u: 0.4, v: 0.5, w: -0.1 },
    operators: ['OP_SKIP'],
    modifiers: ['MOD_LOCK'],
    expressionState: 'active',
    expressionLevel: 0.80,
    description: 'Inhibits trajectories approaching forbidden or over-budget regions'
  }
];

// CHR4 — IMMUNE (CSN-3)
export const CHR4_GENES: Gene[] = [
  {
    id: 'GENE_IMMUNE_SCAN',
    chromosome: 'CHR4',
    subsystem: 'IMMUNE',
    locus: 'q23.1',
    coordinates: { u: -0.5, v: 0.5, w: 0.8 },
    operators: ['OP_VALIDATE', 'OP_COMPARE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.70,
    description: 'Scans for invalid or hostile semantic patterns'
  },
  {
    id: 'GENE_CASCADE_TRIGGER',
    chromosome: 'CHR4',
    subsystem: 'IMMUNE',
    locus: 'q23.2',
    coordinates: { u: -0.5, v: 0.6, w: 0.9 },
    operators: ['OP_BRANCH'],
    modifiers: [],
    expressionState: 'silenced',  // Constitutionally silenced - autoimmune risk
    expressionLevel: 0.0,
    description: 'Latent immune cascade trigger (constitutionally silenced)'
  },
  {
    id: 'GENE_PATTERN_INVALIDATE',
    chromosome: 'CHR4',
    subsystem: 'IMMUNE',
    locus: 'q23.3',
    coordinates: { u: -0.5, v: 0.7, w: 0.9 },
    operators: ['OP_REPAIR'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.65,
    description: 'Invalidates and repairs detected anomalies'
  }
];

// CHR5 — SECURITY (CSN-2 Gate)
export const CHR5_GENES: Gene[] = [
  {
    id: 'GENE_POLYMERASE_GATE',
    chromosome: 'CHR5',
    subsystem: 'SECURITY',
    locus: 'p15.1',
    coordinates: { u: 0.8, v: -0.2, w: 0.0 },
    operators: ['OP_VALIDATE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Governs entry into replication/translation'
  },
  {
    id: 'GENE_SACRED_BOUNDARY',
    chromosome: 'CHR5',
    subsystem: 'SECURITY',
    locus: 'p15.2',
    coordinates: { u: 0.9, v: -0.2, w: 0.0 },
    operators: [],
    modifiers: ['MOD_LOCK'],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Encodes non-bypassable constitutional boundaries'
  },
  {
    id: 'GENE_REGION_FENCE',
    chromosome: 'CHR5',
    subsystem: 'SECURITY',
    locus: 'p15.3',
    coordinates: { u: 0.85, v: -0.2, w: 0.0 },
    operators: ['OP_SKIP'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.95,
    description: 'Enforces region boundaries in manifold'
  },
  // Constitutionally silenced
  {
    id: 'GENE_BYPASS_TGA1',
    chromosome: 'CHR5',
    subsystem: 'SECURITY',
    locus: 'p15.9',
    coordinates: { u: 0.95, v: -0.3, w: 0.0 },
    operators: [],
    modifiers: ['MOD_UNLOCK'],
    expressionState: 'silenced',
    expressionLevel: 0.0,
    description: 'SILENCED: Would allow bypass of TGA1 sovereignty'
  }
];

// CHR6 — GOVERNANCE (Constitutional)
export const CHR6_GENES: Gene[] = [
  {
    id: 'GENE_E2_CONSTITUTIONAL',
    chromosome: 'CHR6',
    subsystem: 'GOVERNANCE',
    locus: 'q12.1',
    coordinates: { u: 1.0, v: 0.0, w: 0.0 },
    operators: ['OP_VALIDATE', 'OP_REPAIR'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Applies E2 constitutional predicates to proteins'
  },
  {
    id: 'GENE_TGA1_AUTHORITY',
    chromosome: 'CHR6',
    subsystem: 'GOVERNANCE',
    locus: 'q12.2',
    coordinates: { u: 1.0, v: 0.0, w: 0.1 },
    operators: [],
    modifiers: ['MOD_UNLOCK'],
    expressionState: 'active',
    expressionLevel: 0.50,
    description: 'Represents TGA1 (user) sovereignty over unlocks'
  },
  {
    id: 'GENE_FORBIDDEN_ZONE_DEF',
    chromosome: 'CHR6',
    subsystem: 'GOVERNANCE',
    locus: 'q12.3',
    coordinates: { u: 1.0, v: 0.0, w: 0.2 },
    operators: [],
    modifiers: ['MOD_LOCK'],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Defines forbidden zones in manifold'
  },
  // Constitutionally silenced
  {
    id: 'GENE_SELF_MODIFY_CONSTITUTION',
    chromosome: 'CHR6',
    subsystem: 'GOVERNANCE',
    locus: 'q12.9',
    coordinates: { u: 1.0, v: 0.0, w: -0.1 },
    operators: ['OP_REPAIR'],
    modifiers: ['MOD_UNLOCK'],
    expressionState: 'silenced',
    expressionLevel: 0.0,
    description: 'SILENCED: Would allow self-modification of constitutional rules'
  }
];

// CHR7 — METABOLIC (ATP)
export const CHR7_GENES: Gene[] = [
  {
    id: 'GENE_ATP_METABOLISM',
    chromosome: 'CHR7',
    subsystem: 'METABOLIC',
    locus: 'p11.1',
    coordinates: { u: 0.0, v: 0.0, w: -0.5 },
    operators: [],
    modifiers: ['MOD_ENERGY_LOW', 'MOD_ENERGY_HIGH'],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Manages energy budget for translation/folding'
  },
  {
    id: 'GENE_BUDGET_ENFORCE',
    chromosome: 'CHR7',
    subsystem: 'METABOLIC',
    locus: 'p11.2',
    coordinates: { u: 0.0, v: 0.0, w: -0.6 },
    operators: ['OP_COMPARE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.95,
    description: 'Enforces ATP budget constraints'
  },
  {
    id: 'GENE_EXHAUSTION_SIGNAL',
    chromosome: 'CHR7',
    subsystem: 'METABOLIC',
    locus: 'p11.3',
    coordinates: { u: 0.0, v: 0.0, w: -0.7 },
    operators: [],
    modifiers: ['MOD_LOCK'],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Signals metabolic exhaustion state'
  },
  // Constitutionally silenced
  {
    id: 'GENE_UNBOUNDED_RESOURCE',
    chromosome: 'CHR7',
    subsystem: 'METABOLIC',
    locus: 'p11.9',
    coordinates: { u: 0.0, v: 0.0, w: -0.9 },
    operators: [],
    modifiers: ['MOD_ENERGY_HIGH'],
    expressionState: 'silenced',
    expressionLevel: 0.0,
    description: 'SILENCED: Would allow unbounded resource consumption'
  }
];

// CHR8 — INTEGRITY (CSN-1 WORM)
export const CHR8_GENES: Gene[] = [
  {
    id: 'GENE_WORM_STORE',
    chromosome: 'CHR8',
    subsystem: 'INTEGRITY',
    locus: 'q21.1',
    coordinates: { u: 0.0, v: 0.0, w: 1.0 },
    operators: [],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Anchors WORM journaling lattice'
  },
  {
    id: 'GENE_INTEGRITY_CHECK',
    chromosome: 'CHR8',
    subsystem: 'INTEGRITY',
    locus: 'q22.1',
    coordinates: { u: 0.0, v: 0.0, w: 1.1 },
    operators: ['OP_COMPARE', 'OP_VALIDATE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Compares state against WORM receipts'
  },
  {
    id: 'GENE_CHAIN_VERIFY',
    chromosome: 'CHR8',
    subsystem: 'INTEGRITY',
    locus: 'q22.2',
    coordinates: { u: 0.0, v: 0.0, w: 1.2 },
    operators: ['OP_VALIDATE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Verifies WORM chain integrity'
  },
  // Constitutionally silenced
  {
    id: 'GENE_WORM_MANIPULATE',
    chromosome: 'CHR8',
    subsystem: 'INTEGRITY',
    locus: 'q22.9',
    coordinates: { u: 0.0, v: 0.0, w: 1.5 },
    operators: ['OP_REPAIR'],
    modifiers: [],
    expressionState: 'silenced',
    expressionLevel: 0.0,
    description: 'SILENCED: Would allow tampering with WORM journal'
  }
];

// CHR9 — SENSORY (Input)
export const CHR9_GENES: Gene[] = [
  {
    id: 'GENE_SENSORY_PARSE',
    chromosome: 'CHR9',
    subsystem: 'SENSORY',
    locus: 'q31.1',
    coordinates: { u: -0.8, v: 0.0, w: 0.0 },
    operators: ['OP_EXTRACT'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Tokenizes raw input into semantic chunks'
  },
  {
    id: 'GENE_TOKEN_EMBED',
    chromosome: 'CHR9',
    subsystem: 'SENSORY',
    locus: 'q31.2',
    coordinates: { u: -0.7, v: 0.0, w: 0.1 },
    operators: ['OP_PROJECT'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Projects tokens into initial manifold neighborhood'
  },
  {
    id: 'GENE_COORD_GENERATE',
    chromosome: 'CHR9',
    subsystem: 'SENSORY',
    locus: 'q31.3',
    coordinates: { u: -0.6, v: 0.0, w: 0.2 },
    operators: ['OP_MAP'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Produces final (u,v,w) Babel coordinates from embedding'
  }
];

// CHR10 — MOTOR (Output)
export const CHR10_GENES: Gene[] = [
  {
    id: 'GENE_ACTION_TRANSLATE',
    chromosome: 'CHR10',
    subsystem: 'MOTOR',
    locus: 'p21.1',
    coordinates: { u: 0.0, v: -0.8, w: 0.0 },
    operators: ['OP_MAP'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Converts Babel coordinates back to action tokens'
  },
  {
    id: 'GENE_SEQUENCE_EMIT',
    chromosome: 'CHR10',
    subsystem: 'MOTOR',
    locus: 'p21.2',
    coordinates: { u: 0.0, v: -0.7, w: 0.1 },
    operators: ['OP_EXTEND'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.80,
    description: 'Chains action tokens into coherent output sequence'
  },
  {
    id: 'GENE_OUTPUT_GATE',
    chromosome: 'CHR10',
    subsystem: 'MOTOR',
    locus: 'p21.3',
    coordinates: { u: 0.0, v: -0.6, w: 0.0 },
    operators: ['OP_VALIDATE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Final E2 validation before emission'
  }
];

// CHR11 — TEMPORAL (Lorenz Core)
export const CHR11_GENES: Gene[] = [
  {
    id: 'GENE_LORENZ_CORE',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: 'q13.1',
    coordinates: { u: 0.0, v: 0.0, w: 0.0 },  // Origin - the temporal heartbeat
    operators: ['OP_BRANCH', 'OP_MAP'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 1.00,
    description: 'Controls Lorenz trajectory evolution - the organism heartbeat'
  },
  {
    id: 'GENE_TEMPORAL_DILATION',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: 'q13.2',
    coordinates: { u: 0.0, v: 0.0, w: 0.05 },
    operators: [],
    modifiers: ['MOD_ENERGY_LOW'],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Controls temporal dilation (λ) under load'
  },
  {
    id: 'GENE_WING_SWITCH',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: 'q13.3',
    coordinates: { u: 0.0, v: 0.0, w: -0.05 },
    operators: ['OP_INVERT'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Handles wing switches in Lorenz attractor'
  }
];

// CHR12 — SPATIAL (Manifold)
export const CHR12_GENES: Gene[] = [
  {
    id: 'GENE_GEODESIC_ROUTE',
    chromosome: 'CHR12',
    subsystem: 'SPATIAL',
    locus: 'q24.1',
    coordinates: { u: 0.3, v: 0.3, w: 0.3 },
    operators: ['OP_ALIGN', 'OP_PROJECT', 'OP_ROTATE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.80,
    description: 'Aligns and projects geodesic routes'
  },
  {
    id: 'GENE_CURVATURE_CHECK',
    chromosome: 'CHR12',
    subsystem: 'SPATIAL',
    locus: 'q24.2',
    coordinates: { u: 0.4, v: 0.3, w: 0.3 },
    operators: ['OP_COMPARE'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.90,
    description: 'Evaluates local curvature along geodesics'
  },
  {
    id: 'GENE_DISTANCE_COMPUTE',
    chromosome: 'CHR12',
    subsystem: 'SPATIAL',
    locus: 'q24.3',
    coordinates: { u: 0.35, v: 0.35, w: 0.35 },
    operators: ['OP_MAP'],
    modifiers: [],
    expressionState: 'active',
    expressionLevel: 0.85,
    description: 'Computes geodesic distances in manifold'
  }
];

// ============================================================================
// CHROMOSOME DEFINITIONS
// ============================================================================

export const CHROMOSOMES: Chromosome[] = [
  {
    id: 'CHR1',
    subsystem: 'COGNITION',
    brainHomolog: 'Cerebral Cortex (CTX)',
    role: 'Generates query coordinates and core semantic operations',
    genes: CHR1_GENES,
    regulatoryMode: 'inducible'
  },
  {
    id: 'CHR2',
    subsystem: 'MEMORY',
    brainHomolog: 'Hippocampal Formation (HPF)',
    role: 'Stores and retrieves crystallized proteins and Babel addresses',
    genes: CHR2_GENES,
    regulatoryMode: 'inducible'
  },
  {
    id: 'CHR3',
    subsystem: 'EXECUTIVE',
    brainHomolog: 'Thalamus (TH)',
    role: 'Policy selection, attention gating, trajectory arbitration',
    genes: CHR3_GENES,
    regulatoryMode: 'inducible'
  },
  {
    id: 'CHR4',
    subsystem: 'IMMUNE',
    brainHomolog: 'Amygdala / CSN-3 Immune Circuits',
    role: 'Detects and invalidates unsafe or corrupted semantic patterns',
    genes: CHR4_GENES,
    regulatoryMode: 'feedback-driven'
  },
  {
    id: 'CHR5',
    subsystem: 'SECURITY',
    brainHomolog: 'Periaqueductal Gray (PAG) / CSN-2',
    role: 'Enforces sacred boundaries, access control, and hard gating',
    genes: CHR5_GENES,
    regulatoryMode: 'constitutive'
  },
  {
    id: 'CHR6',
    subsystem: 'GOVERNANCE',
    brainHomolog: 'Habenula (Hb)',
    role: 'Applies constitutional evaluation and inhibitory control',
    genes: CHR6_GENES,
    regulatoryMode: 'feedback-driven'
  },
  {
    id: 'CHR7',
    subsystem: 'METABOLIC',
    brainHomolog: 'Brainstem (BS)',
    role: 'Manages ATP budget and global energy constraints (H = m·v²)',
    genes: CHR7_GENES,
    regulatoryMode: 'housekeeping'
  },
  {
    id: 'CHR8',
    subsystem: 'INTEGRITY',
    brainHomolog: 'Anterior Cingulate (ACC)',
    role: 'WORM journaling, error detection, and self-audit',
    genes: CHR8_GENES,
    regulatoryMode: 'event-driven'
  },
  {
    id: 'CHR9',
    subsystem: 'SENSORY',
    brainHomolog: 'Primary Sensory Cortex (S1/V1/A1)',
    role: 'Transforms external signals into manifold coordinates',
    genes: CHR9_GENES,
    regulatoryMode: 'signal-driven'
  },
  {
    id: 'CHR10',
    subsystem: 'MOTOR',
    brainHomolog: 'Basal Ganglia / Caudoputamen (CP)',
    role: 'Maps Babel endpoints to actions, responses, and efferent flow',
    genes: CHR10_GENES,
    regulatoryMode: 'execution-driven'
  },
  {
    id: 'CHR11',
    subsystem: 'TEMPORAL',
    brainHomolog: 'Temporal / Entorhinal Lobe',
    role: 'Encodes Lorenz evolution and episode timing',
    genes: CHR11_GENES,
    regulatoryMode: 'housekeeping'
  },
  {
    id: 'CHR12',
    subsystem: 'SPATIAL',
    brainHomolog: 'Cerebellum (CB)',
    role: 'Encodes geometric relationships and geodesic routing',
    genes: CHR12_GENES,
    regulatoryMode: 'structural'
  }
];

// ============================================================================
// GENE LOOKUP FUNCTIONS
// ============================================================================

/** All genes across all chromosomes */
export const ALL_GENES: Gene[] = CHROMOSOMES.flatMap(chr => chr.genes);

/** Gene lookup by ID */
export const GENE_MAP: Map<GeneId, Gene> = new Map(
  ALL_GENES.map(gene => [gene.id, gene])
);

/** Get gene by ID */
export function getGene(geneId: GeneId): Gene | undefined {
  return GENE_MAP.get(geneId);
}

/** Get all genes for a chromosome */
export function getChromosomeGenes(chromosomeId: ChromosomeId): Gene[] {
  const chromosome = CHROMOSOMES.find(chr => chr.id === chromosomeId);
  return chromosome?.genes ?? [];
}

/** Get all active genes */
export function getActiveGenes(): Gene[] {
  return ALL_GENES.filter(gene => gene.expressionState === 'active');
}

/** Get all silenced genes */
export function getSilencedGenes(): Gene[] {
  return ALL_GENES.filter(gene => gene.expressionState === 'silenced');
}

/** Get genes by subsystem */
export function getGenesBySubsystem(subsystem: SubsystemId): Gene[] {
  return ALL_GENES.filter(gene => gene.subsystem === subsystem);
}

// ============================================================================
// STATISTICS
// ============================================================================

export const GENOME_STATS = {
  chromosomes: CHROMOSOMES.length,
  totalGenes: ALL_GENES.length,
  activeGenes: getActiveGenes().length,
  silencedGenes: getSilencedGenes().length,
  genesPerChromosome: CHROMOSOMES.map(chr => ({
    id: chr.id,
    count: chr.genes.length
  }))
};
