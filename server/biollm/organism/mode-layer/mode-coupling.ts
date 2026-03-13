/**
 * Mode Layer v1 — Codon Map Coupling Matrix
 *
 * Encodes the Mode-Family Coupling matrix from the codon map spreadsheet.
 * Each CodonFamily maps to a ModeAffinityVector showing how strongly
 * basins of that family respond to each cognitive network mode.
 *
 * Values are derived from the spreadsheet's green-cell intensities,
 * averaged per network across all brain regions in that network.
 *
 * Also provides classifyAnchorToFamily() — a keyword-based classifier
 * that maps basin anchor text to a codon family.
 */

import type { CodonFamily, ModeAffinityVector, CognitiveNetwork } from './mode-types';
import { CODON_FAMILIES, COGNITIVE_NETWORKS } from './mode-types';

// ═══════════════════════════════════════════════════════════════════════
// COUPLING MATRIX: CodonFamily → ModeAffinityVector
//
// Rows = codon families (what the basin is semantically about)
// Cols = network modes (what the organism is doing)
// Values = coupling strength [0, 1]
//
// Read as: "A META basin responds with strength 0.6 when DMN is active"
// ═══════════════════════════════════════════════════════════════════════

export const MODE_COUPLING_MATRIX: Record<CodonFamily, ModeAffinityVector> = {
  //                    DMN   CEN   SAL   VAL
  META:      { DMN: 0.6, CEN: 0.7, SALIENCE: 0.3, VALUATION: 0.1 },
  EXIST:     { DMN: 0.8, CEN: 0.2, SALIENCE: 0.1, VALUATION: 0.1 },
  RELATION:  { DMN: 0.3, CEN: 0.6, SALIENCE: 0.3, VALUATION: 0.2 },
  STRUCT:    { DMN: 0.2, CEN: 0.8, SALIENCE: 0.2, VALUATION: 0.1 },
  KNOW:      { DMN: 0.5, CEN: 0.4, SALIENCE: 0.2, VALUATION: 0.3 },
  VALUE:     { DMN: 0.1, CEN: 0.2, SALIENCE: 0.5, VALUATION: 0.9 },
  ACTION:    { DMN: 0.1, CEN: 0.5, SALIENCE: 0.6, VALUATION: 0.3 },
};

// ═══════════════════════════════════════════════════════════════════════
// ANCHOR TEXT → CODON FAMILY CLASSIFIER
//
// Keyword-based classification. Each family has weighted keyword lists.
// The family with the highest keyword match score wins.
// Ties or no matches default to KNOW (neutral, encyclopedic).
// ═══════════════════════════════════════════════════════════════════════

