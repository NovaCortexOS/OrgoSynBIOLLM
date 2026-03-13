#!/usr/bin/env node
/**
 * BIOLLM Memory Condensation System v2
 * 
 * ENHANCEMENTS (Strictly Ordered):
 * 1. σ (width) added to SIP identity hash
 * 2. Depth decay λ implemented (forgetting ≠ deletion)
 * 3. MCR-1 test instrumented (automated, repeatable)
 * 4. Convergence logging with visualization
 * 
 * Run with: node memory-system-v2.js
 */

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  // SIP Identity
  epoch: '2026A',
  
  // Decay parameters
  decayLambda: 0.00001,           // Decay constant (per millisecond)
  minDepth: 0.5,                   // Basin never fully disappears
  
  // ATP
  atpCapacity: 1000,
  atpRegenRate: 1,                 // per second
  
  // Write gates
  minVoteRatio: 0.7,
  maxDistance: 5.0,
  
  // MCR-1 Test
  mcrMaxSteps: 1000,
  mcrConvergenceThreshold: 5,     // Within 5 units = converged
  
  // Basin physics - CRITICAL for gravitational reach
  // Width (σ) determines how far the basin's pull extends
  // For 256x256x256 Babel space, need σ ~ 50-100 for useful reach
  baseWidth: 80,                   // Base abstraction radius
  widthCoherenceFactor: 0.3,       // How much coherence affects width
};

// ============================================================================
// DENOMINATION SYSTEM
// ============================================================================

const DENOM_PREFIX = { 
  CONSTITUTIONAL: 'CONST', 
  REFLEX: 'REFLEX', 
  KNOWLEDGE: 'KNOW', 
  EPHEMERAL: 'EPHEM' 
};

const CHECK_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// ============================================================================
// ENHANCED SIP HASH (includes σ/width)
// ============================================================================

/**
 * Hash function for SIP identity
 * NOW INCLUDES: center (u,v,w) + depth (α) + width (σ)
 */
