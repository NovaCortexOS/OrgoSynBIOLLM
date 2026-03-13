/**
 * Persistence Layer for Decoder, Cache, and Hybrid Templates
 * 
 * Saves trained state to disk and loads on startup.
 * No more losing 4 hours of training.
 */

import * as fs from 'fs';
import * as path from 'path';
import { globalDecoder } from './linear_decoder';
import { globalEmbeddingCache } from './embedding_cache';
import { hybridDecoder } from '../language/hybrid-decoder';

const DATA_DIR = path.join(process.cwd(), 'data', 'decoder');
const DECODER_FILE = path.join(DATA_DIR, 'decoder_weights.json');
const CACHE_FILE = path.join(DATA_DIR, 'embedding_cache.json');
const HYBRID_FILE = path.join(DATA_DIR, 'hybrid_templates.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Save decoder weights to disk
 */
export function saveDecoderWeights(): boolean {
  try {
    ensureDataDir();
    const data = globalDecoder.exportWeights();
    fs.writeFileSync(DECODER_FILE, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Failed to save decoder weights:', err);
    return false;
  }
}

/**
 * Load decoder weights from disk
 */
export function loadDecoderWeights(): boolean {
  try {
    if (!fs.existsSync(DECODER_FILE)) {
      console.log('No saved decoder weights found');
      return false;
    }
    const data = JSON.parse(fs.readFileSync(DECODER_FILE, 'utf-8'));
    globalDecoder.importWeights(data);
    console.log('Loaded decoder weights from disk');
    return true;
  } catch (err) {
    console.error('Failed to load decoder weights:', err);
    return false;
  }
}

/**
 * Save embedding cache to disk
 */
export function saveEmbeddingCache(): boolean {
  try {
    ensureDataDir();
    const data = globalEmbeddingCache.export();
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data));
    console.log(`Saved ${data.entries.length} cache entries to disk`);
    return true;
  } catch (err) {
    console.error('Failed to save embedding cache:', err);
    return false;
  }
}

/**
 * Load embedding cache from disk
 */
export function loadEmbeddingCache(): boolean {
  try {
    if (!fs.existsSync(CACHE_FILE)) {
      console.log('No saved embedding cache found');
      return false;
    }
    const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
    globalEmbeddingCache.import(data);
    console.log(`Loaded ${data.entries.length} cache entries from disk`);
    return true;
  } catch (err) {
    console.error('Failed to load embedding cache:', err);
    return false;
  }
}

/**
 * Save hybrid decoder templates to disk
 */
export function saveHybridTemplates(): boolean {
  try {
    ensureDataDir();
    const data = hybridDecoder.exportTemplates();
    fs.writeFileSync(HYBRID_FILE, JSON.stringify(data));
    console.log(`Saved ${hybridDecoder.getTemplateCount()} hybrid templates to disk`);
    return true;
  } catch (err) {
    console.error('Failed to save hybrid templates:', err);
    return false;
  }
}

/**
 * Load hybrid decoder templates from disk
 */
export function loadHybridTemplates(): boolean {
  try {
    if (!fs.existsSync(HYBRID_FILE)) {
      console.log('No saved hybrid templates found');
      return false;
    }
    const data = JSON.parse(fs.readFileSync(HYBRID_FILE, 'utf-8'));
    hybridDecoder.importTemplates(data);
    console.log(`Loaded hybrid templates from disk`);
    return true;
  } catch (err) {
    console.error('Failed to load hybrid templates:', err);
    return false;
  }
}

/**
 * Save all trained state
 */
export function saveAll(): { decoder: boolean; cache: boolean; hybrid: boolean } {
  return {
    decoder: saveDecoderWeights(),
    cache: saveEmbeddingCache(),
    hybrid: saveHybridTemplates(),
  };
}

/**
 * Load all trained state on startup
 * NOTE: We do NOT auto-load hybrid templates from disk anymore!
 * Hybrid templates should be loaded from the DATABASE via the reload-corpus endpoint.
 * The JSON file contains stale brain imaging content that was contaminating retrieval.
 */
export function loadAll(): { decoder: boolean; cache: boolean; hybrid: boolean } {
  console.log('[Persistence] Loading decoder weights and cache ONLY (not hybrid templates)');
  console.log('[Persistence] To load templates, call POST /api/biollm/reload-corpus with corpusId');
  return {
    decoder: loadDecoderWeights(),
    cache: loadEmbeddingCache(),
    hybrid: false,  // DO NOT load stale hybrid templates - they must come from database!
  };
}

/**
 * Get persistence stats
 */
export function getPersistenceStats(): {
  decoderSaved: boolean;
  cacheSaved: boolean;
  cacheSize: number;
  lastModified: { decoder: Date | null; cache: Date | null };
} {
  let decoderModified: Date | null = null;
  let cacheModified: Date | null = null;
  
  try {
    if (fs.existsSync(DECODER_FILE)) {
      decoderModified = fs.statSync(DECODER_FILE).mtime;
    }
  } catch {}
  
  try {
    if (fs.existsSync(CACHE_FILE)) {
      cacheModified = fs.statSync(CACHE_FILE).mtime;
    }
  } catch {}
  
  return {
    decoderSaved: fs.existsSync(DECODER_FILE),
    cacheSaved: fs.existsSync(CACHE_FILE),
    cacheSize: globalEmbeddingCache.getStats().size,
    lastModified: {
      decoder: decoderModified,
      cache: cacheModified,
    },
  };
}

loadAll();
