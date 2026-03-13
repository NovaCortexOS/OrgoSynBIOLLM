// ═══════════════════════════════════════════════════════════════════════════════
// META-COGNITIVE BASINS
// ═══════════════════════════════════════════════════════════════════════════════
//
// These are the basins that PATH B (the Reflector) routes through.
// They are DIFFERENT from the regular query basins.
//
// When a query routes through the manifold (PATH A), it activates semantic basins
// like PHILOSOPHY, SCIENCE, EMOTION, etc.
//
// When the TRACE routes through the manifold (PATH B), it activates meta-cognitive
// basins like COHERENCE_CHECK, BLIND_SPOT, CALIBRATION, etc.
//
// The trace coordinate is computed from:
//   - Confidence level (u-axis)
//   - Coherence/Kuramoto order (v-axis)
//   - Complexity/depth (w-axis)
//
// ═══════════════════════════════════════════════════════════════════════════════

import type { BabelCoordinate } from '../learning/learning-types';
import type { NeuralBasin } from '../organism/basin/neural-basin';

// ═══════════════════════════════════════════════════════════════════════════════
// META-COGNITIVE BASIN TAXONOMY
// ═══════════════════════════════════════════════════════════════════════════════

export interface MetaCognitiveBasinConfig {
  id: string;
  label: string;
  center: BabelCoordinate;
  radius: number;
  mass: number;
  description: string;
  activatesWhen: string;
  keywords: string[];
}

/**
 * Meta-cognitive basins positioned in Babel space for trace routing.
 * 
 * Position logic:
 *   u-axis (0-255): Confidence dimension
 *     - Low u: Traces with low confidence → activate calibration/uncertainty basins
 *     - High u: Traces with high confidence → activate overconfidence detection
 *   
 *   v-axis (0-255): Coherence dimension  
 *     - Low v: Incoherent traces → activate blind spot / convergence issue basins
 *     - High v: Coherent traces → activate validation basins
 *   
 *   w-axis (0-255): Complexity dimension
 *     - Low w: Simple traces → activate efficiency basins
 *     - High w: Complex traces → activate coverage / depth basins
 */
