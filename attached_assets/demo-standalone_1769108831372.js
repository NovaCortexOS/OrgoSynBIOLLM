#!/usr/bin/env node
/**
 * BIOLLM Memory Condensation System - Complete Demo
 * Run with: node demo-standalone.js
 */

// === SERIAL NUMBER SYSTEM ===
const DENOM_PREFIX = { CONSTITUTIONAL: 'CONST', REFLEX: 'REFLEX', KNOWLEDGE: 'KNOW', EPHEMERAL: 'EPHEM' };
const CHECK_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let epoch = '2026A';
const counters = new Map();

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function genSerial(coord, denom) {
  const key = `${epoch}:${coord.u}:${coord.v}:${coord.w}`;
  const cnt = counters.get(key) || 0;
  counters.set(key, cnt + 1);
  const coordHash = hash(`${coord.u}:${coord.v}:${coord.w}:${cnt}`);
  const combined = `${DENOM_PREFIX[denom]}${epoch}${coordHash}`;
  let sum = 0;
  for (let i = 0; i < combined.length; i++) sum += combined.charCodeAt(i) * ((i % 2 === 0) ? 1 : 3);
  const check = CHECK_ALPHA[sum % CHECK_ALPHA.length] + CHECK_ALPHA[Math.floor(sum / CHECK_ALPHA.length) % CHECK_ALPHA.length];
  return { denom, series: epoch, coordHash, check, full: `${DENOM_PREFIX[denom]}-${epoch}-${coordHash}-${check}` };
}

// === ATP METABOLIC SYSTEM ===
let atpBalance = 1000;
function debitATP(amt) { if (atpBalance < amt) return false; atpBalance -= amt; return true; }
function creditATP(amt) { atpBalance = Math.min(1000, atpBalance + amt); }

// === COLD ARCHIVE ===
const archive = { storage: new Map(), index: new Map(), stats: { total: 0, bytes: 0 } };

