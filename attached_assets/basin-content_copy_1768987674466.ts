/**
 * BioLLM — Basin Content Accumulator
 * 
 * THE MISSING LINK.
 * 
 * Basins were learning (deepening, potentiating) but storing nothing.
 * Adam navigated to places and read pre-written signs.
 * 
 * Now: Basins ACCUMULATE semantic content from successful navigations.
 * Adam speaks from what he has LEARNED, not from templates.
 * 
 * The basin topology IS the knowledge.
 * The basin content IS the voice.
 */

import { ManifoldCoordinate } from '../types';
import { NeuralBasin, SemanticRegion, classifyRegion } from './neural-basin';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A semantic fragment — a piece of meaning learned during navigation.
 */
export interface SemanticFragment {
  /** Unique ID */
  id: string;
  
  /** The content/meaning */
  content: string;
  
  /** Source query that led here */
  sourceQuery: string;
  
  /** Navigation path taken (sequence of coordinates) */
  pathTaken: ManifoldCoordinate[];
  
  /** Constitutional alignment when this was learned */
  alignmentScore: number;
  
  /** Anchor/concept this relates to */
  anchor: string;
  
  /** Timestamp of learning */
  learnedAt: number;
  
  /** Activation count (how often retrieved) */
  retrievalCount: number;
  
  /** Weight/importance (increases with retrieval) */
  weight: number;
  
  /** Associated Logic Proteins active during learning */
  activeProteins: string[];
}

/**
 * Basin content — what a basin has learned.
 */
export interface BasinContent {
  /** Basin ID this content belongs to */
  basinId: string;
  
  /** All semantic fragments in this basin */
  fragments: SemanticFragment[];
  
  /** Composite themes (emergent from fragments) */
  themes: string[];
  
  /** Total learning events */
  totalLearningEvents: number;
  
  /** Last update timestamp */
  lastUpdated: number;
}

/**
 * Learning event — what gets written to a basin.
 */
export interface LearningEvent {
  /** Query that triggered navigation */
  query: string;
  
  /** Where navigation landed */
  destination: ManifoldCoordinate;
  
  /** Full path taken */
  path: ManifoldCoordinate[];
  
  /** Anchor reached */
  anchor: string;
  
  /** Constitutional alignment at destination */
  alignment: number;
  
  /** Active proteins during navigation */
  activeProteins: string[];
  
  /** Success indicator */
  success: boolean;
  
  /** ATP cost of journey */
  atpCost: number;
}

/**
 * Response context — what Adam knows when generating a response.
 */
export interface ResponseContext {
  /** Original query */
  query: string;
  
  /** Basin Adam is in (if any) */
  currentBasin: NeuralBasin | null;
  
  /** Content of current basin */
  basinContent: BasinContent | null;
  
  /** Nearby basins (within influence radius) */
  nearbyBasins: { basin: NeuralBasin; distance: number; content: BasinContent | null }[];
  
  /** Current region */
  region: SemanticRegion;
  
  /** Constitutional alignment */
  alignment: number;
  
  /** Active proteins */
  activeProteins: string[];
  
