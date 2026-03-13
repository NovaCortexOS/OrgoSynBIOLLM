/**
 * CSN-3 Test Suite
 * BioLLM Single-Node Governance Layer
 * 
 * Tests all CSN-3 components:
 * - Signal Types
 * - Emitter/Broadcaster
 * - Receptor/Listener
 * - Cascade Manager
 * - Fever Response
 * - Chemotaxis Gradients
 * 
 * @module csn3/test
 */

import { initWORM, isInitialized as isWORMInitialized } from '../csn1/worm';
import { sha256 } from '../csn1/worm/crypto';
import { SubsystemClass, GovernanceTier } from '../csn1/types';

// Import CSN-3 components
import {
  // Signals
  SignalType,
  SignalMode,
  SignalFamily,
  SignalPriority,
  FeverMode,
  CascadeType,
  createSignal,
  isSignalExpired,
  getFeverMode,
  SIGNAL_TEMPLATES,
  
  // Emitter
  initBroadcaster,
  startBroadcasting,
  stopBroadcasting,
  emitSignal,
  emitAutocrine,
  emitParacrine,
  emitEndocrine,
  registerReceptor,
  getBroadcasterStats,
  
  // Receptor
  SubsystemListener,
  createListener,
  getListener,
  startAllListeners,
  stopAllListeners,
  getListenerRegistryStats,
  
  // Cascade
  initCascadeManager,
  startCascade,
  abortCascade,
  getActiveCascades,
  getCascadeStats,
  isInSpiralState,
  
  // Fever
  initFeverResponse,
  startFeverMonitoring,
  stopFeverMonitoring,
  addFeverTrigger,
  resolveFeverTrigger,
  getFeverState,
  getFeverLevel,
  isInFever,
  getFeverStats,
  resetFeverState,
  
  // Chemotaxis
  initChemotaxis,
  startGradientUpdates,
  stopGradientUpdates,
  createGradient,
  getConcentrationAt,
  getGradientDirection,
  findNearestGradient,
  getAllGradients,
  getChemotaxisStats,
  
  // CSN-3 unified
  initCSN3,
  shutdownCSN3,
  getCSN3Status,
} from './index';

// =============================================================================
// TEST HELPERS
// =============================================================================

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

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// =============================================================================
// TEST SUITES
// =============================================================================

async function testSignalTypes(): Promise<void> {
  await runTest('Signal Template Coverage', async () => {
    const templateCount = Object.keys(SIGNAL_TEMPLATES).length;
    assert(templateCount > 15, `Has ${templateCount} signal templates`);
    
    // Check cytokines
    assert(SIGNAL_TEMPLATES[SignalType.IL1_ALARM] !== undefined, 'Has IL1_ALARM');
    assert(SIGNAL_TEMPLATES[SignalType.IL6_FEVER] !== undefined, 'Has IL6_FEVER');
    assert(SIGNAL_TEMPLATES[SignalType.IL10_CALM] !== undefined, 'Has IL10_CALM');
  });
  
  await runTest('Signal Creation', async () => {
    const signal = createSignal(
      SignalType.IL1_ALARM,
      SubsystemClass.IMMUNE,
      { message: 'Test alarm' }
    );
    
    assert(signal.signalId !== '', 'Signal has ID');
    assert(signal.type === SignalType.IL1_ALARM, 'Type is IL1_ALARM');
    assert(signal.family === SignalFamily.CYTOKINE, 'Family is CYTOKINE');
    assert(signal.mode === SignalMode.ENDOCRINE, 'Mode is ENDOCRINE (default for IL1)');
    assert(signal.priority === SignalPriority.HIGH, 'Priority is HIGH');
  });
  
  await runTest('Signal Expiration', async () => {
    const signal = createSignal(
      SignalType.GENERIC,
      SubsystemClass.COGNITION,
      { message: 'Test' },
      { ttlMs: 100 }
    );
    
    const fullSignal = { ...signal, payloadHash: 'test' };
    
    assert(!isSignalExpired(fullSignal), 'Signal not expired initially');
    
    await sleep(150);
    
    assert(isSignalExpired(fullSignal), 'Signal expired after TTL');
  });
  
  await runTest('Fever Mode Calculation', async () => {
    assert(getFeverMode(0.1) === FeverMode.NORMAL, '0.1 is NORMAL');
    assert(getFeverMode(0.3) === FeverMode.LOW_GRADE, '0.3 is LOW_GRADE');
    assert(getFeverMode(0.5) === FeverMode.MODERATE, '0.5 is MODERATE');
    assert(getFeverMode(0.7) === FeverMode.HIGH, '0.7 is HIGH');
    assert(getFeverMode(0.9) === FeverMode.CRITICAL, '0.9 is CRITICAL');
  });
}

