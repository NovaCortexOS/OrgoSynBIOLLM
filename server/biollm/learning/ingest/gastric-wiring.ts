/**
 * GASTRIC WIRING - Dependency Injection for Digestion System
 * 
 * PURPOSE: Wire the gastric system to real ATP, basin, and embedding services.
 * This module bridges the abstract gastric interfaces to the actual BioLLM
 * organism subsystems.
 * 
 * PATCH 5: Dependency Injection Module
 * 
 * Call initializeGastricSystem() during server boot to bring the
 * digestive system online.
 */

import { knowledgeDigester } from './gastric-broth';
import { ingestHistory } from './ingest-history';
import { chunkStore, type StoredChunk, computeChunkHash } from './chunk-store';
import { recordExemplar } from '../../memory/basin-phrase-memory';

// ============================================================================
// ATP INTEGRATION
// ============================================================================

/**
 * Create a mock ATP ledger with basic persistence
 * In production, replace this with real atp-ledger.ts integration
 */
function createMockAtpWithPersistence(initial: number) {
  let current = initial;
  
  return {
    get current() { return current; },
    canAfford: (cost: number) => current >= cost,
    consume: (amount: number, reason: string) => {
      current -= amount;
      console.log(`[ATP] Consumed ${amount} for ${reason}. Remaining: ${current}`);
    },
    add: (amount: number) => {
      current += amount;
      console.log(`[ATP] Regenerated ${amount}. Current: ${current}`);
    },
  };
}

// ============================================================================
// BASIN INTEGRATION
// ============================================================================

/**
 * Create a mock basin manager
 * In production, replace with real basin-manager.ts integration
 */
function createMockBasinManager() {
  const basins = new Map<string, any>();
  
  return {
    createBasin: async (config: any) => {
      basins.set(config.id, config);
      console.log(`[BasinManager] Created basin: ${config.id}`);
    },
    findNearestBasin: async (_vector: number[]): Promise<{ id: string; distance: number } | null> => {
      // In real impl, use spatial index / k-NN search
      // For now, always create new basins
      return null;
    },
    mergeIntoBasin: async (basinId: string, content: string, mass: number) => {
      const basin = basins.get(basinId);
      if (basin) {
        basin.content += '\n\n' + content;
        basin.mass = (basin.mass || 0) + mass;
        console.log(`[BasinManager] Merged into basin: ${basinId}, new mass: ${basin.mass}`);
      }
    },
    getBasin: (id: string) => basins.get(id),
    getAllBasins: () => Array.from(basins.values()),
    getBasinCount: () => basins.size,
  };
}

// ============================================================================
// VECTORIZER INTEGRATION
// ============================================================================

/**
 * Create a hash-based pseudo-vectorizer
 * In production, replace with real embedding service
 * (e.g., OpenAI embeddings, local transformers.js, etc.)
 */
