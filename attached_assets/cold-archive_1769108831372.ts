/**
 * BIOLLM Cold Archive
 * 
 * Persistent storage for condensed (zipped) memories.
 * This is the "disk" in the zip analogy - where the actual
 * compressed data lives when not active in the manifold.
 * 
 * Content-addressed storage: each memory is stored by its
 * content hash, ensuring deduplication and integrity.
 */

import {
  CondensedMemory,
  SerializedBasinParameters,
  SerialNumber,
  SecurityFeatures,
  BabelCoordinate,
  MemoryDenomination,
  ArchiveIndex,
  ArchiveIndexEntry,
} from '../types/memory-types';

// ============================================================================
// IN-MEMORY ARCHIVE (Would be disk/database in production)
// ============================================================================

/**
 * The cold archive storage
 * In production, this would be backed by:
 * - SQLite for local persistence
 * - S3/GCS for cloud storage
 * - IPFS for distributed content-addressed storage
 */
class ColdArchive {
  // Content-addressed storage: hash → serialized data
  private storage: Map<string, string> = new Map();
  
  // Index for fast lookup
  private index: ArchiveIndex = {
    entries: new Map(),
    byCoordinate: new Map(),
    byDenomination: new Map([
      ['CONSTITUTIONAL', []],
      ['REFLEX', []],
      ['KNOWLEDGE', []],
      ['EPHEMERAL', []],
    ]),
    totalCondensed: 0,
    totalBytesArchived: 0,
  };
  
  // Archive metadata
  private createdAt: number = Date.now();
  private lastCompacted: number = Date.now();
  
  // ============================================================================
  // WRITE OPERATIONS
  // ============================================================================
  
  /**
   * Write a condensed memory to the archive
   * Returns the content-addressed reference
   */
  write(memory: CondensedMemory): string {
    // Serialize the memory
    const serialized = JSON.stringify(memory);
    
    // Generate content hash (the archive reference)
    const archiveRef = this.contentHash(serialized);
    
    // Store the serialized data
    this.storage.set(archiveRef, serialized);
    
    // Update index
    this.updateIndex(memory, archiveRef);
    
    // Update metrics
    this.index.totalCondensed++;
    this.index.totalBytesArchived += serialized.length;
    
    console.log(`[ColdArchive] Wrote memory ${memory.serialNumber.full} → ${archiveRef}`);
    
    return archiveRef;
  }
  
  /**
   * Update the archive index
   */
  private updateIndex(memory: CondensedMemory, archiveRef: string): void {
    const entry: ArchiveIndexEntry = {
      serialNumber: memory.serialNumber,
      coordinate: memory.basinParameters.center,
      archiveRef,
      condensedAt: memory.condensedAt,
      denomination: memory.denomination,
      semanticLabel: memory.basinParameters.semanticLabel,
      depth: memory.basinParameters.depth,
    };
    
    // Add to main index
    this.index.entries.set(memory.serialNumber.full, entry);
    
    // Add to coordinate index
    const coordKey = this.coordinateKey(memory.basinParameters.center);
    const coordList = this.index.byCoordinate.get(coordKey) || [];
    coordList.push(memory.serialNumber.full);
    this.index.byCoordinate.set(coordKey, coordList);
    
    // Add to denomination index
    const denomList = this.index.byDenomination.get(memory.denomination) || [];
    denomList.push(memory.serialNumber.full);
    this.index.byDenomination.set(memory.denomination, denomList);
  }
  
  // ============================================================================
  // READ OPERATIONS
  // ============================================================================
  
  /**
   * Read a condensed memory by archive reference
   */
  read(archiveRef: string): CondensedMemory | null {
    const serialized = this.storage.get(archiveRef);
    if (!serialized) {
      console.warn(`[ColdArchive] Not found: ${archiveRef}`);
      return null;
    }
    
    try {
      const memory = JSON.parse(serialized) as CondensedMemory;
      
      // Update unzip count
      memory.unzipCount++;
      memory.lastUnzipped = Date.now();
      
      // Write back updated metadata
      this.storage.set(archiveRef, JSON.stringify(memory));
      
      return memory;
    } catch (error) {
      console.error(`[ColdArchive] Parse error for ${archiveRef}:`, error);
      return null;
    }
  }
  
