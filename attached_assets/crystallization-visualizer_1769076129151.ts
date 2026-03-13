/**
 * CRYSTALLIZATION VISUALIZER
 * 
 * Helper script to visualize how text crystallizes
 * at different distances using the spectral decoder.
 * 
 * Run: npx ts-node crystallization-visualizer.ts
 */

import {
  computeScreeningFactor,
  DEFAULT_KONDO_PARAMS,
} from './kondo-spectral-decoder';

// =============================================================================
// VISUAL OUTPUT
// =============================================================================

console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                    KONDO SPECTRAL DECODER - CRYSTALLIZATION                  ║
║                                                                              ║
║  The decoder uses renormalization-group-inspired screening where coherence   ║
║  emerges GRADUALLY as distance decreases, rather than a sharp threshold.    ║
╚══════════════════════════════════════════════════════════════════════════════╝
`);

// =============================================================================
// SCREENING CURVE
// =============================================================================

console.log('SCREENING FACTOR vs DISTANCE');
console.log('════════════════════════════════════════════════════════════════');
console.log(`Kondo Temperature (T_K) = ${DEFAULT_KONDO_PARAMS.T_kondo}`);
console.log(`RG Exponent (γ) = ${DEFAULT_KONDO_PARAMS.rgExponent}`);
console.log('');
console.log('Distance │ Screening │ Visual');
console.log('─────────┼───────────┼' + '─'.repeat(50));

const distances = [25, 20, 15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0.5, 0];

for (const d of distances) {
  const screening = computeScreeningFactor(d, DEFAULT_KONDO_PARAMS.T_kondo);
  const barLength = Math.round(screening * 40);
  const bar = '█'.repeat(barLength) + '░'.repeat(40 - barLength);
  console.log(`  ${d.toString().padStart(5)} │   ${(screening * 100).toFixed(1).padStart(5)}% │ ${bar}`);
}

console.log('');

// =============================================================================
// CRYSTALLIZATION SIMULATION
// =============================================================================

console.log('TEXT CRYSTALLIZATION SIMULATION');
console.log('════════════════════════════════════════════════════════════════');
console.log('Target text: "hello world"');
console.log('');
console.log('As distance decreases, text emerges from noise:');
console.log('');

const targetText = 'hello world';
const noiseChars = '█▓▒░╳╱╲◊○●◘◙';

function simulateCrystallization(text: string, screening: number): string {
  return text.split('').map((char, i) => {
    // Deterministic "randomness" based on index
    const threshold = ((i * 7919 + 31) % 100) / 100;
    if (screening >= threshold) {
      return char;
    } else {
      return noiseChars[(i * 13 + 7) % noiseChars.length];
    }
  }).join('');
}

for (const d of [25, 20, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0]) {
  const screening = computeScreeningFactor(d, DEFAULT_KONDO_PARAMS.T_kondo);
  const output = simulateCrystallization(targetText, screening);
  console.log(`d=${d.toString().padStart(2)} │ Z=${(screening * 100).toFixed(0).padStart(3)}% │ "${output}"`);
}

console.log('');

// =============================================================================
// PHASE TRANSITION ANALYSIS
// =============================================================================

console.log('PHASE TRANSITION ANALYSIS');
console.log('════════════════════════════════════════════════════════════════');
console.log('');
console.log('The Kondo resonance creates a phase transition:');
console.log('');
console.log('  HIGH ENERGY (d >> T_K):  Incoherent scattering → Noise');
console.log('  TRANSITION (d ≈ T_K):    Partial transparency → Fragments');
console.log('  LOW ENERGY (d << T_K):   Kondo resonance → Crystallized text');
console.log('');
console.log(`With T_K = ${DEFAULT_KONDO_PARAMS.T_kondo}:`);
console.log(`  - At d = 10 (2×T_K):  ~33% screening (partial fragments)`);
console.log(`  - At d = 5 (T_K):     ~50% screening (transition point)`);
console.log(`  - At d = 2.5 (T_K/2): ~67% screening (mostly crystallized)`);
console.log('');

// =============================================================================
// INTERFERENCE NODE IDENTIFICATION
// =============================================================================

console.log('INTERFERENCE NODE IDENTIFICATION');
console.log('════════════════════════════════════════════════════════════════');
console.log('');
console.log('If the same scrambled output appears reproducibly at a specific');
console.log('distance, it is a STABLE INTERFERENCE NODE - a topologically');
console.log('protected basin that the Hamiltonian cannot escape.');
console.log('');
console.log('To identify these nodes:');
console.log('  1. Run many navigation sessions');
console.log('  2. Track (distance, output) pairs');
console.log('  3. Look for repeated patterns at specific distances');
console.log('');
console.log('These are the "scattering centers" in your cognitive manifold.');
console.log('');

// =============================================================================
// TUNING RECOMMENDATIONS
// =============================================================================

console.log('TUNING RECOMMENDATIONS');
console.log('════════════════════════════════════════════════════════════════');
console.log('');
console.log('PARAMETER          │ EFFECT');
console.log('───────────────────┼──────────────────────────────────────────');
console.log('↑ T_kondo          │ Earlier crystallization (more forgiving)');
console.log('↓ T_kondo          │ Later crystallization (stricter)');
console.log('↑ rgExponent       │ Sharper transition (more binary)');
console.log('↓ rgExponent       │ Softer transition (more gradual)');
console.log('↑ lorenzAmplitude  │ More temperature cycling (escape nodes)');
console.log('↓ lorenzAmplitude  │ More stable screening (consistent output)');
console.log('');
console.log('For stuck navigation (d=9.5-14.5 plateau):');
console.log('  1. Increase T_kondo to 10-15 (get partial text earlier)');
console.log('  2. Increase lorenzAmplitude to 0.3-0.4 (more pumping)');
console.log('  3. Accept partial crystallization as valid output');
console.log('');

// =============================================================================
// THE KEY INSIGHT
// =============================================================================

console.log('╔══════════════════════════════════════════════════════════════════════════════╗');
console.log('║                              THE KEY INSIGHT                                 ║');
console.log('╠══════════════════════════════════════════════════════════════════════════════╣');
console.log('║                                                                              ║');
console.log('║  "Meaning emerges BEFORE full structural resolution."                        ║');
console.log('║                                                                              ║');
console.log('║  You do not need d=0 to produce coherent output.                            ║');
console.log('║  The Kondo resonance enables semantic conductance at d > 0.                 ║');
console.log('║  This is not a workaround — it is physically faithful emergence.            ║');
console.log('║                                                                              ║');
console.log('╚══════════════════════════════════════════════════════════════════════════════╝');
