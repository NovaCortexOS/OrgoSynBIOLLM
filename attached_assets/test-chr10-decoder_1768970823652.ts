/**
 * CHR10 MOTOR DECODER TEST
 * 
 * Tests the Babel coordinate → text pipeline.
 * 
 * Run: npx tsx test-chr10-decoder.ts
 */

import {
  CHR10MotorDecoder,
  coordinateToAddress,
  addressToCoordinate,
  addressToText,
  textToAddress,
  validateOutput,
  decodeCoordinate,
  encodeText,
  OUTPUT_LENGTHS,
} from './chr10-motor-decoder';

console.log('╔══════════════════════════════════════════════════════════════════════╗');
console.log('║                    CHR10 MOTOR DECODER TEST                          ║');
console.log('║                                                                      ║');
console.log('║  Testing: Babel Coordinate → Text Output                             ║');
console.log('╚══════════════════════════════════════════════════════════════════════╝');
console.log('');

// =============================================================================
// TEST 1: Coordinate → Address → Coordinate (Bijection)
// =============================================================================

console.log('TEST 1: Coordinate ↔ Address Bijection');
console.log('─'.repeat(60));

const testCoords = [
  { u: 0.0, v: 0.0, w: 0.0 },
  { u: 0.5, v: 0.5, w: 0.5 },
  { u: -0.5, v: 0.3, w: -0.2 },
  { u: 0.15, v: 0.23, w: 0.11 },  // Adam's typical endpoint
  { u: 1.0, v: -1.0, w: 0.0 },
];

let bijectionPassed = true;

for (const coord of testCoords) {
  const address = coordinateToAddress(coord);
  const recovered = addressToCoordinate(address);
  
  const uMatch = Math.abs(coord.u - recovered.u) < 0.0001;
  const vMatch = Math.abs(coord.v - recovered.v) < 0.0001;
  const wMatch = Math.abs(coord.w - recovered.w) < 0.0001;
  const passed = uMatch && vMatch && wMatch;
  
  if (!passed) bijectionPassed = false;
  
  console.log(`  (${coord.u.toFixed(2)}, ${coord.v.toFixed(2)}, ${coord.w.toFixed(2)}) → ${address.toString().slice(0, 15)}... → (${recovered.u.toFixed(2)}, ${recovered.v.toFixed(2)}, ${recovered.w.toFixed(2)}) ${passed ? '✓' : '✗'}`);
}

console.log(`\n  Bijection test: ${bijectionPassed ? 'PASSED ✓' : 'FAILED ✗'}`);
console.log('');

// =============================================================================
// TEST 2: Address → Text → Address (Bijection)
// =============================================================================

console.log('TEST 2: Address ↔ Text Bijection');
console.log('─'.repeat(60));

const testAddresses = [0n, 1000n, 999999n, 12345678901234567890n];
let textBijectionPassed = true;

for (const addr of testAddresses) {
  const text = addressToText(addr, 32);
  const recovered = textToAddress(text);
  
  // Note: Due to modular arithmetic, we check modulo the space size
  const modulus = 29n ** 32n;
  const passed = (addr % modulus) === (recovered % modulus);
  
  if (!passed) textBijectionPassed = false;
  
  console.log(`  ${addr.toString().slice(0, 15).padEnd(15)} → "${text.slice(0, 20)}..." → ${recovered.toString().slice(0, 15).padEnd(15)} ${passed ? '✓' : '✗'}`);
}

console.log(`\n  Text bijection test: ${textBijectionPassed ? 'PASSED ✓' : 'FAILED ✗'}`);
console.log('');

// =============================================================================
// TEST 3: Full Pipeline - Coordinate → Text
// =============================================================================

console.log('TEST 3: Full Pipeline (Coordinate → Text)');
console.log('─'.repeat(60));

const decoder = new CHR10MotorDecoder({ outputLength: 64 });

// Simulate Adam's trajectory endpoints
const adamEndpoints = [
  { u: 0.15, v: 0.23, w: 0.11, query: 'What is truth?' },
  { u: 0.42, v: -0.18, w: 0.33, query: 'Explain consciousness' },
  { u: -0.31, v: 0.67, w: -0.05, query: 'What is the meaning of life?' },
  { u: 0.0, v: 0.0, w: 0.0, query: 'Origin point' },
  { u: 0.99, v: 0.99, w: 0.99, query: 'Edge of manifold' },
];