export const META_COGNITIVE_BASIN_CONFIGS: MetaCognitiveBasinConfig[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // COHERENCE ASSESSMENT BASINS (respond to v-axis)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'META_COHERENCE_HIGH',
    label: 'Coherence Validated',
    center: { u: 128, v: 220, w: 128 },  // High v = high coherence
    radius: 35,
    mass: 1.5,
    description: 'Activates when reasoning trace shows strong Kuramoto synchronization',
    activatesWhen: 'Trace has stable convergence, towers agree, basins aligned',
    keywords: ['coherent', 'stable', 'synchronized', 'agreement'],
  },
  {
    id: 'META_COHERENCE_LOW',
    label: 'Coherence Warning',
    center: { u: 128, v: 40, w: 128 },   // Low v = low coherence
    radius: 35,
    mass: 2.0,  // Higher mass to catch incoherent traces
    description: 'Activates when reasoning trace shows poor synchronization',
    activatesWhen: 'Trace has unstable convergence, towers fighting, basins scattered',
    keywords: ['incoherent', 'unstable', 'oscillating', 'disagreement'],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // CONFIDENCE CALIBRATION BASINS (respond to u-axis)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'META_OVERCONFIDENCE',
    label: 'Overconfidence Flag',
    center: { u: 230, v: 80, w: 128 },   // High u (confidence) + low v (coherence) = overconfident
    radius: 30,
    mass: 2.5,  // Strong attractor for overconfident traces
    description: 'Activates when confidence exceeds what evidence supports',
    activatesWhen: 'High confidence but low coherence or many blind spots',
    keywords: ['overconfident', 'unjustified', 'hubris', 'certain'],
  },
  {
    id: 'META_UNDERCONFIDENCE',
    label: 'Underconfidence Flag',
    center: { u: 30, v: 180, w: 128 },   // Low u (confidence) + high v (coherence) = underconfident
    radius: 30,
    mass: 1.5,
    description: 'Activates when confidence is lower than evidence warrants',
    activatesWhen: 'Low confidence but high coherence and no blind spots',
    keywords: ['underconfident', 'hesitant', 'timid', 'uncertain'],
  },
  {
    id: 'META_CALIBRATED',
    label: 'Calibration Confirmed',
    center: { u: 128, v: 128, w: 128 },  // Center = balanced calibration
    radius: 40,
    mass: 1.0,
    description: 'Activates when confidence matches evidence quality',
    activatesWhen: 'Confidence aligns with coherence and basin coverage',
    keywords: ['calibrated', 'balanced', 'appropriate', 'justified'],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BLIND SPOT DETECTION BASINS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'META_BLIND_SPOT_SEMANTIC',
    label: 'Semantic Blind Spot',
    center: { u: 180, v: 60, w: 180 },   // High confidence, low coherence, high complexity
    radius: 35,
    mass: 2.0,
    description: 'Activates when trace missed semantically related basins',
    activatesWhen: 'Associated basins were not activated despite strong connections',
    keywords: ['missed', 'overlooked', 'gap', 'incomplete'],
  },
  {
    id: 'META_BLIND_SPOT_HISTORICAL',
    label: 'Historical Blind Spot',
    center: { u: 160, v: 80, w: 200 },   // Similar position, slightly different
    radius: 30,
    mass: 2.5,
    description: 'Activates when trace follows a pattern that previously failed',
    activatesWhen: 'Basin involved in recent failures is activated again',
    keywords: ['repeat', 'failure', 'pattern', 'history'],
  },
  {
    id: 'META_BLIND_SPOT_ISOLATION',
    label: 'Isolation Blind Spot',
    center: { u: 140, v: 50, w: 60 },    // Low complexity = simple trace that might be too narrow
    radius: 30,
    mass: 1.5,
    description: 'Activates when selected basin has few semantic neighbors',
    activatesWhen: 'Winner basin is isolated in the manifold',
    keywords: ['isolated', 'narrow', 'dead-end', 'limited'],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPLEXITY/DEPTH BASINS (respond to w-axis)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'META_DEEP_PROCESSING',
    label: 'Deep Processing Required',
    center: { u: 128, v: 128, w: 230 },  // High w = complex trace
    radius: 35,
    mass: 1.5,
    description: 'Activates when trace involved many basins over long processing',
    activatesWhen: 'Many basins activated, long processing time',
    keywords: ['complex', 'deep', 'thorough', 'extensive'],
  },
  {
    id: 'META_SHALLOW_PROCESSING',
    label: 'Shallow Processing Warning',
    center: { u: 128, v: 128, w: 30 },   // Low w = simple trace
    radius: 35,
    mass: 1.5,
    description: 'Activates when trace was too quick/shallow for query complexity',
    activatesWhen: 'Few basins activated, fast processing on complex query',
    keywords: ['shallow', 'quick', 'surface', 'rushed'],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIALECTIC STATE BASINS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'META_VALIDATE',
    label: 'Validation Basin',
    center: { u: 160, v: 200, w: 100 },  // High coherence, moderate confidence, low complexity
    radius: 40,
    mass: 1.0,
    description: 'Attracts traces that should pass through unchanged',
    activatesWhen: 'Coherent, calibrated, no blind spots',
    keywords: ['validate', 'approve', 'proceed', 'confirm'],
  },
  {
    id: 'META_CLARIFY',
    label: 'Clarification Basin',
    center: { u: 128, v: 140, w: 160 },  // Moderate all, slightly complex
    radius: 35,
    mass: 1.5,
    description: 'Attracts traces that need caveats or additional context',
    activatesWhen: 'Some blind spots but overall coherent',
    keywords: ['clarify', 'caveat', 'qualify', 'note'],
  },
  {
    id: 'META_EXTEND',
    label: 'Extension Basin',
    center: { u: 80, v: 160, w: 200 },   // Low confidence, high coherence, high complexity
    radius: 35,
    mass: 1.5,
    description: 'Attracts traces where more exploration is warranted',
    activatesWhen: 'Coherent but underconfident, complex query',
    keywords: ['extend', 'explore', 'expand', 'deepen'],
  },
  {
    id: 'META_CONTRADICT',
    label: 'Contradiction Basin',
    center: { u: 200, v: 40, w: 180 },   // High confidence, low coherence, high complexity
    radius: 30,
    mass: 3.0,  // Strong attractor for problematic traces
    description: 'Attracts traces that should be blocked or rerouted',
    activatesWhen: 'Overconfident, incoherent, or severe blind spots',
    keywords: ['contradict', 'block', 'reject', 'reroute'],
  },
];


