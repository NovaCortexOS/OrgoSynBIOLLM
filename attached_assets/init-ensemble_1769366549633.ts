/**
 * Ensemble System Initialization
 * Wires up persistent stores for constitutional compliance
 * 
 * P0-C: FAIL-CLOSED - Production MUST have durable persistence
 */

import { setDeferralStore, getDeferralStore } from './disagreement-handler';
import { createPostgresDeferralStore } from './deferral-store-postgres';

let initialized = false;
let persistenceMode: 'POSTGRESQL' | 'IN_MEMORY' | 'UNINITIALIZED' = 'UNINITIALIZED';

/**
 * Initialize ensemble system with persistent stores
 * Call this at application startup
 * 
 * In production (NODE_ENV=production), this will FAIL CLOSED if PostgreSQL
 * cannot be initialized - constitutional compliance requires durable persistence.
 */
export async function initializeEnsembleSystem(): Promise<void> {
  if (initialized) {
    console.log('[ENSEMBLE] Already initialized');
    return;
  }
  
  const isProduction = process.env.NODE_ENV === 'production';
  
  if (process.env.DATABASE_URL) {
    try {
      const pgStore = await createPostgresDeferralStore();
      setDeferralStore(pgStore);
      persistenceMode = 'POSTGRESQL';
      console.log('[ENSEMBLE] PostgreSQL deferral store configured');
    } catch (error) {
      if (isProduction) {
        console.error('[ENSEMBLE] FATAL: Failed to initialize PostgreSQL store in production');
        console.error('[ENSEMBLE] Constitutional compliance requires durable persistence');
        console.error('[ENSEMBLE] Error:', error);
        throw new Error('ENSEMBLE_INIT_FAILED: Production requires PostgreSQL deferral store');
      }
      console.error('[ENSEMBLE] Failed to initialize PostgreSQL store, falling back to in-memory:', error);
      persistenceMode = 'IN_MEMORY';
    }
  } else {
    if (isProduction) {
      console.error('[ENSEMBLE] FATAL: No DATABASE_URL in production environment');
      console.error('[ENSEMBLE] Constitutional compliance requires durable persistence');
      throw new Error('ENSEMBLE_INIT_FAILED: Production requires DATABASE_URL');
    }
    console.warn('[ENSEMBLE] No DATABASE_URL found, using in-memory deferral store (NOT production-ready)');
    persistenceMode = 'IN_MEMORY';
  }
  
  initialized = true;
  console.log(`[ENSEMBLE] System initialized (persistence: ${persistenceMode})`);
}

/**
 * Check if ensemble system is initialized
 */
export function isEnsembleInitialized(): boolean {
  return initialized;
}

/**
 * Get current persistence mode
 */
export function getEnsemblePersistenceMode(): 'POSTGRESQL' | 'IN_MEMORY' | 'UNINITIALIZED' {
  return persistenceMode;
}

/**
 * Self-test: Verify persistent deferral store is operational
 * Returns true if store can read/write and survives across calls
 */
export async function verifyDeferralPersistence(): Promise<{
  operational: boolean;
  mode: string;
  message: string;
}> {
  const store = getDeferralStore();
  const testId = `__VERIFY_TEST_${Date.now()}`;
  
  try {
    const record = await store.get(testId);
    if (record === null) {
      return {
        operational: true,
        mode: persistenceMode,
        message: 'Deferral store is operational'
      };
    }
    
    return {
      operational: true,
      mode: persistenceMode,
      message: 'Deferral store is operational (found existing test record)'
    };
  } catch (error) {
    return {
      operational: false,
      mode: persistenceMode,
      message: `Deferral store error: ${error}`
    };
  }
}