  /**
   * Read by serial number
   */
  readBySerial(serialNumber: string): CondensedMemory | null {
    const entry = this.index.entries.get(serialNumber);
    if (!entry) {
      console.warn(`[ColdArchive] Serial not found: ${serialNumber}`);
      return null;
    }
    return this.read(entry.archiveRef);
  }
  
  /**
   * Check if a serial number exists in the archive
   */
  exists(serialNumber: string): boolean {
    return this.index.entries.has(serialNumber);
  }
  
  /**
   * Get index entry without reading full memory
   */
  getIndexEntry(serialNumber: string): ArchiveIndexEntry | null {
    return this.index.entries.get(serialNumber) || null;
  }
  
  // ============================================================================
  // SEARCH OPERATIONS
  // ============================================================================
  
  /**
   * Find memories near a coordinate
   */
  findNearCoordinate(
    coord: BabelCoordinate,
    radius: number = 20
  ): ArchiveIndexEntry[] {
    const results: ArchiveIndexEntry[] = [];
    
    for (const entry of this.index.entries.values()) {
      const dist = this.babelDistance(coord, entry.coordinate);
      if (dist <= radius) {
        results.push(entry);
      }
    }
    
    // Sort by distance
    results.sort((a, b) => {
      const distA = this.babelDistance(coord, a.coordinate);
      const distB = this.babelDistance(coord, b.coordinate);
      return distA - distB;
    });
    
    return results;
  }
  
  /**
   * Find memories by denomination
   */
  findByDenomination(denomination: MemoryDenomination): ArchiveIndexEntry[] {
    const serials = this.index.byDenomination.get(denomination) || [];
    return serials
      .map(s => this.index.entries.get(s))
      .filter((e): e is ArchiveIndexEntry => e !== undefined);
  }
  
  /**
   * Find memories by semantic label (partial match)
   */
  findByLabel(labelPattern: string): ArchiveIndexEntry[] {
    const pattern = labelPattern.toLowerCase();
    const results: ArchiveIndexEntry[] = [];
    
    for (const entry of this.index.entries.values()) {
      if (entry.semanticLabel.toLowerCase().includes(pattern)) {
        results.push(entry);
      }
    }
    
    return results;
  }
  
  // ============================================================================
  // DELETE OPERATIONS
  // ============================================================================
  
  /**
   * Delete a memory from the archive
   */
  delete(serialNumber: string): boolean {
    const entry = this.index.entries.get(serialNumber);
    if (!entry) return false;
    
    // Remove from storage
    const serialized = this.storage.get(entry.archiveRef);
    this.storage.delete(entry.archiveRef);
    
    // Update metrics
    this.index.totalCondensed--;
    if (serialized) {
      this.index.totalBytesArchived -= serialized.length;
    }
    
    // Remove from indices
    this.index.entries.delete(serialNumber);
    
    const coordKey = this.coordinateKey(entry.coordinate);
    const coordList = this.index.byCoordinate.get(coordKey) || [];
    this.index.byCoordinate.set(
      coordKey,
      coordList.filter(s => s !== serialNumber)
    );
    
    const denomList = this.index.byDenomination.get(entry.denomination) || [];
    this.index.byDenomination.set(
      entry.denomination,
      denomList.filter(s => s !== serialNumber)
    );
    
    console.log(`[ColdArchive] Deleted ${serialNumber}`);
    return true;
  }
  
  // ============================================================================
  // MAINTENANCE OPERATIONS
  // ============================================================================
  
  /**
   * Compact the archive - remove orphaned entries
   */
  compact(): { removed: number; bytesFreed: number } {
    let removed = 0;
    let bytesFreed = 0;
    
    // Find orphaned storage entries (not in index)
    const indexedRefs = new Set(
      Array.from(this.index.entries.values()).map(e => e.archiveRef)
    );
    
    for (const [ref, data] of this.storage.entries()) {
      if (!indexedRefs.has(ref)) {
        bytesFreed += data.length;
        this.storage.delete(ref);
        removed++;
      }
    }
    
    this.lastCompacted = Date.now();
    
    console.log(`[ColdArchive] Compacted: removed ${removed}, freed ${bytesFreed} bytes`);
    return { removed, bytesFreed };
  }
  
