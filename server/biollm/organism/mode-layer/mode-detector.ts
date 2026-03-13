/**
 * Mode Layer v1 — Mode Detector
 *
 * Detects the organism's current cognitive mode from available signals:
 *   - JSD (voice divergence) → SALIENCE when voices disagree
 *   - isDMN flag / idle ticks → DMN when organism is resting
 *   - Query keywords → VALUATION for financial/economic content
 *   - Default → CEN for active external queries
 *
 * Returns a ModeGainVector where gains sum to ~1.0.
 * The dominant mode gets the highest gain; other modes stay low but nonzero.
 */

import type { CognitiveNetwork, ModeGainVector, ModeState, NetworkActivations } from './mode-types';

// ═══════════════════════════════════════════════════════════════════════
// THRESHOLDS
// ═══════════════════════════════════════════════════════════════════════

/** JSD above this triggers SALIENCE mode (voices strongly disagree). */
export const JSD_SALIENCE_THRESHOLD = 0.5;

/** Idle ticks above this triggers DMN mode (organism resting). */
export const IDLE_DMN_THRESHOLD = 50;

// ═══════════════════════════════════════════════════════════════════════
// GAIN TEMPLATES
//
// Each template sums to 1.0. The dominant mode gets 0.55–0.70 gain,
// supporting modes get small but nonzero values, ensuring every basin
// always gets some mode boost (no hard zeroes).
// ═══════════════════════════════════════════════════════════════════════

const GAIN_TEMPLATES: Record<string, ModeGainVector> = {
  DMN:       { DMN: 0.70, CEN: 0.10, SALIENCE: 0.10, VALUATION: 0.10 },
  CEN:       { DMN: 0.10, CEN: 0.60, SALIENCE: 0.20, VALUATION: 0.10 },
  SALIENCE:  { DMN: 0.05, CEN: 0.35, SALIENCE: 0.55, VALUATION: 0.05 },
  VALUATION: { DMN: 0.05, CEN: 0.15, SALIENCE: 0.10, VALUATION: 0.70 },
};

// ═══════════════════════════════════════════════════════════════════════
// VALUATION KEYWORDS
// ═══════════════════════════════════════════════════════════════════════

const VALUATION_KEYWORDS = new Set([
  'market', 'financial', 'economic', 'price', 'stock', 'bond',
  'option', 'derivative', 'hedge', 'portfolio', 'risk', 'return',
  'yield', 'inflation', 'gdp', 'fiscal', 'monetary', 'interest',
  'treasury', 'debt', 'credit', 'investment', 'profit', 'revenue',
  'currency', 'forex', 'bitcoin', 'crypto', 'volatility', 'straddle',
  'futures', 'commodities', 'trade', 'capital', 'asset', 'valuation',
  'finance', 'banking', 'mortgage', 'loan', 'wealth', 'poverty',
]);

/** Context signals available for mode detection. */
export interface ModeDetectionContext {
  /** The query or thought text (optional — not available for pure idle). */
  queryText?: string;
  /** Whether this is a DMN internal thought. */
  isDMN?: boolean;
  /** Jensen-Shannon Divergence from the most recent Socratic turn. */
  jsd?: number;
  /** Ticks since the last external query. */
  idleTicks?: number;
  /** Somatic stress level [0, 1]. */
  stress?: number;
  /** Current heartbeat tick (for ModeState.detectedAtTick). */
  tick?: number;
}

/**
 * Detect the current cognitive mode from available signals.
 *
 * Priority order:
 * 1. High JSD (>0.5) → SALIENCE (voices disagree, something novel)
 * 2. Financial keywords → VALUATION (economic content)
 * 3. isDMN flag or high idle → DMN (resting/internal)
 * 4. Default → CEN (active external processing)
 */
export function detectMode(ctx: ModeDetectionContext): ModeGainVector {
  // 1. SALIENCE: High JSD means the REASONER and REFLECTOR see
  //    radically different landscapes — something novel or conflicting.
  if (ctx.jsd != null && ctx.jsd > JSD_SALIENCE_THRESHOLD) {
    return { ...GAIN_TEMPLATES.SALIENCE };
  }

  // 2. VALUATION: Financial/economic content detected by keywords.
  if (ctx.queryText && hasValuationSignal(ctx.queryText)) {
    return { ...GAIN_TEMPLATES.VALUATION };
  }

  // 3. DMN: Internal thoughts or long idle period.
  if (ctx.isDMN || (ctx.idleTicks != null && ctx.idleTicks > IDLE_DMN_THRESHOLD)) {
    return { ...GAIN_TEMPLATES.DMN };
  }

  // 4. Default: CEN for external queries requiring active processing.
  return { ...GAIN_TEMPLATES.CEN };
}

/**
 * Detect mode and return full ModeState (for heartbeat tracking).
 */
export function detectModeState(ctx: ModeDetectionContext): ModeState {
  const gains = detectMode(ctx);

  // Find the dominant mode
  let activeMode: CognitiveNetwork = 'CEN';
  let maxGain = 0;
  for (const [mode, gain] of Object.entries(gains)) {
    if (gain > maxGain) {
      maxGain = gain;
      activeMode = mode as CognitiveNetwork;
    }
  }

  // Build human-readable signal description
  let signal = 'external-query-default';
  if (ctx.jsd != null && ctx.jsd > JSD_SALIENCE_THRESHOLD) {
    signal = `high-jsd:${ctx.jsd.toFixed(3)}`;
  } else if (ctx.queryText && hasValuationSignal(ctx.queryText)) {
    signal = 'valuation-keywords';
  } else if (ctx.isDMN) {
    signal = 'dmn-internal-thought';
  } else if (ctx.idleTicks != null && ctx.idleTicks > IDLE_DMN_THRESHOLD) {
    signal = `idle-ticks:${ctx.idleTicks}`;
  }

  return {
    activeMode,
    gains,
    detectedAtTick: ctx.tick ?? 0,
    signal,
  };
}

/**
 * Detect mode and produce full 9-network activations via the ensemble engine.
 * The detected mode's network gets boosted above BioLLM hemispheric baselines.
 */
export function detectNetworkActivations(ctx: ModeDetectionContext): {
  modeState: ModeState;
  networkActivations: NetworkActivations;
} {
  const modeState = detectModeState(ctx);
  try {
    const { modeToNetworkActivations } = require('./ensemble-engine');
    const networkActivations = modeToNetworkActivations(
      modeState.activeMode,
      modeState.gains[modeState.activeMode],
    );
    return { modeState, networkActivations };
  } catch {
    // Ensemble engine not available — return baseline-only activations
    const fallback: NetworkActivations = {
      DMN: 0.6, CEN: 0.7, SALIENCE: 0.3, LIMBIC: 0.2,
      LANGUAGE: 0.8, VISUAL: 0.1, SENSORIMOTOR: 0.1, DAN: 0.2, VAN: 0.1,
    };
    return { modeState, networkActivations: fallback };
  }
}

/** Check if query text contains financial/valuation keywords. */
function hasValuationSignal(text: string): boolean {
  const lower = text.toLowerCase();
  const words = lower.split(/[\s_\-/.,;:!?()]+/);
  let hits = 0;
  for (const word of words) {
    if (VALUATION_KEYWORDS.has(word)) {
      hits++;
      if (hits >= 2) return true; // Require at least 2 keyword hits
    }
  }
  return false;
}