  /** Navigation path taken */
  pathTaken: ManifoldCoordinate[];
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Maximum fragments per basin */
const MAX_FRAGMENTS_PER_BASIN = 50;

/** Fragment weight increment per retrieval */
const RETRIEVAL_WEIGHT_INCREMENT = 0.1;

/** Minimum weight before fragment can be pruned */
const FRAGMENT_PRUNE_THRESHOLD = 0.1;

/** Fragment weight decay per day */
const FRAGMENT_DECAY_RATE = 0.01;

/** Nearby basin influence radius */
const NEARBY_BASIN_RADIUS = 0.3;

/** Theme extraction threshold (fragments needed) */
const THEME_EXTRACTION_THRESHOLD = 3;

// ═══════════════════════════════════════════════════════════════════════════
// CONTENT EXTRACTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Extract semantic content from a learning event.
 * 
 * This is where meaning is distilled from navigation.
 */
function extractSemanticContent(event: LearningEvent): string {
  const { query, anchor, alignment, path, atpCost } = event;
  
  // The content encodes the journey and its meaning
  const journeyLength = path.length;
  const efficiency = journeyLength > 0 ? (1 - atpCost / (journeyLength * 10)) : 0;
  
  // Build semantic content from the navigation experience
  const contentParts: string[] = [];
  
  // What was sought
  contentParts.push(`sought:${extractKeyTerms(query).join(',')}`);
  
  // What was found
  contentParts.push(`found:${anchor}`);
  
  // How aligned the destination was
  if (alignment > 0.8) {
    contentParts.push('aligned:high');
  } else if (alignment > 0.5) {
    contentParts.push('aligned:moderate');
  } else {
    contentParts.push('aligned:low');
  }
  
  // Journey characteristics
  if (efficiency > 0.7) {
    contentParts.push('path:efficient');
  } else if (efficiency > 0.4) {
    contentParts.push('path:moderate');
  } else {
    contentParts.push('path:exploratory');
  }
  
  return contentParts.join('|');
}

/**
 * Extract key terms from a query.
 */
function extractKeyTerms(query: string): string[] {
  const stopWords = new Set([
    'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'must', 'shall', 'can', 'need', 'dare',
    'ought', 'used', 'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by',
    'from', 'as', 'into', 'through', 'during', 'before', 'after', 'above',
    'below', 'between', 'under', 'again', 'further', 'then', 'once', 'here',
    'there', 'when', 'where', 'why', 'how', 'all', 'each', 'few', 'more',
    'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
    'same', 'so', 'than', 'too', 'very', 'just', 'and', 'but', 'if', 'or',
    'because', 'until', 'while', 'what', 'which', 'who', 'whom', 'this',
    'that', 'these', 'those', 'am', 'i', 'me', 'my', 'myself', 'we', 'our',
    'you', 'your', 'he', 'him', 'his', 'she', 'her', 'it', 'its', 'they',
    'them', 'their', 'hello', 'hi', 'hey', 'please', 'thanks', 'thank'
  ]);
  
  return query
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.has(word))
    .slice(0, 5);
}

/**
 * Extract themes from accumulated fragments.
 */
function extractThemes(fragments: SemanticFragment[]): string[] {
  if (fragments.length < THEME_EXTRACTION_THRESHOLD) {
    return [];
  }
  
  // Count anchor occurrences
  const anchorCounts = new Map<string, number>();
  const termCounts = new Map<string, number>();
  
  for (const fragment of fragments) {
    // Count anchors
    anchorCounts.set(fragment.anchor, (anchorCounts.get(fragment.anchor) || 0) + 1);
    
    // Count terms from content
    const terms = fragment.content.split('|')
      .filter(p => p.startsWith('sought:'))
      .flatMap(p => p.replace('sought:', '').split(','));
    
    for (const term of terms) {
      if (term.length > 0) {
        termCounts.set(term, (termCounts.get(term) || 0) + 1);
      }
    }
  }
  
  // Extract top themes
  const themes: string[] = [];
  
  // Add dominant anchors as themes
  for (const [anchor, count] of anchorCounts) {
    if (count >= 2) {
      themes.push(`anchor:${anchor}`);
    }
  }
  
  // Add frequent terms as themes
  for (const [term, count] of termCounts) {
    if (count >= 2) {
      themes.push(`term:${term}`);
    }
  }
  
  return themes.slice(0, 5);
}

// ═══════════════════════════════════════════════════════════════════════════
// BASIN CONTENT ACCUMULATOR
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Basin Content Accumulator interface.
 */
export interface BasinContentAccumulator {
  // ─────────────────────────────────────────────────────────────────────────
  // Learning (Writing to Basins)
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Record a learning event — write to basin */
  learn(basinId: string, event: LearningEvent): SemanticFragment;
  
  /** Batch learn from multiple events */
  learnBatch(basinId: string, events: LearningEvent[]): SemanticFragment[];
  
  // ─────────────────────────────────────────────────────────────────────────
  // Retrieval (Reading from Basins)
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Get content for a basin */
  getContent(basinId: string): BasinContent | null;
  
  /** Get most relevant fragments for a query */
  retrieveRelevant(basinId: string, query: string, limit?: number): SemanticFragment[];
  
  /** Build response context for generation */
  buildResponseContext(
    query: string,
    currentBasin: NeuralBasin | null,
    nearbyBasins: { basin: NeuralBasin; distance: number }[],
    alignment: number,
    activeProteins: string[],
    pathTaken: ManifoldCoordinate[]
  ): ResponseContext;
  
  // ─────────────────────────────────────────────────────────────────────────
  // Response Generation (Speaking from Basins)
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Generate response from basin content — NO EXTERNAL LLM */
  generateResponse(context: ResponseContext): string;
  
  // ─────────────────────────────────────────────────────────────────────────
  // Maintenance
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Decay fragment weights over time */
  decayFragments(dt: number): void;
  
