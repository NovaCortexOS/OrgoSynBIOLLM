/**
 * BIOLLM LIVE INTEGRATION TEST
 * ============================
 * 
 * This test imports from the ACTUAL BioLLM codebase and validates
 * that the physics and integration work correctly.
 * 
 * Run from project root: npx tsx biollm-live-test.ts
 */

// ============================================================================
// IMPORTS - Using actual paths from your codebase
// ============================================================================

// Einstein Layer
import { 
  LETTER_MASS, 
  getLetterMass, 
  computeStringMass 
} from './server/biollm/unified-geometry/einstein/letter-mass';

import { 
  computeDensityField 
} from './server/biollm/unified-geometry/einstein/density-field';

import { 
  computeMetricTensor 
} from './server/biollm/unified-geometry/einstein/metric-tensor';

import { 
  EinsteinGeodesicEngine 
} from './server/biollm/unified-geometry/einstein/einstein-geodesic-engine';

// Frequency Layer
import { 
  getFrequency 
} from './server/biollm/unified-geometry/einstein/letter-frequency';

import { 
  computeDissonance 
} from './server/biollm/unified-geometry/einstein/resonance-field';

// Quantum Layer
import { 
  getLetterSpin 
} from './server/biollm/unified-geometry/einstein/quantum/letter-quantum';

import { 
  ExperienceRegistry 
} from './server/biollm/unified-geometry/einstein/quantum/experience-registry';

// Dynamics
import { 
  LorenzDynamics 
} from './server/biollm/unified-geometry/dynamics/lorenz-dynamics';

// Organism
import { 
  TickClock 
} from './server/biollm/organism/temporal/tick-clock';

// ============================================================================
// TEST RUNNER
// ============================================================================

interface TestResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'ERROR';
  details: string;
  values?: Record<string, any>;
}

const results: TestResult[] = [];

function runTest(name: string, fn: () => TestResult): void {
  console.log(`\nRunning: ${name}`);
  console.log('-'.repeat(60));
  
  try {
    const result = fn();
    results.push(result);
    
    const icon = result.status === 'PASS' ? '✓' : result.status === 'FAIL' ? '✗' : '⚠';
    console.log(`${icon} ${result.status}: ${result.details}`);
    
    if (result.values) {
      console.log('Values:');
      for (const [k, v] of Object.entries(result.values)) {
        console.log(`  ${k}: ${JSON.stringify(v)}`);
      }
    }
  } catch (error: any) {
    console.log(`⚠ ERROR: ${error.message}`);
    console.log(`Stack: ${error.stack?.split('\n').slice(0, 3).join('\n')}`);
    results.push({
      name,
      status: 'ERROR',
      details: error.message,
    });
  }
}

// ============================================================================
// TESTS
// ============================================================================

console.log('╔══════════════════════════════════════════════════════════════════════╗');
console.log('║            BIOLLM LIVE INTEGRATION TEST                              ║');
console.log('╚══════════════════════════════════════════════════════════════════════╝');
console.log(`Timestamp: ${new Date().toISOString()}`);
console.log(`Run ID: ${Math.random().toString(36).slice(2, 8)}`);

// ---------------------------------------------------------------------------
// TEST 1: Letter Mass Exists and Is Consistent
// ---------------------------------------------------------------------------
runTest('Letter Mass Table', () => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const masses: Record<string, number> = {};
  
  for (const letter of alphabet) {
    masses[letter] = getLetterMass(letter);
  }
  
  // Check not all same (would indicate stub)
  const uniqueMasses = new Set(Object.values(masses));
  const notAllSame = uniqueMasses.size > 1;
  
  // Check consistency
  const consistent = getLetterMass('a') === getLetterMass('a');
  
  // Check string mass
  const helloMass = computeStringMass('hello');
  const manualSum = masses['h'] + masses['e'] + masses['l'] + masses['l'] + masses['o'];
  const sumCorrect = Math.abs(helloMass - manualSum) < 0.0001;
  
  return {
    name: 'Letter Mass Table',
    status: notAllSame && consistent && sumCorrect ? 'PASS' : 'FAIL',
    details: `unique masses: ${uniqueMasses.size}, consistent: ${consistent}, sum correct: ${sumCorrect}`,
    values: {
      sampleMasses: { a: masses['a'], m: masses['m'], z: masses['z'] },
      helloMass,
      manualSum,
    }
  };
});