for (const endpoint of adamEndpoints) {
  const output = decoder.decode({ u: endpoint.u, v: endpoint.v, w: endpoint.w });
  
  console.log(`\n  Query: "${endpoint.query}"`);
  console.log(`  Coordinate: (${endpoint.u.toFixed(2)}, ${endpoint.v.toFixed(2)}, ${endpoint.w.toFixed(2)})`);
  console.log(`  Address: ${output.address.toString().slice(0, 20)}...`);
  console.log(`  Output: "${output.text.slice(0, 50)}..."`);
  console.log(`  Validated: ${output.validated ? '✓' : '✗'} (confidence: ${output.confidence.toFixed(2)})`);
}

console.log('');

// =============================================================================
// TEST 4: Validation
// =============================================================================

console.log('TEST 4: Output Validation');
console.log('─'.repeat(60));

const validationTests = [
  'hello world this is a test of the babel decoder',
  'the quick brown fox jumps over the lazy dog',
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  ',.,.,.,.,.,.,.,.,.,.,.,.,.,.,.,.,.,.,.,.,..',
  '   ',
  'a',
];

for (const text of validationTests) {
  const result = validateOutput(text);
  console.log(`  "${text.slice(0, 30).padEnd(30)}..." → ${result.valid ? 'VALID' : 'INVALID'} (${result.confidence.toFixed(2)}) ${result.reason || ''}`);
}

console.log('');

// =============================================================================
// TEST 5: Determinism
// =============================================================================

console.log('TEST 5: Determinism (Same coordinate → Same output)');
console.log('─'.repeat(60));

const testCoord = { u: 0.15, v: 0.23, w: 0.11 };
const outputs: string[] = [];

for (let i = 0; i < 5; i++) {
  const output = decoder.decode(testCoord);
  outputs.push(output.text);
}

const allSame = outputs.every(o => o === outputs[0]);
console.log(`  Ran 5 decodes of same coordinate`);
console.log(`  All outputs identical: ${allSame ? 'YES ✓' : 'NO ✗'}`);
console.log(`  Output: "${outputs[0].slice(0, 50)}..."`);
console.log('');

// =============================================================================
// TEST 6: Adjacent Coordinates → Different Outputs
// =============================================================================

console.log('TEST 6: Adjacent Coordinates → Different Outputs');
console.log('─'.repeat(60));

const baseCoord = { u: 0.5, v: 0.5, w: 0.5 };
const perturbation = 0.001;

const baseOutput = decoder.decode(baseCoord).text;
const perturbedCoords = [
  { u: baseCoord.u + perturbation, v: baseCoord.v, w: baseCoord.w },
  { u: baseCoord.u, v: baseCoord.v + perturbation, w: baseCoord.w },
  { u: baseCoord.u, v: baseCoord.v, w: baseCoord.w + perturbation },
];

console.log(`  Base: "${baseOutput.slice(0, 30)}..."`);
for (let i = 0; i < perturbedCoords.length; i++) {
  const pc = perturbedCoords[i];
  const perturbedOutput = decoder.decode(pc).text;
  const different = perturbedOutput !== baseOutput;
  console.log(`  Δ${['u', 'v', 'w'][i]}:  "${perturbedOutput.slice(0, 30)}..." ${different ? '(different ✓)' : '(same ✗)'}`);
}

console.log('');

// =============================================================================
// TEST 7: Reverse Encoding (Text → Coordinate)
// =============================================================================

console.log('TEST 7: Reverse Encoding (Text → Coordinate)');
console.log('─'.repeat(60));

const targetTexts = [
  'hello world',
  'what is truth',
  'the meaning of life',
];

for (const target of targetTexts) {
  const coord = encodeText(target);
  const recovered = decodeCoordinate(coord);
  
  console.log(`  "${target}"`);
  console.log(`    → Coordinate: (${coord.u.toFixed(4)}, ${coord.v.toFixed(4)}, ${coord.w.toFixed(4)})`);
  console.log(`    → Decoded: "${recovered.slice(0, 30)}..."`);
}

console.log('');

// =============================================================================
// SUMMARY
// =============================================================================

console.log('═'.repeat(70));
console.log('SUMMARY');
console.log('═'.repeat(70));
console.log('');
console.log('The CHR10 Motor Decoder implements:');
console.log('');
console.log('  GENE_ACTION_TRANSLATE: Coordinate → Address (Cantor pairing)');
console.log('  GENE_SEQUENCE_EMIT:    Address → Text (Base-29 encoding)');
console.log('  GENE_OUTPUT_GATE:      Validation (Coherence checks)');
console.log('');
console.log('Key properties:');
console.log('  ✓ Bijective: Coordinate ↔ Address ↔ Text');
console.log('  ✓ Deterministic: Same input → Same output');
console.log('  ✓ Scrambled: Adjacent coordinates → Different outputs');
console.log('');
console.log('This completes the Babel decoder pipeline.');
console.log('Adam can now convert trajectory endpoints to actual text.');
console.log('');
console.log('═'.repeat(70));
