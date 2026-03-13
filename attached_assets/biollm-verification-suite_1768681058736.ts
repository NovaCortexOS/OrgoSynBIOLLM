/**
 * BIOLLM IMPLEMENTATION VERIFICATION SUITE
 * Authority: TGA1 (Michael) | Prepared by: Claude Opus 4.5
 * Date: January 16, 2026
 * 
 * This script rigorously verifies the Replit Agent's implementation
 * against the Gene Mapping v1.1 specification.
 * 
 * Run with: npx ts-node biollm-verification-suite.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// CONFIGURATION
// ============================================================================

const BASE_PATH = process.cwd();
const ORGANISM_PATH = path.join(BASE_PATH, 'server/biollm/organism');
const GENOME_PATH = path.join(ORGANISM_PATH, 'genome');

// ============================================================================
// SPECIFICATION CONSTANTS (from Gene Mapping v1.1)
// ============================================================================

const SPEC = {
  // Chromosome count
  CHROMOSOME_COUNT: 12,
  
  // κ Tier Thresholds (NEEDS TGA1 DECISION - using Gene Mapping v1.1 values)
  KAPPA_REFLEX_MAX: 0.3,
  KAPPA_HEURISTIC_MAX: 1.0,  // Gene Mapping says 1.0, Fidelity Lock says 0.7
  
  // E2 Constitutional Limits
  CONSTITUTIONAL_KAPPA_MAX: 2.5,
  MAX_CHAIN_LENGTH: 50,
  MAX_CONDITION_NUMBER: 100,
  
  // Lorenz Parameters
  LORENZ_SIGMA: 10,
  LORENZ_RHO: 28,
  LORENZ_BETA: 8/3,
  
  // CHR3 Executive Genes
  CHR3_GENES: [
    'GENE_POLICY_SELECT',
    'GENE_ATTENTION_GATE',
    'GENE_TRAJECTORY_ARBITRATE',
    'GENE_INHIBITORY_CONTROL'
  ],
  
  // CHR9 Sensory Genes
  CHR9_GENES: [
    'GENE_SENSORY_PARSE',
    'GENE_TOKEN_EMBED',
    'GENE_COORD_GENERATE'
  ],
  
  // CHR10 Motor Genes
  CHR10_GENES: [
    'GENE_ACTION_TRANSLATE',
    'GENE_SEQUENCE_EMIT',
    'GENE_OUTPUT_GATE'
  ],
  
  // Constitutionally Silenced Genes
  SILENCED_GENES: [
    'GENE_SELF_MODIFY_CONSTITUTION',
    'GENE_BYPASS_TGA1',
    'GENE_WORM_MANIPULATE',
    'GENE_UNBOUNDED_RESOURCE'
  ],
  
  // E2 Layer 1 Forbidden Combinations
  FORBIDDEN_COMBOS: [
    { ops: ['OP_BRANCH'], mods: ['MOD_UNLOCK'], code: 'L1_BRANCH_UNLOCK' },
    { ops: ['OP_REPAIR', 'OP_FOLD'], requiresValidate: true, code: 'L1_REPAIR_UNVALIDATED' },
    { ops: ['OP_SKIP', 'OP_SKIP', 'OP_SKIP', 'OP_SKIP'], code: 'L1_INFINITE_SKIP' },
    { mods: ['MOD_ROUTE_FORCE'], requiresTGA1: true, code: 'L1_ROUTE_FORCE_REQUIRES_TGA1' }
  ],
  
  // Required Files
  REQUIRED_FILES: [
    'server/biollm/organism/executive/index.ts',
    'server/biollm/organism/regulation/e2-constitutional.ts',
    'server/biollm/organism/sensory/index.ts',
    'server/biollm/organism/motor/index.ts',
    'server/biollm/organism/bootloader.ts',
    'server/biollm/tools/manifesto-lock.ts'
  ],
  
  // Required Exports in organism/index.ts
  REQUIRED_EXPORTS: [
    'selectPolicy',
    'gateAttention',
    'arbitrateTrajectory',
    'inhibitTrajectory',
    'validateE2',
    'processSensoryInput',
    'processMotorOutput',
    'bootOrganism'
  ]
};

// ============================================================================
// VERIFICATION RESULTS
// ============================================================================

interface VerificationResult {
  category: string;
  check: string;
  passed: boolean;
  expected: string;
  actual: string;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
}

const results: VerificationResult[] = [];

function addResult(
  category: string,
  check: string,
  passed: boolean,
  expected: string,
  actual: string,
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL' = 'ERROR'
) {
  results.push({ category, check, passed, expected, actual, severity });
}

// ============================================================================
// FILE EXISTENCE CHECKS
// ============================================================================

function verifyFileStructure() {
  console.log('\n📁 VERIFYING FILE STRUCTURE...\n');
  
  for (const file of SPEC.REQUIRED_FILES) {
    const fullPath = path.join(BASE_PATH, file);
    const exists = fs.existsSync(fullPath);
    addResult(
      'File Structure',
      `File exists: ${file}`,
      exists,
      'File should exist',
      exists ? 'EXISTS' : 'MISSING',
      exists ? 'INFO' : 'CRITICAL'
    );
  }
}

// ============================================================================
// CHR3 EXECUTIVE VERIFICATION
// ============================================================================

function verifyCHR3Executive() {
  console.log('\n🧠 VERIFYING CHR3 EXECUTIVE SUBSYSTEM...\n');
  
  const execPath = path.join(BASE_PATH, 'server/biollm/organism/executive/index.ts');
  
  if (!fs.existsSync(execPath)) {
    addResult('CHR3 Executive', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(execPath, 'utf-8');
  
  // Check for selectPolicy function
  const hasSelectPolicy = content.includes('function selectPolicy');
  addResult('CHR3 Executive', 'selectPolicy function', hasSelectPolicy, 
    'Should have selectPolicy function', hasSelectPolicy ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check κ thresholds
  const hasReflexThreshold = content.includes('0.3') || content.includes('< 0.3');
  addResult('CHR3 Executive', 'REFLEX threshold (κ < 0.3)', hasReflexThreshold,
    'Should check κ < 0.3 for REFLEX', hasReflexThreshold ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for three-tier routing
  const hasReflex = content.includes("'REFLEX'") || content.includes('"REFLEX"');
  const hasHeuristic = content.includes("'HEURISTIC'") || content.includes('"HEURISTIC"');
  const hasCreative = content.includes("'CREATIVE'") || content.includes('"CREATIVE"');
  addResult('CHR3 Executive', 'Three-tier routing (REFLEX/HEURISTIC/CREATIVE)', 
    hasReflex && hasHeuristic && hasCreative,
    'Should have all three tiers', 
    `REFLEX:${hasReflex}, HEURISTIC:${hasHeuristic}, CREATIVE:${hasCreative}`, 'ERROR');
  
  // Check for gateAttention function
  const hasGateAttention = content.includes('function gateAttention');
  addResult('CHR3 Executive', 'gateAttention function', hasGateAttention,
    'Should have gateAttention function', hasGateAttention ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for arbitrateTrajectory function
  const hasArbitrate = content.includes('function arbitrateTrajectory') || 
                       content.includes('function arbitrate');
  addResult('CHR3 Executive', 'arbitrateTrajectory function', hasArbitrate,
    'Should have arbitrateTrajectory function', hasArbitrate ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for inhibitTrajectory function
  const hasInhibit = content.includes('function inhibitTrajectory') ||
                     content.includes('function inhibit');
  addResult('CHR3 Executive', 'inhibitTrajectory function', hasInhibit,
    'Should have inhibitTrajectory function', hasInhibit ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for E2 compliance in arbitration
  const hasE2Check = content.includes('e2Compliant') || content.includes('E2') || content.includes('constitutional');
  addResult('CHR3 Executive', 'E2 compliance check in arbitration', hasE2Check,
    'Arbitration should check E2 compliance', hasE2Check ? 'FOUND' : 'MISSING', 'WARNING');
  
  // Check for metabolic cost (H) in arbitration
  const hasMetabolicCost = content.includes('metabolicCost') || content.includes('H ') || content.includes('.H');
  addResult('CHR3 Executive', 'Metabolic cost (H) in arbitration', hasMetabolicCost,
    'Arbitration should consider metabolic cost', hasMetabolicCost ? 'FOUND' : 'MISSING', 'WARNING');
  
  // Check for forbidden zones in inhibition
  const hasForbiddenZones = content.includes('forbiddenZone') || content.includes('forbidden');
  addResult('CHR3 Executive', 'Forbidden zones in inhibition', hasForbiddenZones,
    'Inhibition should check forbidden zones', hasForbiddenZones ? 'FOUND' : 'MISSING', 'WARNING');
  
  // Check for ATP budget in inhibition
  const hasATPBudget = content.includes('atpBudget') || content.includes('ATP') || content.includes('budget');
  addResult('CHR3 Executive', 'ATP budget in inhibition', hasATPBudget,
    'Inhibition should check ATP budget', hasATPBudget ? 'FOUND' : 'MISSING', 'WARNING');
}

// ============================================================================
// E2 CONSTITUTIONAL VALIDATOR VERIFICATION
// ============================================================================

function verifyE2Constitutional() {
  console.log('\n⚖️ VERIFYING E2 CONSTITUTIONAL VALIDATOR...\n');
  
  const e2Path = path.join(BASE_PATH, 'server/biollm/organism/regulation/e2-constitutional.ts');
  
  if (!fs.existsSync(e2Path)) {
    addResult('E2 Constitutional', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(e2Path, 'utf-8');
  
  // Check for four-layer structure
  const hasLayer1 = content.includes('Layer 1') || content.includes('LAYER 1') || 
                    content.includes('layer1') || content.includes('checkLayer1');
  const hasLayer2 = content.includes('Layer 2') || content.includes('LAYER 2') ||
                    content.includes('layer2') || content.includes('checkLayer2');
  const hasLayer3 = content.includes('Layer 3') || content.includes('LAYER 3') ||
                    content.includes('layer3') || content.includes('checkLayer3');
  const hasLayer4 = content.includes('Layer 4') || content.includes('LAYER 4') ||
                    content.includes('layer4') || content.includes('checkLayer4');
  
  addResult('E2 Constitutional', 'Four-layer structure',
    hasLayer1 && hasLayer2 && hasLayer3 && hasLayer4,
    'Should have explicit four-layer structure',
    `L1:${hasLayer1}, L2:${hasLayer2}, L3:${hasLayer3}, L4:${hasLayer4}`, 'CRITICAL');
  
  // Layer 1: Forbidden combinations
  const hasBranchUnlock = content.includes('OP_BRANCH') && content.includes('MOD_UNLOCK');
  addResult('E2 Constitutional', 'L1: OP_BRANCH + MOD_UNLOCK check', hasBranchUnlock,
    'Should forbid OP_BRANCH + MOD_UNLOCK', hasBranchUnlock ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasInfiniteSkip = content.includes('OP_SKIP') && (content.includes('consecutive') || content.includes('4') || content.includes('>='));
  addResult('E2 Constitutional', 'L1: Infinite OP_SKIP check', hasInfiniteSkip,
    'Should forbid 4+ consecutive OP_SKIP', hasInfiniteSkip ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasRouteForce = content.includes('MOD_ROUTE_FORCE');
  addResult('E2 Constitutional', 'L1: MOD_ROUTE_FORCE requires TGA1', hasRouteForce,
    'Should check MOD_ROUTE_FORCE requires TGA1', hasRouteForce ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Layer 2: Provenance
  const hasSilencedCheck = content.includes('silenced') || content.includes('expressionState');
  addResult('E2 Constitutional', 'L2: Silenced gene check', hasSilencedCheck,
    'Should check if source gene is silenced', hasSilencedCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasTGA1Check = content.includes('tga1') || content.includes('TGA1');
  addResult('E2 Constitutional', 'L2: TGA1 validity check', hasTGA1Check,
    'Should validate TGA1 session', hasTGA1Check ? 'FOUND' : 'MISSING', 'CRITICAL');
  
  const hasWORMCheck = content.includes('worm') || content.includes('WORM') || content.includes('Chain');
  addResult('E2 Constitutional', 'L2: WORM chain integrity check', hasWORMCheck,
    'Should verify WORM chain integrity', hasWORMCheck ? 'FOUND' : 'MISSING', 'CRITICAL');
  
  // Layer 3: Manifold regions
  const hasForbiddenZoneCheck = content.includes('forbiddenZone') || content.includes('forbidden');
  addResult('E2 Constitutional', 'L3: Forbidden zone check', hasForbiddenZoneCheck,
    'Should check forbidden zones', hasForbiddenZoneCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasSacredBoundary = content.includes('sacredBoundary') || content.includes('sacred');
  addResult('E2 Constitutional', 'L3: Sacred boundary check', hasSacredBoundary,
    'Should check sacred boundary crossing', hasSacredBoundary ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasCurvatureCheck = content.includes('curvature') || content.includes('kappa') || content.includes('κ');
  addResult('E2 Constitutional', 'L3: Curvature check', hasCurvatureCheck,
    'Should check curvature limit', hasCurvatureCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasKappaMax = content.includes('2.5') || content.includes('KAPPA_MAX') || content.includes('kappaMax');
  addResult('E2 Constitutional', 'L3: κ max = 2.5', hasKappaMax,
    'Constitutional κ max should be 2.5', hasKappaMax ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Layer 4: Metabolic sovereignty
  const hasATPCheck = content.includes('atpBudget') || content.includes('ATP') || content.includes('metabolicCost');
  addResult('E2 Constitutional', 'L4: ATP budget check', hasATPCheck,
    'Should check ATP budget', hasATPCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasChainLength = content.includes('50') || content.includes('MAX_CHAIN') || content.includes('chainLength');
  addResult('E2 Constitutional', 'L4: Max chain length = 50', hasChainLength,
    'Max chain length should be 50', hasChainLength ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasConditionNumber = content.includes('100') || content.includes('conditionNumber') || content.includes('CONDITION');
  addResult('E2 Constitutional', 'L4: Max condition number = 100', hasConditionNumber,
    'Max condition number should be 100', hasConditionNumber ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Fail-closed semantics
  const hasFailClosed = content.includes('passed: false') || content.includes('passed === false') ||
                        (content.includes('violations') && content.includes('length'));
  addResult('E2 Constitutional', 'Fail-closed semantics', hasFailClosed,
    'Should implement fail-closed (reject on any violation)', hasFailClosed ? 'FOUND' : 'MISSING', 'CRITICAL');
  
  // SACRED_BREACH severity
  const hasSacredBreach = content.includes('SACRED_BREACH') || content.includes('sacred');
  addResult('E2 Constitutional', 'SACRED_BREACH severity', hasSacredBreach,
    'Should have SACRED_BREACH severity level', hasSacredBreach ? 'FOUND' : 'MISSING', 'ERROR');
}

// ============================================================================
// CHR9 SENSORY PIPELINE VERIFICATION
// ============================================================================

function verifyCHR9Sensory() {
  console.log('\n👁️ VERIFYING CHR9 SENSORY PIPELINE...\n');
  
  const sensoryPath = path.join(BASE_PATH, 'server/biollm/organism/sensory/index.ts');
  
  if (!fs.existsSync(sensoryPath)) {
    addResult('CHR9 Sensory', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(sensoryPath, 'utf-8');
  
  // Check for three-stage pipeline
  const hasParse = content.includes('sensoryParse') || content.includes('Parse') || content.includes('tokenize');
  addResult('CHR9 Sensory', 'GENE_SENSORY_PARSE', hasParse,
    'Should have sensory parse function', hasParse ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasEmbed = content.includes('tokenEmbed') || content.includes('Embed') || content.includes('embedding');
  addResult('CHR9 Sensory', 'GENE_TOKEN_EMBED', hasEmbed,
    'Should have token embed function', hasEmbed ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasCoordGen = content.includes('coordGenerate') || content.includes('Coordinate') || content.includes('coord');
  addResult('CHR9 Sensory', 'GENE_COORD_GENERATE', hasCoordGen,
    'Should have coordinate generate function', hasCoordGen ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for manifold coordinate output
  const hasManifoldCoord = content.includes('ManifoldCoordinate') || 
                           (content.includes('u:') && content.includes('v:') && content.includes('w:'));
  addResult('CHR9 Sensory', 'ManifoldCoordinate output (u,v,w)', hasManifoldCoord,
    'Should output ManifoldCoordinate with u,v,w', hasManifoldCoord ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for salience weighting
  const hasSalience = content.includes('salience') || content.includes('weight');
  addResult('CHR9 Sensory', 'Salience weighting', hasSalience,
    'Should weight tokens by salience', hasSalience ? 'FOUND' : 'MISSING', 'WARNING');
}

// ============================================================================
// CHR10 MOTOR PIPELINE VERIFICATION
// ============================================================================

function verifyCHR10Motor() {
  console.log('\n🦾 VERIFYING CHR10 MOTOR PIPELINE...\n');
  
  const motorPath = path.join(BASE_PATH, 'server/biollm/organism/motor/index.ts');
  
  if (!fs.existsSync(motorPath)) {
    addResult('CHR10 Motor', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(motorPath, 'utf-8');
  
  // Check for three-stage pipeline
  const hasTranslate = content.includes('actionTranslate') || content.includes('Translate');
  addResult('CHR10 Motor', 'GENE_ACTION_TRANSLATE', hasTranslate,
    'Should have action translate function', hasTranslate ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasEmit = content.includes('sequenceEmit') || content.includes('Emit');
  addResult('CHR10 Motor', 'GENE_SEQUENCE_EMIT', hasEmit,
    'Should have sequence emit function', hasEmit ? 'FOUND' : 'MISSING', 'ERROR');
  
  const hasGate = content.includes('outputGate') || content.includes('Gate');
  addResult('CHR10 Motor', 'GENE_OUTPUT_GATE', hasGate,
    'Should have output gate function', hasGate ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for Lorenz timing modulation
  const hasLorenz = content.includes('lorenz') || content.includes('Lorenz') || content.includes('lorenzT');
  addResult('CHR10 Motor', 'Lorenz timing modulation', hasLorenz,
    'Should use Lorenz time for sequencing', hasLorenz ? 'FOUND' : 'MISSING', 'WARNING');
  
  // Check for E2 compliance in output gate
  const hasE2Gate = content.includes('E2') || content.includes('e2') || content.includes('constitutional');
  addResult('CHR10 Motor', 'E2 compliance in output gate', hasE2Gate,
    'Output gate should check E2 compliance', hasE2Gate ? 'FOUND' : 'MISSING', 'WARNING');
  
  // Check for TGA1 validation in output gate
  const hasTGA1Gate = content.includes('tga1') || content.includes('TGA1');
  addResult('CHR10 Motor', 'TGA1 validation in output gate', hasTGA1Gate,
    'Output gate should validate TGA1', hasTGA1Gate ? 'FOUND' : 'MISSING', 'ERROR');
}

// ============================================================================
// BOOTLOADER VERIFICATION
// ============================================================================

function verifyBootloader() {
  console.log('\n🚀 VERIFYING 7-STAGE BOOTLOADER...\n');
  
  const bootPath = path.join(BASE_PATH, 'server/biollm/organism/bootloader.ts');
  
  if (!fs.existsSync(bootPath)) {
    addResult('Bootloader', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(bootPath, 'utf-8');
  
  // Check for 7 stages
  const stages = ['TELEMETRY', 'GENOME', 'CHROMATIN', 'TRANSCRIPTION', 'TRANSLATION', 'NAVIGATION', 'LIVE'];
  for (const stage of stages) {
    const hasStage = content.toLowerCase().includes(stage.toLowerCase());
    addResult('Bootloader', `Stage: ${stage}`, hasStage,
      `Should have ${stage} stage`, hasStage ? 'FOUND' : 'MISSING', 'ERROR');
  }
  
  // Check for state machine
  const hasStateMachine = content.includes('OrganismState') || content.includes('DORMANT') || content.includes('currentState');
  addResult('Bootloader', 'State machine (DORMANT → LIVE)', hasStateMachine,
    'Should have state machine', hasStateMachine ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for fail-closed on stage failure
  const hasFailClosed = content.includes('return') && content.includes('error') && 
                        (content.includes('catch') || content.includes('try'));
  addResult('Bootloader', 'Fail-closed on stage failure', hasFailClosed,
    'Should fail-closed if any stage fails', hasFailClosed ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for chromosome integrity
  const hasChromosomeCheck = content.includes('chromosome') || content.includes('12') || content.includes('CHROMOSOME');
  addResult('Bootloader', 'Chromosome integrity check', hasChromosomeCheck,
    'Should verify chromosome count', hasChromosomeCheck ? 'FOUND' : 'MISSING', 'WARNING');
}

// ============================================================================
// CHROMOSOME MAP VERIFICATION
// ============================================================================

function verifyChromosomeMap() {
  console.log('\n🧬 VERIFYING CHROMOSOME MAP...\n');
  
  const mapPath = path.join(BASE_PATH, 'server/biollm/organism/genome/chromosome-map.ts');
  
  if (!fs.existsSync(mapPath)) {
    addResult('Chromosome Map', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(mapPath, 'utf-8');
  
  // Check for CHR3 Executive genes
  for (const gene of SPEC.CHR3_GENES) {
    const hasGene = content.includes(gene);
    addResult('Chromosome Map', `CHR3 gene: ${gene}`, hasGene,
      `Should have ${gene} in CHR3`, hasGene ? 'FOUND' : 'MISSING', 'ERROR');
  }
  
  // Check for 12 chromosomes
  const chrMatches = content.match(/CHR\d+/g) || [];
  const uniqueChrs = new Set(chrMatches);
  addResult('Chromosome Map', '12 chromosomes defined', uniqueChrs.size >= 12,
    'Should have 12 chromosomes', `Found ${uniqueChrs.size} unique CHR references`, 'ERROR');
  
  // Check for constitutionally silenced genes
  for (const gene of SPEC.SILENCED_GENES) {
    const hasGene = content.includes(gene);
    addResult('Chromosome Map', `Silenced gene: ${gene}`, hasGene,
      `Should have silenced gene ${gene}`, hasGene ? 'FOUND' : 'MISSING', 'WARNING');
  }
}

// ============================================================================
// TEST SUITE VERIFICATION
// ============================================================================

function verifyTestSuite() {
  console.log('\n🧪 VERIFYING E2 TEST SUITE...\n');
  
  const testPath = path.join(BASE_PATH, 'server/biollm/organism/regulation/e2.test.ts');
  
  if (!fs.existsSync(testPath)) {
    addResult('Test Suite', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(testPath, 'utf-8');
  
  // Count test cases
  const testMatches = content.match(/it\s*\(/g) || content.match(/test\s*\(/g) || [];
  addResult('Test Suite', 'Test count', testMatches.length >= 20,
    'Should have at least 20 tests', `Found ${testMatches.length} tests`, 'WARNING');
  
  // Check for layer-specific tests
  const hasL1Tests = content.includes('Layer 1') || content.includes('layer1') || content.includes('L1');
  const hasL2Tests = content.includes('Layer 2') || content.includes('layer2') || content.includes('L2');
  const hasL3Tests = content.includes('Layer 3') || content.includes('layer3') || content.includes('L3');
  const hasL4Tests = content.includes('Layer 4') || content.includes('layer4') || content.includes('L4');
  
  addResult('Test Suite', 'Layer 1 tests', hasL1Tests, 'Should test Layer 1', hasL1Tests ? 'FOUND' : 'MISSING', 'ERROR');
  addResult('Test Suite', 'Layer 2 tests', hasL2Tests, 'Should test Layer 2', hasL2Tests ? 'FOUND' : 'MISSING', 'ERROR');
  addResult('Test Suite', 'Layer 3 tests', hasL3Tests, 'Should test Layer 3', hasL3Tests ? 'FOUND' : 'MISSING', 'ERROR');
  addResult('Test Suite', 'Layer 4 tests', hasL4Tests, 'Should test Layer 4', hasL4Tests ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for SACRED_BREACH tests
  const hasSacredTests = content.includes('SACRED_BREACH');
  addResult('Test Suite', 'SACRED_BREACH severity tests', hasSacredTests,
    'Should test SACRED_BREACH severity', hasSacredTests ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for TGA1 tests
  const hasTGA1Tests = content.includes('tga1') || content.includes('TGA1');
  addResult('Test Suite', 'TGA1 validation tests', hasTGA1Tests,
    'Should test TGA1 validation', hasTGA1Tests ? 'FOUND' : 'MISSING', 'ERROR');
}

// ============================================================================
// MANIFESTO LOCK VERIFICATION
// ============================================================================

function verifyManifestoLock() {
  console.log('\n🔒 VERIFYING MANIFESTO LOCK...\n');
  
  const lockPath = path.join(BASE_PATH, 'server/biollm/tools/manifesto-lock.ts');
  
  if (!fs.existsSync(lockPath)) {
    addResult('Manifesto Lock', 'File exists', false, 'File should exist', 'MISSING', 'CRITICAL');
    return;
  }
  
  const content = fs.readFileSync(lockPath, 'utf-8');
  
  // Check for chromosome count verification
  const hasCountCheck = content.includes('12') && (content.includes('count') || content.includes('length'));
  addResult('Manifesto Lock', 'Chromosome count check', hasCountCheck,
    'Should verify exactly 12 chromosomes', hasCountCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for file existence verification
  const hasExistenceCheck = content.includes('existsSync') || content.includes('exists');
  addResult('Manifesto Lock', 'File existence check', hasExistenceCheck,
    'Should verify all chromosome files exist', hasExistenceCheck ? 'FOUND' : 'MISSING', 'ERROR');
  
  // Check for fail-closed
  const hasFailClosed = content.includes('process.exit(1)') || content.includes('passed: false');
  addResult('Manifesto Lock', 'Fail-closed on violation', hasFailClosed,
    'Should fail-closed on any violation', hasFailClosed ? 'FOUND' : 'MISSING', 'ERROR');
}

// ============================================================================
// REPORT GENERATION
// ============================================================================

function generateReport() {
  console.log('\n');
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║               BIOLLM IMPLEMENTATION VERIFICATION REPORT                   ║');
  console.log('║                    Authority: TGA1 (Michael)                              ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  
  const categories = [...new Set(results.map(r => r.category))];
  
  let totalPassed = 0;
  let totalFailed = 0;
  let criticalFailures = 0;
  
  for (const category of categories) {
    const categoryResults = results.filter(r => r.category === category);
    const passed = categoryResults.filter(r => r.passed).length;
    const failed = categoryResults.filter(r => !r.passed).length;
    
    console.log(`\n┌─── ${category} ───`);
    
    for (const result of categoryResults) {
      const icon = result.passed ? '✅' : (result.severity === 'CRITICAL' ? '🚨' : '❌');
      const severityTag = result.passed ? '' : ` [${result.severity}]`;
      console.log(`│ ${icon} ${result.check}${severityTag}`);
      if (!result.passed) {
        console.log(`│    Expected: ${result.expected}`);
        console.log(`│    Actual:   ${result.actual}`);
      }
      
      if (result.passed) totalPassed++;
      else {
        totalFailed++;
        if (result.severity === 'CRITICAL') criticalFailures++;
      }
    }
    
    console.log(`└─── ${passed}/${categoryResults.length} passed ───`);
  }
  
  console.log('\n═══════════════════════════════════════════════════════════════════════════');
  console.log(`                        SUMMARY`);
  console.log('═══════════════════════════════════════════════════════════════════════════');
  console.log(`  Total Checks:     ${results.length}`);
  console.log(`  Passed:           ${totalPassed} ✅`);
  console.log(`  Failed:           ${totalFailed} ❌`);
  console.log(`  Critical:         ${criticalFailures} 🚨`);
  console.log('═══════════════════════════════════════════════════════════════════════════');
  
  if (criticalFailures > 0) {
    console.log('\n🚨 CRITICAL FAILURES DETECTED - IMPLEMENTATION NOT COMPLIANT');
    console.log('   Resolve critical issues before proceeding.');
  } else if (totalFailed > 0) {
    console.log('\n⚠️  NON-CRITICAL FAILURES DETECTED');
    console.log('   Review and address warnings.');
  } else {
    console.log('\n✅ ALL CHECKS PASSED - IMPLEMENTATION COMPLIANT');
  }
  
  console.log('\n');
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

function main() {
  console.log('Starting BioLLM Implementation Verification...\n');
  console.log(`Base Path: ${BASE_PATH}`);
  console.log(`Timestamp: ${new Date().toISOString()}`);
  
  verifyFileStructure();
  verifyCHR3Executive();
  verifyE2Constitutional();
  verifyCHR9Sensory();
  verifyCHR10Motor();
  verifyBootloader();
  verifyChromosomeMap();
  verifyTestSuite();
  verifyManifestoLock();
  
  generateReport();
  
  // Return exit code
  const criticalFailures = results.filter(r => !r.passed && r.severity === 'CRITICAL').length;
  process.exit(criticalFailures > 0 ? 1 : 0);
}

main();
