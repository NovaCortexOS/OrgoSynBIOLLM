/**
 * Embedding Cache - Phase 3
 * 
 * Babel coordinate → embedding → response lookup.
 * Navigate, don't generate. Find the nearest known coordinate.
 * 
 * PRINCIPLES:
 * 1. BABEL LOOKUP - navigate to known coordinates
 * 2. Store (coordinate, embedding, response) triples
 * 3. Inference = find nearest cached coordinate
 */

export interface CacheEntry {
  babelCoordinate: string;
  embedding: Float32Array;
  response: string;
  arcPhase: string;
  timestamp: number;
  similarity?: number;
}

export class EmbeddingCache {
  private entries: Map<string, CacheEntry>;
  private embeddingIndex: CacheEntry[];
  private maxSize: number;

  constructor(maxSize: number = 10000) {
    this.entries = new Map();
    this.embeddingIndex = [];
    this.maxSize = maxSize;
  }

  /**
   * Store a coordinate → embedding → response mapping
   */
  public store(
    babelCoordinate: string,
    embedding: Float32Array,
    response: string,
    arcPhase: string = 'UNKNOWN'
  ): void {
    const entry: CacheEntry = {
      babelCoordinate,
      embedding: new Float32Array(embedding),
      response,
      arcPhase,
      timestamp: Date.now(),
    };

    if (this.entries.has(babelCoordinate)) {
      const idx = this.embeddingIndex.findIndex(
        e => e.babelCoordinate === babelCoordinate
      );
      if (idx >= 0) {
        this.embeddingIndex[idx] = entry;
      }
    } else {
      if (this.entries.size >= this.maxSize) {
        this.evictOldest();
      }
      this.embeddingIndex.push(entry);
    }

    this.entries.set(babelCoordinate, entry);
  }

  /**
   * Find the k nearest entries to the given embedding
   */
  public findNearest(embedding: Float32Array, k: number = 1): CacheEntry[] {
    if (this.embeddingIndex.length === 0) {
      return [];
    }

    const scored = this.embeddingIndex.map(entry => ({
      ...entry,
      similarity: this.cosineSimilarity(embedding, entry.embedding),
    }));

    scored.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));

    return scored.slice(0, k);
  }

  /**
   * Exact lookup by Babel coordinate
   */
  public get(babelCoordinate: string): CacheEntry | undefined {
    return this.entries.get(babelCoordinate);
  }

  /**
   * Check if coordinate exists
   */
  public has(babelCoordinate: string): boolean {
    return this.entries.has(babelCoordinate);
  }

  /**
   * Get all entries (for export)
   */
  public getAllEntries(): CacheEntry[] {
    return [...this.embeddingIndex];
  }

  /**
   * Get cache stats
   */
  public getStats(): { size: number; maxSize: number; phases: Record<string, number> } {
    const phases: Record<string, number> = {};
    for (const entry of this.embeddingIndex) {
      phases[entry.arcPhase] = (phases[entry.arcPhase] || 0) + 1;
    }
    return {
      size: this.entries.size,
      maxSize: this.maxSize,
      phases,
    };
  }

  private evictOldest(): void {
    let oldest: CacheEntry | null = null;
    for (const entry of this.embeddingIndex) {
      if (!oldest || entry.timestamp < oldest.timestamp) {
        oldest = entry;
      }
    }
    if (oldest) {
      this.entries.delete(oldest.babelCoordinate);
      this.embeddingIndex = this.embeddingIndex.filter(
        e => e.babelCoordinate !== oldest!.babelCoordinate
      );
    }
  }

  private cosineSimilarity(a: Float32Array, b: Float32Array): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    const len = Math.min(a.length, b.length);
    
    for (let i = 0; i < len; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Export cache for persistence
   */
  public export(): { entries: Array<{ babel: string; embedding: number[]; response: string; phase: string }> } {
    return {
      entries: this.embeddingIndex.map(e => ({
        babel: e.babelCoordinate,
        embedding: Array.from(e.embedding),
        response: e.response,
        phase: e.arcPhase,
      })),
    };
  }

  /**
   * Import cache from persistence
   */
  public import(data: { entries: Array<{ babel: string; embedding: number[]; response: string; phase: string }> }): void {
    this.entries.clear();
    this.embeddingIndex = [];
    
    for (const e of data.entries) {
      this.store(e.babel, new Float32Array(e.embedding), e.response, e.phase);
    }
  }
}

export const globalEmbeddingCache = new EmbeddingCache();
