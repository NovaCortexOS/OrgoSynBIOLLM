/**
 * BIOLLM Cold Archive
 * 
 * Persistent storage for condensed (zipped) memories.
 * Content-addressed storage with disk persistence.
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  CondensedMemory,
  BabelCoordinate,
  MemoryDenomination,
  ArchiveIndex,
  ArchiveIndexEntry,
  ArchiveStats,
} from './types';

const ARCHIVE_PATH = path.join(process.cwd(), 'data', 'archive', 'cold-archive.json');

class ColdArchive {
  private storage: Map<string, string> = new Map();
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
  private createdAt: number = Date.now();
  private lastCompacted: number = Date.now();
  
  constructor() {
    this.loadFromDisk();
  }
  
  private loadFromDisk(): void {
    try {
      if (fs.existsSync(ARCHIVE_PATH)) {
        const data = JSON.parse(fs.readFileSync(ARCHIVE_PATH, 'utf-8'));
        if (data.version === 1) {
          this.storage = new Map(Object.entries(data.storage));
          this.index = {
            entries: new Map(Object.entries(data.index.entries)),
            byCoordinate: new Map(Object.entries(data.index.byCoordinate)),
            byDenomination: new Map(Object.entries(data.index.byDenomination)) as Map<MemoryDenomination, string[]>,
            totalCondensed: data.index.totalCondensed,
            totalBytesArchived: data.index.totalBytesArchived,
          };
          this.createdAt = data.createdAt;
          console.log(`[ColdArchive] Loaded ${this.index.totalCondensed} memories from disk`);
        }
      }
    } catch (err) {
      console.log('[ColdArchive] No saved archive, starting fresh');
    }
  }
  
  private saveToDisk(): void {
    try {
      const dir = path.dirname(ARCHIVE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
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
      
      fs.writeFileSync(ARCHIVE_PATH, JSON.stringify(exportData, null, 2));
    } catch (err) {
      console.error('[ColdArchive] Failed to save:', err);
    }
  }
  
  private contentHash(data: string): string {
    let hash = 5381;
    for (let i = 0; i < data.length; i++) {
      hash = ((hash << 5) + hash) ^ data.charCodeAt(i);
      hash = hash >>> 0;
    }
    return `archive_${hash.toString(16).padStart(8, '0')}`;
  }
  
  private coordinateKey(coord: BabelCoordinate): string {
    const cellU = Math.floor(coord.u / 16);
    const cellV = Math.floor(coord.v / 16);
    const cellW = Math.floor(coord.w / 16);
    return `${cellU}:${cellV}:${cellW}`;
  }
  
  private babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
    const du = a.u - b.u;
    const dv = a.v - b.v;
    const dw = a.w - b.w;
    return Math.sqrt(du * du + dv * dv + dw * dw);
  }
  
  write(memory: CondensedMemory): string {
    const serialized = JSON.stringify(memory);
    const archiveRef = this.contentHash(serialized);
    
    this.storage.set(archiveRef, serialized);
    this.updateIndex(memory, archiveRef);
    
    this.index.totalCondensed++;
    this.index.totalBytesArchived += serialized.length;
    
    console.log(`[ColdArchive] Wrote memory ${memory.serialNumber.full} → ${archiveRef}`);
    this.saveToDisk();
    
    return archiveRef;
  }
  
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
    
    this.index.entries.set(memory.serialNumber.full, entry);
    
    const coordKey = this.coordinateKey(memory.basinParameters.center);
    const coordList = this.index.byCoordinate.get(coordKey) || [];
    coordList.push(memory.serialNumber.full);
    this.index.byCoordinate.set(coordKey, coordList);
    
    const denomList = this.index.byDenomination.get(memory.denomination) || [];
    denomList.push(memory.serialNumber.full);
    this.index.byDenomination.set(memory.denomination, denomList);
  }
  
  read(archiveRef: string): CondensedMemory | null {
    const serialized = this.storage.get(archiveRef);
    if (!serialized) {
      console.warn(`[ColdArchive] Not found: ${archiveRef}`);
      return null;
    }
    
    try {
      const memory = JSON.parse(serialized) as CondensedMemory;
      memory.unzipCount++;
      memory.lastUnzipped = Date.now();
      this.storage.set(archiveRef, JSON.stringify(memory));
      this.saveToDisk();
      return memory;
    } catch (error) {
      console.error(`[ColdArchive] Parse error for ${archiveRef}:`, error);
      return null;
    }
  }
  
  readBySerial(serialNumber: string): CondensedMemory | null {
    const entry = this.index.entries.get(serialNumber);
    if (!entry) {
      console.warn(`[ColdArchive] Serial not found: ${serialNumber}`);
      return null;
    }
    return this.read(entry.archiveRef);
  }
  
  exists(serialNumber: string): boolean {
    return this.index.entries.has(serialNumber);
  }
  
  getIndexEntry(serialNumber: string): ArchiveIndexEntry | null {
    return this.index.entries.get(serialNumber) || null;
  }
  
  findNearCoordinate(coord: BabelCoordinate, radius: number = 20): ArchiveIndexEntry[] {
    const results: ArchiveIndexEntry[] = [];
    
    for (const entry of this.index.entries.values()) {
      const dist = this.babelDistance(coord, entry.coordinate);
      if (dist <= radius) {
        results.push(entry);
      }
    }
    
    results.sort((a, b) => {
      const distA = this.babelDistance(coord, a.coordinate);
      const distB = this.babelDistance(coord, b.coordinate);
      return distA - distB;
    });
    
    return results;
  }
  
  findByDenomination(denomination: MemoryDenomination): ArchiveIndexEntry[] {
    const serials = this.index.byDenomination.get(denomination) || [];
    return serials
      .map(s => this.index.entries.get(s))
      .filter((e): e is ArchiveIndexEntry => e !== undefined);
  }
  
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
  
  delete(serialNumber: string): boolean {
    const entry = this.index.entries.get(serialNumber);
    if (!entry) return false;
    
    const serialized = this.storage.get(entry.archiveRef);
    this.storage.delete(entry.archiveRef);
    
    this.index.totalCondensed--;
    if (serialized) {
      this.index.totalBytesArchived -= serialized.length;
    }
    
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
    this.saveToDisk();
    return true;
  }
  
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
  
  getAllSerials(): string[] {
    return Array.from(this.index.entries.keys());
  }
}

export const coldArchive = new ColdArchive();
