/**
 * CSN2 ENVELOPE — Cryptographic Synapse for Inter-Hemisphere Bridge
 *
 * Message-layer security for every bridge packet:
 *   - JCS-style canonical JSON serialization
 *   - HMAC-SHA256 signed request envelopes
 *   - Replay prevention (nonce TTL cache)
 *   - Idempotency guard (prevents double-mutation on retries)
 *   - KID allowlist (narrows blast radius)
 *
 * Phase 0: shared-secret HMAC. Phase 1: Ed25519 drop-in (same headers).
 *
 * RETRY SEMANTICS: IDEMP is stable per packet (derived from bodyhash+kid).
 * NONCE is fresh per attempt. Retries produce new nonce+sig but same idemp,
 * so the receiver can deduplicate retries without rejecting them as replays.
 */

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

const CSN2_VERSION = '1';

export function getCSN2Config() {
  const allowedKidsRaw = process.env.CSN2_ALLOWED_KIDS || '';
  return {
    secret: process.env.CSN2_SHARED_SECRET || '',
    selfKid: process.env.CSN2_SELF_KID || 'UNKNOWN_NODE',
    skewMs: parseInt(process.env.CSN2_SKEW_MS || '60000', 10),
    replayTtlMs: parseInt(process.env.CSN2_REPLAY_TTL_MS || '600000', 10),
    enabled: !!process.env.CSN2_SHARED_SECRET,
    allowedKids: allowedKidsRaw ? allowedKidsRaw.split(',').map(k => k.trim()) : [],
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// CANONICAL JSON (JCS-style, RFC 8785 subset)
// ═══════════════════════════════════════════════════════════════════════════════

export function canonicalize(obj: unknown): string {
  if (obj === null || obj === undefined) return 'null';
  if (typeof obj === 'boolean' || typeof obj === 'number') return JSON.stringify(obj);
  if (typeof obj === 'string') return JSON.stringify(obj);

  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalize).join(',') + ']';
  }

  if (typeof obj === 'object') {
    const keys = Object.keys(obj as Record<string, unknown>).sort();
    const pairs = keys
      .filter(k => (obj as Record<string, unknown>)[k] !== undefined)
      .map(k => JSON.stringify(k) + ':' + canonicalize((obj as Record<string, unknown>)[k]));
    return '{' + pairs.join(',') + '}';
  }

  return JSON.stringify(obj);
}

export function canonicalBytes(obj: unknown): Buffer {
  return Buffer.from(canonicalize(obj), 'utf-8');
}

// ═══════════════════════════════════════════════════════════════════════════════
// HASH + SIGN
// ═══════════════════════════════════════════════════════════════════════════════

export function sha256hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function hmacSign(secret: string, signingString: string): string {
  return createHmac('sha256', secret).update(signingString).digest('base64');
}