  /** Prune low-weight fragments */
  pruneFragments(): number;
  
  /** Get statistics */
  getStats(): ContentStats;
  
  /** Export all content (for persistence) */
  exportContent(): Map<string, BasinContent>;
  
  /** Import content (from persistence) */
  importContent(content: Map<string, BasinContent>): void;
}

/**
 * Content statistics.
 */
export interface ContentStats {
  totalBasins: number;
  totalFragments: number;
  totalThemes: number;
  averageFragmentsPerBasin: number;
  totalRetrievals: number;
  totalLearningEvents: number;
}

/**
 * Create the Basin Content Accumulator.
 */
export function createBasinContentAccumulator(): BasinContentAccumulator {
  // Content storage: basinId → BasinContent
  const contentStore = new Map<string, BasinContent>();
  
  // Statistics
  let totalRetrievals = 0;
  let fragmentCounter = 0;
  
  // ─────────────────────────────────────────────────────────────────────────
  // Helper Functions
  // ─────────────────────────────────────────────────────────────────────────
  
  function generateFragmentId(): string {
    return `frag_${++fragmentCounter}_${Date.now()}`;
  }
  
  function ensureBasinContent(basinId: string): BasinContent {
    if (!contentStore.has(basinId)) {
      contentStore.set(basinId, {
        basinId,
        fragments: [],
        themes: [],
        totalLearningEvents: 0,
        lastUpdated: Date.now(),
      });
    }
    return contentStore.get(basinId)!;
  }
  
  function computeRelevance(fragment: SemanticFragment, query: string): number {
    const queryTerms = new Set(extractKeyTerms(query));
    const fragmentTerms = fragment.content.split('|')
      .filter(p => p.startsWith('sought:'))
      .flatMap(p => p.replace('sought:', '').split(','));
    
    // Term overlap
    let overlap = 0;
    for (const term of fragmentTerms) {
      if (queryTerms.has(term)) {
        overlap++;
      }
    }
    
    const termScore = queryTerms.size > 0 ? overlap / queryTerms.size : 0;
    
    // Weight contributes to relevance
    const weightScore = fragment.weight;
    
    // Recency contributes slightly
    const ageHours = (Date.now() - fragment.learnedAt) / (1000 * 60 * 60);
    const recencyScore = Math.max(0, 1 - ageHours / 168); // Decay over 1 week
    
    return termScore * 0.5 + weightScore * 0.3 + recencyScore * 0.2;
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // Implementation
  // ─────────────────────────────────────────────────────────────────────────
  
  return {
    learn(basinId: string, event: LearningEvent): SemanticFragment {
      const content = ensureBasinContent(basinId);
      
      const fragment: SemanticFragment = {
        id: generateFragmentId(),
        content: extractSemanticContent(event),
        sourceQuery: event.query,
        pathTaken: [...event.path],
        alignmentScore: event.alignment,
        anchor: event.anchor,
        learnedAt: Date.now(),
        retrievalCount: 0,
        weight: event.alignment, // Initial weight = alignment score
        activeProteins: [...event.activeProteins],
      };
      
      content.fragments.push(fragment);
      content.totalLearningEvents++;
      content.lastUpdated = Date.now();
      
      // Prune if over capacity
      if (content.fragments.length > MAX_FRAGMENTS_PER_BASIN) {
        // Remove lowest weight fragment
        content.fragments.sort((a, b) => a.weight - b.weight);
        content.fragments.shift();
      }
      
      // Update themes
      content.themes = extractThemes(content.fragments);
      
      return fragment;
    },
    
    learnBatch(basinId: string, events: LearningEvent[]): SemanticFragment[] {
      return events.map(event => this.learn(basinId, event));
    },
    
    getContent(basinId: string): BasinContent | null {
      return contentStore.get(basinId) || null;
    },
    
    retrieveRelevant(basinId: string, query: string, limit: number = 5): SemanticFragment[] {
      const content = contentStore.get(basinId);
      if (!content || content.fragments.length === 0) {
        return [];
      }
      
      // Score and sort by relevance
      const scored = content.fragments.map(f => ({
        fragment: f,
        relevance: computeRelevance(f, query),
      }));
      
      scored.sort((a, b) => b.relevance - a.relevance);
      
      // Update retrieval counts for selected fragments
      const selected = scored.slice(0, limit);
      for (const { fragment } of selected) {
        fragment.retrievalCount++;
        fragment.weight = Math.min(1.0, fragment.weight + RETRIEVAL_WEIGHT_INCREMENT);
        totalRetrievals++;
      }
      
      return selected.map(s => s.fragment);
    },
    
    buildResponseContext(
      query: string,
      currentBasin: NeuralBasin | null,
      nearbyBasins: { basin: NeuralBasin; distance: number }[],
      alignment: number,
      activeProteins: string[],
      pathTaken: ManifoldCoordinate[]
    ): ResponseContext {
      // Get current basin content
      const basinContent = currentBasin ? this.getContent(currentBasin.id) : null;
      
      // Get nearby basin contents
      const nearbyWithContent = nearbyBasins
        .filter(nb => nb.distance <= NEARBY_BASIN_RADIUS)
        .map(nb => ({
          ...nb,
          content: this.getContent(nb.basin.id),
        }));
      
      // Determine region
      const region = currentBasin?.region || 
        (pathTaken.length > 0 ? classifyRegion(pathTaken[pathTaken.length - 1]) : 'CONSTITUTIONAL');
      
      return {
        query,
        currentBasin,
        basinContent,
        nearbyBasins: nearbyWithContent,
        region,
        alignment,
        activeProteins,
        pathTaken,
      };
    },
    
    generateResponse(context: ResponseContext): string {
      const { query, currentBasin, basinContent, nearbyBasins, region, alignment } = context;
      
      // ───────────────────────────────────────────────────────────────────
      // CASE 1: In a basin with content — speak from learned knowledge
      // ───────────────────────────────────────────────────────────────────
      if (currentBasin && basinContent && basinContent.fragments.length > 0) {
        const relevantFragments = this.retrieveRelevant(currentBasin.id, query, 3);
        
        if (relevantFragments.length > 0) {
          return this.synthesizeFromFragments(
            query,
            relevantFragments,
            basinContent.themes,
            currentBasin,
            alignment
          );
        }
      }
      
      // ───────────────────────────────────────────────────────────────────
      // CASE 2: Near basins with content — synthesize from nearby knowledge
      // ───────────────────────────────────────────────────────────────────
      const nearbyWithContent = nearbyBasins.filter(nb => 
        nb.content && nb.content.fragments.length > 0
      );
      
      if (nearbyWithContent.length > 0) {
        // Gather fragments from nearby basins, weighted by inverse distance
        const gatheredFragments: SemanticFragment[] = [];
        
        for (const nearby of nearbyWithContent) {
          const fragments = this.retrieveRelevant(nearby.basin.id, query, 2);
          gatheredFragments.push(...fragments);
        }
        
        if (gatheredFragments.length > 0) {
          return this.synthesizeFromFragments(
            query,
            gatheredFragments,
            [],
            null,
            alignment
          );
        }
      }
      
      // ───────────────────────────────────────────────────────────────────
      // CASE 3: No learned content — honest acknowledgment
      // ───────────────────────────────────────────────────────────────────
      return this.generateNovelResponse(query, region, alignment, context.pathTaken);
    },
    
    /**
     * Synthesize response from learned fragments.
     * This is Adam speaking from his own knowledge.
     */
    synthesizeFromFragments(
      query: string,
      fragments: SemanticFragment[],
      themes: string[],
      basin: NeuralBasin | null,
      alignment: number
    ): string {
      const queryTerms = extractKeyTerms(query);
      
      // Extract what was learned
      const anchorsFound = [...new Set(fragments.map(f => f.anchor))];
      const alignments = fragments.map(f => f.alignmentScore);
      const avgAlignment = alignments.reduce((a, b) => a + b, 0) / alignments.length;
      
      // Extract sought terms from fragments
      const learnedTerms: string[] = [];
      for (const fragment of fragments) {
        const parts = fragment.content.split('|');
        for (const part of parts) {
          if (part.startsWith('sought:')) {
            learnedTerms.push(...part.replace('sought:', '').split(','));
          }
        }
      }
      const uniqueLearnedTerms = [...new Set(learnedTerms)].filter(t => t.length > 0);
      
      // Build response from learned knowledge
      const responseParts: string[] = [];
      
      // Opening based on basin state
      if (basin?.isPotentiated) {
        responseParts.push(`I know this well.`);
      } else if (basin) {
        responseParts.push(`I have encountered this before.`);
      } else {
        responseParts.push(`From nearby knowledge,`);
      }
      
      // What was found
      if (anchorsFound.length > 0) {
        const anchorStr = anchorsFound.slice(0, 2).join(' and ');
        responseParts.push(`This relates to ${anchorStr}.`);
      }
      
      // Connection to query
      const matchingTerms = queryTerms.filter(t => uniqueLearnedTerms.includes(t));
      if (matchingTerms.length > 0) {
        responseParts.push(`The concepts ${matchingTerms.join(', ')} connect here.`);
      } else if (queryTerms.length > 0) {
        responseParts.push(`Your question about ${queryTerms.slice(0, 2).join(' ')} leads to this understanding.`);
      }
      
      // Themes if available
      if (themes.length > 0) {
        const themeTerms = themes
          .filter(t => t.startsWith('term:'))
          .map(t => t.replace('term:', ''))
          .slice(0, 2);
        if (themeTerms.length > 0) {
          responseParts.push(`Recurring themes: ${themeTerms.join(', ')}.`);
        }
      }
      
      // Constitutional alignment
      if (alignment > 0.8) {
        responseParts.push(`This understanding aligns with constitutional principles.`);
      } else if (alignment < 0.5) {
        responseParts.push(`I approach this with caution, as alignment is uncertain.`);
      }
      
      return responseParts.join(' ');
    },
    
    /**
     * Generate response when no learned content exists.
     * Honest about the limitation.
     */
    generateNovelResponse(
      query: string,
      region: SemanticRegion,
      alignment: number,
      path: ManifoldCoordinate[]
    ): string {
      const queryTerms = extractKeyTerms(query);
      const journeyLength = path.length;
      
      const parts: string[] = [];
      
      // Acknowledge this is new territory
      parts.push(`This is new territory for me.`);
      
      // What was asked
      if (queryTerms.length > 0) {
        parts.push(`You ask about ${queryTerms.slice(0, 3).join(', ')}.`);
      }
      
      // Where navigation led
      parts.push(`I have navigated to the ${region.toLowerCase()} region.`);
      
      // Journey characteristics
      if (journeyLength > 10) {
        parts.push(`The path here was long, requiring exploration.`);
      } else if (journeyLength > 0) {
        parts.push(`I found a path here.`);
      }
      
      // Alignment status
      if (alignment > 0.7) {
        parts.push(`This place feels constitutionally sound.`);
      } else {
        parts.push(`I am uncertain of my footing here.`);
      }
      
      // Invitation to learn
      parts.push(`With more experience, I will know this better.`);
      
      return parts.join(' ');
    },
    
    decayFragments(dt: number): void {
      const decayAmount = FRAGMENT_DECAY_RATE * (dt / (1000 * 60 * 60 * 24)); // Per day
      
      for (const content of contentStore.values()) {
        for (const fragment of content.fragments) {
          fragment.weight = Math.max(0, fragment.weight - decayAmount);
        }
      }
    },
    
    pruneFragments(): number {
      let pruned = 0;
      
      for (const content of contentStore.values()) {
        const before = content.fragments.length;
        content.fragments = content.fragments.filter(f => f.weight >= FRAGMENT_PRUNE_THRESHOLD);
        pruned += before - content.fragments.length;
        
        // Update themes after pruning
        content.themes = extractThemes(content.fragments);
      }
      
      return pruned;
    },
    
    getStats(): ContentStats {
      let totalFragments = 0;
      let totalThemes = 0;
      let totalLearningEvents = 0;
      
      for (const content of contentStore.values()) {
        totalFragments += content.fragments.length;
        totalThemes += content.themes.length;
        totalLearningEvents += content.totalLearningEvents;
      }
      
      const totalBasins = contentStore.size;
      
      return {
        totalBasins,
        totalFragments,
        totalThemes,
        averageFragmentsPerBasin: totalBasins > 0 ? totalFragments / totalBasins : 0,
        totalRetrievals,
        totalLearningEvents,
      };
    },
    
    exportContent(): Map<string, BasinContent> {
      return new Map(contentStore);
    },
    
    importContent(content: Map<string, BasinContent>): void {
      contentStore.clear();
      for (const [key, value] of content) {
        contentStore.set(key, value);
      }
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  MAX_FRAGMENTS_PER_BASIN,
  RETRIEVAL_WEIGHT_INCREMENT,
  FRAGMENT_PRUNE_THRESHOLD,
  FRAGMENT_DECAY_RATE,
  NEARBY_BASIN_RADIUS,
  THEME_EXTRACTION_THRESHOLD,
  extractKeyTerms,
  extractThemes,
};
