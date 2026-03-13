/**
 * CSN-1 Structural Sentinel - Verification Tests
 * ================================================
 */

import {
  CSN1Node,
  createDefaultCSN1,
  getCSN1,
  resetCSN1,
  BIOLLM_CONSTITUTION,
} from './index';
import {
  isWithinSacredBoundary,
  requiresTGA1Authority,
  HealthState,
  SubsystemClass,
  MismatchType,
  MismatchSeverity,
  CognitiveMode,
  createEpochMs,
  GovernanceTier,
} from './types/primitives';
import { WORMEventType } from './worm/types';
import { sha256 } from './crypto';
import { EmergencySeverity } from './emergency/system';

// ============================================================================
// TEST UTILITIES
// ============================================================================

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  durationMs: number;
}

const results: TestResult[] = [];

async function test(name: string, fn: () => boolean | Promise<boolean>): Promise<void> {
  const start = Date.now();
  try {
    const passed = await fn();
    results.push({
      name,
      passed,
      durationMs: Date.now() - start,
    });
  } catch (error) {
    results.push({
      name,
      passed: false,
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - start,
    });
  }
}

function printResults(): void {
  console.log('\n=== CSN-1 Verification Tests ===\n');
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  for (const result of results) {
    const status = result.passed ? '✓' : '✗';
    const color = result.passed ? '\x1b[32m' : '\x1b[31m';
    console.log(`${color}${status}\x1b[0m ${result.name} (${result.durationMs}ms)`);
    if (result.error) {
      console.log(`  Error: ${result.error}`);
    }
  }
  
  console.log(`\nTotal: ${passed} passed, ${failed} failed\n`);
}

// ============================================================================
// TESTS
// ============================================================================