const FAMILY_KEYWORDS: Record<CodonFamily, string[]> = {
  META: [
    'think', 'thought', 'meta', 'aware', 'conscious', 'consciousness',
    'reflect', 'introspect', 'cognitive', 'mind', 'self', 'self-aware',
    'self-reference', 'perception', 'cognition', 'attention', 'reasoning',
    'belief', 'mental', 'subjective', 'qualia', 'metacognition',
    'overconfidence', 'blind spot', 'bias', 'heuristic', 'judgment',
    'decision', 'intelligence', 'wisdom', 'understanding',
    'phenomenology', 'epistemology', 'philosophy of mind',
  ],
  EXIST: [
    'exist', 'existence', 'being', 'identity', 'persist', 'agency',
    'origin', 'temporal', 'life', 'death', 'birth', 'emergence',
    'ontology', 'reality', 'universe', 'cosmos', 'nature', 'essence',
    'entropy', 'chaos', 'order', 'complexity', 'evolution', 'adaptation',
    'survival', 'organism', 'ecology', 'ecosystem', 'biodiversity',
    'thermodynamics', 'physics', 'quantum', 'spacetime', 'relativity',
    'energy', 'matter', 'atom', 'molecule', 'cell', 'gene', 'dna',
    'species', 'natural selection', 'mutation', 'fitness',
  ],
  RELATION: [
    'cause', 'effect', 'imply', 'implies', 'relation', 'connect',
    'bridge', 'enable', 'oppose', 'merge', 'because', 'therefore',
    'correlation', 'dependency', 'influence', 'interaction', 'network',
    'communication', 'language', 'speech', 'grammar', 'syntax',
    'semantics', 'meaning', 'symbol', 'sign', 'signal', 'information',
    'social', 'society', 'culture', 'community', 'cooperation',
    'conflict', 'negotiation', 'diplomacy', 'politics', 'governance',
    'democracy', 'law', 'justice', 'rights', 'ethics', 'moral',
  ],
  STRUCT: [
    'structure', 'compose', 'abstract', 'hierarchy', 'branch', 'depth',
    'architecture', 'system', 'framework', 'model', 'pattern', 'design',
    'algorithm', 'computation', 'logic', 'math', 'mathematics',
    'geometry', 'topology', 'algebra', 'calculus', 'statistics',
    'probability', 'graph', 'tree', 'network', 'layer', 'module',
    'component', 'interface', 'protocol', 'standard', 'specification',
    'engineering', 'technology', 'software', 'hardware', 'computer',
    'programming', 'code', 'data structure', 'database', 'compiler',
  ],
  KNOW: [
    'knowledge', 'fact', 'concept', 'learn', 'memory', 'reason',
    'science', 'data', 'research', 'study', 'experiment', 'hypothesis',
    'theory', 'discovery', 'invention', 'innovation', 'education',
    'teach', 'school', 'university', 'academic', 'scholar', 'history',
    'geography', 'literature', 'art', 'music', 'philosophy',
    'religion', 'mythology', 'tradition', 'heritage', 'civilization',
    'medicine', 'health', 'disease', 'treatment', 'diagnosis',
    'biology', 'chemistry', 'astronomy', 'geology',
  ],
  VALUE: [
    'value', 'reward', 'market', 'financial', 'economic', 'price',
    'cost', 'profit', 'trade', 'money', 'currency', 'investment',
    'stock', 'bond', 'option', 'derivative', 'hedge', 'portfolio',
    'risk', 'return', 'yield', 'inflation', 'deflation', 'gdp',
    'fiscal', 'monetary', 'interest rate', 'central bank', 'fed',
    'treasury', 'debt', 'credit', 'loan', 'mortgage', 'insurance',
    'bank', 'finance', 'accounting', 'audit', 'tax', 'revenue',
    'wealth', 'poverty', 'inequality', 'capital', 'asset', 'liability',
    'volatility', 'straddle', 'futures', 'commodities', 'forex',
    'bitcoin', 'crypto', 'blockchain', 'defi', 'tokenomics',
  ],
  ACTION: [
    'action', 'motor', 'behavior', 'execute', 'implement', 'perform',
    'operate', 'process', 'build', 'create', 'make', 'construct',
    'move', 'navigate', 'travel', 'transport', 'deliver', 'ship',
    'manufacture', 'produce', 'assemble', 'robot', 'automate',
    'control', 'regulate', 'manage', 'organize', 'plan', 'schedule',
    'task', 'workflow', 'pipeline', 'deploy', 'launch', 'start',
    'stop', 'pause', 'resume', 'complete', 'finish',
    'sport', 'exercise', 'train', 'practice', 'compete',
  ],
};

// Pre-compile lowercase keyword sets for fast matching
const FAMILY_KEYWORD_SETS: Map<CodonFamily, Set<string>> = new Map();
for (const [family, keywords] of Object.entries(FAMILY_KEYWORDS)) {
  FAMILY_KEYWORD_SETS.set(family as CodonFamily, new Set(keywords.map(k => k.toLowerCase())));
}

/**
 * Classify a basin's anchor text into a codon family.
 *
 * Uses keyword frequency scoring: each word in the anchor is checked
 * against all family keyword sets. The family with the most matches wins.
 * Multi-word keywords (e.g. "interest rate") are checked as bigrams.
 *
 * Falls back to KNOW (neutral, encyclopedic) if no keywords match.
 */
export function classifyAnchorToFamily(anchor: string): CodonFamily {
  if (!anchor || anchor.trim().length === 0) return 'KNOW';

  const lower = anchor.toLowerCase();
  const words = lower.split(/[\s_\-/.,;:!?()]+/).filter(w => w.length > 1);

  const scores: Record<CodonFamily, number> = {
    META: 0, EXIST: 0, RELATION: 0, STRUCT: 0, KNOW: 0, VALUE: 0, ACTION: 0,
  };

  for (const [family, keywordSet] of FAMILY_KEYWORD_SETS) {
    // Single-word matches
    for (const word of words) {
      if (keywordSet.has(word)) {
        scores[family] += 1;
      }
    }

    // Bigram matches (for multi-word keywords like "interest rate")
    for (let i = 0; i < words.length - 1; i++) {
      const bigram = `${words[i]} ${words[i + 1]}`;
      if (keywordSet.has(bigram)) {
        scores[family] += 2; // Bigrams get double weight
      }
    }

    // Substring match for compound words and phrases
    for (const keyword of keywordSet) {
      if (keyword.includes(' ') && lower.includes(keyword)) {
        scores[family] += 2;
      }
    }
  }

  // Find the family with the highest score
  let bestFamily: CodonFamily = 'KNOW';
  let bestScore = 0;
  for (const [family, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestFamily = family as CodonFamily;
    }
  }

  return bestFamily;
}

