/**
 * TELEMETRY SPINE — Test Suite
 * 
 * Validates the complete telemetry pipeline:
 * 1. Event Store functionality
 * 2. Fluorescent probe tracking
 * 3. Homeostasis packet generation
 * 4. Physics modulation
 * 5. Organism integration hooks
 */

import {
  // Initialization
  initTelemetrySpine,
  shutdownTelemetrySpine,
  resetTelemetrySpine,
  isSpineInitialized,
  
  // Event emission
  emitLifecycleEvent,
  emitGovernanceEvent,
  emitCognitionEvent,
  recordProteinCrystallization,
  recordE2Validation,
  recordLorenzStep,
  recordGeneExpression,
  
  // Subscription
  subscribe,
  
  // Queries
  getHomeostasisPacket,
  getLorenzTelemetry,
  getMeshMetrics,
  getTelemetryStatus,
  getProbes,
  queryGTEEvents,
  getRecentGTEEvents,
  getEventStats,
  getChromosomeVisualization,
  
  // Physics modulation
  computeModulatedLorenzParams,
  computeModulatedResistance,
  computeModulatedCurvatureThreshold,
  computeModulatedE2Strictness,
  
  // Node health
  updateNodeHealth,
  getAllNodeHealth,
} from './index';

import type { HomeostasisPacket, TelemetrySSEEvent } from './types';
import { ChromosomeId } from '../organism/genome/chromosome-map';

// =============================================================================
// TEST UTILITIES
// =============================================================================

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    testsPassed++;
  } else {
    console.log(`  ✗ ${message}`);
    testsFailed++;
  }
}

function section(name: string): void {
  console.log(`\n━━━ ${name} ━━━`);
}

// =============================================================================
// TESTS
// =============================================================================

