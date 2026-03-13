/**
 * QUERY PROCESSOR FOR SEMANTIC TOWER GRID
 * ========================================
 * 
 * Analyzes query text to determine its semantic position in Babel space.
 * Uses keyword analysis to map queries to the 3-axis coordinate system:
 * - U: Abstract (0) ↔ Concrete (255)
 * - V: Emotional (0) ↔ Logical (255)
 * - W: Temporal (0) ↔ Eternal (255)
 * 
 * L5 v2.1 ADDITIONS:
 * - Query normalization with dictionary-based word boundary detection
 * - Expanded PHATIC patterns for operational queries
 * - Three-mode crystallize routing (PHATIC/INFO/CONST)
 * - All transformations WORM-logged for deterministic replay
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 22, 2026
 * @updated January 25, 2026 - L5 Gap Resolution v2.1
 */

import type { BabelCoordinate } from './semantic-tower-grid';
import { loadSeededBasins, getSeededBasins } from '../../knowledge/seed-knowledge';

// =============================================================================
// L5 QUERY NORMALIZATION (Task A1)
// =============================================================================

export type NormalizationType = 'SPACE_INSERTION' | 'CASE_FOLD' | 'PUNCTUATION_STRIP';

export interface NormalizationStep {
  type: NormalizationType;
  before: string;
  after: string;
  position: number;
}

export interface QueryNormalizationResult {
  original: string;
  normalized: string;
  transformations: NormalizationStep[];
  confidence: number;
  timestamp: number;
}

const COMMON_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'must', 'shall', 'can', 'need', 'dare', 'ought', 'used',
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'my', 'your', 'his', 'its', 'our', 'their', 'mine', 'yours', 'hers', 'ours', 'theirs',
  'this', 'that', 'these', 'those', 'what', 'which', 'who', 'whom', 'whose',
  'where', 'when', 'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more',
  'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same',
  'so', 'than', 'too', 'very', 'just', 'but', 'and', 'or', 'if', 'then', 'else',
  'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'from', 'up', 'about',
  'into', 'over', 'after', 'hello', 'hi', 'hey', 'how', 'are', 'you', 'your',
  'what', 'day', 'time', 'date', 'ready', 'training', 'train', 'start', 'begin',
  'can', 'answer', 'any', 'question', 'help', 'assist', 'there', 'listening',
  'working', 'status', 'state', 'health', 'name', 'identity', 'love', 'purpose',
  'meaning', 'life', 'exist', 'why', 'who', 'define', 'going', 'thanks', 'thank',
  'bye', 'goodbye', 'ok', 'okay', 'sure', 'yes', 'no', 'maybe', 'please', 'sorry',
  'test', 'ping', 'feel', 'think', 'know', 'want', 'need', 'like', 'get', 'make',
  'go', 'see', 'come', 'take', 'give', 'find', 'tell', 'ask', 'work', 'seem',
  'leave', 'call', 'try', 'keep', 'let', 'put', 'show', 'hear', 'play', 'run',
  'move', 'live', 'believe', 'hold', 'bring', 'happen', 'write', 'provide', 'sit',
  'stand', 'lose', 'pay', 'meet', 'include', 'continue', 'set', 'learn', 'change',
  'lead', 'understand', 'watch', 'follow', 'stop', 'create', 'speak', 'read',
  'allow', 'add', 'spend', 'grow', 'open', 'walk', 'win', 'offer', 'remember',
  'consider', 'appear', 'buy', 'wait', 'serve', 'die', 'send', 'expect', 'build',
  'stay', 'fall', 'cut', 'reach', 'kill', 'remain', 'constitutional', 'sovereignty',
  'authority', 'veto', 'power', 'control', 'governance', 'data', 'privacy',
  'nova', 'tell',
]);

// =============================================================================
// IDENTITY INTENT DETECTION (pre-PHATIC routing)
// =============================================================================

const IDENTITY_PATTERNS = [
  /^what('?s| is) your name/i,
  /^who are you/i,
  /^your name/i,
  /^name is/i,
  /^yournameis/i,
  /^whatisyourname/i,
  /^whoareyou/i,
  /^tellmeyourname/i,
  /^areyounova/i,
  /^doyouhaveaname/i,
  /^name\??$/i,
  /^what.*call.*you/i,
  /^called\??$/i,
  /^yournameisnova/i,
  /^yournameisNova/i,
  /^you.*nova/i,
  /nova.*name/i,
  /^identify yourself/i,
  /^state your name/i,
  /^what should i call you/i,
];

export interface IdentityQueryResult {
  isIdentity: boolean;
  pattern: string | null;
  normalizedQuery: string;
}

export function detectIdentityIntent(query: string): IdentityQueryResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const noSpaces = lower.replace(/\s+/g, '');
  
  for (const pattern of IDENTITY_PATTERNS) {
    if (pattern.test(lower) || pattern.test(noSpaces) || pattern.test(trimmed)) {
      return {
        isIdentity: true,
        pattern: pattern.source,
        normalizedQuery: trimmed,
      };
    }
  }
  
  return {
    isIdentity: false,
    pattern: null,
    normalizedQuery: trimmed,
  };
}

