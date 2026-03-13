/**
 * DIGEST BRIDGE
 * 
 * Bridges Nova Library (search) to Gastric System (ingestion).
 * Allows users to "remember" external knowledge by digesting it into basins.
 * 
 * Flow:
 * 1. User queries → Librarian returns results
 * 2. Results cached here with searchId
 * 3. User says "Digest this" → DIGEST_EXTERNAL command
 * 4. Bridge retrieves cached result → feeds to Gastric system
 * 5. ATP consumed, basin created, knowledge permanent
 */

import type { LibrarianResponse, SearchResult } from './search-provider';

// ============================================================================
// RESULT CACHE
// ============================================================================

interface CachedSearch {
  response: LibrarianResponse;
  timestamp: number;
  digestedIndices: Set<number>;
}

// Cache of recent search results (keyed by searchId)
// Limited to last 100 searches, expires after 1 hour
const searchCache = new Map<string, CachedSearch>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_SIZE = 100;

/**
 * Cache a Librarian response for potential digestion
 */
export function cacheSearchResult(response: LibrarianResponse): void {
  // Prune old entries
  pruneCache();
  
  if (response.searchId && response.results.length > 0) {
    searchCache.set(response.searchId, {
      response,
      timestamp: Date.now(),
      digestedIndices: new Set(),
    });
    
    console.log(`[DigestBridge] Cached search ${response.searchId} (${response.results.length} results)`);
  }
}

/**
 * Retrieve a cached search result for digestion
 */
export function getCachedSearch(searchId: string): CachedSearch | null {
  const cached = searchCache.get(searchId);
  
  if (!cached) {
    console.log(`[DigestBridge] Search ${searchId} not found in cache`);
    return null;
  }
  
  // Check TTL
  if (Date.now() - cached.timestamp > CACHE_TTL) {
    searchCache.delete(searchId);
    console.log(`[DigestBridge] Search ${searchId} expired`);
    return null;
  }
  
  return cached;
}

/**
 * Get a specific result from a cached search
 */
export function getCachedResult(searchId: string, resultIndex: number): SearchResult | null {
  const cached = getCachedSearch(searchId);
  
  if (!cached) return null;
  if (resultIndex < 0 || resultIndex >= cached.response.results.length) {
    console.log(`[DigestBridge] Result index ${resultIndex} out of range`);
    return null;
  }
  
  return cached.response.results[resultIndex];
}

/**
 * Mark a result as digested (prevents double-digestion)
 */
export function markAsDigested(searchId: string, resultIndex: number): void {
  const cached = searchCache.get(searchId);
  if (cached) {
    cached.digestedIndices.add(resultIndex);
  }
}

/**
 * Check if a result has already been digested
 */
export function isDigested(searchId: string, resultIndex: number): boolean {
  const cached = searchCache.get(searchId);
  return cached?.digestedIndices.has(resultIndex) ?? false;
}

/**
 * Clean up old cache entries
 */
function pruneCache(): void {
  const now = Date.now();
  const toDelete: string[] = [];
  
  for (const [id, entry] of searchCache) {
    if (now - entry.timestamp > CACHE_TTL) {
      toDelete.push(id);
    }
  }
  
  for (const id of toDelete) {
    searchCache.delete(id);
  }
  
  // If still too big, remove oldest
  if (searchCache.size > MAX_CACHE_SIZE) {
    const entries = Array.from(searchCache.entries())
      .sort((a, b) => a[1].timestamp - b[1].timestamp);
    
    const toRemove = entries.slice(0, searchCache.size - MAX_CACHE_SIZE);
    for (const [id] of toRemove) {
      searchCache.delete(id);
    }
  }
}

/**
 * Get cache stats (for debugging)
 */
export function getCacheStats(): { size: number; oldest: number | null; newest: number | null } {
  const timestamps = Array.from(searchCache.values()).map(c => c.timestamp);
  
  return {
    size: searchCache.size,
    oldest: timestamps.length > 0 ? Math.min(...timestamps) : null,
    newest: timestamps.length > 0 ? Math.max(...timestamps) : null,
  };
}

export default {
  cache: cacheSearchResult,
  get: getCachedSearch,
  getResult: getCachedResult,
  markDigested: markAsDigested,
  isDigested,
  stats: getCacheStats,
};
