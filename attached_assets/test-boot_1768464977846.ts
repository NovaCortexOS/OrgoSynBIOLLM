/**
 * ORGANISM BOOT TEST
 * 
 * Validates that the organism specification boots correctly
 * and all layers initialize in proper sequence.
 */

import { boot, shutdown, getOrganismState, getBootLog } from './organism';
import { CODON_TABLE, CODON_STATS } from './genome';
import { GENOME, GENOME_STATS, getActiveProbes, getChromosomeVisualization, ChromosomeId } from './genome/chromosome-map';
import { getProteinStats } from './proteins';
import { getLorenzState, isWithinAttractor } from './navigation';

async function runBootTest(): Promise<void> {
  console.log('\n╔═══════════════════════════════════════════════════════════╗');
  console.log('║           ORGANISM SPECIFICATION v1.1 — BOOT TEST         ║');
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  // Pre-boot checks
  console.log('PRE-BOOT VALIDATION');
  console.log('─────────────────────────────────────────────────────────────');
  
  // Validate codon table
  console.log(`[CHECK] Codon table entries: ${CODON_TABLE.length}/64`);
  if (CODON_TABLE.length !== 64) {
    console.log('[FAIL] Codon table incomplete!');
    return;
  }
  console.log('[PASS] Codon table complete');
  
  console.log(`[CHECK] Operators: ${CODON_STATS.operators}`);
  console.log(`[CHECK] Modifiers: ${CODON_STATS.modifiers}`);
  console.log(`[CHECK] Control codons: ${CODON_STATS.control}`);
  console.log(`[CHECK] Redundant (error tolerance): ${CODON_STATS.redundant}`);
  
  // Validate chromosome mapping
  console.log(`\n[CHECK] Chromosomes: ${GENOME.length}`);
  console.log(`[CHECK] Total genes mapped: ${GENOME_STATS.totalGenes}`);
  console.log(`[CHECK] Expressed genes: ${GENOME_STATS.expressedGenes}`);
  console.log(`[CHECK] Silenced genes: ${GENOME_STATS.silencedGenes}`);
  console.log(`[CHECK] Linked gene pairs: ${GENOME_STATS.linkedGenePairs}`);
  
  if (GENOME.length === 12) {
    console.log('[PASS] All 12 chromosomes present');
  } else {
    console.log('[FAIL] Chromosome count mismatch!');
  }
  
  // Boot the organism
  console.log('\nBOOT SEQUENCE');
  console.log('─────────────────────────────────────────────────────────────');
  
  const bootResult = await boot();
  
  // Post-boot validation
  console.log('\nPOST-BOOT VALIDATION');
  console.log('─────────────────────────────────────────────────────────────');
  
  const state = getOrganismState();
  console.log(`[CHECK] Organism state: ${state}`);
  
  if (state !== 'LIVE') {
    console.log('[FAIL] Organism did not reach LIVE state!');
    console.log('\nBoot Log:');
    for (const entry of getBootLog()) {
      console.log(`  ${entry}`);
    }
    return;
  }
  console.log('[PASS] Organism in LIVE state');
  
  // Check Lorenz core
  const lorenz = getLorenzState();
  console.log(`[CHECK] Lorenz state: (${lorenz.x.toFixed(4)}, ${lorenz.y.toFixed(4)}, ${lorenz.z.toFixed(4)})`);
  
  if (isWithinAttractor()) {
    console.log('[PASS] Within bounded attractor');
  } else {
    console.log('[WARN] Outside bounded attractor');
  }
  
  // Check protein stats
  const proteinStats = getProteinStats();
  console.log(`[CHECK] Crystallized proteins: ${proteinStats.crystallized}`);
  console.log(`[CHECK] Candidate proteins: ${proteinStats.candidates}`);
  console.log(`[CHECK] Misfolded proteins: ${proteinStats.misfolded}`);
  
  // Check fluorescent probes
  const probes = getActiveProbes();
  console.log(`[CHECK] Active fluorescent probes: ${probes.length}`);
  for (const probe of probes) {
    console.log(`        └─ ${probe.geneId}: intensity ${probe.intensity.toFixed(2)}, λ=${probe.wavelength}nm`);
  }
  
  // Chromosome visualization sample
  console.log('\nCHROMOSOME VISUALIZATION SAMPLE (CHR1 - Cognition)');
  console.log('─────────────────────────────────────────────────────────────');
  const chr1Viz = getChromosomeVisualization(ChromosomeId.CHR_COGNITION);
  if (chr1Viz) {
    console.log(`  ${chr1Viz.chromosome.name}`);
    console.log(`  Length: ${chr1Viz.chromosome.lengthBp.toLocaleString()} bp`);
    console.log(`  Genes: ${chr1Viz.genes.length}`);
    for (const { gene, probe } of chr1Viz.genes) {
      const probeStr = probe ? ` [PROBE: λ=${probe.wavelength}nm, I=${probe.intensity.toFixed(2)}]` : '';
      console.log(`    └─ ${gene.locus.locusString}: ${gene.geneId}${probeStr}`);
    }
  }
  
  // Summary
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('                    BOOT TEST SUMMARY');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  State:              ${bootResult.state}`);
  console.log(`  Chromosomes:        ${GENOME.length}`);
  console.log(`  Genes Loaded:       ${bootResult.genesLoaded}`);
  console.log(`  Gene Loci Mapped:   ${GENOME_STATS.totalGenes}`);
  console.log(`  Proteins Available: ${bootResult.proteinsAvailable}`);
  console.log(`  ATP Budget:         ${bootResult.atpBudget}`);
  console.log(`  Lorenz Active:      ${bootResult.lorenzInitialized}`);
  console.log(`  Probes Attached:    ${probes.length}`);
  console.log('═══════════════════════════════════════════════════════════');
  
  if (bootResult.state === 'LIVE') {
    console.log('\n✅ ORGANISM BOOT TEST PASSED\n');
  } else {
    console.log('\n❌ ORGANISM BOOT TEST FAILED\n');
  }
  
  // Shutdown
  console.log('Initiating shutdown...');
  await shutdown();
  console.log(`Final state: ${getOrganismState()}`);
}

// Run test
runBootTest().catch(console.error);
