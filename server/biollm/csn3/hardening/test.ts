/**
 * Hardening Module Test Suite
 * ============================
 * 
 * Comprehensive tests for all hardening components:
 * - Sacred Boundary (BindingError enforcement)
 * - Lockdown Protocol (5-state machine)
 * - Gated Emitter (ATP cost + authorization)
 * - Idempotent Reset (priority ordering)
 * - Spiral Detection (cross-cascade patterns)
 */

import { SubsystemClass, GovernanceTier, createUniqueId } from '../../csn1/types/primitives';
import { SignalPriority, CascadeType } from '../signals';

import {
  BindingError,
  initSacredBoundary,
  resetSacredBoundary,
  isSacredBoundaryInitialized,
  enforceSacredBoundary,
  checkTierIIIOperation,
  getSacredBoundaryStats,
} from './sacred-boundary';

import {
  LockdownState,
  getCurrentLockdownState,
  isInLockdown,
  isSealed,
  initiateLockdown,
  issueChallenge,
  sealLockdown,
  releaseLockdown,
  getLockdownStats,
  resetLockdown,
} from './lockdown';

import {
  setGateAuthCallback,
  setATPCostCallback,
  authorizeCascade,
  getSignalATPCost,
  getCascadeTierRequirement,
  resetGatedEmitter,
} from './gated-emitter';

import {
  ResetPriority,
  resetAllCSN3Components,
  resetSignalingLayer,
  resetCascadeLayer,
  resetFeverLayer,
  resetSecurityLayer,
  getResetPriorities,
  addResetPriority,
} from './idempotent';

import {
  SpiralAction,
  recordCascadeStart,
  detectSpiral,
  enforceSpiralPolicy,
  isSpiralDetected,
  getLastSpiralAction,
  getSpiralStats,
  resetSpiralDetection,
} from './spiral-detection';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration: number;
}

const results: TestResult[] = [];

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runTest(name: string, testFn: () => Promise<void> | void): Promise<void> {
  const start = Date.now();
  try {
    await testFn();
    results.push({ name, passed: true, duration: Date.now() - start });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    results.push({ name, passed: false, error: errorMessage, duration: Date.now() - start });
    console.log(`  ✗ ${name}: ${errorMessage}`);
  }
}

// =============================================================================
// SACRED BOUNDARY TESTS
// =============================================================================

async function testSacredBoundary(): Promise<void> {
  console.log('\n[Sacred Boundary Tests]');
  
  await runTest('should initialize without error', () => {
    resetSacredBoundary();
    initSacredBoundary();
    assert(isSacredBoundaryInitialized(), 'Should be initialized');
    resetSacredBoundary();
  });
  
  await runTest('should allow safe operations', async () => {
    initSacredBoundary();
    const result = await enforceSacredBoundary('READ_MEMORY', '/memory', SubsystemClass.MEMORY);
    assert(result.allowed === true, 'Safe operation should be allowed');
    resetSacredBoundary();
  });
  
  await runTest('should block forbidden operations without TGA1', async () => {
    initSacredBoundary({ throwOnViolation: false });
    const result = await enforceSacredBoundary('MODIFY_CONSTITUTION', '/constitution', SubsystemClass.GOVERNANCE);
    assert(result.allowed === false, 'Forbidden operation should be blocked');
    resetSacredBoundary();
  });
  
  await runTest('should throw BindingError for protected ops', async () => {
    initSacredBoundary({ throwOnViolation: true });
    let threw = false;
    try {
      await checkTierIIIOperation('CRITICAL_OP', SubsystemClass.GOVERNANCE, undefined);
    } catch (e) {
      if (e instanceof BindingError) {
        threw = true;
      }
    }
    assert(threw, 'Should throw BindingError');
    resetSacredBoundary();
  });
  
  await runTest('should track stats', () => {
    initSacredBoundary();
    const stats = getSacredBoundaryStats();
    assert(typeof stats.violationCount === 'number', 'Should have violationCount');
    assert(typeof stats.blockedCount === 'number', 'Should have blockedCount');
    resetSacredBoundary();
  });
}

// =============================================================================
// LOCKDOWN PROTOCOL TESTS
// =============================================================================

