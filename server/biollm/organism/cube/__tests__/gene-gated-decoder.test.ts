/**
 * Gene-Gated Decoder Tests
 * L5 Directive: Verify deterministic, ATP-charged, no-randomness decoding
 * 
 * All 6 tests must pass:
 * T1: Solved cube → 100% expression
 * T2: Determinism (100 calls same output)
 * T3: No Math.random in decode path
 * T4: ATP charged per expression
 * T5: Scrambled cube → partial expression
 * T6: Alignment vector accuracy
 */

import { CubeState, createSolvedState } from '../cube-state';
import { applyMove, applyMoveSequence, MoveName } from '../cube-moves';
import { 
  gatedDecode, 
  getAlignmentVector, 
  countAligned,
  checkCubieAlignment,
  AlignmentState 
} from '../gene-gated-decoder';
import { 
  initializeDecoderGenes, 
  getDecoderGeneCount,
  resetDecoderGenes 
} from '../decoder-gene-bridge';
import { initATP, isATPInitialized } from '../../../csn2/atp/manager';

function setup() {
  if (!isATPInitialized()) {
    initATP({ globalPoolSize: 10000 });
  }
  initializeDecoderGenes();
}

function createSolvedCube(): CubeState {
  return createSolvedState();
}

function applyMoves(state: CubeState, moves: string[]): CubeState {
  return applyMoveSequence(state, moves as MoveName[]);
}

console.log('═══════════════════════════════════════════════════════════════');
console.log('            GENE-GATED DECODER TEST SUITE                      ');
console.log('═══════════════════════════════════════════════════════════════');

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (e: unknown) {
    const error = e as Error;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
    failed++;
  }
}

function expect<T>(actual: T) {
  return {
    toBe(expected: T) {
      if (actual !== expected) {
        throw new Error(`Expected ${expected}, got ${actual}`);
      }
    },
    toEqual(expected: T) {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
      }
    },
    toBeGreaterThan(expected: number) {
      if (typeof actual !== 'number' || actual <= expected) {
        throw new Error(`Expected ${actual} to be greater than ${expected}`);
      }
    },
    toBeLessThan(expected: number) {
      if (typeof actual !== 'number' || actual >= expected) {
        throw new Error(`Expected ${actual} to be less than ${expected}`);
      }
    },
    toBeGreaterThanOrEqual(expected: number) {
      if (typeof actual !== 'number' || actual < expected) {
        throw new Error(`Expected ${actual} to be >= ${expected}`);
      }
    },
  };
}

setup();

test('T1: Solved cube expresses all characters', () => {
  const solved = createSolvedCube();
  const result = gatedDecode(solved, 'Hello');
  expect(result.expressionRate).toBe(1.0);
  expect(result.output).toBe('Hello');
});

test('T2: Deterministic output (100 calls same result)', () => {
  const state = applyMoves(createSolvedCube(), ['R', 'U']);
  const outputs: string[] = [];
  for (let i = 0; i < 100; i++) {
    const result = gatedDecode(state, 'Test');
    outputs.push(result.output);
  }
  const uniqueOutputs = new Set(outputs);
  expect(uniqueOutputs.size).toBe(1);
});

test('T3: No Math.random in decode path', () => {
  const original = Math.random;
  let randomCalled = false;
  Math.random = () => {
    randomCalled = true;
    throw new Error('RANDOM_CALLED');
  };
  try {
    const state = applyMoves(createSolvedCube(), ['R']);
    gatedDecode(state, 'test');
    expect(randomCalled).toBe(false);
  } finally {
    Math.random = original;
  }
});

test('T4: ATP charged for expressions', () => {
  const solved = createSolvedCube();
  const result = gatedDecode(solved, 'Hi');
  expect(result.atpCost).toBe(2);
});

test('T5: Scrambled cube partial expression', () => {
  const scrambled = applyMoves(createSolvedCube(), ['R', 'U', "R'", "U'", 'R', 'U', "R'", "U'"]);
  const result = gatedDecode(scrambled, 'Hello');
  expect(result.expressionRate).toBeLessThan(1.0);
  expect(result.expressionRate).toBeGreaterThanOrEqual(0);
});

test('T6: Alignment vector matches cube state', () => {
  const solved = createSolvedCube();
  const alignments = getAlignmentVector(solved, 'AB');
  expect(alignments).toEqual(['ALIGNED', 'ALIGNED']);
});

test('T7: Decoder genes initialized correctly', () => {
  expect(getDecoderGeneCount()).toBe(54);
});

test('T8: countAligned returns correct breakdown', () => {
  const solved = createSolvedCube();
  const counts = countAligned(solved, 'ABCD');
  expect(counts.aligned).toBe(4);
  expect(counts.positionOk).toBe(0);
  expect(counts.misplaced).toBe(0);
  expect(counts.total).toBe(4);
});

test('T9: Scrambled cube shows misaligned pieces', () => {
  const scrambled = applyMoves(createSolvedCube(), ['R', 'U', 'F']);
  const counts = countAligned(scrambled, 'ABCDEFGHIJKLMNOP');
  expect(counts.aligned).toBeLessThan(counts.total);
});

test('T10: Center stickers always aligned (positions 48-53)', () => {
  const scrambled = applyMoves(createSolvedCube(), ['R', 'U', 'F', 'L', 'D', 'B']);
  const longText = 'A'.repeat(54);
  const result = gatedDecode(scrambled, longText);
  const centerAlignments = result.alignments.slice(48, 54);
  const allCentersAligned = centerAlignments.every(a => a === 'ALIGNED');
  expect(allCentersAligned).toBe(true);
});

console.log('');
console.log('═══════════════════════════════════════════════════════════════');
console.log(`  Passed: ${passed}   | Failed: ${failed}   | Total: ${passed + failed}`);
console.log('═══════════════════════════════════════════════════════════════');

if (failed === 0) {
  console.log('');
  console.log('✅ ALL TESTS PASSED — GENE-GATED DECODER OPERATIONAL');
} else {
  console.log('');
  console.log('❌ SOME TESTS FAILED — FIX BEFORE PROCEEDING');
  process.exit(1);
}
