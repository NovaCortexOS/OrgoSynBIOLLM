/**
 * GASTRIC BROTH - Knowledge Digestion Engine
 * 
 * PURPOSE: Transform dense knowledge (PDFs, books, documents) into
 * structural understanding (basin clusters) through metabolic processing.
 * 
 * BIOLOGY PARALLEL:
 * - Mouth: File upload, initial assessment
 * - Mastication: Chunking into semantic bites
 * - Stomach Acid: Embedding/vectorization
 * - Absorption: Basin creation/merging
 * - Peristalsis: Progressive processing through DMN
 * - Satiation: ATP depletion limits intake
 * 
 * This is NOT instant processing. Digestion takes time and the DMN
 * visualizes the cognitive effort.
 * 
 * PATCH 1 APPLIED: Digestion completion now writes to ingestHistory
 */

import { EventEmitter } from 'events';
import { ingestHistory } from './ingest-history';

// ============================================================================
// TYPES
// ============================================================================

export type BasinType = 
  | 'REACTIVE'      // Wikipedia fetch - shallow, single-concept
  | 'ACADEMIC'      // PDF ingestion - dense, multi-chapter  
  | 'CORE'          // Constitutional - immutable, foundational
  | 'EXPERIENTIAL'; // Conversation-derived

export interface DigestConfig {
  chunkSize: number;           // Words per chunk (default: 500)
  overlapSize: number;         // Word overlap between chunks (default: 50)
  atpCostPerWord: number;      // ATP cost per word (default: 0.01)
  baseMass: number;            // Initial mass for created basins (default: 5.0)
  digestDelayMs: number;       // Delay between chunk processing (default: 100)
  maxConcurrentDigests: number; // Parallel digestion limit (default: 1)
}

export interface DigestProgress {
  documentId: string;
  title: string;
  phase: 'ANALYZING' | 'MASTICATING' | 'DIGESTING' | 'ABSORBING' | 'COMPLETE' | 'FAILED';
  totalChunks: number;
  processedChunks: number;
  atpConsumed: number;
  atpRemaining: number;
  currentChunkPreview: string;
  basinsCreated: number;
  basinsMerged: number;
  startTime: number;
  estimatedTimeRemaining: number; // ms
  error?: string;
}

export interface DigestResult {
  success: boolean;
  documentId: string;
  title: string;
  basinsCreated: number;
  basinsMerged: number;
  totalAtpCost: number;
  processingTimeMs: number;
  chunks: number;
  error?: string;
  basinIds?: string[];
}

export interface ChunkMetadata {
  index: number;
  startWord: number;
  endWord: number;
  text: string;
  estimatedTopic?: string;
  density: number; // 0-1, concept density
}

export interface DigestRequest {
  documentId: string;
  title: string;
  text: string;
  sourceType: 'PDF' | 'TEXT' | 'EPUB' | 'URL';
  metadata?: {
    author?: string;
    chapters?: string[];
    pageCount?: number;
  };
}

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

const DEFAULT_CONFIG: DigestConfig = {
  chunkSize: 500,
  overlapSize: 50,
  atpCostPerWord: 0.01, // 1 ATP per 100 words
  baseMass: 5.0,
  digestDelayMs: 100,
  maxConcurrentDigests: 1,
};

// ============================================================================
// DMN INTEGRATION TYPES
// ============================================================================

export interface DigestDMNPacket {
  type: 'DIGEST_ACTIVITY';
  timestamp: number;
  documentId: string;
  thought: string;
  phase: DigestProgress['phase'];
  progress: number; // 0-1
  intensity: number; // 0-1, visual intensity
  atpBurnRate: number; // ATP/sec
}

// ============================================================================
// KNOWLEDGE DIGESTER CLASS
// ============================================================================

export class KnowledgeDigester extends EventEmitter {
  private config: DigestConfig;
  private activeDigests: Map<string, DigestProgress> = new Map();
  private digestQueue: DigestRequest[] = [];
  private isProcessing = false;
  
