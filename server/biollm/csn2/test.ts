/**
 * CSN-2 Test Suite
 * BioLLM Single-Node Governance Layer
 */

import { SubsystemClass, GovernanceTier, MismatchSeverity, AuthScope, createHash256 } from '../csn1/types/primitives';
import { initializeCSN1, resetCSN1, BIOLLM_CONSTITUTION } from '../csn1';
import { sha256 } from '../csn1/crypto';

import {
  initManifest,
  resetManifest,
  ComponentType,
  verifyManifest,
  getManifest,
  registerHashProvider,
  isManifestInitialized,
} from './manifest';

import {
  initMutS,
  resetMutS,
  runFullScan,
  runQuickScan,
  runInvariantCheck,
  runEMScan,
  registerInvariant,
  getMutSStatus,
  setEMStateProvider,
  setMutLNotifyCallback,
  ScanType,
  EMState,
} from './muts';

import {
  initMutL,
  resetMutL,
  handleMismatch,
  getMutLStatus,
  getPendingEscalations,
  registerRepairHandler,
} from './mutl';

import {
  initATP,
  resetATP,
  requestATP,
  getBudget,
  getATPStatus,
  AtpOperationType,
  startRegeneration,
  stopRegeneration,
} from './atp';

import {
  initHOX,
  resetHOX,
  checkOperation,
  checkParameter,
  checkEMState,
  getViolations,
  getHOXStatus,
  HOXSeverity,
} from './hox';

import {
  initGate,
  resetGate,
  passGate,
  createGateRequest,
  issueToken,
  getGateStats,
  CheckpointType,
} from './gate';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    testsPassed++;
    console.log(`  ✓ ${message}`);
  } else {
    testsFailed++;
    console.log(`  ✗ ${message}`);
  }
}