/**
 * Get the mode affinity vector for a basin given its anchor text.
 *
 * If a vec16d is provided AND family anchors are calibrated, uses
 * content-aware 16D cosine profiling (genuine semantic differentiation).
 * Otherwise falls back to keyword classification.
 */
export function getAffinityForAnchor(
  anchor: string,
  vec16d?: Float32Array | null,
): ModeAffinityVector {
  // Prefer 16D profiling when available
  if (vec16d && calibrationComplete && familyAnchorVectors) {
    const familyProfile = profileBasinSemantics(vec16d);
    if (familyProfile) {
      return profileToAffinity(familyProfile);
    }
  }

  // Fallback: keyword classification
  const family = classifyAnchorToFamily(anchor);
  return { ...MODE_COUPLING_MATRIX[family] };
}

/**
 * Get the mode affinity vector for a specific codon family.
 */
export function getAffinityForFamily(family: CodonFamily): ModeAffinityVector {
  return { ...MODE_COUPLING_MATRIX[family] };
}

// ═══════════════════════════════════════════════════════════════════════
// CONTENT-AWARE SEMANTIC PROFILING (16D embedding-based)
//
// Instead of keyword-matching anchor text, compare each basin's 16D
// vector against family-representative anchor embeddings using cosine
// similarity. This gives genuinely differentiated profiles — a basin
// labeled "Implied Volatility" gets high VALUE+KNOW, not default KNOW.
// ═══════════════════════════════════════════════════════════════════════

/** Representative phrases per family, embedded to 16D during calibration. */
export const FAMILY_ANCHOR_PHRASES: Record<CodonFamily, string[]> = {
  META: [
    'self-awareness and introspection',
    'metacognition and cognitive bias',
    'thinking about thinking',
    'consciousness and subjective experience',
    'overconfidence detection and judgment',
    'philosophy of mind',
  ],
  EXIST: [
    'existence and identity',
    'emergence and complexity',
    'entropy and thermodynamics',
    'evolution and natural selection',
    'quantum physics and spacetime',
    'origin of life and biodiversity',
  ],
  RELATION: [
    'cause and effect relationships',
    'social interaction and communication',
    'language semantics and meaning',
    'correlation and dependency',
    'ethics and justice',
    'diplomacy and governance',
  ],
  STRUCT: [
    'algorithm and data structure',
    'hierarchical architecture design',
    'mathematical proof and logic',
    'computational geometry and topology',
    'software engineering patterns',
    'system framework and protocol',
  ],
  KNOW: [
    'scientific knowledge and discovery',
    'education and academic research',
    'historical facts and civilization',
    'encyclopedia and reference',
    'medical diagnosis and treatment',
    'geology astronomy biology chemistry',
  ],
  VALUE: [
    'market volatility and financial risk',
    'investment return and portfolio management',
    'inflation rate and yield curves',
    'stock option derivative pricing',
    'central bank monetary policy',
    'cryptocurrency and digital assets',
  ],
  ACTION: [
    'motor control and robotic movement',
    'execute deploy and launch operations',
    'manufacturing and production process',
    'task scheduling and workflow management',
    'sports training and physical exercise',
    'navigation and transportation logistics',
  ],
};

/** Module-level cache for family anchor 16D vectors. Null until calibrated. */
let familyAnchorVectors: Map<CodonFamily, Float32Array> | null = null;

/** Whether calibration has been completed. */
let calibrationComplete = false;

/** Check if family anchor calibration is complete. */
export function isFamilyCalibrated(): boolean {
  return calibrationComplete;
}

/**
 * Calibrate family anchor vectors by embedding all phrases and averaging
 * per family to get 7 representative 16D vectors.
 *
 * Must be called after the embedding organ is ready and JL projection
 * is initialized. Non-fatal — if embedding fails, falls back to keyword.
 */
