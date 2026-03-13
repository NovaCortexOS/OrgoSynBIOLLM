/**
 * CSN-1 Cryptographic Utilities
 * BioLLM Single-Node Governance Layer
 * 
 * Provides SHA-256 hashing and Ed25519-style signing for WORM receipts.
 * In production, replace with actual crypto libraries.
 * 
 * @module csn1/worm/crypto
 * @version 1.0.0
 */

import { Hash256, Signature, EpochMs, UniqueId } from '../types';

// =============================================================================
// SHA-256 HASHING
// =============================================================================

/**
 * Compute SHA-256 hash of a string.
 * Uses Web Crypto API when available, falls back to pure JS implementation.
 */
export async function sha256(data: string): Promise<Hash256> {
  // Try Web Crypto API first (browser/Node 15+)
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  
  // Fallback: Pure JavaScript SHA-256 implementation
  return sha256Pure(data);
}

/**
 * Synchronous SHA-256 for contexts where async isn't available
 */
export function sha256Sync(data: string): Hash256 {
  return sha256Pure(data);
}

/**
 * Pure JavaScript SHA-256 implementation
 * Based on the FIPS 180-4 specification
 */
function sha256Pure(message: string): Hash256 {
  // Initial hash values (first 32 bits of fractional parts of square roots of first 8 primes)
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  
  // Round constants (first 32 bits of fractional parts of cube roots of first 64 primes)
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  
  // Pre-processing: convert to bytes
  const bytes: number[] = [];
  for (let i = 0; i < message.length; i++) {
    const code = message.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  
  // Pre-processing: add padding
  const bitLength = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) {
    bytes.push(0x00);
  }
  
  // Append original length as 64-bit big-endian
  for (let i = 7; i >= 0; i--) {
    bytes.push((bitLength >>> (i * 8)) & 0xff);
  }
  
  // Process each 512-bit chunk
  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    const W: number[] = new Array(64);
    
    // Copy chunk into first 16 words
    for (let i = 0; i < 16; i++) {
      W[i] = (bytes[chunk + i * 4] << 24) |
             (bytes[chunk + i * 4 + 1] << 16) |
             (bytes[chunk + i * 4 + 2] << 8) |
             (bytes[chunk + i * 4 + 3]);
    }
    
    // Extend the first 16 words into the remaining 48 words
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    
    // Initialize working variables
    let [a, b, c, d, e, f, g, h] = H;
    
    // Main loop
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    
    // Add compressed chunk to hash values
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  
  // Produce final hash
  return H.map(h => h.toString(16).padStart(8, '0')).join('');
}

/**
 * Right rotate a 32-bit integer
 */
function rotr(n: number, x: number): number {
  return ((n >>> x) | (n << (32 - x))) >>> 0;
}

// =============================================================================
// SIGNING (Simplified for Single-Node)
// =============================================================================

/**
 * Signing key pair for WORM receipts.
 * In production, use proper Ed25519 keys.
 * For single-node, we use HMAC-based signatures as a stand-in.
 */
export interface SigningKeyPair {
  /** Key identifier */
  keyId: string;
  
  /** Private key material (keep secret) */
  privateKey: string;
  
  /** Public key material (can share) */
  publicKey: string;
  
  /** When this key was created */
  createdAt: EpochMs;
}

/**
 * Key store for managing signing keys.
 * In single-node, we maintain separate keys for different subsystems
 * to enable logical separation even without physical separation.
 */
const keyStore: Map<string, SigningKeyPair> = new Map();

/**
 * Generate a new signing key pair.
 * Uses cryptographically secure random bytes.
 */
export function generateKeyPair(keyId: string): SigningKeyPair {
  const privateKey = generateSecureRandom(64);
  const publicKey = sha256Sync(`pub:${privateKey}`);
  
  const keyPair: SigningKeyPair = {
    keyId,
    privateKey,
    publicKey,
    createdAt: Date.now(),
  };
  
  keyStore.set(keyId, keyPair);
  return keyPair;
}

/**
 * Get a key pair by ID
 */
export function getKeyPair(keyId: string): SigningKeyPair | undefined {
  return keyStore.get(keyId);
}

/**
 * Sign data with a private key.
 * Returns an HMAC-based signature (simplified Ed25519 analog).
 */
export async function sign(data: string, keyId: string): Promise<Signature> {
  const keyPair = keyStore.get(keyId);
  if (!keyPair) {
    throw new Error(`Key not found: ${keyId}`);
  }
  
  // HMAC-SHA256 as signature
  const toSign = `${keyPair.privateKey}:${data}`;
  const signature = await sha256(toSign);
  return signature;
}