async function testLockdownProtocol(): Promise<void> {
  console.log('\n[Lockdown Protocol Tests]');
  
  await runTest('should initialize in NORMAL state', () => {
    resetLockdown();
    const state = getCurrentLockdownState();
    assert(state === LockdownState.NORMAL, 'Should start in NORMAL state');
    assert(isInLockdown() === false, 'Should not be in lockdown');
    assert(isSealed() === false, 'Should not be sealed');
  });
  
  await runTest('should transition through states correctly', async () => {
    resetLockdown();
    
    await initiateLockdown(SubsystemClass.SECURITY, 'test reason');
    assert(getCurrentLockdownState() === LockdownState.INITIATED, 'Should be INITIATED');
    assert(isInLockdown() === true, 'Should be in lockdown');
    
    const challenge = await issueChallenge();
    assert(challenge.challengeId.length > 0, 'Should have challenge ID');
    assert(getCurrentLockdownState() === LockdownState.CHALLENGE_PENDING, 'Should be CHALLENGE_PENDING');
    
    resetLockdown();
  });
  
  await runTest('should require TGA1 for release', async () => {
    resetLockdown();
    await initiateLockdown(SubsystemClass.SECURITY, 'test reason');
    
    let threw = false;
    try {
      await releaseLockdown('invalid-auth');
    } catch (e) {
      threw = true;
    }
    assert(threw, 'Should throw without TGA1 auth');
    
    resetLockdown();
  });
  
  await runTest('should seal after sealLockdown call', async () => {
    resetLockdown();
    await initiateLockdown(SubsystemClass.SECURITY, 'test reason');
    await sealLockdown('confirmed-by-test');
    assert(getCurrentLockdownState() === LockdownState.SEALED, 'Should be SEALED');
    assert(isSealed() === true, 'Should be sealed');
    resetLockdown();
  });
  
  await runTest('should track stats', () => {
    resetLockdown();
    const stats = getLockdownStats();
    assert(typeof stats.totalInitiated === 'number', 'Should have totalInitiated');
    assert(typeof stats.currentState === 'string', 'Should have currentState');
    resetLockdown();
  });
}

// =============================================================================
// GATED EMITTER TESTS
// =============================================================================

async function testGatedEmitter(): Promise<void> {
  console.log('\n[Gated Emitter Tests]');
  
  await runTest('should reset without error', () => {
    resetGatedEmitter();
  });
  
  await runTest('should get ATP costs', () => {
    resetGatedEmitter();
    
    const cost = getSignalATPCost(SignalPriority.NORMAL, false);
    assert(typeof cost === 'number', 'Should return ATP cost');
    assert(cost > 0, 'Cost should be positive');
    
    const feverCost = getSignalATPCost(SignalPriority.NORMAL, true);
    assert(feverCost > cost, 'Fever cost should be higher');
  });
  
  await runTest('should get cascade tier requirements', () => {
    const tier1 = getCascadeTierRequirement(CascadeType.INFLAMMATORY);
    const tier3 = getCascadeTierRequirement(CascadeType.SHUTDOWN);
    
    assert(tier1 === GovernanceTier.TIER_I, 'INFLAMMATORY should be Tier I');
    assert(tier3 === GovernanceTier.TIER_III, 'SHUTDOWN should be Tier III');
  });
  
  await runTest('should authorize cascades with TGA1 check', async () => {
    resetGatedEmitter();
    
    const result = await authorizeCascade(CascadeType.INFLAMMATORY, SubsystemClass.IMMUNE);
    assert(result.authorized === true, 'Should authorize INFLAMMATORY cascade');
  });
  
  await runTest('should block TGA1-required cascades without auth', async () => {
    resetGatedEmitter();
    
    const result = await authorizeCascade(CascadeType.SHUTDOWN, SubsystemClass.GOVERNANCE);
    assert(result.authorized === false, 'Should not authorize SHUTDOWN without TGA1');
    assert(result.requiredTier === GovernanceTier.TIER_III, 'Should require Tier III');
  });
}

// =============================================================================
// IDEMPOTENT RESET TESTS
// =============================================================================