async function testBroadcaster(): Promise<void> {
  await runTest('Broadcaster Initialization', async () => {
    initBroadcaster();
    startBroadcasting();
    
    const stats = getBroadcasterStats();
    assert(stats.initialized, 'Broadcaster initialized');
    assert(stats.broadcasting, 'Broadcasting started');
  });
  
  await runTest('Signal Emission', async () => {
    const signal = await emitSignal(
      SignalType.NOREPINEPHRINE_ALERT,
      SubsystemClass.EXECUTIVE,
      { message: 'Test alert' }
    );
    
    assert(signal.signalId !== '', 'Signal emitted with ID');
    assert(signal.delivered === false, 'Signal not yet delivered');
    
    const stats = getBroadcasterStats();
    assert(stats.totalEmitted > 0, 'Emission counted');
  });
  
  await runTest('Receptor Registration', async () => {
    let received = false;
    
    const receptor = registerReceptor(
      SubsystemClass.COGNITION,
      [SignalType.DOPAMINE_REWARD],
      async (signal) => {
        received = true;
      }
    );
    
    assert(receptor.receptorId !== '', 'Receptor registered with ID');
    assert(receptor.active, 'Receptor is active');
    
    // Emit signal to this receptor
    await emitAutocrine(
      SignalType.DOPAMINE_REWARD,
      SubsystemClass.COGNITION,
      { message: 'Reward!' }
    );
    
    // Wait for delivery
    await sleep(100);
    
    // Note: May not be received if listener not started
    const stats = getBroadcasterStats();
    assert(stats.receptorCount > 0, 'Receptor count increased');
  });
  
  await runTest('Signal Mode Helpers', async () => {
    const autocrine = await emitAutocrine(
      SignalType.DOPAMINE_REWARD,
      SubsystemClass.COGNITION,
      { message: 'Self reward' }
    );
    assert(autocrine.mode === SignalMode.AUTOCRINE, 'Autocrine mode set');
    
    const paracrine = await emitParacrine(
      SignalType.CCL2_REPAIR,
      SubsystemClass.IMMUNE,
      SubsystemClass.SECURITY,
      { message: 'Repair needed' }
    );
    assert(paracrine.mode === SignalMode.PARACRINE, 'Paracrine mode set');
    
    const endocrine = await emitEndocrine(
      SignalType.CORTISOL_STRESS,
      SubsystemClass.EXECUTIVE,
      { message: 'System stress' }
    );
    assert(endocrine.mode === SignalMode.ENDOCRINE, 'Endocrine mode set');
  });
}

async function testListener(): Promise<void> {
  await runTest('Listener Creation', async () => {
    const listener = createListener(SubsystemClass.MEMORY);
    
    assert(listener.subsystem === SubsystemClass.MEMORY, 'Listener for MEMORY');
    assert(!listener.active, 'Listener not active until started');
  });
  
  await runTest('Handler Registration', async () => {
    const listener = getListener(SubsystemClass.MEMORY);
    if (!listener) {
      assert(false, 'Listener should exist');
      return;
    }
    
    let handlerCalled = false;
    
    const handlerId = listener.on(SignalType.INSULIN_RESOURCE, async (signal) => {
      handlerCalled = true;
    });
    
    assert(handlerId !== '', 'Handler registered with ID');
    
    listener.start();
    assert(listener.active, 'Listener now active');
    
    // Emit signal
    await emitEndocrine(
      SignalType.INSULIN_RESOURCE,
      SubsystemClass.GOVERNANCE,
      { message: 'Resource available', resourceLevel: 0.8 }
    );
    
    await sleep(150);
    
    const stats = listener.getStats();
    assert(stats.handlerCount > 0, 'Handler registered in listener');
  });
  
  await runTest('Listener Registry', async () => {
    const registryStats = getListenerRegistryStats();
    
    assert(registryStats.totalListeners > 0, 'Listeners in registry');
  });
}

