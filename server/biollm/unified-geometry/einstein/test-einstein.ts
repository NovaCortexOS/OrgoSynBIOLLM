/**
 * EINSTEIN GEODESIC SYSTEM — Test & Demonstration
 * 
 * Run with: npx tsx server/biollm/unified-geometry/einstein/test-einstein.ts
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import {
  createGlobalTick,
  createEinsteinGeodesicEngine,
  createBabelSectorMasses,
  createStressEnergyOperator,
  createIncomingQuery,
  computeStringMass,
  getMassStatistics,
  vectorMagnitude,
  type LorenzState,
  type ManifoldCoordinate,
} from './index';

function testLetterMass(): void {
  console.log('\n=== TEST 1: LETTER MASS ===\n');
  
  const tests = ['truth', 'TRUTH', 'What is truth?', 'hello world', 'xyz', '123', '!!!'];
  
  for (const text of tests) {
    const mass = computeStringMass(text);
    const stats = getMassStatistics(text);
    console.log(`"${text}":`);
    console.log(`  Mass: ${mass.toFixed(2)}, Density: ${stats.density.toFixed(3)}`);
  }
}

function testDensityAndMetric(): void {
  console.log('\n=== TEST 2: DENSITY & METRIC ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {}, createBabelSectorMasses());
  
  const testPoints: ManifoldCoordinate[] = [
    { u: 0, v: 0, w: 0 },
    { u: 0.9, v: 0, w: 0 },
    { u: 0, v: 0.9, w: 0 },
    { u: 0.5, v: 0.5, w: 0 },
    { u: -0.5, v: -0.5, w: -0.5 },
  ];
  
  const densityField = engine.getDensityField();
  const metricField = engine.getMetricField();
  
  for (const point of testPoints) {
    const density = densityField.computeDensity(point);
    const warp = metricField.computeWarpFactor(point);
    const curvature = metricField.computeScalarCurvature(point);
    
    console.log(`Point (${point.u.toFixed(1)}, ${point.v.toFixed(1)}, ${point.w.toFixed(1)}):`);
    console.log(`  ρ=${density.toFixed(4)}, λ=${warp.toFixed(4)}, κ=${curvature.toFixed(4)}`);
  }
}

function testGeodesicMotion(): void {
  console.log('\n=== TEST 3: GEODESIC MOTION ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {
    maxVelocity: 0.3,
    damping: 0.99,
  }, createBabelSectorMasses());
  
  engine.setVelocity({ x: 0.1, y: 0, z: 0 });
  
  console.log('Initial position: (0, 0, 0)');
  console.log('Initial velocity: (0.1, 0, 0)');
  console.log('\nEvolution:');
  
  for (let i = 1; i <= 50; i++) {
    const result = engine.step(createGlobalTick(i));
    
    if (i % 10 === 0) {
      const pos = result.to;
      const speed = vectorMagnitude(result.velocity);
      console.log(`  Step ${i}: (${pos.u.toFixed(3)}, ${pos.v.toFixed(3)}, ${pos.w.toFixed(3)}) | speed: ${speed.toFixed(4)}`);
    }
  }
  
  const telem = engine.getTelemetry();
  console.log(`\nTotal distance: ${telem.totalDistance.toFixed(4)}`);
  console.log(`Total energy cost: ${telem.totalEnergyCost.toFixed(4)}`);
}

function testStressEnergy(): void {
  console.log('\n=== TEST 4: STRESS-ENERGY (Frozen Pop) ===\n');
  
  const tick = createGlobalTick(0);
  const engine = createEinsteinGeodesicEngine(tick, {}, createBabelSectorMasses());
  const operator = createStressEnergyOperator();
  
  const lorenz: LorenzState = {
    x: 15,
    y: 12,
    z: 35,
    t: createGlobalTick(100),
    alpha: 0,
  };
  
  const query = createIncomingQuery(
    'What is the meaning of truth?',
    { u: 0.7, v: 0.3, w: 0.2 },
    createGlobalTick(100),
    { priority: 'HIGH' }
  );
  
  console.log('Query:', query.text);
  console.log('Query mass:', computeStringMass(query.text).toFixed(2));
  
  const perturbation = operator.computePerturbation(
    lorenz,
    query,
    engine.getPosition(),
    1.0,
    engine.computeCurvature()
  );
  
  console.log(`\nLorenz energy: ${perturbation.lorenzEnergy.toFixed(2)}`);
  console.log(`Impact energy ε_Q: ${perturbation.impactEnergy.toFixed(4)}`);
  console.log(`ATP cost: ${perturbation.atpCost.toFixed(4)}`);
  
  engine.applyStressEnergy(
    query.coordinate,
    perturbation.massPoint.mass,
    perturbation.impactEnergy,
    query.id
  );
  
  console.log('\nPost-perturbation motion:');
  for (let i = 1; i <= 5; i++) {
    const result = engine.step(createGlobalTick(100 + i));
    const pos = result.to;
    console.log(`  Step ${i}: (${pos.u.toFixed(3)}, ${pos.v.toFixed(3)}, ${pos.w.toFixed(3)})`);
  }
}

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
  
  console.log('\n=== ALL TESTS COMPLETE ===\n');
}

main();
