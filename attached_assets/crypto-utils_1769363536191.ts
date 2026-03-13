/**
 * CRYPTOGRAPHIC UTILITIES
 * 
 * Constitutional Manifest v1.3.0
 * Provides SHA-256 hashing for M0 compliance
 */

import type { Hash256 } from './security-hardening.v1';
import { createHash } from 'crypto';

/**
 * Compute SHA-256 hash of input data
 * Returns a 64-character hex string (Hash256)
 */
export function computeSha256(data: string): Hash256 {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Compute input hash for gate trace records
 */
export function computeInputHash(input: unknown): Hash256 {
  const payload = JSON.stringify(input);
  return computeSha256(payload);
}

/**
 * Compute trace hash for gate trace records
 * Combines the trace content with SX1 signature
 */
export function computeTraceHash(
  trace: Record<string, unknown>,
  sx1Signature: Hash256 | null
): Hash256 {
  const { traceHash, ...rest } = trace;
  const payload = JSON.stringify({ ...rest, sx1Signature });
  return computeSha256(payload);
}

/**
 * Verify a hash matches expected value
 */
export function verifyHash(data: string, expectedHash: Hash256): boolean {
  const actualHash = computeSha256(data);
  return actualHash === expectedHash;
}

/**
 * Check if a string is a valid Hash256 (64 hex chars)
 */
export function isValidHash256(hash: string): hash is Hash256 {
  return typeof hash === 'string' && /^[a-f0-9]{64}$/i.test(hash);
}