export async function calibrateFamilyAnchors(): Promise<{ calibrated: number; failed: number }> {
  let calibrated = 0;
  let failed = 0;

  try {
    const { embed } = await import('../manifold/embedding-organ');
    const { jlProjectPublic } = await import('../manifold/jl-procrustes');

    const vectors = new Map<CodonFamily, Float32Array>();

    for (const family of CODON_FAMILIES) {
      const phrases = FAMILY_ANCHOR_PHRASES[family];
      const projected: Float32Array[] = [];

      for (const phrase of phrases) {
        try {
          const emb384 = await embed(phrase);
          const vec16d = jlProjectPublic(emb384);
          projected.push(vec16d);
        } catch {
          failed++;
        }
      }

      if (projected.length > 0) {
        // Average all projected vectors for this family
        const avg = new Float32Array(projected[0].length);
        for (const vec of projected) {
          for (let i = 0; i < avg.length; i++) {
            avg[i] += vec[i];
          }
        }
        for (let i = 0; i < avg.length; i++) {
          avg[i] /= projected.length;
        }
        vectors.set(family, avg);
        calibrated++;
      }
    }

    if (vectors.size > 0) {
      familyAnchorVectors = vectors;
      calibrationComplete = true;
      console.log(
        `[MODE-LAYER] Family anchors calibrated: ${calibrated}/7 families ` +
        `(${failed} phrase failures)`
      );
    }
  } catch (err) {
    console.error('[MODE-LAYER] Family anchor calibration failed:', err);
  }

  return { calibrated, failed };
}

/**
 * Cosine similarity between two Float32Arrays.
 */
function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, normA = 0, normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Profile a basin's semantic families by comparing its 16D vector to
 * each family's representative anchor embedding via cosine similarity.
 *
 * Returns a 7-element record (CodonFamily → similarity), normalized
 * so values sum to 1.0. Higher = stronger affinity for that family.
 *
 * Returns null if family anchors are not calibrated.
 */
export function profileBasinSemantics(
  vec16d: Float32Array,
): Record<CodonFamily, number> | null {
  if (!familyAnchorVectors || familyAnchorVectors.size === 0) return null;

  const raw: Record<string, number> = {};
  let sum = 0;

  for (const family of CODON_FAMILIES) {
    const anchor = familyAnchorVectors.get(family);
    if (!anchor) {
      raw[family] = 0;
      continue;
    }
    // Cosine similarity can be negative — clamp to [0, 1] for affinity
    const sim = Math.max(0, cosine(vec16d, anchor));
    raw[family] = sim;
    sum += sim;
  }

  // Normalize so values sum to 1.0
  const result: Record<string, number> = {};
  for (const family of CODON_FAMILIES) {
    result[family] = sum > 0 ? raw[family] / sum : 1 / CODON_FAMILIES.length;
  }

  return result as Record<CodonFamily, number>;
}

/**
 * Convert a semantic profile (CodonFamily → similarity) into a
 * ModeAffinityVector by multiplying through the coupling matrix.
 *
 * For each mode, affinity = sum(familyProfile[f] * coupling[f][mode])
 */
export function profileToAffinity(
  familyProfile: Record<CodonFamily, number>,
): ModeAffinityVector {
  const affinity: Record<string, number> = { DMN: 0, CEN: 0, SALIENCE: 0, VALUATION: 0 };

  for (const family of CODON_FAMILIES) {
    const weight = familyProfile[family] ?? 0;
    const coupling = MODE_COUPLING_MATRIX[family];
    for (const mode of COGNITIVE_NETWORKS) {
      affinity[mode] += weight * coupling[mode];
    }
  }

  return affinity as ModeAffinityVector;
}

/**
 * Profile all basins that have vector16d and update their modeAffinity.
 * Returns count of basins profiled.
 *
 * Must be called after calibrateFamilyAnchors() completes.
 */
export async function profileAllBasins(): Promise<number> {
  if (!calibrationComplete || !familyAnchorVectors) {
    console.warn('[MODE-LAYER] Cannot profile basins — family anchors not calibrated');
    return 0;
  }

  try {
    const { getGlobalBasinEngine } = await import('../basin/neural-basin');
    const engine = getGlobalBasinEngine();
    const allBasins = engine.getAllBasins();

    let profiled = 0;
    for (const basin of allBasins) {
      if (!basin.vector16d) continue;

      const familyProfile = profileBasinSemantics(basin.vector16d);
      if (familyProfile) {
        basin.modeAffinity = profileToAffinity(familyProfile);
        profiled++;
      }
    }

    console.log(
      `[MODE-LAYER] Profiled ${profiled}/${allBasins.length} basins ` +
      `(${allBasins.length - profiled} missing vec16d)`
    );
    return profiled;
  } catch (err) {
    console.error('[MODE-LAYER] profileAllBasins failed:', err);
    return 0;
  }
}
