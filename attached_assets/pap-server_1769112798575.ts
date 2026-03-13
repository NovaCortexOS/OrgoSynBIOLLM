/**
 * BIOLLM Percept-Action Protocol Server
 * 
 * This is the organism's external interface.
 * It exposes exactly three endpoints:
 * 
 * 1. GET  /api/percept      - Get current Percept Packet
 * 2. POST /api/command      - Send a Motor Command
 * 3. WS   /api/stream       - Real-time Percept stream
 * 
 * There are NO other endpoints. The UI has no other way to interact.
 */

import {
  PerceptPacket,
  MotorCommand,
  MotorCommandResponse,
  StreamEvent,
  BabelCoordinate,
  SEMANTIC_REGIONS,
} from './pap-types';

import { PerceptEmitter, perceptEmitter } from './percept-emitter';
import { handleMotorCommand, Commands } from './motor-handler';

// ============================================================================
// SERVER STATE
// ============================================================================

let tickInterval: NodeJS.Timeout | null = null;
const TICK_RATE_MS = 50; // 20 Hz

// Stream subscribers (would be WebSocket in real impl)
const subscribers: ((event: StreamEvent) => void)[] = [];

// ============================================================================
// TICK LOOP
// ============================================================================

function startTickLoop() {
  if (tickInterval) return;
  
  tickInterval = setInterval(() => {
    // Advance organism tick
    perceptEmitter.tick();
    
    // Emit tick event to subscribers
    const tickEvent: StreamEvent = {
      type: 'TICK',
      tick: perceptEmitter.getTick(),
      timestamp: Date.now()
    };
    
    broadcast(tickEvent);
    
    // Periodically emit full percept (every 10 ticks)
    if (perceptEmitter.getTick() % 10 === 0) {
      const fullPercept: StreamEvent = {
        type: 'PERCEPT_FULL',
        percept: perceptEmitter.emitPercept()
      };
      broadcast(fullPercept);
    }
  }, TICK_RATE_MS);
  
  console.log('[PAP Server] Tick loop started at', TICK_RATE_MS, 'ms interval');
}

function stopTickLoop() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
    console.log('[PAP Server] Tick loop stopped');
  }
}

function broadcast(event: StreamEvent) {
  for (const subscriber of subscribers) {
    try {
      subscriber(event);
    } catch (e) {
      console.error('[PAP Server] Subscriber error:', e);
    }
  }
}

// ============================================================================
// API HANDLERS
// ============================================================================

/**
 * GET /api/percept
 * Returns the current Percept Packet
 */
function handleGetPercept(): PerceptPacket {
  return perceptEmitter.emitPercept();
}

/**
 * POST /api/command
 * Processes a Motor Command
 */
function handlePostCommand(command: MotorCommand): MotorCommandResponse {
  const response = handleMotorCommand(command);
  
  // Broadcast receipt to subscribers
  const receiptEvent: StreamEvent = {
    type: 'RECEIPT_EMITTED',
    receipt: response.receipt
  };
  broadcast(receiptEvent);
  
  // If there's a percept delta, broadcast it
  if (response.perceptDelta) {
    const deltaEvent: StreamEvent = {
      type: 'PERCEPT_DELTA',
      delta: response.perceptDelta,
      tick: perceptEmitter.getTick()
    };
    broadcast(deltaEvent);
  }
  
  return response;
}

/**
 * Subscribe to stream
 */
function subscribe(callback: (event: StreamEvent) => void): () => void {
  subscribers.push(callback);
  console.log('[PAP Server] New subscriber, total:', subscribers.length);
  
  // Return unsubscribe function
  return () => {
    const index = subscribers.indexOf(callback);
    if (index > -1) {
      subscribers.splice(index, 1);
      console.log('[PAP Server] Subscriber removed, total:', subscribers.length);
    }
  };
}

// ============================================================================
// DEMO / TEST MODE
// ============================================================================

