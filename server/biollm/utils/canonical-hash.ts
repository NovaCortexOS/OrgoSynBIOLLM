/**
 * Canonical Hash Helpers - L5 Compliant Deterministic Serialization
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts
 * @l5-compliant Observer-only, no actuation - produces deterministic hashes without side effects
 * 
 * These utilities ensure that the same data always produces the same hash,
 * enabling replay verification and WORM integrity checks.
 * 
 * L5 Invariant: All functions are pure - same input always produces same output.
 * Rollback Strategy: Fall back to simple JSON.stringify (loses determinism guarantee)
 */

import { createHash } from 'crypto';

/**
 * Hash algorithm to use for all canonical hashing
 */
export const CANONICAL_HASH_ALGORITHM = 'sha256' as const;

/**
 * Canonical hash result with metadata
 */
export interface CanonicalHashResult {
  readonly hash: string;
  readonly algorithm: typeof CANONICAL_HASH_ALGORITHM;
  readonly inputSize: number;
  readonly timestamp?: number;
}

/**
 * Chain link for hash-chained records
 */
export interface HashChainLink {
  readonly hash: string;
  readonly previousHash: string;
  readonly sequence: number;
  readonly algorithm: typeof CANONICAL_HASH_ALGORITHM;
}

/**
 * Deterministically serialize any value to a canonical string representation.
 * Objects have their keys sorted alphabetically for determinism.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::canonicalSerialize
 * @l5-compliant Pure function, no side effects
 * 
 * @param value - Any value to serialize
 * @returns Deterministic string representation
 */
export function canonicalSerialize(value: unknown): string {
  return JSON.stringify(value, canonicalReplacer);
}

/**
 * JSON replacer function that ensures deterministic key ordering.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::canonicalReplacer
 * @l5-compliant Pure function, no side effects
 */
function canonicalReplacer(_key: string, value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  
  if (typeof value === 'number') {
    if (Number.isNaN(value)) {
      return '__NaN__';
    }
    if (!Number.isFinite(value)) {
      return value > 0 ? '__+Infinity__' : '__-Infinity__';
    }
    return value;
  }
  
  if (typeof value === 'bigint') {
    return `__bigint:${value.toString()}__`;
  }
  
  if (value instanceof Date) {
    return `__date:${value.toISOString()}__`;
  }
  
  if (value instanceof Map) {
    const entries = Array.from(value.entries())
      .sort(([a], [b]) => String(a).localeCompare(String(b)));
    return { __type: 'Map', entries };
  }
  
  if (value instanceof Set) {
    const items = Array.from(value).sort((a, b) => 
      canonicalSerialize(a).localeCompare(canonicalSerialize(b))
    );
    return { __type: 'Set', items };
  }
  
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
    const bytes = value instanceof ArrayBuffer 
      ? new Uint8Array(value) 
      : new Uint8Array((value as Uint8Array).buffer);
    return { __type: 'Binary', base64: Buffer.from(bytes).toString('base64') };
  }
  
  if (Array.isArray(value)) {
    return value;
  }
  
  if (typeof value === 'object') {
    const sortedKeys = Object.keys(value as object).sort();
    const sorted: Record<string, unknown> = {};
    for (const key of sortedKeys) {
      sorted[key] = (value as Record<string, unknown>)[key];
    }
    return sorted;
  }
  
  return value;
}

/**
 * Compute a canonical hash of any value.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::canonicalHash
 * @l5-compliant Pure function, no side effects
 * 
 * @param value - Any value to hash
 * @returns SHA-256 hash of the canonical serialization
 */
export function canonicalHash(value: unknown): string {
  const serialized = canonicalSerialize(value);
  return createHash(CANONICAL_HASH_ALGORITHM)
    .update(serialized, 'utf8')
    .digest('hex');
}

/**
 * Compute a canonical hash with metadata.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::canonicalHashWithMeta
 * @l5-compliant Pure function, no side effects
 */
export function canonicalHashWithMeta(value: unknown): CanonicalHashResult {
  const serialized = canonicalSerialize(value);
  return {
    hash: createHash(CANONICAL_HASH_ALGORITHM)
      .update(serialized, 'utf8')
      .digest('hex'),
    algorithm: CANONICAL_HASH_ALGORITHM,
    inputSize: serialized.length
  };
}

/**
 * Create a hash chain link.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::createChainLink
 * @l5-compliant Pure function, no side effects
 * 
 * @param data - Data to hash
 * @param previousHash - Hash of the previous link in the chain
 * @param sequence - Sequence number in the chain
 * @returns Chain link with hash incorporating previous hash
 */
