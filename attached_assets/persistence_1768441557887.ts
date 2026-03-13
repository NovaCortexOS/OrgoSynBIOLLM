/**
 * WORM Persistence Layer
 * BioLLM Single-Node Governance Layer
 * 
 * File-based persistence for WORM receipts.
 * Uses JSONL (JSON Lines) format for append-only semantics.
 * 
 * In production, this could be replaced with:
 * - SQLite with WAL mode
 * - LevelDB
 * - Any append-only storage backend
 * 
 * @module csn1/worm/persistence
 * @version 1.0.0
 */

import * as fs from 'fs';
import * as path from 'path';
import { WORMReceipt, EmissionStatus } from '../types/worm';
import { Hash256, EpochMs, UniqueId } from '../types';
import { sha256Sync } from './crypto';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Persistence configuration
 */
export interface PersistenceConfig {
  /** Directory for WORM journal files */
  journalDir: string;
  
  /** Maximum size per journal file before rotation (bytes) */
  maxFileSize: number;
  
  /** Whether to sync after each write (slower but safer) */
  syncOnWrite: boolean;
  
  /** File prefix for journal files */
  filePrefix: string;
}

const DEFAULT_CONFIG: PersistenceConfig = {
  journalDir: './worm-journal',
  maxFileSize: 10 * 1024 * 1024, // 10MB
  syncOnWrite: true,
  filePrefix: 'worm',
};

// =============================================================================
// PERSISTENCE STATE
// =============================================================================

let config: PersistenceConfig = { ...DEFAULT_CONFIG };
let currentJournalFile: string | null = null;
let currentFileSize: number = 0;
let journalNumber: number = 0;
let initialized: boolean = false;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the persistence layer
 */
export function initPersistence(userConfig: Partial<PersistenceConfig> = {}): void {
  config = { ...DEFAULT_CONFIG, ...userConfig };
  
  // Ensure journal directory exists
  if (!fs.existsSync(config.journalDir)) {
    fs.mkdirSync(config.journalDir, { recursive: true });
  }
  
  // Find the latest journal file or create first one
  const existingFiles = fs.readdirSync(config.journalDir)
    .filter(f => f.startsWith(config.filePrefix) && f.endsWith('.jsonl'))
    .sort();
  
  if (existingFiles.length > 0) {
    const lastFile = existingFiles[existingFiles.length - 1];
    const match = lastFile.match(new RegExp(`${config.filePrefix}-(\\d+)\\.jsonl`));
    if (match) {
      journalNumber = parseInt(match[1], 10);
    }
    currentJournalFile = path.join(config.journalDir, lastFile);
    currentFileSize = fs.statSync(currentJournalFile).size;
  } else {
    rotateJournal();
  }
  
  initialized = true;
}

/**
 * Rotate to a new journal file
 */
function rotateJournal(): void {
  journalNumber++;
  const filename = `${config.filePrefix}-${journalNumber.toString().padStart(6, '0')}.jsonl`;
  currentJournalFile = path.join(config.journalDir, filename);
  currentFileSize = 0;
  
  // Create empty file with header comment
  const header = `# WORM Journal ${journalNumber} - Created ${new Date().toISOString()}\n`;
  fs.writeFileSync(currentJournalFile, header);
  currentFileSize = header.length;
}

// =============================================================================
// WRITE OPERATIONS
// =============================================================================

/**
 * Persist a receipt to the journal.
 * Returns true if successful, false otherwise.
 * 
 * This is the callback passed to the WORM store.
 */
export async function persistReceipt(receipt: WORMReceipt): Promise<boolean> {
  if (!initialized) {
    console.error('Persistence layer not initialized');
    return false;
  }
  
  try {
    // Serialize receipt
    const line = JSON.stringify(receipt) + '\n';
    const lineSize = Buffer.byteLength(line, 'utf8');
    
    // Check if rotation needed
    if (currentFileSize + lineSize > config.maxFileSize) {
      rotateJournal();
    }
    
    // Append to current journal
    if (config.syncOnWrite) {
      // Synchronous write with fsync for durability
      const fd = fs.openSync(currentJournalFile!, 'a');
      fs.writeSync(fd, line);
      fs.fsyncSync(fd);
      fs.closeSync(fd);
    } else {
      // Async write (faster but less safe)
      fs.appendFileSync(currentJournalFile!, line);
    }
    
    currentFileSize += lineSize;
    return true;
  } catch (error) {
    console.error('Failed to persist receipt:', error);
    return false;
  }
}

/**
 * Persist multiple receipts atomically (for recovery/bulk operations)
 */
