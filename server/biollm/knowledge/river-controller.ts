/**
 * L5 WIKIPEDIA RIVER - Controller
 * 
 * State management, two-phase commit, idempotency, no-center-fallback guard.
 * This is the brain of the river.
 */

import { createHash } from 'crypto';
import {
  RiverState,
  RiverConfig,
  WikiArticle,
  RiverBasin,
  BasinProvenance,
  DEFAULT_RIVER_CONFIG,
  RIVER_CONSTANTS,
} from './river-types';
import {
  loadRiverState,
  saveRiverState,
  updateCursor,
  updateStats,
  setRiverStatus,
  setRiverError,
  setBackoff,
  clearBackoff,
} from './river-persistence';
import { streamCategories } from './wikipedia-category-stream';
import { getSeededBasins, SeededBasin, saveSeededBasins } from './seed-knowledge';
import { getLearningLoop } from '../learning/learning-loop';

const CATEGORY_CENTERS: Record<string, { u: number; v: number; w: number }> = {
  // Original categories
  Philosophy: { u: 40, v: 200, w: 220 },
  Science: { u: 200, v: 220, w: 150 },
  Knowledge: { u: 74, v: 92, w: 125 },
  Concepts: { u: 100, v: 150, w: 180 },
  Psychology: { u: 80, v: 60, w: 180 },
  History: { u: 160, v: 100, w: 120 },
  Mathematics: { u: 218, v: 200, w: 91 },
  Biology: { u: 200, v: 180, w: 140 },
  // Extended categories for continuous knowledge streaming
  Technology: { u: 180, v: 160, w: 100 },
  Spaceflight: { u: 220, v: 180, w: 200 },
  Rocketry: { u: 210, v: 190, w: 210 },
  'Aerospace engineering': { u: 200, v: 170, w: 190 },
  Physics: { u: 190, v: 210, w: 170 },
  Engineering: { u: 170, v: 150, w: 110 },
  'Computer science': { u: 160, v: 140, w: 90 },
  Chemistry: { u: 210, v: 200, w: 160 },
  Medicine: { u: 180, v: 170, w: 130 },
  Economics: { u: 150, v: 120, w: 100 },
  Politics: { u: 130, v: 100, w: 80 },
  Geography: { u: 140, v: 130, w: 110 },
  Astronomy: { u: 230, v: 200, w: 220 },
  Arts: { u: 60, v: 180, w: 200 },
  Music: { u: 70, v: 170, w: 190 },
  Literature: { u: 50, v: 190, w: 210 },
  Religion: { u: 80, v: 210, w: 230 },
  Sports: { u: 120, v: 80, w: 60 },
  Language: { u: 90, v: 160, w: 170 },
  Sociology: { u: 100, v: 110, w: 150 },
};

const DEFAULT_CENTER = { u: 128, v: 128, w: 128 };

// Stop words to filter out during keyword extraction
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'must', 'shall', 'can', 'and', 'or', 'but', 'if', 'then',
  'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'from', 'up', 'about',
  'into', 'over', 'after', 'as', 'such', 'this', 'that', 'these', 'those',
  'it', 'its', 'they', 'their', 'them', 'we', 'our', 'us', 'you', 'your',
  'he', 'she', 'his', 'her', 'who', 'which', 'what', 'when', 'where', 'why',
  'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other',
  'some', 'no', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
  'just', 'also', 'now', 'here', 'there', 'many', 'any', 'much', 'well',
  'one', 'two', 'first', 'new', 'used', 'use', 'using', 'often', 'include',
  'includes', 'including', 'within', 'however', 'since', 'while', 'although',
  'between', 'during', 'before', 'through', 'refers', 'refer', 'known', 'called',
]);

/**
 * AUTONOMOUS KEYWORD EXTRACTION
 * Extracts significant terms from text for basin routing.
 * The system learns its own keywords from content - no hardcoding required.
 */
function extractKeywords(text: string, title: string, maxKeywords: number = 20): string[] {
  // Always include title words (most important)
  const titleWords = title.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
  
  // Extract content words
  const contentWords = text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 4 && !STOP_WORDS.has(w));
  
  // Count word frequencies
  const wordCounts = new Map<string, number>();
  
  // Title words get extra weight
  for (const word of titleWords) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 5);
  }
  
  // Content words
  for (const word of contentWords) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
  }
  
  // Sort by frequency and take top N
  const sorted = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxKeywords)
    .map(([word]) => word);
  
  return sorted;
}

