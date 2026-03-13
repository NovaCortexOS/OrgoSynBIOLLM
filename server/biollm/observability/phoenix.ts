/**
 * ARIZE PHOENIX OBSERVABILITY — BioLLM Hemisphere
 * 
 * Provides embedding space visualization and OTel tracing via Phoenix.
 * Complements Langfuse (trace sequences) with spatial topology analysis.
 * 
 * Langfuse tells you WHAT happened (spike train of routing decisions).
 * Phoenix tells you WHERE it happened (embedding space geometry).
 * 
 * Environment variables (set in Railway):
 *   PHOENIX_COLLECTOR_ENDPOINT — Phoenix instance URL
 *     e.g. https://arize-phoenix-production-b393.up.railway.app
 */

let phoenixProvider: any = null;
let initAttempted = false;

/**
 * Initialize Phoenix OTel provider.
 * Must be called BEFORE Express routes register so the global
 * tracer provider is set before any spans are created.
 * 
 * Returns the provider (or null if env vars missing).
 */
export function initPhoenix(): any {
  if (phoenixProvider || initAttempted) return phoenixProvider;
  initAttempted = true;

  const endpoint = process.env.PHOENIX_COLLECTOR_ENDPOINT;
  if (!endpoint) {
    console.log('[PHOENIX] Missing PHOENIX_COLLECTOR_ENDPOINT — tracing disabled');
    return null;
  }

  try {
    // Dynamic import to avoid breaking startup if package is missing
    const { register } = require('@arizeai/phoenix-otel');

    phoenixProvider = register({
      projectName: 'BioLLM',
      url: endpoint,
      batch: true,
    });

    console.log(`[PHOENIX] Initialized — tracing to ${endpoint}`);

    // Flush on shutdown
    const shutdown = async () => {
      if (phoenixProvider) {
        try {
          await phoenixProvider.shutdown();
          console.log('[PHOENIX] Flushed and shut down');
        } catch (e) {
          console.error('[PHOENIX] Shutdown error:', e);
        }
      }
    };

    process.on('beforeExit', shutdown);
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

    return phoenixProvider;
  } catch (e) {
    console.error('[PHOENIX] Initialization failed:', e);
    return null;
  }
}

/**
 * Get an OTel tracer for creating spans.
 * Returns null if Phoenix is not initialized.
 */
export function getPhoenixTracer() {
  if (!phoenixProvider) return null;

  try {
    const { trace } = require('@arizeai/phoenix-otel');
    return trace.getTracer('biollm');
  } catch {
    return null;
  }
}