/**
 * Synchronous signing for contexts where async isn't available
 */
export function signSync(data: string, keyId: string): Signature {
  const keyPair = keyStore.get(keyId);
  if (!keyPair) {
    throw new Error(`Key not found: ${keyId}`);
  }
  
  const toSign = `${keyPair.privateKey}:${data}`;
  return sha256Sync(toSign);
}

/**
 * Verify a signature against data and public key.
 */
export async function verify(
  data: string,
  signature: Signature,
  keyId: string
): Promise<boolean> {
  const keyPair = keyStore.get(keyId);
  if (!keyPair) {
    return false;
  }
  
  const expectedSig = await sign(data, keyId);
  return signature === expectedSig;
}

/**
 * Synchronous verification
 */
export function verifySync(
  data: string,
  signature: Signature,
  keyId: string
): boolean {
  const keyPair = keyStore.get(keyId);
  if (!keyPair) {
    return false;
  }
  
  const expectedSig = signSync(data, keyId);
  return signature === expectedSig;
}

// =============================================================================
// NONCE GENERATION
// =============================================================================

/**
 * Generate a cryptographically secure random string
 */
export function generateSecureRandom(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  
  // Try crypto.getRandomValues first
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    for (let i = 0; i < length; i++) {
      result += chars[array[i] % chars.length];
    }
  } else {
    // Fallback to Math.random (less secure, but functional)
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  
  return result;
}

/**
 * Generate a nonce for 2FA operations.
 * Includes timestamp to prevent replay across time.
 */
export function generateNonce(): string {
  const timestamp = Date.now().toString(36);
  const random = generateSecureRandom(16);
  return `${timestamp}-${random}`;
}

/**
 * Nonce store for replay prevention.
 * Tracks used nonces with expiration.
 */
interface NonceRecord {
  nonce: string;
  usedAt: EpochMs;
  expiresAt: EpochMs;
}

const nonceStore: Map<string, NonceRecord> = new Map();
const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Check if a nonce has been used (replay attack prevention)
 */
export function isNonceUsed(nonce: string): boolean {
  cleanExpiredNonces();
  return nonceStore.has(nonce);
}

/**
 * Mark a nonce as used
 */
export function markNonceUsed(nonce: string): void {
  const now = Date.now();
  nonceStore.set(nonce, {
    nonce,
    usedAt: now,
    expiresAt: now + NONCE_TTL_MS,
  });
}

/**
 * Clean up expired nonces
 */
function cleanExpiredNonces(): void {
  const now = Date.now();
  for (const [nonce, record] of nonceStore.entries()) {
    if (record.expiresAt < now) {
      nonceStore.delete(nonce);
    }
  }
}

// =============================================================================
// HASH VERIFICATION
// =============================================================================

/**
 * Compute hash of a WORM receipt for chaining
 */
export async function hashReceipt(receipt: {
  receiptId: UniqueId;
  eventType: string;
  sequence: number;
  timestamp: EpochMs;
  prevReceiptHash: Hash256;
  payload: unknown;
}): Promise<Hash256> {
  const canonical = JSON.stringify({
    receiptId: receipt.receiptId,
    eventType: receipt.eventType,
    sequence: receipt.sequence,
    timestamp: receipt.timestamp,
    prevReceiptHash: receipt.prevReceiptHash,
    payload: receipt.payload,
  });
  return sha256(canonical);
}

/**
 * Synchronous receipt hashing
 */
export function hashReceiptSync(receipt: {
  receiptId: UniqueId;
  eventType: string;
  sequence: number;
  timestamp: EpochMs;
  prevReceiptHash: Hash256;
  payload: unknown;
}): Hash256 {
  const canonical = JSON.stringify({
    receiptId: receipt.receiptId,
    eventType: receipt.eventType,
    sequence: receipt.sequence,
    timestamp: receipt.timestamp,
    prevReceiptHash: receipt.prevReceiptHash,
    payload: receipt.payload,
  });
  return sha256Sync(canonical);
}

/**
 * Verify that a receipt's hash matches its content
 */
export async function verifyReceiptHash(
  receipt: {
    receiptId: UniqueId;
    eventType: string;
    sequence: number;
    timestamp: EpochMs;
    prevReceiptHash: Hash256;
    contentHash: Hash256;
    payload: unknown;
  }
): Promise<boolean> {
  const computed = await hashReceipt(receipt);
  return computed === receipt.contentHash;
}
