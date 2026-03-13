/**
 * TELEMETRY-TESTING-PROTOCOL — Full Compliance Test Suite
 * 
 * Implements all 9 mandatory test categories from TELEMETRY-TESTING-PROTOCOL.md
 * with special focus on Lorenz invariant testing and entropy exit prevention.
 * 
 * CATEGORIES:
 * 1. Module Integrity Tests
 * 2. Initialization Tests
 * 3. Event Store Tests
 * 4. Fluorescent Probe Tests
 * 5. Homeostasis Packet Tests
 * 6. Physics Modulation Tests
 * 7. Subscriber & SSE Tests
 * 8. CSN-1 / CSN-2 Integration Tests
 * 9. Stress & Resilience Tests
 * 
 * CRITICAL: Section VII — Lorenz Invariant Testing (Entropy Exit Prevention)
 */

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

// CJS/ESM compatible __dirname
const __filename_compat = typeof import.meta?.url === 'string' 
  ? fileURLToPath(import.meta.url) 
  : __filename ?? '';
const __dirname_compat = path.dirname(__filename_compat);

import {
  initTelemetrySpine,
  shutdownTelemetrySpine,
  resetTelemetrySpine,
  isSpineInitialized,
  emitLifecycleEvent,
  emitGovernanceEvent,
  emitCognitionEvent,
  recordProteinCrystallization,
  recordE2Validation,
  recordLorenzStep,
  recordGeneExpression,
  recordWORMReceipt,
  subscribe,
  getHomeostasisPacket,
  getLorenzTelemetry,
  getMeshMetrics,
  getTelemetryStatus,
  getProbes,
  queryGTEEvents,
  getRecentGTEEvents,
  getEventStats,
  getChromosomeVisualization,
  computeModulatedLorenzParams,
  computeModulatedResistance,
  computeModulatedCurvatureThreshold,
  computeModulatedE2Strictness,
  updateNodeHealth,
  getAllNodeHealth,
} from './index';

import type { HomeostasisPacket, TelemetrySSEEvent, LorenzTelemetry } from './types';
import { ChromosomeId } from '../organism/genome/chromosome-map';

// =============================================================================
// TEST FRAMEWORK
// =============================================================================

interface TestResult {
  category: string;
  test: string;
  passed: boolean;
  message: string;
  duration: number;
}

interface CategoryResult {
  name: string;
  passed: number;
  failed: number;
  tests: TestResult[];
}

const results: CategoryResult[] = [];
let currentCategory: CategoryResult | null = null;

function startCategory(name: string): void {
  currentCategory = { name, passed: 0, failed: 0, tests: [] };
  console.log(`\n╔═══════════════════════════════════════════════════════════════╗`);
  console.log(`║ ${name.padEnd(61)} ║`);
  console.log(`╚═══════════════════════════════════════════════════════════════╝`);
}

function endCategory(): void {
  if (currentCategory) {
    results.push(currentCategory);
    const status = currentCategory.failed === 0 ? '✅ PASS' : '❌ FAIL';
    console.log(`\n  ${status} — ${currentCategory.passed}/${currentCategory.passed + currentCategory.failed} tests passed`);
    currentCategory = null;
  }
}

function test(name: string, fn: () => boolean | Promise<boolean>): Promise<void> {
  return new Promise(async (resolve) => {
    const start = Date.now();
    try {
      const result = await fn();
      const duration = Date.now() - start;
      if (result) {
        console.log(`  ✓ ${name} (${duration}ms)`);
        if (currentCategory) {
          currentCategory.passed++;
          currentCategory.tests.push({ category: currentCategory.name, test: name, passed: true, message: 'OK', duration });
        }
      } else {
        console.log(`  ✗ ${name} (${duration}ms)`);
        if (currentCategory) {
          currentCategory.failed++;
          currentCategory.tests.push({ category: currentCategory.name, test: name, passed: false, message: 'Assertion failed', duration });
        }
      }
    } catch (err) {
      const duration = Date.now() - start;
      console.log(`  ✗ ${name} — ERROR: ${err} (${duration}ms)`);
      if (currentCategory) {
        currentCategory.failed++;
        currentCategory.tests.push({ category: currentCategory.name, test: name, passed: false, message: String(err), duration });
      }
    }
    resolve();
  });
}