function hashToOffset(str: string, salt: string = ''): number {
  const hash = createHash('sha256').update(str + salt).digest();
  const value = hash.readUInt16BE(0);
  return (value % (RIVER_CONSTANTS.SPREAD_MAX * 2 + 1)) - RIVER_CONSTANTS.SPREAD_MAX;
}

function mapArticleToCoordinate(
  article: WikiArticle
): { u: number; v: number; w: number } | null {
  const center = CATEGORY_CENTERS[article.category];
  
  if (!center) {
    console.error(`[River] NO CENTER FOR CATEGORY: ${article.category} - REFUSING TO MAP TO DEFAULT`);
    return null;
  }
  
  const titleHash = article.title + ':' + article.revisionId;
  
  const u = Math.max(0, Math.min(255, center.u + hashToOffset(titleHash, 'u')));
  const v = Math.max(0, Math.min(255, center.v + hashToOffset(titleHash, 'v')));
  const w = Math.max(0, Math.min(255, center.w + hashToOffset(titleHash, 'w')));
  
  return { u, v, w };
}

function createBasinId(article: WikiArticle): string {
  const hash = createHash('sha256')
    .update(article.title + ':' + article.revisionId)
    .digest('hex')
    .slice(0, 8);
  return `river_${article.title.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 30)}_${hash}`;
}

class RiverController {
  private state: RiverState;
  private stream: AsyncGenerator<{ article: WikiArticle; categoryIndex: number; continueToken: string | null }> | null = null;
  private processedIds: Set<string> = new Set();
  private isProcessing: boolean = false;
  
  constructor() {
    this.state = loadRiverState();
    
    if (this.state.status === 'running') {
      console.log(`[River] AUTO-RESUME: Found running state, will resume from ${this.state.cursor.lastTitle || 'beginning'}`);
      this.initializeStream();
    }
  }
  
  private initializeStream(): void {
    const { config, cursor } = this.state;
    
    this.stream = streamCategories(
      config.categories,
      cursor.currentCategoryIndex,
      cursor.continueToken,
      config.minDelayMs
    );
  }
  
  isRunning(): boolean {
    return this.state.status === 'running';
  }
  
  isPaused(): boolean {
    return this.state.status === 'paused';
  }
  
  isInBackoff(): boolean {
    return this.state.backoffUntilMs !== null && Date.now() < this.state.backoffUntilMs;
  }
  
  getState(): RiverState {
    return { ...this.state };
  }
  
  getProgress(): { percent: number; eta: string } {
    const { cursor, stats, config } = this.state;
    const totalCategories = config.categories.length;
    const currentCat = cursor.currentCategoryIndex;
    
    const roughPercent = (currentCat / totalCategories) * 100 + 
      (cursor.itemsProcessed / (cursor.itemsProcessed + 100)) * (100 / totalCategories);
    
    const elapsedMs = Date.now() - stats.startTime;
    const rate = stats.totalBasinsCreated / (elapsedMs / 1000);
    
    const estimatedRemaining = (100 - roughPercent) / roughPercent * elapsedMs;
    const etaMinutes = Math.round(estimatedRemaining / 60000);
    
    return {
      percent: Math.min(99.9, roughPercent),
      eta: etaMinutes > 60 
        ? `${Math.floor(etaMinutes / 60)}h ${etaMinutes % 60}m remaining`
        : `${etaMinutes}m remaining`,
    };
  }
  
  start(config?: Partial<RiverConfig>): boolean {
    if (this.state.status === 'running') {
      console.log('[River] Already running');
      return false;
    }
    
    const newConfig: RiverConfig = {
      ...DEFAULT_RIVER_CONFIG,
      ...config,
    };
    
    this.state = {
      ...this.state,
      status: 'running',
      config: newConfig,
      cursor: {
        currentCategoryIndex: 0,
        continueToken: null,
        itemsProcessed: 0,
        lastTitle: null,
        lastRevisionId: null,
        lastUpdated: Date.now(),
      },
      stats: {
        totalBasinsCreated: 0,
        duplicatesSkipped: 0,
        errors: 0,
        startTime: Date.now(),
        lastSuccessTime: 0,
      },
      errorCount: 0,
      lastError: null,
      backoffUntilMs: null,
    };
    
    this.processedIds.clear();
    this.initializeStream();
    
    if (!saveRiverState(this.state)) {
      console.error('[River] Failed to save initial state');
      return false;
    }
    
    console.log(`[River] Started with categories: ${newConfig.categories.join(', ')}`);
    return true;
  }
  
