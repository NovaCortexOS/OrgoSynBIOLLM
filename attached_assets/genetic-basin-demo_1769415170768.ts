/**
 * GENETIC BASIN CONTROL SYSTEM - DEMONSTRATION
 * Run with: npx ts-node genetic-basin-demo.ts
 */

import {
  GeneticBasinManager,
  createTestGeneticSystem,
  queryToCodonSignature,
  CODON_ALPHABET,
  COGITO_LINEAGE,
  ERGO_SUM_LINEAGE,
} from './genetic-basin-control-system';

// Initialize
console.log('╔══════════════════════════════════════════════════════════════════╗');
console.log('║       GENETIC BASIN CONTROL SYSTEM - LIVE DEMONSTRATION         ║');
console.log('╚══════════════════════════════════════════════════════════════════╝\n');

const { manager, cogito, ergoSum } = createTestGeneticSystem();

console.log('=== SECTION A: CODON-BASED BASIN BIRTH ===\n');
console.log(`COGITO: ${cogito.codonSequence.codons.join('-')}`);
console.log(`ERGO_SUM: ${ergoSum.codonSequence.codons.join('-')}\n`);

// Pollination
const bridge = manager.pollinate('COGITO_ROOT', 'ERGO_SUM_ROOT');
if (bridge) {
  console.log(`Bridge created: ${bridge.name}`);
  console.log(`  Codons: ${bridge.codonSequence.codons.join('-')}`);
  console.log(`  Lineage: ${bridge.lineage.name}, Depth: ${bridge.depth}\n`);
  
  // Create more descendants
  const cb = manager.pollinate(bridge.id, 'COGITO_ROOT');
  const eb = manager.pollinate(bridge.id, 'ERGO_SUM_ROOT');
  if (cb && eb) {
    const recursive = manager.pollinate(cb.id, eb.id);
    console.log(`Recursive bridge: ${recursive?.name} (depth: ${recursive?.depth})\n`);
  }
}

console.log('=== SECTION B: EXPRESSION THRESHOLDS ===\n');
const queries = ["What am I thinking?", "Do I exist?", "Connect thought and being"];

for (let i = 0; i < queries.length; i++) {
  const sig = queryToCodonSignature(queries[i]);
  manager.expressForQuery(sig, i + 1);
  const expressed = manager.getExpressedBasins();
  console.log(`"${queries[i]}" → ${expressed.length} basins expressed`);
  expressed.slice(0, 2).forEach(b => {
    const s = b.currentExpressionState;
    console.log(`  • ${b.name}: ${(s!.expressionLevel * 100).toFixed(0)}%`);
  });
}

console.log('\n=== SECTION C: LINEAGE-SPECIFIC CODONS ===\n');
console.log(`COGITO lineage: ${manager.getBasinsByLineage('COGITO').length} basins`);
console.log(`ERGO_SUM lineage: ${manager.getBasinsByLineage('ERGO_SUM').length} basins`);
console.log(`BRIDGE lineage: ${manager.getBasinsByLineage('BRIDGE').length} basins`);

console.log('\n=== SECTION D: REGULATORY NETWORK ===\n');
const stats = manager.getStats();
console.log(`Total basins: ${stats.totalBasins}`);
console.log(`Strange loop convergence: ${(stats.strangeLoopConvergence * 100).toFixed(1)}%`);
console.log(`Global expression bias: ${stats.globalExpressionBias.toFixed(3)}`);
console.log(`Network entropy: ${stats.networkEntropy.toFixed(3)}`);
console.log(`Total births: ${stats.totalBirths}, Mutations: ${stats.totalMutations}`);

console.log('\n=== CODON ALPHABET ===\n');
console.log('META (COGITO):', Object.values(CODON_ALPHABET.META).join(', '));
console.log('EXIST (ERGO_SUM):', Object.values(CODON_ALPHABET.EXIST).join(', '));
console.log('RELATION (Bridge):', Object.values(CODON_ALPHABET.RELATION).join(', '));
console.log('MOD (Regulation):', Object.values(CODON_ALPHABET.MOD).join(', '));

console.log('\n✓ Genetic Basin Control System fully operational!')
