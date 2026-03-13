/**
 * Spiral Detection
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 * 
 * CRITICAL GAP CLOSURE: Cross-cascade spiral detection.
 * 
 * Original detection only caught: FEVER → FEVER → FEVER (same type)
 * This module detects:
 * - Cross-cascade escalation: INFLAMMATORY → FEVER → QUARANTINE → INFLAMMATORY
 * - Energy-aware spirals: High ATP consumption during escalation
 * - Re-entrant loops: Cascades triggering each other
 * - Ping-pong patterns: Two cascades oscillating
 * 
 * @module csn3/hardening/spiral-detection
 * @version 1.0.0
 */

import {
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';
import { CascadeType } from '../signals';

// =============================================================================
// SPIRAL PATTERNS
// =============================================================================

/**
 * Known dangerous cascade sequences
 */
export const DANGEROUS_SEQUENCES: CascadeType[][] = [
  // Re-entrant inflammation
  [CascadeType.INFLAMMATORY, CascadeType.FEVER, CascadeType.INFLAMMATORY],
  
  // Quarantine-shutdown loop
  [CascadeType.QUARANTINE, CascadeType.SHUTDOWN, CascadeType.QUARANTINE],
  
  // Resolution failure loop
  [CascadeType.FEVER, CascadeType.RESOLUTION, CascadeType.FEVER, CascadeType.RESOLUTION],
  
  // Full escalation spiral
  [CascadeType.INFLAMMATORY, CascadeType.FEVER, CascadeType.QUARANTINE, CascadeType.SHUTDOWN],
];

/**
 * Spiral severity levels
 */
export enum SpiralSeverity {
  /** No spiral detected */
  NONE = 'NONE',
  
  /** Warning - approaching threshold */
  WARNING = 'WARNING',
  
  /** Active spiral detected */
  ACTIVE = 'ACTIVE',
  
  /** Critical cytokine storm */
  STORM = 'STORM',
}

// =============================================================================
// STATE
// =============================================================================

interface CascadeEvent {
  type: CascadeType;
  startedAt: EpochMs;
  source: SubsystemClass;
  cascadeId: UniqueId;
  atpCost?: number;
}

let cascadeHistory: CascadeEvent[] = [];
let currentSeverity: SpiralSeverity = SpiralSeverity.NONE;

// Configuration
let config = {
  /** Window for tracking cascades (ms) */
  windowMs: 30000, // 30 seconds
  
  /** Same-type threshold before spiral */
  sameTypeThreshold: 3,
  
  /** Total cascade threshold before spiral */
  totalThreshold: 8,
  
  /** ATP consumption threshold (0-1) */
  atpThreshold: 0.5,
  
  /** Maximum cascade rate per second */
  maxCascadeRate: 0.5,
  
  /** Dangerous sequence match threshold */
  sequenceMatchThreshold: 0.75,
};

// Callbacks
let spiralCallback: ((severity: SpiralSeverity, details: SpiralDetails) => Promise<void>) | null = null;

// =============================================================================
// TYPES
// =============================================================================

export interface SpiralDetails {
  severity: SpiralSeverity;
  cascadeCount: number;
  cascadeRate: number;
  dominantType: CascadeType | null;
  sameTypeCount: number;
  sequenceMatch: CascadeType[] | null;
  atpConsumption: number;
  recommendation: 'CONTINUE' | 'THROTTLE' | 'BLOCK' | 'LOCKDOWN';
}

export interface SpiralCheckResult {
  allowed: boolean;
  severity: SpiralSeverity;
  reason?: string;
  details: SpiralDetails;
}

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize spiral detection
 */
export function initSpiralDetection(
  onSpiral?: (severity: SpiralSeverity, details: SpiralDetails) => Promise<void>,
  userConfig?: Partial<typeof config>
): void {
  spiralCallback = onSpiral || null;
  
  if (userConfig) {
    config = { ...config, ...userConfig };
  }
  
  cascadeHistory = [];
  currentSeverity = SpiralSeverity.NONE;
}

/**
 * Reset spiral detection (for idempotent restart)
 */
export function resetSpiralDetection(): void {
  cascadeHistory = [];
  currentSeverity = SpiralSeverity.NONE;
  spiralCallback = null;
}

// =============================================================================
// CASCADE TRACKING
// =============================================================================

/**
 * Record a cascade start
 */
export async function recordCascadeStart(
  type: CascadeType,
  source: SubsystemClass,
  cascadeId: UniqueId,
  atpCost?: number
): Promise<SpiralCheckResult> {
  const now = nowMs();
  
  // Clean up old events
  cleanupHistory(now);
  
  // Add new event
  cascadeHistory.push({
    type,
    startedAt: now,
    source,
    cascadeId,
    atpCost,
  });
  
  // Analyze for spirals
  return analyzeSpiralState();
}

/**
 * Clean up old cascade events
 */
function cleanupHistory(now: EpochMs): void {
  const cutoff = now - config.windowMs;
  cascadeHistory = cascadeHistory.filter(e => e.startedAt > cutoff);
}

// =============================================================================
// SPIRAL ANALYSIS
// =============================================================================

/**
 * Analyze current cascade state for spirals
 */
function analyzeSpiralState(): SpiralCheckResult {
  const now = nowMs();
  const windowStart = now - config.windowMs;
  const recentCascades = cascadeHistory.filter(e => e.startedAt > windowStart);
  
  // Calculate metrics
  const cascadeCount = recentCascades.length;
  const windowSeconds = config.windowMs / 1000;
  const cascadeRate = cascadeCount / windowSeconds;
  
  // Count by type
  const typeCounts = new Map<CascadeType, number>();
  for (const cascade of recentCascades) {
    typeCounts.set(cascade.type, (typeCounts.get(cascade.type) || 0) + 1);
  }
  
  // Find dominant type
  let dominantType: CascadeType | null = null;
  let maxCount = 0;
  for (const [type, count] of typeCounts) {
    if (count > maxCount) {
      maxCount = count;
      dominantType = type;
    }
  }
  
  // Calculate ATP consumption
  const atpConsumption = recentCascades
    .map(c => c.atpCost || 0.05)
    .reduce((sum, cost) => sum + cost, 0);
  
  // Check for dangerous sequences
  const sequenceMatch = detectDangerousSequence(recentCascades);
  
  // Determine severity
  const severity = calculateSeverity({
    cascadeCount,
    cascadeRate,
    sameTypeCount: maxCount,
    atpConsumption,
    hasSequenceMatch: sequenceMatch !== null,
  });
  
  // Determine recommendation
  const recommendation = getRecommendation(severity);
  
  const details: SpiralDetails = {
    severity,
    cascadeCount,
    cascadeRate,
    dominantType,
    sameTypeCount: maxCount,
    sequenceMatch,
    atpConsumption,
    recommendation,
  };
  
  // Update current severity
  if (severity !== currentSeverity) {
    currentSeverity = severity;
    notifySpiral(severity, details);
  }
  
  // Determine if cascade should be allowed
  const allowed = recommendation !== 'BLOCK' && recommendation !== 'LOCKDOWN';
  
  return {
    allowed,
    severity,
    reason: allowed ? undefined : `Spiral detected: ${severity}`,
    details,
  };
}

/**
 * Detect dangerous cascade sequences
 */
function detectDangerousSequence(
  cascades: CascadeEvent[]
): CascadeType[] | null {
  if (cascades.length < 3) return null;
  
  // Get recent sequence
  const recentTypes = cascades
    .sort((a, b) => a.startedAt - b.startedAt)
    .map(c => c.type);
  
  // Check against known dangerous sequences
  for (const dangerous of DANGEROUS_SEQUENCES) {
    const matchScore = calculateSequenceMatch(recentTypes, dangerous);
    
    if (matchScore >= config.sequenceMatchThreshold) {
      return dangerous;
    }
  }
  
  // Check for ping-pong pattern (A-B-A-B)
  if (recentTypes.length >= 4) {
    const last4 = recentTypes.slice(-4);
    if (
      last4[0] === last4[2] &&
      last4[1] === last4[3] &&
      last4[0] !== last4[1]
    ) {
      return [last4[0], last4[1], last4[0], last4[1]];
    }
  }
  
  return null;
}

/**
 * Calculate sequence match score (0-1)
 */
function calculateSequenceMatch(
  actual: CascadeType[],
  pattern: CascadeType[]
): number {
  if (actual.length < pattern.length) return 0;
  
  // Sliding window comparison
  let bestMatch = 0;
  
  for (let i = 0; i <= actual.length - pattern.length; i++) {
    const window = actual.slice(i, i + pattern.length);
    let matches = 0;
    
    for (let j = 0; j < pattern.length; j++) {
      if (window[j] === pattern[j]) {
        matches++;
      }
    }
    
    const score = matches / pattern.length;
    bestMatch = Math.max(bestMatch, score);
  }
  
  return bestMatch;
}

/**
 * Calculate spiral severity
 */
function calculateSeverity(metrics: {
  cascadeCount: number;
  cascadeRate: number;
  sameTypeCount: number;
  atpConsumption: number;
  hasSequenceMatch: boolean;
}): SpiralSeverity {
  // Check for storm conditions
  if (
    metrics.cascadeCount >= config.totalThreshold * 1.5 ||
    metrics.atpConsumption >= config.atpThreshold * 1.5 ||
    (metrics.hasSequenceMatch && metrics.cascadeRate > config.maxCascadeRate)
  ) {
    return SpiralSeverity.STORM;
  }
  
  // Check for active spiral
  if (
    metrics.sameTypeCount >= config.sameTypeThreshold ||
    metrics.cascadeCount >= config.totalThreshold ||
    metrics.atpConsumption >= config.atpThreshold ||
    metrics.hasSequenceMatch
  ) {
    return SpiralSeverity.ACTIVE;
  }
  
  // Check for warning conditions
  if (
    metrics.sameTypeCount >= config.sameTypeThreshold * 0.66 ||
    metrics.cascadeCount >= config.totalThreshold * 0.66 ||
    metrics.cascadeRate > config.maxCascadeRate * 0.8
  ) {
    return SpiralSeverity.WARNING;
  }
  
  return SpiralSeverity.NONE;
}

/**
 * Get recommendation based on severity
 */
function getRecommendation(
  severity: SpiralSeverity
): 'CONTINUE' | 'THROTTLE' | 'BLOCK' | 'LOCKDOWN' {
  switch (severity) {
    case SpiralSeverity.NONE:
      return 'CONTINUE';
    case SpiralSeverity.WARNING:
      return 'THROTTLE';
    case SpiralSeverity.ACTIVE:
      return 'BLOCK';
    case SpiralSeverity.STORM:
      return 'LOCKDOWN';
  }
}

/**
 * Notify spiral callback
 */
async function notifySpiral(
  severity: SpiralSeverity,
  details: SpiralDetails
): Promise<void> {
  // Emit WORM receipt for significant severity
  if (severity !== SpiralSeverity.NONE && isWORMInitialized()) {
    await emitReceipt(
      severity === SpiralSeverity.STORM
        ? WORMEventType.FEVER_CHANGE
        : WORMEventType.SUBSYSTEM_STATUS_CHANGE,
      severity === SpiralSeverity.STORM
        ? GovernanceTier.TIER_III
        : GovernanceTier.TIER_II,
      SubsystemClass.IMMUNE,
      {
        evidenceHash: await sha256(`spiral:${severity}:${details.cascadeCount}`),
        description: `Spiral detected: ${severity}`,
        severity,
        cascadeCount: details.cascadeCount,
        cascadeRate: details.cascadeRate,
        dominantType: details.dominantType,
        sequenceMatch: details.sequenceMatch,
        recommendation: details.recommendation,
      }
    );
  }
  
  // Call callback if registered
  if (spiralCallback) {
    await spiralCallback(severity, details);
  }
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get current spiral severity
 */
export function getCurrentSeverity(): SpiralSeverity {
  return currentSeverity;
}

/**
 * Get cascade history
 */
export function getCascadeHistory(): CascadeEvent[] {
  return [...cascadeHistory];
}

/**
 * Check if in spiral state
 */
export function isInSpiral(): boolean {
  return currentSeverity !== SpiralSeverity.NONE;
}

/**
 * Get spiral statistics
 */
export function getSpiralStats(): {
  severity: SpiralSeverity;
  cascadeCount: number;
  cascadeRate: number;
  windowMs: number;
} {
  const now = nowMs();
  const windowStart = now - config.windowMs;
  const recentCascades = cascadeHistory.filter(e => e.startedAt > windowStart);
  
  return {
    severity: currentSeverity,
    cascadeCount: recentCascades.length,
    cascadeRate: recentCascades.length / (config.windowMs / 1000),
    windowMs: config.windowMs,
  };
}

/**
 * Pre-cascade check - should a new cascade be allowed?
 */
export async function preCascadeCheck(
  type: CascadeType,
  source: SubsystemClass
): Promise<SpiralCheckResult> {
  // Simulate adding this cascade
  const simulated: CascadeEvent = {
    type,
    startedAt: nowMs(),
    source,
    cascadeId: generateId(),
  };
  
  // Temporarily add to history
  cascadeHistory.push(simulated);
  
  // Analyze
  const result = analyzeSpiralState();
  
  // Remove simulation if not allowed
  if (!result.allowed) {
    cascadeHistory.pop();
  }
  
  return result;
}