export function hmacVerify(secret: string, signingString: string, signature: string): boolean {
  const expected = hmacSign(secret, signingString);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function cryptoNonce(): string {
  return randomBytes(16).toString('base64url');
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIGNING STRING
// ═══════════════════════════════════════════════════════════════════════════════

export function buildSigningString(parts: {
  method: string;
  path: string;
  ts: string;
  nonce: string;
  idemp: string;
  bodyhash: string;
  kid: string;
  version: string;
}): string {
  return [
    parts.method,
    parts.path,
    parts.ts,
    parts.nonce,
    parts.idemp,
    parts.bodyhash,
    parts.kid,
    parts.version,
  ].join('\n');
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENVELOPE: PREPARE STABLE FIELDS (computed once, before retry loop)
// ═══════════════════════════════════════════════════════════════════════════════

export interface CSN2Headers {
  'X-CSN-V': string;
  'X-CSN-KID': string;
  'X-CSN-TS': string;
  'X-CSN-NONCE': string;
  'X-CSN-IDEMP': string;
  'X-CSN-BODYHASH': string;
  'X-CSN-SIG': string;
}

export interface StableEnvelopeFields {
  bodyhash: string;
  idemp: string;
  kid: string;
}

/**
 * Compute the stable envelope fields for a packet. Call ONCE before the retry
 * loop. IDEMP is derived from bodyhash+kid so retries share the same
 * idempotency key. NONCE and SIG are per-attempt (call signAttempt).
 */
export function prepareEnvelope(body: unknown): StableEnvelopeFields | null {
  const config = getCSN2Config();
  if (!config.enabled) return null;

  const canonical = canonicalBytes(body);
  const bodyhash = sha256hex(canonical);
  const idemp = sha256hex(Buffer.from(`${bodyhash}:${config.selfKid}`)).slice(0, 32);

  return { bodyhash, idemp, kid: config.selfKid };
}

/**
 * Sign a single attempt. Fresh NONCE + TS + SIG per call.
 * IDEMP and BODYHASH come from prepareEnvelope (stable across retries).
 */
export function signAttempt(
  stable: StableEnvelopeFields,
  method: string,
  path: string,
): CSN2Headers {
  const config = getCSN2Config();
  const ts = Date.now().toString();
  const nonce = cryptoNonce();

  const signingString = buildSigningString({
    method, path, ts, nonce,
    idemp: stable.idemp,
    bodyhash: stable.bodyhash,
    kid: stable.kid,
    version: CSN2_VERSION,
  });

  const sig = hmacSign(config.secret, signingString);

  return {
    'X-CSN-V': CSN2_VERSION,
    'X-CSN-KID': stable.kid,
    'X-CSN-TS': ts,
    'X-CSN-NONCE': nonce,
    'X-CSN-IDEMP': stable.idemp,
    'X-CSN-BODYHASH': stable.bodyhash,
    'X-CSN-SIG': sig,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// REPLAY + IDEMPOTENCY CACHES (in-memory TTL map, single-replica safe)
// ═══════════════════════════════════════════════════════════════════════════════

const replayCache = new Map<string, number>();
const idempotencyCache = new Map<string, number>();

let lastPurge = Date.now();

function purgeExpired(cache: Map<string, number>, ttl: number): void {
  const now = Date.now();
  if (now - lastPurge < 60_000) return;
  lastPurge = now;
  for (const [key, ts] of cache) {
    if (now - ts > ttl) cache.delete(key);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENVELOPE: VERIFY INCOMING PACKET (fail-closed)
//
// Order: presence → KID allowlist → timestamp → body hash → signature →
//        idempotency (return early if replay) → nonce (record after accept)
//
// Idempotency is checked BEFORE nonce recording. Retries with same IDEMP
// but new NONCE are accepted as idempotent replays (200, no mutation).
// ═══════════════════════════════════════════════════════════════════════════════

export type VerifyResult =
  | { ok: true; kid: string; idemp: string; bodyhash: string; nonce: string; ts: string; idempotentReplay: boolean }
  | { ok: false; reason: string; code: number };

export function verifyIncomingPacket(
  headers: Record<string, string | string[] | undefined>,
  rawBody: unknown,
  method: string,
  path: string,
): VerifyResult {
  const config = getCSN2Config();

  if (!config.enabled) {
    return { ok: true, kid: 'UNVERIFIED', idemp: 'NONE', bodyhash: 'NONE', nonce: 'NONE', ts: '0', idempotentReplay: false };
  }

  const h = (name: string): string | undefined => {
    const v = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(v) ? v[0] : v;
  };

  const version  = h('x-csn-v');
  const kid      = h('x-csn-kid');
  const ts       = h('x-csn-ts');
  const nonce    = h('x-csn-nonce');
  const idemp    = h('x-csn-idemp');
  const bodyhash = h('x-csn-bodyhash');
  const sig      = h('x-csn-sig');

  // 1. Presence (all 7 headers required)
  if (!version || !kid || !ts || !nonce || !idemp || !bodyhash || !sig) {
    return { ok: false, reason: 'Missing CSN2 headers', code: 403 };
  }

  // 2. KID allowlist
  if (config.allowedKids.length > 0 && !config.allowedKids.includes(kid)) {
    return { ok: false, reason: `KID '${kid}' not in allowlist`, code: 403 };
  }

  // 3. Timestamp skew
  const tsNum = parseInt(ts, 10);
  if (isNaN(tsNum) || Math.abs(Date.now() - tsNum) > config.skewMs) {
    return { ok: false, reason: `Timestamp skew exceeds ${config.skewMs}ms`, code: 403 };
  }

  // 4. Body hash
  const canonical = canonicalBytes(rawBody);
  const computedHash = sha256hex(canonical);
  if (computedHash !== bodyhash) {
    return { ok: false, reason: 'Body hash mismatch', code: 403 };
  }

  // 5. Signature (constant-time)
  const signingString = buildSigningString({
    method, path, ts, nonce, idemp, bodyhash, kid, version,
  });
  if (!hmacVerify(config.secret, signingString, sig)) {
    return { ok: false, reason: 'Signature verification failed', code: 403 };
  }

  // 6. Idempotency (checked BEFORE nonce, so retries with same IDEMP succeed)
  purgeExpired(idempotencyCache, config.replayTtlMs);
  if (idempotencyCache.has(idemp)) {
    return { ok: true, kid, idemp, bodyhash, nonce, ts, idempotentReplay: true };
  }

  // 7. Nonce replay (only after signature verified and idempotency checked)
  purgeExpired(replayCache, config.replayTtlMs);
  const replayKey = `${kid}:${nonce}`;
  if (replayCache.has(replayKey)) {
    return { ok: false, reason: 'Nonce replay detected', code: 403 };
  }

  // Record nonce + idempotency for future checks
  replayCache.set(replayKey, Date.now());
  idempotencyCache.set(idemp, Date.now());

  return { ok: true, kid, idemp, bodyhash, nonce, ts, idempotentReplay: false };
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIAGNOSTICS
// ═══════════════════════════════════════════════════════════════════════════════

export function getCSN2Stats() {
  return {
    enabled: getCSN2Config().enabled,
    selfKid: getCSN2Config().selfKid,
    allowedKids: getCSN2Config().allowedKids,
    replayCacheSize: replayCache.size,
    idempotencyCacheSize: idempotencyCache.size,
    version: CSN2_VERSION,
  };
}
