/**
 * WIKIPEDIA KNOWLEDGE FETCHER
 * Pulls encyclopedia data for semantic basin seeding
 * No API key required - Wikipedia REST API is public
 */

const WIKIPEDIA_API = 'https://en.wikipedia.org/api/rest_v1/page/summary';
const CACHE_TTL_MS = 60000; // 1 minute cache

export interface WikiSummary {
  title: string;
  extract: string;
  pageid: number;
  description?: string;
}

interface CachedEntry {
  data: WikiSummary;
  timestamp: number;
}

// In-memory cache
const cache = new Map<string, CachedEntry>();

export async function fetchWikipediaSummary(topic: string): Promise<WikiSummary | null> {
  const cacheKey = topic.toLowerCase().replace(/\s+/g, '_');
  const now = Date.now();
  
  // Check cache
  const cached = cache.get(cacheKey);
  if (cached && (now - cached.timestamp) < CACHE_TTL_MS) {
    return cached.data;
  }
  
  try {
    const url = `${WIKIPEDIA_API}/${encodeURIComponent(cacheKey)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'BioLLM/1.0 (Constitutional Knowledge System)' }
    });
    
    if (!response.ok) {
      console.warn(`Wikipedia fetch failed for "${topic}": ${response.status}`);
      return null;
    }
    
    const data = await response.json() as WikiSummary;
    
    // Cache it
    cache.set(cacheKey, { data, timestamp: now });
    
    return data;
  } catch (error) {
    console.error(`Wikipedia fetch error for "${topic}":`, error);
    return null;
  }
}

export function clearCache(): void {
  cache.clear();
}