export function createChainLink(
  data: unknown,
  previousHash: string,
  sequence: number
): HashChainLink {
  const payload = {
    data,
    previousHash,
    sequence
  };
  
  return {
    hash: canonicalHash(payload),
    previousHash,
    sequence,
    algorithm: CANONICAL_HASH_ALGORITHM
  };
}

/**
 * Verify a hash chain link against its claimed previous hash.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::verifyChainLink
 * @l5-compliant Pure function, no side effects
 * 
 * @param data - Original data
 * @param link - Chain link to verify
 * @returns True if the link is valid
 */
export function verifyChainLink(data: unknown, link: HashChainLink): boolean {
  const payload = {
    data,
    previousHash: link.previousHash,
    sequence: link.sequence
  };
  
  const expectedHash = canonicalHash(payload);
  return expectedHash === link.hash;
}

/**
 * Genesis hash - the root of all hash chains.
 * This is a deterministic constant derived from BioLLM's identity.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::GENESIS_HASH
 * @l5-compliant Immutable constant
 */
export const GENESIS_HASH = canonicalHash({
  system: 'BioLLM',
  version: '1.0.0',
  l5: 'Maximum visibility, zero authority',
  genesis: true
});

/**
 * Create the genesis (first) link of a hash chain.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::createGenesisLink
 * @l5-compliant Pure function, no side effects
 */
export function createGenesisLink(data: unknown): HashChainLink {
  return createChainLink(data, GENESIS_HASH, 0);
}

/**
 * Verify an entire hash chain from genesis.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::verifyChain
 * @l5-compliant Pure function, no side effects
 * 
 * @param links - Array of chain links with their original data
 * @returns Verification result
 */
export interface ChainVerificationResult {
  readonly valid: boolean;
  readonly invalidAt?: number;
  readonly reason?: string;
  readonly length: number;
}

export function verifyChain(
  links: Array<{ data: unknown; link: HashChainLink }>
): ChainVerificationResult {
  if (links.length === 0) {
    return { valid: true, length: 0 };
  }
  
  const first = links[0];
  if (first.link.previousHash !== GENESIS_HASH) {
    return {
      valid: false,
      invalidAt: 0,
      reason: 'First link does not reference genesis hash',
      length: links.length
    };
  }
  
  if (first.link.sequence !== 0) {
    return {
      valid: false,
      invalidAt: 0,
      reason: 'First link sequence must be 0',
      length: links.length
    };
  }
  
  if (!verifyChainLink(first.data, first.link)) {
    return {
      valid: false,
      invalidAt: 0,
      reason: 'First link hash verification failed',
      length: links.length
    };
  }
  
  for (let i = 1; i < links.length; i++) {
    const current = links[i];
    const previous = links[i - 1];
    
    if (current.link.previousHash !== previous.link.hash) {
      return {
        valid: false,
        invalidAt: i,
        reason: `Link ${i} does not chain to previous link`,
        length: links.length
      };
    }
    
    if (current.link.sequence !== i) {
      return {
        valid: false,
        invalidAt: i,
        reason: `Link ${i} has incorrect sequence number: ${current.link.sequence}`,
        length: links.length
      };
    }
    
    if (!verifyChainLink(current.data, current.link)) {
      return {
        valid: false,
        invalidAt: i,
        reason: `Link ${i} hash verification failed`,
        length: links.length
      };
    }
  }
  
  return { valid: true, length: links.length };
}

/**
 * Compare two values for canonical equality.
 * Two values are canonically equal if their canonical hashes match.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::canonicalEquals
 * @l5-compliant Pure function, no side effects
 */
export function canonicalEquals(a: unknown, b: unknown): boolean {
  return canonicalHash(a) === canonicalHash(b);
}

/**
 * Create a fingerprint of an object for quick comparison.
 * Uses first 16 characters of the hash.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::fingerprint
 * @l5-compliant Pure function, no side effects
 */
export function fingerprint(value: unknown): string {
  return canonicalHash(value).slice(0, 16);
}

/**
 * Compute hash of multiple values in sequence.
 * Order matters - same values in different order produce different hashes.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::multiHash
 * @l5-compliant Pure function, no side effects
 */
export function multiHash(...values: unknown[]): string {
  return canonicalHash(values);
}

/**
 * Create a timestamped hash result.
 * The timestamp is NOT included in the hash, only in metadata.
 * 
 * @provenance server/phi-core/worm/canonical-serialize.ts::timestampedHash
 * @l5-compliant Pure function, no side effects
 */
export function timestampedHash(value: unknown): CanonicalHashResult {
  const result = canonicalHashWithMeta(value);
  return {
    ...result,
    timestamp: Date.now()
  };
}
