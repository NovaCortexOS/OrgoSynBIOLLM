/**
 * NUMERIC GUARDS — P1-D FIX
 * Prevent silent NaN/Infinity propagation
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 */

export function guardFinite(value: number, context: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`NON_FINITE_VALUE: ${context} = ${value}`);
  }
  return value;
}

export function guardFiniteArray(arr: number[] | Float64Array, context: string): void {
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      throw new Error(`NON_FINITE_VALUE: ${context}[${i}] = ${arr[i]}`);
    }
  }
}

export function safeDivide(
  numerator: number,
  denominator: number,
  fallback: number = 0
): number {
  if (denominator === 0 || !Number.isFinite(denominator)) {
    return fallback;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : fallback;
}

export function safeNormalize(arr: Float64Array): Float64Array {
  let sumSq = 0;
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      return new Float64Array(arr.length);
    }
    sumSq += arr[i] * arr[i];
  }
  
  const norm = Math.sqrt(sumSq);
  if (norm === 0 || !Number.isFinite(norm)) {
    return new Float64Array(arr.length);
  }
  
  const result = new Float64Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    result[i] = arr[i] / norm;
  }
  return result;
}

export function isAllFinite(arr: number[] | Float64Array): boolean {
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      return false;
    }
  }
  return true;
}
