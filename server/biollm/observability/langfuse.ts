/**
 * LANGFUSE OBSERVABILITY — BioLLM Hemisphere
 * 
 * Singleton Langfuse client for tracing routing decisions, pollination events,
 * and boot validation across the organism's lifecycle.
 * 
 * All traces include { hemisphere: "BioLLM" } metadata for cross-hemisphere
 * comparison in the Langfuse dashboard.
 * 
 * Environment variables (set in Railway):
 *   LANGFUSE_SECRET_KEY
 *   LANGFUSE_PUBLIC_KEY
 *   LANGFUSE_BASE_URL
 */

import { Langfuse } from 'langfuse';

let langfuseInstance: Langfuse | null = null;
let initAttempted = false;

/**
 * Get the singleton Langfuse client.
 * Returns null if env vars are missing (graceful degradation).
 */
export function getLangfuse(): Langfuse | null {
  if (langfuseInstance) return langfuseInstance;
  if (initAttempted) return null; // Don't retry if init already failed
  
  initAttempted = true;
  
  const secretKey = process.env.LANGFUSE_SECRET_KEY;
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const baseUrl = process.env.LANGFUSE_BASE_URL;
  
  if (!secretKey || !publicKey) {
    console.log('[LANGFUSE] Missing LANGFUSE_SECRET_KEY or LANGFUSE_PUBLIC_KEY — tracing disabled');
    return null;
  }
  
  try {
    langfuseInstance = new Langfuse({
      secretKey,
      publicKey,
      baseUrl: baseUrl || 'https://cloud.langfuse.com',
    });
    
    console.log(`[LANGFUSE] Initialized — tracing to ${baseUrl || 'cloud.langfuse.com'}`);
    
    // Flush on shutdown to avoid losing pending events
    const flushAndShutdown = async () => {
      if (langfuseInstance) {
        try {
          await langfuseInstance.shutdownAsync();
          console.log('[LANGFUSE] Flushed and shut down');
        } catch (e) {
          console.error('[LANGFUSE] Shutdown error:', e);
        }
      }
    };
    
    process.on('beforeExit', flushAndShutdown);
    process.on('SIGTERM', flushAndShutdown);
    process.on('SIGINT', flushAndShutdown);
    
    return langfuseInstance;
  } catch (e) {
    console.error('[LANGFUSE] Initialization failed:', e);
    return null;
  }
}

/**
 * Convenience: create a trace with BioLLM hemisphere metadata.
 * Returns null if Langfuse is not initialized (safe to ignore).
 */
export function createBioLLMTrace(name: string, metadata?: Record<string, unknown>) {
  const lf = getLangfuse();
  if (!lf) return null;
  
  return lf.trace({
    name,
    metadata: {
      hemisphere: 'BioLLM',
      ...metadata,
    },
  });
}

/**
 * Flush pending events without shutting down.
 * Call periodically or after important operations.
 */
export async function flushLangfuse(): Promise<void> {
  const lf = getLangfuse();
  if (lf) {
    await lf.flushAsync();
  }
}
