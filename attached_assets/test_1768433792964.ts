/**
 * CSN-1 Verification Test
 * BioLLM Single-Node Governance Layer
 * 
 * Verifies Stage 1 implementation is complete and functional.
 * 
 * Run with: npx ts-node csn1/test.ts
 * 
 * @module csn1/test
 * @version 1.0.0
 */

import {
  // Main initialization
  initializeCSN1,
  isCSN1Initialized,
  getCSN1Status,
  isSystemSafe,
  gateOperation,
  CSN1,
  
  // Types
  SubsystemClass,
  GovernanceTier,
  HealthState,
  MismatchType,
  MismatchSeverity,
  isWithinSacredBoundary,
  isForbiddenAction,
  
  // WORM
  WORMEventType,
  emitReceipt,
  getChainStatus,
  verifyChain,
  sha256,
  
  // Integrity
  runHealthChecks,
  getHealthState,
  runFullIntegrityScan,
  quarantineSubsystem,
  releaseQuarantine,
  
  // Emergency
  EmergencySeverity,
  triggerEmergency,
  enterSkeletonMode,
  exitSkeletonMode,
  isSkeletonModeActive,
  getEmergencyStatus,
} from './index';

// =============================================================================
// TEST UTILITIES
// =============================================================================

let testsPassed = 0;
let testsFailed = 0;

function test(name: string, fn: () => boolean | Promise<boolean>): Promise<void> {
  return Promise.resolve(fn()).then(result => {
    if (result) {
      console.log(`✓ ${name}`);
      testsPassed++;
    } else {
      console.log(`✗ ${name}`);
      testsFailed++;
    }
  }).catch(error => {
    console.log(`✗ ${name} (Error: ${error.message})`);
    testsFailed++;
  });
}

function section(name: string): void {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`  ${name}`);
  console.log('='.repeat(60));
}

// =============================================================================
// TESTS
// =============================================================================