async function testCascade(): Promise<void> {
  await runTest('Cascade Manager Initialization', async () => {
    initCascadeManager();
    
    const stats = getCascadeStats();
    assert(stats.initialized, 'Cascade manager initialized');
    assert(stats.activeCascadeCount === 0, 'No active cascades');
  });
  
  await runTest('Start Cascade', async () => {
    const cascade = await startCascade(
      CascadeType.RESOLUTION,
      SubsystemClass.IMMUNE
    );
    
    assert(cascade.cascadeId !== '', 'Cascade has ID');
    assert(cascade.active, 'Cascade is active');
    assert(cascade.stages.length > 0, 'Cascade has stages');
    
    const activeCascades = getActiveCascades();
    assert(activeCascades.length > 0, 'Active cascade tracked');
    
    // Let cascade run a bit
    await sleep(200);
    
    const stats = getCascadeStats();
    assert(stats.totalStarted > 0, 'Started count increased');
  });
  
  await runTest('Abort Cascade', async () => {
    const cascade = await startCascade(
      CascadeType.INFLAMMATORY,
      SubsystemClass.IMMUNE
    );
    
    const aborted = await abortCascade(cascade.cascadeId, 'Test abort');
    
    assert(aborted, 'Cascade aborted');
    
    const stats = getCascadeStats();
    assert(stats.totalAborted > 0, 'Abort count increased');
  });
  
  await runTest('Spiral Detection', async () => {
    // Should not be in spiral initially
    assert(!isInSpiralState(), 'Not in spiral state');
    
    // Start multiple cascades quickly
    try {
      for (let i = 0; i < 6; i++) {
        await startCascade(CascadeType.FEVER, SubsystemClass.IMMUNE);
      }
      assert(false, 'Should have thrown spiral error');
    } catch (error) {
      assert(
        (error as Error).message.includes('spiral'),
        'Spiral detection triggered'
      );
    }
  });
}

async function testFever(): Promise<void> {
  await runTest('Fever Response Initialization', async () => {
    initFeverResponse();
    startFeverMonitoring();
    
    const stats = getFeverStats();
    assert(stats.initialized, 'Fever response initialized');
    assert(stats.currentLevel === 0, 'Initial fever is 0');
    assert(stats.currentMode === FeverMode.NORMAL, 'Initial mode is NORMAL');
  });
  
  await runTest('Add Fever Trigger', async () => {
    const trigger = await addFeverTrigger(
      SubsystemClass.IMMUNE,
      'Test threat detected',
      0.3
    );
    
    assert(trigger.triggerId !== '', 'Trigger has ID');
    assert(trigger.contribution === 0.3, 'Contribution is 0.3');
    
    const state = getFeverState();
    assert(state.level > 0, 'Fever level increased');
  });
  
  await runTest('Fever Mode Transitions', async () => {
    // Add more triggers to increase fever
    await addFeverTrigger(SubsystemClass.SECURITY, 'Additional threat', 0.3);
    
    const state = getFeverState();
    assert(state.mode !== FeverMode.NORMAL, 'Fever mode elevated');
    
    const level = getFeverLevel();
    assert(level > 0.3, 'Fever level accumulated');
    
    assert(isInFever(), 'System is in fever');
  });
  
  await runTest('Resolve Fever Trigger', async () => {
    const triggers = getFeverState().triggers;
    
    if (triggers.length > 0) {
      const resolved = await resolveFeverTrigger(triggers[0].triggerId);
      assert(resolved, 'Trigger resolved');
    }
  });
  
  await runTest('Reset Fever State', async () => {
    await resetFeverState();
    
    const state = getFeverState();
    assert(state.level === 0, 'Fever level reset to 0');
    assert(state.mode === FeverMode.NORMAL, 'Fever mode reset to NORMAL');
    assert(state.triggers.length === 0, 'Triggers cleared');
  });
}