function sipHash(coord, depth, width, salt = 0) {
  // CRITICAL: Include ALL curvature primitives in identity
  const combined = `${coord.u}:${coord.v}:${coord.w}:${depth.toFixed(4)}:${width.toFixed(4)}:${salt}`;
  
  let h = 5381;
  for (let i = 0; i < combined.length; i++) {
    h = ((h << 5) + h) ^ combined.charCodeAt(i);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Generate anchor digest for evidence chain
 */
function anchorDigest(stateHash, voteRatio, timestamp) {
  const combined = `${stateHash}:${voteRatio.toFixed(4)}:${timestamp}`;
  let h = 5381;
  for (let i = 0; i < combined.length; i++) {
    h = ((h << 5) + h) ^ combined.charCodeAt(i);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

const counters = new Map();

function genSerial(coord, depth, width, denom) {
  const key = `${CONFIG.epoch}:${coord.u}:${coord.v}:${coord.w}`;
  const cnt = counters.get(key) || 0;
  counters.set(key, cnt + 1);
  
  // ENHANCED: SIP hash now includes depth and width
  const coordHash = sipHash(coord, depth, width, cnt);
  
  const combined = `${DENOM_PREFIX[denom]}${CONFIG.epoch}${coordHash}`;
  let sum = 0;
  for (let i = 0; i < combined.length; i++) {
    sum += combined.charCodeAt(i) * ((i % 2 === 0) ? 1 : 3);
  }
  const check = CHECK_ALPHA[sum % CHECK_ALPHA.length] + 
                CHECK_ALPHA[Math.floor(sum / CHECK_ALPHA.length) % CHECK_ALPHA.length];
  
  return { 
    denom, 
    series: CONFIG.epoch, 
    coordHash, 
    check, 
    full: `${DENOM_PREFIX[denom]}-${CONFIG.epoch}-${coordHash}-${check}`,
    // Store curvature params in serial for verification
    curvature: { depth, width }
  };
}

// ============================================================================
// ATP METABOLIC SYSTEM
// ============================================================================

class AtpStore {
  constructor() {
    this.balance = CONFIG.atpCapacity;
    this.lastRegen = Date.now();
    this.history = [];
  }
  
  getBalance() {
    this.regenerate();
    return this.balance;
  }
  
  debit(amount, reason = 'unknown') {
    this.regenerate();
    if (this.balance < amount) {
      this.history.push({ type: 'DEBIT_FAIL', amount, reason, balance: this.balance, time: Date.now() });
      return false;
    }
    this.balance -= amount;
    this.history.push({ type: 'DEBIT', amount, reason, balance: this.balance, time: Date.now() });
    return true;
  }
  
  credit(amount, reason = 'unknown') {
    this.regenerate();
    this.balance = Math.min(CONFIG.atpCapacity, this.balance + amount);
    this.history.push({ type: 'CREDIT', amount, reason, balance: this.balance, time: Date.now() });
  }
  
  regenerate() {
    const now = Date.now();
    const elapsed = (now - this.lastRegen) / 1000;
    const regen = elapsed * CONFIG.atpRegenRate;
    this.balance = Math.min(CONFIG.atpCapacity, this.balance + regen);
    this.lastRegen = now;
  }
}

const atpStore = new AtpStore();

// ============================================================================
// DEPTH DECAY SYSTEM (λ)
// ============================================================================

/**
 * Calculate decayed depth based on time since last activation
 * α(t) = max(α₀ × exp(-λt), minDepth)
 * 
 * This implements "forgetting ≠ deletion":
 * - Basin becomes shallower (harder to fall into)
 * - But never fully disappears
 * - Retrieval still works, just costs more
 */
function calculateDecayedDepth(originalDepth, lastActivated) {
  const elapsed = Date.now() - lastActivated;
  const decayedDepth = originalDepth * Math.exp(-CONFIG.decayLambda * elapsed);
  return Math.max(decayedDepth, CONFIG.minDepth);
}

/**
 * Calculate ATP cost adjusted for decay
 * Shallower basins cost MORE to retrieve (they're harder to find)
 */
function decayAdjustedRetrievalCost(originalDepth, currentDepth) {
  const depthRatio = originalDepth / currentDepth;
  return currentDepth * 0.5 * depthRatio; // Cost increases as basin shallows
}

// ============================================================================
// COLD ARCHIVE
// ============================================================================

const archive = { 
  storage: new Map(), 
  index: new Map(), 
  stats: { total: 0, bytes: 0 } 
};

function archiveWrite(memory) {
  const data = JSON.stringify(memory);
  const ref = `arc_${sipHash(memory.center, memory.depth, memory.width, Date.now())}`;
  archive.storage.set(ref, data);
  archive.index.set(memory.serial.full, { 
    ref, 
    coord: memory.center, 
    label: memory.label, 
    denom: memory.denom,
    originalDepth: memory.depth,
    condensedAt: Date.now()
  });
  archive.stats.total++;
  archive.stats.bytes += data.length;
  return ref;
}

function archiveRead(serial) {
  const entry = archive.index.get(serial);
  if (!entry) return null;
  const data = archive.storage.get(entry.ref);
  return data ? JSON.parse(data) : null;
}

// ============================================================================
// ACTIVE BASINS WITH DECAY
// ============================================================================

const activeBasins = new Map();

/**
 * Get basin with decay applied
 */
function getBasinWithDecay(basinId) {
  const basin = activeBasins.get(basinId);
  if (!basin) return null;
  
  const currentDepth = calculateDecayedDepth(basin.originalDepth, basin.lastActivated);
  return {
    ...basin,
    depth: currentDepth,
    decayRatio: currentDepth / basin.originalDepth
  };
}

/**
 * Reinforce a basin (resets decay, increases depth via LTP)
 */
function reinforceBasin(basinId) {
  const basin = activeBasins.get(basinId);
  if (!basin) return null;
  
  basin.lastActivated = Date.now();
  basin.activations++;
  
  // LTP: repeated activation increases depth (up to max 10)
  if (basin.activations >= 10 && !basin.potentiated) {
    basin.potentiated = true;
    basin.originalDepth = Math.min(10, basin.originalDepth * 1.2);
    console.log(`  [LTP] Basin potentiated: ${basin.label}`);
  }
  
  return basin;
}

// ============================================================================
// WRITE PROTOCOL
// ============================================================================

function writeToManifold(req) {
  console.log(`[Write] "${req.label}"`);
  
  // Gate 1: Coherence
  if (req.evidence.voteRatio < CONFIG.minVoteRatio) {
    return { ok: false, reason: `coherence: ${req.evidence.voteRatio.toFixed(3)} < ${CONFIG.minVoteRatio}` };
  }
  
  // Gate 2: Distance
  if (req.evidence.distance > CONFIG.maxDistance) {
    return { ok: false, reason: `distance: ${req.evidence.distance.toFixed(3)} > ${CONFIG.maxDistance}` };
  }
  
  // Calculate initial curvature
  const depth = 3 + req.evidence.voteRatio * 7;
  // Width needs to be ~50-100 units to have gravitational reach in 256^3 space
  const width = CONFIG.baseWidth * (1 - req.evidence.voteRatio * CONFIG.widthCoherenceFactor);
  
  // Gate 3: ATP
  const cost = 5 + req.evidence.distance * 0.5;
  if (!atpStore.debit(cost, `write:${req.label}`)) {
    return { ok: false, reason: `ATP: need ${cost.toFixed(2)}, have ${atpStore.getBalance().toFixed(2)}` };
  }
  
  const denom = req.constitutional ? 'CONSTITUTIONAL' : 
                req.evidence.voteRatio > 0.95 ? 'REFLEX' : 'KNOWLEDGE';
  
  // ENHANCED: Serial now includes depth and width in hash
  const serial = genSerial(req.coord, depth, width, denom);
  
  const basin = {
    id: `basin_${serial.coordHash}`,
    center: req.coord,
    originalDepth: depth,      // Store original for decay calculation
    depth: depth,              // Current depth (will decay)
    width: width,
    label: req.label,
    text: req.text,
    activations: 1,
    lastActivated: Date.now(),
    createdAt: Date.now(),
    potentiated: false,
    serial
  };
  
  activeBasins.set(basin.id, basin);
  console.log(`  ✓ Minted ${serial.full} (α=${depth.toFixed(2)}, σ=${width.toFixed(2)})`);
  
  return { ok: true, basinId: basin.id, serial, atpCost: cost, depth, width };
}

// ============================================================================
// CONDENSATION (ZIP)
// ============================================================================

function condenseMemory(basinId) {
  const basin = getBasinWithDecay(basinId);
  if (!basin) return { ok: false, reason: 'not found' };
  
  const memory = {
    serial: basin.serial,
    denom: basin.serial.denom,
    center: basin.center,
    depth: basin.depth,                    // Store CURRENT (possibly decayed) depth
    originalDepth: basin.originalDepth,    // Also store original
    width: basin.width,
    label: basin.label,
    text: basin.text,
    activations: basin.activations,
    potentiated: basin.potentiated,
    condensedAt: Date.now(),
    decayRatioAtCondense: basin.decayRatio
  };
  
  const ref = archiveWrite(memory);
  const atpRecovered = basin.depth * 0.3;  // Recovery based on CURRENT depth
  atpStore.credit(atpRecovered, `condense:${basin.label}`);
  activeBasins.delete(basinId);
  
  console.log(`[Condense] Zipped ${basin.label} → ${basin.serial.full} (decay ratio: ${basin.decayRatio.toFixed(3)})`);
  return { ok: true, serial: basin.serial, ref, atpRecovered, decayRatio: basin.decayRatio };
}

// ============================================================================
// RETRIEVAL (UNZIP)
// ============================================================================

function retrieveMemory(serial) {
  // Check active first (with reinforcement)
  for (const [id, basin] of activeBasins) {
    if (basin.serial.full === serial) {
      reinforceBasin(id);
      const current = getBasinWithDecay(id);
      return { ok: true, basin: current, fromArchive: false, atpCost: 0 };
    }
  }
  
  // Fetch from archive
  const memory = archiveRead(serial);
  if (!memory) return { ok: false, reason: 'not found' };
  
  // Calculate cost (adjusted for decay)
  const cost = decayAdjustedRetrievalCost(memory.originalDepth, memory.depth);
  if (!atpStore.debit(cost, `retrieve:${memory.label}`)) {
    return { ok: false, reason: `ATP: need ${cost.toFixed(2)}, have ${atpStore.getBalance().toFixed(2)}` };
  }
  
  // Restore basin
  const basin = {
    id: `basin_${memory.serial.coordHash}`,
    center: memory.center,
    originalDepth: memory.originalDepth,
    depth: memory.depth,
    width: memory.width,
    label: memory.label,
    text: memory.text,
    activations: memory.activations + 1,
    lastActivated: Date.now(),
    createdAt: Date.now(),
    potentiated: memory.potentiated,
    serial: memory.serial
  };
  
  activeBasins.set(basin.id, basin);
  console.log(`[Retrieve] Unzipped ${serial} → ${basin.label}`);
  return { ok: true, basin, fromArchive: true, atpCost: cost };
}

// ============================================================================
// MCR-1: MANIFOLD CURVATURE RETRIEVAL TEST
// ============================================================================

/**
 * Simulates navigation through semantic space
 * Uses 3D space (Babel coordinates) for clearer physics
 * Returns number of steps to reach target (or maxSteps if timeout)
 */
function simulateNavigation(startPos3D, basins, maxSteps = CONFIG.mcrMaxSteps) {
  // Work in 3D Babel space for clarity
  let pos = { ...startPos3D };
  let steps = 0;
  const stepLog = [];
  
  while (steps < maxSteps) {
    // Calculate gradient from all basins
    let gradient = { u: 0, v: 0, w: 0 };
    let totalPull = 0;
    let minDist = Infinity;
    
    for (const basin of basins) {
      // Distance to basin center
      const du = basin.center.u - pos.u;
      const dv = basin.center.v - pos.v;
      const dw = basin.center.w - pos.w;
      const dist = Math.sqrt(du*du + dv*dv + dw*dw);
      
      minDist = Math.min(minDist, dist);
      
      // Check convergence (within 5 units = success)
      if (dist < 5) {
        stepLog.push({ step: steps, dist, converged: true });
        return { steps, converged: true, log: stepLog, finalDist: dist };
      }
      
      // Gravitational pull: α × exp(-d²/2σ²)
      // Basin width (σ) determines reach - larger σ = wider attraction
      const pull = basin.depth * Math.exp(-(dist*dist) / (2 * basin.width * basin.width));
      totalPull += pull;
      
      // Direction toward basin, weighted by pull
      if (dist > 0.1) {
        gradient.u += pull * du / dist;
        gradient.v += pull * dv / dist;
        gradient.w += pull * dw / dist;
      }
    }
    
    // Apply movement
    if (totalPull > 0.01) {
      // Geodesic movement - follow the gradient (fall toward basin)
      const stepSize = 2.0;  // How fast we move along gradient
      pos.u += gradient.u * stepSize;
      pos.v += gradient.v * stepSize;
      pos.w += gradient.w * stepSize;
    } else {
      // No significant gradient - random walk (flat space)
      pos.u += (Math.random() - 0.5) * 3;
      pos.v += (Math.random() - 0.5) * 3;
      pos.w += (Math.random() - 0.5) * 3;
    }
    
    // Keep in bounds [0, 255]
    pos.u = Math.max(0, Math.min(255, pos.u));
    pos.v = Math.max(0, Math.min(255, pos.v));
    pos.w = Math.max(0, Math.min(255, pos.w));
    
    steps++;
    if (steps % 50 === 0) {
      stepLog.push({ step: steps, dist: minDist, converged: false });
    }
  }
  
  // Calculate final distance
  let finalDist = Infinity;
  for (const basin of basins) {
    const du = basin.center.u - pos.u;
    const dv = basin.center.v - pos.v;
    const dw = basin.center.w - pos.w;
    finalDist = Math.min(finalDist, Math.sqrt(du*du + dv*dv + dw*dw));
  }
  
  return { steps: maxSteps, converged: false, log: stepLog, finalDist };
}

/**
 * MCR-1 Test: Measure speedup from basin curvature
 */
function runMCR1Test(targetCoord) {
  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║              MCR-1: Manifold Curvature Retrieval Test          ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');
  
  // Random starting position in Babel space (far from target)
  const startPos = {
    u: Math.random() * 255,
    v: Math.random() * 255,
    w: Math.random() * 255
  };
  
  // Ensure start is reasonably far from target
  const startDist = Math.sqrt(
    (startPos.u - targetCoord.u) ** 2 +
    (startPos.v - targetCoord.v) ** 2 +
    (startPos.w - targetCoord.w) ** 2
  );
  
  console.log(`  Start position: (${startPos.u.toFixed(1)}, ${startPos.v.toFixed(1)}, ${startPos.w.toFixed(1)})`);
  console.log(`  Target coord:   (${targetCoord.u}, ${targetCoord.v}, ${targetCoord.w})`);
  console.log(`  Initial distance: ${startDist.toFixed(1)} units`);
  
  // === PRE-WRITE TEST (Flat manifold - random walk only) ===
  console.log('\n  ═══ PRE-WRITE (Flat Manifold - Random Walk) ═══');
  const preWriteBasins = [];  // No basins = flat space
  const preResult = simulateNavigation({ ...startPos }, preWriteBasins);
  
  console.log(`  Steps: ${preResult.steps}`);
  console.log(`  Converged: ${preResult.converged}`);
  console.log(`  Final distance: ${preResult.finalDist?.toFixed(1) || 'N/A'} units`);
  visualizeSteps('Pre-Write', preResult.steps, CONFIG.mcrMaxSteps);
  
  // === WRITE OPERATION ===
  console.log('\n  ═══ WRITING CURVATURE ═══');
  const writeResult = writeToManifold({
    label: 'MCR-1 Target',
    coord: targetCoord,
    evidence: { voteRatio: 0.9, distance: 1.0 },
    constitutional: false
  });
  
  if (!writeResult.ok) {
    console.log(`  Write failed: ${writeResult.reason}`);
    return null;
  }
  
  console.log(`  Basin depth (α): ${writeResult.depth.toFixed(2)}`);
  console.log(`  Basin width (σ): ${writeResult.width.toFixed(2)}`);
  
  // === POST-WRITE TEST (Curved manifold - geodesic) ===
  console.log('\n  ═══ POST-WRITE (Curved Manifold - Geodesic) ═══');
  const postWriteBasins = Array.from(activeBasins.values()).map(b => getBasinWithDecay(b.id));
  const postResult = simulateNavigation({ ...startPos }, postWriteBasins);  // Same start
  
  console.log(`  Steps: ${postResult.steps}`);
  console.log(`  Converged: ${postResult.converged}`);
  console.log(`  Final distance: ${postResult.finalDist?.toFixed(1) || 'N/A'} units`);
  visualizeSteps('Post-Write', postResult.steps, CONFIG.mcrMaxSteps);
  
  // === SPEEDUP CALCULATION ===
  const speedup = preResult.steps / Math.max(1, postResult.steps);
  
  console.log('\n  ═══ RESULTS ═══');
  console.log(`  Pre-Write Steps:  ${preResult.steps} (${preResult.converged ? 'converged' : 'timeout'})`);
  console.log(`  Post-Write Steps: ${postResult.steps} (${postResult.converged ? 'converged' : 'timeout'})`);
  console.log(`  Speedup:          ${speedup.toFixed(1)}x`);
  
  if (postResult.converged && !preResult.converged) {
    console.log(`  ✓ PASS: Post-write converges where pre-write fails`);
  } else if (speedup >= 10) {
    console.log(`  ✓ PASS: Speedup ≥ 10x achieved`);
  } else if (speedup >= 2) {
    console.log(`  ⚠ PARTIAL: Speedup ${speedup.toFixed(1)}x (target: 10x)`);
  } else {
    console.log(`  ✗ FAIL: Insufficient speedup`);
  }
  
  return {
    preWriteSteps: preResult.steps,
    postWriteSteps: postResult.steps,
    speedup,
    preConverged: preResult.converged,
    postConverged: postResult.converged
  };
}

/**
 * ASCII visualization of convergence steps
 */
function visualizeSteps(label, steps, maxSteps) {
  const barWidth = 50;
  const filled = Math.min(barWidth, Math.round((steps / maxSteps) * barWidth));
  const bar = '█'.repeat(filled) + '░'.repeat(barWidth - filled);
  console.log(`  ${label.padEnd(12)} [${bar}] ${steps}/${maxSteps}`);
}

// ============================================================================
// DECAY VISUALIZATION TEST
// ============================================================================

function runDecayTest() {
  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║              Depth Decay Test (λ = ' + CONFIG.decayLambda + ')                  ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');
  
  // Write a test basin
  const result = writeToManifold({
    label: 'Decay Test Basin',
    coord: { u: 128, v: 128, w: 128 },
    evidence: { voteRatio: 0.85, distance: 2.0 },
    constitutional: false
  });
  
  if (!result.ok) {
    console.log(`  Write failed: ${result.reason}`);
    return;
  }
  
  const basinId = result.basinId;
  const original = activeBasins.get(basinId);
  console.log(`  Original depth: ${original.originalDepth.toFixed(4)}`);
  console.log(`  Min depth:      ${CONFIG.minDepth}`);
  console.log(`  Decay λ:        ${CONFIG.decayLambda}\n`);
  
  // Simulate time passage
  const timePoints = [0, 10000, 60000, 300000, 600000, 3600000]; // ms
  console.log('  Time (s)    Depth     Decay%    Retrieval Cost');
  console.log('  ─────────────────────────────────────────────────');
  
  for (const t of timePoints) {
    // Temporarily set lastActivated to simulate time passage
    const originalLastActivated = original.lastActivated;
    original.lastActivated = Date.now() - t;
    
    const current = getBasinWithDecay(basinId);
    const decayPct = ((1 - current.decayRatio) * 100).toFixed(1);
    const cost = decayAdjustedRetrievalCost(original.originalDepth, current.depth);
    
    const timeStr = (t / 1000).toFixed(0).padStart(6);
    const depthStr = current.depth.toFixed(4).padStart(8);
    const decayStr = (decayPct + '%').padStart(8);
    const costStr = cost.toFixed(2).padStart(10);
    
    console.log(`  ${timeStr}    ${depthStr}  ${decayStr}    ${costStr}`);
    
    // Restore
    original.lastActivated = originalLastActivated;
  }
  
  // Clean up
  activeBasins.delete(basinId);
}

// ============================================================================
// STATS
// ============================================================================

function getStats() {
  // Apply decay to all active basins for accurate stats
  const decayedBasins = Array.from(activeBasins.keys()).map(id => getBasinWithDecay(id));
  const avgDecay = decayedBasins.length > 0 
    ? decayedBasins.reduce((sum, b) => sum + b.decayRatio, 0) / decayedBasins.length 
    : 1;
  
  return {
    activeBasins: activeBasins.size,
    archivedMemories: archive.stats.total,
    atpBalance: atpStore.getBalance().toFixed(2),
    archiveBytes: archive.stats.bytes,
    avgDecayRatio: avgDecay.toFixed(4),
    atpHistory: atpStore.history.slice(-10)
  };
}

// ============================================================================
// MAIN DEMO
// ============================================================================

console.log('╔════════════════════════════════════════════════════════════════╗');
console.log('║     BIOLLM Memory Condensation System v2                       ║');
console.log('║                                                                ║');
console.log('║     ENHANCEMENTS:                                              ║');
console.log('║     1. σ (width) in SIP identity hash                         ║');
console.log('║     2. Depth decay λ (forgetting ≠ deletion)                  ║');
console.log('║     3. MCR-1 test instrumented                                 ║');
console.log('║     4. Convergence logging                                     ║');
console.log('╚════════════════════════════════════════════════════════════════╝\n');

// === TEST 1: Enhanced Serial Numbers ===
console.log('═══ TEST 1: Enhanced SIP Hash (includes σ) ═══\n');

const testCoord = { u: 200, v: 160, w: 200 };
const testDepth = 8.5;
const testWidth = 15.0;

console.log(`  Coord: (${testCoord.u}, ${testCoord.v}, ${testCoord.w})`);
console.log(`  Depth (α): ${testDepth}`);
console.log(`  Width (σ): ${testWidth}`);

const serial1 = genSerial(testCoord, testDepth, testWidth, 'CONSTITUTIONAL');
console.log(`  Serial: ${serial1.full}`);
console.log(`  Curvature in hash: ✓`);

// Show that different curvature = different hash
const serial2 = genSerial(testCoord, testDepth + 1, testWidth, 'CONSTITUTIONAL');
console.log(`\n  Same coord, different depth:`);
console.log(`    Depth ${testDepth}: ${serial1.coordHash}`);
console.log(`    Depth ${testDepth + 1}: ${serial2.coordHash}`);
console.log(`    Hashes differ: ${serial1.coordHash !== serial2.coordHash ? '✓' : '✗'}`);

// === TEST 2: Decay System ===
runDecayTest();

// === TEST 3: MCR-1 Speedup Test ===
const mcrResult = runMCR1Test({ u: 180, v: 180, w: 180 });

// === TEST 4: Full Lifecycle with Decay ===
console.log('\n═══ TEST 4: Full Lifecycle with Decay ═══\n');

// Write several memories
const memories = [
  { label: 'Constitutional Principle', coord: { u: 220, v: 200, w: 220 }, constitutional: true },
  { label: 'Knowledge Fact A', coord: { u: 100, v: 100, w: 100 }, constitutional: false },
  { label: 'Knowledge Fact B', coord: { u: 150, v: 150, w: 150 }, constitutional: false },
];

for (const m of memories) {
  writeToManifold({
    label: m.label,
    coord: m.coord,
    evidence: { voteRatio: 0.88, distance: 2.0 },
    constitutional: m.constitutional
  });
}

console.log(`\n  Active basins: ${activeBasins.size}`);

// Condense one
const toCondense = Array.from(activeBasins.values()).find(b => b.label === 'Knowledge Fact A');
if (toCondense) {
  condenseMemory(toCondense.id);
}

// Retrieve it
const archived = Array.from(archive.index.keys())[0];
if (archived) {
  retrieveMemory(archived);
}

// === Final Stats ===
console.log('\n═══ FINAL SYSTEM STATE ═══\n');
const stats = getStats();
console.log(`  Active basins:     ${stats.activeBasins}`);
console.log(`  Archived memories: ${stats.archivedMemories}`);
console.log(`  ATP balance:       ${stats.atpBalance}`);
console.log(`  Avg decay ratio:   ${stats.avgDecayRatio}`);
console.log(`  Archive size:      ${stats.archiveBytes} bytes`);

console.log('\n  Active Basins:');
for (const [id, basin] of activeBasins) {
  const current = getBasinWithDecay(id);
  console.log(`    - ${basin.label}`);
  console.log(`      Serial: ${basin.serial.full}`);
  console.log(`      Depth: ${current.depth.toFixed(2)} (original: ${basin.originalDepth.toFixed(2)}, decay: ${((1-current.decayRatio)*100).toFixed(1)}%)`);
}

console.log('\n╔════════════════════════════════════════════════════════════════╗');
console.log('║                    ALL TESTS COMPLETE                          ║');
console.log('╚════════════════════════════════════════════════════════════════╝');
