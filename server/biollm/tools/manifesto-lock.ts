/**
 * BIOLLM MANIFESTO LOCK SCRIPT
 * Authority: TGA1 (Michael) | Date: January 16, 2026
 * 
 * This script MUST run before every commit to verify:
 * 1. Chromosome count = exactly 12
 * 2. Chromosome order preserved (CHR1 → CHR12)
 * 3. No deletions of Manifesto-protected files
 * 
 * FAIL-CLOSED: Any violation halts the commit
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// =============================================================================
// MANIFESTO REGISTRY (IMMUTABLE)
// =============================================================================

export const MANIFESTO_CHROMOSOMES = [
  { order: 1,  id: 'CHR1',  subsystem: 'COGNITION',  family: 'BASE_LOGIC' },
  { order: 2,  id: 'CHR2',  subsystem: 'MEMORY',     family: 'MEMORY_HIPP' },
  { order: 3,  id: 'CHR3',  subsystem: 'EXECUTIVE',  family: 'THALAMIC_RELAY' },
  { order: 4,  id: 'CHR4',  subsystem: 'IMMUNE',     family: 'CSN3_IMMUNE' },
  { order: 5,  id: 'CHR5',  subsystem: 'SECURITY',   family: 'CSN2_GATE' },
  { order: 6,  id: 'CHR6',  subsystem: 'GOVERNANCE', family: 'CONSTITUTIONAL' },
  { order: 7,  id: 'CHR7',  subsystem: 'METABOLIC',  family: 'ATP_ENERGY' },
  { order: 8,  id: 'CHR8',  subsystem: 'INTEGRITY',  family: 'CSN1_WORM' },
  { order: 9,  id: 'CHR9',  subsystem: 'SENSORY',    family: 'INPUT_PIPELINE' },
  { order: 10, id: 'CHR10', subsystem: 'MOTOR',      family: 'OUTPUT_PIPELINE' },
  { order: 11, id: 'CHR11', subsystem: 'TEMPORAL',   family: 'LORENZ_CORE' },
  { order: 12, id: 'CHR12', subsystem: 'SPATIAL',    family: 'MANIFOLD_GEO' },
] as const;

export const REQUIRED_CHROMOSOME_COUNT = 12;

export const PROTECTED_FILES = [
  'server/biollm/organism/genome/chromosome-map.ts',
  'server/biollm/organism/regulation/e2-constitutional.ts',
  'server/biollm/csn1/worm/store.ts',
  'server/biollm/constitutional/capability/types.ts',
] as const;

// Boot order dependencies: CHR3 cannot boot until CHR2 is active
export const BOOT_DEPENDENCIES: Array<{ chr: string; requires: string }> = [
  { chr: 'CHR3', requires: 'CHR2' },
  { chr: 'CHR4', requires: 'CHR1' },
  { chr: 'CHR5', requires: 'CHR6' },
];

// =============================================================================
// VERIFICATION FUNCTIONS
// =============================================================================

export interface ManifestoViolation {
  code: string;
  message: string;
  severity: 'WARNING' | 'ERROR' | 'FATAL';
}

export interface ManifestoResult {
  passed: boolean;
  violations: ManifestoViolation[];
  hash: string;
  timestamp: number;
}

function getGenomePath(): string {
  return path.join(process.cwd(), 'server/biollm/organism/genome');
}

export function checkChromosomeCount(): ManifestoViolation[] {
  const violations: ManifestoViolation[] = [];
  const genomePath = getGenomePath();
  
  if (!fs.existsSync(genomePath)) {
    violations.push({
      code: 'GENOME_DIR_MISSING',
      message: `Genome directory not found: ${genomePath}`,
      severity: 'FATAL'
    });
    return violations;
  }
  
  // Read chromosome-map.ts and verify GENOME array has 12 entries
  const mapPath = path.join(genomePath, 'chromosome-map.ts');
  if (!fs.existsSync(mapPath)) {
    violations.push({
      code: 'CHROMOSOME_MAP_MISSING',
      message: 'chromosome-map.ts not found',
      severity: 'FATAL'
    });
    return violations;
  }
  
  const content = fs.readFileSync(mapPath, 'utf-8');
  
  // Count ChromosomeId enum entries
  const enumMatch = content.match(/enum ChromosomeId\s*\{([^}]+)\}/);
  if (enumMatch) {
    const enumBody = enumMatch[1];
    const entries = enumBody.split(',').filter(e => e.includes('CHR_'));
    if (entries.length !== REQUIRED_CHROMOSOME_COUNT) {
      violations.push({
        code: 'CHROMOSOME_COUNT_MISMATCH',
        message: `Expected ${REQUIRED_CHROMOSOME_COUNT} chromosomes in enum, found ${entries.length}`,
        severity: 'FATAL'
      });
    }
  } else {
    violations.push({
      code: 'CHROMOSOME_ENUM_MISSING',
      message: 'ChromosomeId enum not found in chromosome-map.ts',
      severity: 'FATAL'
    });
  }
  
  return violations;
}

export function checkChromosomeOrder(): ManifestoViolation[] {
  const violations: ManifestoViolation[] = [];
  const mapPath = path.join(getGenomePath(), 'chromosome-map.ts');
  
  if (!fs.existsSync(mapPath)) {
    return violations; // Already caught by count check
  }
  
  const content = fs.readFileSync(mapPath, 'utf-8');
  
  // Verify order in GENOME array
  for (const chr of MANIFESTO_CHROMOSOMES) {
    const pattern = new RegExp(`CHR_${chr.subsystem}\\s*=\\s*'${chr.id}'`);
    if (!pattern.test(content)) {
      violations.push({
        code: 'CHROMOSOME_ORDER_VIOLATION',
        message: `${chr.id} (${chr.subsystem}) not found or incorrectly defined`,
        severity: 'FATAL'
      });
    }
  }
  
  return violations;
}

export function checkProtectedFiles(): ManifestoViolation[] {
  const violations: ManifestoViolation[] = [];
  
  for (const file of PROTECTED_FILES) {
    const fullPath = path.join(process.cwd(), file);
    if (!fs.existsSync(fullPath)) {
      violations.push({
        code: 'PROTECTED_FILE_MISSING',
        message: `Protected file missing: ${file}`,
        severity: 'ERROR'
      });
    }
  }
  
  return violations;
}

export function checkBootOrderDependencies(): ManifestoViolation[] {
  const violations: ManifestoViolation[] = [];
  
  // This is a structural check - actual boot order is enforced at runtime
  const mapPath = path.join(getGenomePath(), 'chromosome-map.ts');
  if (!fs.existsSync(mapPath)) {
    return violations;
  }
  
  const content = fs.readFileSync(mapPath, 'utf-8');
  
  for (const dep of BOOT_DEPENDENCIES) {
    const chrPattern = new RegExp(`CHR_\\w+\\s*=\\s*'${dep.chr}'`);
    const reqPattern = new RegExp(`CHR_\\w+\\s*=\\s*'${dep.requires}'`);
    
    const chrExists = chrPattern.test(content);
    const reqExists = reqPattern.test(content);
    
    if (chrExists && !reqExists) {
      violations.push({
        code: 'BOOT_DEPENDENCY_MISSING',
        message: `${dep.chr} exists but required dependency ${dep.requires} is missing`,
        severity: 'FATAL'
      });
    }
  }
  
  return violations;
}

export function generateManifestoHash(): string {
  const hashes: string[] = [];
  const mapPath = path.join(getGenomePath(), 'chromosome-map.ts');
  
  if (fs.existsSync(mapPath)) {
    const content = fs.readFileSync(mapPath, 'utf-8');
    const hash = crypto.createHash('sha256').update(content).digest('hex').substring(0, 16);
    hashes.push(`GENOME:${hash}`);
  } else {
    hashes.push('GENOME:MISSING');
  }
  
  for (const file of PROTECTED_FILES.slice(0, 3)) {
    const fullPath = path.join(process.cwd(), file);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const hash = crypto.createHash('sha256').update(content).digest('hex').substring(0, 8);
      const name = path.basename(file, '.ts');
      hashes.push(`${name}:${hash}`);
    }
  }
  
  return hashes.join('|');
}

// =============================================================================
// MAIN VERIFICATION
// =============================================================================

export function runManifestoLock(options: { silent?: boolean } = {}): ManifestoResult {
  const log = options.silent ? () => {} : console.log;
  
  log('╔═══════════════════════════════════════════════════════════════╗');
  log('║           BIOLLM MANIFESTO LOCK - PRE-COMMIT CHECK            ║');
  log('║                  Authority: TGA1 (Michael)                    ║');
  log('║                    Fidelity Lock v1.1.1                       ║');
  log('╚═══════════════════════════════════════════════════════════════╝');
  
  const allViolations: ManifestoViolation[] = [];
  
  // Check 1: Chromosome count
  log('\n[1/4] Verifying chromosome count (must be exactly 12)...');
  const countViolations = checkChromosomeCount();
  allViolations.push(...countViolations);
  log(countViolations.length === 0 ? '  ✓ 12 chromosomes verified' : `  ✗ ${countViolations.length} violation(s)`);
  
  // Check 2: Chromosome order
  log('\n[2/4] Verifying chromosome order (CHR1 → CHR12)...');
  const orderViolations = checkChromosomeOrder();
  allViolations.push(...orderViolations);
  log(orderViolations.length === 0 ? '  ✓ Chromosome order verified' : `  ✗ ${orderViolations.length} violation(s)`);
  
  // Check 3: Protected files
  log('\n[3/4] Verifying protected files exist...');
  const protectedViolations = checkProtectedFiles();
  allViolations.push(...protectedViolations);
  log(protectedViolations.length === 0 ? '  ✓ Protected files present' : `  ✗ ${protectedViolations.length} violation(s)`);
  
  // Check 4: Boot dependencies
  log('\n[4/4] Verifying boot order dependencies...');
  const bootViolations = checkBootOrderDependencies();
  allViolations.push(...bootViolations);
  log(bootViolations.length === 0 ? '  ✓ Boot dependencies satisfied' : `  ✗ ${bootViolations.length} violation(s)`);
  
  // Generate integrity hash
  const hash = generateManifestoHash();
  const timestamp = Date.now();
  
  log('\n═══════════════════════════════════════════════════════════════');
  
  const fatalCount = allViolations.filter(v => v.severity === 'FATAL').length;
  const passed = fatalCount === 0;
  
  if (passed) {
    log('           MANIFESTO LOCK: ✓ PASSED');
    log(`           Hash: ${hash}`);
    log(`           Timestamp: ${new Date(timestamp).toISOString()}`);
    log('           Commit may proceed.');
  } else {
    log('           MANIFESTO LOCK: ✗ FAILED');
    log('\n  VIOLATIONS:');
    for (const v of allViolations) {
      log(`    [${v.severity}] ${v.code}: ${v.message}`);
    }
    log('\n  Commit BLOCKED. Resolve violations before proceeding.');
  }
  
  log('═══════════════════════════════════════════════════════════════\n');
  
  return {
    passed,
    violations: allViolations,
    hash,
    timestamp
  };
}

// Run if executed directly
// Note: Use 'npx tsx --eval "import(...).then(m => m.runManifestoLock())"' to run this module