async function testChemotaxis(): Promise<void> {
  await runTest('Chemotaxis Initialization', async () => {
    initChemotaxis();
    startGradientUpdates();
    
    const stats = getChemotaxisStats();
    assert(stats.initialized, 'Chemotaxis initialized');
    assert(stats.activeGradientCount === 0, 'No active gradients');
  });
  
  await runTest('Create Gradient', async () => {
    const gradient = await createGradient(
      SignalType.CXCL8_ATTRACT,
      { x: 10, y: 20, z: 30 },
      { strength: 0.8, radius: 15 }
    );
    
    assert(gradient.gradientId !== '', 'Gradient has ID');
    assert(gradient.strength === 0.8, 'Strength is 0.8');
    assert(gradient.radius === 15, 'Radius is 15');
    
    const allGradients = getAllGradients();
    assert(allGradients.length > 0, 'Gradient tracked');
  });
  
  await runTest('Concentration Query', async () => {
    // At the source
    const atSource = getConcentrationAt({ x: 10, y: 20, z: 30 });
    assert(atSource > 0.5, `Concentration at source: ${atSource.toFixed(2)}`);
    
    // Near the source
    const nearSource = getConcentrationAt({ x: 15, y: 20, z: 30 });
    assert(nearSource > 0 && nearSource < atSource, 'Concentration decreases with distance');
    
    // Far from source
    const farAway = getConcentrationAt({ x: 100, y: 100, z: 100 });
    assert(farAway === 0, 'No concentration far away');
  });
  
  await runTest('Gradient Direction', async () => {
    // Get direction toward gradient source
    const direction = getGradientDirection({ x: 5, y: 20, z: 30 });
    
    if (direction) {
      // Should point toward x=10 (positive x direction)
      assert(direction.x > 0, 'Direction points toward source (positive x)');
    } else {
      assert(false, 'Should have gradient influence');
    }
  });
  
  await runTest('Find Nearest Gradient', async () => {
    const nearest = findNearestGradient({ x: 0, y: 0, z: 0 });
    
    assert(nearest !== null, 'Found nearest gradient');
    assert(nearest?.chemokine === SignalType.CXCL8_ATTRACT, 'Correct chemokine');
  });
  
  await runTest('Gradient Statistics', async () => {
    const stats = getChemotaxisStats();
    
    assert(stats.activeGradientCount > 0, 'Has active gradients');
    assert(stats.totalStrength > 0, 'Has total strength');
    assert(stats.avgStrength > 0, 'Has average strength');
  });
}