function runDemo() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║     BIOLLM Percept-Action Protocol (PAP) - Demo                ║');
  console.log('║                                                                ║');
  console.log('║     "The UI is an organ of BioLLM, not a client of BioLLM"    ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');
  
  // Start tick loop
  startTickLoop();
  
  // Subscribe to events
  const unsubscribe = subscribe((event) => {
    if (event.type === 'RECEIPT_EMITTED') {
      console.log(`[Receipt] ${event.receipt.transitionType}: ${event.receipt.evidence.trigger}`);
    }
  });
  
  // === Test 1: Get initial percept ===
  console.log('\n═══ TEST 1: Initial Percept Packet ═══\n');
  const percept = handleGetPercept();
  console.log(`  Tick: ${percept.tick}`);
  console.log(`  State Hash: ${percept.stateHash}`);
  console.log(`  Viewport: (${percept.viewport.center.u}, ${percept.viewport.center.v}, ${percept.viewport.center.w})`);
  console.log(`  Regions: ${percept.regions.length}`);
  console.log(`  Gravity Wells: ${percept.gravityWells.length}`);
  console.log(`  Towers: ${percept.towerGrid.totalTowers}`);
  console.log(`  ATP: ${(percept.telemetry.atp * 100).toFixed(1)}%`);
  
  // === Test 2: Navigate to Metabolism region ===
  console.log('\n═══ TEST 2: Navigate to Metabolism Region ═══\n');
  const metabolismRegion = SEMANTIC_REGIONS.find(r => r.type === 'METABOLISM')!;
  console.log(`  Target: Metabolism at (${metabolismRegion.center.u}, ${metabolismRegion.center.v}, ${metabolismRegion.center.w})`);
  
  const navCommand = Commands.navigate(metabolismRegion.center);
  const navResponse = handlePostCommand(navCommand);
  console.log(`  Success: ${navResponse.success}`);
  console.log(`  Receipt: ${navResponse.receipt.id}`);
  
  const afterNav = handleGetPercept();
  console.log(`  New viewport: (${afterNav.viewport.center.u}, ${afterNav.viewport.center.v}, ${afterNav.viewport.center.w})`);
  
  // === Test 3: Submit a query ===
  console.log('\n═══ TEST 3: Submit Query ═══\n');
  const queryCommand = Commands.submitQuery('What is human sovereignty?');
  const queryResponse = handlePostCommand(queryCommand);
  console.log(`  Query: "What is human sovereignty?"`);
  console.log(`  Success: ${queryResponse.success}`);
  console.log(`  Receipt: ${queryResponse.receipt.id}`);
  
  const afterQuery = handleGetPercept();
  console.log(`  Processing state: ${afterQuery.currentQuery.processingState}`);
  if (afterQuery.currentQuery.semanticPosition) {
    const pos = afterQuery.currentQuery.semanticPosition;
    console.log(`  Semantic position: (${pos.u}, ${pos.v}, ${pos.w})`);
  }
  
  // === Test 4: Create a basin (simulating memory write) ===
  console.log('\n═══ TEST 4: Form Basin (Memory Write) ═══\n');
  const basinReceipt = perceptEmitter.handleAddBasin(
    { u: 128, v: 200, w: 200 },
    8.5,
    60,
    'Sovereignty Principle',
    'CONSTITUTIONAL'
  );
  console.log(`  Basin created: Sovereignty Principle`);
  console.log(`  Receipt: ${basinReceipt.id}`);
  
  const afterBasin = handleGetPercept();
  console.log(`  Total gravity wells: ${afterBasin.gravityWells.length}`);
  const newWell = afterBasin.gravityWells.find(w => w.label === 'Sovereignty Principle');
  if (newWell) {
    console.log(`  Basin depth (α): ${newWell.depth.toFixed(2)}`);
    console.log(`  Basin width (σ): ${newWell.width.toFixed(2)}`);
    console.log(`  Serial: ${newWell.serialNumber}`);
  }
  
  // === Test 5: Navigate to the new basin ===
  console.log('\n═══ TEST 5: Navigate to Basin ═══\n');
  if (newWell) {
    const basinNavCommand = Commands.navigate(newWell.center);
    handlePostCommand(basinNavCommand);
    
    const atBasin = handleGetPercept();
    console.log(`  Now at: (${atBasin.viewport.center.u}, ${atBasin.viewport.center.v}, ${atBasin.viewport.center.w})`);
    
    // Check which region we're in
    const nearbyRegion = SEMANTIC_REGIONS.find(r => {
      const dist = Math.sqrt(
        (r.center.u - atBasin.viewport.center.u) ** 2 +
        (r.center.v - atBasin.viewport.center.v) ** 2 +
        (r.center.w - atBasin.viewport.center.w) ** 2
      );
      return dist <= r.radius;
    });
    
    if (nearbyRegion) {
      console.log(`  In region: ${nearbyRegion.label}`);
    } else {
      console.log(`  Not in any defined region (open manifold)`);
    }
  }
  
  // === Test 6: Show semantic regions ===
  console.log('\n═══ TEST 6: Semantic Regions (Fixed Locations) ═══\n');
  console.log('  These are PLACES you navigate to, not panels you open:\n');
  for (const region of SEMANTIC_REGIONS) {
    console.log(`    ${region.label.padEnd(20)} @ (${region.center.u.toString().padStart(3)}, ${region.center.v.toString().padStart(3)}, ${region.center.w.toString().padStart(3)}) r=${region.radius}`);
  }
  
  // === Test 7: Telemetry ===
  console.log('\n═══ TEST 7: Organism Telemetry ═══\n');
  const finalPercept = handleGetPercept();
  const t = finalPercept.telemetry;
  console.log(`  ATP:          ${(t.atp * 100).toFixed(1)}% (${t.atpRaw.toFixed(1)} / ${t.atpCapacity})`);
  console.log(`  Stress:       ${(t.stress * 100).toFixed(1)}%`);
  console.log(`  Coherence:    ${(t.coherence * 100).toFixed(1)}%`);
  console.log(`  Kondo T:      ${t.kondoTemperature}`);
  console.log(`  Kondo Z:      ${t.kondoScreening.toFixed(4)}`);
  console.log(`  Global SNR:   ${t.globalSNR.toFixed(2)}`);
  console.log(`  Lorenz:       (${t.lorenzState.x.toFixed(2)}, ${t.lorenzState.y.toFixed(2)}, ${t.lorenzState.z.toFixed(2)})`);
  console.log(`  Heartbeat:    ${t.heartbeatBPM.toFixed(0)} BPM`);
  
  // === Test 8: Receipt chain ===
  console.log('\n═══ TEST 8: WORM Receipt Chain (Audit Trail) ═══\n');
  console.log(`  Chain head: ${finalPercept.receiptChainHead}`);
  console.log(`  Recent receipts:`);
  for (const receipt of finalPercept.recentReceipts.slice(-5)) {
    console.log(`    [${receipt.tick}] ${receipt.transitionType}: ${receipt.evidence.trigger}`);
  }
  
  // Stop tick loop
  setTimeout(() => {
    stopTickLoop();
    unsubscribe();
    
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                    DEMO COMPLETE                               ║');
    console.log('║                                                                ║');
    console.log('║  The manifold IS the UI. Navigation IS interaction.           ║');
    console.log('║  Every state change produces a WORM receipt.                  ║');
    console.log('║  The frontend is a thin retina - it renders, nothing more.   ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');
  }, 500);
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  handleGetPercept,
  handlePostCommand,
  subscribe,
  startTickLoop,
  stopTickLoop,
  runDemo,
  perceptEmitter,
  Commands
};

// Run demo if executed directly
runDemo();
