/**
 * Vocabulary Index — Reverse Projection from 16D Manifold to Language
 *
 * Seed vocabulary (~500 terms) organized by the 7 semantic families.
 * Each term is embedded at boot via embed() + jlProjectPublic() and
 * stored as a 16D vector. Nearest-neighbor cosine similarity maps
 * basin trajectories back to telegraphic word sequences.
 *
 * BioLLM is the cognitive hemisphere: META/KNOW/EXIST families get
 * deeper coverage. VALUE/ACTION are sparser (V3NSE's domain).
 *
 * Memory: ~500 entries × 16 floats × 4 bytes = ~32KB
 * Lookup: brute-force cosine over 500 entries = ~16K MACs per query
 */

type SemanticFamily = 'META' | 'EXIST' | 'RELATION' | 'STRUCT' | 'KNOW' | 'VALUE' | 'ACTION';

export interface VocabEntry {
  word: string;
  vec16d: Float32Array;
  family: SemanticFamily;
}

export interface VocabMatch {
  word: string;
  similarity: number;
  family: SemanticFamily;
}

// ═══════════════════════════════════════════════════════════════════════
// SEED VOCABULARY — ~70 terms per family, BioLLM cognitive bias
// ═══════════════════════════════════════════════════════════════════════

const SEED_VOCAB: Record<SemanticFamily, string[]> = {
  META: [
    'think', 'reason', 'believe', 'doubt', 'question', 'reflect', 'aware', 'conscious',
    'pattern', 'abstract', 'concept', 'framework', 'model', 'theory', 'hypothesis',
    'logic', 'inference', 'deduction', 'induction', 'analogy', 'metaphor', 'symbol',
    'meaning', 'interpretation', 'perspective', 'viewpoint', 'assumption', 'premise',
    'conclusion', 'argument', 'critique', 'analysis', 'synthesis', 'paradox', 'dilemma',
    'insight', 'intuition', 'wisdom', 'judgment', 'discernment', 'contemplation',
    'meditation', 'introspection', 'metacognition', 'recursion', 'self', 'identity',
    'mind', 'thought', 'cognition', 'understanding', 'comprehension', 'awareness',
    'attention', 'focus', 'clarity', 'confusion', 'certainty', 'uncertainty',
    'possibility', 'necessity', 'contingency', 'abstraction', 'generalization',
    'specification', 'categorization', 'classification', 'distinction', 'boundary',
    'threshold', 'emergence', 'complexity', 'simplicity', 'elegance', 'coherence',
  ],
  EXIST: [
    'exist', 'real', 'present', 'being', 'experience', 'perceive', 'observe', 'sense',
    'feel', 'concrete', 'actual', 'tangible', 'physical', 'material', 'substance',
    'body', 'space', 'time', 'place', 'here', 'now', 'moment', 'duration', 'change',
    'process', 'event', 'occurrence', 'phenomenon', 'appearance', 'reality', 'world',
    'nature', 'environment', 'context', 'situation', 'circumstance', 'condition',
    'state', 'phase', 'stage', 'transition', 'transformation', 'evolution', 'growth',
    'decay', 'birth', 'death', 'life', 'alive', 'presence', 'absence', 'void',
    'nothing', 'something', 'everything', 'particular', 'universal', 'singular',
    'plural', 'individual', 'collective', 'whole', 'part', 'fragment', 'unity',
    'memory', 'history', 'past', 'future', 'eternal', 'temporal', 'finite', 'infinite',
  ],
  RELATION: [
    'cause', 'effect', 'connect', 'depend', 'influence', 'correlate', 'oppose',
    'complement', 'interact', 'between', 'among', 'together', 'apart', 'near', 'far',
    'similar', 'different', 'equal', 'unequal', 'greater', 'lesser', 'above', 'below',
    'inside', 'outside', 'include', 'exclude', 'belong', 'separate', 'merge', 'split',
    'link', 'bond', 'bridge', 'gap', 'distance', 'proximity', 'alignment', 'conflict',
    'harmony', 'tension', 'balance', 'imbalance', 'symmetry', 'asymmetry', 'reciprocal',
    'mutual', 'parallel', 'perpendicular', 'convergent', 'divergent', 'entangle',
    'resonate', 'interfere', 'amplify', 'attenuate', 'modulate', 'mediate', 'negotiate',
    'cooperate', 'compete', 'collaborate', 'exchange', 'transfer', 'share', 'isolate',
    'associate', 'dissociate', 'attract', 'repel', 'orbit', 'gravitate', 'couple',
  ],
  STRUCT: [
    'system', 'structure', 'layer', 'hierarchy', 'sequence', 'order', 'organize',
    'compose', 'architecture', 'scaffold', 'framework', 'lattice', 'network', 'graph',
    'tree', 'branch', 'root', 'node', 'edge', 'path', 'cycle', 'loop', 'chain',
    'stack', 'queue', 'array', 'matrix', 'tensor', 'dimension', 'axis', 'coordinate',
    'topology', 'geometry', 'manifold', 'surface', 'volume', 'boundary', 'interior',
    'exterior', 'center', 'periphery', 'core', 'shell', 'kernel', 'wrapper', 'container',
    'module', 'component', 'element', 'unit', 'block', 'segment', 'section', 'partition',
    'level', 'tier', 'grade', 'rank', 'position', 'index', 'offset', 'alignment',
    'configuration', 'arrangement', 'layout', 'schema', 'template', 'blueprint',
    'protocol', 'interface', 'specification', 'constraint', 'invariant', 'rule',
  ],
  KNOW: [
    'know', 'learn', 'understand', 'discover', 'recognize', 'remember', 'predict',
    'verify', 'evidence', 'data', 'fact', 'truth', 'knowledge', 'information',
    'signal', 'noise', 'pattern', 'feature', 'attribute', 'property', 'characteristic',
    'measure', 'quantity', 'quality', 'degree', 'magnitude', 'frequency', 'probability',
    'statistics', 'distribution', 'sample', 'population', 'mean', 'variance', 'entropy',
    'convergence', 'divergence', 'error', 'accuracy', 'precision', 'recall', 'threshold',
    'classify', 'cluster', 'segment', 'label', 'annotate', 'encode', 'decode',
    'compress', 'expand', 'transform', 'project', 'embed', 'represent', 'model',
    'simulate', 'approximate', 'interpolate', 'extrapolate', 'generalize', 'specialize',
    'hypothesis', 'experiment', 'observation', 'inference', 'deduction', 'induction',
    'empirical', 'theoretical', 'formal', 'informal', 'explicit', 'implicit', 'latent',
  ],
  VALUE: [
    'value', 'worth', 'risk', 'reward', 'cost', 'benefit', 'margin', 'safety',
    'opportunity', 'price', 'quality', 'assess', 'evaluate', 'judge', 'prefer',
    'desire', 'need', 'want', 'goal', 'purpose', 'intention', 'motivation', 'drive',
    'emotion', 'feeling', 'mood', 'affect', 'pleasure', 'pain', 'comfort', 'discomfort',
    'satisfaction', 'frustration', 'hope', 'fear', 'anxiety', 'confidence', 'trust',
    'doubt', 'belief', 'conviction', 'commitment', 'loyalty', 'integrity', 'honor',
    'dignity', 'respect', 'fairness', 'justice', 'equity', 'compassion', 'empathy',
    'care', 'concern', 'responsibility', 'duty', 'obligation', 'freedom', 'autonomy',
    'choice', 'preference', 'priority', 'importance', 'significance', 'relevance',
    'urgency', 'gravity', 'weight', 'impact', 'consequence', 'outcome', 'result',
  ],
  ACTION: [
    'act', 'decide', 'execute', 'move', 'respond', 'trigger', 'signal', 'commit',
    'begin', 'start', 'initiate', 'launch', 'activate', 'enable', 'disable', 'stop',
    'pause', 'resume', 'continue', 'repeat', 'iterate', 'recurse', 'advance', 'retreat',
    'approach', 'avoid', 'seek', 'find', 'search', 'explore', 'navigate', 'orient',
    'direct', 'guide', 'lead', 'follow', 'adapt', 'adjust', 'calibrate', 'tune',
    'optimize', 'improve', 'refine', 'correct', 'fix', 'repair', 'restore', 'reset',
    'build', 'create', 'construct', 'assemble', 'deploy', 'release', 'publish',
    'send', 'receive', 'transmit', 'broadcast', 'emit', 'absorb', 'process', 'handle',
    'manage', 'control', 'regulate', 'govern', 'enforce', 'implement', 'apply',
    'test', 'validate', 'confirm', 'reject', 'accept', 'deny', 'grant', 'revoke',
  ],
};