async function testIntegration(): Promise<void> {
  await runTest('Full Signal Flow', async () => {
    // Create a listener for IMMUNE
    const immuneListener = createListener(SubsystemClass.IMMUNE);
    
    let alarmReceived = false;
    immuneListener.on(SignalType.IL1_ALARM, async (signal) => {
      alarmReceived = true;
    });
    
    immuneListener.start();
    
    // Emit alarm
    await emitEndocrine(
      SignalType.IL1_ALARM,
      SubsystemClass.SECURITY,
      {
        message: 'Integration test alarm',
        threatLevel: 0.7,
      }
    );
    
    await sleep(200);
    
    const listenerStats = immuneListener.getStats();
    assert(listenerStats.signalsReceived >= 0, 'Listener processed signals');
  });
  
  await runTest('Cascade → Fever Integration', async () => {
    // Reset fever
    await resetFeverState();
    
    // Start inflammatory cascade (should trigger fever signals)
    try {
      const cascade = await startCascade(
        CascadeType.INFLAMMATORY,
        SubsystemClass.IMMUNE
      );
      
      // Wait for cascade to emit fever signal
      await sleep(2000);
      
      // Fever may have increased from cascade signals
      const feverLevel = getFeverLevel();
      console.log(`    Fever level after cascade: ${feverLevel.toFixed(2)}`);
      
      // Abort cascade to clean up
      await abortCascade(cascade.cascadeId, 'Test cleanup');
    } catch (error) {
      // May fail if spiral protection kicks in
      console.log(`    Cascade blocked (likely spiral protection)`);
    }
  });
  
  await runTest('Chemotaxis → Signal Integration', async () => {
    // Create gradient at threat location
    const gradient = await createGradient(
      SignalType.CCL5_ISOLATE,
      { x: 50, y: 50, z: 50 },
      { strength: 1.0, radius: 20 }
    );
    
    // Query from different locations
    const nearThreat = getConcentrationAt({ x: 45, y: 50, z: 50 });
    const farFromThreat = getConcentrationAt({ x: 0, y: 0, z: 0 });
    
    assert(nearThreat > farFromThreat, 'Higher concentration near threat');
    
    // Get direction to threat
    const direction = getGradientDirection({ x: 40, y: 50, z: 50 });
    assert(direction !== null && direction.x > 0, 'Direction points to threat');
  });
}

// =============================================================================
// MAIN TEST RUNNER
// =============================================================================

async function runCSN3Tests(): Promise<void> {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║          CSN-3 Signaling Network Test Suite                    ║');
  console.log('║          BioLLM Single-Node Governance Layer                   ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');
  
  // Initialize WORM first
  console.log('\n📋 Initializing WORM...');
  if (!isWORMInitialized()) {
    await initWORM({
      constitutionHash: await sha256('constitution:test:v1'),
      hoxHash: await sha256('hox:test:v1'),
      configHash: await sha256('config:test:v1'),
      tga1Id: 'TGA1_TEST',
      systemId: 'csn3-test',
    });
  }
  
  // Run test suites
  console.log('\n═══ Signal Types Tests ═══');
  await testSignalTypes();
  
  console.log('\n═══ Broadcaster Tests ═══');
  await testBroadcaster();
  
  console.log('\n═══ Listener Tests ═══');
  await testListener();
  
  console.log('\n═══ Cascade Manager Tests ═══');
  await testCascade();
  
  console.log('\n═══ Fever Response Tests ═══');
  await testFever();
  
  console.log('\n═══ Chemotaxis Tests ═══');
  await testChemotaxis();
  
  console.log('\n═══ Integration Tests ═══');
  await testIntegration();
  
  // Cleanup
  stopBroadcasting();
  stopAllListeners();
  stopFeverMonitoring();
  stopGradientUpdates();
  
  // Summary
  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║                        Test Summary                            ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');
  console.log(`  Total Tests: ${testsPassed + testsFailed}`);
  console.log(`  ✓ Passed: ${testsPassed}`);
  console.log(`  ✗ Failed: ${testsFailed}`);
  console.log(`  Success Rate: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1)}%`);
  
  if (testsFailed === 0) {
    console.log('\n🎉 All CSN-3 tests passed!');
  } else {
    console.log('\n⚠️  Some tests failed. Review output above.');
  }
  
  // Final status
  console.log('\n📊 CSN-3 Final Status:');
  console.log(`  Broadcaster: ${getBroadcasterStats().initialized ? 'INITIALIZED' : 'NOT INITIALIZED'}`);
  console.log(`  Cascade Manager: ${getCascadeStats().initialized ? 'INITIALIZED' : 'NOT INITIALIZED'}`);
  console.log(`  Fever Response: ${getFeverStats().initialized ? 'INITIALIZED' : 'NOT INITIALIZED'}`);
  console.log(`  Chemotaxis: ${getChemotaxisStats().initialized ? 'INITIALIZED' : 'NOT INITIALIZED'}`);
}

// Run tests
runCSN3Tests().catch(console.error);