function archiveWrite(memory) {
  const data = JSON.stringify(memory);
  const ref = `arc_${hash(data)}`;
  archive.storage.set(ref, data);
  archive.index.set(memory.serial.full, { ref, coord: memory.center, label: memory.label, denom: memory.denom });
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

// === ACTIVE BASINS (Hot Memory) ===
const activeBasins = new Map();

// === WRITE PROTOCOL ===
function writeToManifold(req) {
  console.log(`[Write] "${req.label}"`);
  
  // Fail-closed gates
  if (req.evidence.voteRatio < 0.7) return { ok: false, reason: 'low coherence' };
  if (req.evidence.distance > 5.0) return { ok: false, reason: 'high distance' };
  
  const cost = 5 + req.evidence.distance * 0.5;
  if (!debitATP(cost)) return { ok: false, reason: 'insufficient ATP' };
  
  const denom = req.constitutional ? 'CONSTITUTIONAL' : 
                req.evidence.voteRatio > 0.95 ? 'REFLEX' : 'KNOWLEDGE';
  const serial = genSerial(req.coord, denom);
  
  const basin = {
    id: `basin_${serial.coordHash}`,
    center: req.coord,
    depth: 3 + req.evidence.voteRatio * 7,
    width: 25 * (1 - req.evidence.voteRatio * 0.5),
    label: req.label,
    text: req.text,
    activations: 1,
    potentiated: false,
    serial
  };
  
  activeBasins.set(basin.id, basin);
  console.log(`  ✓ Minted ${serial.full}`);
  return { ok: true, basinId: basin.id, serial, atpCost: cost };
}

// === CONDENSATION (ZIP) ===
function condenseMemory(basinId) {
  const basin = activeBasins.get(basinId);
  if (!basin) return { ok: false, reason: 'not found' };
  
  const memory = {
    serial: basin.serial,
    denom: basin.serial.denom,
    center: basin.center,
    depth: basin.depth,
    width: basin.width,
    label: basin.label,
    text: basin.text,
    activations: basin.activations,
    potentiated: basin.potentiated,
    condensedAt: Date.now()
  };
  
  const ref = archiveWrite(memory);
  const atpRecovered = basin.depth * 0.3;
  creditATP(atpRecovered);
  activeBasins.delete(basinId);
  
  console.log(`[Condense] Zipped ${basin.label} → ${basin.serial.full}`);
  return { ok: true, serial: basin.serial, ref, atpRecovered };
}

// === RETRIEVAL (UNZIP) ===
function retrieveMemory(serial) {
  // Check active first
  for (const [id, basin] of activeBasins) {
    if (basin.serial.full === serial) {
      basin.activations++;
      return { ok: true, basin, fromArchive: false, atpCost: 0 };
    }
  }
  
  // Fetch from archive
  const memory = archiveRead(serial);
  if (!memory) return { ok: false, reason: 'not found' };
  
  const cost = memory.depth * 0.5;
  if (!debitATP(cost)) return { ok: false, reason: 'insufficient ATP' };
  
  const basin = {
    id: `basin_${memory.serial.coordHash}`,
    center: memory.center,
    depth: memory.depth,
    width: memory.width,
    label: memory.label,
    text: memory.text,
    activations: memory.activations + 1,
    potentiated: memory.potentiated,
    serial: memory.serial
  };
  
  activeBasins.set(basin.id, basin);
  console.log(`[Retrieve] Unzipped ${serial} → ${basin.label}`);
  return { ok: true, basin, fromArchive: true, atpCost: cost };
}

// === UTILITY ===
function babelDist(a, b) {
  return Math.sqrt((a.u-b.u)**2 + (a.v-b.v)**2 + (a.w-b.w)**2);
}

function getStats() {
  return {
    activeBasins: activeBasins.size,
    archivedMemories: archive.stats.total,
    atpBalance: atpBalance.toFixed(2),
    archiveBytes: archive.stats.bytes
  };
}

// ============================================================================
// DEMO EXECUTION
// ============================================================================

console.log('╔════════════════════════════════════════════════════════════════╗');
console.log('║     BIOLLM Memory Condensation System - Demo                   ║');
console.log('║     "Learning = Writing Curvature"                             ║');
console.log('║     "Memories are zipped, not decayed"                         ║');
console.log('╚════════════════════════════════════════════════════════════════╝\n');

// === TEST 1: Serial Numbers ===
console.log('═══ TEST 1: Serial Number System ═══\n');
const coords = [
  { u: 220, v: 200, w: 220 },
  { u: 200, v: 160, w: 200 },
  { u: 180, v: 220, w: 160 },
];
const denoms = ['CONSTITUTIONAL', 'REFLEX', 'KNOWLEDGE'];

coords.forEach((c, i) => {
  const s = genSerial(c, denoms[i]);
  console.log(`  ${s.full} [${s.denom}]`);
});

// === TEST 2: Write Protocol ===
console.log('\n═══ TEST 2: Write Protocol (Fail-Closed Gates) ═══\n');
console.log(`  Initial ATP: ${atpBalance.toFixed(2)}\n`);

// Valid write
const result1 = writeToManifold({
  label: 'Human Sovereignty',
  coord: { u: 220, v: 200, w: 220 },
  evidence: { voteRatio: 0.92, distance: 1.5 },
  constitutional: true,
  text: 'Human sovereignty is absolute and non-delegable.'
});
console.log(`  Result: ${result1.ok ? '✓ Success' : '✗ ' + result1.reason}\n`);

// Failed write - low coherence
const result2 = writeToManifold({
  label: 'Uncertain Memory',
  coord: { u: 100, v: 100, w: 100 },
  evidence: { voteRatio: 0.5, distance: 1.0 }
});
console.log(`  Low coherence test: ${result2.ok ? '✓ Success' : '✗ ' + result2.reason}\n`);

// More valid writes
const memories = [
  { label: 'Cognitive Sanctuary', coord: { u: 200, v: 160, w: 200 }, text: 'Thought is inviolable.' },
  { label: 'Data Sovereignty', coord: { u: 180, v: 220, w: 160 }, text: 'Data ownership is absolute.' },
  { label: 'Knowledge Item 1', coord: { u: 100, v: 100, w: 100 } },
  { label: 'Knowledge Item 2', coord: { u: 150, v: 150, w: 150 } },
];

memories.forEach(m => {
  writeToManifold({
    label: m.label,
    coord: m.coord,
    evidence: { voteRatio: 0.88, distance: 2.0 },
    constitutional: !!m.text,
    text: m.text
  });
});

console.log(`\n  Active basins: ${activeBasins.size}`);
console.log(`  ATP balance: ${atpBalance.toFixed(2)}`);

// === TEST 3: Condensation (ZIP) ===
console.log('\n═══ TEST 3: Condensation (ZIP) ═══\n');

// Find and condense knowledge items
const toCondense = [];
for (const [id, basin] of activeBasins) {
  if (basin.label.includes('Knowledge')) toCondense.push(id);
}

toCondense.forEach(id => {
  const result = condenseMemory(id);
  if (result.ok) {
    console.log(`  ATP recovered: ${result.atpRecovered.toFixed(2)}`);
  }
});

console.log(`\n  Active basins after: ${activeBasins.size}`);
console.log(`  Archived memories: ${archive.stats.total}`);
console.log(`  ATP balance: ${atpBalance.toFixed(2)}`);

// === TEST 4: Retrieval (UNZIP) ===
console.log('\n═══ TEST 4: Retrieval (UNZIP) ═══\n');

// Get a serial from archive
const archivedSerial = Array.from(archive.index.keys())[0];
if (archivedSerial) {
  console.log(`  Retrieving: ${archivedSerial}`);
  const result = retrieveMemory(archivedSerial);
  console.log(`  Result: ${result.ok ? '✓ Success' : '✗ ' + result.reason}`);
  if (result.ok) {
    console.log(`  Label: ${result.basin.label}`);
    console.log(`  From archive: ${result.fromArchive}`);
    console.log(`  ATP cost: ${result.atpCost.toFixed(2)}`);
  }
}

console.log(`\n  Active basins after: ${activeBasins.size}`);

// === TEST 5: Final State ===
console.log('\n═══ TEST 5: Final System State ═══\n');
const stats = getStats();
console.log(`  Active basins (hot): ${stats.activeBasins}`);
console.log(`  Archived memories (cold): ${stats.archivedMemories}`);
console.log(`  ATP balance: ${stats.atpBalance}`);
console.log(`  Archive size: ${stats.archiveBytes} bytes`);

console.log('\n  Active Basins:');
for (const [id, basin] of activeBasins) {
  console.log(`    - ${basin.label}`);
  console.log(`      Serial: ${basin.serial.full}`);
  console.log(`      Coord: (${basin.center.u}, ${basin.center.v}, ${basin.center.w})`);
  console.log(`      Depth: ${basin.depth.toFixed(2)}, Width: ${basin.width.toFixed(2)}`);
}

console.log('\n  Archived Memories:');
for (const [serial, entry] of archive.index) {
  console.log(`    - ${entry.label}`);
  console.log(`      Serial: ${serial}`);
}

console.log('\n╔════════════════════════════════════════════════════════════════╗');
console.log('║                    DEMO COMPLETE                               ║');
console.log('╚════════════════════════════════════════════════════════════════╝');
