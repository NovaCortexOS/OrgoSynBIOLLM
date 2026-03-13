/**
 * QUERY CLASSIFIER
 * 
 * Classifies incoming queries to determine:
 * 1. What type of query this is (factual, definitional, etc.)
 * 2. Whether it should trigger a web search
 * 3. What entity is being asked about
 * 
 * This is the first line of defense against hallucination.
 */

import type { QueryType, ClassifiedQuery } from './search-provider';

// ============================================================================
// PATTERN DEFINITIONS
// ============================================================================

const FACTUAL_PATTERNS: Array<{ pattern: RegExp; entityGroup: number }> = [
  // "where is X" / "where are X"
  { pattern: /^where\s+(is|are)\s+(.+)/i, entityGroup: 2 },
  // "what is X" / "what are X"  
  { pattern: /^what\s+(is|are)\s+(a|an|the\s+)?(.+)/i, entityGroup: 3 },
  // "who is X" / "who was X"
  { pattern: /^who\s+(is|was|were)\s+(.+)/i, entityGroup: 2 },
  // "which X is Y"
  { pattern: /^which\s+(.+)\s+(is|are|was|were)\s+(.+)/i, entityGroup: 1 },
  // Geographic: "capital of X", "population of X"
  { pattern: /^(capital|population|location|area|size)\s+(of|for)\s+(.+)/i, entityGroup: 3 },
  // People: "founder of X", "CEO of X"
  { pattern: /^(founder|ceo|president|leader|author|creator)\s+(of|for)\s+(.+)/i, entityGroup: 3 },
];

const DEFINITIONAL_PATTERNS: Array<{ pattern: RegExp; entityGroup: number }> = [
  // "define X"
  { pattern: /^define\s+(.+)/i, entityGroup: 1 },
  // "what does X mean"
  { pattern: /^what\s+does\s+(.+)\s+mean/i, entityGroup: 1 },
  // "meaning of X"
  { pattern: /^(meaning|definition)\s+(of|for)\s+(.+)/i, entityGroup: 3 },
];

const TEMPORAL_PATTERNS: Array<{ pattern: RegExp; entityGroup: number }> = [
  // "when did X happen"
  { pattern: /^when\s+(did|was|is|will)\s+(.+)/i, entityGroup: 2 },
  // "current X" / "latest X"
  { pattern: /^(current|latest|today|now|recent)\s+(.+)/i, entityGroup: 2 },
  // "X in 2024" style year queries
  { pattern: /^(.+)\s+in\s+(\d{4})$/i, entityGroup: 1 },
];

const PROCEDURAL_PATTERNS: Array<{ pattern: RegExp; entityGroup: number }> = [
  // "how to X"
  { pattern: /^how\s+to\s+(.+)/i, entityGroup: 1 },
  // "how do I X"
  { pattern: /^how\s+(do|can|should)\s+(i|you|we)\s+(.+)/i, entityGroup: 3 },
  // "steps to X"
  { pattern: /^(steps|guide|tutorial)\s+(to|for)\s+(.+)/i, entityGroup: 3 },
];

const OPINION_PATTERNS: Array<{ pattern: RegExp; entityGroup: number }> = [
  // "best X"
  { pattern: /^(best|top|greatest|worst)\s+(.+)/i, entityGroup: 2 },
  // "should I X"
  { pattern: /^should\s+(i|we|you)\s+(.+)/i, entityGroup: 2 },
  // "is X good/bad"
  { pattern: /^is\s+(.+)\s+(good|bad|worth|better|worse)/i, entityGroup: 1 },
];

