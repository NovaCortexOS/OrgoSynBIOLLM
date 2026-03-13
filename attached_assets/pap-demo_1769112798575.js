#!/usr/bin/env node
/**
 * BIOLLM Percept-Action Protocol (PAP) - Standalone Demo
 * 
 * "The UI is an organ of BioLLM, not a client of BioLLM"
 * 
 * This demonstrates:
 * 1. Semantic regions as FIXED LOCATIONS in Babel space
 * 2. Navigation as the PRIMARY interaction model
 * 3. Percept Packets as the ONLY truth source
 * 4. Motor Commands as the ONLY way to interact
 * 5. WORM receipts for EVERY state change
 * 
 * Run with: node pap-demo.js
 */

// ============================================================================
// SEMANTIC REGIONS - Fixed locations in Babel space
// ============================================================================

const SEMANTIC_REGIONS = [
  { id: 'metabolism',     label: 'Metabolism',      center: { u: 30,  v: 30,  w: 128 }, radius: 25, type: 'METABOLISM' },
  { id: 'memory_hot',     label: 'Active Memory',   center: { u: 200, v: 128, w: 128 }, radius: 40, type: 'MEMORY_HOT' },
  { id: 'memory_cold',    label: 'Memory Archive',  center: { u: 230, v: 128, w: 60  }, radius: 30, type: 'MEMORY_COLD' },
  { id: 'constitution',   label: 'Constitution',    center: { u: 128, v: 220, w: 220 }, radius: 35, type: 'CONSTITUTION' },
  { id: 'cognition',      label: 'Cognition',       center: { u: 128, v: 128, w: 128 }, radius: 50, type: 'COGNITION' },
  { id: 'crystallization',label: 'Crystallization', center: { u: 128, v: 60,  w: 128 }, radius: 30, type: 'CRYSTALLIZATION' },
  { id: 'audit',          label: 'Audit Trail',     center: { u: 60,  v: 200, w: 128 }, radius: 25, type: 'AUDIT' },
  { id: 'telemetry',      label: 'Telemetry',       center: { u: 60,  v: 128, w: 200 }, radius: 25, type: 'TELEMETRY' },
  { id: 'lorenz',         label: 'Lorenz Heart',    center: { u: 128, v: 128, w: 30  }, radius: 20, type: 'LORENZ' },
];

// ============================================================================
// ORGANISM STATE
// ============================================================================