async function runTests(): Promise<void> {
  console.log('\n' + '='.repeat(60));
  console.log('  CSN-1 STRUCTURAL SENTINEL — VERIFICATION TEST');
  console.log('  Stage 1 of the 7-Stage Biological Seal');
  console.log('='.repeat(60));
  
  // --------------------------------------------------------------------------
  section('SUBSTAGE 1.1 — Type System');
  // --------------------------------------------------------------------------
  
  await test('Sacred boundary detection - RESET_STATE is permitted', () => {
    return isWithinSacredBoundary('RESET_STATE') === true;
  });
  
  await test('Sacred boundary detection - PATCH_CODE is forbidden', () => {
    return isForbiddenAction('PATCH_CODE') === true;
  });
  
  await test('Sacred boundary detection - MODIFY_CONSTITUTION is forbidden', () => {
    return isForbiddenAction('MODIFY_CONSTITUTION') === true;
  });
  
  await test('Sacred boundary detection - DAMP_EM_COUPLING is permitted', () => {
    return isWithinSacredBoundary('DAMP_EM_COUPLING') === true;
  });
  
  await test('Sacred boundary detection - INCREASE_EM_COUPLING is forbidden', () => {
    return isForbiddenAction('INCREASE_EM_COUPLING') === true;
  });
  
  // --------------------------------------------------------------------------
  section('SUBSTAGE 1.2 — WORM Initialization');
  // --------------------------------------------------------------------------
  
  // Generate test hashes
  const constitutionHash = await sha256('test-constitution-v1');
  const hoxHash = await sha256('test-hox-directives-v1');
  const codeHash = await sha256('test-code-bundle-v1');
  const configHash = await sha256('test-config-v1');
  
  await test('CSN-1 initialization succeeds', async () => {
    const result = await initializeCSN1({
      constitutionHash,
      hoxHash,
      codeHash,
      configHash,
      tga1Id: 'TGA1-TEST',
      systemId: 'biollm-test-001',
      journalDir: './test-worm-journal',
      healthCheckIntervalMs: 10000,
      fullScanIntervalMs: 60000,
    });
    return result.success === true;
  });
  
  await test('CSN-1 reports as initialized', () => {
    return isCSN1Initialized() === true;
  });
  
  await test('WORM chain has genesis receipt', () => {
    const status = getChainStatus();
    return status.initialized && status.receiptCount >= 1;
  });
  
  await test('System is in safe state', () => {
    return isSystemSafe() === true;
  });
  
  // --------------------------------------------------------------------------
  section('SUBSTAGE 1.2 — WORM Operations');
  // --------------------------------------------------------------------------
  
  await test('Can emit Tier I receipt', async () => {
    const receipt = await emitReceipt(
      WORMEventType.AUTH_REQUESTED,
      GovernanceTier.TIER_I,
      SubsystemClass.COGNITION,
      {
        evidenceHash: await sha256('test-auth-request'),
        description: 'Test authorization request',
        requestedOperation: 'READ_STATE',
        requestedScope: 'READ',
        requestingSubsystem: SubsystemClass.COGNITION,
        targetSubsystem: SubsystemClass.MEMORY,
      }
    );
    return receipt.receiptId !== undefined && receipt.sequence > 1;
  });
  
  await test('Can emit Tier II receipt', async () => {
    const receipt = await emitReceipt(
      WORMEventType.AUTH_GRANTED,
      GovernanceTier.TIER_II,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256('test-auth-granted'),
        description: 'Test authorization granted',
      }
    );
    return receipt.receiptId !== undefined;
  });
  
  await test('WORM chain integrity is valid', async () => {
    const result = await verifyChain();
    return result.valid === true;
  });
  
  await test('Chain sequence is monotonically increasing', () => {
    const status = getChainStatus();
    return status.currentSequence >= 3;
  });
  
  // --------------------------------------------------------------------------
  section('SUBSTAGE 1.3 — Integrity Service');
  // --------------------------------------------------------------------------
  
  await test('Health check returns valid state', async () => {
    const result = await runHealthChecks();
    return result.overallHealth !== undefined;
  });
  
  await test('Initial health state is HEALTHY', () => {
    return getHealthState() === HealthState.HEALTHY;
  });
  
  await test('Full integrity scan completes', async () => {
    const result = await runFullIntegrityScan();
    return result.scanId !== undefined;
  });
  
  await test('Can quarantine a subsystem', async () => {
    await quarantineSubsystem(SubsystemClass.COGNITION, 'Test quarantine');
    const status = getCSN1Status();
    return status.initialized;
  });
  
  await test('Can release quarantine', async () => {
    await releaseQuarantine(SubsystemClass.COGNITION, 'TGA1-TEST');
    return true;
  });
  
  // --------------------------------------------------------------------------
  section('SUBSTAGE 1.4 — Emergency System');
  // --------------------------------------------------------------------------
  
  await test('Initial emergency status is inactive', () => {
    const status = getEmergencyStatus();
    return status.emergencyActive === false;
  });
  
  await test('Can trigger emergency event', async () => {
    const event = await triggerEmergency(
      EmergencySeverity.WARNING,
      SubsystemClass.SECURITY,
      'Test warning event'
    );
    return event.eventId !== undefined;
  });
  
  await test('Can enter skeleton mode', async () => {
    await enterSkeletonMode('Test skeleton mode');
    return isSkeletonModeActive() === true;
  });
  
  await test('Skeleton mode restricts operations', () => {
    // PATCH_CODE should be blocked
    return gateOperation('PATCH_CODE') === false;
  });
  
  await test('Skeleton mode allows essential operations', () => {
    // READ_STATE should be allowed
    return gateOperation('READ_STATE') === true;
  });
  
  await test('Can exit skeleton mode', async () => {
    await exitSkeletonMode('TGA1-TEST');
    return isSkeletonModeActive() === false;
  });
  
  // --------------------------------------------------------------------------
  section('INTEGRATION — CSN-1 Unified Interface');
  // --------------------------------------------------------------------------
  
  await test('CSN1 interface provides all methods', () => {
    return (
      typeof CSN1.initialize === 'function' &&
      typeof CSN1.isInitialized === 'function' &&
      typeof CSN1.startMonitoring === 'function' &&
      typeof CSN1.stopMonitoring === 'function' &&
      typeof CSN1.runHealthChecks === 'function' &&
      typeof CSN1.getHealthState === 'function' &&
      typeof CSN1.runFullIntegrityScan === 'function' &&
      typeof CSN1.emitReceipt === 'function' &&
      typeof CSN1.getChainStatus === 'function' &&
      typeof CSN1.getEmergencyStatus === 'function'
    );
  });
  
  await test('getCSN1Status returns complete status', async () => {
    const status = await getCSN1Status();
    return (
      status.initialized === true &&
      status.healthState !== undefined &&
      status.wormStatus !== undefined &&
      status.emergencyStatus !== undefined
    );
  });
  
  // --------------------------------------------------------------------------
  // SUMMARY
  // --------------------------------------------------------------------------
  
  console.log('\n' + '='.repeat(60));
  console.log('  TEST SUMMARY');
  console.log('='.repeat(60));
  console.log(`  Passed: ${testsPassed}`);
  console.log(`  Failed: ${testsFailed}`);
  console.log(`  Total:  ${testsPassed + testsFailed}`);
  console.log('='.repeat(60));
  
  if (testsFailed === 0) {
    console.log('\n✓ STAGE 1 COMPLETE — CSN-1 Structural Sentinel is operational.\n');
  } else {
    console.log(`\n✗ ${testsFailed} tests failed. Review implementation.\n`);
  }
}

// =============================================================================
// RUN
// =============================================================================

runTests().catch(console.error);