export async function persistReceiptsBatch(receipts: WORMReceipt[]): Promise<boolean> {
  if (!initialized) {
    console.error('Persistence layer not initialized');
    return false;
  }
  
  try {
    const lines = receipts.map(r => JSON.stringify(r)).join('\n') + '\n';
    const linesSize = Buffer.byteLength(lines, 'utf8');
    
    // Force rotation if batch is too large
    if (currentFileSize + linesSize > config.maxFileSize) {
      rotateJournal();
    }
    
    const fd = fs.openSync(currentJournalFile!, 'a');
    fs.writeSync(fd, lines);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    
    currentFileSize += linesSize;
    return true;
  } catch (error) {
    console.error('Failed to persist receipt batch:', error);
    return false;
  }
}

// =============================================================================
// RECOVERY OPERATIONS
// =============================================================================

/**
 * Recover all receipts from journal files.
 * Returns receipts in sequence order.
 * 
 * This is the callback passed to the WORM store for recovery.
 */
export async function recoverReceipts(): Promise<WORMReceipt[]> {
  if (!initialized) {
    initPersistence();
  }
  
  const receipts: WORMReceipt[] = [];
  
  // Get all journal files in order
  const journalFiles = fs.readdirSync(config.journalDir)
    .filter(f => f.startsWith(config.filePrefix) && f.endsWith('.jsonl'))
    .sort()
    .map(f => path.join(config.journalDir, f));
  
  for (const journalFile of journalFiles) {
    const content = fs.readFileSync(journalFile, 'utf8');
    const lines = content.split('\n');
    
    for (const line of lines) {
      // Skip empty lines and comments
      if (!line.trim() || line.startsWith('#')) {
        continue;
      }
      
      try {
        const receipt = JSON.parse(line) as WORMReceipt;
        receipts.push(receipt);
      } catch (error) {
        console.warn(`Failed to parse receipt line: ${line.slice(0, 50)}...`);
      }
    }
  }
  
  // Sort by sequence number
  receipts.sort((a, b) => a.sequence - b.sequence);
  
  return receipts;
}

/**
 * Recover receipts from a specific time range
 */
export async function recoverReceiptsByTimeRange(
  startMs: EpochMs,
  endMs: EpochMs
): Promise<WORMReceipt[]> {
  const allReceipts = await recoverReceipts();
  return allReceipts.filter(r => r.timestamp >= startMs && r.timestamp <= endMs);
}

/**
 * Recover the most recent N receipts
 */
export async function recoverRecentReceipts(count: number): Promise<WORMReceipt[]> {
  const allReceipts = await recoverReceipts();
  return allReceipts.slice(-count);
}

// =============================================================================
// VERIFICATION OPERATIONS
// =============================================================================

/**
 * Verify integrity of persisted journal files
 */
export async function verifyJournalIntegrity(): Promise<{
  valid: boolean;
  filesChecked: number;
  receiptsChecked: number;
  issues: string[];
}> {
  const issues: string[] = [];
  let receiptsChecked = 0;
  
  const journalFiles = fs.readdirSync(config.journalDir)
    .filter(f => f.startsWith(config.filePrefix) && f.endsWith('.jsonl'))
    .sort()
    .map(f => path.join(config.journalDir, f));
  
  let expectedSequence = 1;
  let expectedPrevHash = '0000000000000000000000000000000000000000000000000000000000000000';
  
  for (const journalFile of journalFiles) {
    const content = fs.readFileSync(journalFile, 'utf8');
    const lines = content.split('\n');
    
    for (const line of lines) {
      if (!line.trim() || line.startsWith('#')) {
        continue;
      }
      
      try {
        const receipt = JSON.parse(line) as WORMReceipt;
        receiptsChecked++;
        
        // Check sequence
        if (receipt.sequence !== expectedSequence) {
          issues.push(`Sequence gap: expected ${expectedSequence}, got ${receipt.sequence} in ${journalFile}`);
        }
        
        // Check prev hash linkage
        if (receipt.prevReceiptHash !== expectedPrevHash) {
          issues.push(`Prev hash mismatch at sequence ${receipt.sequence} in ${journalFile}`);
        }
        
        // Update expectations for next receipt
        expectedSequence = receipt.sequence + 1;
        expectedPrevHash = receipt.contentHash;
        
      } catch (error) {
        issues.push(`Parse error in ${journalFile}: ${(error as Error).message}`);
      }
    }
  }
  
  return {
    valid: issues.length === 0,
    filesChecked: journalFiles.length,
    receiptsChecked,
    issues,
  };
}

// =============================================================================
// MAINTENANCE OPERATIONS
// =============================================================================

/**
 * Get journal statistics
 */
export function getJournalStats(): {
  initialized: boolean;
  journalDir: string;
  currentFile: string | null;
  currentFileSize: number;
  totalFiles: number;
  totalSize: number;
} {
  let totalFiles = 0;
  let totalSize = 0;
  
  if (fs.existsSync(config.journalDir)) {
    const files = fs.readdirSync(config.journalDir)
      .filter(f => f.startsWith(config.filePrefix) && f.endsWith('.jsonl'));
    
    totalFiles = files.length;
    totalSize = files.reduce((sum, f) => {
      const filePath = path.join(config.journalDir, f);
      return sum + fs.statSync(filePath).size;
    }, 0);
  }
  
  return {
    initialized,
    journalDir: config.journalDir,
    currentFile: currentJournalFile,
    currentFileSize,
    totalFiles,
    totalSize,
  };
}