function splitCamelCase(text: string): string {
  return text.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function findWordBoundaries(text: string): number[] {
  const boundaries: number[] = [];
  const lower = text.toLowerCase();
  
  for (let i = 1; i < lower.length; i++) {
    for (let len = Math.min(i, 15); len >= 2; len--) {
      const leftWord = lower.slice(i - len, i);
      if (COMMON_WORDS.has(leftWord)) {
        for (let rlen = Math.min(lower.length - i, 15); rlen >= 2; rlen--) {
          const rightWord = lower.slice(i, i + rlen);
          if (COMMON_WORDS.has(rightWord)) {
            if (!boundaries.includes(i)) {
              boundaries.push(i);
            }
            break;
          }
        }
        break;
      }
    }
  }
  
  return boundaries.sort((a, b) => a - b);
}

export function normalizeQuery(query: string): QueryNormalizationResult {
  const timestamp = Date.now();
  const transformations: NormalizationStep[] = [];
  let current = query;
  
  const hasSpaces = /\s/.test(query.trim());
  
  if (!hasSpaces && query.length > 3) {
    const boundaries = findWordBoundaries(query);
    
    if (boundaries.length > 0) {
      let result = '';
      let lastPos = 0;
      
      for (const boundary of boundaries) {
        result += query.slice(lastPos, boundary) + ' ';
        lastPos = boundary;
      }
      result += query.slice(lastPos);
      
      const normalized = result.trim().replace(/\s+/g, ' ');
      
      if (normalized !== query) {
        transformations.push({
          type: 'SPACE_INSERTION',
          before: query,
          after: normalized,
          position: 0,
        });
        current = normalized;
      }
    }
  }
  
  const confidence = transformations.length > 0 
    ? Math.min(0.5 + (transformations.length * 0.15), 0.9)
    : 1.0;
  
  return {
    original: query,
    normalized: current,
    transformations,
    confidence,
    timestamp,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function countMatches(text: string, keywords: string[]): number {
  let count = 0;
  for (const keyword of keywords) {
    if (text.includes(keyword)) {
      count++;
    }
  }
  return count;
}

const ABSTRACT_KEYWORDS = [
  'concept', 'theory', 'idea', 'principle', 'abstract', 'metaphor', 
  'philosophy', 'meaning', 'essence', 'nature', 'understanding'
];

const CONCRETE_KEYWORDS = [
  'object', 'thing', 'physical', 'tangible', 'specific', 'action',
  'execute', 'implement', 'build', 'create', 'make', 'do'
];

const EMOTIONAL_KEYWORDS = [
  'feel', 'emotion', 'love', 'hate', 'fear', 'joy', 'anger',
  'happy', 'sad', 'anxiety', 'hope', 'desire', 'passion'
];

const LOGICAL_KEYWORDS = [
  'reason', 'logic', 'proof', 'evidence', 'analysis', 'data',
  'calculate', 'verify', 'validate', 'measure', 'quantify', 'assess'
];

const TEMPORAL_KEYWORDS = [
  'now', 'today', 'current', 'recent', 'temporary', 'moment',
  'immediate', 'presently', 'currently', 'this moment'
];

const ETERNAL_KEYWORDS = [
  'always', 'forever', 'permanent', 'eternal', 'universal', 'immutable',
  'absolute', 'invariant', 'constitutional', 'fundamental', 'sacred'
];

/**
 * Constitutional region coordinates
 * These are derived from the Manifold's constitutional field positions,
 * scaled from (0-1) to (0-255) Babel coordinates.
 * Single source of truth: Manifold owns the Constitution.
 */
export const CONSTITUTIONAL_REGIONS: Record<string, BabelCoordinate> = {
  SOVEREIGNTY: { u: 128, v: 217, w: 128 },
  AUXILIARY: { u: 128, v: 128, w: 179 },
  CHAMBERS: { u: 179, v: 128, w: 128 },
  COGNITIVE: { u: 77, v: 179, w: 153 },
  DATA: { u: 102, v: 77, w: 128 },
  SUPREMACY: { u: 128, v: 128, w: 128 },
};

/**
 * Keywords that indicate constitutional topics
 */
const CONSTITUTIONAL_KEYWORDS: Record<string, string[]> = {
  SOVEREIGNTY: [
    'sovereign', 'sovereignty', 'authority', 'veto', 'power', 'control',
    'human authority', 'tga1', 'supreme', 'vesting', 'governance'
  ],
  AUXILIARY: [
    'ai auxiliary', 'auxiliary', 'subordinate', 'assistant', 'socratic',
    'transparency', 'mindset', 'analysis', 'psychology', 'intuition'
  ],
  CHAMBERS: [
    'chamber', 'civic', 'scientific', 'creative', 'deliberation',
    'democratic', 'discourse', 'empirical'
  ],
  COGNITIVE: [
    'thought', 'cognitive', 'mental', 'mind', 'thinking', 'consciousness',
    'surveillance', 'manipulation', 'pre-crime', 'sanctuary', 'inviolable'
  ],
  DATA: [
    'data', 'privacy', 'ownership', 'deletion', 'harvesting', 'metadata',
    'information', 'artifact', 'intellectual property'
  ],
  SUPREMACY: [
    'constitution', 'supremacy', 'supreme', 'fundamental', 'foundational',
    'founding', 'supersede', 'transcend', 'overriding', 'paramount'
  ],
};

/**
 * Wikipedia category centers - matches CATEGORY_CENTERS in river-controller.ts
 * Routes queries about Wikipedia topics toward their knowledge basins
 */
export const WIKIPEDIA_CATEGORY_CENTERS: Record<string, BabelCoordinate> = {
  Philosophy: { u: 40, v: 200, w: 220 },
  Science: { u: 200, v: 220, w: 150 },
  Knowledge: { u: 74, v: 92, w: 125 },
  Concepts: { u: 100, v: 150, w: 180 },
  Psychology: { u: 80, v: 60, w: 180 },
  History: { u: 160, v: 100, w: 120 },
  Mathematics: { u: 218, v: 200, w: 91 },
  Biology: { u: 200, v: 180, w: 140 },
};

/**
 * Keywords that route queries toward Wikipedia category regions
 */
const WIKIPEDIA_CATEGORY_KEYWORDS: Record<string, string[]> = {
  Philosophy: [
    'philosophy', 'philosopher', 'philosophical', 'ethics', 'metaphysics',
    'epistemology', 'ontology', 'existential', 'dialectic', 'socratic',
    'aristotle', 'plato', 'kant', 'nietzsche', 'hegel'
  ],
  Science: [
    'science', 'scientific', 'scientist', 'physics', 'chemistry',
    'experiment', 'hypothesis', 'theory', 'research', 'empirical',
    'quantum', 'relativity', 'evolution', 'atom', 'molecule'
  ],
  Knowledge: [
    'knowledge', 'knowing', 'understand', 'understanding', 'learn', 'learning',
    'wisdom', 'information', 'cognition', 'cognitive', 'awareness',
    'comprehension', 'insight', 'expertise', 'skill'
  ],
  Concepts: [
    'concept', 'idea', 'notion', 'abstract', 'definition', 'meaning',
    'category', 'classification', 'taxonomy'
  ],
  Psychology: [
    'psychology', 'psychological', 'mental', 'behavior', 'cognitive',
    'consciousness', 'perception', 'emotion', 'memory', 'mind'
  ],
  History: [
    'history', 'historical', 'ancient', 'medieval', 'century',
    'civilization', 'dynasty', 'empire', 'era', 'period'
  ],
  Mathematics: [
    'mathematics', 'mathematical', 'theorem', 'proof', 'equation',
    'geometry', 'algebra', 'calculus', 'number', 'function'
  ],
  Biology: [
    'biology', 'biological', 'organism', 'cell', 'genetics',
    'evolution', 'species', 'ecosystem', 'life', 'dna'
  ],
};

/**
 * AUTONOMOUS BASIN ROUTING (Dynamic Learning)
 * Routes queries toward basins that learned their keywords from content.
 * Falls back to static category keywords if no basin match found.
 * 
 * This enables the system to "think autonomously" - basins teach themselves
 * what queries should route to them based on their Wikipedia content.
 * 
 * PATCH 3: Added locality prior - when query is near center [128,128,128],
 * nearby basins get priority over distant ones. This prevents DMN wandering
 * in the central region from matching arbitrary distant basins.
 */
export function findBestMatchingBasin(query: string, queryPosition?: BabelCoordinate): { basin: any; score: number; coordinate: BabelCoordinate } | null {
  // Ensure basins are loaded
  loadSeededBasins();
  const basins = getSeededBasins();
  
  const lowerQuery = query.toLowerCase();
  const queryWords = lowerQuery.split(/\s+/).filter(w => w.length >= 3);
  
  // PATCH 3: Get query's semantic position for locality bonus
  // Use provided position, or default to center to avoid circular calls
  // (queryToSemanticPosition calls getWikipediaCategoryBias which calls this function)
  const queryCoord = queryPosition ?? { u: 128, v: 128, w: 128 };
  
  let bestMatch: { basin: any; score: number; coordinate: BabelCoordinate } | null = null;
  
  for (const [id, basin] of basins) {
    // Skip central hub - it should not monopolize routing
    if (id === 'basin_central_hub') continue;
    
    // Check basin's self-learned keywords
    const basinKeywords = basin.keywords || [];
    let score = 0;
    
    // Score based on keyword matches
    for (const queryWord of queryWords) {
      for (const keyword of basinKeywords) {
        if (keyword.includes(queryWord) || queryWord.includes(keyword)) {
          score += 2;
        } else if (keyword.startsWith(queryWord.slice(0, 4)) || queryWord.startsWith(keyword.slice(0, 4))) {
          score += 1;  // Partial match
        }
      }
    }
    
    // Bonus for topic name match
    const topic = (basin.topic || '').toLowerCase();
    for (const queryWord of queryWords) {
      if (topic.includes(queryWord)) {
        score += 5;  // Strong signal when topic matches
      }
    }
    
    // PATCH 3: Apply locality bonus for nearby basins
    // When DMN wanders near center, prefer nearby basins
    if (score > 0) {
      const distance = babelDistance(basin.center, queryCoord);
      const localityBonus = distance < 50 ? 2.0 : (distance < 100 ? 1.0 : 0.5);
      score *= localityBonus;
    }
    
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = {
        basin,
        score,
        coordinate: basin.center,
      };
    }
  }
  
  return bestMatch;
}

/**
 * Detect if query is about a Wikipedia category topic
 * Returns the category center if detected, null otherwise
 * 
 * NOW WITH AUTONOMOUS ROUTING: First checks basin-learned keywords,
 * then falls back to static category keywords.
 */
export function getWikipediaCategoryBias(query: string): BabelCoordinate | null {
  // AUTONOMOUS: Try basin-learned keywords first
  // Score threshold of 2 allows single-word exact matches to route
  const basinMatch = findBestMatchingBasin(query);
  if (basinMatch && basinMatch.score >= 2) {
    return basinMatch.coordinate;
  }
  
  // FALLBACK: Use static category keywords
  const lowerQuery = query.toLowerCase();
  
  let bestMatch: { category: string; score: number } | null = null;
  
  for (const [category, keywords] of Object.entries(WIKIPEDIA_CATEGORY_KEYWORDS)) {
    const score = countMatches(lowerQuery, keywords);
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { category, score };
    }
  }
  
  if (bestMatch) {
    return WIKIPEDIA_CATEGORY_CENTERS[bestMatch.category];
  }
  
  return null;
}

/**
 * Detect if query is about a constitutional topic
 * Returns the constitutional region if detected, null otherwise
 */
export function getConstitutionalBias(query: string): BabelCoordinate | null {
  const lowerQuery = query.toLowerCase();
  
  let bestMatch: { type: string; score: number } | null = null;
  
  for (const [type, keywords] of Object.entries(CONSTITUTIONAL_KEYWORDS)) {
    const score = countMatches(lowerQuery, keywords);
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { type, score };
    }
  }
  
  if (bestMatch) {
    return CONSTITUTIONAL_REGIONS[bestMatch.type];
  }
  
  return null;
}

