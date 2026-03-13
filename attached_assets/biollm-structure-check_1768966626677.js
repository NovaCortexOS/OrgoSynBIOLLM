#!/usr/bin/env node
/**
 * BIOLLM FILE STRUCTURE VALIDATOR
 * ===============================
 * 
 * This script checks that the expected BioLLM files actually exist.
 * Run this FIRST before attempting the integration tests.
 * 
 * Usage: node biollm-structure-check.js
 * 
 * No TypeScript compilation needed - pure Node.js
 */

const fs = require('fs');
const path = require('path');

// ============================================================================
// EXPECTED FILE STRUCTURE (from architecture document)
// ============================================================================

const EXPECTED_FILES = {
  // EINSTEIN LAYER
  'unified-geometry/einstein': [
    'letter-mass.ts',
    'density-field.ts',
    'metric-tensor.ts',
    'stress-energy-operator.ts',
    'einstein-geodesic-engine.ts',
    'letter-frequency.ts',
    'resonance-field.ts',
    'fourier-decoder.ts',
    'frequency-stress-energy.ts',
    'resonant-einstein-engine.ts',
  ],
  
  // QUANTUM LAYER
  'unified-geometry/einstein/quantum': [
    'letter-quantum.ts',
    'semantic-wavefunction.ts',
    'quantum-geometry-field.ts',
    'experience-registry.ts',
    'quantum-einstein-engine.ts',
  ],
  
  // DYNAMICS
  'unified-geometry/dynamics': [
    'lorenz-dynamics.ts',
    'navigator.ts',
    'metabolism.ts',
  ],
  
  // ORGANISM LAYER
  'organism/temporal': [
    'tick-clock.ts',
    'tick-types.ts',
    'temporal-pipeline.ts',
  ],
  
  'organism/cube': [
    'cube-state.ts',
    'cube-moves.ts',
    'cube-navigator.ts',
    'cube-invariants.ts',
  ],
  
  'organism/critic': [
    'path-critic.ts',
    'curvature-gradient.ts',
    'crystallization.ts',
  ],
  
  'organism/metabolism': [
    'metabolic-engine.ts',
  ],
  
  'organism/genome': [
    'chromosome-map.ts',
    'codon-table.ts',
    'promoter-regions.ts',
  ],
  
  // COGNITION LAYER
  'cognition': [
    'proteins.ts',
    'curvature.ts',
    'cognitive-loop.ts',
    'tier-router.ts',
    'operators.ts',
  ],
  
  // CSN LAYERS
  'csn1': [
    'index.ts',
  ],
  
  'csn1/worm': [
    'store.ts',
  ],
  
  'csn2/gate': [
    'polymerase.ts',
  ],
  
  'csn3/fever': [
    'response.ts',
  ],
};

// ============================================================================
// VALIDATION
// ============================================================================

console.log('╔══════════════════════════════════════════════════════════════════════╗');
console.log('║            BIOLLM FILE STRUCTURE VALIDATOR                           ║');
console.log('╚══════════════════════════════════════════════════════════════════════╝');
console.log('');

// Try to find the biollm directory
const possibleRoots = [
  'server/biollm',
  './server/biollm',
  '../server/biollm',
  'biollm',
  './biollm',
];

let biollmRoot = null;

for (const root of possibleRoots) {
  if (fs.existsSync(root)) {
    biollmRoot = root;
    break;
  }
}

if (!biollmRoot) {
  console.log('❌ ERROR: Cannot find biollm directory!');
  console.log('');
  console.log('Searched in:');
  possibleRoots.forEach(r => console.log(`  - ${r}`));
  console.log('');
  console.log('Make sure you run this script from the project root,');
  console.log('or adjust the possibleRoots array.');
  process.exit(1);
}

console.log(`✓ Found biollm directory: ${biollmRoot}`);
console.log('');

// Check each expected directory and file
let totalExpected = 0;
let totalFound = 0;
let totalMissing = 0;

