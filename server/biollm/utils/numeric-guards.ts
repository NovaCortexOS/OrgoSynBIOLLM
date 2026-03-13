/**
 * Numeric Guards - L5 Compliant Foundation Safety
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts
 * @l5-compliant Observer-only, no actuation - guards validate but never mutate organism state
 * 
 * These utilities prevent silent numerical corruption (NaN, Infinity, division-by-zero)
 * that could propagate through curvature, coherence, and entropy calculations.
 * 
 * L5 Invariant: All functions are pure - same input always produces same output.
 * Rollback Strategy: Remove guards → system remains functional (fail-transparent for math)
 */

/**
 * Result type for guard operations that may fail
 */
export interface GuardResult<T> {
  readonly success: boolean;
  readonly value: T;
  readonly violation?: NumericViolation;
}

/**
 * Describes the nature of a numeric violation
 */
export interface NumericViolation {
  readonly type: 'NaN' | 'Infinity' | 'NegInfinity' | 'ZeroDivision' | 'OutOfBounds' | 'InvalidArray';
  readonly context?: string;
  readonly originalValue?: number | number[];
}

/**
 * Guard a single number against NaN and Infinity.
 * Returns the value if finite, throws if not.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardFinite
 * @l5-compliant Pure function, no side effects
 * 
 * @param value - The number to validate
 * @param context - Optional context for error messages
 * @returns The same value if finite
 * @throws Error if value is NaN or Infinity
 */
export function guardFinite(value: number, context?: string): number {
  if (Number.isNaN(value)) {
    throw new Error(`NaN detected${context ? ` in ${context}` : ''}`);
  }
  if (!Number.isFinite(value)) {
    throw new Error(`Infinity detected${context ? ` in ${context}` : ''}: ${value}`);
  }
  return value;
}

/**
 * Soft guard that returns a result object instead of throwing.
 * Use when you want to handle violations without exceptions.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardFiniteSoft
 * @l5-compliant Pure function, no side effects
 */
export function guardFiniteSoft(value: number, context?: string): GuardResult<number> {
  if (Number.isNaN(value)) {
    return {
      success: false,
      value: 0,
      violation: { type: 'NaN', context, originalValue: value }
    };
  }
  if (!Number.isFinite(value)) {
    return {
      success: false,
      value: 0,
      violation: { 
        type: value > 0 ? 'Infinity' : 'NegInfinity', 
        context, 
        originalValue: value 
      }
    };
  }
  return { success: true, value };
}

/**
 * Guard an array of numbers against NaN and Infinity.
 * All elements must be finite for the guard to pass.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardFiniteArray
 * @l5-compliant Pure function, no side effects
 * 
 * @param values - The array to validate
 * @param context - Optional context for error messages
 * @returns The same array if all elements are finite
 * @throws Error if any element is NaN or Infinity
 */
export function guardFiniteArray(values: number[], context?: string): number[] {
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (Number.isNaN(v)) {
      throw new Error(`NaN detected at index ${i}${context ? ` in ${context}` : ''}`);
    }
    if (!Number.isFinite(v)) {
      throw new Error(`Infinity detected at index ${i}${context ? ` in ${context}` : ''}: ${v}`);
    }
  }
  return values;
}

/**
 * Soft guard for arrays that returns a result object instead of throwing.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardFiniteArraySoft
 * @l5-compliant Pure function, no side effects
 */
export function guardFiniteArraySoft(values: number[], context?: string): GuardResult<number[]> {
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (Number.isNaN(v)) {
      return {
        success: false,
        value: [],
        violation: { type: 'NaN', context: `${context || 'array'}[${i}]`, originalValue: values }
      };
    }
    if (!Number.isFinite(v)) {
      return {
        success: false,
        value: [],
        violation: { 
          type: v > 0 ? 'Infinity' : 'NegInfinity', 
          context: `${context || 'array'}[${i}]`, 
          originalValue: values 
        }
      };
    }
  }
  return { success: true, value: values };
}