  // Track basin IDs created during digestion (for PATCH 1)
  private currentBasinIds: string[] = [];
  
  // Injected dependencies (set these before use)
  private atpLedger: { 
    current: number; 
    canAfford: (cost: number) => boolean; 
    consume: (amount: number, reason: string) => void;
  } | null = null;
  
  private basinManager: {
    createBasin: (config: any) => Promise<void>;
    findNearestBasin: (vector: number[]) => Promise<{ id: string; distance: number } | null>;
    mergeIntoBasin: (basinId: string, content: string, mass: number) => Promise<void>;
  } | null = null;
  
  private vectorizer: {
    embed: (text: string) => Promise<number[]>;
  } | null = null;

  constructor(config: Partial<DigestConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ============================================================================
  // DEPENDENCY INJECTION
  // ============================================================================

  setAtpLedger(ledger: typeof this.atpLedger): void {
    this.atpLedger = ledger;
  }

  setBasinManager(manager: typeof this.basinManager): void {
    this.basinManager = manager;
  }

  setVectorizer(vectorizer: typeof this.vectorizer): void {
    this.vectorizer = vectorizer;
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Analyze document before digestion - returns cost estimate
   */
  analyzeDocument(text: string, title: string): {
    wordCount: number;
    estimatedChunks: number;
    estimatedAtpCost: number;
    estimatedTimeMs: number;
    canAfford: boolean;
    currentAtp: number;
  } {
    const wordCount = text.split(/\s+/).length;
    const estimatedChunks = Math.ceil(wordCount / (this.config.chunkSize - this.config.overlapSize));
    const estimatedAtpCost = Math.ceil(wordCount * this.config.atpCostPerWord);
    const estimatedTimeMs = estimatedChunks * this.config.digestDelayMs;
    const currentAtp = this.atpLedger?.current ?? 0;
    const canAfford = this.atpLedger?.canAfford(estimatedAtpCost) ?? false;

    return {
      wordCount,
      estimatedChunks,
      estimatedAtpCost,
      estimatedTimeMs,
      canAfford,
      currentAtp,
    };
  }

  /**
   * Begin digestion process
   */
  async digestDocument(request: DigestRequest): Promise<DigestResult> {
    const { documentId, title, text, sourceType, metadata } = request;
    const startTime = Date.now();

    // Reset basin ID tracking for this digestion
    this.currentBasinIds = [];

    // Initialize progress
    const progress: DigestProgress = {
      documentId,
      title,
      phase: 'ANALYZING',
      totalChunks: 0,
      processedChunks: 0,
      atpConsumed: 0,
      atpRemaining: this.atpLedger?.current ?? 0,
      currentChunkPreview: '',
      basinsCreated: 0,
      basinsMerged: 0,
      startTime,
      estimatedTimeRemaining: 0,
    };

    this.activeDigests.set(documentId, progress);
    this.emitDMN(progress, `Analyzing "${title}"...`);

    try {
      // Phase 1: ANALYZE
      const analysis = this.analyzeDocument(text, title);
      
      if (!analysis.canAfford) {
        throw new Error(
          `Insufficient ATP. Cost: ${analysis.estimatedAtpCost}, Available: ${analysis.currentAtp}`
        );
      }

      progress.totalChunks = analysis.estimatedChunks;
      progress.estimatedTimeRemaining = analysis.estimatedTimeMs;
      this.emitProgress(progress);

      // Phase 2: MASTICATE (chunk)
      progress.phase = 'MASTICATING';
      this.emitDMN(progress, `Breaking down "${title}" into ${analysis.estimatedChunks} semantic chunks...`);
      
      const chunks = this.masticate(text);
      progress.totalChunks = chunks.length;
      this.emitProgress(progress);

      // Phase 3: DIGEST (process each chunk)
      progress.phase = 'DIGESTING';
      
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        progress.processedChunks = i;
        progress.currentChunkPreview = chunk.text.substring(0, 100) + '...';
        progress.estimatedTimeRemaining = (chunks.length - i) * this.config.digestDelayMs;

        // Generate thought based on content
        const thought = this.generateDigestionThought(chunk, title, i, chunks.length);
        this.emitDMN(progress, thought);

        // Phase 4: ABSORB (create or merge basin)
        progress.phase = 'ABSORBING';
        
        const absorbed = await this.absorbChunk(chunk, title, documentId, i);
        
        // Track basin IDs (PATCH 1)
        this.currentBasinIds.push(absorbed.basinId);
        
        if (absorbed.created) {
          progress.basinsCreated++;
        } else {
          progress.basinsMerged++;
        }

        // Consume ATP
        const chunkAtpCost = Math.ceil(chunk.text.split(/\s+/).length * this.config.atpCostPerWord);
        this.atpLedger?.consume(chunkAtpCost, `DIGEST_${documentId}_chunk_${i}`);
        progress.atpConsumed += chunkAtpCost;
        progress.atpRemaining = this.atpLedger?.current ?? 0;

        this.emitProgress(progress);

        // Digestive delay (peristalsis)
        await this.delay(this.config.digestDelayMs);
        
        progress.phase = 'DIGESTING'; // Back to digesting for next chunk
      }

      // Complete
      progress.phase = 'COMPLETE';
      progress.processedChunks = chunks.length;
      this.emitDMN(progress, `Digestion complete. Absorbed ${progress.basinsCreated} new concepts, merged ${progress.basinsMerged} existing.`);
      this.emitProgress(progress);

      const result: DigestResult = {
        success: true,
        documentId,
        title,
        basinsCreated: progress.basinsCreated,
        basinsMerged: progress.basinsMerged,
        totalAtpCost: progress.atpConsumed,
        processingTimeMs: Date.now() - startTime,
        chunks: chunks.length,
        basinIds: [...this.currentBasinIds],
      };

      // =====================================================================
      // PATCH 1: Persist to history with hash chain
      // =====================================================================
      try {
        ingestHistory.record(
          documentId,
          title,
          sourceType,
          {
            wordCount: analysis.wordCount,
            chunkCount: chunks.length,
            basinsCreated: progress.basinsCreated,
            basinsMerged: progress.basinsMerged,
            atpCost: progress.atpConsumed,
            processingTimeMs: Date.now() - startTime,
            basinIds: [...this.currentBasinIds],
            status: 'COMPLETE',
          },
          metadata,
          text // For docHash computation
        );
        console.log(`[Gastric] Persisted to history: ${documentId}`);
      } catch (historyErr) {
        console.error(`[Gastric] Failed to persist history:`, historyErr);
        // Don't fail the digestion if history fails
      }

      this.activeDigests.delete(documentId);
      this.emit('digestComplete', result);

      return result;

    } catch (error) {
      progress.phase = 'FAILED';
      progress.error = error instanceof Error ? error.message : 'Unknown error';
      this.emitDMN(progress, `Digestion failed: ${progress.error}`);
      this.emitProgress(progress);

      // =====================================================================
      // PATCH 1: Persist failure to history
      // =====================================================================
      try {
        ingestHistory.record(
          documentId,
          title,
          sourceType,
          {
            wordCount: 0,
            chunkCount: 0,
            basinsCreated: progress.basinsCreated,
            basinsMerged: progress.basinsMerged,
            atpCost: progress.atpConsumed,
            processingTimeMs: Date.now() - startTime,
            basinIds: [...this.currentBasinIds],
            status: 'FAILED',
          },
          metadata
        );
      } catch (historyErr) {
        console.error(`[Gastric] Failed to persist failure to history:`, historyErr);
      }

      this.activeDigests.delete(documentId);

      return {
        success: false,
        documentId,
        title,
        basinsCreated: progress.basinsCreated,
        basinsMerged: progress.basinsMerged,
        totalAtpCost: progress.atpConsumed,
        processingTimeMs: Date.now() - startTime,
        chunks: progress.processedChunks,
        error: progress.error,
        basinIds: [...this.currentBasinIds],
      };
    }
  }

  /**
   * Get current digestion progress
   */
  getProgress(documentId: string): DigestProgress | null {
    return this.activeDigests.get(documentId) ?? null;
  }

  /**
   * Get all active digestions
   */
  getAllProgress(): DigestProgress[] {
    return Array.from(this.activeDigests.values());
  }

  /**
   * Cancel a digestion in progress
   */
  cancelDigestion(documentId: string): boolean {
    if (this.activeDigests.has(documentId)) {
      const progress = this.activeDigests.get(documentId)!;
      progress.phase = 'FAILED';
      progress.error = 'Cancelled by user';
      this.emitProgress(progress);
      this.activeDigests.delete(documentId);
      return true;
    }
    return false;
  }

  // ============================================================================
  // MASTICATION (Chunking)
  // ============================================================================

  private masticate(text: string): ChunkMetadata[] {
    const words = text.split(/\s+/);
    const chunks: ChunkMetadata[] = [];
    const { chunkSize, overlapSize } = this.config;

    let startWord = 0;
    let chunkIndex = 0;

    while (startWord < words.length) {
      const endWord = Math.min(startWord + chunkSize, words.length);
      const chunkWords = words.slice(startWord, endWord);
      const chunkText = chunkWords.join(' ');

      // Calculate concept density (simple heuristic: unique words / total words)
      const uniqueWords = new Set(chunkWords.map(w => w.toLowerCase())).size;
      const density = uniqueWords / chunkWords.length;

      chunks.push({
        index: chunkIndex,
        startWord,
        endWord,
        text: chunkText,
        density,
        estimatedTopic: this.extractTopicHint(chunkText),
      });

      // Move forward with overlap
      startWord += chunkSize - overlapSize;
      chunkIndex++;
    }

    return chunks;
  }

  private extractTopicHint(text: string): string {
    // Simple topic extraction: find most frequent noun-like words
    const words = text.toLowerCase().split(/\s+/);
    const stopWords = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'need', 'dare', 'ought', 'used', 'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'as', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'between', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'and', 'but', 'if', 'or', 'because', 'until', 'while', 'this', 'that', 'these', 'those', 'it', 'its']);
    
    const wordFreq = new Map<string, number>();
    for (const word of words) {
      if (word.length > 4 && !stopWords.has(word)) {
        wordFreq.set(word, (wordFreq.get(word) ?? 0) + 1);
      }
    }

    // Get top 3 words
    const sorted = Array.from(wordFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([word]) => word);

    return sorted.join(', ') || 'general';
  }

  // ============================================================================
  // ABSORPTION (Basin Creation/Merging)
  // ============================================================================

  private async absorbChunk(
    chunk: ChunkMetadata,
    title: string,
    documentId: string,
    index: number
  ): Promise<{ created: boolean; basinId: string }> {
    // Generate vector for this chunk
    const vector = await this.generateVector(chunk.text);

    // Check for nearby existing basin
    const nearest = await this.basinManager?.findNearestBasin(vector);
    const MERGE_THRESHOLD = 0.3; // Distance threshold for merging

    if (nearest && nearest.distance < MERGE_THRESHOLD) {
      // Merge into existing basin
      await this.basinManager?.mergeIntoBasin(
        nearest.id,
        chunk.text,
        this.config.baseMass * chunk.density
      );
      return { created: false, basinId: nearest.id };
    }

    // Create new basin
    const basinId = `ACAD_${documentId.substring(0, 8)}_${index}`;
    
    await this.basinManager?.createBasin({
      id: basinId,
      center: this.vectorToCoordinates(vector),
      mass: this.config.baseMass * chunk.density,
      content: chunk.text,
      summary: chunk.estimatedTopic,
      type: 'ACADEMIC' as BasinType,
      source: {
        documentId,
        title,
        chunkIndex: index,
        sourceType: 'PDF',
      },
    });

    return { created: true, basinId };
  }

  private async generateVector(text: string): Promise<number[]> {
    if (this.vectorizer) {
      return this.vectorizer.embed(text);
    }

    // Fallback: simple hash-based pseudo-vector
    const hash = this.simpleHash(text);
    return [
      (hash & 0xFF) / 255,
      ((hash >> 8) & 0xFF) / 255,
      ((hash >> 16) & 0xFF) / 255,
    ];
  }

  private vectorToCoordinates(vector: number[]): { u: number; v: number; w: number } {
    return {
      u: vector[0] ?? 0.5,
      v: vector[1] ?? 0.5,
      w: vector[2] ?? 0.5,
    };
  }

  private simpleHash(text: string): number {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  // ============================================================================
  // DMN INTEGRATION
  // ============================================================================

  private generateDigestionThought(
    chunk: ChunkMetadata,
    title: string,
    index: number,
    total: number
  ): string {
    const progress = ((index + 1) / total * 100).toFixed(0);
    const topic = chunk.estimatedTopic || 'concepts';

    const thoughts = [
      `Digesting chunk ${index + 1}/${total} of "${title}"...`,
      `Processing ${topic}...`,
      `High density concept detected: ${topic}`,
      `Mapping semantic coordinates for ${topic}...`,
      `Absorbing knowledge about ${topic}...`,
      `${progress}% complete - metabolizing ${topic}...`,
      `Integrating ${topic} into manifold...`,
      `Building connections for ${topic}...`,
    ];

    // Select based on chunk characteristics
    if (chunk.density > 0.7) {
      return `Dense concept cluster: ${topic} (${progress}%)`;
    } else if (index === 0) {
      return `Beginning digestion of "${title}"...`;
    } else if (index === total - 1) {
      return `Final absorption: ${topic}...`;
    }

    return thoughts[index % thoughts.length];
  }

  private emitDMN(progress: DigestProgress, thought: string): void {
    const packet: DigestDMNPacket = {
      type: 'DIGEST_ACTIVITY',
      timestamp: Date.now(),
      documentId: progress.documentId,
      thought,
      phase: progress.phase,
      progress: progress.totalChunks > 0 
        ? progress.processedChunks / progress.totalChunks 
        : 0,
      intensity: progress.phase === 'ABSORBING' ? 0.8 : 0.5,
      atpBurnRate: progress.atpConsumed / ((Date.now() - progress.startTime) / 1000) || 0,
    };

    this.emit('dmn', packet);
  }

  private emitProgress(progress: DigestProgress): void {
    this.emit('progress', { ...progress });
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const knowledgeDigester = new KnowledgeDigester();

// ============================================================================
// MOCK ATP LEDGER (for standalone testing)
// ============================================================================

export function createMockAtpLedger(initialAtp: number = 10000) {
  let current = initialAtp;
  return {
    get current() { return current; },
    canAfford: (cost: number) => current >= cost,
    consume: (amount: number, _reason: string) => { current -= amount; },
    add: (amount: number) => { current += amount; },
  };
}

// ============================================================================
// MOCK BASIN MANAGER (for standalone testing)
// ============================================================================

export function createMockBasinManager() {
  const basins = new Map<string, any>();
  
  return {
    createBasin: async (config: any) => {
      basins.set(config.id, config);
    },
    findNearestBasin: async (_vector: number[]) => {
      // In real impl, use spatial index
      return null;
    },
    mergeIntoBasin: async (basinId: string, content: string, mass: number) => {
      const basin = basins.get(basinId);
      if (basin) {
        basin.content += '\n\n' + content;
        basin.mass += mass;
      }
    },
    getBasins: () => Array.from(basins.values()),
  };
}