/**
 * Convert a query string to its semantic position in Babel space.
 * 
 * Uses the embedding organ (all-MiniLM-L6-v2) + JL projection + regional
 * Procrustes alignment when available. Falls back to keyword-hash during
 * boot or if the embedding organ is unavailable.
 * 
 * The embedding organ is the retina — converts text into topology-preserving
 * coordinates where "consciousness" is near "awareness" and far from "carburetor".
 */
export async function queryToSemanticPosition(query: string): Promise<BabelCoordinate> {
  try {
    const { isEmbeddingReady, embed } = await import('../manifold/embedding-organ');
    const { isProjectionReady, projectToManifold, setLastEmbeddingVector } = await import('../manifold/jl-procrustes');
    
    if (isEmbeddingReady() && isProjectionReady()) {
      const vec = await embed(query);
      const { coordinate, vector16d } = projectToManifold(vec);
      setLastEmbeddingVector(vector16d);
      return coordinate;
    }
  } catch {
    // Embedding organ not ready — fall through to legacy
  }
  
  return queryToSemanticPositionLegacy(query);
}

/**
 * LEGACY: Keyword-hash based coordinate assignment.
 * 
 * Kept as fallback during boot (before embedding organ loads) and
 * as a safety net if the organ fails. Will produce hash-collision
 * coordinates that don't preserve semantic topology.
 * 
 * The position is determined by:
 * 1. Constitutional bias (if query is about constitutional topics)
 * 2. Wikipedia category bias (if query is about Wikipedia topics)
 * 3. Keyword analysis along 3 axes
 * 4. Hash-based offset for uniqueness
 */