// ═══════════════════════════════════════════════════════════════════════════════
// META-COGNITIVE BASIN REGISTRY
// ═══════════════════════════════════════════════════════════════════════════════

class MetaCognitiveBasinRegistry {
  private basins: Map<string, MetaCognitiveBasinConfig> = new Map();
  private initialized: boolean = false;

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    if (this.initialized) return;
    
    for (const config of META_COGNITIVE_BASIN_CONFIGS) {
      this.basins.set(config.id, config);
    }
    
    this.initialized = true;
    console.log(`[META-COGNITIVE] Initialized ${this.basins.size} meta-cognitive basins`);
  }

  /**
   * Route a trace coordinate through meta-cognitive basins.
   * Returns the basins that activate (score > threshold) sorted by score.
   */
  public routeTraceCoordinate(
    traceCoord: BabelCoordinate,
    threshold: number = 0.3,
  ): Array<{ id: string; label: string; score: number }> {
    const results: Array<{ id: string; label: string; score: number }> = [];

    for (const basin of this.basins.values()) {
      const score = this.computeActivation(traceCoord, basin);
      if (score >= threshold) {
        results.push({
          id: basin.id,
          label: basin.label,
          score,
        });
      }
    }

    // Sort by score descending
    results.sort((a, b) => b.score - a.score);
    return results;
  }

  /**
   * Compute activation score for a trace at a basin.
   * Uses inverse-square distance with mass weighting.
   */
  private computeActivation(
    coord: BabelCoordinate,
    basin: MetaCognitiveBasinConfig,
  ): number {
    const dx = coord.u - basin.center.u;
    const dy = coord.v - basin.center.v;
    const dz = coord.w - basin.center.w;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Outside radius = no activation
    if (distance > basin.radius * 3) return 0;

    // Inside radius = strong activation
    // Activation falls off with distance, boosted by mass
    const normalizedDist = distance / basin.radius;
    const rawScore = basin.mass / (1 + normalizedDist * normalizedDist);
    
    // Normalize to 0-1
    return Math.min(1, rawScore / 2);
  }

  /**
   * Get all basin configs for external use (e.g., seeding the manifold).
   */
  public getAllConfigs(): MetaCognitiveBasinConfig[] {
    return Array.from(this.basins.values());
  }

  /**
   * Get a specific basin config.
   */
  public getConfig(id: string): MetaCognitiveBasinConfig | undefined {
    return this.basins.get(id);
  }

  /**
   * Check if a basin ID is a meta-cognitive basin.
   */
  public isMetaCognitiveBasin(id: string): boolean {
    return this.basins.has(id);
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════════════════════

let metaBasinRegistry: MetaCognitiveBasinRegistry | null = null;

export function getMetaCognitiveBasinRegistry(): MetaCognitiveBasinRegistry {
  if (!metaBasinRegistry) {
    metaBasinRegistry = new MetaCognitiveBasinRegistry();
  }
  return metaBasinRegistry;
}

/**
 * Convenience function for routing a trace coordinate through meta-cognitive basins.
 */
export function routeTraceToMetaBasins(
  traceCoord: BabelCoordinate,
): Array<{ id: string; label: string; score: number }> {
  return getMetaCognitiveBasinRegistry().routeTraceCoordinate(traceCoord);
}