/**
 * Safe division that guards against division by zero.
 * Returns the default value when divisor is zero.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::safeDivide
 * @l5-compliant Pure function, no side effects
 * 
 * @param numerator - The dividend
 * @param denominator - The divisor
 * @param defaultValue - Value to return if denominator is zero (default: 0)
 * @returns The quotient if divisor is non-zero, otherwise the default value
 */
export function safeDivide(
  numerator: number, 
  denominator: number, 
  defaultValue: number = 0
): number {
  if (denominator === 0 || !Number.isFinite(denominator)) {
    return defaultValue;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : defaultValue;
}

/**
 * Safe normalization that prevents division by zero.
 * Returns a unit vector pointing in the original direction,
 * or a zero vector if magnitude is effectively zero.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::safeNormalize
 * @l5-compliant Pure function, no side effects
 * 
 * @param values - Vector to normalize
 * @param epsilon - Minimum magnitude threshold (default: 1e-10)
 * @returns Normalized vector with magnitude 1, or zero vector if input is too small
 */
export function safeNormalize(values: number[], epsilon: number = 1e-10): number[] {
  let sumSquares = 0;
  for (const v of values) {
    if (!Number.isFinite(v)) {
      return new Array(values.length).fill(0);
    }
    sumSquares += v * v;
  }
  
  const magnitude = Math.sqrt(sumSquares);
  if (magnitude < epsilon) {
    return new Array(values.length).fill(0);
  }
  
  return values.map(v => v / magnitude);
}

/**
 * Safe normalization with result metadata.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::safeNormalizeWithMeta
 * @l5-compliant Pure function, no side effects
 */
export interface NormalizeResult {
  readonly normalized: number[];
  readonly originalMagnitude: number;
  readonly wasZeroVector: boolean;
}

export function safeNormalizeWithMeta(values: number[], epsilon: number = 1e-10): NormalizeResult {
  let sumSquares = 0;
  let hasInvalid = false;
  
  for (const v of values) {
    if (!Number.isFinite(v)) {
      hasInvalid = true;
      break;
    }
    sumSquares += v * v;
  }
  
  const magnitude = Math.sqrt(sumSquares);
  const wasZeroVector = hasInvalid || magnitude < epsilon;
  
  return {
    normalized: wasZeroVector 
      ? new Array(values.length).fill(0) 
      : values.map(v => v / magnitude),
    originalMagnitude: hasInvalid ? 0 : magnitude,
    wasZeroVector
  };
}

/**
 * Clamp probabilities to valid [0, 1] range.
 * Also handles NaN and Infinity by clamping to boundaries.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::clampProbabilities
 * @l5-compliant Pure function, no side effects
 * 
 * @param values - Array of probability values
 * @returns Array with all values clamped to [0, 1]
 */
export function clampProbabilities(values: number[]): number[] {
  return values.map(v => {
    if (Number.isNaN(v)) return 0;
    if (v < 0 || v === -Infinity) return 0;
    if (v > 1 || v === Infinity) return 1;
    return v;
  });
}

/**
 * Clamp a single probability value to [0, 1].
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::clampProbability
 * @l5-compliant Pure function, no side effects
 */
export function clampProbability(value: number): number {
  if (Number.isNaN(value)) return 0;
  if (value < 0 || value === -Infinity) return 0;
  if (value > 1 || value === Infinity) return 1;
  return value;
}

/**
 * Clamp a value to a specified range.
 * Handles NaN by returning the minimum bound.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::clampRange
 * @l5-compliant Pure function, no side effects
 * 
 * @param value - The value to clamp
 * @param min - Minimum bound
 * @param max - Maximum bound
 * @returns Value clamped to [min, max]
 */
export function clampRange(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  if (value < min || value === -Infinity) return min;
  if (value > max || value === Infinity) return max;
  return value;
}

/**
 * Guard that a value is within expected bounds.
 * Throws if the value is outside the range.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardBounded
 * @l5-compliant Pure function, no side effects
 * 
 * @param value - The value to check
 * @param min - Minimum bound (inclusive)
 * @param max - Maximum bound (inclusive)
 * @param context - Optional context for error messages
 * @returns The value if within bounds
 * @throws Error if value is outside bounds
 */
export function guardBounded(
  value: number, 
  min: number, 
  max: number, 
  context?: string
): number {
  guardFinite(value, context);
  if (value < min || value > max) {
    throw new Error(
      `Value out of bounds [${min}, ${max}]: ${value}${context ? ` in ${context}` : ''}`
    );
  }
  return value;
}

/**
 * Soft bounded guard that returns a result object.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardBoundedSoft
 * @l5-compliant Pure function, no side effects
 */
export function guardBoundedSoft(
  value: number, 
  min: number, 
  max: number, 
  context?: string
): GuardResult<number> {
  const finiteResult = guardFiniteSoft(value, context);
  if (!finiteResult.success) {
    return finiteResult;
  }
  
  if (value < min || value > max) {
    return {
      success: false,
      value: clampRange(value, min, max),
      violation: { type: 'OutOfBounds', context, originalValue: value }
    };
  }
  
  return { success: true, value };
}

/**
 * Check if a matrix (2D array) contains only finite values.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardFiniteMatrix
 * @l5-compliant Pure function, no side effects
 * 
 * @param matrix - 2D array to validate
 * @param context - Optional context for error messages
 * @returns The matrix if all elements are finite
 * @throws Error if any element is NaN or Infinity
 */
export function guardFiniteMatrix(matrix: number[][], context?: string): number[][] {
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix[i].length; j++) {
      const v = matrix[i][j];
      if (Number.isNaN(v)) {
        throw new Error(`NaN detected at [${i}][${j}]${context ? ` in ${context}` : ''}`);
      }
      if (!Number.isFinite(v)) {
        throw new Error(`Infinity detected at [${i}][${j}]${context ? ` in ${context}` : ''}: ${v}`);
      }
    }
  }
  return matrix;
}