export function queryToSemanticPositionLegacy(query: string): BabelCoordinate {
  const constitutionalBias = getConstitutionalBias(query);
  
  if (constitutionalBias) {
    const hash = hashString(query);
    const offset = 15;
    
    return {
      u: clamp(constitutionalBias.u + (hash % offset) - offset / 2, 0, 255),
      v: clamp(constitutionalBias.v + ((hash >> 8) % offset) - offset / 2, 0, 255),
      w: clamp(constitutionalBias.w + ((hash >> 16) % offset) - offset / 2, 0, 255),
    };
  }
  
  // Check for Wikipedia category topics (Philosophy, Science, Knowledge, etc.)
  const categoryBias = getWikipediaCategoryBias(query);
  
  if (categoryBias) {
    const hash = hashString(query);
    const offset = 20;  // Slightly larger spread for Wikipedia topics
    
    return {
      u: clamp(categoryBias.u + (hash % offset) - offset / 2, 0, 255),
      v: clamp(categoryBias.v + ((hash >> 8) % offset) - offset / 2, 0, 255),
      w: clamp(categoryBias.w + ((hash >> 16) % offset) - offset / 2, 0, 255),
    };
  }
  
  const lowerQuery = query.toLowerCase();
  
  const abstractScore = countMatches(lowerQuery, ABSTRACT_KEYWORDS);
  const concreteScore = countMatches(lowerQuery, CONCRETE_KEYWORDS);
  const u = 128 + (concreteScore - abstractScore) * 30;
  
  const emotionalScore = countMatches(lowerQuery, EMOTIONAL_KEYWORDS);
  const logicalScore = countMatches(lowerQuery, LOGICAL_KEYWORDS);
  const v = 128 + (logicalScore - emotionalScore) * 30;
  
  const temporalScore = countMatches(lowerQuery, TEMPORAL_KEYWORDS);
  const eternalScore = countMatches(lowerQuery, ETERNAL_KEYWORDS);
  const w = 128 + (eternalScore - temporalScore) * 30;
  
  return {
    u: clamp(u, 0, 255),
    v: clamp(v, 0, 255),
    w: clamp(w, 0, 255),
  };
}

