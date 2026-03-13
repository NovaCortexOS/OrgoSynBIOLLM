/**
 * DETERMINISTIC SEEDED PRNG
 * 
 * Provides reproducible pseudo-random numbers for EVAL mode.
 * All "randomness" in the genesis pipeline MUST derive from this utility.
 * 
 * Principle: Same seed → Same sequence of values (always)
 * 
 * Usage:
 *   const seed = computeVesicleSeed(vesicle);
 *   const rng = createSeededRNG(seed);
 *   const value = rng.next();  // 0 to 1, deterministic
 */

import { createHash } from 'crypto';

export interface SeededRNG {
  next(): number;
  nextInt(max: number): number;
  nextFloat(min: number, max: number): number;
  getSeed(): string;
}

/**
 * Mulberry32 - Fast, high-quality 32-bit PRNG
 * Period: 2^32, passes BigCrush statistical tests
 */
function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * Convert string seed to 32-bit integer
 */
function stringToSeed(str: string): number {
  const hash = createHash('sha256').update(str).digest();
  return hash.readUInt32BE(0);
}

/**
 * Create a seeded RNG from a string seed
 */
export function createSeededRNG(seed: string): SeededRNG {
  const numericSeed = stringToSeed(seed);
  const generator = mulberry32(numericSeed);

  return {
    next(): number {
      return generator();
    },

    nextInt(max: number): number {
      return Math.floor(generator() * max);
    },

    nextFloat(min: number, max: number): number {
      return min + generator() * (max - min);
    },

    getSeed(): string {
      return seed;
    }
  };
}

/**
 * Compute deterministic seed from vesicle properties
 * 
 * The seed includes:
 * - Payload content (prompt or command)
 * - Constitution hash (governance context)
 * - Capability ID (what operation is being performed)
 * - Authority session ID (who is requesting)
 * 
 * This ensures: same request + same context = same trajectory
 */
export function computeVesicleSeed(vesicle: {
  payload: { prompt?: string; command?: string };
  constitutionHash: string;
  capabilityId: string;
  authority: { sessionId?: string };
}): string {
  const payloadContent = 'prompt' in vesicle.payload 
    ? vesicle.payload.prompt 
    : vesicle.payload.command || '';

  const seedComponents = [
    payloadContent,
    vesicle.constitutionHash,
    vesicle.capabilityId,
    vesicle.authority.sessionId || 'ANONYMOUS'
  ];

  return createHash('sha256')
    .update(seedComponents.join('|'))
    .digest('hex');
}

/**
 * Mode-aware RNG factory
 * 
 * EVAL mode: Uses deterministic seeded RNG
 * TRAIN mode: Uses Math.random() for exploration (with explicit flag)
 */
export function createModeAwareRNG(
  seed: string,
  mode: 'EVAL' | 'TRAIN'
): SeededRNG {
  if (mode === 'EVAL') {
    return createSeededRNG(seed);
  }

  return {
    next(): number {
      return Math.random();
    },

    nextInt(max: number): number {
      return Math.floor(Math.random() * max);
    },

    nextFloat(min: number, max: number): number {
      return min + Math.random() * (max - min);
    },

    getSeed(): string {
      return `TRAIN_MODE_STOCHASTIC_${seed}`;
    }
  };
}
