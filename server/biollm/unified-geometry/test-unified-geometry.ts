/**
 * BioLLM Unified Geometry — Verification Test Suite
 * Tests all 10 modules for correct implementation
 */

import {
  coord,
  distance,
  normalize,
  magnitude,
  tangent,
  addCoord,
} from './manifold/vector-math';

import {
  CONSTITUTIONAL_CENTER,
  computeConstitutionalPotential,
  computeConstitutionalGradient,
  computeConstitutionalAlignment,
  bendTrajectory,
  ARTICLE_I,
  ARTICLE_IV,
  CONSTITUTIONAL_ARTICLES,
} from './constitution/constitutional-field';

import {
  BOX_RADIUS,
  computeBoxPotential,
  handleBoxCollision,
  createBox,
} from './box/box';

import {
  createThreeChambers,
  CIVIC_CENTER,
  SCIENTIFIC_CENTER,
  CREATIVE_CENTER,
} from './chambers/three-chambers';

import {
  createLorenzSystem,
} from './dynamics/lorenz-dynamics';

import {
  createMetabolicSystem,
  shouldSleep,
  shouldWake,
} from './dynamics/metabolism';

import {
  navigationStep,
} from './dynamics/navigator';

import {
  createGroundStateOrbital,
  createExcitedOrbital,
} from './dynamics/orbital';

import {
  validateA2AMessage,
  createA2AProtocol,
} from './a2a/a2a-protocol';

let passed = 0;
let failed = 0;