const PERSONAL_PATTERNS: Array<{ pattern: RegExp }> = [
  // "what do you think"
  { pattern: /^what\s+(do|would)\s+you\s+think/i },
  // "how are you"
  { pattern: /^how\s+are\s+you/i },
  // "tell me about yourself"
  { pattern: /^tell\s+me\s+about\s+(yourself|you)/i },
  // "your opinion"
  { pattern: /^(your|what's\s+your)\s+(opinion|view|thought)/i },
];

// ============================================================================
// QUERY NORMALIZATION
// ============================================================================

/**
 * Normalize a raw query string for better matching
 */
export function normalizeQuery(raw: string): string {
  let query = raw.trim();
  
  // 1. Handle concatenated "whereisX" "whatisX" patterns
  query = query.replace(/^(where|what|who|when|how|why)(is|are|was|were|do|does|did)/i, '$1 $2 ');
  
  // 2. Handle "whatis" without space
  query = query.replace(/^whatis\s*/i, 'what is ');
  
  // 3. Remove excessive punctuation at end
  query = query.replace(/[?!.]+$/, '');
  
  // 4. Normalize internal whitespace
  query = query.replace(/\s+/g, ' ').trim();
  
  // 5. Don't auto-capitalize (preserve original case for proper nouns)
  
  return query;
}

// ============================================================================
// CLASSIFICATION
// ============================================================================

/**
 * Classify a query to determine type and whether to search web
 */
export function classifyQuery(rawQuery: string): ClassifiedQuery {
  const normalized = normalizeQuery(rawQuery);
  const lower = normalized.toLowerCase();

  // Check personal patterns first (never search web for these)
  for (const { pattern } of PERSONAL_PATTERNS) {
    if (pattern.test(lower)) {
      return {
        type: 'PERSONAL',
        confidence: 0.95,
        shouldSearchWeb: false,
        normalizedQuery: normalized,
      };
    }
  }

  // Check factual patterns (high priority for web search)
  for (const { pattern, entityGroup } of FACTUAL_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      const entity = match[entityGroup]?.trim().replace(/\?+$/, '');
      return {
        type: 'FACTUAL',
        confidence: 0.9,
        shouldSearchWeb: true,
        extractedEntity: entity,
        normalizedQuery: normalized,
      };
    }
  }

  // Check definitional patterns
  for (const { pattern, entityGroup } of DEFINITIONAL_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      const entity = match[entityGroup]?.trim().replace(/\?+$/, '');
      return {
        type: 'DEFINITIONAL',
        confidence: 0.9,
        shouldSearchWeb: true,
        extractedEntity: entity,
        normalizedQuery: normalized,
      };
    }
  }

  // Check temporal patterns
  for (const { pattern, entityGroup } of TEMPORAL_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      const entity = match[entityGroup]?.trim().replace(/\?+$/, '');
      return {
        type: 'TEMPORAL',
        confidence: 0.85,
        shouldSearchWeb: true,
        extractedEntity: entity,
        normalizedQuery: normalized,
      };
    }
  }

  // Check procedural patterns
  for (const { pattern, entityGroup } of PROCEDURAL_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      const entity = match[entityGroup]?.trim().replace(/\?+$/, '');
      return {
        type: 'PROCEDURAL',
        confidence: 0.8,
        shouldSearchWeb: true,
        extractedEntity: entity,
        normalizedQuery: normalized,
      };
    }
  }

  // Check opinion patterns (might search but mark as opinion)
  for (const { pattern, entityGroup } of OPINION_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      const entity = match[entityGroup]?.trim().replace(/\?+$/, '');
      return {
        type: 'OPINION',
        confidence: 0.7,
        shouldSearchWeb: false, // Don't auto-search for opinions
        extractedEntity: entity,
        normalizedQuery: normalized,
      };
    }
  }

  // Default: unknown - might be a short entity query like "California"
  // For short queries (1-3 words), assume factual and search
  const wordCount = normalized.split(/\s+/).length;
  if (wordCount <= 3 && normalized.length > 2) {
    return {
      type: 'FACTUAL',
      confidence: 0.6,
      shouldSearchWeb: true,
      extractedEntity: normalized,
      normalizedQuery: normalized,
    };
  }

  return {
    type: 'UNKNOWN',
    confidence: 0.5,
    shouldSearchWeb: false,
    normalizedQuery: normalized,
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export { normalizeQuery as normalize };
export default classifyQuery;