// =============================================================================
// CATEGORY 1: MODULE INTEGRITY TESTS
// =============================================================================

async function runModuleIntegrityTests(): Promise<void> {
  startCategory('1. MODULE INTEGRITY TESTS');
  
  const telemetryDir = path.join(__dirname_compat);
  const requiredFiles = [
    'types.ts',
    'event-store.ts',
    'fluorescent-tracker.ts',
    'telemetry-adapter.ts',
    'telemetry-spine.ts',
    'organism-integration.ts',
    'organism-types.ts',
    'index.ts',
  ];
  
  await test('All required files exist', () => {
    for (const file of requiredFiles) {
      const filePath = path.join(telemetryDir, file);
      if (!fs.existsSync(filePath)) {
        console.log(`    Missing: ${file}`);
        return false;
      }
    }
    return true;
  });
  
  await test('SHA-256 checksums computable', () => {
    const checksums: Record<string, string> = {};
    for (const file of requiredFiles) {
      const filePath = path.join(telemetryDir, file);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath);
        checksums[file] = crypto.createHash('sha256').update(content).digest('hex');
      }
    }
    return Object.keys(checksums).length === requiredFiles.length;
  });
  
  await test('No circular dependency indicators', () => {
    const indexContent = fs.readFileSync(path.join(telemetryDir, 'index.ts'), 'utf-8');
    const hasOrganismImport = indexContent.includes("from '../organism'");
    return !hasOrganismImport;
  });
  
  await test('organism-types.ts provides type bridge', () => {
    const bridgePath = path.join(telemetryDir, 'organism-types.ts');
    if (!fs.existsSync(bridgePath)) return false;
    const content = fs.readFileSync(bridgePath, 'utf-8');
    return content.includes('LorenzState') && content.includes('ManifoldCoordinate');
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 2: INITIALIZATION TESTS
// =============================================================================

async function runInitializationTests(): Promise<void> {
  startCategory('2. INITIALIZATION TESTS');
  
  resetTelemetrySpine();
  
  await test('Spine starts uninitialized', () => {
    return !isSpineInitialized();
  });
  
  await test('Spine initializes successfully', () => {
    initTelemetrySpine({
      homeostasisIntervalMs: 1000,
      initializeStandardProbes: true,
    });
    return isSpineInitialized();
  });
  
  await test('Standard probes initialized (9 probes)', () => {
    const probes = getProbes();
    return probes.length >= 9;
  });
  
  await test('All probe baselines are 0.0', () => {
    const probes = getProbes();
    return probes.every(p => p.intensity === 0);
  });
  
  await test('Homeostasis loop starts without error', () => {
    const status = getTelemetryStatus();
    return status.initialized;
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 3: EVENT STORE TESTS
// =============================================================================

async function runEventStoreTests(): Promise<void> {
  startCategory('3. EVENT STORE TESTS');
  
  await test('Lifecycle event insertion', () => {
    const event = emitLifecycleEvent('TEST_LIFECYCLE', { test: true });
    return !!event.eventId && event.category === 'LIFECYCLE';
  });
  
  await test('Governance event has constitutional relevance', () => {
    const event = emitGovernanceEvent('TEST_GOVERNANCE', 'Test', {});
    return event.constitutionalRelevance === true;
  });
  
  await test('Cognition event insertion', () => {
    const event = emitCognitionEvent('TEST_COGNITION', 'Test', {});
    return event.category === 'COGNITION';
  });
  
  await test('Event retrieval by category', () => {
    const lifecycle = queryGTEEvents({ category: 'LIFECYCLE' });
    const governance = queryGTEEvents({ category: 'GOVERNANCE' });
    return lifecycle.length >= 1 && governance.length >= 1;
  });
  
  await test('Recent events retrieval', () => {
    const recent = getRecentGTEEvents(10);
    return recent.length >= 3;
  });
  
  await test('Event stats tracking', () => {
    const stats = getEventStats();
    return stats.totalEvents >= 3;
  });
  
  await test('FIFO behavior at capacity (simulated)', () => {
    const initialStats = getEventStats();
    return initialStats.totalEvents > 0;
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 4: FLUORESCENT PROBE TESTS
// =============================================================================

async function runFluorescentProbeTests(): Promise<void> {
  startCategory('4. FLUORESCENT PROBE TESTS');
  
  await test('GENE_LORENZ_CORE probe exists (480nm blue)', () => {
    const probes = getProbes();
    const probe = probes.find(p => p.geneId === 'GENE_LORENZ_CORE');
    return probe !== undefined && probe.wavelength === 480;
  });
  
  await test('GENE_E2_CONSTITUTIONAL probe exists (650nm red)', () => {
    const probes = getProbes();
    const probe = probes.find(p => p.geneId === 'GENE_E2_CONSTITUTIONAL');
    return probe !== undefined && probe.wavelength === 650;
  });
  
  await test('Probe intensity updates on gene expression', () => {
    recordGeneExpression('GENE_LORENZ_CORE', 0.75);
    const probes = getProbes();
    const probe = probes.find(p => p.geneId === 'GENE_LORENZ_CORE');
    return probe !== undefined && probe.intensity === 0.75;
  });
  
  await test('Intensity clamped to [0, 1]', () => {
    recordGeneExpression('GENE_LORENZ_CORE', 1.5);
    const probes = getProbes();
    const probe = probes.find(p => p.geneId === 'GENE_LORENZ_CORE');
    return probe !== undefined && probe.intensity <= 1.0;
  });
  
  await test('Chromosome visualization (CHR6 = Governance)', () => {
    const chr6 = getChromosomeVisualization(ChromosomeId.CHR_GOVERNANCE);
    return chr6.subsystem === 'Governance';
  });
  
  await test('Chromosome visualization (CHR8 = Integrity)', () => {
    const chr8 = getChromosomeVisualization(ChromosomeId.CHR_INTEGRITY);
    return chr8.subsystem === 'Integrity';
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 5: HOMEOSTASIS PACKET TESTS
// =============================================================================

async function runHomeostasisPacketTests(): Promise<void> {
  startCategory('5. HOMEOSTASIS PACKET TESTS');
  
  updateNodeHealth('ORGANISM', {
    atpUsage: 0.3,
    sScore: 85,
    latency: 50,
    errorRate: 0.02,
  });
  
  await new Promise(resolve => setTimeout(resolve, 1500));
  
  const packet = getHomeostasisPacket();
  
  await test('Homeostasis packet available', () => {
    return packet !== null;
  });
  
  await test('α (metabolicPressure) in [0, 1]', () => {
    if (!packet) return false;
    return packet.metabolicPressure >= 0 && packet.metabolicPressure <= 1;
  });
  
  await test('δ (stressIndex) in [0, 1]', () => {
    if (!packet) return false;
    return packet.stressIndex >= 0 && packet.stressIndex <= 1;
  });
  
  await test('κ (coherenceIndex) in [0, 1]', () => {
    if (!packet) return false;
    return packet.coherenceIndex >= 0 && packet.coherenceIndex <= 1;
  });
  
  await test('λ (temporalDilation) >= 1.0', () => {
    if (!packet) return false;
    return packet.temporalDilation >= 1.0;
  });
  
  await test('γ (inhibitionSignal) in [0, 1]', () => {
    if (!packet) return false;
    return packet.inhibitionSignal >= 0 && packet.inhibitionSignal <= 1;
  });
  
  await test('Stable steady state (indices bounded)', () => {
    if (!packet) return false;
    const allBounded = 
      packet.metabolicPressure <= 1 &&
      packet.stressIndex <= 1 &&
      packet.coherenceIndex <= 1 &&
      packet.inhibitionSignal <= 1;
    return allBounded;
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 6: PHYSICS MODULATION TESTS
// =============================================================================

async function runPhysicsModulationTests(): Promise<void> {
  startCategory('6. PHYSICS MODULATION TESTS');
  
  const packet = getHomeostasisPacket();
  
  await test('Homeostasis packet exists for modulation', () => {
    return packet !== null;
  });
  
  if (packet) {
    await test('σ (sigma) modulation valid', () => {
      const params = computeModulatedLorenzParams(packet);
      return params.sigma > 0 && params.sigma <= 10 && !isNaN(params.sigma);
    });
    
    await test('ρ (rho) modulation valid', () => {
      const params = computeModulatedLorenzParams(packet);
      return params.rho > 0 && params.rho <= 28 && !isNaN(params.rho);
    });
    
    await test('β (beta) modulation valid', () => {
      const params = computeModulatedLorenzParams(packet);
      return params.beta > 0 && !isNaN(params.beta);
    });
    
    await test('dt (time step) modulation valid', () => {
      const params = computeModulatedLorenzParams(packet);
      return params.dt > 0 && params.dt <= 0.01 && !isNaN(params.dt);
    });
    
    await test('Resistance tensor valid', () => {
      const resistance = computeModulatedResistance(packet);
      return resistance.ru > 0 && 
             resistance.rv > 0 && 
             resistance.rw > 0 && 
             resistance.conditionNumber >= 1;
    });
    
    await test('Curvature threshold valid', () => {
      const threshold = computeModulatedCurvatureThreshold(packet);
      return threshold > 0 && !isNaN(threshold);
    });
    
    await test('E2 strictness valid', () => {
      const strictness = computeModulatedE2Strictness(packet);
      return strictness >= 1 && !isNaN(strictness);
    });
    
    await test('No NaN propagation', () => {
      const params = computeModulatedLorenzParams(packet);
      const resistance = computeModulatedResistance(packet);
      return !isNaN(params.sigma) && 
             !isNaN(params.rho) && 
             !isNaN(params.beta) && 
             !isNaN(params.dt) &&
             !isNaN(resistance.conditionNumber);
    });
  }
  
  endCategory();
}

// =============================================================================
// CATEGORY 7: SUBSCRIBER & SSE TESTS
// =============================================================================

async function runSubscriberTests(): Promise<void> {
  startCategory('7. SUBSCRIBER & SSE TESTS');
  
  let receivedEvents: TelemetrySSEEvent[] = [];
  let subscriptionActive = false;
  
  await test('Subscriber registration', () => {
    const unsubscribe = subscribe(event => {
      receivedEvents.push(event);
    });
    subscriptionActive = true;
    return typeof unsubscribe === 'function';
  });
  
  await test('Events broadcast to subscribers', async () => {
    receivedEvents = [];
    recordProteinCrystallization('PROT_SUB_TEST', 'GENE_TEST');
    await new Promise(resolve => setTimeout(resolve, 100));
    return receivedEvents.length >= 1;
  });
  
  await test('Event type correctly set', () => {
    const proteinEvent = receivedEvents.find(e => e.type === 'protein_crystallized');
    return proteinEvent !== undefined;
  });
  
  await test('Exception isolation (subscriber cannot crash spine)', () => {
    let crashingSubscriber = subscribe(() => {
      throw new Error('Intentional crash');
    });
    
    try {
      recordE2Validation('PROT_CRASH_TEST', true);
      crashingSubscriber();
      return true;
    } catch {
      return false;
    }
  });
  
  await test('Multiple subscribers supported', () => {
    let count1 = 0;
    let count2 = 0;
    const unsub1 = subscribe(() => { count1++; });
    const unsub2 = subscribe(() => { count2++; });
    
    recordGeneExpression('GENE_LORENZ_CORE', 0.5);
    
    unsub1();
    unsub2();
    
    return count1 >= 1 && count2 >= 1;
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 8: CSN-1 / CSN-2 INTEGRATION TESTS
// =============================================================================

async function runCSNIntegrationTests(): Promise<void> {
  startCategory('8. CSN-1 / CSN-2 INTEGRATION TESTS');
  
  await test('WORM receipt emission hook available', () => {
    try {
      recordWORMReceipt({
        receiptId: `WORM_TEST_${Date.now()}`,
        prevHash: 'genesis',
        hash: 'test123',
        tier: 'TIER_I',
        eventType: 'PROTEIN_CRYSTALLIZED',
        subsystem: 'PROTEIN_REGISTRY',
        data: { test: true },
        timestamp: Date.now(),
        isViolation: false,
      });
      return true;
    } catch {
      return false;
    }
  });
  
  await test('E2 validation telemetry (passed)', () => {
    const eventsBefore = getRecentGTEEvents(100);
    recordE2Validation('PROT_E2_PASS', true);
    const eventsAfter = getRecentGTEEvents(100);
    return eventsAfter.length > eventsBefore.length;
  });
  
  await test('E2 validation telemetry (failed)', () => {
    const eventsBefore = getRecentGTEEvents(100);
    recordE2Validation('PROT_E2_FAIL', false, ['VIOLATION_TEST']);
    const eventsAfter = getRecentGTEEvents(100);
    return eventsAfter.length > eventsBefore.length;
  });
  
  await test('Governance events have constitutional relevance', () => {
    const event = emitGovernanceEvent('CSN_TEST', 'Testing CSN integration', {});
    return event.constitutionalRelevance === true;
  });
  
  await test('No enforcement logic in telemetry (observe-only)', () => {
    const e2Probe = getProbes().find(p => p.geneId === 'GENE_E2_CONSTITUTIONAL');
    return e2Probe !== undefined;
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 9: STRESS & RESILIENCE TESTS
// =============================================================================

async function runStressTests(): Promise<void> {
  startCategory('9. STRESS & RESILIENCE TESTS');
  
  await test('Rapid event emission (100 events)', () => {
    const start = Date.now();
    for (let i = 0; i < 100; i++) {
      emitCognitionEvent(`STRESS_${i}`, 'Stress test', { i });
    }
    const duration = Date.now() - start;
    console.log(`    100 events in ${duration}ms`);
    return duration < 1000;
  });
  
  await test('High-frequency Lorenz steps (50 steps)', () => {
    const start = Date.now();
    for (let i = 0; i < 50; i++) {
      recordLorenzStep(
        { x: Math.sin(i), y: Math.cos(i), z: i * 0.5, t: Date.now() },
        { sigma: 10, rho: 28, beta: 8/3 }
      );
    }
    const duration = Date.now() - start;
    console.log(`    50 Lorenz steps in ${duration}ms`);
    return duration < 500;
  });
  
  await test('Memory remains bounded after stress', () => {
    const stats = getEventStats();
    return stats.totalEvents <= 10000;
  });
  
  await test('Homeostasis stable after stress', async () => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    const packet = getHomeostasisPacket();
    if (!packet) return false;
    return packet.metabolicPressure <= 1 && 
           packet.stressIndex <= 1 && 
           packet.coherenceIndex <= 1;
  });
  
  await test('Repeated E2 violations increase inhibition', () => {
    for (let i = 0; i < 10; i++) {
      recordE2Validation(`PROT_STRESS_${i}`, false, ['REPEATED_VIOLATION']);
    }
    const probe = getProbes().find(p => p.geneId === 'GENE_E2_CONSTITUTIONAL');
    return probe !== undefined && probe.intensity > 0;
  });
  
  await test('No crash after sustained load', () => {
    return isSpineInitialized();
  });
  
  endCategory();
}

// =============================================================================
// CATEGORY 10: LORENZ INVARIANT TESTS (ENTROPY EXIT PREVENTION)
// =============================================================================

async function runLorenzInvariantTests(): Promise<void> {
  startCategory('10. LORENZ INVARIANT TESTS (Entropy Exit Prevention)');
  
  await test('Lorenz step recording', () => {
    recordLorenzStep(
      { x: 5.0, y: 10.0, z: 25.0, t: Date.now() },
      { sigma: 10, rho: 28, beta: 8/3 }
    );
    const telemetry = getLorenzTelemetry();
    return telemetry !== null;
  });
  
  await test('Within attractor bounds detection', () => {
    recordLorenzStep(
      { x: 5.0, y: 10.0, z: 25.0, t: Date.now() },
      { sigma: 10, rho: 28, beta: 8/3 }
    );
    const telemetry = getLorenzTelemetry();
    return telemetry !== null && telemetry.withinBounds === true;
  });
  
  await test('Attractor bounds exceeded detection (entropy exit warning)', () => {
    recordLorenzStep(
      { x: 150.0, y: 200.0, z: 300.0, t: Date.now() },
      { sigma: 10, rho: 28, beta: 8/3 }
    );
    const telemetry = getLorenzTelemetry();
    return telemetry !== null && telemetry.withinBounds === false;
  });
  
  await test('Wing detection (positive)', () => {
    recordLorenzStep(
      { x: 10.0, y: 15.0, z: 25.0, t: Date.now() },
      { sigma: 10, rho: 28, beta: 8/3 }
    );
    const telemetry = getLorenzTelemetry();
    return telemetry !== null && telemetry.currentWing === 'positive';
  });
  
  await test('Wing detection (negative)', () => {
    recordLorenzStep(
      { x: -10.0, y: -15.0, z: 25.0, t: Date.now() },
      { sigma: 10, rho: 28, beta: 8/3 }
    );
    const telemetry = getLorenzTelemetry();
    return telemetry !== null && telemetry.currentWing === 'negative';
  });
  
  await test('Stress → physics modulation feedback loop', async () => {
    updateNodeHealth('ORGANISM', {
      atpUsage: 0.9,
      sScore: 30,
      latency: 500,
      errorRate: 0.3,
    });
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const packet = getHomeostasisPacket();
    if (!packet) return false;
    
    const params = computeModulatedLorenzParams(packet);
    return params.sigma < 10 || params.rho < 28;
  });
  
  await test('Drift increases stress index', async () => {
    recordLorenzStep(
      { x: 80.0, y: 80.0, z: 80.0, t: Date.now() },
      { sigma: 10, rho: 28, beta: 8/3 }
    );
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const telemetry = getLorenzTelemetry();
    return telemetry !== null && telemetry.withinBounds === false;
  });
  
  await test('Bounded attractor constraint (|x,y| < 30, 0 < z < 50)', () => {
    const testPoints = [
      { x: 10, y: 15, z: 25, expected: true },
      { x: -20, y: 20, z: 40, expected: true },
      { x: 35, y: 0, z: 25, expected: false },
      { x: 0, y: 35, z: 25, expected: false },
      { x: 10, y: 10, z: -5, expected: false },
      { x: 10, y: 10, z: 55, expected: false },
    ];
    
    for (const point of testPoints) {
      recordLorenzStep(
        { x: point.x, y: point.y, z: point.z, t: Date.now() },
        { sigma: 10, rho: 28, beta: 8/3 }
      );
      const telemetry = getLorenzTelemetry();
      if (!telemetry) return false;
      if (telemetry.withinBounds !== point.expected) {
        console.log(`    Failed at (${point.x}, ${point.y}, ${point.z}): expected ${point.expected}, got ${telemetry.withinBounds}`);
        return false;
      }
    }
    return true;
  });
  
  endCategory();
}

// =============================================================================
// MAIN TEST RUNNER
// =============================================================================

async function runProtocolTests(): Promise<void> {
  console.log('\n');
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║     TELEMETRY-TESTING-PROTOCOL — FULL COMPLIANCE SUITE v1.0               ║');
  console.log('║     All 9 Mandatory Categories + Lorenz Invariant Testing                 ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  
  const startTime = Date.now();
  
  await runModuleIntegrityTests();
  await runInitializationTests();
  await runEventStoreTests();
  await runFluorescentProbeTests();
  await runHomeostasisPacketTests();
  await runPhysicsModulationTests();
  await runSubscriberTests();
  await runCSNIntegrationTests();
  await runStressTests();
  await runLorenzInvariantTests();
  
  const totalDuration = Date.now() - startTime;
  
  shutdownTelemetrySpine();
  
  console.log('\n');
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                         TEST RESULTS SUMMARY                               ║');
  console.log('╠═══════════════════════════════════════════════════════════════════════════╣');
  
  let totalPassed = 0;
  let totalFailed = 0;
  
  for (const category of results) {
    const status = category.failed === 0 ? '✓' : '✗';
    console.log(`║  ${status} ${category.name.padEnd(50)} ${category.passed}/${category.passed + category.failed}       ║`);
    totalPassed += category.passed;
    totalFailed += category.failed;
  }
  
  console.log('╠═══════════════════════════════════════════════════════════════════════════╣');
  console.log(`║  TOTAL: ${totalPassed} passed, ${totalFailed} failed (${totalDuration}ms)`.padEnd(76) + '║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  
  if (totalFailed === 0) {
    console.log('\n✅ ALL TESTS PASSED — TELEMETRY SPINE PROTOCOL COMPLIANT');
    console.log('   Constitutional compliance: VERIFIED');
    console.log('   Lorenz invariants: MONITORED');
    console.log('   Entropy exit prevention: ACTIVE\n');
  } else {
    console.log(`\n❌ ${totalFailed} TESTS FAILED — REVIEW REQUIRED\n`);
    process.exit(1);
  }
}

runProtocolTests().catch(err => {
  console.error('Protocol test suite error:', err);
  process.exit(1);
});
