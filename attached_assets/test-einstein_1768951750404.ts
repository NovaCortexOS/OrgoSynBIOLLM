/**
 * EINSTEIN GEODESIC SYSTEM — Test & Demonstration
 * 
 * This file tests the new Einstein geodesic implementation.
 * 
 * Run with: npx ts-node test-einstein.ts
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import {
  // Types
  ManifoldCoordinate,
  GlobalTick,
  LorenzState,
  
  // Factories
  createGlobalTick,
  createEinsteinGeodesicEngine,
  createBabelSectorMasses,
  createStressEnergyOperator,
  createIncomingQuery,
  
  // Functions
  computeStringMass,
  getMassStatistics,
  vectorMagnitude,
} from './index';

// =============================================================================
// TEST HELPERS
// =============================================================================

function log(label: string, value: unknown): void {
  console.log(`[${label}]`, JSON.stringify(value, null, 2));
}

function logShort(label: string, value: unknown): void {
  console.log(`[${label}]`, value);
}

// =============================================================================
// TEST 1: LETTER MASS
// =============================================================================

function testLetterMass(): void {
  console.log('\n=== TEST 1: LETTER MASS ===\n');
  
  const tests = [
    'truth',
    'TRUTH',
    'What is truth?',
    'hello world',
    'xyz',
    '123',
    '!!!',
  ];
  
  for (const text of tests) {
    const mass = computeStringMass(text);
    const stats = getMassStatistics(text);
    console.log(`"${text}":`);
    console.log(`  Mass: ${mass.toFixed(2)}`);
    console.log(`  Density: ${stats.density.toFixed(3)}`);
    console.log(`  Heaviest: '${stats.heaviestChar}' (${stats.maxMass})`);
    console.log(`  Lightest: '${stats.lightestChar}' (${stats.minMass})`);
    console.log();
  }
}

// =============================================================================
// TEST 2: DENSITY FIELD & METRIC
// =============================================================================

function testDensityAndMetric(): void {
  console.log('\n=== TEST 2: DENSITY & METRIC ===\n');
  
  // Create engine with Babel sectors
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {}, createBabelSectorMasses());
  
  // Test points
  const testPoints: ManifoldCoordinate[] = [
    { u: 0, v: 0, w: 0 },           // Origin
    { u: 0.9, v: 0, w: 0 },         // Near GOVERNANCE
    { u: 0, v: 0.9, w: 0 },         // Near MEMORY
    { u: 0.5, v: 0.5, w: 0 },       // Between sectors
    { u: -0.5, v: -0.5, w: -0.5 },  // Sparse region
  ];
  
  const densityField = engine.getDensityField();
  const metricField = engine.getMetricField();
  
  for (const point of testPoints) {
    const density = densityField.computeDensity(point);
    const warp = metricField.computeWarpFactor(point);
    const curvature = metricField.computeScalarCurvature(point);
    
    console.log(`Point (${point.u.toFixed(1)}, ${point.v.toFixed(1)}, ${point.w.toFixed(1)}):`);
    console.log(`  Density ρ: ${density.toFixed(4)}`);
    console.log(`  Warp λ: ${warp.toFixed(4)}`);
    console.log(`  Curvature: ${curvature.toFixed(4)}`);
    console.log();
  }
}

// =============================================================================
// TEST 3: GEODESIC MOTION
// =============================================================================

function testGeodesicMotion(): void {
  console.log('\n=== TEST 3: GEODESIC MOTION ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {
    maxVelocity: 0.3,
    damping: 0.99,
  }, createBabelSectorMasses());
  
  // Give Adam an initial velocity toward GOVERNANCE
  engine.setVelocity({ x: 0.1, y: 0, z: 0 });
  
  console.log('Initial state:');
  const initialPos = engine.getPosition();
  console.log(`  Position: (${initialPos.u.toFixed(3)}, ${initialPos.v.toFixed(3)}, ${initialPos.w.toFixed(3)})`);
  
  // Step 50 times
  console.log('\nEvolution (every 10 steps):');
  for (let i = 1; i <= 50; i++) {
    const result = engine.step(createGlobalTick(i));
    
    if (i % 10 === 0) {
      const pos = result.to;
      const speed = vectorMagnitude(result.velocity);
      console.log(`  Step ${i}: (${pos.u.toFixed(3)}, ${pos.v.toFixed(3)}, ${pos.w.toFixed(3)}) | speed: ${speed.toFixed(4)} | cost: ${result.energyCost.toFixed(5)}`);
    }
  }
  
  // Final telemetry
  const telem = engine.getTelemetry();
  console.log('\nFinal telemetry:');
  console.log(`  Total distance: ${telem.totalDistance.toFixed(4)}`);
  console.log(`  Total energy cost: ${telem.totalEnergyCost.toFixed(4)}`);
  console.log(`  Curvature at final: ${telem.curvature.toFixed(4)}`);
  console.log(`  Density at final: ${telem.density.toFixed(4)}`);
}

// =============================================================================
// TEST 4: STRESS-ENERGY PERTURBATION
// =============================================================================

function testStressEnergy(): void {
  console.log('\n=== TEST 4: STRESS-ENERGY (Frozen Pop) ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {}, createBabelSectorMasses());
  const operator = createStressEnergyOperator();
  
  // Simulate Lorenz state (excited)
  const lorenz: LorenzState = {
    x: 15,
    y: 12,
    z: 35,
    t: createGlobalTick(100),
    alpha: 0,
  };
  
  // Create a query
  const query = createIncomingQuery(
    'What is the meaning of truth?',
    { u: 0.7, v: 0.3, w: 0.2 },
    createGlobalTick(100),
    { priority: 'HIGH' }
  );
  
  console.log('Query:', query.text);
  console.log('Query coordinate:', query.coordinate);
  console.log('Query mass:', computeStringMass(query.text).toFixed(2));
  console.log();
  
  // Compute perturbation
  const perturbation = operator.computePerturbation(
    lorenz,
    query,
    engine.getPosition(),
    1.0,
    engine.computeCurvature()
  );
  
  console.log('Lorenz energy:', perturbation.lorenzEnergy.toFixed(2));
  console.log('Lorenz factor f_L:', perturbation.lorenzFactor.toFixed(4));
  console.log('Query factor f_Q:', perturbation.queryFactor.toFixed(4));
  console.log('Impact energy ε_Q:', perturbation.impactEnergy.toFixed(4));
  console.log('Velocity change:', perturbation.velocityChange);
  console.log('ATP cost:', perturbation.atpCost.toFixed(4));
  console.log('  Kinetic:', perturbation.atpKinetic.toFixed(4));
  console.log('  Curvature:', perturbation.atpCurvature.toFixed(4));
  
  // Apply to engine
  console.log('\nApplying perturbation...');
  const before = { ...engine.getVelocity() };
  
  engine.applyStressEnergy(
    query.coordinate,
    perturbation.massPoint.mass,
    perturbation.impactEnergy,
    query.id
  );
  
  const after = engine.getVelocity();
  console.log('Velocity before:', before);
  console.log('Velocity after:', after);
  
  // Step a few times to see effect
  console.log('\nPost-perturbation motion:');
  for (let i = 1; i <= 10; i++) {
    const result = engine.step(createGlobalTick(100 + i));
    const pos = result.to;
    console.log(`  Step ${i}: (${pos.u.toFixed(3)}, ${pos.v.toFixed(3)}, ${pos.w.toFixed(3)})`);
  }
}

// =============================================================================
// TEST 5: TRAJECTORY PREDICTION
// =============================================================================

function testTrajectoryPrediction(): void {
  console.log('\n=== TEST 5: TRAJECTORY PREDICTION ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {}, createBabelSectorMasses());
  
  // Start from a position with some velocity
  engine.setPosition({ u: 0.3, v: 0.2, w: 0.1 }, tick);
  engine.setVelocity({ x: -0.1, y: 0.05, z: 0 });
  
  console.log('Predicting 20 steps without modifying state...\n');
  
  const trajectory = engine.predictTrajectory(20);
  
  for (let i = 0; i < trajectory.length; i++) {
    const p = trajectory[i];
    console.log(`  ${i}: (${p.u.toFixed(3)}, ${p.v.toFixed(3)}, ${p.w.toFixed(3)})`);
  }
  
  // Verify state wasn't modified
  const currentPos = engine.getPosition();
  console.log('\nState after prediction (should be unchanged):');
  console.log(`  Position: (${currentPos.u.toFixed(3)}, ${currentPos.v.toFixed(3)}, ${currentPos.w.toFixed(3)})`);
}

// =============================================================================
// TEST 6: ATTRACTOR FINDING
// =============================================================================

function testAttractorFinding(): void {
  console.log('\n=== TEST 6: ATTRACTOR FINDING ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {}, createBabelSectorMasses());
  
  // Start from a random position
  engine.setPosition({ u: 0.2, v: -0.3, w: 0.4 }, tick);
  
  const nearest = engine.findNearestAttractor();
  
  if (nearest) {
    console.log('Nearest attractor:');
    console.log(`  Position: (${nearest.position.u.toFixed(3)}, ${nearest.position.v.toFixed(3)}, ${nearest.position.w.toFixed(3)})`);
    console.log(`  Distance: ${nearest.distance.toFixed(4)}`);
    console.log(`  Density: ${nearest.density.toFixed(4)}`);
  } else {
    console.log('No attractors found');
  }
}

// =============================================================================
// MAIN
// =============================================================================

function main(): void {
  console.log('╔═══════════════════════════════════════════════════════╗');
  console.log('║  BIOLLM EINSTEIN GEODESIC SYSTEM — Test Suite         ║');
  console.log('║  "Mass tells space how to curve;                      ║');
  console.log('║   curvature tells mass how to move."                  ║');
  console.log('╚═══════════════════════════════════════════════════════╝');
  
  testLetterMass();
  testDensityAndMetric();
  testGeodesicMotion();
  testStressEnergy();
  testTrajectoryPrediction();
  testAttractorFinding();
  
  console.log('\n=== ALL TESTS COMPLETE ===\n');
}

main();