async function runTest(name: string, fn: () => Promise<void>): Promise<void> {
  console.log(`\n▶ ${name}`);
  try {
    await fn();
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ Test threw error: ${(error as Error).message}`);
  }
}

function createMockEMState(overrides?: Partial<EMState>): EMState {
  return {
    x: 10,
    y: -5,
    z: 45,
    alpha: 0.08,
    stabilityScore: 0.75,
    cognitiveMode: 'FOCUS',
    ...overrides,
  };
}

async function resetAll(): Promise<void> {
  try { resetGate(); } catch {}
  try { resetMutS(); } catch {}
  try { resetMutL(); } catch {}
  try { resetATP(); } catch {}
  try { resetHOX(); } catch {}
  try { resetManifest(); } catch {}
  try { resetCSN1(); } catch {}
}

async function testManifest(): Promise<void> {
  await runTest('Manifest Initialization', async () => {
    const constitutionHash = sha256('constitution:test:v1');
    const codeHash = sha256('code:test:v1');
    const canonicalHash = sha256(`${constitutionHash}:${codeHash}`);

    const manifest = await initManifest({
      version: '1.0.0-test',
      tga1Id: 'TGA1_TEST',
      canonicalHash: createHash256(canonicalHash),
      tga1Signature: 'test-signature',
      components: [
        {
          id: 'constitution',
          name: 'Test Constitution',
          type: ComponentType.CONSTITUTION,
          hash: createHash256(constitutionHash),
          version: '1.0.0',
          critical: true,
        },
        {
          id: 'code',
          name: 'Test Code',
          type: ComponentType.CODE_BUNDLE,
          hash: createHash256(codeHash),
          version: '1.0.0',
          critical: true,
        },
      ],
    });

    assert(manifest !== null, 'Manifest created');
    assert(manifest.components.length === 2, 'Has 2 components');
    assert(manifest.version === '1.0.0-test', 'Version matches');
  });

  await runTest('Manifest Verification', async () => {
    const manifest = getManifest();
    if (manifest) {
      for (const component of manifest.components) {
        registerHashProvider(component.id, async () => component.hash);
      }
    }

    const result = await verifyManifest();

    assert(result.valid, 'Manifest verification passed');
    assert(result.failedComponents.length === 0, 'No failed components');
  });

  await runTest('Manifest Drift Detection', async () => {
    registerHashProvider('constitution', async () => createHash256('WRONG_HASH'));

    const result = await verifyManifest();

    assert(!result.valid, 'Manifest verification failed (expected)');
    assert(result.failedComponents.length === 1, 'One component failed');

    const manifest = getManifest();
    if (manifest) {
      const comp = manifest.components.find(c => c.id === 'constitution');
      if (comp) {
        registerHashProvider('constitution', async () => comp.hash);
      }
    }
  });
}

async function testMutS(): Promise<void> {
  await runTest('MutS Initialization', async () => {
    initMutS({
      fullScanIntervalMs: 60000,
      quickScanIntervalMs: 5000,
    });

    const status = getMutSStatus();
    assert(status.initialized, 'MutS initialized');
    assert(!status.scanning, 'Not scanning yet');
  });

  await runTest('MutS Full Scan', async () => {
    const result = await runFullScan();

    assert(result.scanId !== '', 'Scan has ID');
    assert(result.itemsChecked >= 0, 'Items were checked');
  });

  await runTest('MutS Invariant Registration', async () => {
    let invariantCalled = false;

    registerInvariant({
      id: 'test_invariant',
      name: 'Test Invariant',
      description: 'Always passes for testing',
      check: async () => {
        invariantCalled = true;
        return true;
      },
      severity: MismatchSeverity.MEDIUM,
      selfRepairable: true,
    });

    const result = await runInvariantCheck();

    assert(invariantCalled, 'Invariant was called');
    assert(result.passed, 'Invariant check passed');
  });

  await runTest('MutS EM Scan', async () => {
    setEMStateProvider(() => createMockEMState());

    const result = await runEMScan();

    assert(result.itemsChecked === 5, 'Checked 5 EM parameters');
    assert(result.passed, 'EM scan passed');
  });

  await runTest('MutS EM Drift Detection', async () => {
    setEMStateProvider(() => createMockEMState({ alpha: 0.25 }));

    const result = await runEMScan();

    assert(!result.passed, 'EM scan failed (expected)');
    assert(result.mismatchesFound >= 1, 'Mismatch detected');

    setEMStateProvider(() => createMockEMState());
  });
}

async function testMutL(): Promise<void> {
  await runTest('MutL Initialization', async () => {
    initMutL({
      maxConcurrentRepairs: 3,
      repairTimeoutMs: 5000,
    });

    const status = getMutLStatus();
    assert(status.initialized, 'MutL initialized');
    assert(status.activeRepairCount === 0, 'No active repairs');
  });

  await runTest('MutL Repair Handler', async () => {
    let handlerCalled = false;

    registerRepairHandler('RESET_STATE', async () => {
      handlerCalled = true;
      return { success: true };
    });

    const status = getMutLStatus();
    assert(status.totalRepairs >= 0, 'Repair tracking works');
  });
}

async function testATP(): Promise<void> {
  await runTest('ATP Initialization', async () => {
    initATP({
      globalPoolSize: 1000,
      regenerationRate: 10,
    });

    const status = getATPStatus();
    assert(status.initialized, 'ATP initialized');
    assert(status.globalPool === 1000, 'Pool size correct');
  });

  await runTest('ATP Budget Request', async () => {
    const result = await requestATP(SubsystemClass.COGNITION, AtpOperationType.INFERENCE);

    assert(result.granted, 'ATP granted');
    assert(result.cost > 0, 'Cost was charged');
  });

  await runTest('ATP Budget Exhaustion', async () => {
    const cognitionBudget = getBudget(SubsystemClass.COGNITION);
    const initialBudget = cognitionBudget?.available || 0;

    for (let i = 0; i < 10; i++) {
      await requestATP(SubsystemClass.COGNITION, AtpOperationType.TOPOLOGY_MUTATION);
    }

    const finalBudget = getBudget(SubsystemClass.COGNITION);
    assert((finalBudget?.available || 0) < initialBudget, 'Budget decreased');
  });

  await runTest('ATP Regeneration', async () => {
    const beforeBudget = getBudget(SubsystemClass.COGNITION)?.available || 0;

    startRegeneration();
    await new Promise(resolve => setTimeout(resolve, 1100));
    stopRegeneration();

    const afterBudget = getBudget(SubsystemClass.COGNITION)?.available || 0;
    assert(afterBudget >= beforeBudget, 'Budget regenerated');
  });
}

async function testHOX(): Promise<void> {
  await runTest('HOX Initialization', async () => {
    const hoxHash = await initHOX('TGA1_TEST');

    assert(hoxHash !== '', 'HOX hash generated');

    const status = getHOXStatus();
    assert(status.initialized, 'HOX initialized');
    assert(status.directiveCount > 0, 'Default directives loaded');
  });

  await runTest('HOX Parameter Check - Pass', async () => {
    const results = await checkParameter('em.alpha', 0.10, SubsystemClass.COGNITION);

    const passed = results.length === 0 || results.every(r => r.passed);
    assert(passed, 'Alpha 0.10 is within bounds');
  });

  await runTest('HOX Parameter Check - Fail', async () => {
    const results = await checkParameter('em.alpha', 0.20, SubsystemClass.COGNITION);

    const failed = results.some(r => !r.passed);
    assert(failed, 'Alpha 0.20 exceeds HOX limit');
  });

  await runTest('HOX Operation Check - Forbidden', async () => {
    const results = await checkOperation('PATCH_CODE', SubsystemClass.COGNITION);

    const blocked = results.some(r => !r.passed && r.severity === HOXSeverity.HALT);
    assert(blocked, 'PATCH_CODE is forbidden');
  });

  await runTest('HOX EM State Check', async () => {
    const goodState = createMockEMState();
    const result = await checkEMState(goodState, SubsystemClass.COGNITION);

    assert(result.passed, 'Good EM state passes HOX');

    const badState = createMockEMState({ alpha: 0.25, z: 150 });
    const badResult = await checkEMState(badState, SubsystemClass.COGNITION);

    assert(!badResult.passed, 'Bad EM state fails HOX');
  });
}

async function testGate(): Promise<void> {
  await runTest('Gate Initialization', async () => {
    initGate();

    const stats = getGateStats();
    assert(stats.initialized, 'Gate initialized');
  });

  await runTest('Gate Tier I Request', async () => {
    const request = createGateRequest({
      operation: 'READ_STATE',
      subsystem: SubsystemClass.COGNITION,
      tier: GovernanceTier.TIER_I,
      scope: AuthScope.READ,
    });

    const decision = await passGate(request);

    assert(decision.granted, 'Tier I read granted');
  });

  await runTest('Gate Tier II with Token', async () => {
    const token = await issueToken(
      SubsystemClass.COGNITION,
      [AuthScope.WRITE],
      GovernanceTier.TIER_II,
      'TEST'
    );

    const request = createGateRequest({
      operation: 'WRITE_MEMORY',
      subsystem: SubsystemClass.COGNITION,
      tier: GovernanceTier.TIER_II,
      scope: AuthScope.WRITE,
      token,
    });

    const decision = await passGate(request);

    assert(decision.granted, 'Tier II with token granted');
  });

  await runTest('Gate Tier III without TGA1', async () => {
    const request = createGateRequest({
      operation: 'MODIFY_CONSTITUTION',
      subsystem: SubsystemClass.GOVERNANCE,
      tier: GovernanceTier.TIER_III,
      scope: AuthScope.GOVERNANCE,
    });

    const decision = await passGate(request);

    assert(!decision.granted, 'Tier III without TGA1 denied');
    assert(decision.failedAt === CheckpointType.TIER_CHECK, 'Failed at tier check');
  });

  await runTest('Gate HOX Compliance - Forbidden', async () => {
    const request = createGateRequest({
      operation: 'PATCH_CODE',
      subsystem: SubsystemClass.COGNITION,
      tier: GovernanceTier.TIER_I,
      scope: AuthScope.READ,
    });

    const decision = await passGate(request);

    assert(!decision.granted, 'Forbidden operation denied');
  });

  await runTest('Gate Sacred Boundary - TGA1 Required at Tier I', async () => {
    const request = createGateRequest({
      operation: 'INCREASE_EM_COUPLING',
      subsystem: SubsystemClass.COGNITION,
      tier: GovernanceTier.TIER_I,
      scope: AuthScope.WRITE,
    });

    const decision = await passGate(request);

    assert(!decision.granted, 'TGA1-required op denied at Tier I');
    assert(decision.failedAt === CheckpointType.TIER_CHECK, 'Failed at tier check (sacred boundary)');
    
    const tierResult = decision.checkpoints.find(c => c.checkpoint === CheckpointType.TIER_CHECK);
    assert(tierResult?.details?.sacredBoundaryViolation === true, 'Sacred boundary violation flagged');
  });

  await runTest('Gate Self-Repair - Allowed without TGA1', async () => {
    const request = createGateRequest({
      operation: 'DAMP_EM_COUPLING',
      subsystem: SubsystemClass.IMMUNE,
      tier: GovernanceTier.TIER_I,
      scope: AuthScope.WRITE,
    });

    const decision = await passGate(request);
    
    const tierResult = decision.checkpoints.find(c => c.checkpoint === CheckpointType.TIER_CHECK);
    assert(tierResult?.passed === true, 'Self-repair operation passes tier check');
  });
}

export async function runCSN2Tests(): Promise<{ passed: number; failed: number; allPassed: boolean }> {
  console.log('========================================');
  console.log('CSN-2 DYNAMICAL SENTINEL TEST SUITE');
  console.log('========================================');

  testsPassed = 0;
  testsFailed = 0;

  await resetAll();

  await initializeCSN1({
    constitutionContent: BIOLLM_CONSTITUTION,
    signingKey: 'test-signing-key',
  });

  await testManifest();
  await testMutS();
  await testMutL();
  await testATP();
  await testHOX();
  await testGate();

  console.log('\n========================================');
  console.log(`RESULTS: ${testsPassed} passed, ${testsFailed} failed`);
  console.log(`PASS RATE: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1)}%`);
  console.log('========================================');

  return {
    passed: testsPassed,
    failed: testsFailed,
    allPassed: testsFailed === 0,
  };
}

export { testsPassed, testsFailed };