// ═══════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════

const entries: VocabEntry[] = [];
let ready = false;
let initStarted = false;

// ═══════════════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════════════

export async function initVocabularyIndex(): Promise<number> {
  if (ready || initStarted) return entries.length;
  initStarted = true;

  const { isEmbeddingReady, embed } = require('../manifold/embedding-organ');
  const { jlProjectPublic, isProjectionReady } = require('../manifold/jl-procrustes');

  // Wait for embedding organ and projection to be ready (they init async at boot)
  const maxWaitMs = 120_000;
  const pollMs = 2_000;
  let waited = 0;
  while ((!isEmbeddingReady() || !isProjectionReady()) && waited < maxWaitMs) {
    await new Promise(r => setTimeout(r, pollMs));
    waited += pollMs;
  }
  if (!isEmbeddingReady()) {
    initStarted = false;
    throw new Error('Embedding organ not ready after ' + maxWaitMs + 'ms');
  }

  let embedded = 0;
  let firstError: string | null = null;
  const families = Object.keys(SEED_VOCAB) as SemanticFamily[];

  for (const family of families) {
    const words = SEED_VOCAB[family];
    for (const word of words) {
      try {
        const emb384 = await embed(word);
        const vec16d = jlProjectPublic(emb384);
        entries.push({ word, vec16d, family });
        embedded++;
      } catch (err) {
        if (!firstError) {
          firstError = `${word}: ${(err as Error)?.message ?? err}`;
          console.warn(`[VOCABULARY] First embed failure: ${firstError}`);
        }
      }
    }
  }

  if (firstError && embedded === 0) {
    console.error(`[VOCABULARY] All embeds failed. First error: ${firstError}`);
  }

  ready = true;
  console.log(
    `[VOCABULARY] Indexed ${embedded} terms across ${families.length} families ` +
    `(${(embedded * 16 * 4 / 1024).toFixed(1)}KB)`,
  );
  return embedded;
}

// ═══════════════════════════════════════════════════════════════════════
// LOOKUP
// ═══════════════════════════════════════════════════════════════════════

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export function nearest(vec16d: Float32Array, k: number = 3): VocabMatch[] {
  if (!ready || entries.length === 0) return [];

  const scored: VocabMatch[] = [];
  for (const entry of entries) {
    scored.push({
      word: entry.word,
      similarity: cosine(vec16d, entry.vec16d),
      family: entry.family,
    });
  }

  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, k);
}

export function addTerm(word: string, vec16d: Float32Array, family: SemanticFamily): void {
  entries.push({ word, vec16d, family });
}

export function isReady(): boolean {
  return ready;
}

export function getVocabularyStats(): {
  size: number;
  ready: boolean;
  familyDistribution: Record<string, number>;
  lastAdded: string | null;
} {
  const dist: Record<string, number> = {};
  for (const e of entries) {
    dist[e.family] = (dist[e.family] || 0) + 1;
  }
  return {
    size: entries.length,
    ready,
    familyDistribution: dist,
    lastAdded: entries.length > 0 ? entries[entries.length - 1].word : null,
  };
}
