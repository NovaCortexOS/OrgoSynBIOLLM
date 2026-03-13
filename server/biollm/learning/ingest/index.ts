/**
 * INGEST MODULE - Knowledge Digestion System
 * 
 * This module provides the "Gastric System" for BioLLM - the ability
 * to consume dense knowledge matter (PDFs, books, documents) and
 * metabolize it into structural understanding (basins).
 * 
 * EXPORTS:
 * - initializeGastricSystem: Call on server boot
 * - registerIngestRoutes: Register API routes
 * - knowledgeDigester: The main digestion engine
 * - ingestHistory: Persistence layer for ingestion history
 * - chunkStore: Cold storage for document chunks
 */

// Core components
export { 
  knowledgeDigester, 
  KnowledgeDigester,
  type DigestConfig,
  type DigestProgress,
  type DigestResult,
  type DigestRequest,
  type DigestDMNPacket,
  type BasinType,
  createMockAtpLedger,
  createMockBasinManager,
} from './gastric-broth';

// History persistence
export {
  ingestHistory,
  initializeIngestHistory,
  type IngestHistoryEntry,
  type IngestChainEntry,
  type IngestStats,
} from './ingest-history';

// Chunk cold storage
export {
  chunkStore,
  type StoredChunk,
  type ChunkStoreStats,
} from './chunk-store';

// Routes
export { registerIngestRoutes } from './ingest-routes';

// Wiring
export { 
  initializeGastricSystem,
  wireRealAtpLedger,
  wireRealBasinManager,
} from './gastric-wiring';