  pause(): boolean {
    if (this.state.status !== 'running') {
      return false;
    }
    
    this.state = setRiverStatus(this.state, 'paused');
    saveRiverState(this.state);
    console.log('[River] Paused');
    return true;
  }
  
  resume(): boolean {
    if (this.state.status !== 'paused') {
      return false;
    }
    
    this.state = setRiverStatus(this.state, 'running');
    this.initializeStream();
    saveRiverState(this.state);
    console.log('[River] Resumed');
    return true;
  }
  
  reset(): boolean {
    this.state = {
      ...this.state,
      status: 'idle',
      cursor: {
        currentCategoryIndex: 0,
        continueToken: null,
        itemsProcessed: 0,
        lastTitle: null,
        lastRevisionId: null,
        lastUpdated: Date.now(),
      },
      stats: {
        totalBasinsCreated: 0,
        duplicatesSkipped: 0,
        errors: 0,
        startTime: 0,
        lastSuccessTime: 0,
      },
      errorCount: 0,
      lastError: null,
      backoffUntilMs: null,
    };
    
    this.stream = null;
    this.processedIds.clear();
    
    saveRiverState(this.state);
    console.log('[River] Reset');
    return true;
  }
  
  async processNext(): Promise<RiverBasin | null> {
    if (!this.isRunning()) {
      return null;
    }
    
    if (this.isInBackoff()) {
      return null;
    }
    
    if (this.isProcessing) {
      return null;
    }
    
    if (!this.stream) {
      this.initializeStream();
    }
    
    this.isProcessing = true;
    
    try {
      const result = await this.stream!.next();
      
      if (result.done) {
        console.log('[River] All categories exhausted');
        this.state = setRiverStatus(this.state, 'exhausted');
        saveRiverState(this.state);
        return null;
      }
      
      const { article, categoryIndex, continueToken } = result.value;
      
      const basinId = createBasinId(article);
      
      const existingBasins = getSeededBasins();
      if (existingBasins.has(basinId) || this.processedIds.has(basinId)) {
        console.log(`[River] Skipping duplicate: ${article.title}`);
        this.state = updateStats(this.state, {
          duplicatesSkipped: this.state.stats.duplicatesSkipped + 1,
        });
        this.state = updateCursor(this.state, {
          itemsProcessed: this.state.cursor.itemsProcessed + 1,
          lastTitle: article.title,
          lastRevisionId: article.revisionId,
          currentCategoryIndex: categoryIndex,
          continueToken,
        });
        saveRiverState(this.state);
        return null;
      }
      
      const coordinate = mapArticleToCoordinate(article);
      
      if (!coordinate) {
        console.error(`[River] MAPPER_FAIL for ${article.title} - skipping (NO CENTER FALLBACK)`);
        this.state = updateStats(this.state, { errors: this.state.stats.errors + 1 });
        this.state = updateCursor(this.state, {
          itemsProcessed: this.state.cursor.itemsProcessed + 1,
          currentCategoryIndex: categoryIndex,
          continueToken,
        });
        saveRiverState(this.state);
        return null;
      }
      
      const provenance: BasinProvenance = {
        source: 'wikipedia',
        title: article.title,
        revisionId: article.revisionId,
        retrievedAt: article.retrievedAt,
        license: 'CC BY-SA 4.0',
        category: article.category,
        permalink: `https://en.wikipedia.org/w/index.php?oldid=${article.revisionId}`,
      };
      
      const depth = RIVER_CONSTANTS.BASIN_DEPTH_MIN + 
        Math.random() * (RIVER_CONSTANTS.BASIN_DEPTH_MAX - RIVER_CONSTANTS.BASIN_DEPTH_MIN);
      const radius = RIVER_CONSTANTS.BASIN_RADIUS_MIN +
        Math.random() * (RIVER_CONSTANTS.BASIN_RADIUS_MAX - RIVER_CONSTANTS.BASIN_RADIUS_MIN);
      
      const basin: RiverBasin = {
        id: basinId,
        center: coordinate,
        radius,
        depth,
        constitutionalText: article.extract,
        provenance,
        timestamp: Date.now(),
      };
      
      // AUTONOMOUS LEARNING: Extract keywords from content
      const keywords = extractKeywords(article.extract, article.title);
      
      const seededBasin: SeededBasin = {
        id: basin.id,
        center: basin.center,
        radius: basin.radius,
        depth: basin.depth,
        mass: 0.5,
        spin: 0,
        ergosphereRadius: radius * 0.3,
        constitutionalText: basin.constitutionalText,
        source: `wikipedia:${article.revisionId}`,
        topic: article.title,
        timestamp: basin.timestamp,
        keywords,  // Self-learned keywords for autonomous routing
      };
      
      existingBasins.set(basin.id, seededBasin);
      this.processedIds.add(basinId);
      
      this.state = updateCursor(this.state, {
        itemsProcessed: this.state.cursor.itemsProcessed + 1,
        lastTitle: article.title,
        lastRevisionId: article.revisionId,
        currentCategoryIndex: categoryIndex,
        continueToken,
      });
      
      this.state = updateStats(this.state, {
        totalBasinsCreated: this.state.stats.totalBasinsCreated + 1,
        lastSuccessTime: Date.now(),
      });
      
      if (!saveRiverState(this.state)) {
        console.error('[River] TWO-PHASE COMMIT FAILED: State save failed after basin creation');
        existingBasins.delete(basin.id);
        this.processedIds.delete(basinId);
        return null;
      }
      
      // Persist seeded basins to disk (so they survive restart)
      saveSeededBasins();
      
      // BRIDGE 1: Feed article to learning loop for T-BPTT training
      try {
        const learningLoop = getLearningLoop();
        const trainingExample = learningLoop.createExampleFromArticle(
          basinId,
          article.title,
          keywords,
          [article.category],
          this.state.cursor.continueToken ?? 'batch_0'
        );
        learningLoop.addTrainingExample(trainingExample);
        console.log(`[RIVER→LEARNING] Training example added: ${article.title}`);
      } catch (learningError) {
        // Learning loop failures should not block River processing
        console.warn('[RIVER→LEARNING] Failed to add training example:', learningError);
      }
      
      console.log(`[RIVER] Basin: ${article.title} @ (${coordinate.u}, ${coordinate.v}, ${coordinate.w}) [${this.state.stats.totalBasinsCreated} total]`);
      
      return basin;
      
    } catch (error) {
      console.error('[River] Error processing article:', error);
      this.state = updateStats(this.state, { errors: this.state.stats.errors + 1 });
      this.state.errorCount++;
      this.state.lastError = String(error);
      
      const backoffMs = Math.min(
        this.state.config.minDelayMs * Math.pow(this.state.config.backoffMultiplier, this.state.errorCount),
        this.state.config.maxBackoffMs
      );
      this.state = setBackoff(this.state, backoffMs);
      
      saveRiverState(this.state);
      return null;
      
    } finally {
      this.isProcessing = false;
    }
  }
  