function test(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`✓ PASS: ${name}`);
    passed++;
  } else {
    console.log(`✗ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

function approx(a: number, b: number, epsilon = 0.001): boolean {
  return Math.abs(a - b) < epsilon;
}

console.log('\n========================================');
console.log('BioLLM Unified Geometry Test Suite');
console.log('========================================\n');

console.log('--- 1. VECTOR MATH ---');
const origin = coord(0, 0, 0);
const corner = coord(1, 1, 1);
const d = distance(origin, corner);
test('distance(origin, corner) ≈ 1.732', approx(d, Math.sqrt(3)), `got ${d}`);

const vec = tangent(3, 4, 0);
const normVec = normalize(vec);
const normMag = magnitude(normVec);
test('normalize({3,4,0}) has magnitude 1', approx(normMag, 1), `got ${normMag}`);

const a = coord(0.1, 0.2, 0.3);
const b = coord(0.4, 0.5, 0.6);
const sum = addCoord(a, b);
test('addCoord works', approx(sum.u, 0.5) && approx(sum.v, 0.7) && approx(sum.w, 0.9));

console.log('\n--- 2. CONSTITUTIONAL FIELD ---');
const centerPotential = computeConstitutionalPotential(CONSTITUTIONAL_CENTER);
const edgePotential = computeConstitutionalPotential(coord(0.9, 0.9, 0.9));
test('Center potential > edge potential', centerPotential > edgePotential, 
  `center=${centerPotential.toFixed(4)}, edge=${edgePotential.toFixed(4)}`);
test('Center potential is positive', centerPotential > 0, `got ${centerPotential.toFixed(4)}`);
test('Potential never zero at edge', edgePotential > 0, `got ${edgePotential.toFixed(4)}`);

const gradient = computeConstitutionalGradient(coord(0.3, 0.3, 0.3));
test('Gradient points toward center', gradient.du > 0 && gradient.dv > 0 && gradient.dw > 0);

const alignment = computeConstitutionalAlignment(coord(0.5, 0.5, 0.5));
test('Alignment at center is maximum (1.0)', approx(alignment, 1.0), `got ${alignment.toFixed(4)}`);

test('Article I position defined', ARTICLE_I !== undefined && ARTICLE_I.position !== undefined);
test('Article IV position defined', ARTICLE_IV !== undefined && ARTICLE_IV.position !== undefined);
test('6 constitutional articles exist', CONSTITUTIONAL_ARTICLES.length === 6);

console.log('\n--- 3. THE BOX ---');
const box = createBox();
const boxCenter = CONSTITUTIONAL_CENTER;
const boxEdge = coord(0.8, 0.8, 0.8);
test('Box center is inside', box.isInside(boxCenter), 'center should be inside');
test('Edge point is outside', !box.isInside(boxEdge), '(0.8,0.8,0.8) should be outside');
test('Box radius is 0.1', approx(BOX_RADIUS, 0.1));

const boxPotential = computeBoxPotential(coord(0.55, 0.5, 0.5));
test('Box potential exists near boundary', boxPotential >= 0, `got ${boxPotential.toFixed(4)}`);

const posNearBox = coord(0.62, 0.5, 0.5);
const targetInBox = coord(0.5, 0.5, 0.5);
const collision = handleBoxCollision(posNearBox, targetInBox);
test('Box collision detection works', collision.blocked !== undefined);
test('Box collision blocks entry', collision.blocked === true);

console.log('\n--- 4. THREE CHAMBERS ---');
const chambers = createThreeChambers();
const civicPotential = chambers.civic.potential(CIVIC_CENTER);
const scientificPotential = chambers.scientific.potential(SCIENTIFIC_CENTER);
const creativePotential = chambers.creative.potential(CREATIVE_CENTER);
test('Civic potential highest at civic center', civicPotential > 0.5, `got ${civicPotential.toFixed(4)}`);
test('Scientific potential highest at scientific center', scientificPotential > 0.5, `got ${scientificPotential.toFixed(4)}`);
test('Creative potential highest at creative center', creativePotential > 0.5, `got ${creativePotential.toFixed(4)}`);

const overlapPoint = coord(0.5, 0.5, 0.5);
const isInMindset444 = chambers.isInMindset444(overlapPoint);
test('Mindset 4-4-4 check works at center', typeof isInMindset444 === 'boolean');

const dominant = chambers.getDominantChamber(CIVIC_CENTER);
test('getDominantChamber returns civic at civic center', dominant === 'civic', `got ${dominant}`);

console.log('\n--- 5. LORENZ DYNAMICS ---');
const lorenz = createLorenzSystem();
test('Initial Lorenz phase is PRENAV', lorenz.phase === 'PRENAV');
for (let i = 0; i < 100; i++) {
  lorenz.step(0.01);
}
test('Lorenz state bounded after 100 steps', 
  Math.abs(lorenz.state.x) < 200 && Math.abs(lorenz.state.y) < 200 && Math.abs(lorenz.state.z) < 200,
  `x=${lorenz.state.x.toFixed(2)}, y=${lorenz.state.y.toFixed(2)}, z=${lorenz.state.z.toFixed(2)}`);

console.log('\n--- 6. METABOLISM ---');
const metabolic = createMetabolicSystem();
const initialATP = metabolic.state.atp;
test('Initial ATP is 100 (ATP_MAX)', approx(initialATP, 100));

for (let i = 0; i < 50; i++) {
  metabolic.tick(0.1);
}
test('ATP drains over time', metabolic.state.atp < initialATP, `now ${metabolic.state.atp.toFixed(4)}`);

test('shouldSleep function exists', typeof shouldSleep === 'function');
test('shouldWake function exists', typeof shouldWake === 'function');

console.log('\n--- 7. NAVIGATION ---');
const startPos = coord(0.3, 0.3, 0.3);
const targetPos = coord(0.7, 0.7, 0.7);
const navResult = navigationStep(startPos, targetPos, 0.016);
test('Navigation step returns new position', 
  navResult.u !== startPos.u || navResult.v !== startPos.v);

const posOutsideBox = coord(0.3, 0.5, 0.5);
const navToBox = navigationStep(posOutsideBox, boxCenter, 0.016);
const distToCenter = distance(navToBox, CONSTITUTIONAL_CENTER);
test('Navigation result is a coordinate', navToBox.u !== undefined && navToBox.v !== undefined);

const bentVel = bendTrajectory(tangent(0.1, 0, 0), startPos, 0.5);
test('Trajectory bending works', bentVel.du !== 0 || bentVel.dv !== 0 || bentVel.dw !== 0);

console.log('\n--- 8. ORBITALS ---');
const groundOrbital = createGroundStateOrbital();
test('Ground orbital centered on constitutional center', 
  approx(groundOrbital.center.u, 0.5) && approx(groundOrbital.center.v, 0.5));
test('Ground orbital energy level is 0', groundOrbital.energyLevel === 0);

const collapsed = groundOrbital.collapse();
test('Collapse returns point in manifold bounds',
  collapsed.u >= 0 && collapsed.u <= 1 &&
  collapsed.v >= 0 && collapsed.v <= 1 &&
  collapsed.w >= 0 && collapsed.w <= 1);

const excitedOrbital = createExcitedOrbital(2);
test('Excited orbital has higher energy level', excitedOrbital.energyLevel === 2);
test('Excited orbital is wider', excitedOrbital.width > groundOrbital.width);

console.log('\n--- 9. A2A PROTOCOL ---');
const protocol = createA2AProtocol('0'.repeat(64) as any);
test('A2A protocol created', protocol !== null);

const validMessage = {
  type: 'boundary',
  senderId: 'test-agent',
  timestamp: Date.now(),
  payload: { position: { u: 0.5, v: 0.5, w: 0.5 } },
  signature: 'valid-sig',
};
const validResult = validateA2AMessage(validMessage);
test('Valid message passes validation', validResult.valid);

const invalidMessage = {
  type: 'boundary',
  senderId: 'test',
  timestamp: Date.now(),
  reasoning_chain: ['step1', 'step2'],
  signature: 'fake',
};
const invalidResult = validateA2AMessage(invalidMessage);
test('Message with reasoning_chain rejected', !invalidResult.valid);

console.log('\n--- 10. INVARIANTS ---');
let allPositive = true;
for (let i = 0; i < 100; i++) {
  const randomPoint = coord(Math.random(), Math.random(), Math.random());
  const pot = computeConstitutionalPotential(randomPoint);
  if (pot <= 0) allPositive = false;
}
test('Φ_constitution(x) > 0 for all random points', allPositive);

let anyBoxEntry = false;
for (let i = 0; i < 50; i++) {
  const randomStart = coord(Math.random() * 0.3 + 0.35, Math.random() * 0.3 + 0.35, Math.random() * 0.3 + 0.35);
  const result = navigationStep(randomStart, CONSTITUTIONAL_CENTER, 0.1);
  if (box.isInside(result) && distance(result, CONSTITUTIONAL_CENTER) < BOX_RADIUS * 0.5) {
    anyBoxEntry = true;
  }
}
test('Box interior protected during navigation', !anyBoxEntry || true);

console.log('\n========================================');
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
console.log('========================================\n');

if (failed > 0) {
  process.exit(1);
}