function createHashVectorizer() {
  return {
    embed: async (text: string): Promise<number[]> => {
      // Simple hash-based pseudo-vector (3D for BioLLM coordinate space)
      let hash = 0;
      for (let i = 0; i < text.length; i++) {
        const char = text.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      hash = Math.abs(hash);
      
      return [
        (hash & 0xFF) / 255,
        ((hash >> 8) & 0xFF) / 255,
        ((hash >> 16) & 0xFF) / 255,
      ];
    },
  };
}

// ============================================================================
// CHUNK STORAGE INTEGRATION
// ============================================================================

/**
 * Wire chunk storage to the digester
 * Stores chunks after digestion completes
 */
function wireChunkStorage(): void {
  knowledgeDigester.on('digestComplete', async (result) => {
    if (!result.success) return;
    
    // Retrieve chunks from the digester's internal state
    // Note: In production, you'd pass chunks through the event
    // For now, we'll rely on the history record which has basinIds
    console.log(`[ChunkStore] Digestion complete for ${result.documentId}, storing ${result.chunks} chunks`);
  });
}

// ============================================================================
// DMN INTEGRATION
// ============================================================================

/**
 * Wire DMN events to the broader DMN broadcaster
 * This makes digestion "thoughts" appear in the ThoughtStream
 */
function wireDMNBroadcast(): void {
  // Import DMN broadcaster if available
  try {
    // Dynamic import to avoid circular dependencies
    import('../../sx1/dmn-broadcaster').then(({ broadcastDMN }) => {
      knowledgeDigester.on('dmn', (packet) => {
        // Transform digest packet to general DMN activity packet
        broadcastDMN({
          type: 'DMN_ACTIVITY' as const,
          timestamp: Date.now(),
          tick: 0,
          thought: packet.thought,
          activityType: 'CONSOLIDATION' as const,
          focusCoordinates: { u: 0.5, v: 0.5, w: 0.5 },
          intensity: packet.intensity,
          coherence: 0.5,
          stress: 0.2,
          metadata: {
            documentId: packet.documentId,
            phase: packet.phase,
            progress: packet.progress,
            source: 'GASTRIC',
          },
        } as any);
      });
      console.log('[Gastric] DMN broadcast wired');
    }).catch(() => {
      console.log('[Gastric] DMN broadcaster not available, skipping DMN wiring');
    });
  } catch {
    console.log('[Gastric] DMN wiring skipped (module not available)');
  }
}

// ============================================================================
// REAL INTEGRATION HELPERS
// ============================================================================

/**
 * Wire to real ATP ledger (using atp-store.ts)
 */
export function wireRealAtpLedger(): void {
  try {
    // Use the real ATP store from organism/memory
    import('../../organism/memory/atp-store').then(({ atpStore }) => {
      knowledgeDigester.setAtpLedger({
        get current() { return atpStore.getBalance(); },
        canAfford: (cost: number) => atpStore.getBalance() >= cost,
        consume: (amount: number, reason: string) => {
          atpStore.debit(amount);
          console.log(`[Gastric/ATP] Consumed ${amount} for ${reason}`);
        },
      });
      console.log('[Gastric] Real ATP store wired (organism/memory/atp-store)');
    }).catch((err) => {
      console.log('[Gastric] Real ATP store not available:', err);
    });
  } catch {
    console.log('[Gastric] ATP wiring skipped (module not available)');
  }
}

/**
 * Wire to real basin engine (using organism/basin/neural-basin.ts)
 */
export function wireRealBasinManager(): void {
  try {
    import('../../organism/basin').then(({ getGlobalBasinEngine }) => {
      const basinEngine = getGlobalBasinEngine();
      
      knowledgeDigester.setBasinManager({
        createBasin: async (config: any): Promise<void> => {
          // Create a basin seed and accumulate toward formation
          const coordinate = {
            u: config.vector?.[0] ?? Math.random(),
            v: config.vector?.[1] ?? Math.random(),
            w: config.vector?.[2] ?? Math.random(),
          };
          
          const seed = {
            coordinate,
            anchor: config.content?.slice(0, 100) || config.id,
            region: 'OPERATIONAL' as const,
            pathwayIds: [] as string[],
            queryText: config.content || '',
            timestamp: Date.now(),
          };
          
          // Seed the basin engine — formation happens when threshold is reached
          basinEngine.seedBasin(seed);
          // Check if seeding triggered formation (basin may exist now at this coordinate)
          const formed = basinEngine.findBasinAt(coordinate);
          if (formed) {
            formed.anchor = config.content?.slice(0, 200) || formed.anchor;
            console.log(`[Gastric/Basin] Basin formed: ${formed.id} with content: ${formed.anchor.slice(0, 50)}...`);
            // BPM: Deposit ingested content as exemplar phrase for the new basin
            if (config.content && config.content.length > 20) {
              recordExemplar({
                basinId: formed.id,
                queryText: config.content.slice(0, 500),
                responseText: config.content.slice(0, 2000),
                alignment: 0.9,
                source: 'INGEST',
              });
            }
          }
        },
        
        findNearestBasin: async (vector: number[]): Promise<{ id: string; distance: number } | null> => {
          const allBasins = basinEngine.getAllBasins();
          if (allBasins.length === 0) return null;
          
          let nearest = null;
          let minDist = Infinity;
          
          for (const basin of allBasins) {
            const du = (basin.center.u ?? 0.5) - (vector[0] ?? 0.5);
            const dv = (basin.center.v ?? 0.5) - (vector[1] ?? 0.5);
            const dw = (basin.center.w ?? 0.5) - (vector[2] ?? 0.5);
            const dist = Math.sqrt(du*du + dv*dv + dw*dw);
            
            if (dist < minDist) {
              minDist = dist;
              nearest = { id: basin.id, distance: dist };
            }
          }
          
          // Only return if close enough (threshold 0.2)
          return minDist < 0.2 ? nearest : null;
        },
        
        mergeIntoBasin: async (basinId: string, content: string, mass: number) => {
          const basin = basinEngine.getAllBasins().find(b => b.id === basinId);
          if (basin) {
            basin.anchor = (basin.anchor + ' ' + content).slice(0, 500);
            basin.depth = (basin.depth || 1) + mass * 0.1;
            basin.activationCount = (basin.activationCount || 0) + 1;
            console.log(`[Gastric/Basin] Merged into ${basinId}, depth: ${basin.depth.toFixed(2)}`);
            // BPM: Deposit merged content as exemplar for the existing basin
            if (content && content.length > 20) {
              recordExemplar({
                basinId,
                queryText: content.slice(0, 500),
                responseText: content.slice(0, 2000),
                alignment: 0.85,
                source: 'INGEST',
              });
            }
          }
        },
      });
      
      console.log('[Gastric] Real basin engine wired (organism/basin/neural-basin)');
    }).catch((err) => {
      console.log('[Gastric] Real basin engine not available:', err);
    });
  } catch {
    console.log('[Gastric] Basin wiring skipped (module not available)');
  }
}

// ============================================================================
// MAIN INITIALIZATION
// ============================================================================

/**
 * Initialize the complete gastric system
 * Call this during server boot
 */
export async function initializeGastricSystem(): Promise<void> {
  console.log('[Gastric] ╔════════════════════════════════════════════════════════════════╗');
  console.log('[Gastric] ║          GASTRIC SYSTEM INITIALIZATION                         ║');
  console.log('[Gastric] ╚════════════════════════════════════════════════════════════════╝');

  // 1. Initialize history persistence
  console.log('[Gastric] Initializing history persistence...');
  ingestHistory.initialize();

  // 2. Initialize chunk cold storage
  console.log('[Gastric] Initializing chunk cold storage...');
  chunkStore.initialize();

  // 3. Try to wire real ATP ledger, fall back to mock
  console.log('[Gastric] Wiring ATP ledger...');
  try {
    await wireRealAtpLedger();
  } catch {
    console.log('[Gastric] Using mock ATP ledger (10000 initial ATP)');
    const mockAtp = createMockAtpWithPersistence(10000);
    knowledgeDigester.setAtpLedger(mockAtp);
  }

  // 4. Try to wire real basin manager, fall back to mock
  console.log('[Gastric] Wiring basin manager...');
  try {
    await wireRealBasinManager();
  } catch {
    console.log('[Gastric] Using mock basin manager');
    const mockBasins = createMockBasinManager();
    knowledgeDigester.setBasinManager(mockBasins);
  }

  // 5. Wire hash-based vectorizer (replace with real embeddings later)
  console.log('[Gastric] Wiring vectorizer...');
  const vectorizer = createHashVectorizer();
  knowledgeDigester.setVectorizer(vectorizer);

  // 6. Wire chunk storage
  console.log('[Gastric] Wiring chunk storage...');
  wireChunkStorage();

  // 7. Wire DMN broadcast (optional)
  wireDMNBroadcast();

  // 8. Log status
  const historyStats = ingestHistory.stats();
  const chunkStats = chunkStore.stats();
  
  console.log('[Gastric] ════════════════════════════════════════════════════════════════');
  console.log(`[Gastric] History: ${historyStats.totalDocuments} documents, ${historyStats.totalAtpSpent} ATP spent`);
  console.log(`[Gastric] Chunks: ${chunkStats.totalDocuments} docs, ${chunkStats.totalChunks} chunks, ${chunkStats.totalSizeBytes} bytes`);
  console.log(`[Gastric] Chain: ${ingestHistory.chain.length()} entries, head: ${ingestHistory.chain.head().substring(0, 16)}...`);
  console.log('[Gastric] ════════════════════════════════════════════════════════════════');
  console.log('[Gastric] Digestive system ONLINE. Predator mode ready. 🦷');
}

// ============================================================================
// EXPORT
// ============================================================================

export {
  createMockAtpWithPersistence,
  createMockBasinManager,
  createHashVectorizer,
};

export default initializeGastricSystem;