const missing = [];
const found = [];

for (const [dir, files] of Object.entries(EXPECTED_FILES)) {
  const dirPath = path.join(biollmRoot, dir);
  
  console.log(`📁 ${dir}/`);
  
  if (!fs.existsSync(dirPath)) {
    console.log(`   ❌ DIRECTORY MISSING`);
    files.forEach(f => {
      totalExpected++;
      totalMissing++;
      missing.push(path.join(dir, f));
    });
    console.log('');
    continue;
  }
  
  for (const file of files) {
    totalExpected++;
    const filePath = path.join(dirPath, file);
    
    if (fs.existsSync(filePath)) {
      console.log(`   ✓ ${file}`);
      totalFound++;
      found.push(path.join(dir, file));
      
      // Check file size (empty files are suspicious)
      const stats = fs.statSync(filePath);
      if (stats.size < 100) {
        console.log(`      ⚠️  WARNING: File is very small (${stats.size} bytes) - may be a stub`);
      }
    } else {
      console.log(`   ❌ ${file} MISSING`);
      totalMissing++;
      missing.push(path.join(dir, file));
    }
  }
  
  console.log('');
}

// ============================================================================
// SUMMARY
// ============================================================================

console.log('═'.repeat(70));
console.log('SUMMARY');
console.log('═'.repeat(70));
console.log('');
console.log(`Total expected files: ${totalExpected}`);
console.log(`Found:   ${totalFound} (${(100 * totalFound / totalExpected).toFixed(1)}%)`);
console.log(`Missing: ${totalMissing} (${(100 * totalMissing / totalExpected).toFixed(1)}%)`);
console.log('');

if (totalMissing > 0) {
  console.log('MISSING FILES:');
  missing.forEach(f => console.log(`  - ${f}`));
  console.log('');
}

// Check for known integration gaps
console.log('═'.repeat(70));
console.log('KNOWN INTEGRATION GAPS (from architecture review)');
console.log('═'.repeat(70));
console.log('');
console.log('These connections need to be implemented:');
console.log('');
console.log('1. TickClock ↔ ResonantEinsteinEngine');
console.log('   - Geodesic steps should consume GlobalTick');
console.log('   - Files: organism/temporal/tick-clock.ts');
console.log('           unified-geometry/einstein/resonant-einstein-engine.ts');
console.log('');
console.log('2. LorenzDynamics ↔ StressEnergy');
console.log('   - Lorenz energy should feed perturbation');
console.log('   - Files: unified-geometry/dynamics/lorenz-dynamics.ts');
console.log('           unified-geometry/einstein/stress-energy-operator.ts');
console.log('');
console.log('3. CHR12/geodesic-engine.ts ↔ unified-geometry/einstein/');
console.log('   - Two separate geodesic systems need unification');
console.log('');
console.log('4. Proteins ↔ FourierDecoder');
console.log('   - Resonance should be used for protein folding criteria');
console.log('   - Files: cognition/proteins.ts');
console.log('           unified-geometry/einstein/fourier-decoder.ts');
console.log('');
console.log('5. CSN1 ↔ TrainingController');
console.log('   - Governance should authorize field modifications');
console.log('');

// Final verdict
console.log('═'.repeat(70));
if (totalMissing === 0) {
  console.log('✓ ALL FILES PRESENT');
  console.log('');
  console.log('Next step: Run biollm-integration-test.ts to validate functionality');
} else if (totalFound > totalExpected * 0.7) {
  console.log('⚠️  MOSTLY COMPLETE');
  console.log('');
  console.log('Most files exist, but some are missing.');
  console.log('You can still run integration tests, but some will fail.');
} else {
  console.log('❌ SIGNIFICANT FILES MISSING');
  console.log('');
  console.log('Many expected files do not exist.');
  console.log('The implementation may be incomplete or in a different location.');
}
console.log('═'.repeat(70));
