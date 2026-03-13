/**
 * CORPUS SEEDER - Approach A
 * 
 * Ingests Q&A pairs into the semantic manifold.
 * Each pair:
 *   - Query → Babel address (deterministic)
 *   - Response → Cached at that address
 *   - CRITIC scores the pair quality
 *   - Mass deposited based on score
 * 
 * FIDELITY RULES:
 * - Store/retrieve by ADDRESS (not float coordinates)
 * - No randomness anywhere
 * - Reversible addressing (same key for storage and retrieval)
 */

import { encodeHierarchical } from '../topology/hierarchical-babel';
import { semanticMassRegistry } from '../topology/semantic-mass';

export interface QAPair {
  query: string;
  response: string;
  category?: string;
  quality?: number;
}

export interface SeedingResult {
  address: string;
  coordinates: { u: number; v: number };
  criticScore: number;
  mass: number;
  category?: string;
}

export interface CachedResponse {
  query: string;
  response: string;
  category?: string;
  timestamp: number;
  quality: number;
}

const responseCache = new Map<string, CachedResponse>();

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function queryToCoordinates(query: string): { u: number; v: number } {
  const h1 = hashString(query);
  const h2 = hashString(query + '_v');
  
  const u = (h1 % 10000) / 2500;
  const v = (h2 % 10000) / 2500;
  
  return { u, v };
}

function queryToAddress(query: string): string {
  const coords = queryToCoordinates(query);
  const hier = encodeHierarchical(coords.u, coords.v);
  return hier.flatAddress;
}

export async function seedQAPair(
  pair: QAPair,
  criticFn?: (query: string, response: string) => Promise<number>
): Promise<SeedingResult> {
  const coords = queryToCoordinates(pair.query);
  const address = queryToAddress(pair.query);
  
  let criticScore: number;
  if (pair.quality !== undefined) {
    criticScore = pair.quality;
  } else if (criticFn) {
    criticScore = await criticFn(pair.query, pair.response);
  } else {
    criticScore = 0.5;
  }
  
  const entry = semanticMassRegistry.recordVisit(
    address,
    { u: coords.u, v: coords.v },
    criticScore
  );
  
  responseCache.set(address, {
    query: pair.query,
    response: pair.response,
    category: pair.category,
    timestamp: Date.now(),
    quality: criticScore
  });
  
  return {
    address,
    coordinates: { u: coords.u, v: coords.v },
    criticScore,
    mass: entry.mass,
    category: pair.category
  };
}

export async function seedCorpus(
  pairs: QAPair[],
  criticFn?: (query: string, response: string) => Promise<number>,
  onProgress?: (current: number, total: number) => void
): Promise<{
  seeded: number;
  totalMass: number;
  avgCritic: number;
  results: SeedingResult[];
}> {
  const results: SeedingResult[] = [];
  let totalCritic = 0;
  
  for (let i = 0; i < pairs.length; i++) {
    const result = await seedQAPair(pairs[i], criticFn);
    results.push(result);
    totalCritic += result.criticScore;
    
    if (onProgress) {
      onProgress(i + 1, pairs.length);
    }
  }
  
  const totalMass = results.reduce((sum, r) => sum + r.mass, 0);
  
  return {
    seeded: results.length,
    totalMass,
    avgCritic: results.length > 0 ? totalCritic / results.length : 0,
    results
  };
}

export function retrieveFromAddress(address: string): CachedResponse | null {
  return responseCache.get(address) || null;
}

export function retrieveFromQuery(query: string): CachedResponse | null {
  const address = queryToAddress(query);
  return responseCache.get(address) || null;
}

export function getSeededAddresses(): string[] {
  return Array.from(responseCache.keys());
}

export function getCacheStats(): {
  size: number;
  addresses: string[];
  categories: Record<string, number>;
} {
  const categories: Record<string, number> = {};
  
  const values = Array.from(responseCache.values());
  for (const cached of values) {
    const cat = cached.category || 'uncategorized';
    categories[cat] = (categories[cat] || 0) + 1;
  }
  
  return {
    size: responseCache.size,
    addresses: Array.from(responseCache.keys()),
    categories
  };
}

export function clearCache(): void {
  responseCache.clear();
}

export { queryToAddress, queryToCoordinates, hashString };