const state = {
  tick: 0,
  stateHash: '00000000',
  
  viewport: { center: { u: 128, v: 128, w: 128 }, zoom: 1.0, projection: '2D_UV' },
  
  basins: new Map(),
  
  query: null,
  queryPosition: null,
  processingState: 'IDLE',
  
  atp: 1000,
  atpCapacity: 1000,
  stress: 0,
  
  lorenz: { x: 1, y: 1, z: 1 },
  
  receipts: [],
  receiptChainHead: 'genesis'
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function babelDistance(a, b) {
  return Math.sqrt((a.u - b.u) ** 2 + (a.v - b.v) ** 2 + (a.w - b.w) ** 2);
}

function findRegion(coord) {
  for (const region of SEMANTIC_REGIONS) {
    if (babelDistance(coord, region.center) <= region.radius) {
      return region;
    }
  }
  return null;
}

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// ============================================================================
// RECEIPT GENERATION
// ============================================================================

function emitReceipt(type, trigger, payload) {
  const prevHash = state.stateHash;
  state.stateHash = hash(JSON.stringify({ tick: state.tick, atp: state.atp, basins: state.basins.size }));
  
  const receipt = {
    id: `receipt_${state.tick}_${Date.now()}`,
    tick: state.tick,
    timestamp: Date.now(),
    type,
    trigger,
    prevHash,
    currHash: state.stateHash,
    payload,
    chainPointer: state.receiptChainHead
  };
  
  state.receiptChainHead = receipt.id;
  state.receipts.push(receipt);
  
  return receipt;
}

// ============================================================================
// PERCEPT GENERATION
// ============================================================================

function emitPercept() {
  return {
    tick: state.tick,
    timestamp: Date.now(),
    stateHash: state.stateHash,
    receiptChainHead: state.receiptChainHead,
    
    viewport: { ...state.viewport },
    regions: SEMANTIC_REGIONS,
    
    gravityWells: Array.from(state.basins.values()).map(b => ({
      id: b.id,
      center: b.center,
      depth: b.depth,
      width: b.width,
      label: b.label,
      serial: b.serial,
      denomination: b.denomination
    })),
    
    currentQuery: {
      text: state.query,
      position: state.queryPosition,
      state: state.processingState
    },
    
    telemetry: {
      atp: state.atp / state.atpCapacity,
      atpRaw: state.atp,
      stress: state.stress,
      lorenz: { ...state.lorenz },
      heartbeat: 60 + Math.sqrt(state.lorenz.x**2 + state.lorenz.y**2 + state.lorenz.z**2) * 2
    },
    
    recentReceipts: state.receipts.slice(-5)
  };
}

// ============================================================================
// MOTOR COMMAND HANDLERS
// ============================================================================

function handleNavigate(target) {
  state.viewport.center = target;
  return emitReceipt('NAVIGATION', 'navigate', { target });
}

function handleSubmitQuery(query) {
  state.query = query;
  state.queryPosition = {
    u: Math.abs(hash(query).charCodeAt(0) % 256),
    v: Math.abs(hash(query).charCodeAt(1) % 256),
    w: Math.abs(hash(query).charCodeAt(2) % 256)
  };
  state.processingState = 'NAVIGATING';
  return emitReceipt('QUERY', 'submit_query', { query });
}

function handleAddBasin(center, depth, width, label, denomination) {
  const id = `basin_${Date.now()}`;
  const serial = `${denomination.slice(0, 4)}-2026A-${hash(id).slice(0, 8)}-XX`;
  
  state.basins.set(id, { id, center, depth, width, label, serial, denomination, createdAt: Date.now() });
  state.atp -= depth * 0.5;
  
  return emitReceipt('BASIN_FORMED', 'add_basin', { id, label, center });
}

function tick() {
  state.tick++;
  
  // Update Lorenz
  const { x, y, z } = state.lorenz;
  const sigma = 10, rho = 28, beta = 8/3, dt = 0.01;
  state.lorenz = {
    x: x + sigma * (y - x) * dt,
    y: y + (x * (rho - z) - y) * dt,
    z: z + (x * y - beta * z) * dt
  };
  
  // Regenerate ATP
  state.atp = Math.min(state.atpCapacity, state.atp + 0.05);
}

// ============================================================================
// DEMO
// ============================================================================

console.log('╔════════════════════════════════════════════════════════════════╗');
console.log('║     BIOLLM Percept-Action Protocol (PAP) - Demo                ║');
console.log('║                                                                ║');
console.log('║     "The UI is an organ of BioLLM, not a client of BioLLM"    ║');
console.log('║                                                                ║');
console.log('║     PARADIGM SHIFT:                                            ║');
console.log('║     • No floating panels - regions are PLACES to navigate     ║');
console.log('║     • The manifold IS the UI                                   ║');
console.log('║     • Navigation IS interaction                                ║');
console.log('║     • Every change produces a WORM receipt                     ║');
console.log('╚════════════════════════════════════════════════════════════════╝\n');

// === Show semantic regions ===
console.log('═══ SEMANTIC REGIONS (Fixed Locations in Babel Space) ═══\n');
console.log('  These are PLACES you navigate to, not panels you open:\n');
for (const r of SEMANTIC_REGIONS) {
  const coord = `(${r.center.u.toString().padStart(3)}, ${r.center.v.toString().padStart(3)}, ${r.center.w.toString().padStart(3)})`;
  console.log(`    ${r.label.padEnd(18)} @ ${coord}  r=${r.radius.toString().padStart(2)}  [${r.type}]`);
}

// === Initial percept ===
console.log('\n═══ INITIAL PERCEPT PACKET ═══\n');
let percept = emitPercept();
console.log(`  Tick:       ${percept.tick}`);
console.log(`  State Hash: ${percept.stateHash}`);
console.log(`  Viewport:   (${percept.viewport.center.u}, ${percept.viewport.center.v}, ${percept.viewport.center.w})`);
console.log(`  ATP:        ${(percept.telemetry.atp * 100).toFixed(1)}%`);

// === Navigate to Metabolism ===
console.log('\n═══ MOTOR COMMAND: Navigate to Metabolism ═══\n');
const metabolismRegion = SEMANTIC_REGIONS.find(r => r.type === 'METABOLISM');
console.log(`  Command: NAVIGATE to (${metabolismRegion.center.u}, ${metabolismRegion.center.v}, ${metabolismRegion.center.w})`);

const navReceipt = handleNavigate(metabolismRegion.center);
console.log(`  Receipt: ${navReceipt.id}`);
console.log(`  Type:    ${navReceipt.type}`);

percept = emitPercept();
console.log(`  Now at:  (${percept.viewport.center.u}, ${percept.viewport.center.v}, ${percept.viewport.center.w})`);

const currentRegion = findRegion(percept.viewport.center);
console.log(`  Region:  ${currentRegion ? currentRegion.label : 'Open manifold'}`);

// === Navigate to Constitution ===
console.log('\n═══ MOTOR COMMAND: Navigate to Constitution ═══\n');
const constitutionRegion = SEMANTIC_REGIONS.find(r => r.type === 'CONSTITUTION');
console.log(`  Command: NAVIGATE to (${constitutionRegion.center.u}, ${constitutionRegion.center.v}, ${constitutionRegion.center.w})`);

handleNavigate(constitutionRegion.center);
percept = emitPercept();
console.log(`  Now at:  (${percept.viewport.center.u}, ${percept.viewport.center.v}, ${percept.viewport.center.w})`);
console.log(`  Region:  ${findRegion(percept.viewport.center)?.label || 'Open manifold'}`);

// === Submit query ===
console.log('\n═══ MOTOR COMMAND: Submit Query ═══\n');
const queryReceipt = handleSubmitQuery('What protects human sovereignty?');
console.log(`  Query:    "What protects human sovereignty?"`);
console.log(`  Receipt:  ${queryReceipt.id}`);

percept = emitPercept();
console.log(`  Position: (${percept.currentQuery.position.u}, ${percept.currentQuery.position.v}, ${percept.currentQuery.position.w})`);
console.log(`  State:    ${percept.currentQuery.state}`);

// === Add basin ===
console.log('\n═══ MOTOR COMMAND: Form Basin (Memory Write) ═══\n');
const basinReceipt = handleAddBasin(
  { u: 128, v: 200, w: 200 },
  8.5,
  60,
  'Sovereignty Principle',
  'CONSTITUTIONAL'
);
console.log(`  Basin:    "Sovereignty Principle"`);
console.log(`  Center:   (128, 200, 200)`);
console.log(`  Depth α:  8.5`);
console.log(`  Width σ:  60`);
console.log(`  Receipt:  ${basinReceipt.id}`);

percept = emitPercept();
console.log(`  Wells:    ${percept.gravityWells.length}`);
console.log(`  ATP:      ${(percept.telemetry.atp * 100).toFixed(1)}%`);

// === Navigate to basin ===
console.log('\n═══ MOTOR COMMAND: Navigate to Basin ═══\n');
const well = percept.gravityWells[0];
handleNavigate(well.center);
percept = emitPercept();
console.log(`  Navigated to basin: ${well.label}`);
console.log(`  Now at:   (${percept.viewport.center.u}, ${percept.viewport.center.v}, ${percept.viewport.center.w})`);
console.log(`  Serial:   ${well.serial}`);

// === Tick a few times ===
console.log('\n═══ TICK ADVANCE (Organism Heartbeat) ═══\n');
for (let i = 0; i < 5; i++) {
  tick();
}
percept = emitPercept();
console.log(`  Tick:     ${percept.tick}`);
console.log(`  Lorenz:   (${percept.telemetry.lorenz.x.toFixed(2)}, ${percept.telemetry.lorenz.y.toFixed(2)}, ${percept.telemetry.lorenz.z.toFixed(2)})`);
console.log(`  Heartbeat: ${percept.telemetry.heartbeat.toFixed(0)} BPM`);

// === Receipt chain ===
console.log('\n═══ WORM RECEIPT CHAIN (Audit Trail) ═══\n');
console.log(`  Chain head: ${percept.receiptChainHead}`);
console.log(`  Recent receipts:`);
for (const r of percept.recentReceipts) {
  console.log(`    [${r.tick}] ${r.type}: ${r.trigger}`);
}

// === Final state ===
console.log('\n═══ FINAL PERCEPT PACKET ═══\n');
console.log(`  Tick:        ${percept.tick}`);
console.log(`  State Hash:  ${percept.stateHash}`);
console.log(`  Viewport:    (${percept.viewport.center.u}, ${percept.viewport.center.v}, ${percept.viewport.center.w})`);
console.log(`  Wells:       ${percept.gravityWells.length}`);
console.log(`  ATP:         ${(percept.telemetry.atp * 100).toFixed(1)}%`);
console.log(`  Receipts:    ${state.receipts.length}`);

console.log('\n╔════════════════════════════════════════════════════════════════╗');
console.log('║                    DEMO COMPLETE                               ║');
console.log('║                                                                ║');
console.log('║  KEY INSIGHTS:                                                 ║');
console.log('║  • The manifold IS the UI - there are no separate panels      ║');
console.log('║  • Metabolism, Memory, Constitution are PLACES to visit       ║');
console.log('║  • Navigation through Babel space IS the interaction model    ║');
console.log('║  • Every state change produces a WORM receipt                 ║');
console.log('║  • The frontend is a thin retina - it renders, nothing more   ║');
console.log('║  • Backend emits Percept Packets - the ONLY source of truth   ║');
console.log('╚════════════════════════════════════════════════════════════════╝\n');