// ---------------------------------------------------------------------------
// TEST 2: Frequency = Mass (Natural Units)
// ---------------------------------------------------------------------------
runTest('Physics: f = m (Planck Relation)', () => {
  const testLetters = ['a', 'e', 'i', 'o', 'u', 'm', 'z'];
  const results: { letter: string; mass: number; freq: number; ratio: number }[] = [];
  let violations = 0;
  
  for (const letter of testLetters) {
    const mass = getLetterMass(letter);
    const freq = getFrequency(letter);
    const ratio = freq / mass;
    
    results.push({ letter, mass, freq, ratio });
    
    if (Math.abs(ratio - 1.0) > 0.0001) {
      violations++;
    }
  }
  
  return {
    name: 'Physics: f = m',
    status: violations === 0 ? 'PASS' : 'FAIL',
    details: `${violations} violations out of ${testLetters.length} letters`,
    values: { samples: results.slice(0, 3) }
  };
});

// ---------------------------------------------------------------------------
// TEST 3: Metric Tensor Symmetry
// ---------------------------------------------------------------------------
runTest('Physics: Metric Tensor Symmetry (g_ij = g_ji)', () => {
  const testPoints = [
    { u: 0, v: 0, w: 0 },
    { u: 0.5, v: -0.3, w: 0.2 },
    { u: Math.random() - 0.5, v: Math.random() - 0.5, w: Math.random() - 0.5 },
  ];
  
  let allSymmetric = true;
  const details: string[] = [];
  
  for (const point of testPoints) {
    const metric = computeMetricTensor(point);
    
    if (!metric || !Array.isArray(metric)) {
      return {
        name: 'Physics: Metric Tensor Symmetry',
        status: 'FAIL',
        details: 'computeMetricTensor returned invalid result',
        values: { metric }
      };
    }
    
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        if (Math.abs(metric[i][j] - metric[j][i]) > 0.0001) {
          allSymmetric = false;
          details.push(`g[${i}][${j}] ≠ g[${j}][${i}] at (${point.u.toFixed(2)}, ${point.v.toFixed(2)}, ${point.w.toFixed(2)})`);
        }
      }
    }
  }
  
  return {
    name: 'Physics: Metric Tensor Symmetry',
    status: allSymmetric ? 'PASS' : 'FAIL',
    details: allSymmetric ? 'All test points symmetric' : details.join('; '),
  };
});

// ---------------------------------------------------------------------------
// TEST 4: Resonance Ordering
// ---------------------------------------------------------------------------
runTest('Frequency: Resonance Dissonance Ordering', () => {
  const octave = computeDissonance(1.0, 2.0);
  const fifth = computeDissonance(1.0, 1.5);
  const tritone = computeDissonance(1.0, Math.sqrt(2));
  const random = computeDissonance(1.0, 1.337);
  
  // Physical requirement: octave < tritone, fifth < tritone
  const orderCorrect = octave < tritone && fifth < tritone;
  
  return {
    name: 'Frequency: Resonance Ordering',
    status: orderCorrect ? 'PASS' : 'FAIL',
    details: `Octave(${octave.toFixed(4)}) < Tritone(${tritone.toFixed(4)}): ${octave < tritone}`,
    values: { octave, fifth, tritone, random }
  };
});

// ---------------------------------------------------------------------------
// TEST 5: Letter Spin Exists
// ---------------------------------------------------------------------------
runTest('Quantum: Letter Spin Assignments', () => {
  const testLetters = ['a', 'e', 'b', 'z'];
  const spins: Record<string, any> = {};
  
  for (const letter of testLetters) {
    spins[letter] = getLetterSpin(letter);
  }
  
  // Check that spins exist and have magnitude
  const allHaveMagnitude = Object.values(spins).every(
    s => s && typeof s.magnitude === 'number' && s.magnitude > 0
  );
  
  return {
    name: 'Quantum: Letter Spin Assignments',
    status: allHaveMagnitude ? 'PASS' : 'FAIL',
    details: allHaveMagnitude ? 'All letters have spin magnitude' : 'Some letters missing spin',
    values: { spins }
  };
});

// ---------------------------------------------------------------------------
// TEST 6: Lorenz Dynamics
// ---------------------------------------------------------------------------
runTest('Dynamics: Lorenz Attractor', () => {
  const lorenz = new LorenzDynamics({ sigma: 10, rho: 28, beta: 8/3 });
  
  let state = { x: 1, y: 1, z: 1 };
  const trajectory: { x: number; y: number; z: number }[] = [{ ...state }];
  
  // Run 100 steps
  for (let i = 0; i < 100; i++) {
    state = lorenz.step(state, 0.01);
    trajectory.push({ ...state });
  }
  
  // Check bounded (typical Lorenz stays within [-50, 50])
  const maxAbs = Math.max(
    ...trajectory.map(s => Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)))
  );
  const bounded = maxAbs < 100;
  
  // Check not stuck (should have variance)
  const xValues = trajectory.map(s => s.x);
  const xMean = xValues.reduce((a, b) => a + b, 0) / xValues.length;
  const xVariance = xValues.reduce((sum, x) => sum + (x - xMean) ** 2, 0) / xValues.length;
  const chaotic = xVariance > 0.1;
  
  return {
    name: 'Dynamics: Lorenz Attractor',
    status: bounded && chaotic ? 'PASS' : 'FAIL',
    details: `bounded: ${bounded} (max=${maxAbs.toFixed(2)}), chaotic: ${chaotic} (variance=${xVariance.toFixed(2)})`,
    values: { 
      initial: trajectory[0], 
      final: trajectory[trajectory.length - 1],
      maxAbs,
      xVariance 
    }
  };
});