/**
 * Archive old journal files (compress and move)
 * Keeps the most recent N files active
 */
export async function archiveOldJournals(keepRecent: number = 5): Promise<{
  archived: string[];
  kept: string[];
}> {
  const journalFiles = fs.readdirSync(config.journalDir)
    .filter(f => f.startsWith(config.filePrefix) && f.endsWith('.jsonl'))
    .sort();
  
  const toArchive = journalFiles.slice(0, -keepRecent);
  const kept = journalFiles.slice(-keepRecent);
  
  const archiveDir = path.join(config.journalDir, 'archive');
  if (toArchive.length > 0 && !fs.existsSync(archiveDir)) {
    fs.mkdirSync(archiveDir, { recursive: true });
  }
  
  for (const file of toArchive) {
    const src = path.join(config.journalDir, file);
    const dst = path.join(archiveDir, file);
    fs.renameSync(src, dst);
  }
  
  return { archived: toArchive, kept };
}

/**
 * Compact journal files by removing redundant entries
 * (entries that have been superseded by later state changes)
 * 
 * CAUTION: This should only be used for Tier I events.
 * Tier II/III events must NEVER be compacted.
 */
export async function compactTierIEvents(): Promise<{
  originalCount: number;
  compactedCount: number;
  removedCount: number;
}> {
  // For safety, this is a no-op in the current implementation
  // Compaction would require careful analysis of which events are superseded
  
  console.warn('Journal compaction is disabled for safety');
  return {
    originalCount: 0,
    compactedCount: 0,
    removedCount: 0,
  };
}

// =============================================================================
// EXPORT OPERATIONS
// =============================================================================

/**
 * Export receipts to a standalone file (for backup or transfer)
 */
export async function exportReceipts(
  outputPath: string,
  filter?: {
    startSequence?: number;
    endSequence?: number;
    eventTypes?: string[];
    emitters?: string[];
  }
): Promise<number> {
  const allReceipts = await recoverReceipts();
  
  let filtered = allReceipts;
  
  if (filter) {
    if (filter.startSequence !== undefined) {
      filtered = filtered.filter(r => r.sequence >= filter.startSequence!);
    }
    if (filter.endSequence !== undefined) {
      filtered = filtered.filter(r => r.sequence <= filter.endSequence!);
    }
    if (filter.eventTypes && filter.eventTypes.length > 0) {
      filtered = filtered.filter(r => filter.eventTypes!.includes(r.eventType));
    }
    if (filter.emitters && filter.emitters.length > 0) {
      filtered = filtered.filter(r => filter.emitters!.includes(r.emitter));
    }
  }
  
  const output = filtered.map(r => JSON.stringify(r)).join('\n') + '\n';
  fs.writeFileSync(outputPath, output);
  
  return filtered.length;
}

/**
 * Import receipts from an external file
 * Used for chain merge or recovery from backup
 */
export async function importReceipts(inputPath: string): Promise<{
  imported: number;
  skipped: number;
  errors: number;
}> {
  const content = fs.readFileSync(inputPath, 'utf8');
  const lines = content.split('\n').filter(l => l.trim() && !l.startsWith('#'));
  
  let imported = 0;
  let skipped = 0;
  let errors = 0;
  
  // Get existing sequence numbers to avoid duplicates
  const existing = await recoverReceipts();
  const existingSequences = new Set(existing.map(r => r.sequence));
  
  for (const line of lines) {
    try {
      const receipt = JSON.parse(line) as WORMReceipt;
      
      if (existingSequences.has(receipt.sequence)) {
        skipped++;
        continue;
      }
      
      const success = await persistReceipt(receipt);
      if (success) {
        imported++;
      } else {
        errors++;
      }
    } catch (error) {
      errors++;
    }
  }
  
  return { imported, skipped, errors };
}

// =============================================================================
// CHECKPOINT OPERATIONS
// =============================================================================

/**
 * Create a checkpoint hash of the current journal state.
 * This can be used for external verification.
 */
export function createCheckpoint(): {
  timestamp: EpochMs;
  journalNumber: number;
  receiptCount: number;
  checkpointHash: Hash256;
} {
  const stats = getJournalStats();
  const checkpointData = `checkpoint:${Date.now()}:${journalNumber}:${stats.totalFiles}:${stats.totalSize}`;
  
  return {
    timestamp: Date.now(),
    journalNumber,
    receiptCount: 0, // Would need to count
    checkpointHash: sha256Sync(checkpointData),
  };
}
