/**
 * EMBEDDING ORGAN — The Retina of the Organism
 * 
 * Bundles @xenova/transformers with all-MiniLM-L6-v2 for local inference.
 * No API calls. The model runs inside the process — it's an organ, not a service.
 * 
 * The embedding model is potting soil: it gives "nearby" a meaning so that when
 * the organism thinks and learns, the results aren't random. The model doesn't
 * think. It doesn't reason. It doesn't learn. It just converts text into a vector
 * where proximity means similarity. That's perception, not cognition.
 * 
 * Architecture:
 *   initEmbeddingOrgan()  — called once at boot (loads model, ~2-5s first run)
 *   embed(text)           — returns 384-dim normalized vector (~50-200ms)
 *   embedBatch(texts)     — batch embedding for efficiency
 *   isEmbeddingReady()    — check if organ has finished initializing
 * 
 * The model weights ship with the container the way DNA ships with a cell.
 * The cell didn't design its own genome from first principles — it inherited
 * a working one and then evolved from there.
 */

// ═══════════════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════════════

/** The transformer pipeline — initialized once, used forever */
let embeddingPipeline: any = null;

/** Whether the organ is currently initializing */
let initializing = false;

/** Whether initialization has completed successfully */
let ready = false;

/** Initialization error, if any */
let initError: Error | null = null;

/** Model name — bundled locally via @xenova/transformers */
const MODEL_NAME = 'Xenova/all-MiniLM-L6-v2';

/** Expected embedding dimension */
export const EMBEDDING_DIM = 384;

// ═══════════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Initialize the embedding organ. Call once during organism boot.
 * 
 * Downloads the model on first run (~80MB), caches locally for subsequent boots.
 * Subsequent calls are no-ops if already initialized.
 * 
 * @returns Promise that resolves when the organ is ready
 */
export async function initEmbeddingOrgan(): Promise<void> {
  if (ready) return;
  if (initializing) {
    // Wait for the in-flight init to complete
    while (initializing) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (initError) throw initError;
    return;
  }

  initializing = true;
  const startTime = Date.now();
  
  try {
    console.log(`[EMBEDDING_ORGAN] Initializing ${MODEL_NAME}...`);
    console.log('[EMBEDDING_ORGAN] Loading model weights (first run downloads ~80MB)...');
    
    // Dynamic import to avoid blocking module load
    const { pipeline, env } = await import('@xenova/transformers');
    
    // Configure cache directory for Railway/container deployments
    env.cacheDir = process.env.TRANSFORMERS_CACHE || './.cache/transformers';
    // Disable remote model fetching if model is pre-cached
    // env.allowRemoteModels = true;  // Keep true for first download
    
    // Create the feature-extraction pipeline
    embeddingPipeline = await pipeline('feature-extraction', MODEL_NAME, {
      // Use quantized model for faster inference and smaller footprint
      quantized: true,
    });
    
    // Warmup: embed a test phrase to ensure everything is loaded
    const warmup = await embeddingPipeline('warmup', {
      pooling: 'mean',
      normalize: true,
    });
    
    const dim = warmup.dims?.[1] ?? warmup.data?.length ?? 0;
    if (dim !== EMBEDDING_DIM) {
      throw new Error(
        `[EMBEDDING_ORGAN] Unexpected embedding dimension: ${dim}, expected ${EMBEDDING_DIM}`
      );
    }
    
    ready = true;
    const elapsed = Date.now() - startTime;
    console.log(
      `[EMBEDDING_ORGAN] Ready — ${MODEL_NAME} loaded in ${elapsed}ms ` +
      `(${EMBEDDING_DIM}d vectors, quantized)`
    );
  } catch (e) {
    initError = e instanceof Error ? e : new Error(String(e));
    console.error('[EMBEDDING_ORGAN] Initialization failed:', initError.message);
    throw initError;
  } finally {
    initializing = false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// EMBEDDING — The Perception Function
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Embed a single text string into a 384-dimensional normalized vector.
 * 
 * This is the organism's perception — converting raw text signal into a
 * vector where proximity means similarity. ~50-200ms per call on CPU.
 * 
 * @param text — The input text to embed
 * @returns Float32Array of length 384 (L2-normalized)
 * @throws if the embedding organ is not initialized
 */
export async function embed(text: string): Promise<Float32Array> {
  if (!ready || !embeddingPipeline) {
    throw new Error('[EMBEDDING_ORGAN] Not initialized. Call initEmbeddingOrgan() first.');
  }
  
  const result = await embeddingPipeline(text, {
    pooling: 'mean',
    normalize: true,
  });
  
  // Extract the raw Float32Array from the Tensor output
  return new Float32Array(result.data);
}

/**
 * Embed multiple texts in a batch for efficiency.
 * 
 * @param texts — Array of input texts
 * @returns Array of Float32Array, each of length 384
 */
export async function embedBatch(texts: string[]): Promise<Float32Array[]> {
  if (!ready || !embeddingPipeline) {
    throw new Error('[EMBEDDING_ORGAN] Not initialized. Call initEmbeddingOrgan() first.');
  }
  
  const results: Float32Array[] = [];
  
  // Process in small batches to avoid memory pressure
  const BATCH_SIZE = 16;
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    
    for (const text of batch) {
      const result = await embeddingPipeline(text, {
        pooling: 'mean',
        normalize: true,
      });
      results.push(new Float32Array(result.data));
    }
  }
  
  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATUS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Check if the embedding organ is ready to process queries.
 * 
 * During boot, queryToSemanticPosition() falls back to the legacy
 * keyword-hash implementation until this returns true.
 */
export function isEmbeddingReady(): boolean {
  return ready;
}

/**
 * Get the current status of the embedding organ for diagnostics.
 */
export function getEmbeddingStatus(): {
  ready: boolean;
  initializing: boolean;
  model: string;
  dimension: number;
  error: string | null;
} {
  return {
    ready,
    initializing,
    model: MODEL_NAME,
    dimension: EMBEDDING_DIM,
    error: initError?.message ?? null,
  };
}