  // ===========================================================================
  // ACTIVE LEARNING: Fetch specific topic on demand (The "Detroit Loop")
  // ===========================================================================
  
  /**
   * REACTIVE SEEDING: Fetch a specific topic from Wikipedia on demand.
   * Called when NO_MATCH occurs and the system needs to learn.
   * 
   * @param topic - The topic to fetch (e.g., "Detroit")
   * @param queryCoordinates - Where in Babel space the query landed (optional)
   * @returns The created basin, or null if fetch failed
   */
  async fetchSpecificTopic(
    topic: string,
    queryCoordinates?: { u: number; v: number; w: number }
  ): Promise<SeededBasin | null> {
    console.log(`[RIVER] Active Learning: Fetching "${topic}" on demand...`);
    
    try {
      // Use existing Wikipedia fetch infrastructure
      const { fetchWikipediaSummary } = await import('./wikipedia-fetcher');
      const summary = await fetchWikipediaSummary(topic);
      
      if (!summary || !summary.extract) {
        console.log(`[RIVER] Active Learning: No Wikipedia article found for "${topic}"`);
        return null;
      }
      
      // Generate basin ID
      const basinId = `learned_${topic.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
      
      // Determine coordinates: use query coordinates if provided, else category-based
      let coordinate: { u: number; v: number; w: number };
      if (queryCoordinates) {
        // Place basin at query coordinates (where the user looked)
        coordinate = queryCoordinates;
        console.log(`[RIVER] Placing learned basin at query coordinates: (${coordinate.u}, ${coordinate.v}, ${coordinate.w})`);
      } else {
        // Fall back to category-based placement
        const category = this.inferCategory(topic, summary.extract);
        const baseCenter = CATEGORY_CENTERS[category] || DEFAULT_CENTER;
        const hashVal = this.hashString(topic);
        coordinate = {
          u: Math.max(0, Math.min(255, baseCenter.u + (hashVal % 30) - 15)),
          v: Math.max(0, Math.min(255, baseCenter.v + ((hashVal >> 8) % 30) - 15)),
          w: Math.max(0, Math.min(255, baseCenter.w + ((hashVal >> 16) % 30) - 15)),
        };
      }
      
      // Extract keywords for autonomous routing
      const keywords = extractKeywords(summary.extract, summary.title || topic);
      
      // Create seeded basin
      const seededBasin: SeededBasin = {
        id: basinId,
        center: coordinate,
        radius: 20,  // Smaller radius for learned basins
        depth: 0.6,  // Moderate depth
        mass: 0.8,   // Good mass for capture
        spin: 0,
        ergosphereRadius: 6,
        constitutionalText: summary.extract.slice(0, 1500),
        source: `wikipedia:reactive_${summary.pageid || 'unknown'}`,
        topic: summary.title || topic,
        timestamp: Date.now(),
        keywords,
      };
      
      // Register basin in the manifold
      const existingBasins = getSeededBasins();
      existingBasins.set(basinId, seededBasin);
      saveSeededBasins();
      
      // Update river stats
      this.state = updateStats(this.state, {
        totalBasinsCreated: this.state.stats.totalBasinsCreated + 1,
        lastSuccessTime: Date.now(),
      });
      saveRiverState(this.state);
      
      console.log(`[RIVER] Active Learning SUCCESS: Created basin "${seededBasin.topic}" @ (${coordinate.u}, ${coordinate.v}, ${coordinate.w})`);
      console.log(`[RIVER] Keywords: ${keywords.slice(0, 5).join(', ')}...`);
      
      return seededBasin;
      
    } catch (error) {
      console.error(`[RIVER] Active Learning FAILED for "${topic}":`, error);
      return null;
    }
  }
  
  /**
   * Infer category from topic and content for coordinate placement
   */
  private inferCategory(topic: string, content: string): string {
    const text = `${topic} ${content}`.toLowerCase();
    
    if (/city|state|country|capital|located|population|region|geography|river|mountain/.test(text)) return 'Geography';
    if (/science|physics|chemistry|biology|experiment|theory|research/.test(text)) return 'Science';
    if (/philosophy|ethics|logic|meaning|truth|wisdom/.test(text)) return 'Philosophy';
    if (/history|war|century|ancient|historical|empire/.test(text)) return 'History';
    if (/technology|computer|software|engineering|machine/.test(text)) return 'Technology';
    if (/psychology|emotion|behavior|mind|cognitive/.test(text)) return 'Psychology';
    if (/math|equation|theorem|number|calcul/.test(text)) return 'Mathematics';
    if (/music|art|literature|poetry|creative/.test(text)) return 'Arts';
    if (/medicine|health|disease|treatment|doctor/.test(text)) return 'Medicine';
    if (/economics|money|market|trade|business/.test(text)) return 'Economics';
    if (/space|rocket|satellite|astronaut|nasa|orbit/.test(text)) return 'Spaceflight';
    
    return 'Concepts';  // Default
  }
  
  /**
   * Simple string hash for deterministic offsets
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }
}

let riverController: RiverController | null = null;

export function getRiverController(): RiverController {
  if (!riverController) {
    riverController = new RiverController();
  }
  return riverController;
}

export function initializeRiver(): RiverController {
  return getRiverController();
}