export async function runCSN1Tests(): Promise<{ passed: number; failed: number }> {
  results.length = 0; // Reset results
  
  // Reset singleton
  resetCSN1();

  // -------------------------------------------------------------------------
  // TYPE SYSTEM TESTS
  // -------------------------------------------------------------------------
  
  await test('Self-repair actions are within sacred boundary', () => {
    return isWithinSacredBoundary('RESET_STATE') &&
           isWithinSacredBoundary('DAMP_EM_COUPLING') &&
           isWithinSacredBoundary('FORCE_CONSOLIDATE');
  });

  await test('Forbidden actions are detected', () => {
    return requiresTGA1Authority('PATCH_CODE') &&
           requiresTGA1Authority('MODIFY_CONSTITUTION') &&
           requiresTGA1Authority('INCREASE_EM_COUPLING') &&
           requiresTGA1Authority('MODIFY_LORENZ_PARAMS');
  });

  await test('Sacred boundary correctly classifies actions', () => {
    return !isWithinSacredBoundary('PATCH_CODE') &&
           !requiresTGA1Authority('RESET_STATE');
  });

  // -------------------------------------------------------------------------
  // CRYPTO TESTS
  // -------------------------------------------------------------------------

  await test('SHA-256 produces consistent hashes', () => {
    const hash1 = sha256('test');
    const hash2 = sha256('test');
    return hash1 === hash2 && hash1.length === 64;
  });

  await test('SHA-256 produces different hashes for different inputs', () => {
    const hash1 = sha256('test1');
    const hash2 = sha256('test2');
    return hash1 !== hash2;
  });

  // -------------------------------------------------------------------------
  // CSN-1 NODE TESTS
  // -------------------------------------------------------------------------

  await test('CSN-1 node initializes successfully', async () => {
    const node = await createDefaultCSN1('test-signing-key');
    return node.isInitialized;
  });

  await test('CSN-1 produces correct constitution hash', async () => {
    const node = getCSN1()!;
    const expectedHash = sha256(BIOLLM_CONSTITUTION);
    return node.constitutionHash === expectedHash;
  });

  await test('CSN-1 status reflects correct state', async () => {
    const node = getCSN1()!;
    const status = node.getStatus();
    return status.healthState === HealthState.HEALTHY &&
           status.skeletonMode === false &&
           status.receiptCount > 0;
  });

  // -------------------------------------------------------------------------
  // WORM TESTS
  // -------------------------------------------------------------------------

  await test('WORM emits receipts with chain linking', async () => {
    const node = getCSN1()!;
    const initialCount = node.getChainSummary().totalReceipts;
    
    await node.emit(
      WORMEventType.CONFIG_CHANGE,
      {
        eventType: WORMEventType.CONFIG_CHANGE,
        message: 'Test config change',
      },
      GovernanceTier.TIER_I
    );

    return node.getChainSummary().totalReceipts === initialCount + 1;
  });

  await test('WORM chain verification passes', async () => {
    const node = getCSN1()!;
    const verification = node.verifyChain();
    return verification.valid;
  });

  await test('WORM receipts can be queried', async () => {
    const node = getCSN1()!;
    const receipts = node.queryReceipts({
      eventTypes: [WORMEventType.SYSTEM_START],
    });
    return receipts.length > 0;
  });

  // -------------------------------------------------------------------------
  // INTEGRITY SERVICE TESTS
  // -------------------------------------------------------------------------

  await test('Health check returns valid result', async () => {
    const node = getCSN1()!;
    const result = await node.healthCheck();
    return result.healthState !== undefined &&
           result.timestamp > 0;
  });

  await test('Integrity scan completes successfully', async () => {
    const node = getCSN1()!;
    const result = await node.scan([SubsystemClass.GOVERNANCE]);
    return result.scannedSubsystems.includes(SubsystemClass.GOVERNANCE) &&
           result.durationMs >= 0;
  });

  await test('Mismatches can be recorded and resolved', async () => {
    const node = getCSN1()!;
    const mismatch = await node.integrity.recordMismatch({
      type: MismatchType.CONFIG_DRIFT,
      severity: MismatchSeverity.WARNING,
      subsystem: SubsystemClass.GOVERNANCE,
      description: 'Test mismatch',
    });

    const resolved = await node.integrity.resolveMismatch(mismatch.id, 'Test resolution');
    return resolved;
  });

  await test('Quarantine works correctly', async () => {
    const node = getCSN1()!;
    await node.integrity.quarantine(SubsystemClass.COGNITION, 'Test quarantine');
    const isQuarantined = node.integrity.isQuarantined(SubsystemClass.COGNITION);
    await node.integrity.releaseQuarantine(SubsystemClass.COGNITION);
    const isReleased = !node.integrity.isQuarantined(SubsystemClass.COGNITION);
    return isQuarantined && isReleased;
  });

  // -------------------------------------------------------------------------
  // EMERGENCY SYSTEM TESTS
  // -------------------------------------------------------------------------

  await test('Skeleton mode can be entered and exited', async () => {
    const node = getCSN1()!;
    await node.enterSkeletonMode('Test skeleton entry');
    const inSkeleton = node.isSkeletonMode;
    await node.exitSkeletonMode('Test skeleton exit');
    const outSkeleton = !node.isSkeletonMode;
    return inSkeleton && outSkeleton;
  });

  await test('Skeleton mode restricts operations', async () => {
    const node = getCSN1()!;
    await node.enterSkeletonMode('Test operation gating');
    
    // PATCH_CODE should be blocked (not in allowed list)
    const blocked = !node.gateOperation('PATCH_CODE');
    
    // READ_STATE should be allowed
    const allowed = node.gateOperation('READ_STATE');
    
    await node.exitSkeletonMode('Test complete');
    return blocked && allowed;
  });

  await test('Emergency escalation works', async () => {
    const node = getCSN1()!;
    const event = await node.emergency.raiseEmergency({
      severity: EmergencySeverity.WARNING,
      source: SubsystemClass.GOVERNANCE,
      description: 'Test emergency',
    });
    
    const acknowledged = await node.emergency.acknowledgeEmergency(event.id);
    const resolved = await node.emergency.resolveEmergency(event.id);
    
    return acknowledged && resolved;
  });

  // -------------------------------------------------------------------------
  // EM FIELD SCAFFOLDING TESTS
  // -------------------------------------------------------------------------

  await test('EM field state can be updated', async () => {
    const node = getCSN1()!;
    
    await node.updateEMState({
      lorenzX: 0.1,
      lorenzY: 0.2,
      lorenzZ: 0.3,
      alpha: 0.0,
      cognitiveMode: CognitiveMode.FOCUS,
      stabilityScore: 0.95,
      timestamp: createEpochMs(Date.now()),
    });

    const state = node.getEMState();
    return state !== undefined &&
           state.cognitiveMode === CognitiveMode.FOCUS &&
           state.alpha === 0.0;
  });

  await test('Mode change is logged to WORM', async () => {
    const node = getCSN1()!;
    
    // First update
    await node.updateEMState({
      lorenzX: 0.1,
      lorenzY: 0.2,
      lorenzZ: 0.3,
      alpha: 0.0,
      cognitiveMode: CognitiveMode.FOCUS,
      stabilityScore: 0.95,
      timestamp: createEpochMs(Date.now()),
    });

    // Mode change
    await node.updateEMState({
      lorenzX: 0.5,
      lorenzY: 0.6,
      lorenzZ: 0.7,
      alpha: 0.0,
      cognitiveMode: CognitiveMode.DIFFUSE,
      stabilityScore: 0.85,
      timestamp: createEpochMs(Date.now()),
    });

    const modeChanges = node.queryReceipts({
      eventTypes: [WORMEventType.MODE_CHANGE],
    });

    return modeChanges.length > 0;
  });

  // -------------------------------------------------------------------------
  // CLEANUP
  // -------------------------------------------------------------------------

  await test('CSN-1 shutdown completes', async () => {
    const node = getCSN1()!;
    await node.shutdown();
    return true;
  });

  // Print results
  printResults();

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  return { passed, failed };
}

// Export for route usage