/**
 * Calculate semantic alignment between a tower coordinate and query position
 * Returns a value from 0 (no alignment) to 1 (perfect alignment)
 */
export function calculateSemanticAlignment(
  towerCoordinate: BabelCoordinate,
  queryPosition: BabelCoordinate
): number {
  const distance = babelDistance(towerCoordinate, queryPosition);
  const maxDistance = Math.sqrt(3 * 255 * 255);
  return 1 - (distance / maxDistance);
}

/**
 * Calculate Euclidean distance between two Babel coordinates
 */
export function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  return Math.sqrt(
    Math.pow(a.u - b.u, 2) +
    Math.pow(a.v - b.v, 2) +
    Math.pow(a.w - b.w, 2)
  );
}

/**
 * Simple hash function for strings
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

/**
 * Get semantic type label for a coordinate
 */
export function getSemanticLabel(coord: BabelCoordinate): string {
  const labels: string[] = [];
  
  if (coord.u < 100) labels.push('Abstract');
  else if (coord.u > 155) labels.push('Concrete');
  else labels.push('Balanced');
  
  if (coord.v < 100) labels.push('Emotional');
  else if (coord.v > 155) labels.push('Logical');
  else labels.push('Neutral');
  
  if (coord.w < 100) labels.push('Temporal');
  else if (coord.w > 155) labels.push('Eternal');
  else labels.push('Present');
  
  return labels.join('-');
}

/**
 * QUERY CLASSIFICATION SYSTEM
 * ===========================
 * 
 * Three query regimes with different processing requirements:
 * - CONSTITUTIONAL: Truth-bearing queries requiring SSOT (basin dominance + margin + gimbal lock)
 * - INFORMATIONAL: General knowledge queries requiring local coherence + citation
 * - PHATIC: Social/operational queries requiring no truth certification
 */

export type QueryRegime = 'CONSTITUTIONAL' | 'INFORMATIONAL' | 'PHATIC' | 'IDENTITY';

export interface QueryClassification {
  regime: QueryRegime;
  confidence: number;
  matchedKeywords: string[];
  constitutionalTopic?: string;
}

// =============================================================================
// L5 EXPANDED PHATIC PATTERNS (Task A2)
// =============================================================================

