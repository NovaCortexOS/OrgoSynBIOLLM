/**
 * ARTICULATION CONFIG -- Broca's Area Phase 1
 * Feature flag, rate limiting, and model configuration.
 */

export const ARTICULATION_ENABLED = process.env.ARTICULATION_ENABLED === 'true';
export const ARTICULATION_MODEL = 'claude-sonnet-4-20250514';
export const ARTICULATION_MAX_TOKENS = 300;
export const ARTICULATION_CONFIDENCE_THRESHOLD = 0.3;
export const ARTICULATION_RATE_LIMIT = 60;

let callCount = 0;
let windowStart = Date.now();
const WINDOW_MS = 3600_000;

export function checkRateLimit(): { allowed: boolean; remaining: number } {
  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    callCount = 0;
    windowStart = now;
  }
  if (callCount >= ARTICULATION_RATE_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  return { allowed: true, remaining: ARTICULATION_RATE_LIMIT - callCount };
}

export function consumeRateLimit(): void {
  callCount++;
}

export function getRateLimitStats(): { callCount: number; windowStart: number; limit: number } {
  return { callCount, windowStart, limit: ARTICULATION_RATE_LIMIT };
}
