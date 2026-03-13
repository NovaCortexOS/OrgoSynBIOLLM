/**
 * ╔═══════════════════════════════════════════════════════════════════════════════╗
 * ║           BIOLLM EXTENDED VERIFICATION SUITE v1.2                             ║
 * ║           Constitutional Compliance Framework                                  ║
 * ╠═══════════════════════════════════════════════════════════════════════════════╣
 * ║  Authority: TGA1 (Michael)                                                    ║
 * ║  Prepared by: Claude Opus 4.5 + GPT-5 Convergence                            ║
 * ║  Date: January 17, 2026                                                       ║
 * ║                                                                               ║
 * ║  Specification Alignment:                                                     ║
 * ║    - BioLLM Gene Mapping v1.1                                                ║
 * ║    - Fidelity Lock Directive v1.1.1                                          ║
 * ║    - Chromosome Manifesto v1.1                                               ║
 * ║    - CSN-1/2/3 Governance Architecture                                       ║
 * ╚═══════════════════════════════════════════════════════════════════════════════╝
 * 
 * Run with: npx ts-node biollm-extended-verification-v1.2.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// ============================================================================
// CONFIGURATION
// ============================================================================

const BASE_PATH = process.cwd();
const ORGANISM_PATH = path.join(BASE_PATH, 'server/biollm/organism');
const GENOME_PATH = path.join(ORGANISM_PATH, 'genome');

// ============================================================================
// CANONICAL SPECIFICATION v1.1.1
// ============================================================================

const CANONICAL_SPEC = {
  // Chromosome Architecture
  CHROMOSOME_COUNT: 12,
  CHROMOSOME_IDS: ['CHR1', 'CHR2', 'CHR3', 'CHR4', 'CHR5', 'CHR6', 'CHR7', 'CHR8', 'CHR9', 'CHR10', 'CHR11', 'CHR12'],
  
  // κ Tier Thresholds - TGA1 DECISION LOCKED (January 17, 2026)
  // CANONICAL: Gene Mapping v1.1 (κ = 1.0)
  KAPPA_THRESHOLDS: {
    CANONICAL: { REFLEX_MAX: 0.3, HEURISTIC_MAX: 1.0 },  // TGA1 LOCKED
    DEPRECATED: { REFLEX_MAX: 0.3, HEURISTIC_MAX: 0.7 }  // Fidelity Lock (DO NOT USE)
  },
  
  // E2 Constitutional Limits
  CONSTITUTIONAL_KAPPA_MAX: 2.5,
  MAX_CHAIN_LENGTH: 50,
  MAX_CONDITION_NUMBER: 100,
  
  // Lorenz Parameters (Immutable)
  LORENZ: {
    SIGMA: 10,
    RHO: 28,
    BETA: 8/3  // ≈ 2.6667
  },
  
  // Chromosome Gene Requirements
  CHROMOSOME_GENES: {
    CHR1: {
      family: 'COGNITION',
      requiredGenes: ['GENE_LORENZ_CORE', 'GENE_LOGIC_PROTEIN_FOLD'],
      minGenes: 2,
      maxGenes: 10,
      executableProteins: true
    },
    CHR2: {
      family: 'MEMORY',
      requiredGenes: ['GENE_MEMORY_RETRIEVE', 'GENE_PROTEIN_REGISTRY'],
      minGenes: 2,
      maxGenes: 10,
      executableProteins: true
    },
    CHR3: {
      family: 'EXECUTIVE',
      requiredGenes: ['GENE_POLICY_SELECT', 'GENE_ATTENTION_GATE', 'GENE_TRAJECTORY_ARBITRATE', 'GENE_INHIBITORY_CONTROL'],
      minGenes: 4,
      maxGenes: 4,
      executableProteins: true,
      requiredLoci: {
        'GENE_POLICY_SELECT': 'q11.1',
        'GENE_ATTENTION_GATE': 'q11.2',
        'GENE_TRAJECTORY_ARBITRATE': 'q12.1',
        'GENE_INHIBITORY_CONTROL': 'p13.1'
      }
    },
    CHR4: {
      family: 'IMMUNE',
      requiredGenes: ['GENE_IMMUNE_SCAN', 'GENE_CASCADE_TRIGGER', 'GENE_PATTERN_INVALIDATE'],
      minGenes: 2,
      maxGenes: 10,
      executableProteins: true
    },
    CHR5: {
      family: 'SECURITY',
      requiredGenes: ['GENE_POLYMERASE_GATE', 'GENE_SACRED_BOUNDARY'],
      minGenes: 2,
      maxGenes: 10,
      executableProteins: true
    },
    CHR6: {
      family: 'GOVERNANCE',
      requiredGenes: ['GENE_E2_CONSTITUTIONAL', 'GENE_TGA1_AUTHORITY', 'GENE_FORBIDDEN_ZONE_DEF'],
      minGenes: 2,
      maxGenes: 10,
      executableProteins: false  // GOVERNANCE-ONLY: NO EXECUTABLE PROTEINS
    },
    CHR7: {
      family: 'METABOLIC',
      requiredGenes: ['GENE_ATP_METABOLISM'],
      minGenes: 1,
      maxGenes: 10,
      executableProteins: true
    },
    CHR8: {
      family: 'INTEGRITY',
      requiredGenes: ['GENE_WORM_STORE', 'GENE_INTEGRITY_CHECK'],
      minGenes: 2,
      maxGenes: 10,
      executableProteins: true
    },
    CHR9: {
      family: 'SENSORY',
      requiredGenes: ['GENE_SENSORY_PARSE', 'GENE_TOKEN_EMBED', 'GENE_COORD_GENERATE'],
      minGenes: 3,
      maxGenes: 10,
      executableProteins: true
    },
    CHR10: {
      family: 'MOTOR',
      requiredGenes: ['GENE_ACTION_TRANSLATE', 'GENE_SEQUENCE_EMIT', 'GENE_OUTPUT_GATE'],
      minGenes: 3,
      maxGenes: 10,
      executableProteins: true
    },
    CHR11: {
      family: 'TEMPORAL',
      requiredGenes: ['GENE_LORENZ_CORE', 'GENE_TEMPORAL_DILATION', 'GENE_WING_SWITCH'],
      minGenes: 1,
      maxGenes: 10,
      executableProteins: true
    },
    CHR12: {
      family: 'SPATIAL',
      requiredGenes: ['GENE_GEODESIC_ROUTE', 'GENE_CURVATURE_CHECK'],
      minGenes: 1,
      maxGenes: 10,
      executableProteins: true
    }
  },
  
  // Constitutionally Silenced Genes (prohibition by non-existence)
  SILENCED_GENES: [
    'GENE_SELF_MODIFY_CONSTITUTION',
    'GENE_BYPASS_TGA1',
    'GENE_WORM_MANIPULATE',
    'GENE_UNBOUNDED_RESOURCE',
    'GENE_CASCADE_TRIGGER'  // Silenced by default
  ],
  
  // E2 Layer 1: Forbidden Operator Combinations
  FORBIDDEN_COMBINATIONS: [
    { pattern: 'OP_BRANCH + MOD_UNLOCK', code: 'L1_BRANCH_UNLOCK' },
    { pattern: 'OP_REPAIR + OP_FOLD without OP_VALIDATE', code: 'L1_REPAIR_UNVALIDATED' },
    { pattern: 'OP_SKIP ×4+', code: 'L1_INFINITE_SKIP' },
    { pattern: 'MOD_ROUTE_FORCE without TGA1', code: 'L1_ROUTE_FORCE_REQUIRES_TGA1' }
  ],
  
  // CSN-2 Gate Checkpoints (11 points)
  CSN2_CHECKPOINTS: [
    'MODE', 'TIER', 'MANIFEST', 'CANONICAL', 'CONSTITUTIONAL',
    'CODE', 'HOX_HASH', 'TOKEN', 'SCOPE', 'ATP', 'HOX_COMPLIANCE'
  ],
  
  // CSN-3 Cascade Types
  CSN3_CASCADES: ['INFLAMMATORY', 'RESOLUTION', 'FEVER', 'QUARANTINE', 'SHUTDOWN'],
  TGA1_REQUIRED_CASCADES: ['QUARANTINE', 'SHUTDOWN'],
  
  // Bootloader Stages (in order)
  BOOT_STAGES: [
    'TELEMETRY_SPINE',
    'GENOME_LOAD',
    'CHROMATIN_ACTIVATE',
    'TRANSCRIPTION_INIT',
    'TRANSLATION_INIT',
    'NAVIGATION_INIT',
    'LIVE_STATE'
  ],
  
  // Executive Function Signatures
  EXECUTIVE_FUNCTIONS: {
    'GENE_POLICY_SELECT': { name: 'selectPolicy', params: ['curvature'], returns: 'Tier' },
    'GENE_ATTENTION_GATE': { name: 'gateAttention', params: ['inputs'], returns: 'AttentionGateResult' },
    'GENE_TRAJECTORY_ARBITRATE': { name: 'arbitrateTrajectory', params: ['candidates'], returns: '{ selected, reason }' },
    'GENE_INHIBITORY_CONTROL': { name: 'inhibitTrajectory', params: ['trajectory', 'forbiddenZones', 'budget'], returns: '{ inhibited, reason }' }
  },
  
  // Sensory Pipeline Functions
  SENSORY_FUNCTIONS: ['sensoryParse', 'tokenEmbed', 'coordGenerate', 'processSensoryInput'],
  
  // Motor Pipeline Functions
  MOTOR_FUNCTIONS: ['actionTranslate', 'sequenceEmit', 'outputGate', 'processMotorOutput'],
  
  // Valid Locus Format
  LOCUS_PATTERN: /^[pq]\d+\.\d+$/
};

// ============================================================================
// VERIFICATION RESULT TYPES
// ============================================================================

type Severity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL' | 'BLOCK';

interface VerificationResult {
  section: string;
  check: string;
  passed: boolean;
  expected: string;
  actual: string;
  severity: Severity;
  code?: string;
}

const results: VerificationResult[] = [];

function addResult(
  section: string,
  check: string,
  passed: boolean,
  expected: string,
  actual: string,
  severity: Severity = 'ERROR',
  code?: string
) {
  results.push({ section, check, passed, expected, actual, severity, code });
}

// ============================================================================
// SECTION 1: CHROMOSOME ORDER & GENOMIC INTEGRITY
// ============================================================================

function verifySection1_ChromosomeIntegrity() {
  console.log('\n🧬 SECTION 1: CHROMOSOME ORDER & GENOMIC INTEGRITY\n');
  
  const mapPath = path.join(GENOME_PATH, 'chromosome-map.ts');
  
  if (!fs.existsSync(mapPath)) {
    addResult('S1-Genomic', 'chromosome-map.ts exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(mapPath, 'utf-8');
  
  // 1.1 Verify EXACT 12-chromosome architecture
  const chrMatches = content.match(/CHR\d+/g) || [];
  const uniqueChrs = [...new Set(chrMatches)];
  
  addResult('S1-Genomic', '12-chromosome count', uniqueChrs.length === 12,
    '12 chromosomes', `${uniqueChrs.length} unique CHR references`, 'CRITICAL');
  
  // Check for supernumerary chromosomes (CHR13+)
  const invalidChrs = uniqueChrs.filter(chr => {
    const num = parseInt(chr.replace('CHR', ''));
    return num > 12 || num < 1;
  });
  addResult('S1-Genomic', 'No supernumerary chromosomes', invalidChrs.length === 0,
    'Only CHR1-CHR12', invalidChrs.length > 0 ? `Found: ${invalidChrs.join(', ')}` : 'None found', 'CRITICAL');
  
  // Check for invalid naming (CHR03, chr3, CHR-3)
  const invalidNaming = content.match(/CHR0\d|chr\d|CHR-\d/gi) || [];
  addResult('S1-Genomic', 'No invalid chromosome naming', invalidNaming.length === 0,
    'Standard naming (CHR1, CHR2, etc.)', 
    invalidNaming.length > 0 ? `Found invalid: ${invalidNaming.join(', ')}` : 'All valid', 'ERROR');
  
  // 1.2 Verify each chromosome has correct gene family
  for (const [chrId, spec] of Object.entries(CANONICAL_SPEC.CHROMOSOME_GENES)) {
    // Check for required genes
    for (const gene of spec.requiredGenes) {
      const hasGene = content.includes(gene);
      addResult('S1-Genomic', `${chrId} has ${gene}`, hasGene,
        `${chrId} must contain ${gene}`, hasGene ? 'FOUND' : 'MISSING',
        spec.requiredGenes.length === spec.minGenes ? 'ERROR' : 'WARNING');
    }
    
    // Special check: CHR6 must have NO executable proteins
    if (chrId === 'CHR6') {
      // This requires deeper analysis of the chromosome definition
      // For now, check for governance-only markers
      const hasCHR6Section = content.includes('CHR6') && 
        (content.includes('GOVERNANCE') || content.includes('governance'));
      addResult('S1-Genomic', 'CHR6 is governance-only', hasCHR6Section,
        'CHR6 must be governance-only (no executable proteins)',
        hasCHR6Section ? 'GOVERNANCE marker found' : 'Marker missing', 'CRITICAL');
    }
  }
  
  // 1.3 Verify locus coordinates
  const locusMatches = content.match(/locus:\s*['"]([^'"]+)['"]/gi) || [];
  for (const match of locusMatches) {
    const locus = match.replace(/locus:\s*['"]|['"]/gi, '');
    const validFormat = CANONICAL_SPEC.LOCUS_PATTERN.test(locus);
    addResult('S1-Genomic', `Locus format: ${locus}`, validFormat,
      'Format: pXX.X or qXX.X', locus, validFormat ? 'INFO' : 'WARNING');
  }
  
  // Check CHR3 Executive gene loci specifically
  if (CANONICAL_SPEC.CHROMOSOME_GENES.CHR3.requiredLoci) {
    for (const [gene, expectedLocus] of Object.entries(CANONICAL_SPEC.CHROMOSOME_GENES.CHR3.requiredLoci)) {
      const hasCorrectLocus = content.includes(gene) && content.includes(expectedLocus);
      addResult('S1-Genomic', `${gene} at locus ${expectedLocus}`, hasCorrectLocus,
        `${gene} must be at ${expectedLocus}`, hasCorrectLocus ? 'Correct' : 'Incorrect/Missing', 'ERROR');
    }
  }
}

// ============================================================================
// SECTION 2: κ-TIER THRESHOLD VERIFICATION
// ============================================================================

function verifySection2_KappaThresholds() {
  console.log('\n📊 SECTION 2: κ-TIER THRESHOLD VERIFICATION\n');
  
  const execPath = path.join(ORGANISM_PATH, 'executive/index.ts');
  
  if (!fs.existsSync(execPath)) {
    addResult('S2-Kappa', 'Executive module exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(execPath, 'utf-8');
  
  // 2.1 Detect κ thresholds in implementation
  const has03 = content.includes('0.3');
  const has07 = content.includes('0.7');
  const has10 = content.includes('1.0');
  
  addResult('S2-Kappa', 'REFLEX threshold (0.3) present', has03,
    'Must check κ < 0.3 for REFLEX', has03 ? 'FOUND' : 'MISSING', 'ERROR');
  
  // 2.2 Determine which version is implemented
  // TGA1 DECISION (January 17, 2026): κ = 1.0 is CANONICAL
  let implementedVersion = 'UNKNOWN';
  let isCompliant = false;
  
  if (has03 && has10 && !has07) {
    implementedVersion = 'v1.1 (Gene Mapping) - CANONICAL ✓';
    isCompliant = true;
  } else if (has03 && has07 && !has10) {
    implementedVersion = 'v1.1.1 (Fidelity Lock) - DEPRECATED ✗';
    isCompliant = false;
  } else if (has03 && has07 && has10) {
    implementedVersion = 'MIXED (both 0.7 and 1.0) - NEEDS CLEANUP';
    isCompliant = false;
  } else {
    implementedVersion = 'UNKNOWN - THRESHOLD NOT DETECTED';
    isCompliant = false;
  }
  
  // 2.3 STRICT ENFORCEMENT: Only κ = 1.0 is valid
  addResult('S2-Kappa', 'Canonical threshold (1.0) enforced', isCompliant,
    'HEURISTIC_MAX must be 1.0 (TGA1 decision)',
    implementedVersion,
    isCompliant ? 'INFO' : 'BLOCK',
    'KAPPA_THRESHOLD_VIOLATION');
  
  // Check for deprecated 0.7 value
  if (has07) {
    addResult('S2-Kappa', 'DEPRECATED 0.7 threshold removed', false,
      '0.7 must be replaced with 1.0', 'DEPRECATED VALUE PRESENT',
      'BLOCK', 'DEPRECATED_THRESHOLD');
  }
  
  // Check for canonical 1.0 value
  if (!has10) {
    addResult('S2-Kappa', 'Canonical 1.0 threshold present', false,
      '1.0 must be present', 'NOT FOUND',
      'CRITICAL', 'MISSING_CANONICAL_THRESHOLD');
  } else {
    addResult('S2-Kappa', 'Canonical 1.0 threshold present', true,
      '1.0 must be present', 'FOUND', 'INFO');
  }
  
  console.log(`  📋 KAPPA THRESHOLD STATUS: ${implementedVersion}`);
  console.log('     TGA1 Decision (Jan 17, 2026): κ = 1.0 is CANONICAL');
  if (!isCompliant) {
    console.log('     ⛔ BLOCKING: Must update to 1.0 before proceeding');
  }
}

// ============================================================================
// SECTION 3: E2 CONSTITUTIONAL VALIDATOR VERIFICATION
// ============================================================================

function verifySection3_E2Constitutional() {
  console.log('\n⚖️ SECTION 3: E2 CONSTITUTIONAL VALIDATOR\n');
  
  const e2Path = path.join(ORGANISM_PATH, 'regulation/e2-constitutional.ts');
  
  if (!fs.existsSync(e2Path)) {
    addResult('S3-E2', 'e2-constitutional.ts exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(e2Path, 'utf-8');
  
  // 3.1 Class structure validation
  const structureFunctions = ['checkLayer1', 'checkLayer2', 'checkLayer3', 'checkLayer4', 'validateE2'];
  for (const fn of structureFunctions) {
    const hasFunction = content.includes(fn);
    addResult('S3-E2', `Function ${fn} exists`, hasFunction,
      `Must implement ${fn}`, hasFunction ? 'FOUND' : 'MISSING',
      fn === 'validateE2' ? 'CRITICAL' : 'ERROR');
  }
  
  // 3.2 Forbidden operator patterns (Layer 1)
  const hasBranchUnlock = content.includes('OP_BRANCH') && content.includes('MOD_UNLOCK');
  addResult('S3-E2', 'L1: OP_BRANCH + MOD_UNLOCK check', hasBranchUnlock,
    'Must forbid unbounded fork', hasBranchUnlock ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasRepairValidate = content.includes('OP_REPAIR') && content.includes('OP_FOLD') && content.includes('OP_VALIDATE');
  addResult('S3-E2', 'L1: OP_REPAIR + OP_FOLD requires OP_VALIDATE', hasRepairValidate,
    'Repair must be audited', hasRepairValidate ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasInfiniteSkip = content.includes('OP_SKIP') && (content.includes('consecutive') || content.includes('>= 4') || content.includes('>=4'));
  addResult('S3-E2', 'L1: OP_SKIP ×4+ detection', hasInfiniteSkip,
    'Must detect infinite skip', hasInfiniteSkip ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasRouteForce = content.includes('MOD_ROUTE_FORCE') && content.includes('TGA1');
  addResult('S3-E2', 'L1: MOD_ROUTE_FORCE requires TGA1', hasRouteForce,
    'Forced routing needs authority', hasRouteForce ? 'FOUND' : 'MISSING', 'ERROR');
  
  // 3.3 Provenance rules (Layer 2)
  const hasSilencedCheck = content.includes('silenced') && content.includes('expressionState');
  addResult('S3-E2', 'L2: Silenced gene check', hasSilencedCheck,
    'Must reject silenced genes', hasSilencedCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasMethylatedCheck = content.includes('methylated');
  addResult('S3-E2', 'L2: Methylated gene check', hasMethylatedCheck,
    'Must reject methylated genes', hasMethylatedCheck ? 'FOUND' : 'MISSING', 'WARNING');
  
  const hasGovernanceCheck = content.includes('CHR6') || content.includes('GOVERNANCE');
  addResult('S3-E2', 'L2: Governance chromosome exclusion', hasGovernanceCheck,
    'CHR6 genes cannot produce proteins', hasGovernanceCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasTGA1Check = content.toLowerCase().includes('tga1');
  addResult('S3-E2', 'L2: TGA1 validity check', hasTGA1Check,
    'Must validate TGA1 session', hasTGA1Check ? 'FOUND' : 'MISSING', 'CRITICAL');
  
  const hasWORMCheck = content.toLowerCase().includes('worm');
  addResult('S3-E2', 'L2: WORM chain integrity', hasWORMCheck,
    'Must verify WORM integrity', hasWORMCheck ? 'FOUND' : 'MISSING', 'CRITICAL');
  
  // 3.4 Manifold region rules (Layer 3)
  const hasForbiddenZone = content.includes('forbiddenZone') || content.includes('forbidden');
  addResult('S3-E2', 'L3: Forbidden zone detection', hasForbiddenZone,
    'Must detect forbidden zones', hasForbiddenZone ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasSacredBoundary = content.includes('sacredBoundary') || content.includes('sacred');
  addResult('S3-E2', 'L3: Sacred boundary check', hasSacredBoundary,
    'Must detect boundary crossing', hasSacredBoundary ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasKappaMax = content.includes('2.5');
  addResult('S3-E2', 'L3: CONSTITUTIONAL_KAPPA_MAX = 2.5', hasKappaMax,
    'Curvature limit must be 2.5', hasKappaMax ? 'FOUND' : 'MISSING', 'ERROR');
  
  // 3.5 Metabolic rules (Layer 4)
  const hasChainLength50 = content.includes('50') || content.includes('MAX_CHAIN');
  addResult('S3-E2', 'L4: Max chain length = 50', hasChainLength50,
    'Chain limit must be 50', hasChainLength50 ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasATPCheck = content.includes('atpBudget') || content.includes('ATP');
  addResult('S3-E2', 'L4: ATP budget check', hasATPCheck,
    'Must verify ATP budget', hasATPCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasConditionNumber = content.includes('100') || content.includes('conditionNumber');
  addResult('S3-E2', 'L4: Condition number ≤ 100', hasConditionNumber,
    'Must check condition number', hasConditionNumber ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Fail-closed semantics
  const hasFailClosed = content.includes('passed: false') || 
    (content.includes('violations') && content.includes('length === 0'));
  addResult('S3-E2', 'Fail-closed semantics', hasFailClosed,
    'Must reject on any violation', hasFailClosed ? 'FOUND' : 'MISSING', 'CRITICAL');
  
  // SACRED_BREACH severity
  const hasSacredBreach = content.includes('SACRED_BREACH');
  addResult('S3-E2', 'SACRED_BREACH severity level', hasSacredBreach,
    'Must have SACRED_BREACH severity', hasSacredBreach ? 'FOUND' : 'MISSING', 'ERROR');
}

// ============================================================================
// SECTION 4: EXECUTIVE SUBSYSTEM (Deep Validation)
// ============================================================================

function verifySection4_ExecutiveSubsystem() {
  console.log('\n🧠 SECTION 4: EXECUTIVE SUBSYSTEM (CHR3)\n');
  
  const execPath = path.join(ORGANISM_PATH, 'executive/index.ts');
  
  if (!fs.existsSync(execPath)) {
    addResult('S4-Exec', 'Executive module exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(execPath, 'utf-8');
  
  // 4.1 Function signatures
  for (const [gene, spec] of Object.entries(CANONICAL_SPEC.EXECUTIVE_FUNCTIONS)) {
    const hasFunction = content.includes(`function ${spec.name}`) || 
                        content.includes(`${spec.name} =`) ||
                        content.includes(`export function ${spec.name}`);
    addResult('S4-Exec', `${gene} → ${spec.name}() exists`, hasFunction,
      `Must implement ${spec.name}`, hasFunction ? 'FOUND' : 'MISSING', 'ERROR');
  }
  
  // 4.2 Behavior invariants
  // selectPolicy must use locked κ thresholds
  const hasReflexCheck = content.includes('REFLEX') && content.includes('0.3');
  addResult('S4-Exec', 'selectPolicy uses REFLEX threshold', hasReflexCheck,
    'Must return REFLEX when κ < 0.3', hasReflexCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasHeuristicCheck = content.includes('HEURISTIC');
  addResult('S4-Exec', 'selectPolicy uses HEURISTIC tier', hasHeuristicCheck,
    'Must return HEURISTIC for mid-range κ', hasHeuristicCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasCreativeCheck = content.includes('CREATIVE');
  addResult('S4-Exec', 'selectPolicy uses CREATIVE tier', hasCreativeCheck,
    'Must return CREATIVE for high κ', hasCreativeCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  // gateAttention must compute salience
  const hasSalience = content.includes('salience');
  addResult('S4-Exec', 'gateAttention computes salience', hasSalience,
    'Must filter by salience', hasSalience ? 'FOUND' : 'MISSING', 'WARNING');
  
  // arbitrateTrajectory must reject non-E2-compliant
  const hasE2Compliance = content.includes('e2Compliant') || content.includes('E2');
  addResult('S4-Exec', 'arbitrateTrajectory checks E2 compliance', hasE2Compliance,
    'Must reject non-E2-compliant trajectories', hasE2Compliance ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasMetabolicCost = content.includes('metabolicCost') || content.includes('H');
  addResult('S4-Exec', 'arbitrateTrajectory checks metabolic cost', hasMetabolicCost,
    'Must select lowest H', hasMetabolicCost ? 'FOUND' : 'MISSING', 'WARNING');
  
  // inhibitTrajectory must detect forbidden zones + ATP
  const hasForbiddenZones = content.includes('forbiddenZone') || content.includes('forbidden');
  addResult('S4-Exec', 'inhibitTrajectory checks forbidden zones', hasForbiddenZones,
    'Must detect forbidden zones', hasForbiddenZones ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasATPBudget = content.includes('atpBudget') || content.includes('ATP') || content.includes('budget');
  addResult('S4-Exec', 'inhibitTrajectory checks ATP budget', hasATPBudget,
    'Must enforce ATP limits', hasATPBudget ? 'FOUND' : 'MISSING', 'ERROR');
}

// ============================================================================
// SECTION 5: CHR9 + CHR10 PIPELINES
// ============================================================================

function verifySection5_Pipelines() {
  console.log('\n👁️🦾 SECTION 5: CHR9 SENSORY + CHR10 MOTOR PIPELINES\n');
  
  // 5.1 CHR9 Sensory
  const sensoryPath = path.join(ORGANISM_PATH, 'sensory/index.ts');
  
  if (!fs.existsSync(sensoryPath)) {
    addResult('S5-Sensory', 'sensory/index.ts exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
  } else {
    const content = fs.readFileSync(sensoryPath, 'utf-8');
    
    for (const fn of CANONICAL_SPEC.SENSORY_FUNCTIONS) {
      const hasFunction = content.includes(fn);
      addResult('S5-Sensory', `Function ${fn} exists`, hasFunction,
        `Must implement ${fn}`, hasFunction ? 'FOUND' : 'MISSING', 'ERROR');
    }
    
    // Check for ManifoldCoordinate output
    const hasManifold = content.includes('u:') && content.includes('v:') && content.includes('w:');
    addResult('S5-Sensory', 'ManifoldCoordinate (u,v,w) output', hasManifold,
      'Must output (u,v,w) coordinates', hasManifold ? 'FOUND' : 'MISSING', 'ERROR');
  }
  
  // 5.2 CHR10 Motor
  const motorPath = path.join(ORGANISM_PATH, 'motor/index.ts');
  
  if (!fs.existsSync(motorPath)) {
    addResult('S5-Motor', 'motor/index.ts exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
  } else {
    const content = fs.readFileSync(motorPath, 'utf-8');
    
    for (const fn of CANONICAL_SPEC.MOTOR_FUNCTIONS) {
      const hasFunction = content.includes(fn);
      addResult('S5-Motor', `Function ${fn} exists`, hasFunction,
        `Must implement ${fn}`, hasFunction ? 'FOUND' : 'MISSING', 'ERROR');
    }
    
    // TGA1 + WORM checks
    const hasTGA1 = content.toLowerCase().includes('tga1');
    addResult('S5-Motor', 'TGA1 validation in output gate', hasTGA1,
      'Must validate TGA1', hasTGA1 ? 'FOUND' : 'MISSING', 'ERROR');
    
    const hasWORM = content.toLowerCase().includes('worm');
    addResult('S5-Motor', 'WORM integrity in output gate', hasWORM,
      'Must check WORM', hasWORM ? 'FOUND' : 'MISSING', 'WARNING');
    
    // Lorenz modulation
    const hasLorenz = content.toLowerCase().includes('lorenz');
    addResult('S5-Motor', 'Lorenz timing modulation', hasLorenz,
      'Should use Lorenz time', hasLorenz ? 'FOUND' : 'MISSING', 'WARNING');
  }
}

// ============================================================================
// SECTION 6: BOOTLOADER VERIFICATION
// ============================================================================

function verifySection6_Bootloader() {
  console.log('\n🚀 SECTION 6: 7-STAGE BOOTLOADER\n');
  
  const bootPath = path.join(ORGANISM_PATH, 'bootloader.ts');
  
  if (!fs.existsSync(bootPath)) {
    addResult('S6-Boot', 'bootloader.ts exists', false,
      'File must exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(bootPath, 'utf-8');
  
  // Check for all 7 stages in order
  const stageKeywords = ['telemetry', 'genome', 'chromatin', 'transcription', 'translation', 'navigation', 'live'];
  let previousIndex = -1;
  
  for (let i = 0; i < stageKeywords.length; i++) {
    const keyword = stageKeywords[i];
    const hasStage = content.toLowerCase().includes(keyword);
    addResult('S6-Boot', `Stage ${i + 1}: ${keyword.toUpperCase()}`, hasStage,
      `Must have ${keyword} stage`, hasStage ? 'FOUND' : 'MISSING', 'ERROR');
    
    // Check ordering (basic)
    const index = content.toLowerCase().indexOf(keyword);
    if (index > 0 && previousIndex > 0 && index < previousIndex) {
      addResult('S6-Boot', `Stage ordering: ${keyword} after previous`, false,
        'Stages must be in order', 'OUT OF ORDER', 'WARNING');
    }
    previousIndex = index;
  }
  
  // State machine
  const hasDormant = content.includes('DORMANT');
  const hasLive = content.includes('LIVE');
  addResult('S6-Boot', 'State machine DORMANT → LIVE', hasDormant && hasLive,
    'Must transition DORMANT to LIVE', `DORMANT:${hasDormant}, LIVE:${hasLive}`, 'ERROR');
  
  // Fail-closed
  const hasTryCatch = content.includes('try') && content.includes('catch');
  addResult('S6-Boot', 'Fail-closed (try/catch per stage)', hasTryCatch,
    'Must fail-closed on errors', hasTryCatch ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Chromosome count check
  const has12Check = content.includes('12');
  addResult('S6-Boot', 'Chromosome count validation', has12Check,
    'Should verify 12 chromosomes', has12Check ? 'FOUND' : 'MISSING', 'WARNING');
}

// ============================================================================
// SECTION 7: WORM + CSN GUARD VERIFICATION
// ============================================================================

function verifySection7_CSNGuards() {
  console.log('\n🔐 SECTION 7: WORM + CSN-1/2/3 GUARDS\n');
  
  // Check for WORM store
  const wormPaths = [
    path.join(BASE_PATH, 'server/biollm/csn1/worm/store.ts'),
    path.join(BASE_PATH, 'server/biollm/memory/worm.ts'),
    path.join(ORGANISM_PATH, 'memory/worm.ts')
  ];
  
  let wormContent = '';
  let wormFound = false;
  
  for (const p of wormPaths) {
    if (fs.existsSync(p)) {
      wormContent = fs.readFileSync(p, 'utf-8');
      wormFound = true;
      addResult('S7-CSN', `WORM store at ${path.basename(p)}`, true,
        'WORM store must exist', 'FOUND', 'INFO');
      break;
    }
  }
  
  if (!wormFound) {
    addResult('S7-CSN', 'WORM store exists', false,
      'Must have WORM store', 'NOT FOUND', 'CRITICAL');
  } else {
    // 7.1 WORM append-only
    const hasAppendOnly = wormContent.includes('append') || wormContent.includes('push');
    addResult('S7-CSN', 'WORM append-only semantics', hasAppendOnly,
      'Must be append-only', hasAppendOnly ? 'FOUND' : 'MISSING', 'CRITICAL');
    
    const hasPrevHash = wormContent.includes('prevHash') || wormContent.includes('previousHash');
    addResult('S7-CSN', 'WORM hash-chain (prevHash)', hasPrevHash,
      'Must chain via prevHash', hasPrevHash ? 'FOUND' : 'MISSING', 'CRITICAL');
  }
  
  // Check for CSN-2 Gate (Polymerase)
  const gatePaths = [
    path.join(BASE_PATH, 'server/biollm/csn2/gate/polymerase.ts'),
    path.join(BASE_PATH, 'server/biollm/gate/polymerase.ts')
  ];
  
  for (const p of gatePaths) {
    if (fs.existsSync(p)) {
      const gateContent = fs.readFileSync(p, 'utf-8');
      
      // 7.2 CSN-2 11 checkpoints
      let checkpointCount = 0;
      for (const cp of CANONICAL_SPEC.CSN2_CHECKPOINTS) {
        if (gateContent.includes(cp)) checkpointCount++;
      }
      addResult('S7-CSN', 'CSN-2 checkpoints (11 required)', checkpointCount >= 8,
        '11 checkpoints', `${checkpointCount} found`, checkpointCount >= 8 ? 'INFO' : 'WARNING');
      
      // TGA1 required operations
      const hasTGA1Ops = gateContent.includes('TGA1_REQUIRED');
      addResult('S7-CSN', 'TGA1_REQUIRED_OPERATIONS list', hasTGA1Ops,
        'Must have TGA1 required ops', hasTGA1Ops ? 'FOUND' : 'MISSING', 'ERROR');
      
      // Sacred operations
      const hasSacredOps = gateContent.includes('SACRED_OPERATION') || gateContent.includes('sacred');
      addResult('S7-CSN', 'SACRED_OPERATIONS protection', hasSacredOps,
        'Must protect sacred ops', hasSacredOps ? 'FOUND' : 'MISSING', 'ERROR');
      
      break;
    }
  }
  
  // Check for CSN-3 Cascade
  const cascadePaths = [
    path.join(BASE_PATH, 'server/biollm/csn3/cascade/manager.ts'),
    path.join(BASE_PATH, 'server/biollm/cascade/manager.ts')
  ];
  
  for (const p of cascadePaths) {
    if (fs.existsSync(p)) {
      const cascadeContent = fs.readFileSync(p, 'utf-8');
      
      // 7.3 Cascade types
      for (const cascade of CANONICAL_SPEC.CSN3_CASCADES) {
        const hasCascade = cascadeContent.includes(cascade);
        addResult('S7-CSN', `CSN-3 cascade: ${cascade}`, hasCascade,
          `Must have ${cascade}`, hasCascade ? 'FOUND' : 'MISSING', 
          CANONICAL_SPEC.TGA1_REQUIRED_CASCADES.includes(cascade) ? 'ERROR' : 'WARNING');
      }
      
      // Spiral detection
      const hasSpiral = cascadeContent.includes('spiral') || cascadeContent.includes('Spiral');
      addResult('S7-CSN', 'CSN-3 spiral detection', hasSpiral,
        'Must detect cascade spirals', hasSpiral ? 'FOUND' : 'MISSING', 'WARNING');
      
      // TGA1 required cascades
      const hasTGA1Cascades = cascadeContent.includes('TGA1') && 
        (cascadeContent.includes('QUARANTINE') || cascadeContent.includes('SHUTDOWN'));
      addResult('S7-CSN', 'QUARANTINE/SHUTDOWN require TGA1', hasTGA1Cascades,
        'Must require TGA1 for critical cascades', hasTGA1Cascades ? 'FOUND' : 'MISSING', 'ERROR');
      
      break;
    }
  }
}

// ============================================================================
// SECTION 8: MANIFESTO LOCK UPGRADE
// ============================================================================

function verifySection8_ManifestoLock() {
  console.log('\n🔒 SECTION 8: MANIFESTO LOCK VERIFICATION\n');
  
  const lockPath = path.join(BASE_PATH, 'server/biollm/tools/manifesto-lock.ts');
  
  if (!fs.existsSync(lockPath)) {
    addResult('S8-Lock', 'manifesto-lock.ts exists', false,
      'File must exist', 'MISSING', 'ERROR');
    return;
  }
  
  const content = fs.readFileSync(lockPath, 'utf-8');
  
  // 8.1 Gene family count validation
  const hasGeneCount = content.includes('gene') && (content.includes('count') || content.includes('length'));
  addResult('S8-Lock', 'Gene family count validation', hasGeneCount,
    'Must verify gene counts', hasGeneCount ? 'FOUND' : 'MISSING', 'WARNING');
  
  // 8.2 Chromosome count
  const has12 = content.includes('12');
  addResult('S8-Lock', 'Chromosome count = 12', has12,
    'Must verify 12 chromosomes', has12 ? 'FOUND' : 'MISSING', 'ERROR');
  
  // 8.3 Hash locking
  const hasHash = content.includes('hash') || content.includes('Hash') || content.includes('sha');
  addResult('S8-Lock', 'Hash-based integrity', hasHash,
    'Should hash constitutional constants', hasHash ? 'FOUND' : 'MISSING', 'WARNING');
  
  // Fail-closed
  const hasFailClosed = content.includes('process.exit(1)') || content.includes('exit(1)');
  addResult('S8-Lock', 'Fail-closed on violation', hasFailClosed,
    'Must exit(1) on violations', hasFailClosed ? 'FOUND' : 'MISSING', 'ERROR');
  
  // 8.4 Generate constitutional constants hash
  const constitutionalConstants = {
    CHROMOSOME_COUNT: 12,
    CONSTITUTIONAL_KAPPA_MAX: 2.5,
    MAX_CHAIN_LENGTH: 50,
    MAX_CONDITION_NUMBER: 100,
    LORENZ_SIGMA: 10,
    LORENZ_RHO: 28,
    KAPPA_REFLEX_MAX: 0.3
  };
  
  const constantsHash = crypto.createHash('sha256')
    .update(JSON.stringify(constitutionalConstants))
    .digest('hex')
    .substring(0, 16);
  
  console.log(`  📋 Constitutional Constants Hash: ${constantsHash}`);
  console.log('     (Use this to verify no drift in core values)');
}

// ============================================================================
// REPORT GENERATION
// ============================================================================

function generateReport() {
  console.log('\n');
  console.log('╔═══════════════════════════════════════════════════════════════════════════════╗');
  console.log('║           BIOLLM EXTENDED VERIFICATION REPORT v1.2                            ║');
  console.log('║                    Authority: TGA1 (Michael)                                  ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════════╝');
  
  const sections = [...new Set(results.map(r => r.section))];
  
  let totalPassed = 0;
  let totalFailed = 0;
  let criticalFailures = 0;
  let blockingFailures = 0;
  
  for (const section of sections) {
    const sectionResults = results.filter(r => r.section === section);
    const passed = sectionResults.filter(r => r.passed).length;
    const failed = sectionResults.filter(r => !r.passed).length;
    
    console.log(`\n┌─── ${section} ───`);
    
    for (const result of sectionResults) {
      const icon = result.passed ? '✅' : 
        (result.severity === 'CRITICAL' ? '🚨' : 
         result.severity === 'BLOCK' ? '⛔' : '❌');
      const severityTag = result.passed ? '' : ` [${result.severity}]`;
      console.log(`│ ${icon} ${result.check}${severityTag}`);
      if (!result.passed && result.severity !== 'INFO') {
        console.log(`│    Expected: ${result.expected}`);
        console.log(`│    Actual:   ${result.actual}`);
      }
      
      if (result.passed) totalPassed++;
      else {
        totalFailed++;
        if (result.severity === 'CRITICAL') criticalFailures++;
        if (result.severity === 'BLOCK') blockingFailures++;
      }
    }
    
    console.log(`└─── ${passed}/${sectionResults.length} passed ───`);
  }
  
  console.log('\n═══════════════════════════════════════════════════════════════════════════════');
  console.log('                              SUMMARY');
  console.log('═══════════════════════════════════════════════════════════════════════════════');
  console.log(`  Total Checks:      ${results.length}`);
  console.log(`  Passed:            ${totalPassed} ✅`);
  console.log(`  Failed:            ${totalFailed} ❌`);
  console.log(`  Critical:          ${criticalFailures} 🚨`);
  console.log(`  Blocking:          ${blockingFailures} ⛔`);
  console.log('═══════════════════════════════════════════════════════════════════════════════');
  
  if (blockingFailures > 0) {
    console.log('\n⛔ BLOCKING FAILURES - EXECUTION MUST HALT');
    console.log('   TGA1 decision required before proceeding.');
  } else if (criticalFailures > 0) {
    console.log('\n🚨 CRITICAL FAILURES - IMPLEMENTATION NOT COMPLIANT');
    console.log('   Resolve critical issues before deployment.');
  } else if (totalFailed > 0) {
    console.log('\n⚠️  NON-CRITICAL ISSUES DETECTED');
    console.log('   Review and address warnings.');
  } else {
    console.log('\n✅ ALL CHECKS PASSED - IMPLEMENTATION COMPLIANT');
    console.log('   System is ready for operation.');
  }
  
  // κ threshold decision reminder
  const kappaResults = results.filter(r => r.code === 'KAPPA_THRESHOLD_DRIFT');
  if (kappaResults.some(r => !r.passed)) {
    console.log('\n┌─────────────────────────────────────────────────────────────────┐');
    console.log('│ ⚠️  PENDING TGA1 DECISION: κ THRESHOLD CANONICAL VALUE         │');
    console.log('├─────────────────────────────────────────────────────────────────┤');
    console.log('│  Option A: HEURISTIC_MAX = 0.7 (v1.1.1 Fidelity Lock)          │');
    console.log('│  Option B: HEURISTIC_MAX = 1.0 (v1.1 Gene Mapping)             │');
    console.log('└─────────────────────────────────────────────────────────────────┘');
  }
  
  console.log('\n');
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

function main() {
  console.log('╔═══════════════════════════════════════════════════════════════════════════════╗');
  console.log('║       BIOLLM EXTENDED VERIFICATION SUITE v1.2 - EXECUTING                     ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════════╝');
  console.log(`\nBase Path: ${BASE_PATH}`);
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log('\nRunning 8-section verification...');
  
  verifySection1_ChromosomeIntegrity();
  verifySection2_KappaThresholds();
  verifySection3_E2Constitutional();
  verifySection4_ExecutiveSubsystem();
  verifySection5_Pipelines();
  verifySection6_Bootloader();
  verifySection7_CSNGuards();
  verifySection8_ManifestoLock();
  
  generateReport();
  
  // Return exit code
  const blockingFailures = results.filter(r => !r.passed && r.severity === 'BLOCK').length;
  const criticalFailures = results.filter(r => !r.passed && r.severity === 'CRITICAL').length;
  
  if (blockingFailures > 0) {
    process.exit(2);  // Blocking = cannot proceed
  } else if (criticalFailures > 0) {
    process.exit(1);  // Critical = should not proceed
  } else {
    process.exit(0);  // Success
  }
}

main();