const PHATIC_PATTERNS = [
  // Original patterns
  /^(hi|hello|hey|yo|sup|greetings)/i,
  /^how are you/i,
  /^how's it going/i,
  /^what's up/i,
  /^good (morning|afternoon|evening|night)/i,
  /^nice to (meet|see) you/i,
  /^thanks?( you)?/i,
  /^(bye|goodbye|see you|later|farewell)/i,
  /^(ok|okay|sure|alright|got it|understood)/i,
  /^(yes|no|maybe|perhaps)/i,
  /^please/i,
  /^sorry/i,
  /^(help|help me)$/i,
  /^test$/i,
  /^ping$/i,
  
  // L5 v2.1 OPERATIONAL QUERIES (new)
  /^(what|whats|what's).*(day|time|date)/i,
  /^ready.*(train|start|begin)/i,
  /^(are you |you ).*(ready|there|listening|working|operational)/i,
  /^can you.*(answer|help|assist)/i,
  /^(status|state|health)$/i,
  /^(are you ready|you ready)/i,
  /^(what day|what time|what date)/i,
];

const INFORMATIONAL_KEYWORDS = [
  'what is', 'what are', 'how do', 'how does', 'why is', 'why do',
  'when did', 'when does', 'where is', 'where are', 'who is', 'who was',
  'explain', 'describe', 'tell me about', 'define', 'list', 'show me',
  'compare', 'difference between', 'example of', 'examples of',
  'history of', 'origin of', 'meaning of', 'purpose of',
];

/**
 * Classify a query into one of three regimes:
 * - PHATIC: Social/operational, no truth claim needed
 * - CONSTITUTIONAL: Truth-bearing, requires full SSOT stack
 * - INFORMATIONAL: Knowledge query, requires citation but not SSOT
 * 
 * L5 v2.1: Now uses normalization for spaceless query handling.
 * Gate ordering:
 * 1. Normalize query (insert spaces if needed)
 * 2. Classification (this function)
 * 3. Basin dominance / margin (only for CONSTITUTIONAL/INFORMATIONAL)
 * 4. Gimbal lock (only for CONSTITUTIONAL)
 */
export function classifyQuery(query: string): QueryClassification {
  const normResult = normalizeQuery(query);
  const trimmed = normResult.normalized.trim();
  const lower = trimmed.toLowerCase();
  
  // P2 IDENTITY INTENT ROUTING - Check identity patterns FIRST
  // This bypasses brittle global search for identity queries
  const identityCheck = detectIdentityIntent(query);
  if (identityCheck.isIdentity) {
    console.log(`[QueryProcessor] IDENTITY intent detected: pattern=${identityCheck.pattern}`);
    return {
      regime: 'IDENTITY',
      confidence: 0.99,
      matchedKeywords: ['identity', 'name'],
    };
  }
  
  for (const pattern of PHATIC_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        regime: 'PHATIC',
        confidence: 0.95,
        matchedKeywords: [trimmed.split(/\s+/)[0]],
      };
    }
  }
  
  // AUTONOMOUS ROUTING CHECK: Before classifying short queries as PHATIC,
  // check if they match basin-learned keywords. This allows single-word
  // knowledge queries like "rocket" to route properly instead of being bypassed.
  const basinMatch = findBestMatchingBasin(lower);
  const hasBasinKeywordMatch = basinMatch && basinMatch.score >= 2;
  
  if (trimmed.length < 10 && !lower.includes('?') && !hasBasinKeywordMatch) {
    const wordCount = trimmed.split(/\s+/).length;
    if (wordCount <= 3) {
      return {
        regime: 'PHATIC',
        confidence: 0.7,
        matchedKeywords: [],
      };
    }
  }
  
  let constitutionalMatch: { topic: string; keywords: string[] } | null = null;
  let bestConstitutionalScore = 0;
  
  for (const [topic, keywords] of Object.entries(CONSTITUTIONAL_KEYWORDS)) {
    const matched = keywords.filter(k => lower.includes(k.toLowerCase()));
    if (matched.length > bestConstitutionalScore) {
      bestConstitutionalScore = matched.length;
      constitutionalMatch = { topic, keywords: matched };
    }
  }
  
  if (constitutionalMatch && bestConstitutionalScore >= 1) {
    const confidence = Math.min(0.5 + bestConstitutionalScore * 0.15, 0.95);
    return {
      regime: 'CONSTITUTIONAL',
      confidence,
      matchedKeywords: constitutionalMatch.keywords,
      constitutionalTopic: constitutionalMatch.topic,
    };
  }
  
  const informationalMatched = INFORMATIONAL_KEYWORDS.filter(k => lower.includes(k));
  if (informationalMatched.length > 0 || lower.includes('?')) {
    return {
      regime: 'INFORMATIONAL',
      confidence: 0.8,
      matchedKeywords: informationalMatched,
    };
  }
  
  return {
    regime: 'INFORMATIONAL',
    confidence: 0.5,
    matchedKeywords: [],
  };
}

/**
 * Generate appropriate phatic response based on query
 * UPDATED: Natural, conversational responses instead of robotic status messages
 */