async function testIdempotentReset(): Promise<void> {
  console.log('\n[Idempotent Reset Tests]');
  
  await runTest('should get reset priorities', () => {
    const priorities = getResetPriorities();
    assert(Array.isArray(priorities), 'Should return array');
    assert(priorities.length > 0, 'Should have priorities');
  });
  
  await runTest('should add custom reset priority', () => {
    addResetPriority('test-component', 50, async () => {});
    
    const priorities = getResetPriorities();
    const found = priorities.find(p => p.component === 'test-component');
    assert(found !== undefined, 'Should find added priority');
  });
  
  await runTest('should reset all CSN3 components', async () => {
    const result = await resetAllCSN3Components();
    assert(typeof result.success === 'boolean', 'Should have success field');
    assert(Array.isArray(result.componentsReset), 'Should have componentsReset');
  });
  
  await runTest('should reset individual layers', async () => {
    await resetSignalingLayer();
    await resetCascadeLayer();
    await resetFeverLayer();
    await resetSecurityLayer();
  });
}

// =============================================================================
// SPIRAL DETECTION TESTS
// =============================================================================

async function testSpiralDetection(): Promise<void> {
  console.log('\n[Spiral Detection Tests]');
  
  await runTest('should reset without error', () => {
    resetSpiralDetection();
    assert(isSpiralDetected() === false, 'Should not detect spiral initially');
  });
  
  await runTest('should allow initial cascades', async () => {
    resetSpiralDetection();
    
    const result = await enforceSpiralPolicy(CascadeType.INFLAMMATORY);
    assert(result.allowed === true, 'First cascade should be allowed');
    assert(result.action === SpiralAction.ALLOW, 'Action should be ALLOW');
  });
  
  await runTest('should detect spiral after threshold', async () => {
    resetSpiralDetection();
    
    for (let i = 0; i < 5; i++) {
      recordCascadeStart(createUniqueId(`test-cascade-${i}`), CascadeType.INFLAMMATORY);
    }
    
    const detection = detectSpiral(CascadeType.INFLAMMATORY);
    assert(detection.detected === true, 'Should detect spiral after 5 same-type');
    assert(
      detection.action === SpiralAction.BLOCK || detection.action === SpiralAction.LOCKDOWN,
      'Should recommend BLOCK or LOCKDOWN'
    );
  });
  
  await runTest('should enforce spiral policy', async () => {
    resetSpiralDetection();
    
    for (let i = 0; i < 5; i++) {
      recordCascadeStart(createUniqueId(`test-cascade-b-${i}`), CascadeType.INFLAMMATORY);
    }
    
    const result = await enforceSpiralPolicy(CascadeType.INFLAMMATORY);
    assert(result.allowed === false, 'Should block after 5 same-type');
  });
  
  await runTest('should track stats', () => {
    resetSpiralDetection();
    
    const stats = getSpiralStats();
    assert(typeof stats.detected === 'boolean', 'Should have detected');
    assert(typeof stats.recentCascades === 'number', 'Should have recentCascades');
    assert(typeof stats.windowMs === 'number', 'Should have windowMs');
  });
  
  await runTest('should track last spiral action', () => {
    resetSpiralDetection();
    
    const action = getLastSpiralAction();
    assert(typeof action === 'string', 'Should have action');
  });
}

// =============================================================================
// MAIN TEST RUNNER
// =============================================================================

export async function runHardeningTests(): Promise<{
  passed: number;
  failed: number;
  results: TestResult[];
}> {
  console.log('========================================');
  console.log('  CSN-3 Hardening Module Test Suite');
  console.log('========================================');
  
  results.length = 0;
  
  await testSacredBoundary();
  await testLockdownProtocol();
  await testGatedEmitter();
  await testIdempotentReset();
  await testSpiralDetection();
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log('\n========================================');
  console.log(`  Results: ${passed} passed, ${failed} failed`);
  console.log('========================================\n');
  
  return { passed, failed, results };
}

if (require.main === module) {
  runHardeningTests()
    .then(({ passed, failed }) => {
      process.exit(failed > 0 ? 1 : 0);
    })
    .catch(err => {
      console.error('Test suite failed:', err);
      process.exit(1);
    });
}