// ---------------------------------------------------------------------------
// TEST 7: Geodesic Engine Exists
// ---------------------------------------------------------------------------
runTest('Einstein: Geodesic Engine', () => {
  const engine = new EinsteinGeodesicEngine();
  
  // Check that step function exists
  const hasStep = typeof engine.step === 'function';
  
  if (!hasStep) {
    return {
      name: 'Einstein: Geodesic Engine',
      status: 'FAIL',
      details: 'Engine missing step() method',
    };
  }
  
  // Try to take a step
  const pos = { u: 0.1, v: 0.1, w: 0.1 };
  const vel = { u: 0.01, v: 0, w: 0 };
  
  const result = engine.step(pos, vel);
  
  const hasPosition = result && typeof result.position === 'object';
  const hasVelocity = result && typeof result.velocity === 'object';
  
  return {
    name: 'Einstein: Geodesic Engine',
    status: hasPosition && hasVelocity ? 'PASS' : 'FAIL',
    details: `step() returns position: ${hasPosition}, velocity: ${hasVelocity}`,
    values: { result }
  };
});

// ---------------------------------------------------------------------------
// TEST 8: Minimal Propagation Loop
// ---------------------------------------------------------------------------
runTest('Integration: Minimal Propagation Loop', () => {
  // This is the critical test - can we propagate a signal through the system?
  
  const lorenz = new LorenzDynamics({ sigma: 10, rho: 28, beta: 8/3 });
  const engine = new EinsteinGeodesicEngine();
  
  let lorenzState = { x: 1, y: 1, z: 1 };
  let position = { u: 0.1, v: 0.1, w: 0.1 };
  let velocity = { u: 0.01, v: 0, w: 0 };
  
  const trajectory: { u: number; v: number; w: number }[] = [];
  
  for (let tick = 0; tick < 20; tick++) {
    // Lorenz provides energy
    lorenzState = lorenz.step(lorenzState, 0.01);
    const energy = Math.sqrt(lorenzState.x**2 + lorenzState.y**2 + lorenzState.z**2) / 50;
    
    // Scale velocity by Lorenz energy
    const scaledVel = {
      u: velocity.u * energy,
      v: velocity.v * energy,
      w: velocity.w * energy,
    };
    
    // Geodesic step
    const result = engine.step(position, scaledVel);
    position = result.position;
    velocity = result.velocity;
    
    trajectory.push({ ...position });
  }
  
  // Check that we actually moved
  const startPos = trajectory[0];
  const endPos = trajectory[trajectory.length - 1];
  const distance = Math.sqrt(
    (endPos.u - startPos.u)**2 + 
    (endPos.v - startPos.v)**2 + 
    (endPos.w - startPos.w)**2
  );
  
  const moved = distance > 0.001;
  const notExploded = distance < 10;
  
  return {
    name: 'Integration: Minimal Propagation Loop',
    status: moved && notExploded ? 'PASS' : 'FAIL',
    details: `distance traveled: ${distance.toFixed(6)}, moved: ${moved}, bounded: ${notExploded}`,
    values: { startPos, endPos, distance, trajectoryLength: trajectory.length }
  };
});

// ============================================================================
// SUMMARY
// ============================================================================

console.log('\n' + '═'.repeat(70));
console.log('SUMMARY');
console.log('═'.repeat(70) + '\n');

let passed = 0, failed = 0, errors = 0;

for (const r of results) {
  if (r.status === 'PASS') passed++;
  else if (r.status === 'FAIL') failed++;
  else errors++;
}

console.log(`TOTAL: ${results.length}`);
console.log(`PASS:  ${passed}`);
console.log(`FAIL:  ${failed}`);
console.log(`ERROR: ${errors}`);
console.log('');

if (passed === results.length) {
  console.log('✓ ALL TESTS PASSED - Physics is consistent, propagation works');
} else if (errors > 0) {
  console.log('⚠ SOME TESTS HAD ERRORS - Modules may be missing exports or have bugs');
} else {
  console.log('✗ SOME TESTS FAILED - Check physics invariants and integration');
}

console.log('');
console.log('═'.repeat(70));