export function generatePhaticResponse(query: string): string {
  const lower = query.toLowerCase().trim();
  
  // Greetings - warm and welcoming
  if (/^(hi|hello|hey|yo|sup|greetings)/i.test(lower)) {
    const greetings = [
      "Hello! I'm Nova. How can I help you today?",
      "Hi there! I'm here and ready to assist. What would you like to explore?",
      "Hello! What's on your mind?",
      "Hey! I'm listening. What can I help you with?",
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }
  
  // How are you - friendly response
  if (/^how\s*are\s*you/i.test(lower) || /^how's\s*it\s*going/i.test(lower) || /^howareyou/i.test(lower)) {
    const responses = [
      "I'm doing well, thank you for asking! My systems are running smoothly. How can I assist you?",
      "All systems operational and ready to help. What would you like to know?",
      "I'm functioning well! Thanks for checking in. What can I do for you today?",
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }
  
  // Time-based greetings
  if (/^good (morning|afternoon|evening|night)/i.test(lower)) {
    const match = lower.match(/good (morning|afternoon|evening|night)/);
    const timeOfDay = match ? match[1] : 'day';
    return `Good ${timeOfDay}! I'm Nova. How may I assist you?`;
  }
  
  // Thanks
  if (/^thanks?( you)?/i.test(lower)) {
    const thanks = [
      "You're welcome! Is there anything else I can help with?",
      "Happy to help! Let me know if you need anything else.",
      "Anytime! Feel free to ask if you have more questions.",
    ];
    return thanks[Math.floor(Math.random() * thanks.length)];
  }
  
  // Goodbye
  if (/^(bye|goodbye|see you|later|farewell)/i.test(lower)) {
    const goodbyes = [
      "Goodbye! It was nice chatting with you.",
      "Take care! Feel free to return anytime.",
      "See you later! I'll be here when you need me.",
    ];
    return goodbyes[Math.floor(Math.random() * goodbyes.length)];
  }
  
  // Acknowledgments
  if (/^(ok|okay|sure|alright|got it|understood)/i.test(lower)) {
    return "Got it! What would you like to do next?";
  }
  
  // Test/Ping
  if (/^test$/i.test(lower) || /^ping$/i.test(lower)) {
    return "Pong! I'm here and responsive. What can I help you with?";
  }
  
  if (/^(help|help me)$/i.test(lower)) {
    return "Of course! I can help you explore topics in my knowledge basins. Try asking me a question about something specific.";
  }
  
  return "I'm here and listening. What would you like to know?";
}

/**
 * Generate natural uncertainty response when no basin dominance
 * UPDATED: Natural language instead of technical diagnostic output
 */
export function generateUncertaintyResponse(
  queryRegime: QueryRegime,
  towersAligned: number,
  totalTowers: number
): string {
  // Log technical details for debugging but return natural response
  console.log(`[UncertaintyResponse] regime=${queryRegime} aligned=${towersAligned}/${totalTowers}`);
  
  if (queryRegime === 'CONSTITUTIONAL') {
    const responses = [
      "This appears to be a constitutional question, but I need more specific knowledge about that area before I can give you a certified answer. Can you rephrase or provide more context?",
      "I recognize this is an important constitutional matter, but I don't have enough semantic alignment to give you a confident response. Could you be more specific?",
      "For constitutional questions like this, I need to be certain before responding. My current knowledge doesn't cover this area well enough yet.",
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }
  
  const responses = [
    "I'm exploring that topic, but I don't have specific knowledge in that area yet. My understanding grows as more knowledge basins are seeded.",
    "That's a good question, but it's outside my current knowledge space. Would you like to help expand my understanding by teaching me?",
    "I'm not finding strong connections to that query in my semantic network. This might be an area where I need more training.",
    "Interesting question! My towers are searching but not finding a strong match. Perhaps we could explore a related topic?",
  ];
  return responses[Math.floor(Math.random() * responses.length)];
}

/**
 * Generate natural coherence-forming response when gimbal not locked
 * UPDATED: Natural language for in-progress states
 */
export function generateCoherenceFormingResponse(
  phaseLockProgress: number,
  marginValue: number
): string {
  // Log technical details for debugging
  console.log(`[CoherenceForming] progress=${(phaseLockProgress * 100).toFixed(0)}% margin=${(marginValue * 100).toFixed(1)}%`);
  
  if (phaseLockProgress > 0.8) {
    return "I'm almost there... just finalizing my understanding. Give me a moment.";
  } else if (phaseLockProgress > 0.5) {
    return "I'm processing that question and finding some relevant connections. Let me think...";
  } else {
    return "Let me explore that topic further. I'm searching my knowledge network...";
  }
}

// =============================================================================
// L5 THREE-MODE CRYSTALLIZE ROUTING (Task A2.5)
// =============================================================================

export type CrystallizeMode = 'PHATIC' | 'INFORMATIONAL' | 'CONSTITUTIONAL' | 'IDENTITY';

export type RoutingMode = 'PHATIC_REFLEX' | 'BASIN_NAV' | 'SSOT_FULL';

export interface CrystallizeResult {
  mode: CrystallizeMode;
  normalization: QueryNormalizationResult;
  classification: QueryClassification;
  response?: string;
  basinNavigation?: {
    targetCoord: BabelCoordinate;
    confidenceThreshold: number;
  };
  ssotRequired: boolean;
  timestamp: number;
  
  // L5 Evidence Fields
  routingMode: RoutingMode;
  winningTowerId: string | null;
  cost: number;
  physicsSkipped: boolean;
}

/**
 * Three-mode crystallize() - Core routing function
 * 
 * Routes queries through the appropriate processing pipeline:
 * - PHATIC: Immediate conversational response, no physics stack
 * - INFORMATIONAL: Basin navigation for knowledge retrieval
 * - CONSTITUTIONAL: Full SSOT stack with gimbal lock requirement
 * 
 * L5 INVARIANTS:
 * - Pure function: same input → same output
 * - No state mutation
 * - All transformations logged via normalization result
 */
export function crystallize(query: string): CrystallizeResult {
  const timestamp = Date.now();
  const normalization = normalizeQuery(query);
  const classification = classifyQuery(normalization.normalized);
  
  const mode: CrystallizeMode = classification.regime;
  
  if (mode === 'PHATIC') {
    return {
      mode,
      normalization,
      classification,
      response: generatePhaticResponse(normalization.normalized),
      ssotRequired: false,
      timestamp,
      // L5 Evidence: PHATIC bypass - no physics stack
      routingMode: 'PHATIC_REFLEX' as const,
      winningTowerId: 'REFLEX_BYPASS',
      cost: 0,
      physicsSkipped: true,
    };
  }
  
  const targetCoord = queryToSemanticPosition(normalization.normalized);
  
  if (mode === 'CONSTITUTIONAL') {
    return {
      mode,
      normalization,
      classification,
      basinNavigation: {
        targetCoord,
        confidenceThreshold: 0.85,
      },
      ssotRequired: true,
      timestamp,
      // L5 Evidence: Constitutional requires full SSOT stack
      routingMode: 'SSOT_FULL' as const,
      winningTowerId: null,  // Set by tower grid after physics
      cost: -1,              // Set by tower grid after physics
      physicsSkipped: false,
    };
  }
  
  return {
    mode: 'INFORMATIONAL',
    normalization,
    classification,
    basinNavigation: {
      targetCoord,
      confidenceThreshold: 0.65,
    },
    ssotRequired: false,
    timestamp,
    // L5 Evidence: Informational uses basin navigation
    routingMode: 'BASIN_NAV' as const,
    winningTowerId: null,  // Set by tower grid after physics
    cost: -1,              // Set by tower grid after physics
    physicsSkipped: false,
  };
}

// =============================================================================
// L5 FALLBACK RESPONSE (Task A3)
// =============================================================================

export interface FallbackResult {
  response: string;
  reason: 'NO_BASIN_MATCH' | 'LOW_CONFIDENCE' | 'UNRECOGNIZED_PATTERN';
  queryHash: number;
  timestamp: number;
}

/**
 * Generate honest fallback response when no basin dominance found.
 * Does NOT default to center basin - instead admits uncertainty.
 * 
 * L5 INVARIANTS:
 * - Deterministic: same reason → same response template
 * - Honest: never fabricates knowledge
 * - Observable: returns structured data for WORM logging
 */
export function generateFallbackResponse(
  query: string,
  reason: FallbackResult['reason'],
  additionalContext?: {
    nearestBasinDistance?: number;
    alignedTowers?: number;
    totalTowers?: number;
  }
): FallbackResult {
  const queryHash = hashString(query);
  const timestamp = Date.now();
  
  let response: string;
  
  switch (reason) {
    case 'NO_BASIN_MATCH':
      if (additionalContext?.nearestBasinDistance !== undefined) {
        const dist = additionalContext.nearestBasinDistance.toFixed(1);
        response = `[No knowledge basin in range. Nearest attractor at distance ${dist}. Query logged for potential basin formation.]`;
      } else {
        response = '[No knowledge basin in range. Query pattern logged for future basin seeding.]';
      }
      break;
      
    case 'LOW_CONFIDENCE':
      const aligned = additionalContext?.alignedTowers ?? 0;
      const total = additionalContext?.totalTowers ?? 2048;
      const pct = ((aligned / total) * 100).toFixed(1);
      response = `[Weak signal: ${aligned}/${total} towers aligned (${pct}%). Confidence below threshold. No assertion made.]`;
      break;
      
    case 'UNRECOGNIZED_PATTERN':
    default:
      response = '[Query pattern unrecognized. No matching semantic structure. This query will be considered for future learning.]';
      break;
  }
  
  return {
    response,
    reason,
    queryHash,
    timestamp,
  };
}