/**
 * Validate and guard a covariance or correlation matrix.
 * Checks for finite values and symmetric structure.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::guardSymmetricMatrix
 * @l5-compliant Pure function, no side effects
 * 
 * @param matrix - Square matrix to validate
 * @param tolerance - Symmetry tolerance (default: 1e-10)
 * @param context - Optional context for error messages
 * @returns The matrix if valid
 * @throws Error if matrix is invalid
 */
export function guardSymmetricMatrix(
  matrix: number[][], 
  tolerance: number = 1e-10,
  context?: string
): number[][] {
  guardFiniteMatrix(matrix, context);
  
  const n = matrix.length;
  for (let i = 0; i < n; i++) {
    if (matrix[i].length !== n) {
      throw new Error(`Matrix is not square at row ${i}${context ? ` in ${context}` : ''}`);
    }
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(matrix[i][j] - matrix[j][i]) > tolerance) {
        throw new Error(
          `Matrix is not symmetric at [${i}][${j}]${context ? ` in ${context}` : ''}: ` +
          `${matrix[i][j]} vs ${matrix[j][i]}`
        );
      }
    }
  }
  
  return matrix;
}

/**
 * Aggregate multiple guard results into a single result.
 * 
 * @provenance server/novaoracle/enforcement/numeric-guards.ts::aggregateGuardResults
 * @l5-compliant Pure function, no side effects
 */
export function aggregateGuardResults<T>(results: GuardResult<T>[]): {
  allPassed: boolean;
  violations: NumericViolation[];
  passCount: number;
  failCount: number;
} {
  const violations: NumericViolation[] = [];
  let passCount = 0;
  let failCount = 0;
  
  for (const result of results) {
    if (result.success) {
      passCount++;
    } else {
      failCount++;
      if (result.violation) {
        violations.push(result.violation);
      }
    }
  }
  
  return {
    allPassed: failCount === 0,
    violations,
    passCount,
    failCount
  };
}