async function runTests(): Promise<void> {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║         TELEMETRY SPINE TEST SUITE                            ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝\n');
  
  // -------------------------------------------------------------------------
  section('1. INITIALIZATION');
  // -------------------------------------------------------------------------
  
  resetTelemetrySpine();
  assert(!isSpineInitialized(), 'Spine starts uninitialized');
  
  initTelemetrySpine({
    homeostasisIntervalMs: 1000,
    initializeStandardProbes: true,
  });
  
  assert(isSpineInitialized(), 'Spine initializes successfully');
  
  const probes = getProbes();
  assert(probes.length > 0, `Standard probes initialized: ${probes.length} probes`);
  
  // -------------------------------------------------------------------------
  section('2. EVENT STORE');
  // -------------------------------------------------------------------------
  
  // Emit events
  const lifecycleEvent = emitLifecycleEvent('TEST_LIFECYCLE', { test: true });
  assert(!!lifecycleEvent.eventId, 'Lifecycle event has eventId');
  assert(lifecycleEvent.category === 'LIFECYCLE', 'Event has correct category');
  
  const governanceEvent = emitGovernanceEvent('TEST_GOVERNANCE', 'Test message', { test: true });
  assert(governanceEvent.constitutionalRelevance === true, 'Governance event has constitutional relevance');
  
  const cognitionEvent = emitCognitionEvent('TEST_COGNITION', 'Test cognition', { test: true });
  assert(cognitionEvent.category === 'COGNITION', 'Cognition event has correct category');
  
  // Query events
  const allEvents = getRecentGTEEvents(10);
  assert(allEvents.length >= 3, `Events stored: ${allEvents.length} events`);
  
  const lifecycleEvents = queryGTEEvents({ category: 'LIFECYCLE' });
  assert(lifecycleEvents.length >= 1, `Lifecycle events queryable: ${lifecycleEvents.length}`);
  
  const governanceEvents = queryGTEEvents({ category: 'GOVERNANCE' });
  assert(governanceEvents.length >= 1, `Governance events queryable: ${governanceEvents.length}`);
  
  // Stats
  const stats = getEventStats();
  assert(stats.totalEvents >= 3, `Event stats tracking: ${stats.totalEvents} total`);
  
  // -------------------------------------------------------------------------
  section('3. FLUORESCENT PROBES');
  // -------------------------------------------------------------------------
  
  // Check standard probes exist
  const lorenzProbe = probes.find(p => p.geneId === 'GENE_LORENZ_CORE');
  assert(!!lorenzProbe, 'Lorenz core probe exists');
  assert(lorenzProbe?.wavelength === 480, 'Lorenz probe has correct wavelength (blue)');
  
  const e2Probe = probes.find(p => p.geneId === 'GENE_E2_CONSTITUTIONAL');
  assert(!!e2Probe, 'E2 constitutional probe exists');
  assert(e2Probe?.wavelength === 650, 'E2 probe has correct wavelength (red)');
  
  // Update probe intensity
  recordGeneExpression('GENE_LORENZ_CORE', 0.8);
  const updatedProbes = getProbes();
  const updatedLorenzProbe = updatedProbes.find(p => p.geneId === 'GENE_LORENZ_CORE');
  assert(updatedLorenzProbe?.intensity === 0.8, `Probe intensity updated: ${updatedLorenzProbe?.intensity}`);
  
  // -------------------------------------------------------------------------
  section('4. CHROMOSOME VISUALIZATION');
  // -------------------------------------------------------------------------
  
  const chr6 = getChromosomeVisualization(ChromosomeId.CHR_GOVERNANCE);
  assert(chr6.subsystem === 'Governance', 'CHR6 is Governance subsystem');
  assert(chr6.genes.length > 0, `CHR6 has genes: ${chr6.genes.length}`);
  
  const chr8 = getChromosomeVisualization(ChromosomeId.CHR_INTEGRITY);
  assert(chr8.subsystem === 'Integrity', 'CHR8 is Integrity subsystem');
  
  // -------------------------------------------------------------------------
  section('5. LORENZ TELEMETRY');
  // -------------------------------------------------------------------------
  
  // Record Lorenz step
  recordLorenzStep(
    { x: 5.0, y: 10.0, z: 25.0, t: Date.now() },
    { sigma: 10, rho: 28, beta: 8/3 }
  );
  
  const lorenzTelemetry = getLorenzTelemetry();
  assert(!!lorenzTelemetry, 'Lorenz telemetry recorded');
  assert(lorenzTelemetry?.withinBounds === true, 'Lorenz state within bounds');
  assert(lorenzTelemetry?.currentWing === 'positive', `Current wing: ${lorenzTelemetry?.currentWing}`);
  
  // -------------------------------------------------------------------------
  section('6. NODE HEALTH & MESH METRICS');
  // -------------------------------------------------------------------------
  
  // Update node health
  updateNodeHealth('ORGANISM', {
    atpUsage: 0.3,
    sScore: 85,
    latency: 50,
    errorRate: 0.02,
  });
  
  const nodeHealth = getAllNodeHealth();
  assert(nodeHealth.length >= 1, `Nodes tracked: ${nodeHealth.length}`);
  
  const organismHealth = nodeHealth.find(n => n.nodeId === 'ORGANISM');
  assert(organismHealth?.status === 'healthy', `Organism status: ${organismHealth?.status}`);
  assert(organismHealth?.sScore === 85, `S-Score recorded: ${organismHealth?.sScore}`);
  
  // Wait for homeostasis update
  await new Promise(resolve => setTimeout(resolve, 1500));
  
  const meshMetrics = getMeshMetrics();
  assert(!!meshMetrics, 'Mesh metrics available');
  assert(!!(meshMetrics && meshMetrics.totalNodes !== undefined && meshMetrics.totalNodes >= 1), `Total nodes: ${meshMetrics?.totalNodes}`);
  
  // -------------------------------------------------------------------------
  section('7. HOMEOSTASIS PACKET');
  // -------------------------------------------------------------------------
  
  const packet = getHomeostasisPacket();
  assert(!!packet, 'Homeostasis packet available');
  assert(!!(packet && packet.metabolicPressure !== undefined && packet.metabolicPressure >= 0 && packet.metabolicPressure <= 1), 
    `Metabolic pressure in range: ${packet?.metabolicPressure?.toFixed(3)}`);
  assert(!!(packet && packet.stressIndex !== undefined && packet.stressIndex >= 0 && packet.stressIndex <= 1),
    `Stress index in range: ${packet?.stressIndex?.toFixed(3)}`);
  assert(!!(packet && packet.coherenceIndex !== undefined && packet.coherenceIndex >= 0 && packet.coherenceIndex <= 1),
    `Coherence index in range: ${packet?.coherenceIndex?.toFixed(3)}`);
  
  // -------------------------------------------------------------------------
  section('8. PHYSICS MODULATION');
  // -------------------------------------------------------------------------
  
  if (packet) {
    const lorenzParams = computeModulatedLorenzParams(packet);
    assert(lorenzParams.sigma > 0, `Modulated sigma: ${lorenzParams.sigma.toFixed(2)}`);
    assert(lorenzParams.rho > 0, `Modulated rho: ${lorenzParams.rho.toFixed(2)}`);
    assert(lorenzParams.beta > 0, `Modulated beta: ${lorenzParams.beta.toFixed(2)}`);
    assert(lorenzParams.dt > 0, `Modulated dt: ${lorenzParams.dt.toFixed(4)}`);
    
    const resistance = computeModulatedResistance(packet);
    assert(resistance.ru > 0, `Resistance ru: ${resistance.ru.toFixed(3)}`);
    assert(resistance.conditionNumber >= 1, `Condition number: ${resistance.conditionNumber.toFixed(3)}`);
    
    const curvatureThreshold = computeModulatedCurvatureThreshold(packet);
    assert(curvatureThreshold > 0, `Curvature threshold: ${curvatureThreshold.toFixed(3)}`);
    
    const e2Strictness = computeModulatedE2Strictness(packet);
    assert(e2Strictness >= 1, `E2 strictness: ${e2Strictness.toFixed(3)}`);
  }
  
  // -------------------------------------------------------------------------
  section('9. SUBSCRIPTION');
  // -------------------------------------------------------------------------
  
  let receivedEvents: TelemetrySSEEvent[] = [];
  const unsubscribe = subscribe(event => {
    receivedEvents.push(event);
  });
  
  // Emit some events
  recordProteinCrystallization('PROT_TEST', 'GENE_TEST');
  recordE2Validation('PROT_TEST', true);
  
  // Small delay for async processing
  await new Promise(resolve => setTimeout(resolve, 100));
  
  assert(receivedEvents.length >= 2, `Received events via subscription: ${receivedEvents.length}`);
  
  const proteinEvent = receivedEvents.find(e => e.type === 'protein_crystallized');
  assert(!!proteinEvent, 'Protein crystallization event received');
  
  unsubscribe();
  
  // -------------------------------------------------------------------------
  section('10. STATUS');
  // -------------------------------------------------------------------------
  
  const status = getTelemetryStatus();
  assert(status.initialized === true, 'Status shows initialized');
  assert(status.eventStore.totalEvents > 0, `Events in store: ${status.eventStore.totalEvents}`);
  assert(status.probes.count > 0, `Probes active: ${status.probes.count}`);
  assert(status.subscribers >= 0, `Subscribers: ${status.subscribers}`);
  
  // -------------------------------------------------------------------------
  section('CLEANUP');
  // -------------------------------------------------------------------------
  
  shutdownTelemetrySpine();
  assert(!isSpineInitialized(), 'Spine shutdown successfully');
  
  // -------------------------------------------------------------------------
  // RESULTS
  // -------------------------------------------------------------------------
  
  console.log('\n╔═══════════════════════════════════════════════════════════════╗');
  console.log('║                      TEST RESULTS                              ║');
  console.log('╠═══════════════════════════════════════════════════════════════╣');
  console.log(`║  Passed: ${testsPassed.toString().padEnd(4)} | Failed: ${testsFailed.toString().padEnd(4)} | Total: ${(testsPassed + testsFailed).toString().padEnd(4)}              ║`);
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  
  if (testsFailed === 0) {
    console.log('\n✅ ALL TESTS PASSED — TELEMETRY SPINE OPERATIONAL\n');
  } else {
    console.log(`\n❌ ${testsFailed} TESTS FAILED — REVIEW REQUIRED\n`);
    process.exit(1);
  }
}

// Run tests
runTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