  /**
   * Get archive statistics
   */
  getStats(): ArchiveStats {
    const denomCounts: Record<MemoryDenomination, number> = {
      CONSTITUTIONAL: (this.index.byDenomination.get('CONSTITUTIONAL') || []).length,
      REFLEX: (this.index.byDenomination.get('REFLEX') || []).length,
      KNOWLEDGE: (this.index.byDenomination.get('KNOWLEDGE') || []).length,
      EPHEMERAL: (this.index.byDenomination.get('EPHEMERAL') || []).length,
    };
    
    return {
      totalMemories: this.index.totalCondensed,
      totalBytes: this.index.totalBytesArchived,
      byDenomination: denomCounts,
      uniqueCoordinates: this.index.byCoordinate.size,
      createdAt: this.createdAt,
      lastCompacted: this.lastCompacted,
    };
  }
  
  /**
   * Export archive to JSON (for persistence)
   */
  export(): string {
    const exportData = {
      version: 1,
      createdAt: this.createdAt,
      exportedAt: Date.now(),
      storage: Object.fromEntries(this.storage),
      index: {
        entries: Object.fromEntries(this.index.entries),
        byCoordinate: Object.fromEntries(this.index.byCoordinate),
        byDenomination: Object.fromEntries(this.index.byDenomination),
        totalCondensed: this.index.totalCondensed,
        totalBytesArchived: this.index.totalBytesArchived,
      },
    };
    return JSON.stringify(exportData, null, 2);
  }
  
  /**
   * Import archive from JSON
   */
  import(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData);
      
      if (data.version !== 1) {
        console.error(`[ColdArchive] Unsupported version: ${data.version}`);
        return false;
      }
      
      this.storage = new Map(Object.entries(data.storage));
      this.index = {
        entries: new Map(Object.entries(data.index.entries)),
        byCoordinate: new Map(Object.entries(data.index.byCoordinate)),
        byDenomination: new Map(Object.entries(data.index.byDenomination)) as Map<MemoryDenomination, string[]>,
        totalCondensed: data.index.totalCondensed,
        totalBytesArchived: data.index.totalBytesArchived,
      };
      this.createdAt = data.createdAt;
      
      console.log(`[ColdArchive] Imported ${this.index.totalCondensed} memories`);
      return true;
    } catch (error) {
      console.error(`[ColdArchive] Import error:`, error);
      return false;
    }
  }
  
  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================
  
  /**
   * Generate content hash for storage
   */
  private contentHash(data: string): string {
    let hash = 5381;
    for (let i = 0; i < data.length; i++) {
      hash = ((hash << 5) + hash) ^ data.charCodeAt(i);
      hash = hash >>> 0;
    }
    return `archive_${hash.toString(16).padStart(8, '0')}`;
  }
  
  /**
   * Generate coordinate key for indexing
   */
  private coordinateKey(coord: BabelCoordinate): string {
    // Group coordinates into 16x16x16 cells for efficient lookup
    const cellU = Math.floor(coord.u / 16);
    const cellV = Math.floor(coord.v / 16);
    const cellW = Math.floor(coord.w / 16);
    return `${cellU}:${cellV}:${cellW}`;
  }
  
  /**
   * Calculate distance between babel coordinates
   */
  private babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
    const du = a.u - b.u;
    const dv = a.v - b.v;
    const dw = a.w - b.w;
    return Math.sqrt(du * du + dv * dv + dw * dw);
  }
}

// ============================================================================
// TYPES
// ============================================================================

export interface ArchiveStats {
  totalMemories: number;
  totalBytes: number;
  byDenomination: Record<MemoryDenomination, number>;
  uniqueCoordinates: number;
  createdAt: number;
  lastCompacted: number;
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const coldArchive = new ColdArchive();

// Export class for testing
export { ColdArchive };
