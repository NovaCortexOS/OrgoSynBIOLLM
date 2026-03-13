/**
 * Complex Field Arithmetic — Pure typed-array operations for interleaved Float32Array.
 *
 * Every complex value is stored as two contiguous Float32 values: (re, im) in CARTESIAN form.
 * No trig in the hot path. fromPolar() is called once at write time only.
 *
 * Design invariants:
 *   - No JavaScript objects for interaction data
 *   - No string comparisons
 *   - All indices are integers (Uint32)
 *   - Phase = atan2(im, re), recoverable when needed for logging
 */

// ═══════════════════════════════════════════════════════════════════════
// READ / WRITE
// ═══════════════════════════════════════════════════════════════════════

export function readComplex(arr: Float32Array, i: number): [number, number] {
  return [arr[i * 2], arr[i * 2 + 1]];
}

export function writeComplex(arr: Float32Array, i: number, re: number, im: number): void {
  arr[i * 2] = re;
  arr[i * 2 + 1] = im;
}

export function accumulateComplex(arr: Float32Array, i: number, re: number, im: number): void {
  arr[i * 2] += re;
  arr[i * 2 + 1] += im;
}

// ═══════════════════════════════════════════════════════════════════════
// ARITHMETIC
// ═══════════════════════════════════════════════════════════════════════

export function complexMultiply(
  aRe: number, aIm: number,
  bRe: number, bIm: number,
): [number, number] {
  return [
    aRe * bRe - aIm * bIm,
    aRe * bIm + aIm * bRe,
  ];
}

export function complexMagnitude(re: number, im: number): number {
  return Math.sqrt(re * re + im * im);
}

export function complexPhase(re: number, im: number): number {
  return Math.atan2(im, re);
}

export function fromPolar(strength: number, phase: number): [number, number] {
  return [strength * Math.cos(phase), strength * Math.sin(phase)];
}

// ═══════════════════════════════════════════════════════════════════════
// PHASE UTILITIES
// ═══════════════════════════════════════════════════════════════════════

export function wrapPhase(theta: number): number {
  while (theta > Math.PI) theta -= 2 * Math.PI;
  while (theta < -Math.PI) theta += 2 * Math.PI;
  return theta;
}

export function circularMean(phases: ArrayLike<number>, count: number): number {
  let sinSum = 0;
  let cosSum = 0;
  for (let i = 0; i < count; i++) {
    sinSum += Math.sin(phases[i]);
    cosSum += Math.cos(phases[i]);
  }
  return Math.atan2(sinSum, cosSum);
}

// ═══════════════════════════════════════════════════════════════════════
// 16D EUCLIDEAN DISTANCE
// ═══════════════════════════════════════════════════════════════════════

export function euclidean16D(
  a: Float32Array, aOffset: number,
  b: Float32Array, bOffset: number,
): number {
  let sum = 0;
  for (let d = 0; d < 16; d++) {
    const diff = a[aOffset + d] - b[bOffset + d];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Squared 16D distance — avoids sqrt when only comparing relative distances.
 */
export function euclidean16DSq(
  a: Float32Array, aOffset: number,
  b: Float32Array, bOffset: number,
): number {
  let sum = 0;
  for (let d = 0; d < 16; d++) {
    const diff = a[aOffset + d] - b[bOffset + d];
    sum += diff * diff;
  }
  return sum;
}

// ═══════════════════════════════════════════════════════════════════════
// SENTINEL
// ═══════════════════════════════════════════════════════════════════════

/** Uint32 sentinel for empty neighbor slots. */
export const EMPTY_SENTINEL = 0xFFFFFFFF;
